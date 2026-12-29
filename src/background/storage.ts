// What stays on this machine: logins, and which playlist belongs to which show.
//
// chrome.storage.local:
//   {provider}Tokens: Tokens
//   dailyPlaylists: { [key]: { id, trackIds } }   key: provider·station·program·date

import type { ProviderId, Tokens } from '../shared/types.ts'

export interface DailyPlaylist {
  id: string
  trackIds: string[]
}

export async function getTokens(key: string): Promise<Tokens | null> {
  return ((await chrome.storage.local.get(key))[key] as Tokens | undefined) ?? null
}

export async function setTokens(key: string, tokens: Tokens): Promise<void> {
  await chrome.storage.local.set({ [key]: tokens })
}

export async function clearTokens(key: string): Promise<void> {
  await chrome.storage.local.remove(key)
}

const DAILY = 'dailyPlaylists'
type DailyMap = Record<string, DailyPlaylist>

const readMap = async (): Promise<DailyMap> => ((await chrome.storage.local.get(DAILY))[DAILY] as DailyMap | undefined) ?? {}

// Every change reads the whole map and writes it back, so changes queue up:
// two at once would drop one.
let queue: Promise<unknown> = Promise.resolve()
function change<T>(fn: (map: DailyMap) => T): Promise<T> {
  const run = queue.then(async () => {
    const map = await readMap()
    const out = fn(map)
    await chrome.storage.local.set({ [DAILY]: map })
    return out
  })
  queue = run.catch(() => {})
  return run
}

export async function getDaily(key: string): Promise<DailyPlaylist | null> {
  await queue
  return (await readMap())[key] ?? null
}

export const setDaily = (key: string, id: string): Promise<void> => change((map) => { map[key] = { id, trackIds: [] } })

export const recordAdded = (key: string, ids: string[]): Promise<void> =>
  change((map) => { if (map[key]) map[key].trackIds = [...new Set([...map[key].trackIds, ...ids])] })

/** Forget one service's playlists. Nothing is deleted on the service. */
export const clearDaily = (provider: ProviderId): Promise<number> =>
  change((map) => {
    const mine = Object.keys(map).filter((k) => k.startsWith(`${provider}·`))
    for (const k of mine) delete map[k]
    return mine.length
  })
