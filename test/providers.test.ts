// Replies are shaped after each service's published API reference. No live
// service is called here.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { accessToken, logIn, NeedsAuthError } from '../src/background/oauth.ts'
import { SpotifyProvider } from '../src/background/spotify-provider.ts'
import { isoDurationMs, TidalProvider } from '../src/background/tidal-provider.ts'
import { fakeChrome, LOGGED_IN } from './chrome.ts'

type Call = { method: string; url: URL; body: unknown }
let calls: Call[]
let store: Record<string, unknown>

function serve(reply: (c: Call, n: number) => { status?: number; json?: unknown; headers?: Record<string, string> }): void {
  calls = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const body = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : init.body ? JSON.parse(String(init.body)) : undefined
    const call = { method: init.method ?? 'GET', url: new URL(url), body }
    calls.push(call)
    const r = reply(call, calls.length)
    return new Response(r.json === undefined ? '' : JSON.stringify(r.json), { status: r.status ?? 200, headers: r.headers })
  })
}
const paths = (): string[] => calls.map((c) => `${c.method} ${c.url.pathname}`)
beforeEach(() => { store = fakeChrome(LOGGED_IN).store })

describe('Spotify', () => {
  const spotify = new SpotifyProvider()
  it('searches ten at a time and keeps album credits', async () => {
    serve(() => ({ json: { tracks: { next: null, items: [null, { id: 'x', name: 'Wind Quintet: I. Allegretto', artists: [{ name: 'Danzi' }], duration_ms: 1000, disc_number: 1, track_number: 2, album: { id: 'a', name: 'Quintets', artists: [{ name: 'MTWQ' }] } }] } } }))
    expect(await spotify.search('danzi & friends')).toEqual([{ id: 'x', title: 'Wind Quintet: I. Allegretto', artists: ['Danzi'], albumId: 'a', album: 'Quintets', albumArtists: ['MTWQ'], durationMs: 1000, disc: 1, number: 2 }])
    expect(calls[0].url.searchParams.get('q')).toBe('danzi & friends')
    expect(calls[0].url.searchParams.get('limit')).toBe('10')
  })
  it('reads an album past its first page', async () => {
    const t = (n: number) => ({ id: `t${n}`, name: `T${n}`, artists: [], track_number: n, disc_number: 1 })
    serve((c) => c.url.pathname.endsWith('/tracks')
      ? { json: { items: [t(3)], next: null } }
      : { json: { id: 'a', name: 'Box', artists: [{ name: 'X' }], tracks: { items: [t(1), t(2)], next: 'more' } } })
    expect((await spotify.album('a'))?.tracks.map((x) => x.id)).toEqual(['t1', 't2', 't3'])
    expect(calls[1].url.searchParams.get('offset')).toBe('2')
  })
  it('uses the current playlist endpoints, private', async () => {
    serve(() => ({ status: 201, json: { id: 'p' } }))
    expect(await spotify.createPlaylist('WPR Simply Folk - 2026-12-20', 'd')).toBe('p')
    await spotify.addItems('p', ['a', 'b'])
    expect(paths()).toEqual(['POST /v1/me/playlists', 'POST /v1/playlists/p/items'])
    expect(calls[0].body).toMatchObject({ public: false })
    expect(calls[1].body).toEqual({ uris: ['spotify:track:a', 'spotify:track:b'] })
  })
  it('waits out a rate limit', async () => {
    serve((_, n) => (n === 1 ? { status: 429, headers: { 'Retry-After': '0.01' } } : { json: { tracks: { items: [], next: null } } }))
    expect(await spotify.search('x')).toEqual([])
    expect(calls).toHaveLength(2)
  })
})

describe('TIDAL', () => {
  const doc = (rel: string) => ({
    data: [{ id: 'q', type: 'searchResults', relationships: { [rel]: { data: [{ id: '9', type: 'artists' }, { id: '1', type: 'tracks' }] } } }],
    included: [
      { id: '1', type: 'tracks', attributes: { title: 'Rêverie', version: 'Remastered', duration: 'PT4M8S' }, relationships: { artists: { data: [{ id: '9', type: 'artists' }] }, albums: { data: [{ id: '5', type: 'albums' }] } } },
      { id: '9', type: 'artists', attributes: { name: 'Eugene Ormandy' } },
      { id: '5', type: 'albums', attributes: { title: 'Clair de Lune' } },
    ],
  })
  const reverie = [{ id: '1', title: 'Rêverie (Remastered)', artists: ['Eugene Ormandy'], albumId: '5', album: 'Clair de Lune', durationMs: 248_000 }]

  it('reads full search results', async () => {
    serve(() => ({ json: doc('tracks') }))
    expect(await new TidalProvider().search('ormandy reverie')).toEqual(reverie)
    expect(paths()).toEqual(['GET /v2/searchResults'])
    expect(calls[0].url.searchParams.get('filter[query]')).toBe('ormandy reverie')
  })
  it("falls back to Rawk On's search when that one is refused, and remembers", async () => {
    serve((c) => (c.url.pathname.endsWith('searchResults') ? { status: 404, json: {} } : { json: doc('directHits') }))
    const tidal = new TidalProvider()
    expect(await tidal.search('a')).toEqual(reverie)
    await tidal.search('b')
    expect(paths()).toEqual(['GET /v2/searchResults', 'GET /v2/searchSuggestions', 'GET /v2/searchSuggestions'])
  })
  it('puts album tracks in disc and track order across pages', async () => {
    const ref = (id: string, v: number, n: number) => ({ id, type: 'tracks', meta: { volumeNumber: v, trackNumber: n } })
    const inc = (id: string) => ({ id, type: 'tracks', attributes: { title: `T${id}`, duration: 'PT1M' } })
    serve((c) => {
      if (!c.url.pathname.endsWith('items')) return { json: { data: { id: '5', type: 'albums', attributes: { title: 'Box' } }, included: [{ id: '9', type: 'artists', attributes: { name: 'X' } }] } }
      return c.url.searchParams.get('page[cursor]')
        ? { json: { data: [ref('c', 1, 2)], included: [inc('c')] } }
        : { json: { data: [ref('b', 2, 1), ref('a', 1, 1)], included: [inc('a'), inc('b')], links: { next: '/albums/5/relationships/items?page%5Bcursor%5D=zz' } } }
    })
    const album = await new TidalProvider().album('5')
    expect(album?.tracks.map((t) => t.id)).toEqual(['a', 'c', 'b'])
    expect(album?.artists).toEqual(['X'])
  })
  it('says an album is missing rather than failing', async () => {
    serve(() => ({ status: 404, json: {} }))
    expect(await new TidalProvider().album('5')).toBeNull()
  })
  it('makes an unlisted playlist and adds tracks to it', async () => {
    serve(() => ({ status: 201, json: { data: { id: 'p', type: 'playlists' } } }))
    const tidal = new TidalProvider()
    expect(await tidal.createPlaylist('n', 'd')).toBe('p')
    await tidal.addItems('p', ['1'])
    expect(calls.map((c) => c.body)).toEqual([{ data: { type: 'playlists', attributes: { name: 'n', description: 'd', accessType: 'UNLISTED' } } }, { data: [{ type: 'tracks', id: '1' }] }])
  })
  it('reads durations', () => {
    expect(['PT2M58S', 'PT1H', 'PT', 'x', undefined].map((d) => isoDurationMs(d))).toEqual([178_000, 3_600_000, undefined, undefined, undefined])
  })
})

describe('logins', () => {
  const service = { label: 'TIDAL', tokenKey: 'tidalTokens', authorizeUrl: 'https://login.example/authorize', tokenUrl: 'https://auth.example/token', scopes: ['a', 'b'] }
  it('trades the code for tokens, and refuses a reply to some other login', async () => {
    serve(() => ({ json: { access_token: 'new', refresh_token: 'nr', expires_in: 100 } }))
    let asked!: URL
    await logIn(service, 'id', 'https://x.chromiumapp.org/', async (u) => {
      asked = new URL(u)
      return `https://x.chromiumapp.org/?code=c&state=${asked.searchParams.get('state')}`
    })
    expect(asked.searchParams.get('code_challenge_method')).toBe('S256')
    expect(calls[0].body).toMatchObject({ grant_type: 'authorization_code', code: 'c', client_id: 'id' })
    expect(store.tidalTokens).toMatchObject({ accessToken: 'new' })
    await expect(logIn(service, 'id', 'https://x.chromiumapp.org/', async () => 'https://x.chromiumapp.org/?code=c&state=other')).rejects.toThrow('not for this login')
  })
  it('renews once for searches running side by side', async () => {
    store.tidalTokens = { accessToken: 'old', refreshToken: 'r', expiresAt: 0 }
    serve(() => ({ json: { access_token: 'fresh', expires_in: 3600 } }))
    expect(await Promise.all([accessToken(service, 'id'), accessToken(service, 'id')])).toEqual(['fresh', 'fresh'])
    expect(calls).toHaveLength(1)
    expect(store.tidalTokens).toMatchObject({ refreshToken: 'r' })
  })
  it('forgets a login only when the service refuses it', async () => {
    store.tidalTokens = { accessToken: 'old', refreshToken: 'r', expiresAt: 0 }
    serve(() => ({ status: 503, json: {} }))
    await expect(accessToken(service, 'id')).rejects.toThrow('503')
    expect(store.tidalTokens).toBeDefined()
    serve(() => ({ status: 400, json: {} }))
    await expect(accessToken(service, 'id')).rejects.toBeInstanceOf(NeedsAuthError)
    expect(store.tidalTokens).toBeUndefined()
  })
})
