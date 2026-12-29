import { DEBUG, SPOTIFY } from '../shared/config.ts'
import { getSettings } from '../shared/settings.ts'
import type { Album, Track } from '../shared/types.ts'
import { accessToken, ApiError, logIn, NeedsAuthError, retryDelay, sleep, type Service } from './oauth.ts'
import type { MusicProvider } from './provider.ts'
import { clearTokens, getTokens } from './storage.ts'

const SERVICE: Service = { label: 'Spotify', tokenKey: 'spotifyTokens', ...SPOTIFY }

interface Named { name: string }
interface SpotifyAlbumRef { id: string; name: string; artists?: Named[] }
interface SpotifyTrack {
  id: string | null
  name: string
  artists: Named[]
  album?: SpotifyAlbumRef
  duration_ms?: number
  disc_number?: number
  track_number?: number
}
interface Page<T> { items: T[]; next: string | null }

const names = (list: Named[] | undefined): string[] => (list ?? []).map((a) => a.name)

function toTrack(t: SpotifyTrack, album: SpotifyAlbumRef | undefined): Track {
  return {
    id: t.id ?? '',
    title: t.name,
    artists: names(t.artists),
    albumId: album?.id,
    album: album?.name,
    albumArtists: names(album?.artists),
    durationMs: t.duration_ms,
    disc: t.disc_number,
    number: t.track_number,
  }
}

export class SpotifyProvider implements MusicProvider {
  readonly id = 'spotify' as const
  readonly label = SERVICE.label
  readonly addLimit = 100

  async login(): Promise<void> {
    const { spotifyClientId } = await getSettings()
    await logIn(SERVICE, spotifyClientId, chrome.identity.getRedirectURL(), (url) => chrome.identity.launchWebAuthFlow({ url, interactive: true }))
  }

  logout(): Promise<void> {
    return clearTokens(SERVICE.tokenKey)
  }

  async isConnected(): Promise<boolean> {
    return (await getTokens(SERVICE.tokenKey)) !== null
  }

  private async api<T>(path: string, body?: unknown, attempt = 0): Promise<T> {
    const token = await accessToken(SERVICE, (await getSettings()).spotifyClientId)
    const res = await fetch(SPOTIFY.apiBase + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    if (DEBUG) console.log('[wisc-on/spotify]', body ? 'POST' : 'GET', path, res.status)
    if (res.status === 429 && attempt < 5) {
      await sleep(retryDelay(res, attempt))
      return this.api<T>(path, body, attempt + 1)
    }
    if (res.status === 401) throw new NeedsAuthError('Your Spotify login expired.')
    const text = await res.text()
    if (!res.ok) throw new ApiError(res.status, `Spotify ${res.status}: ${text.slice(0, 300)}`)
    return (text ? JSON.parse(text) : {}) as T
  }

  async search(query: string): Promise<Track[]> {
    // 10 is the most Spotify gives a personal app per search since February 2026.
    const params = new URLSearchParams({ q: query, type: 'track', limit: '10' })
    const res = await this.api<{ tracks?: Page<SpotifyTrack | null> }>(`/search?${params}`)
    return (res.tracks?.items ?? []).filter((t): t is SpotifyTrack => Boolean(t?.id)).map((t) => toTrack(t, t.album))
  }

  async album(id: string): Promise<Album | null> {
    try {
      const a = await this.api<SpotifyAlbumRef & { tracks: Page<SpotifyTrack> }>(`/albums/${encodeURIComponent(id)}`)
      const items = [...a.tracks.items]
      let next = a.tracks.next
      while (next && items.length < 500) {
        const page: Page<SpotifyTrack> = await this.api(`/albums/${encodeURIComponent(id)}/tracks?limit=50&offset=${items.length}`)
        if (!page.items.length) break
        items.push(...page.items)
        next = page.next
      }
      return { id: a.id, title: a.name, artists: names(a.artists), tracks: items.filter((t) => t.id).map((t) => toTrack(t, a)) }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    }
  }

  async createPlaylist(name: string, description: string): Promise<string> {
    // /users/{id}/playlists answers 403 now; /me/playlists is the current one.
    const res = await this.api<{ id?: string }>('/me/playlists', { name, description, public: false })
    if (!res.id) throw new Error('Spotify made a playlist but returned no id.')
    return res.id
  }

  async addItems(playlistId: string, trackIds: string[]): Promise<void> {
    // /tracks answers 403 now; /items is the current one.
    await this.api(`/playlists/${playlistId}/items`, { uris: trackIds.map((id) => `spotify:track:${id}`) })
  }

  playlistUrl(playlistId: string): string {
    return `https://open.spotify.com/playlist/${playlistId}`
  }
}
