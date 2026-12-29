// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://cadence.nprstations.org/widgets/iframe/playlist?channelId=30ec5dd9-90b2-442f-a528-027915d4ce31"}
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { collectBlock } from '../src/content/block.ts'
import { readRow } from '../src/content/read.ts'
import type { AddResult, BlockRequest, BlockResult, Message } from '../src/shared/types.ts'
import { rawRows, rowElement, type RawRow } from './page.ts'

const ROW = 100
const VIEW = 600

/** A list like the page's: only rows near the viewport exist, elements are
 *  reused as it scrolls, and older rows load on reaching the top. */
class VirtualList {
  el = document.createElement('div')
  private slots: HTMLElement[] = []
  private top = 0
  constructor(private rows: RawRow[], private older: RawRow[] = []) {
    this.el.style.overflowY = 'auto'
    Object.defineProperties(this.el, {
      scrollHeight: { get: () => this.rows.length * ROW },
      clientHeight: { get: () => VIEW },
      scrollTop: { get: () => this.top, set: (v: number) => this.scroll(v) },
    })
    document.body.replaceChildren(this.el)
    this.scroll(Infinity)
  }
  private scroll(v: number): void {
    this.top = Math.max(0, Math.min(v, this.rows.length * ROW - VIEW))
    if (this.top === 0 && this.older.length) {
      const more = this.older
      this.older = []
      setTimeout(() => { this.rows = [...more, ...this.rows]; this.top += more.length * ROW; this.draw() }, 60)
    }
    this.draw()
  }
  private draw(): void {
    const first = Math.max(0, Math.floor(this.top / ROW) - 1)
    const shown = this.rows.slice(first, first + VIEW / ROW + 2)
    shown.forEach((r, i) => {
      const li = rowElement(document, r)
      const slot = this.slots[i]
      if (!slot) { this.slots[i] = li; this.el.append(li); return }
      // Reuse the element, as React does: new label and contents, same article.
      const article = slot.querySelector('article')!
      const fresh = li.querySelector('article')!
      article.setAttribute('aria-label', fresh.getAttribute('aria-label')!)
      article.firstElementChild!.replaceWith(fresh.firstElementChild!)
    })
    for (const extra of this.slots.splice(shown.length)) extra.remove()
  }
  row(title: string): HTMLElement {
    return [...this.el.querySelectorAll('article')].find((a) => a.querySelector('h3')?.textContent === title)!
  }
}

const at = (minute: number, day = 20): string => {
  const h = Math.floor(minute / 60)
  return `${h % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'} Dec ${day}, 2026`
}
const show = (program: string, from: number, n: number, name: string, day = 20): RawRow[] =>
  Array.from({ length: n }, (_, i) => ({ at: at(from + i * 5, day), program, title: `${name} ${i + 1}`, fields: [['ARTIST', 'Heather Styka']] }))

describe('collecting a show from a list that only keeps a few rows', () => {
  const before = show('Classics', 900, 24, 'Classic')
  const folk = show('Simply Folk', 1020, 48, 'Folk')
  const after = show('Overnight', 0, 12, 'Night', 21)
  const fast = { settleMs: 1, loadMs: 400 }

  it('gets every row once, in air order, and puts the page back', async () => {
    const list = new VirtualList([...before, ...folk, ...after])
    list.el.scrollTop = (24 + 20) * ROW
    const start = list.el.scrollTop
    const row = list.row('Folk 22')
    const got = await collectBlock(row, readRow(row)!, 'show', fast)
    expect(got.map((p) => p.title)).toEqual(folk.map((r) => r.title))
    expect(got[0].slotMinutes).toBe(5)
    expect(list.el.scrollTop).toBe(start)
  })
  it('waits for older rows when the show starts above what is loaded', async () => {
    const list = new VirtualList([...folk.slice(30), ...after], [...before, ...folk.slice(0, 30)])
    list.el.scrollTop = 3 * ROW
    const row = list.row('Folk 34')
    const got = await collectBlock(row, readRow(row)!, 'show', fast)
    expect(got.map((p) => p.title)).toEqual(folk.map((r) => r.title))
    // Same row at the same height, though 54 rows were added above it.
    expect(list.el.scrollTop).toBe((3 + 54) * ROW)
  })
  it('takes just the hour', async () => {
    const list = new VirtualList([...before, ...folk, ...after])
    list.el.scrollTop = (24 + 12) * ROW
    const row = list.row('Folk 14')
    expect((await collectBlock(row, readRow(row)!, 'hour', fast)).map((p) => p.title)).toEqual(folk.slice(12, 24).map((r) => r.title))
  })
  it('stops at the live end of the list', async () => {
    const list = new VirtualList([...before, ...folk.slice(0, 10)])
    const row = list.row('Folk 9')
    expect(await collectBlock(row, readRow(row)!, 'show', fast)).toHaveLength(10)
  })
})

describe('the buttons', () => {
  let sent: Message[]
  let add: () => Promise<AddResult>
  let blockReply: BlockResult
  let blockSent: BlockRequest | undefined

  const frame = (): Promise<void> => new Promise((r) => setTimeout(r, 40))
  const button = (row: HTMLElement, action: string): HTMLButtonElement => row.querySelector(`[data-action="${action}"]`)!
  const note = (): string => document.querySelector('.wiscon-note')?.textContent ?? ''

  beforeAll(async () => {
    vi.stubGlobal('chrome', {
      runtime: {
        id: 'x',
        sendMessage: async (m: Message) => {
          sent.push(m)
          if (m.type === 'GET_AUTH_STATE') return { ok: true, connected: true, provider: 'spotify', service: 'Spotify' }
          if (m.type === 'ADD_PIECE') return add()
        },
        connect: () => {
          const listeners: Array<(m: unknown) => void> = []
          return {
            onMessage: { addListener: (f: (m: unknown) => void) => listeners.push(f) },
            onDisconnect: { addListener: () => {} },
            disconnect: () => {},
            postMessage: (r: BlockRequest) => { blockSent = r; setTimeout(() => listeners.forEach((f) => f({ type: 'result', result: blockReply })), 1) },
          }
        },
      },
    })
    sent = []
    new VirtualList(rawRows)
    await import('../src/content/main.ts')
  })
  beforeEach(() => { sent = []; blockSent = undefined; document.querySelector('.wiscon-note')?.remove() })

  it('puts three on every row, without changing what the row says', async () => {
    const list = new VirtualList(rawRows.slice(0, 20))
    await frame()
    for (const article of list.el.querySelectorAll('article')) {
      expect(article.querySelectorAll('.wiscon-btn')).toHaveLength(3)
      const title = article.querySelector('h3')!.textContent
      expect(readRow(article)).toMatchObject(({ ...readRow(rowElement(document, rawRows.find((r) => r.title === title && article.getAttribute('aria-label')!.includes(r.at))!).querySelector('article')!) }))
    }
  })

  it('adds a piece with its time on air, and the mark follows the piece, not the element', async () => {
    const list = new VirtualList([...show('Classics', 600, 8, 'Early'), ...show('Simply Folk', 1020, 30, 'Folk')])
    await frame()
    const row = list.row('Folk 27')
    add = async () => ({ ok: true, status: 'added', playlistUrl: 'https://open.spotify.com/playlist/p', matched: ['Folk <b>27</b>', 'Two', 'Three'], by: 'Heather Styka', added: 3 })
    button(row, 'piece').click()
    await frame()
    expect(sent.find((m) => m.type === 'ADD_PIECE')).toMatchObject({ piece: { title: 'Folk 27', slotMinutes: 5 }, station: { slug: 'wpr-music' } })
    expect(button(row, 'piece').textContent).toBe('Added')
    expect(note()).toContain('Added: Folk <b>27</b> and 2 more tracks, Heather Styka.')
    expect(document.querySelector('.wiscon-note a')?.getAttribute('href')).toBe('https://open.spotify.com/playlist/p')

    list.el.scrollTop = 0
    await frame()
    expect([...list.el.querySelectorAll('[data-action="piece"]')].map((b) => b.textContent)).not.toContain('Added')
    list.el.scrollTop = 1e9
    await frame()
    expect(button(list.row('Folk 27'), 'piece').textContent).toBe('Added')
    expect(button(list.row('Folk 28'), 'piece').textContent).toBe('Add')
  })

  it('says why nothing was added', async () => {
    const list = new VirtualList(show('Met', 720, 8, 'Aria'))
    await frame()
    add = async () => ({ ok: false, miss: { title: 'x', by: 'y', reason: 'live' } })
    button(list.row('Aria 8'), 'piece').click()
    await frame()
    expect(note()).toContain("Nothing added: a live broadcast or concert, so there's no recording to add.")
  })

  it('offers Settings when the login is missing', async () => {
    const list = new VirtualList(show('Jazz', 1200, 8, 'Tune'))
    await frame()
    add = async () => ({ ok: false, error: 'Not connected to Spotify.', needsAuth: true })
    button(list.row('Tune 8'), 'piece').click()
    await frame()
    expect(note()).toContain('Not connected to Spotify.')
    document.querySelector<HTMLButtonElement>('.wiscon-link')!.click()
    expect(sent.at(-1)).toEqual({ type: 'OPEN_SETTINGS' })
  })

  it('adds a show and lists what was left out', async () => {
    const list = new VirtualList([...show('Classics', 900, 10, 'Classic'), ...show('Simply Folk', 1020, 12, 'Song'), ...show('Overnight', 0, 8, 'Night', 21)])
    list.el.scrollTop = 12 * ROW
    await frame()
    blockReply = { ok: true, playlistUrl: 'https://open.spotify.com/playlist/p', pieces: 12, piecesMatched: 11, tracksAdded: 11, alreadyThere: 0, misses: [{ title: 'Song 3', by: 'Heather Styka', reason: 'other-recording' }] }
    button(list.row('Song 5'), 'show').click()
    await frame()
    expect(button(list.el.querySelector('article')!, 'show').disabled).toBe(true)
    await vi.waitFor(() => expect(note()).toContain('Found 11 of 12 pieces on Spotify. Added 11 tracks.'), { timeout: 8000 })
    expect(blockSent).toMatchObject({ program: 'Simply Folk', airDate: '2026-12-20' })
    expect(blockSent?.pieces).toHaveLength(12)
    expect(note()).toContain('Song 3 (Heather Styka): Spotify seems to have it only by other performers.')
    expect(button(list.row('Song 5'), 'show').disabled).toBe(false)
    expect(button(list.row('Song 5'), 'piece').textContent).toBe('Added')
    expect(button(list.row('Song 3') , 'piece').textContent).toBe('Add')
  }, 10_000)
})
