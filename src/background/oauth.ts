// PKCE, the login tab and the token calls, carried over from Rawk On.

import type { Tokens } from '../shared/types.ts'
import { clearTokens, getTokens, setTokens } from './storage.ts'

export class NeedsAuthError extends Error {}
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

function base64UrlEncode(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function randomVerifier(): string {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(64)).buffer)
}

export async function challengeFor(verifier: string): Promise<string> {
  return base64UrlEncode(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
}

// ── Tab-based authorize ───────────────────────────────────────────────────────
//
// TIDAL gates login.tidal.com/authorize behind DataDome bot protection, which
// returns 403 inside chrome.identity.launchWebAuthFlow's isolated popup (no real
// cookies, can't run the JS challenge) → "Authorization page could not be loaded."
//
// So we open the authorize page in a NORMAL tab instead: it carries the user's
// real TIDAL/DataDome cookies and can run the challenge, then we intercept the
// redirect to the chromiumapp.org URI (which never actually loads) via
// webNavigation.onBeforeNavigate to capture the auth code, and close the tab.
export function authorizeViaTab(authUrl: string, redirectPrefix: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    let settled = false
    let authTabId: number | undefined

    const filter = { url: [{ urlPrefix: redirectPrefix }] }

    const finish = (run: () => void): void => {
      if (settled) return
      settled = true
      chrome.webNavigation.onBeforeNavigate.removeListener(onNavigate)
      chrome.webNavigation.onCommitted.removeListener(onNavigate)
      chrome.tabs.onRemoved.removeListener(onRemoved)
      if (authTabId !== undefined) void chrome.tabs.remove(authTabId).catch(() => {})
      run()
    }

    const onNavigate = (details: { tabId: number; frameId: number; url: string }): void => {
      if (details.frameId !== 0) return // top frame only
      if (authTabId !== undefined && details.tabId !== authTabId) return
      if (!details.url.startsWith(redirectPrefix)) return
      finish(() => resolve(details.url))
    }

    const onRemoved = (tabId: number): void => {
      if (tabId === authTabId) finish(() => reject(new Error('Login was cancelled.')))
    }

    chrome.webNavigation.onBeforeNavigate.addListener(onNavigate, filter)
    chrome.webNavigation.onCommitted.addListener(onNavigate, filter)
    chrome.tabs.onRemoved.addListener(onRemoved)

    chrome.tabs.create({ url: authUrl, active: true })
      .then((tab) => { authTabId = tab.id })
      .catch((err) => finish(() => reject(err instanceof Error ? err : new Error(String(err)))))
  })
}

// ── Tokens ────────────────────────────────────────────────────────────────────

interface TokenReply { access_token: string; refresh_token?: string; expires_in: number }

function postToken(tokenUrl: string, params: Record<string, string>): Promise<Response> {
  return fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  })
}

export interface Service {
  label: string
  tokenKey: string
  authorizeUrl: string
  tokenUrl: string
  scopes: readonly string[]
}

/** The whole login: `open` shows the page and gives back the redirect. */
export async function logIn(service: Service, clientId: string, redirect: string, open: (url: string) => Promise<string | undefined>): Promise<void> {
  if (!clientId) throw new Error(`No ${service.label} client ID set. Add one in Settings first.`)
  const verifier = randomVerifier()
  const state = randomVerifier().slice(0, 32)

  const url = new URL(service.authorizeUrl)
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirect,
    scope: service.scopes.join(' '),
    code_challenge_method: 'S256',
    code_challenge: await challengeFor(verifier),
    state,
  }).toString()

  const back = await open(url.toString())
  if (!back) throw new Error('Login was cancelled.')
  const reply = new URL(back).searchParams
  const error = reply.get('error')
  if (error) throw new Error(`${service.label} denied the login: ${error} ${reply.get('error_description') ?? ''}`.trim())
  const code = reply.get('code')
  if (!code) throw new Error(`${service.label} sent no login code back.`)
  if (reply.get('state') !== state) throw new Error('That login reply was not for this login. Try again.')

  const res = await postToken(service.tokenUrl, { grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: clientId, code_verifier: verifier })
  if (!res.ok) throw new Error(`${service.label} token exchange failed (${res.status}): ${(await res.text()).slice(0, 300)}`)
  const json = (await res.json()) as TokenReply
  await setTokens(service.tokenKey, {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? '',
    expiresAt: Date.now() + json.expires_in * 1000,
  })
}

const refreshing = new Map<string, Promise<Tokens>>()

async function refresh(service: Service, clientId: string, tokens: Tokens): Promise<Tokens> {
  const res = await postToken(service.tokenUrl, { grant_type: 'refresh_token', refresh_token: tokens.refreshToken, client_id: clientId })
  if (res.status === 400 || res.status === 401) {
    await clearTokens(service.tokenKey)
    throw new NeedsAuthError(`Your ${service.label} login expired.`)
  }
  // A hiccup at their end is no reason to throw a good login away.
  if (!res.ok) throw new ApiError(res.status, `${service.label} could not renew the login (${res.status}).`)
  const json = (await res.json()) as TokenReply
  const next: Tokens = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? tokens.refreshToken,
    expiresAt: Date.now() + json.expires_in * 1000,
  }
  await setTokens(service.tokenKey, next)
  return next
}

/** A token good for at least another minute. Parallel searches share one
 *  refresh: Spotify's refresh tokens can be single-use. */
export async function accessToken(service: Service, clientId: string): Promise<string> {
  const tokens = await getTokens(service.tokenKey)
  if (!tokens) throw new NeedsAuthError(`Not connected to ${service.label}.`)
  if (Date.now() < tokens.expiresAt - 60_000) return tokens.accessToken
  let pending = refreshing.get(service.tokenKey)
  if (!pending) {
    pending = refresh(service, clientId, tokens).finally(() => refreshing.delete(service.tokenKey))
    refreshing.set(service.tokenKey, pending)
  }
  return (await pending).accessToken
}

/** How long to wait after a 429. */
export function retryDelay(res: Response, attempt: number): number {
  const after = Number(res.headers.get('Retry-After'))
  return Number.isFinite(after) && after > 0 ? after * 1000 : Math.min(8000, 400 * 2 ** attempt)
}
