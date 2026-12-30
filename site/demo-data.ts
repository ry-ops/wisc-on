// Rows WPR aired, next to recordings of them as TIDAL lists them. The demo runs
// the extension's own matcher on these, so nothing here says what should happen.
import type { AiredPiece, Album, Match } from '../src/shared/types.ts'
import { findPiece } from '../src/shared/match.ts'
import { parseAired } from '../src/shared/work.ts'
import { reasonText } from '../src/shared/copy.ts'

export interface DemoPiece { id: string; label: string; aired: string; row: AiredPiece; albums: Album[]; try: string }

const album = (id: string, title: string, artists: string[], tracks: string[], by?: string[]): Album => ({
  id, title, artists,
  tracks: tracks.map((t, i) => ({ id: id + '-' + (i + 1), title: t, artists: by ?? artists, albumId: id, album: title, durationMs: 240_000, disc: 1, number: i + 1 })),
})
const row = (r: Partial<AiredPiece> & { title: string }): AiredPiece => ({ program: 'Drivetime Classics with Jason Heilman', airDate: '2026-12-29', airMinute: 1000, ...r })

const BRANDENBURG = ['I. Allegro moderato', 'II. Adagio', 'III. Allegro', 'IV. Menuetto. Trio I - Polacca - Trio II'].map((m) => 'Brandenburg Concerto No. 1 in F Major, BWV 1046: ' + m)
const TCHAIKOVSKY = ['I. Allegro non troppo e molto maestoso – Allegro con spirito', 'II. Andantino semplice – Prestissimo – Tempo I', 'III. Allegro con fuoco – Molto meno mosso – Allegro vivo'].map((m) => 'Tchaikovsky: Piano Concerto No. 1 in B-Flat Minor, Op. 23: ' + m)

export const PIECES: DemoPiece[] = [
  {
    id: 'waltz', label: 'Emperor Waltz', aired: '5:48 PM Dec 29, 2026',
    row: row({ title: 'Emperor Waltz, Op. 437', composer: 'Johann Strauss II', ensembles: 'Vienna Philharmonic', conductor: 'Georges Pretre, conductor', album: 'New Years Concert 2008' }),
    albums: [
      album('w1', "Legendary Moments from the New Year's Concerts, Vol. 2", ['Georges Prêtre', 'Wiener Philharmoniker'], ['Kaiser-Walzer, Op. 437']),
      album('w2', "New Year's Concert 2016", ['Mariss Jansons', 'Wiener Philharmoniker'], ['Kaiser-Walzer, Op. 437']),
    ],
    try: 'Same waltz, same orchestra, two conductors. Untick the first album and see whether it settles for the other.',
  },
  {
    id: 'brandenburg', label: 'Brandenburg Concerto No. 1', aired: '6:22 PM Dec 29, 2026',
    row: row({ title: 'Brandenburg Concerto No. 1 in F Major, BWV 1046', composer: 'Johann Sebastian Bach', ensembles: 'Freiburg Baroque Orchestra', album: 'JS Bach: Brandenburg Concertos' }),
    albums: [
      album('b1', 'Bach: Brandenburg Concertos – Freiburger Barockorchester', ['Freiburger Barockorchester'], BRANDENBURG),
      album('b2', 'Bach: The Complete Brandenburg Concertos', ['Slovak Philharmonic Orchestra', 'Rudolf Pribil'], BRANDENBURG),
    ],
    try: 'WPR writes the orchestra in English and TIDAL in German. All four movements come along.',
  },
  {
    id: 'tchaikovsky', label: 'Piano Concerto No. 1: III', aired: '4:52 PM Dec 29, 2026',
    row: row({ title: 'Piano Concerto No. 1 in b flat minor, Op. 23: III', composer: 'Peter Ilyich Tchaikovsky', ensembles: 'Chicago Symphony Orchestra', conductor: 'Daniel Barenboim, conductor', soloists: 'Lang Lang, piano', album: 'First Piano Concertos' }),
    albums: [
      album('t1', 'Tchaikovsky / Mendelssohn: First Piano Concertos', ['Lang Lang', 'Chicago Symphony Orchestra', 'Daniel Barenboim'], TCHAIKOVSKY),
      album('t2', 'Tchaikovsky: Piano Concerto No.1', ['Evgeny Kissin', 'Berliner Philharmoniker', 'Herbert von Karajan'], TCHAIKOVSKY),
    ],
    try: 'Only the third movement aired, so only the third movement is added.',
  },
  {
    id: 'dolly', label: 'Dolly (excerpts)', aired: '5:40 PM Dec 29, 2026',
    row: row({ title: 'Dolly, Op. 56 (excerpts)', composer: 'Gabriel Faure', ensembles: 'Emerald Brass Quintet' }),
    albums: [album('d1', 'Danzon', ['Emerald Brass Quintet'], ['Dolly, Op. 56: I. Berceuse'])],
    try: 'The right players are right there. The row doesn’t say which movements they played, so it still stops.',
  },
]

/** The extension's matcher, with only the ticked albums to search. */
export function match(p: DemoPiece, on: string[]): Promise<Match> {
  const albums = p.albums.filter((a) => on.includes(a.id))
  return findPiece(p.row, {
    search: async () => albums.flatMap((a) => a.tracks),
    album: async (id) => albums.find((a) => a.id === id) ?? null,
  })
}

export function verdict(m: Match): string {
  if (!m.ok) return 'Added nothing: ' + reasonText(m.reason, 'TIDAL') + '.'
  return 'Added ' + m.tracks.length + (m.tracks.length === 1 ? ' track' : ' tracks') + ' from ' + m.album + '.'
}

export const TITLES = [
  'Piano Concerto No. 1 in b flat minor, Op. 23: III',
  'Concerto Grosso in G Major, Op. 2 No. 3',
  'Cosi Fan Tutte, K. 588: Overture',
  'Brandenburg Concerto No. 1 in F Major, BWV 1046',
  'Dolly, Op. 56 (excerpts)',
]

const SYSTEMS: Record<string, string> = { op: 'Op.', bwv: 'BWV', k: 'K.', twv: 'TWV', rv: 'RV', hwv: 'HWV', js: 'JS', woo: 'WoO', hob: 'Hob.', d: 'D.' }

/** What the extension's title reader makes of a title, in words. */
export function readTitle(title: string): Array<[string, string]> {
  const { work, part, excerpts } = parseAired(title)
  const out: Array<[string, string]> = []
  if (work.tokens.length) out.push(['Words that name it', work.tokens.join(', ')])
  if (work.number) out.push(['Number', 'No. ' + work.number])
  if (work.key) out.push(['Key', work.key.replace(/^([a-g])(b|#)?/, (_m, n: string, x?: string) => n.toUpperCase() + (x === 'b' ? ' flat' : x === '#' ? ' sharp' : ''))])
  for (const [s, n] of Object.entries(work.catalogue)) out.push(['Catalogue', (SYSTEMS[s] ?? s.toUpperCase()) + ' ' + n + (s === 'op' && work.opNumber ? ' No. ' + work.opNumber : '')])
  if (part?.numbers.length) out.push([part.numbers.length > 1 ? 'Movements' : 'Movement', part.numbers.join(', ')])
  if (part?.name) out.push(['Part', part.name])
  if (excerpts) out.push(['Excerpts', 'it can’t tell which, so it stops here'])
  else if (!part) out.push(['How much', 'the whole work, every movement'])
  return out
}
