import { beforeEach, describe, expect, it } from 'vitest'
import { addBlock, addPiece } from '../src/background/capture.ts'
import { ApiError, NeedsAuthError } from '../src/background/oauth.ts'
import type { MusicProvider } from '../src/background/provider.ts'
import { clearDaily } from '../src/background/storage.ts'
import type { AiredPiece, Track } from '../src/shared/types.ts'
import { fakeChrome } from './chrome.ts'

const station = { slug: 'wpr-music', label: 'WPR Music', prefix: 'WPR' }
const song = (n: number, over: Partial<AiredPiece> = {}): AiredPiece => ({
  title: `Song Number ${n}`, program: 'Simply Folk', airDate: '2026-12-20', airMinute: 1020 + n * 4, artist: 'Heather Styka', album: 'Hello', ...over,
})

class FakeService implements MusicProvider {
  readonly id = 'tidal' as const
  readonly label = 'TIDAL'
  addLimit = 2
  playlists = new Map<string, { name: string; ids: string[] }>()
  made = 0
  connected = true
  broken = new Set<string>()
  async login() {}
  async logout() {}
  async isConnected() { return this.connected }
  async search(q: string): Promise<Track[]> {
    const n = q.match(/Song Number (\d+)/)?.[1]
    if (n && this.broken.has(n)) throw new ApiError(500, 'down')
    return n && Number(n) < 90 ? [{ id: `t${n}`, title: `Song Number ${n}`, artists: ['Heather Styka'], album: 'Hello' }] : []
  }
  async album() { return null }
  async createPlaylist(name: string) {
    await new Promise((r) => setTimeout(r, 5))
    const id = `p${++this.made}`
    this.playlists.set(id, { name, ids: [] })
    return id
  }
  async addItems(id: string, ids: string[]) {
    const p = this.playlists.get(id)
    if (!p) throw new ApiError(404, 'gone')
    expect(ids.length).toBeLessThanOrEqual(this.addLimit)
    p.ids.push(...ids)
  }
  playlistUrl(id: string) { return `https://tidal.com/playlist/${id}` }
}

const block = (pieces: AiredPiece[]) => ({ type: 'ADD_BLOCK' as const, station, program: pieces[0].program, airDate: pieces[0].airDate, pieces })
let service: FakeService
beforeEach(() => { fakeChrome(); service = new FakeService() })

describe('adding one piece', () => {
  it("makes the show's playlist, named for the day it aired", async () => {
    const res = await addPiece(service, song(1), station)
    expect(res).toMatchObject({ ok: true, status: 'added', matched: ['Song Number 1'], by: 'Heather Styka' })
    expect([...service.playlists.values()]).toEqual([{ name: 'WPR Simply Folk - 2026-12-20', ids: ['t1'] }])
  })
  it('makes no playlist when nothing matches', async () => {
    expect(await addPiece(service, song(95), station)).toEqual({ ok: false, miss: { title: 'Song Number 95', by: 'Heather Styka', reason: 'not-found' } })
    expect(service.made).toBe(0)
  })
  it('adds a track once', async () => {
    await addPiece(service, song(1), station)
    expect(await addPiece(service, song(1), station)).toMatchObject({ ok: true, status: 'duplicate', added: 0 })
    expect(service.playlists.get('p1')?.ids).toEqual(['t1'])
  })
  it('makes one playlist when two clicks land together', async () => {
    await Promise.all([1, 2, 3].map((n) => addPiece(service, song(n), station)))
    expect(service.made).toBe(1)
    expect(service.playlists.get('p1')?.ids.sort()).toEqual(['t1', 't2', 't3'])
  })
  it('keeps shows and days apart', async () => {
    await Promise.all([addPiece(service, song(1), station), addPiece(service, song(1, { program: 'Evening Jazz' }), station), addPiece(service, song(1, { airDate: '2026-12-27' }), station)])
    expect([...service.playlists.values()].map((p) => p.name).sort()).toEqual(['WPR Evening Jazz - 2026-12-20', 'WPR Simply Folk - 2026-12-20', 'WPR Simply Folk - 2026-12-27'])
    // All three were remembered, though they were written at the same moment.
    expect(await clearDaily('tidal')).toBe(3)
  })
  it('starts over when the playlist was deleted on the service', async () => {
    await addPiece(service, song(1), station)
    service.playlists.clear()
    expect(await addPiece(service, song(2), station)).toMatchObject({ ok: true, status: 'added', playlistUrl: 'https://tidal.com/playlist/p2' })
    expect(service.playlists.get('p2')?.ids).toEqual(['t2'])
  })
  it('asks for a login instead of searching without one', async () => {
    service.connected = false
    expect(await addPiece(service, song(1), station)).toMatchObject({ ok: false, needsAuth: true })
  })
})

describe('adding a show', () => {
  it('keeps air order, in chunks, and lists what it left out', async () => {
    const seen: number[] = []
    const res = await addBlock(service, block([1, 2, 95, 3, 4, 5].map((n) => song(n))), (done) => seen.push(done))
    expect(res).toMatchObject({ ok: true, pieces: 6, piecesMatched: 5, tracksAdded: 5, alreadyThere: 0, misses: [{ title: 'Song Number 95', reason: 'not-found' }] })
    expect(service.playlists.get('p1')?.ids).toEqual(['t1', 't2', 't3', 't4', 't5'])
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
  it('counts what a single Add already put there', async () => {
    await addPiece(service, song(2), station)
    expect(await addBlock(service, block([1, 2, 3].map((n) => song(n))), () => {})).toMatchObject({ tracksAdded: 2, alreadyThere: 1 })
  })
  it('makes no playlist when the whole show misses', async () => {
    const res = await addBlock(service, block([95, 96].map((n) => song(n))), () => {})
    expect(res).toMatchObject({ ok: true, piecesMatched: 0 })
    expect(res).not.toHaveProperty('playlistUrl')
    expect(service.made).toBe(0)
  })
  it('gets past one failed search and says which it was', async () => {
    service.broken.add('2')
    expect(await addBlock(service, block([1, 2, 3].map((n) => song(n))), () => {})).toMatchObject({ ok: true, piecesMatched: 2, misses: [{ title: 'Song Number 2', reason: 'failed' }] })
  })
  it('stops when the login is lost', async () => {
    service.search = async () => { throw new NeedsAuthError('Your TIDAL login expired.') }
    expect(await addBlock(service, block([song(1)]), () => {})).toMatchObject({ ok: false, needsAuth: true })
  })
  it('puts back the whole show when its playlist was deleted', async () => {
    await addBlock(service, block([1, 2, 3].map((n) => song(n))), () => {})
    service.playlists.clear()
    expect(await addBlock(service, block([1, 2, 3, 4].map((n) => song(n))), () => {})).toMatchObject({ tracksAdded: 4, alreadyThere: 0 })
    expect(service.playlists.get('p2')?.ids).toEqual(['t1', 't2', 't3', 't4'])
  })
})
