// Reading rows off the playlist widget.
//
// The widget's markup carries good accessibility labels, and those are what
// this relies on: an article named "<title> from <show> at <time> <date>", a
// heading with the title, and one paragraph per field ("COMPOSER: …"). Class
// names are generated and change with every release, so none are used.

import type { AiredPiece } from '../shared/types.ts'

export const LIST = '[role="list"][aria-label="Song results"], ul[aria-label="Song results"]'
const ROW = 'article, [role="article"]'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const WHEN = /(\d{1,2}):(\d{2})\s*([AP])M\s+([A-Z][a-z]{2})[a-z]*\.?\s+(\d{1,2}),\s*(\d{4})/

const clean = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim()

export function rowElements(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(ROW)].filter((el) => el.querySelector('h3, [role="heading"]'))
}

/** Stable identity of a row: what aired, on which show, when. */
export function rowKey(p: AiredPiece): string {
  return `${p.airDate}·${p.airMinute}·${p.program}·${p.title}`
}

export function readRow(row: HTMLElement): AiredPiece | null {
  const title = clean(row.querySelector('h3, [role="heading"]')?.textContent)
  if (!title) return null

  // The time sits in an element of its own, with the show right after it.
  let when: RegExpMatchArray | null = null
  let program = ''
  for (const el of row.querySelectorAll<HTMLElement>('*')) {
    if (el.childElementCount) continue
    const text = clean(el.textContent)
    const m = text.match(WHEN)
    if (!m || m[0].length !== text.length) continue
    when = m
    program = clean(el.nextElementSibling?.textContent)
    break
  }
  // Otherwise take both from the row's label.
  const label = clean(row.getAttribute('aria-label'))
  when ??= label.match(WHEN)
  if (!when) return null
  if (!program && label.startsWith(`${title} from `)) {
    program = label.slice(title.length + 6).replace(/\s+at\s+\d{1,2}:\d{2}\s*[AP]M\b.*$/, '')
  }
  if (!program) return null

  const [, h, min, half, mon, day, year] = when
  const month = MONTHS.indexOf(mon.toLowerCase())
  if (month < 0) return null

  const fields: Record<string, string> = {}
  for (const strong of row.querySelectorAll('strong, b')) {
    const name = clean(strong.textContent).replace(/:$/, '').toUpperCase()
    const value = clean(strong.parentElement?.textContent).slice(clean(strong.textContent).length).trim()
    if (name && value) fields[name] = value
  }
  const field = (...names: string[]): string | undefined => names.map((n) => fields[n]).find(Boolean)

  return {
    title,
    program,
    airDate: `${year}-${String(month + 1).padStart(2, '0')}-${day.padStart(2, '0')}`,
    airMinute: ((Number(h) % 12) + (half === 'P' ? 12 : 0)) * 60 + Number(min),
    composer: field('COMPOSER', 'COMPOSERS'),
    artist: field('ARTIST', 'ARTISTS'),
    ensembles: field('ENSEMBLES', 'ENSEMBLE'),
    conductor: field('CONDUCTOR', 'CONDUCTORS'),
    soloists: field('SOLOISTS', 'SOLOIST'),
    album: field('ALBUM'),
  }
}

/** Minutes from one row to a later one, across midnight. */
export function minutesBetween(a: AiredPiece, b: AiredPiece): number {
  const day = (p: AiredPiece): number => Date.parse(`${p.airDate}T00:00:00Z`) / 60_000
  return day(b) + b.airMinute - day(a) - a.airMinute
}
