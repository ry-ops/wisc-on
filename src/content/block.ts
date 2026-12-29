// Collecting a whole show, or one hour of it.
//
// The page is one long list with no show or hour headings, and only the rows
// near the viewport exist: about ten out of hundreds. So this starts at the
// row that was clicked and scrolls outward, collecting until the show ends.

import type { AiredPiece } from '../shared/types.ts'
import { minutesBetween, readRow, rowElements, rowKey } from './read.ts'

export type BlockKind = 'hour' | 'show'

/** Two rows more than this far apart are two broadcasts. With the page
 *  filtered to one show, last week's edition sits right above this week's. */
const SAME_BROADCAST_MINUTES = 240

const hourOf = (p: AiredPiece): string => `${p.airDate} ${Math.floor(p.airMinute / 60)}`

/** The part of `rows` (in air order) that belongs with `anchor`. `closed`
 *  says whether each end was seen, or the rows ran out first. */
export function blockAround(
  rows: AiredPiece[],
  anchor: AiredPiece,
  kind: BlockKind,
): { rows: AiredPiece[]; closedAbove: boolean; closedBelow: boolean } {
  const at = rows.findIndex((r) => rowKey(r) === rowKey(anchor))
  if (at < 0) return { rows: [anchor], closedAbove: false, closedBelow: false }
  const together = (a: AiredPiece, b: AiredPiece): boolean =>
    a.program === b.program &&
    minutesBetween(a, b) <= SAME_BROADCAST_MINUTES &&
    (kind === 'show' || hourOf(a) === hourOf(b))
  let from = at
  let to = at
  while (from > 0 && together(rows[from - 1], rows[from])) from--
  while (to < rows.length - 1 && together(rows[to], rows[to + 1])) to++
  return { rows: withSlots(rows).slice(from, to + 1), closedAbove: from > 0, closedBelow: to < rows.length - 1 }
}

/** Fill in how long each row had on air, from when the next one started. */
export function withSlots(rows: AiredPiece[]): AiredPiece[] {
  return rows.map((r, i) => {
    const next = rows[i + 1]
    const gap = next ? minutesBetween(r, next) : 0
    return gap > 0 && gap <= SAME_BROADCAST_MINUTES ? { ...r, slotMinutes: gap } : r
  })
}

/** Rows seen so far, in the order the page has them. */
export class RowLog {
  private rows: AiredPiece[] = []

  /** Merge one screenful. Screens overlap, so new rows go next to known ones. */
  add(screen: AiredPiece[]): boolean {
    const known = new Map(this.rows.map((r, i) => [rowKey(r), i]))
    const fresh = screen.filter((r) => !known.has(rowKey(r)))
    if (!fresh.length) return false
    const merged = [...this.rows]
    let insertAt = -1
    for (const r of screen) {
      const i = merged.findIndex((m) => rowKey(m) === rowKey(r))
      if (i >= 0) { insertAt = i + 1; continue }
      if (insertAt < 0) {
        // Nothing known above it yet: place it by air time.
        const later = merged.findIndex((m) => minutesBetween(r, m) > 0 || screen.some((s) => rowKey(s) === rowKey(m)))
        insertAt = later < 0 ? merged.length : later
      }
      merged.splice(insertAt++, 0, r)
    }
    this.rows = merged
    return true
  }

  all(): AiredPiece[] {
    return this.rows
  }
}

function scrollerOf(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export async function collectBlock(row: HTMLElement, anchor: AiredPiece, kind: BlockKind, opts = { settleMs: 120, loadMs: 4000 }): Promise<AiredPiece[]> {
  const scroller = scrollerOf(row)
  const log = new RowLog()
  const read = (): boolean => log.add(rowElements(scroller).map(readRow).filter((r): r is AiredPiece => r !== null))
  read()
  const startTop = scroller.scrollTop
  const startHeight = scroller.scrollHeight

  for (const direction of [-1, 1] as const) {
    // A show runs a few hours at most; the cap only guards against a page
    // that never stops loading.
    for (let step = 0; step < 120; step++) {
      const b = blockAround(log.all(), anchor, kind)
      if (direction < 0 ? b.closedAbove : b.closedBelow) break
      const before = scroller.scrollTop
      scroller.scrollTop = before + direction * Math.max(200, scroller.clientHeight * 0.7)
      await sleep(opts.settleMs)
      if (read() || scroller.scrollTop !== before) continue
      // At the end of what's loaded. The page fetches older or newer rows
      // when it gets here, so give it a moment before calling it the end.
      let grew = false
      for (let waited = 0; waited < opts.loadMs && !grew; waited += 200) {
        await sleep(200)
        grew = read()
      }
      if (!grew) break
    }
    if (direction < 0) {
      // Back to the clicked row before going the other way. Older rows may
      // have been added above it, so measure from the bottom.
      scroller.scrollTop = startTop + (scroller.scrollHeight - startHeight)
      await sleep(opts.settleMs)
      read()
    }
  }
  scroller.scrollTop = startTop + (scroller.scrollHeight - startHeight)
  return blockAround(log.all(), anchor, kind).rows
}
