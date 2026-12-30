import { getSettings } from '../shared/settings.ts'
import { BLOCK_PORT, type AddResult, type AuthResult, type BlockMessage, type BlockRequest, type Message, type ProviderId } from '../shared/types.ts'
import { addBlock, addPiece } from './capture.ts'
import type { MusicProvider } from './provider.ts'
import { SpotifyProvider } from './spotify-provider.ts'
import { clearDaily } from './storage.ts'
import { TidalProvider } from './tidal-provider.ts'

const providers: Record<ProviderId, MusicProvider> = { tidal: new TidalProvider(), spotify: new SpotifyProvider() }
const active = async (): Promise<MusicProvider> => providers[(await getSettings()).provider] ?? providers.tidal

// Logins live in storage. The script on the playlist page has no use for them.
void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })

async function authState(p: MusicProvider): Promise<AuthResult> {
  return { ok: true, connected: await p.isConnected(), provider: p.id, service: p.label }
}

async function handle(msg: Message): Promise<AddResult | AuthResult | { redirectUri: string } | { ok: true; removed?: number }> {
  switch (msg.type) {
    case 'ADD_PIECE':
      return addPiece(await active(), msg.piece, msg.station)
    case 'GET_AUTH_STATE':
      return authState(await active())
    case 'LOGIN': {
      const p = await active()
      await p.login()
      return authState(p)
    }
    case 'LOGOUT': {
      const p = await active()
      await p.logout()
      return authState(p)
    }
    case 'GET_REDIRECT_URI':
      return { redirectUri: chrome.identity.getRedirectURL() }
    case 'OPEN_SETTINGS':
      await chrome.runtime.openOptionsPage()
      return { ok: true }
    case 'CLEAR_CACHE':
      return { ok: true, removed: await clearDaily(msg.provider) }
  }
}

chrome.runtime.onMessage.addListener((msg: Message, _sender, sendResponse) => {
  handle(msg).then(sendResponse, (err: unknown) => {
    sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) })
  })
  return true
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== BLOCK_PORT) return
  let open = true
  port.onDisconnect.addListener(() => { open = false })
  const post = (msg: BlockMessage): void => { if (open) port.postMessage(msg) }
  port.onMessage.addListener((req: BlockRequest) => {
    if (req?.type !== 'ADD_BLOCK') return
    void active()
      .then((p) => addBlock(p, req, (done, total) => post({ type: 'progress', done, total })))
      .catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : String(err) }))
      .then((result) => post({ type: 'result', result }))
  })
})
