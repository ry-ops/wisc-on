import { DEBUG, TIDAL } from '../shared/config.ts'
import { getSettings } from '../shared/settings.ts'
import type { Album, Track } from '../shared/types.ts'
import { accessToken, ApiError, authorizeViaTab, logIn, NeedsAuthError, retryDelay, sleep, type Service } from './oauth.ts'
import type { MusicProvider } from './provider.ts'
import { clearTokens, getTokens } from './storage.ts'

const SERVICE: Service = { label: 'TIDAL', tokenKey: 'tidalTokens', ...TIDAL }

interface Ref { id: string; type: string; meta?: { trackNumber?: number; volumeNumber?: number } }
interface Resource extends Ref {
  attributes?: Record<string, unknown>
  relationships?: Record<string, { data?: Ref | Ref[] } | undefined>
}
interface Doc {
  data?: Resource | Resource[]
  included?: Resource[]
  links?: { next?: string; meta?: { nextCursor?: string } }
}

const list = <T>(x: T | T[] | undefined): T[] => (Array.isArray(x) ? x : x ? [x] : [])
const text = (r: Resource | undefined, key: string): string | undefined => {
  const v = r?.attributes?.[key]
  return typeof v === 'string' ? v : undefined
}

/** "PT1H2M58S" → milliseconds. */
export function isoDurationMs(v: string | undefined): number | undefined {
  const m = v?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/)
  if (!m || !(m[1] || m[2] || m[3])) return undefined
  return Math.round((Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)) * 1000)
}

/** TIDAL keeps "Live" or "Remastered" apart from the title. */
function titleOf(r: Resource | undefined): string {
  const title = text(r, 'title') ?? ''
  const version = text(r, 'version')
  return version && !title.includes(version) ? `${title} (${version})` : title
}

export class TidalProvider implements MusicProvider {
  readonly id = 'tidal' as const
  readonly label = SERVICE.label
  readonly addLimit = 20

  /** Set once /searchResults turns this app away, until the worker restarts. */
  private suggestionsOnly = false

  async login(): Promise<void> {
    const { tidalClientId } = await getSettings()
    const redirect = chrome.identity.getRedirectURL()
    await logIn(SERVICE, tidalClientId, redirect, (url) => authorizeViaTab(url, redirect))
  }

  logout(): Promise<void> {
    return clearTokens(SERVICE.tokenKey)
  }

  async isConnected(): Promise<boolean> {
    return (await getTokens(SERVICE.tokenKey)) !== null
  }

  private async api(path: string, opts: { query?: Record<string, string>; body?: unknown } = {}, attempt = 0): Promise<Doc> {
    const token = await accessToken(SERVICE, (await getSettings()).tidalClientId)
    const url = new URL(TIDAL.apiBase + path)
    url.searchParams.set('countryCode', TIDAL.countryCode)
    for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v)

    const res = await fetch(url.toString(), {
      method: opts.body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.api+json',
        ...(opts.body ? { 'Content-Type': 'application/vnd.api+json' } : {}),
      },
      ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
    })
    if (DEBUG) console.log('[wisc-on/tidal]', opts.body ? 'POST' : 'GET', url.pathname, res.status)
    if (res.status === 429 && attempt < 5) {
      await sleep(retryDelay(res, attempt))
      return this.api(path, opts, attempt + 1)
    }
    if (res.status === 401) throw new NeedsAuthError('Your TIDAL login expired.')
    const body = await res.text()
    if (!res.ok) throw new ApiError(res.status, `TIDAL ${res.status}: ${body.slice(0, 300)}`)
    return body ? (JSON.parse(body) as Doc) : {}
  }

  // ── Search ────────────────────────────────────────────────────────────────

  async search(query: string): Promise<Track[]> {
    if (!this.suggestionsOnly) {
      try {
        const found = await this.searchBy('/searchResults', 'tracks', query)
        if (found.length) return found
      } catch (err) {
        // Full search returns more, but only suggestions have been proven with
        // this app (Rawk On uses them). TIDAL has retired search paths before.
        if (!(err instanceof ApiError) || err.status >= 500 || err.status === 429) throw err
        this.suggestionsOnly = true
      }
    }
    return this.searchBy('/searchSuggestions', 'directHits', query)
  }

  private async searchBy(path: string, rel: string, query: string): Promise<Track[]> {
    const doc = await this.api(path, { query: { 'filter[query]': query, include: `${rel},${rel}.artists,${rel}.albums` } })
    const byKey = new Map((doc.included ?? []).map((r) => [`${r.type}/${r.id}`, r]))
    const hits = list(list(doc.data)[0]?.relationships?.[rel]?.data).filter((r) => r.type === 'tracks')
    return hits.slice(0, 20).flatMap((hit): Track[] => {
      const t = byKey.get(`tracks/${hit.id}`)
      if (!t) return []
      const album = byKey.get(`albums/${list(t.relationships?.albums?.data)[0]?.id}`)
      return [{
        id: t.id,
        title: titleOf(t),
        artists: list(t.relationships?.artists?.data).map((r) => text(byKey.get(`artists/${r.id}`), 'name')).filter((n): n is string => Boolean(n)),
        albumId: album?.id,
        album: text(album, 'title'),
        durationMs: isoDurationMs(text(t, 'duration')),
      }]
    })
  }

  // ── Albums ────────────────────────────────────────────────────────────────

  async album(id: string): Promise<Album | null> {
    try {
      const doc = await this.api(`/albums/${encodeURIComponent(id)}`, { query: { include: 'artists' } })
      const title = text(list(doc.data)[0], 'title') ?? ''
      const artists = (doc.included ?? []).filter((r) => r.type === 'artists').map((r) => text(r, 'name')).filter((n): n is string => Boolean(n))
      const tracks = await this.albumTracks(id)
      return { id, title, artists, tracks: tracks.map((t) => ({ ...t, albumId: id, album: title, albumArtists: artists })) }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
  }

  private async albumTracks(id: string): Promise<Track[]> {
    const tracks: Track[] = []
    let query: Record<string, string> = { include: 'items' }
    for (let page = 0; page < 40; page++) {
      const doc = await this.api(`/albums/${encodeURIComponent(id)}/relationships/items`, { query })
      const byId = new Map((doc.included ?? []).filter((r) => r.type === 'tracks').map((r) => [r.id, r]))
      const refs = list(doc.data)
      for (const ref of refs) {
        const t = byId.get(ref.id)
        if (ref.type !== 'tracks' || !t) continue
        tracks.push({ id: ref.id, title: titleOf(t), artists: [], durationMs: isoDurationMs(text(t, 'duration')), disc: ref.meta?.volumeNumber, number: ref.meta?.trackNumber })
      }
      // links.next can be relative; only its cursor matters.
      const next = doc.links?.next
      const cursor = (next && new URL(next, `${TIDAL.apiBase}/`).searchParams.get('page[cursor]')) || doc.links?.meta?.nextCursor
      if (!cursor || !refs.length) break
      query = { include: 'items', 'page[cursor]': cursor }
    }
    return tracks.sort((a, b) => (a.disc ?? 1) - (b.disc ?? 1) || (a.number ?? 0) - (b.number ?? 0))
  }

  // ── Playlists ─────────────────────────────────────────────────────────────

  async createPlaylist(name: string, description: string): Promise<string> {
    const doc = await this.api('/playlists', { body: { data: { type: 'playlists', attributes: { name, description, accessType: 'UNLISTED' } } } })
    const id = list(doc.data)[0]?.id
    if (!id) throw new Error('TIDAL made a playlist but returned no id.')
    return id
  }

  async addItems(playlistId: string, trackIds: string[]): Promise<void> {
    await this.api(`/playlists/${playlistId}/relationships/items`, { body: { data: trackIds.map((id) => ({ type: 'tracks', id })) } })
  }

  playlistUrl(playlistId: string): string {
    return `https://tidal.com/playlist/${playlistId}`
  }
}
