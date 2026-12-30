// Aired rows in, one show's playlist out. The same for either service.

import { BRAND } from '../shared/brand.ts'
import { showPlaylistName } from '../shared/config.ts'
import { findPiece, listedArtists, looksClassical, type Catalog } from '../shared/match.ts'
import type { Station } from '../shared/stations.ts'
import type { AddResult, AiredPiece, Album, BlockRequest, BlockResult, Match, Miss, MissReason, Track } from '../shared/types.ts'
import { ApiError, NeedsAuthError } from './oauth.ts'
import type { MusicProvider } from './provider.ts'
import { getDaily, recordAdded, setDaily } from './storage.ts'

/** Who a row credits, for a message about it. */
export function creditOf(p: AiredPiece): string {
  if (!p.artist || looksClassical(p)) return p.composer ?? p.artist ?? ''
  const names = listedArtists(p)
  return names.length > 3 ? `${names.slice(0, 2).join(', ')} and others` : names.join(', ') || p.artist
}

const missOf = (p: AiredPiece, reason: MissReason): Miss => ({ title: p.title, by: creditOf(p), reason })

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length) { const i = next++; results[i] = await fn(items[i]) }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

/** One lookup per album and query while a show is matched. */
function remembering(catalog: Catalog): Catalog {
  const albums = new Map<string, Promise<Album | null>>()
  const searches = new Map<string, Promise<Track[]>>()
  const once = <T>(map: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> => {
    const known = map.get(key) ?? load()
    map.set(key, known)
    return known
  }
  return {
    search: (q) => once(searches, q, () => catalog.search(q)),
    album: (id) => once(albums, id, () => catalog.album(id)),
  }
}

// ── Saving ──────────────────────────────────────────────────────────────────

// Saves to one playlist wait their turn. Two quick clicks on a new show would
// otherwise each find no playlist and make one.
const saving = new Map<string, Promise<unknown>>()
function inTurn<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (saving.get(key) ?? Promise.resolve()).then(fn)
  const settled = run.catch(() => {}).finally(() => { if (saving.get(key) === settled) saving.delete(key) })
  saving.set(key, settled)
  return run
}

interface Show { station: Station; program: string; airDate: string }

/** Add tracks to the show's playlist, making it only now that there is
 *  something to put in it. */
function save(provider: MusicProvider, show: Show, trackIds: string[]): Promise<{ playlistId: string; added: number }> {
  const key = [provider.id, show.station.slug, show.program, show.airDate].join('·')
  const create = async (): Promise<string> => {
    const id = await provider.createPlaylist(
      showPlaylistName(show.station.prefix, show.program, show.airDate),
      `Aired on ${show.station.label}, ${show.airDate}. Added with ${BRAND.name}, an unofficial listener project.`,
    )
    await setDaily(key, id)
    return id
  }

  return inTurn(key, async () => {
    const known = await getDaily(key)
    const wanted = [...new Set(trackIds)]
    let playlistId = known?.id ?? (await create())
    let todo = wanted.filter((id) => !known?.trackIds.includes(id))
    let added = 0
    let remade = !known
    while (todo.length) {
      const chunk = todo.slice(0, provider.addLimit)
      try {
        await provider.addItems(playlistId, chunk)
      } catch (err) {
        // The listener deleted the playlist: start it again, once.
        if (!(err instanceof ApiError) || err.status !== 404 || remade) throw err
        remade = true
        playlistId = await create()
        todo = wanted
        added = 0
        continue
      }
      await recordAdded(key, chunk)
      added += chunk.length
      todo = todo.slice(chunk.length)
    }
    return { playlistId, added }
  })
}

// ── Entry points ────────────────────────────────────────────────────────────

const failure = (err: unknown): { ok: false; error: string; needsAuth: boolean } => ({
  ok: false,
  error: err instanceof Error ? err.message : String(err),
  needsAuth: err instanceof NeedsAuthError,
})

export async function addPiece(provider: MusicProvider, piece: AiredPiece, station: Station): Promise<AddResult> {
  try {
    if (!(await provider.isConnected())) throw new NeedsAuthError(`Not connected to ${provider.label}.`)
    const match = await findPiece(piece, remembering(provider))
    if (!match.ok) return { ok: false, miss: missOf(piece, match.reason) }
    const { playlistId, added } = await save(provider, { station, program: piece.program, airDate: piece.airDate }, match.tracks.map((t) => t.id))
    return {
      ok: true,
      status: added ? 'added' : 'duplicate',
      playlistUrl: provider.playlistUrl(playlistId),
      matched: match.tracks.map((t) => t.title),
      by: match.performers.join(', ') || match.album || '',
      added,
    }
  } catch (err) {
    return failure(err)
  }
}

export async function addBlock(provider: MusicProvider, req: BlockRequest, onProgress: (done: number, total: number) => void): Promise<BlockResult> {
  try {
    if (!(await provider.isConnected())) throw new NeedsAuthError(`Not connected to ${provider.label}.`)
    const total = req.pieces.length
    const catalog = remembering(provider)
    let done = 0
    onProgress(0, total)
    const matches = await mapLimit(req.pieces, 2, async (piece): Promise<Match> => {
      try {
        return await findPiece(piece, catalog)
      } catch (err) {
        // One failed search shouldn't lose a four-hour show. A lost login does.
        if (err instanceof NeedsAuthError) throw err
        return { ok: false, reason: 'failed' }
      } finally {
        onProgress(++done, total)
      }
    })

    const misses = matches.flatMap((m, i) => (m.ok ? [] : [missOf(req.pieces[i], m.reason)]))
    const tracks = [...new Set(matches.flatMap((m) => (m.ok ? m.tracks.map((t) => t.id) : [])))]
    const result = { ok: true as const, pieces: total, piecesMatched: total - misses.length, misses }
    if (!tracks.length) return { ...result, tracksAdded: 0, alreadyThere: 0 }

    const { playlistId, added } = await save(provider, req, tracks)
    return { ...result, playlistUrl: provider.playlistUrl(playlistId), tracksAdded: added, alreadyThere: tracks.length - added }
  } catch (err) {
    return failure(err)
  }
}
