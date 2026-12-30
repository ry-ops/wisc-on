import { TIDAL } from './config.ts'
import type { ProviderId } from './types.ts'

export interface Settings {
  provider: ProviderId
  tidalClientId: string
  spotifyClientId: string
}

/** Named when this was Wisc On. It stays, or an update would forget which
 *  service people chose and the Client IDs they pasted. */
export const SETTINGS_KEY = 'wiscOnSettings'

export async function getSettings(): Promise<Settings> {
  const out = await chrome.storage.local.get(SETTINGS_KEY)
  const saved = (out[SETTINGS_KEY] as Partial<Settings> | undefined) ?? {}
  return {
    provider: saved.provider ?? 'tidal',
    tidalClientId: saved.tidalClientId?.trim() || TIDAL.clientId,
    spotifyClientId: saved.spotifyClientId?.trim() || '',
  }
}

export async function setSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings()
  const next: Settings = {
    provider: patch.provider ?? current.provider,
    tidalClientId: (patch.tidalClientId ?? current.tidalClientId).trim(),
    spotifyClientId: (patch.spotifyClientId ?? current.spotifyClientId).trim(),
  }
  await chrome.storage.local.set({ [SETTINGS_KEY]: next })
  return next
}
