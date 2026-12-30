import { BRAND } from '../shared/brand.ts'
import { TIDAL } from '../shared/config.ts'
import { getSettings, setSettings } from '../shared/settings.ts'
import type { AuthResult, Message, ProviderId } from '../shared/types.ts'

function $<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id)
  if (!found) throw new Error(`missing #${id}`)
  return found as T
}
const send = <T>(msg: Message): Promise<T> => chrome.runtime.sendMessage(msg) as Promise<T>

const META: Record<ProviderId, { label: string; portal: string; host: string; note: string; guide: string }> = {
  tidal: {
    label: 'TIDAL',
    portal: 'https://developer.tidal.com/dashboard',
    host: 'developer.tidal.com',
    note: "Filled in with the extension's own app, so you can go straight to Log in. Change it only to use an app of your own.",
    guide: `${BRAND.repo}/blob/main/docs/setup-tidal.md`,
  },
  spotify: {
    label: 'Spotify',
    portal: 'https://developer.spotify.com/dashboard',
    host: 'developer.spotify.com',
    note: 'From your own Spotify app. No client secret is needed.',
    guide: `${BRAND.repo}/blob/main/docs/setup-spotify.md`,
  },
}

const clientId = $<HTMLInputElement>('clientId')
const loginBtn = $<HTMLButtonElement>('loginBtn')
const authError = $('authError')
let active: ProviderId = 'tidal'

document.title = `${BRAND.name} settings`
$('brand').textContent = BRAND.name

const saveClientId = (): Promise<unknown> => setSettings(active === 'tidal' ? { tidalClientId: clientId.value } : { spotifyClientId: clientId.value })

/** The login address only matters to someone using their own developer app. */
function showAddress(): void {
  $('addressSection').hidden = active === 'tidal' && ['', TIDAL.clientId].includes(clientId.value.trim())
}
clientId.addEventListener('input', showAddress)

/** Say it on the button for a moment, then put the label back. */
function flash(btn: HTMLElement, text: string, label: string): void {
  btn.textContent = text
  setTimeout(() => { btn.textContent = label }, 1500)
}

async function show(): Promise<void> {
  const s = await getSettings()
  active = s.provider
  const meta = META[active]
  $('providerTidal').setAttribute('aria-pressed', String(active === 'tidal'))
  $('providerSpotify').setAttribute('aria-pressed', String(active === 'spotify'))
  const portal = $<HTMLAnchorElement>('portalLink')
  portal.href = meta.portal
  portal.textContent = meta.host
  const guide = document.createElement('a')
  guide.href = meta.guide
  guide.target = '_blank'
  guide.rel = 'noopener'
  guide.textContent = 'Setup steps'
  $('credNote').replaceChildren(`${meta.note} `, guide)
  clientId.value = active === 'tidal' ? s.tidalClientId : s.spotifyClientId
  showAddress()
  loginBtn.textContent = `Log in to ${meta.label}`
  authError.textContent = ''
  disarm()
  showAuth(await send<AuthResult>({ type: 'GET_AUTH_STATE' }))
}

function showAuth(res: AuthResult): void {
  const connected = res.ok && res.connected
  $('statusText').textContent = `${connected ? 'Connected' : 'Not connected'} to ${META[active].label}.`
  loginBtn.hidden = connected
  $('logoutBtn').hidden = !connected
}

for (const [id, provider] of [['providerTidal', 'tidal'], ['providerSpotify', 'spotify']] as const) {
  $(id).addEventListener('click', async () => {
    await saveClientId()
    await setSettings({ provider })
    await show()
  })
}

$('saveCreds').addEventListener('click', async () => {
  await saveClientId()
  flash($('saveCreds'), 'Saved', 'Save')
})

$('copyRedirect').addEventListener('click', async () => {
  await navigator.clipboard.writeText($('redirectUri').textContent ?? '')
  flash($('copyRedirect'), 'Copied', 'Copy')
})

loginBtn.addEventListener('click', async () => {
  authError.textContent = ''
  await saveClientId()
  loginBtn.disabled = true
  try {
    const res = await send<AuthResult>({ type: 'LOGIN' })
    if (res.ok) showAuth(res)
    else authError.textContent = res.error
  } catch (err) {
    authError.textContent = err instanceof Error ? err.message : String(err)
  } finally {
    loginBtn.disabled = false
  }
})

$('logoutBtn').addEventListener('click', async () => showAuth(await send<AuthResult>({ type: 'LOGOUT' })))

// Forgetting takes a second click within three seconds.
const clearBtn = $('clearCacheBtn')
let armed: ReturnType<typeof setTimeout> | undefined
function disarm(): void {
  clearTimeout(armed)
  armed = undefined
  clearBtn.textContent = `Forget ${META[active].label} playlists`
}
clearBtn.addEventListener('click', async () => {
  if (!armed) {
    clearBtn.textContent = 'Click again to forget them'
    armed = setTimeout(disarm, 3000)
    return
  }
  disarm()
  const { removed } = await send<{ removed: number }>({ type: 'CLEAR_CACHE', provider: active })
  $('clearMsg').textContent = removed ? `Forgot ${removed}.` : 'There were none.'
})

void show()
void send<{ redirectUri: string }>({ type: 'GET_REDIRECT_URI' }).then((r) => { $('redirectUri').textContent = r.redirectUri })
