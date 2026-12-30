// Runs inside the playlist frame on WPR's page: puts buttons on each row and
// hands what was clicked to the service worker.

import { blockSummary, reasonText } from '../shared/copy.ts'
import { detectStation, type Station } from '../shared/stations.ts'
import { BLOCK_PORT, type AddResult, type AiredPiece, type AuthResult, type BlockMessage, type BlockRequest, type BlockResult, type Message } from '../shared/types.ts'
import { collectBlock, withSlots } from './block.ts'
import { readRow, rowElements, rowKey } from './read.ts'
import { injectStyles, notify, renderBar, type Action, type ButtonState, type Part } from './ui.ts'

const station = detectStation(new URL(location.href))
if (station) start(station)

function start(station: Station): void {
  // What happened to each row, by what aired rather than by element: the list
  // recycles its elements as it scrolls.
  const states = new Map<string, ButtonState>()
  let service = 'TIDAL'
  let locked = false

  const send = <T>(msg: Message): Promise<T> => chrome.runtime.sendMessage(msg) as Promise<T>

  const refreshService = async (): Promise<void> => {
    const res = await send<AuthResult>({ type: 'GET_AUTH_STATE' })
    if (res.ok) service = res.service
  }

  function render(): void {
    for (const row of rowElements(document)) {
      const piece = readRow(row)
      if (!piece) continue
      const key = rowKey(piece)
      renderBar(row, key, piece.title, states.get(key) ?? 'idle', locked, (action, at) => void click(action, row, piece, at))
    }
  }

  function setState(key: string, state: ButtonState): void {
    states.set(key, state)
    render()
  }

  function fail(res: { error: string; needsAuth?: boolean }, at: number): void {
    const settings: Part = { button: 'Open settings', onClick: () => void send({ type: 'OPEN_SETTINGS' }).catch(() => {}) }
    notify({ kind: 'bad', at, lines: [res.needsAuth ? [`${res.error} `, settings] : [res.error]] })
  }

  async function click(action: Action, row: HTMLElement, piece: AiredPiece, at: number): Promise<void> {
    const key = rowKey(piece)
    try {
      await refreshService()
      if (action === 'piece') await addOne(piece, key, at)
      else await addMany(action, row, piece, at)
    } catch (err) {
      if (action === 'piece') setState(key, 'error')
      const text = err instanceof Error ? err.message : String(err)
      // Chrome cuts a page off from an extension that was updated under it.
      const stale = /context invalidated|Receiving end does not exist/i.test(text) || !chrome.runtime?.id
      fail({ error: stale ? 'The extension was updated. Reload this page to keep adding.' : text }, at)
    } finally {
      if (locked) { locked = false; render() }
    }
  }

  async function addOne(piece: AiredPiece, key: string, at: number): Promise<void> {
    setState(key, 'busy')
    // The next row's start says how long this one had on air.
    const visible = withSlots(rowElements(document).map(readRow).filter((r): r is AiredPiece => r !== null))
    const slotted = visible.find((r) => rowKey(r) === key) ?? piece
    const res = await send<AddResult>({ type: 'ADD_PIECE', piece: slotted, station })
    if (res.ok) {
      setState(key, res.status === 'added' ? 'done' : 'dupe')
      const [first, ...rest] = res.matched
      notify({
        kind: 'ok', at, ms: 9000,
        lines: [
          [{ strong: res.status === 'added' ? 'Added' : 'Already in the playlist' }, `: ${first}${rest.length ? ` and ${rest.length} more ${rest.length === 1 ? 'track' : 'tracks'}` : ''}${res.by ? `, ${res.by}` : ''}.`],
          [{ href: res.playlistUrl, text: `Open the playlist on ${service}` }],
        ],
      })
    } else if ('miss' in res) {
      setState(key, 'miss')
      notify({ kind: 'bad', at, ms: 12000, lines: [[{ strong: 'Nothing added' }, `: ${reasonText(res.miss.reason, service)}.`]] })
    } else {
      setState(key, 'error')
      fail(res, at)
    }
  }

  async function addMany(kind: 'hour' | 'show', row: HTMLElement, piece: AiredPiece, at: number): Promise<void> {
    locked = true
    render()
    notify({ kind: 'ok', at, lines: [[`Reading ${kind === 'hour' ? 'this hour' : piece.program} from the page…`]] })
    const pieces = await collectBlock(row, piece, kind)
    const res = await runBlock(
      { type: 'ADD_BLOCK', station, program: piece.program, airDate: pieces[0].airDate, pieces },
      (done, total) => notify({ kind: 'ok', at, lines: [[`Looking up ${total} ${total === 1 ? 'piece' : 'pieces'} on ${service}: ${done} done.`]] }),
    )
    if (!res.ok) return fail(res, at)
    const missed = new Set(res.misses.map((m) => m.title))
    for (const p of pieces) if (!missed.has(p.title)) states.set(rowKey(p), 'done')
    notify({
      kind: res.piecesMatched ? 'ok' : 'bad', at,
      lines: [
        [blockSummary(res, service)],
        ...(res.playlistUrl ? [[{ href: res.playlistUrl, text: `Open the playlist on ${service}` }]] : []),
        ...(res.misses.length ? [[{ strong: 'Left out' }]] : []),
      ],
      list: res.misses.map((m) => `${m.title}${m.by ? ` (${m.by})` : ''}: ${reasonText(m.reason, service)}.`),
    })
  }

  injectStyles()
  render()

  // The list redraws as it scrolls and whenever a new piece starts.
  let queued = false
  new MutationObserver(() => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; render() })
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] })
}

function runBlock(req: BlockRequest, onProgress: (done: number, total: number) => void): Promise<BlockResult> {
  return new Promise((resolve, reject) => {
    const port = chrome.runtime.connect({ name: BLOCK_PORT })
    port.onMessage.addListener((msg: BlockMessage) => {
      if (msg.type === 'progress') return onProgress(msg.done, msg.total)
      resolve(msg.result)
      port.disconnect()
    })
    port.onDisconnect.addListener(() => reject(new Error('Lost touch with the extension partway. Click again: anything already added is skipped.')))
    port.postMessage(req)
  })
}
