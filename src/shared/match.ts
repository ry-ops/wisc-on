// From an aired row to the exact tracks on a music service.
//
// Works against a Catalog, so TIDAL, Spotify and the tests all share it.
// The rule throughout: when it isn't clear, add nothing and say why.

import type { AiredPiece, Album, Match, MissReason, Track } from './types.ts'
import { coverage, fold, sameWord, words } from './text.ts'
import { airedPerformers, checkPerformers, sameComposer, splitArtists, splitCredits, surname, type Performers } from './people.ts'
import { asksForSet, fitsPart, fitsWork, originalTitle, parseAired, parseTrackTitle, plainTitle, type AiredWork, type Fit, type TrackTitle } from './work.ts'

export interface Catalog {
  search(query: string): Promise<Track[]>
  album(id: string): Promise<Album | null>
}

const miss = (reason: MissReason): Match => ({ ok: false, reason })

// ── What kind of row is this? ───────────────────────────────────────────────

/** Concerts and broadcasts that were never released. WPR says so itself. */
export function isLiveBroadcast(p: AiredPiece): boolean {
  return (
    /\b(matinee|live) broadcast\b/i.test(p.ensembles ?? '') ||
    /^live (performance|recording|concert|broadcast)$/i.test(p.album?.trim() ?? '')
  )
}

/** The show can't tell a song from a work: The River Flows plays both, and
 *  overnight classical rows carry ARTIST just like jazz. The row can. */
export function looksClassical(p: AiredPiece): boolean {
  if (!p.composer) return false
  if (!p.artist || p.conductor || p.ensembles) return true
  const { work, part } = parseAired(p.title, p.composer)
  return Boolean(Object.keys(work.catalogue).length || work.key || work.number || part)
}

export async function findPiece(p: AiredPiece, catalog: Catalog): Promise<Match> {
  if (isLiveBroadcast(p)) return miss('live')
  if (!p.artist && !p.composer) return miss('unnamed')
  const classical = looksClassical(p)
  const first = classical ? await findWork(p, catalog) : await findSong(p, catalog)
  if (first.ok || !p.artist || !p.composer) return first
  // Rows with both a composer and an artist can be either, so try the other
  // reading before giving up. Both are equally strict about who is playing.
  const second = classical ? await findSong(p, catalog) : await findWork(p, catalog)
  // Read as a work, a song still has to pass the test for songs.
  if (second.ok && !classical && !songEvidence(p, second.tracks[0]).ok) return first
  return second.ok ? second : first
}

// ── Songs: folk, jazz, world ────────────────────────────────────────────────

const VERSION_TAG = /\s+[-–]\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|live|mono|stereo|single|radio|edit|version|mix)\b.*$/i

function songWords(s: string): string[] {
  const bare = words(s.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(VERSION_TAG, ''))
  return bare.length ? bare : words(s)
}

const BONUS_TAG = /\s*(?:\(bonus(?: track)?\)|\[bonus(?: track)?\]|\s[-–]\s+bonus track)\s*$/i
const GUEST = /^(.+?)\s+[([]?(?:w\.|w\/|feat\.?|ft\.?|featuring)\s*([^()[\]]+)[)\]]?$/i

/** The title without what WPR sometimes adds to it: "(Bonus Track)", or a
 *  guest the ARTIST field already names ("Peggy Gordon W. The Secret Sisters").
 *  Services file those elsewhere, and searching for them brings up other songs. */
export function songTitle(title: string, artists: string[]): string {
  const bare = title.replace(BONUS_TAG, '').trim() || title
  const guest = bare.match(GUEST)
  // Only a second artist can be a guest, and only one the row lists itself.
  return guest && artists.slice(1).some((a) => sameArtist(a, guest[2])) ? guest[1] : bare
}

/** 3 same title, 2 one inside the other and close in length, 0 otherwise. */
export function songTitleScore(want: string, have: string): number {
  const w = songWords(want)
  const h = songWords(have)
  if (!w.length || !h.length) return 0
  if (w.join('') === h.join('')) return 3
  if (w.length === h.length && w.every((x, i) => sameWord(x, h[i]))) return 3
  const [a, b] = [coverage(w, h), coverage(h, w)]
  return Math.max(a, b) === 1 && Math.min(a, b) >= 0.6 ? 2 : 0
}

function sameArtist(want: string, have: string): boolean {
  const w = words(want).filter((x) => x !== 'the')
  const h = words(have).filter((x) => x !== 'the')
  if (!w.length || !h.length) return false
  const [short, long] = w.length <= h.length ? [w, h] : [h, w]
  if (short.length === long.length) return short.every((x, i) => sameWord(x, long[i]))
  // "Oscar Peterson" is on "The Oscar Peterson Trio"; "Heather" alone is nobody.
  return short.length >= 2 && ` ${long.join(' ')} `.includes(` ${short.join(' ')} `)
}

export function sameAlbum(want: string | undefined, have: string | undefined): boolean {
  if (!want || !have) return false
  const w = songWords(want)
  const h = songWords(have)
  if (!w.length || !h.length) return false
  // One title cut short: "It Could Happen" is "It Could Happen to You".
  const [short, long] = w.length <= h.length ? [w, h] : [h, w]
  if (short.length >= 3 && short.every((x, i) => sameWord(x, long[i]))) return true
  return coverage(w, h) >= 0.8 && coverage(h, w) >= 0.6
}

const PLACEHOLDER = /^(?:various(?: artists)?|(?:studio )?(?:orchestra|ensemble|band|chorus|choir)|[js]r\.?)$/i

/** Everyone the ARTIST field names, without fillers like "Studio Orchestra". */
export const listedArtists = (p: AiredPiece): string[] => splitCredits(p.artist).filter((a) => !PLACEHOLDER.test(a))

/** The album WPR names, allowing for how differently jazz albums get filed:
 *  with or without the players' names, or with the concert in the track title. */
function fromAlbum(p: AiredPiece, artists: string[], t: Track): boolean {
  if (sameAlbum(p.album, t.album)) return true
  if (!p.album) return false
  const names = new Set([...artists.flatMap(words), 'the', 'trio', 'quartet', 'quintet'])
  const bare = (s: string): string[] => words(s).filter((w) => !names.has(w))
  const want = bare(p.album)
  if (want.length < 3) return false
  const inAlbum = bare((t.album ?? '').replace(/\([^)]*\)/g, ' '))
  const inTitle = bare((t.title.match(/\(([^)]*)\)/g) ?? []).join(' '))
  // WPR's page cuts long titles off: "Live at the Blue Not".
  const holds = (have: string[]): boolean =>
    want.filter((w, i) => have.some((h) => sameWord(w, h) || (i === want.length - 1 && w.length >= 3 && h.startsWith(w)))).length / want.length >= 0.8
  return (holds(inAlbum) && coverage(inAlbum, want) >= 0.6) || holds(inTitle)
}

/** Is this the recording the row means, or the same tune on another day?
 *
 *  Jazz players record the same tunes again and again with other people, so a
 *  shared name isn't enough. It takes the album, or a line-up that agrees. */
export function songEvidence(p: AiredPiece, t: Track): { ok: boolean; by: string[]; album: boolean } {
  const artists = listedArtists(p)
  // Services credit composers too. That says nothing about who is playing.
  const composers = splitCredits(p.composer).filter((c) => !artists.some((a) => sameArtist(a, c)))
  const credited = splitArtists(t.artists).filter((c) => !composers.some((x) => sameArtist(x, c)))
  const by = artists.filter((a) => credited.some((c) => sameArtist(a, c)))
  const album = fromAlbum(p, artists, t)
  if (!by.length) return { ok: album && !artists.length, by, album }
  if (album) return { ok: true, by, album }
  // Everyone WPR lists is on it.
  if (artists.length > 1 && by.length === artists.length) return { ok: true, by, album }
  // One name on the row, and it's their track, whoever the guests are. Further
  // down the credits they may only be a player on someone else's.
  if (artists.length === 1 && credited[0] && sameArtist(artists[0], credited[0])) return { ok: true, by, album }
  // Services often credit only some of a band. Fine while nobody else is
  // named, but the leader alone could be any of their bands.
  const strangers = credited.some((c) => !artists.some((a) => sameArtist(a, c)))
  return { ok: !strangers && by.length >= Math.min(2, artists.length), by, album }
}

export async function findSong(p: AiredPiece, catalog: Catalog): Promise<Match> {
  const artists = listedArtists(p)
  const wanted = songTitle(p.title, artists)
  const queries = [
    `${artists[0] ?? ''} ${wanted}`,
    p.album ? `${wanted} ${p.album}` : '',
    // A singer with a band is often filed under the band.
    ...artists.slice(1, 3).map((a) => `${a} ${wanted}`),
  ]
  let sawTitle = false
  let best: { track: Track; score: number; by: string[]; album: boolean } | undefined

  for (const [i, query] of queries.map((q) => q.replace(/\s+/g, ' ').trim()).entries()) {
    // The album WPR names settles it. Without it, look by album before
    // settling for the line-up, and try other names only if nothing fits.
    if (!query || best?.album || (best && i > 1)) continue
    for (const [rank, t] of (await catalog.search(query)).entries()) {
      const title = songTitleScore(wanted, t.title)
      if (!title) continue
      sawTitle = true
      const { ok, by, album } = songEvidence(p, t)
      if (!ok) continue
      const score = title * 10 + Math.min(by.length, 3) * 3 + (album ? 20 : 0) - rank * 0.01
      if (!best || score > best.score) best = { track: t, score, by, album }
    }
  }
  if (best) return { ok: true, tracks: [best.track], album: best.track.album, performers: best.by }
  return miss(sawTitle ? 'other-recording' : 'not-found')
}

// ── Works: classical and film ───────────────────────────────────────────────

/** "B Flat Major" the way services write it, "B-Flat Major". */
const spokenTitle = (s: string): string =>
  s.replace(/["“”]/g, '').replace(/\b([A-G]) (Flat|Sharp)\b/g, '$1-$2')

/** Most specific first. */
function workQueries(p: AiredPiece, aired: AiredWork, who: Performers): string[] {
  const composer = surname(p.composer ?? '')
  const lead = who.people[0] ?? who.ensembles[0] ?? ''
  const part = aired.part?.name ?? ''
  const work = spokenTitle(aired.workTitle)
  const original = originalTitle(aired.workTitle)
  const queries = [
    // A concerto: soloist and conductor together pin the recording down, where
    // the conductor alone brings up everybody else's.
    who.people.length > 1 ? `${composer} ${plainTitle(aired.workTitle)} ${part} ${who.people[1]} ${surname(who.people[0])}` : '',
    original ? `${original} ${lead}` : '',
    `${composer} ${work} ${part} ${lead}`,
    `${work} ${part} ${who.ensembles[0] ?? who.people[1] ?? ''}`,
    p.album ? `${part || work} ${p.album}` : `${composer} ${work}`,
  ]
  return [...new Set(queries.map((q) => q.replace(/\s+/g, ' ').trim()).filter(Boolean))]
}

const minutes = (tracks: Track[]): number => tracks.reduce((n, t) => n + (t.durationMs ?? 0), 0) / 60_000

type Split = (t: Track) => TrackTitle

/** All tracks of the work that `hit` belongs to, in album order. */
export function workRun(tracks: Track[], hit: Track, split: Split): Track[] {
  const at = tracks.findIndex((t) => t.id === hit.id)
  if (at < 0) return [hit]
  const parsed = tracks.map(split)
  const head = (i: number): string => fold(parsed[i].head)
  const mv = (i: number): number | undefined => parsed[i].movement
  // The numbering starting over means the album holds the work twice.
  const follows = (i: number, j: number): boolean => head(i) === head(at) && head(j) === head(at) && (mv(j) ?? Infinity) >= (mv(i) ?? 0)
  let from = at
  let to = at
  while (from > 0 && follows(from - 1, from)) from--
  while (to < tracks.length - 1 && follows(to, to + 1)) to++
  return tracks.slice(from, to + 1)
}

/** I, II, III with nothing skipped. "Highlights" albums fail this. */
export function isComplete(run: Track[], split: Split): boolean {
  const parsed = run.map(split)
  if (run.length === 1) return parsed[0].movement === undefined && parsed[0].movementName === undefined
  let last = 0
  for (const { movement } of parsed) {
    // "Ia", "Ib" repeat a number; anything else must be the next one.
    if (movement === undefined || (movement !== last + 1 && !(last > 0 && movement === last))) return false
    last = movement
  }
  return true
}

const WEIGHT: Partial<Record<MissReason, number>> = { 'not-found': 0, 'other-recording': 1, incomplete: 2, 'too-long': 2 }

export async function findWork(p: AiredPiece, catalog: Catalog): Promise<Match> {
  const composer = p.composer
  const aired = parseAired(p.title, composer)
  if (aired.excerpts) return miss('excerpts')
  const who = airedPerformers(p)
  const split: Split = (t) => parseTrackTitle(t.title, composer, asksForSet(aired))

  const albums = new Map<string, Promise<Album | null>>()
  const getAlbum = (id: string | undefined): Promise<Album | null> => {
    if (!id) return Promise.resolve(null)
    const known = albums.get(id) ?? catalog.album(id)
    albums.set(id, known)
    return known
  }

  // Keep the most useful explanation: "other people playing it" says more than
  // "not found", and "only part of it" says more still.
  let reason: MissReason = 'not-found'
  const note = (r: MissReason): void => {
    if ((WEIGHT[r] ?? 0) > (WEIGHT[reason] ?? 0)) reason = r
  }

  const seen = new Set<string>()
  for (const query of workQueries(p, aired, who)) {
    const hits: Array<{ track: Track; fit: Fit; rank: number }> = []
    for (const [rank, track] of (await catalog.search(query)).entries()) {
      if (seen.has(track.id)) continue
      seen.add(track.id)
      let fit = aired.part
        ? fitsPart(aired, track.title, track.album, composer)
        : fitsWork(aired, split(track).head)
      // Collections name a movement by its tempo: "Andante from Piano Concerto
      // No. 21 in C Major K. 467". On the album WPR names, that can still be it.
      if (fit === 'no' && aired.part?.numbers.length && sameAlbum(p.album, track.album) && split(track).movement === undefined && fitsWork(aired, track.title) === 'sure') {
        fit = 'likely'
      }
      if (fit !== 'no') hits.push({ track, fit, rank })
    }

    let best: { tracks: Track[]; album?: string; names: string[]; score: number } | undefined
    const tried = new Set<string>()
    for (const { track, fit, rank } of hits) {
      const key = track.albumId ?? track.id
      if (tried.has(key) || tried.size >= 4) continue

      const albumMatch = sameAlbum(p.album, track.album)
      let credits = [...track.artists, ...(track.albumArtists ?? [])]
      let check = checkPerformers(who, credits, composer)
      let album: Album | null = null
      if (check.verdict === 'unclear') {
        album = await getAlbum(track.albumId)
        credits = [...credits, ...(album?.artists ?? [])]
        check = checkPerformers(who, credits, composer)
      }
      if (check.verdict === 'different' || (check.verdict === 'unclear' && !albumMatch)) {
        note('other-recording')
        continue
      }
      tried.add(key)

      if (fit === 'likely' && !albumMatch) {
        // "Violin Concerto No. 2" by the right people: fine if the number
        // agrees and the composer is named somewhere on the record.
        const named = Boolean(composer) && [...credits, track.title, track.album ?? ''].some((s) => sameComposer(s, composer!) || words(s).some((w) => sameWord(w, surname(composer!))))
        const numbered = aired.work.number !== undefined && new RegExp(`\\b${aired.work.number}\\b`).test(track.title)
        if (check.verdict !== 'same' || !named || !numbered) {
          note('other-recording')
          continue
        }
      }

      let tracks = [track]
      const numbers = aired.part?.numbers ?? []
      const numberOf = (t: Track): number | undefined => split(t).movement
      if (numbers.length > 1) {
        album ??= await getAlbum(track.albumId)
        tracks = workRun(album?.tracks ?? [track], track, split).filter((t) => numbers.includes(numberOf(t) ?? -1))
        if (numbers.some((n) => !tracks.some((t) => numberOf(t) === n))) {
          note('incomplete')
          continue
        }
      } else if (numbers.length && numberOf(track) === undefined) {
        // The collection case: safe only if this is the one track of the work
        // on the album, since then it must be the movement that aired.
        album ??= await getAlbum(track.albumId)
        const titles = new Set((album?.tracks ?? [track, track]).filter((t) => fitsWork(aired, t.title) === 'sure').map((t) => fold(t.title)))
        if (!album || titles.size !== 1) {
          note('incomplete')
          continue
        }
      } else if (!aired.part) {
        album ??= await getAlbum(track.albumId)
        tracks = workRun(album?.tracks ?? [track], track, split)
        // The album WPR names is what they played from, so whatever it holds
        // of the work is what aired. Any other album must hold all of it.
        if (!isComplete(tracks, split) && !albumMatch) {
          note('incomplete')
          continue
        }
        // Longer than its slot on air: "Carmen" was a suite, not the opera.
        if (tracks.length > 1 && p.slotMinutes && minutes(tracks) > p.slotMinutes * 1.25 + 3) {
          note('too-long')
          continue
        }
      }

      const score = (fit === 'sure' ? 4 : 0) + (albumMatch ? 5 : 0) + check.names.length * 3 - rank * 0.01
      if (!best || score > best.score) best = { tracks, album: track.album, names: check.names, score }
    }
    if (best) return { ok: true, tracks: best.tracks, album: best.album, performers: best.names }
  }
  return miss(reason)
}
