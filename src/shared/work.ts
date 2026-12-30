// Reading a classical title.
//
// The same piece is written many ways:
//   WPR      Piano Concerto No. 4 in B Flat Major, Op. 53: II
//   service  Piano Concerto No. 4 for the Left Hand in B-Flat Major, Op. 53: II. Andante
// so a title is taken apart into what identifies the work (catalogue number,
// number, key, the words left over) and which part of it this is.

import { coverage, fold, sameWord, words } from './text.ts'
import { surname } from './people.ts'

export interface WorkId {
  /** Catalogue numbers by system: { op: '56', k: '467', twv: '42:es1' } */
  catalogue: Record<string, string>
  /** The "No. 1" in "Op. 56 No. 1". */
  opNumber?: string
  /** The "No. 21" in "Piano Concerto No. 21". */
  number?: string
  /** "bb major", "eb" (mode unknown). */
  key?: string
  /** Words left once numbers, key and filler are gone. */
  tokens: string[]
}

export interface Part {
  /** Movement numbers as aired: "II" → [2], "I & III" → [1, 3]. */
  numbers: number[]
  /** "Overture", "Montagues and Capulets". */
  name?: string
}

export interface AiredWork {
  work: WorkId
  part?: Part
  /** WPR says only "excerpts": there is no telling which. */
  excerpts: boolean
  /** The work's own words, for searching. */
  workTitle: string
}

const FILLER = new Set([
  'the', 'a', 'an', 'in', 'of', 'and', 'for', 'to', 'from', 'with', 'on', 'at', 'y', 'et', 'und', 'e',
  'de', 'des', 'du', 'la', 'le', 'les', 'l', 'd', 'der', 'die', 'das', 'il', 'el', 'no', 'nos', 'nr', 'op',
  'major', 'minor', 'flat', 'sharp', 'dur', 'moll',
])

/** Words that name a kind of piece and not a piece. */
const GENRE = new Set([
  'concerto', 'concertino', 'sonata', 'sonatina', 'symphony', 'sinfonia', 'quartet', 'quintet', 'sextet', 'septet',
  'octet', 'nonet', 'trio', 'duo', 'suite', 'partita', 'serenade', 'divertimento', 'overture', 'prelude', 'preludes',
  'fugue', 'toccata', 'fantasia', 'fantasy', 'fantasie', 'nocturne', 'nocturnes', 'waltz', 'waltzes', 'mazurka', 'mazurkas',
  'polonaise', 'impromptu', 'impromptus', 'ballade', 'ballades', 'scherzo', 'etude', 'etudes', 'study', 'rondo', 'romance',
  'variations', 'mass', 'requiem', 'march', 'dance', 'dances', 'minuet', 'gavotte', 'intermezzo', 'rhapsody', 'bagatelle',
  'string', 'strings', 'piano', 'violin', 'viola', 'cello', 'violoncello', 'flute', 'oboe', 'clarinet', 'bassoon', 'horn',
  'trumpet', 'guitar', 'harp', 'organ', 'harpsichord', 'keyboard', 'wind', 'woodwind', 'brass', 'orchestra', 'orchestral',
  'solo', 'two', 'double', 'triple', 'grosso', 'movement', 'finale', 'aria', 'excerpts', 'introduction',
  'allegro', 'allegretto', 'andante', 'adagio', 'largo', 'larghetto', 'presto', 'vivace', 'moderato', 'lento', 'menuetto',
])

/** Opera and ballet names a service may give only in the original language. */
const TITLE_ALIASES: Array<[string, string]> = [
  ['barber of seville', 'barbiere siviglia'],
  ['marriage of figaro', 'nozze figaro'],
  ['magic flute', 'zauberflote'],
  ['thieving magpie', 'gazza ladra'],
  ['italian girl in algiers', 'italiana algeri'],
  ['abduction from the seraglio', 'entfuhrung serail'],
  ['tales of hoffmann', 'contes hoffmann'],
  ['pearl fishers', 'pecheurs perles'],
  ['force of destiny', 'forza destino'],
  ['elixir of love', 'elisir amore'],
  ['flying dutchman', 'fliegende hollander'],
  ['carnival of the animals', 'carnaval animaux'],
  ['emperor waltz', 'kaiser walzer'],
  ['emperor waltz', 'kaiserwalzer'],
  ['blue danube', 'schonen blauen donau'],
  ['tales from the vienna woods', 'geschichten wienerwald'],
]

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10 }
export function roman(s: string): number {
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN[s[i]]
    n += v < (ROMAN[s[i + 1]] ?? 0) ? -v : v
  }
  return n
}
const numeral = (s: string): number => (/^\d+$/.test(s) ? Number(s) : roman(s))

const CATALOGUE =
  /\b(BWV|BuxWV|HWV|TWV|RV|KV|K|WoO|Hob|FWV|Wq|Sz|JB|D|S|L|H|B|P|M|R|G|Z)(?:\.\s*|\s+(?=\d)|(?=\d))([IVX]+[a-z]?:\s*)?(\d+(?:[:/][A-Za-z]*\d+)?[a-z]?)\b/g
const OPUS = /\bOp(?:us)?\.?\s*(?:posth?\.?\s*)?(\d+)\s*(?:bis|ter|[a-z])?\b(?:\s*[,:/]?\s*No\.?\s*(\d+))?/i
const KEY = /\bin\s+([A-G]|[a-g](?=[\s-]+(?:[Ff]lat|[Ss]harp|[Mm]ajor|[Mm]inor)\b))(?:\s*[-\s]\s*([Ff]lat|[Ss]harp)|(♭|♯|#|b))?(?:[\s-]*([Mm]ajor|[Mm]inor|[Mm]aj|[Mm]in|[Dd]ur|[Mm]oll))?(?![A-Za-z])/

export function parseWork(title: string): WorkId {
  // Nicknames come and go between listings: "Resurrection", "(Ellens Gesang III)".
  let rest = title.replace(/\([^)]*\)|\[[^\]]*\]|["“][^"”]*["”]/g, ' ')
  const catalogue: Record<string, string> = {}
  let opNumber: string | undefined

  const op = rest.match(OPUS)
  if (op) {
    catalogue['op'] = op[1]
    opNumber = op[2]
    rest = rest.replace(op[0], ' ')
  }

  let key: string | undefined
  const k = rest.match(KEY)
  if (k && (k[2] || k[3] || k[4] || /^\s*([,:;-]|$)/.test(rest.slice((k.index ?? 0) + k[0].length)))) {
    const acc = k[2]?.toLowerCase() === 'flat' || k[3] === '♭' || k[3] === 'b' ? 'b' : k[2] || k[3] ? '#' : ''
    const mode = k[4] ? (/^(maj|dur)/i.test(k[4]) ? ' major' : ' minor') : ''
    key = k[1].toLowerCase() + acc + mode
    rest = rest.replace(k[0], ' ')
  }

  rest = rest.replace(CATALOGUE, (_m, sys: string, vol: string | undefined, num: string) => {
    const system = sys.toLowerCase() === 'kv' ? 'k' : sys.toLowerCase()
    catalogue[system] = ((vol ?? '').replace(/\s/g, '') + num).toLowerCase()
    return ' '
  })

  const n = rest.match(/\b(?:No|Nr)\.?\s*(\d+)\b/i)
  if (n) rest = rest.replace(n[0], ' ')

  const tokens = [...new Set(words(rest).filter((w) => !FILLER.has(w)))]
  return { catalogue, opNumber, number: n?.[1], key, tokens }
}

/** "Danzi: Wind Quintet …" → "Wind Quintet …" */
function dropComposerPrefix(title: string, composer: string | undefined): string {
  const m = title.match(/^([^:]{2,40}):\s+(.+)$/)
  if (!m || !composer) return title
  const head = words(m[1])
  const last = surname(composer)
  return head.length <= 4 && head.length > 0 && sameWord(surname(m[1]), last) ? m[2] : title
}

const MOVEMENT_LIST = /^((?:[IVX]+|\d{1,2})(?:\s*(?:,|&|and|-|–|to)\s*(?:[IVX]+|\d{1,2}))*)(?:\.\s*(.*))?$/

function movementNumbers(list: string): number[] {
  const range = list.match(/^([IVX]+|\d+)\s*(?:-|–|to)\s*([IVX]+|\d+)$/)
  if (range) {
    const [from, to] = [numeral(range[1]), numeral(range[2])]
    if (to > from && to - from < 20) return Array.from({ length: to - from + 1 }, (_, i) => from + i)
  }
  return (list.match(/[IVX]+|\d+/g) ?? []).map(numeral)
}

/** Take a WPR title apart. */
export function parseAired(title: string, composer?: string): AiredWork {
  const t = dropComposerPrefix(title.trim(), composer)
  // "Dolly, Op. 56 (excerpts)" as well as "Dolly, Op. 56: Excerpts".
  const some = t.match(/^(.+?)[\s,]*\((?:excerpts?|selections?|highlights?)\)$/i)
  if (some) return { work: parseWork(some[1]), excerpts: true, workTitle: some[1] }
  const cut = t.lastIndexOf(': ')
  if (cut < 0) return { work: parseWork(t), excerpts: false, workTitle: t }

  const head = t.slice(0, cut).trim()
  const tail = t.slice(cut + 2).trim()

  if (/^(excerpts?|selections?|highlights?)\b/i.test(tail)) {
    return { work: parseWork(head), excerpts: true, workTitle: head }
  }
  const mv = tail.match(MOVEMENT_LIST)
  if (mv) {
    return {
      work: parseWork(head),
      part: { numbers: movementNumbers(mv[1]), name: mv[2]?.trim() || undefined },
      excerpts: false,
      workTitle: head,
    }
  }
  // "Tafelmusik: Trio Sonata in E Flat Major, TWV 42:Es1" – the collection
  // comes first and the piece after it.
  const tailWork = parseWork(tail)
  if (tailWork.key || Object.keys(tailWork.catalogue).length) {
    return { work: tailWork, excerpts: false, workTitle: tail }
  }
  return { work: parseWork(head), part: { numbers: [], name: tail }, excerpts: false, workTitle: head }
}

export interface TrackTitle {
  /** Everything before the movement: the same text on every track of a work. */
  head: string
  /** Movement number, when the title carries one. */
  movement?: number
  movementName?: string
}

/** Split a service's track title into work and movement. */
export function parseTrackTitle(title: string, composer?: string, itemsAreMovements = false): TrackTitle {
  const t = dropComposerPrefix(title.trim(), composer)
  const m = t.match(/^(.*?)(?:\s*[:/]\s*|\s+[-–—]\s+|,\s+)([IVX]{1,6}|\d{1,2})[a-d]?(?:\.\s*|\s*$)(.*)$/)
  if (m && m[1]) return { head: m[1].trim(), movement: numeral(m[2]), movementName: m[3].trim() || undefined }
  // "3 Gymnopédies: No. 1, Lent et douloureux" – a piece out of a set. It's a
  // work of its own when that is what aired, and a movement when the set is.
  const item = t.match(/^(.+?):\s+No\.?\s*(\d+)\b[\s,.:–-]*(.*)$/)
  if (item) return itemsAreMovements ? { head: item[1].trim(), movement: Number(item[2]), movementName: item[3] || undefined } : { head: t }
  const cut = t.match(/^(.+?)(?::\s+|\s+[-–—]\s+)(.+)$/)
  if (cut) return { head: cut[1].trim(), movementName: cut[2].trim() }
  return { head: t }
}

const sameKey = (a: string, b: string): boolean => a === b || a.split(' ')[0] === b.split(' ')[0] && (!a.includes(' ') || !b.includes(' '))

/** Two titles that can't be the same work: another opus, number or key. */
export function contradicts(a: WorkId, b: WorkId): boolean {
  for (const [system, value] of Object.entries(a.catalogue)) {
    const other = b.catalogue[system]
    if (other !== undefined && other !== value) return true
  }
  if (a.opNumber && b.opNumber && a.opNumber !== b.opNumber && a.catalogue['op'] === b.catalogue['op']) return true
  if (a.number && b.number && a.number !== b.number) return true
  if (a.key && b.key && !sameKey(a.key, b.key)) return true
  return false
}

function sharesCatalogue(a: WorkId, b: WorkId): boolean {
  return Object.entries(a.catalogue).some(([system, value]) => {
    if (b.catalogue[system] !== value) return false
    // Op. 56 holds three quintets: the opus alone isn't the piece.
    return system !== 'op' || !a.opNumber || a.opNumber === b.opNumber
  })
}

const distinctive = (tokens: string[]): string[] => tokens.filter((t) => !GENRE.has(t))

/** The aired words, or the same title in its original language. */
function withAlias(workTitle: string, tokens: string[]): string[][] {
  const f = fold(workTitle)
  return [tokens, ...TITLE_ALIASES.filter(([en]) => f.includes(en)).map(([, alias]) => alias.split(' '))]
}

/** What to search for: the name, without the key and opus that services write
 *  in too many ways to help. */
export function plainTitle(workTitle: string): string {
  return workTitle.replace(/["“”]/g, '').replace(OPUS, ' ').replace(KEY, ' ').replace(/\s+,|,\s*$/g, ' ').replace(/[\s,]+$/, '').replace(/\s+/g, ' ').trim()
}

/** The original-language title, when it's one of the few that differ. */
export function originalTitle(workTitle: string): string | undefined {
  const f = fold(workTitle)
  return TITLE_ALIASES.find(([en]) => f.includes(en))?.[1]
}

/** Whether "No. 2" inside a track title is a movement of what aired. It isn't
 *  when the row itself asks for "No. 2". */
export function asksForSet(aired: AiredWork): boolean {
  return Boolean(aired.part?.numbers.length) || (aired.work.number === undefined && aired.work.opNumber === undefined)
}

export type Fit =
  /** Certainly this work. */
  | 'sure'
  /** The right kind of title. Someone or something else has to settle it. */
  | 'likely'
  | 'no'

/** Does a track title name the aired work? */
export function fitsWork(aired: AiredWork, trackHead: string): Fit {
  const have = parseWork(trackHead)
  if (contradicts(aired.work, have)) return 'no'
  const want = aired.work.tokens

  if (sharesCatalogue(aired.work, have)) {
    // The number is the identity; some of the words must still agree, since
    // several composers have an Op. 26.
    return !want.length || withAlias(aired.workTitle, want).some((w) => coverage(w, have.tokens) >= 0.5) ? 'sure' : 'no'
  }

  const best = Math.max(...withAlias(aired.workTitle, want).map((w) => Math.min(coverage(w, have.tokens), 1)))
  if (best < 1) return 'no'
  if (distinctive(want).length) {
    // Same words and little else: "Reverie" is not "Reverie et Caprice".
    const extra = distinctive(have.tokens).filter((h) => !want.some((w) => sameWord(w, h))).length
    return extra <= distinctive(want).length / 2 ? 'sure' : 'likely'
  }
  // "String Quartet No. 4 in B Flat Major": the number and key are the name.
  const number = Boolean(aired.work.number && aired.work.number === have.number)
  const key = Boolean(aired.work.key && have.key && sameKey(aired.work.key, have.key))
  if (number && key) return 'sure'
  if (key && !aired.work.number) return 'sure'
  return 'likely'
}

/** Does this track hold the aired part ("II", "Overture") of the work? */
export function fitsPart(aired: AiredWork, trackTitle: string, album: string | undefined, composer?: string): Fit {
  const part = aired.part
  if (!part) return 'no'
  const t = parseTrackTitle(trackTitle, composer, asksForSet(aired))

  if (part.name) {
    const want = words(part.name).filter((w) => !FILLER.has(w))
    const have = words(trackTitle).filter((w) => !FILLER.has(w))
    if (!want.length || coverage(want, have) < 1) return 'no'
    const whole = parseWork(trackTitle)
    if (contradicts({ ...aired.work, opNumber: undefined, number: undefined }, { ...whole, opNumber: undefined, number: undefined })) return 'no'
    const context = [...have, ...words(album ?? '')]
    const inContext = Math.max(...withAlias(aired.workTitle, aired.work.tokens).map((w) => coverage(w, context)))
    if (inContext >= 0.5) return 'sure'
    // An "Overture" without its opera could be any overture.
    return distinctive(want).length ? 'likely' : 'no'
  }

  const fit = fitsWork(aired, t.head)
  if (fit === 'no') return 'no'
  return t.movement !== undefined && part.numbers.includes(t.movement) ? fit : 'no'
}
