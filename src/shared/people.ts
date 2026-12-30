// Who is playing. A classical piece has dozens of recordings, so the title
// alone never settles which one the station aired.

import type { AiredPiece } from './types.ts'
import { fold, sameWord, words } from './text.ts'

const ENSEMBLE_WORD =
  /\b(orchestra|orchester|orchestre|orquesta|philharmonic|philharmonia|philharmoniker|philharmonie|symphony|sinfonia|sinfonietta|quartet|quartett|quintet|sextet|septet|octet|trio|ensemble|choir|chorus|chorale|choeur|singers|consort|academy|collegium|musica|camerata|soloists|players|band|brass|winds|virtuosi|opera|concentus|capella|cappella|kapelle|staatskapelle|collection|company|society|boys)\b/

/** Words that say nothing about which ensemble it is. */
const ENSEMBLE_FILLER = new Set(['the', 'of', 'and', 'in', 'orchestra', 'orchester', 'orchestre', 'de', 'le', 'la', 'l'])

/** Station placeholders ("Studio Orchestra", "Orchestra") match no one. */
const GENERIC_ENSEMBLE = new Set(['', 'studio', 'studio symphony', 'chamber', 'ensemble', 'symphony', 'chorus', 'choir', 'soundtrack'])

/** Home-language names services use for the best-known ensembles. */
const ENSEMBLE_ALIASES: Array<[RegExp, string]> = [
  [/\bwiener philharmoniker\b/, 'vienna philharmonic'],
  [/\bberliner philharmoniker\b/, 'berlin philharmonic'],
  [/\bwiener symphoniker\b/, 'vienna symphony'],
  [/\bwiener sangerknaben\b/, 'vienna boys choir'],
  [/\b(royal )?concertgebouworkest\b/, 'royal concertgebouw'],
  [/\bmusica antiqua (koln|cologne)\b/, 'musica antiqua koln'],
  [/\bgewandhausorchester( leipzig)?\b/, 'leipzig gewandhaus'],
  [/\bgewandhaus orchestra leipzig\b/, 'leipzig gewandhaus'],
  [/\bfreiburger barockorchester\b/, 'freiburg baroque'],
  [/\bturun filharmoninen orkesteri\b/, 'turku philharmonic'],
  [/\b(symphonieorchester des bayerischen rundfunks|bayerisches rundfunk symphonieorchester)\b/, 'bavarian radio symphony'],
  [/\bsaint\b/, 'st'],
]

function ensembleKey(name: string): string {
  let f = fold(name)
  for (const [re, to] of ENSEMBLE_ALIASES) f = f.replace(re, to)
  return f.split(' ').filter((w) => w && !ENSEMBLE_FILLER.has(w)).sort().join(' ')
}

export function isEnsemble(name: string): boolean {
  return ENSEMBLE_WORD.test(fold(name))
}

/** Same ensemble. Exact on purpose: "Philharmonia" is not "Philharmonic", and
 *  the BBC Symphony is not the BBC Scottish Symphony. */
export function sameEnsemble(a: string, b: string): boolean {
  const ka = ensembleKey(a)
  return ka !== '' && ka === ensembleKey(b)
}

const HONORIFIC = new Set(['sir', 'dame', 'dr', 'lord', 'maestro'])

/** Same person: same surname and a first name that agrees ("Aleksander" /
 *  "Alexander", "J." / "John"), or all of the shorter name inside the longer
 *  one ("Garcia Navarro" / "Luis Antonio García Navarro"). A shared initial
 *  isn't enough: Colin Davis is not Carl Davis. */
export function samePerson(a: string, b: string): boolean {
  const wa = words(a).filter((w) => !HONORIFIC.has(w))
  const wb = words(b).filter((w) => !HONORIFIC.has(w))
  if (wa.length < 2 || wb.length < 2) return wa.length > 0 && wa.join(' ') === wb.join(' ')
  if (!sameWord(wa[wa.length - 1], wb[wb.length - 1])) return false
  const [fa, fb] = [wa[0], wb[0]]
  if (sameWord(fa, fb)) return true
  if ((fa.length === 1 || fb.length === 1) && fa[0] === fb[0]) return true
  const [short, long] = wa.length <= wb.length ? [wa, wb] : [wb, wa]
  return short.every((w) => long.some((x) => sameWord(w, x)))
}

/** Name words without "II" or "Jr.", so Johann Strauss II is a Strauss. */
function nameWords(name: string): string[] {
  const w = words(name)
  while (w.length > 1 && /^(i{1,3}|jr|sr)$/.test(w[w.length - 1])) w.pop()
  return w
}

/** The composer, allowing a bare surname on either side ("Mozart"). */
export function sameComposer(a: string, b: string): boolean {
  const wa = nameWords(a)
  const wb = nameWords(b)
  if (samePerson(wa.join(' '), wb.join(' '))) return true
  const [short, long] = wa.length <= wb.length ? [wa, wb] : [wb, wa]
  return short.length > 0 && long.slice(-short.length).every((w, i) => sameWord(w, short[i]))
}

export function surname(name: string): string {
  const w = nameWords(name)
  return w[w.length - 1] ?? ''
}

export interface Performers {
  /** Conductor and soloists. */
  people: string[]
  ensembles: string[]
}

/** What follows a name: "Hakon Austbo, piano". */
const ROLE =
  /^(conductor|director|leader|piano|fortepiano|harpsichord|organ|keyboards?|synthesizer|celesta|violin|fiddle|viola|cello|violoncello|viola da gamba|double bass|bass|guitar|lute|harp|mandolin|flute|piccolo|recorder|oboe|english horn|clarinet|bassoon|horn|french horn|trumpet|cornet|trombone|euphonium|tuba|((soprano|alto|tenor|baritone) )?saxophone|sax|marimba|vibraphone|xylophone|percussion|drums|timpani|accordion|vocals?|voice|soprano|mezzo soprano|alto|contralto|countertenor|tenor|baritone|bass baritone|narrator|speaker)$/

/** "Eric Silberger, violin/Mircea Gogoncea, guitar" → the two names.
 *  "Cannonball Adderley, Nat Adderley" → the two names as well. */
export function splitCredits(field: string | undefined): string[] {
  return (field ?? '')
    // Overnight rows run names together: "Chamber OrchestraLisa Batiashvili".
    .replace(/(Orchestra|Ensemble|Quartet|Trio|Choir|Chorus|Symphony|Philharmonic)(?=[A-Z])/g, '$1/')
    .split(/[/;,]/)
    .map((part) => part.trim())
    .filter((part) => part && !ROLE.test(fold(part)))
}

export function airedPerformers(p: AiredPiece): Performers {
  const people: string[] = []
  const ensembles: string[] = []
  // Choirs turn up under SOLOISTS and orchestras under ARTIST, so sort by
  // what the name is and not by which field it came from.
  for (const field of [p.conductor, p.soloists, p.ensembles, p.artist]) {
    for (const name of splitCredits(field)) {
      if (GENERIC_ENSEMBLE.has(ensembleKey(name)) || /^various( artists)?$/i.test(name)) continue
      const list = isEnsemble(name) ? ensembles : people
      if (!list.includes(name)) list.push(name)
    }
  }
  return { people, ensembles }
}

/** Services sometimes return one string for everybody on the record. */
export function splitArtists(artists: string[]): string[] {
  const out = new Set<string>()
  for (const a of artists) {
    if (/^various( artists)?$/i.test(a.trim())) continue
    out.add(a.trim())
    for (const part of a.split(/\s*[,;/]\s*|\s+&\s+/)) if (part.trim()) out.add(part.trim())
  }
  return [...out]
}

export type PerformerCheck =
  | { verdict: 'same'; names: string[] }
  | { verdict: 'unclear'; names: string[] }
  | { verdict: 'different'; names: string[] }

/**
 * Is this the recording the station named?
 *
 * same      – someone WPR names is credited, and nobody credited contradicts it
 * different – the credits name other people, or another ensemble
 * unclear   – the credits don't say (often just the composer)
 */
export function checkPerformers(aired: Performers, credits: string[], composer?: string): PerformerCheck {
  const names = splitArtists(credits).filter((n) => !composer || !sameComposer(n, composer))
  // Keep only whole credits here; a joined string would look like a stranger.
  const single = names.filter((n) => !/[,;/]|\s&\s/.test(n))
  const creditedEnsembles = single.filter(isEnsemble)
  const creditedPeople = single.filter((n) => !isEnsemble(n))

  const people = aired.people.filter((p) => names.some((n) => samePerson(p, n)))
  const ensembles = aired.ensembles.filter((e) => names.some((n) => sameEnsemble(e, n)))
  const matched = [...people, ...ensembles]

  // A composer who conducts or plays their own piece was filtered out above.
  const composerPlays = Boolean(composer && aired.people.some((p) => sameComposer(p, composer)))

  if (aired.people.length && creditedPeople.length && !people.length && !composerPlays) return { verdict: 'different', names: matched }
  if (aired.ensembles.length && creditedEnsembles.length && !ensembles.length) {
    // The same soloist with another orchestra is usually another recording,
    // but orchestras go by many names, so let the album decide.
    return { verdict: people.length ? 'unclear' : 'different', names: matched }
  }
  if (!matched.length) return { verdict: 'unclear', names: matched }
  // An orchestra makes many recordings of the same piece under different
  // conductors, so the orchestra alone doesn't settle it.
  if (aired.people.length && !people.length) return { verdict: 'unclear', names: matched }
  return { verdict: 'same', names: matched }
}
