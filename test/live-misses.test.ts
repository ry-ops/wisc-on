// Rows from 27 and 29 December 2026 that TIDAL had and the matcher first turned down,
// with the titles and credits TIDAL gives them.
import { expect, it } from 'vitest'
import { findPiece, songTitle } from '../src/shared/match.ts'
import { surname } from '../src/shared/people.ts'
import type { AiredPiece, Track } from '../src/shared/types.ts'

function find(row: Partial<AiredPiece> & { title: string }, album: string, artists: string[], titles: string[]) {
  const tracks: Track[] = titles.map((title, i) => ({ id: String(i + 1), title, artists, album, albumId: album, durationMs: 240_000, disc: 1, number: i + 1 }))
  return findPiece({ program: 'Drivetime Classics', airDate: '2026-12-29', airMinute: 1000, ...row }, {
    search: async () => tracks,
    album: async (id) => ({ id, title: album, artists: [], tracks }),
  })
}
const ids = async (match: ReturnType<typeof find>): Promise<string[] | string> => {
  const m = await match
  return m.ok ? m.tracks.map((t) => t.id) : m.reason
}

const FREIBURG = ['I. Allegro moderato', 'II. Adagio', 'III. Allegro', 'IV. Menuetto. Trio I - Polacca - Trio II'].map((m) => `Brandenburg Concerto No. 1 in F Major, BWV 1046: ${m}`)

it('knows an orchestra by its German name', async () => {
  const row = { title: 'Brandenburg Concerto No. 1 in F Major, BWV 1046', composer: 'Johann Sebastian Bach', ensembles: 'Freiburg Baroque Orchestra', album: 'JS Bach: Brandenburg Concertos' }
  expect(await ids(find(row, 'Bach: Brandenburg Concertos – Freiburger Barockorchester', ['Freiburger Barockorchester'], FREIBURG))).toEqual(['1', '2', '3', '4'])
  expect(await ids(find(row, 'Bach: The Complete Brandenburg Concertos', ['Slovak Philharmonic Orchestra', 'Rudolf Pribil'], FREIBURG))).toBe('other-recording')
})

const CONCERTO = ['I. Allegro non troppo e molto maestoso – Allegro con spirito', 'II. Andantino semplice – Prestissimo – Tempo I', 'III. Allegro con fuoco – Molto meno mosso – Allegro vivo'].map((m) => `Tchaikovsky: Piano Concerto No. 1 in B-Flat Minor, Op. 23: ${m}`)

it('reads "b flat minor" and "B-Flat Minor" as one key', async () => {
  const row = { title: 'Piano Concerto No. 1 in b flat minor, Op. 23: III', composer: 'Peter Ilyich Tchaikovsky', ensembles: 'Chicago Symphony Orchestra', conductor: 'Daniel Barenboim, conductor', soloists: 'Lang Lang, piano', album: 'First Piano Concertos' }
  expect(await ids(find(row, 'Tchaikovsky / Mendelssohn: First Piano Concertos', ['Lang Lang', 'Chicago Symphony Orchestra', 'Daniel Barenboim'], CONCERTO))).toEqual(['3'])
  expect(await ids(find(row, "Tchaikovsky: Piano Concerto No.1", ['Evgeny Kissin', 'Berliner Philharmoniker', 'Herbert von Karajan'], CONCERTO))).toBe('other-recording')
})

it('knows the Emperor Waltz as the Kaiser-Walzer, and whose it is', async () => {
  const row = { title: 'Emperor Waltz, Op. 437', composer: 'Johann Strauss II', ensembles: 'Vienna Philharmonic', conductor: 'Georges Pretre, conductor', album: 'New Years Concert 2008' }
  expect(await ids(find(row, "Legendary Moments from the New Year's Concerts, Vol. 2", ['Georges Prêtre', 'Wiener Philharmoniker'], ['Kaiser-Walzer, Op. 437']))).toEqual(['1'])
  expect(await ids(find(row, "New Year's Concert 2016", ['Mariss Jansons', 'Wiener Philharmoniker'], ['Kaiser-Walzer, Op. 437']))).toBe('other-recording')
  expect(surname('Johann Strauss II')).toBe('strauss')
})

it('sees excerpts in brackets', async () => {
  const row = { title: 'Dolly, Op. 56 (excerpts)', composer: 'Gabriel Faure', ensembles: 'Emerald Brass Quintet' }
  expect(await ids(find(row, 'Danzon', ['Emerald Brass Quintet'], ['Dolly, Op. 56: I. Berceuse']))).toBe('excerpts')
})

it('searches without the extras WPR adds to a song title', async () => {
  // As on TIDAL: the extra words in a search bury the song.
  const search = async (query: string): Promise<Track[]> => /bonus|secret sisters/i.test(query) ? [] : [
    { id: 'lundu', title: 'Lundu', artists: ['The Chieftains', 'Carlos Núñez'], album: 'Voice of Ages (Deluxe Edition)' },
    { id: 'peggy', title: 'Peggy Gordon', artists: ['The Chieftains', 'The Secret Sisters'], album: 'Voice of Ages (Deluxe Edition)' },
    { id: 'other', title: 'Peggy Gordon', artists: ['The Dubliners'], album: 'Drinkin’ and Courtin’' },
  ]
  const find = async (title: string, artist: string) => {
    const m = await findPiece({ program: 'Simply Folk with Sile Shigley', airDate: '2026-12-27', airMinute: 1100, title, artist, album: 'Voice Of Ages' }, { search, album: async () => null })
    return m.ok ? m.tracks.map((t) => t.id) : m.reason
  }
  expect(await find('Lundu (Bonus Track)', 'The Chieftains, Carlos Núñez')).toEqual(['lundu'])
  expect(await find('Peggy Gordon W. The Secret Sisters', 'The Chieftains, The Secret Sisters')).toEqual(['peggy'])
  expect(await find('Peggy Gordon', 'Somebody Else')).toBe('other-recording')
})

it('keeps a name in the title unless the row lists it as a guest', () => {
  expect(songTitle('Peggy Gordon W. The Secret Sisters', ['The Chieftains'])).toBe('Peggy Gordon W. The Secret Sisters')
  expect(songTitle('Waltz feat. Ann Lee', ['Ann Lee'])).toBe('Waltz feat. Ann Lee')
  expect(songTitle('Dancing with Ann Lee', ['Bo Fox', 'Ann Lee'])).toBe('Dancing with Ann Lee')
  expect(songTitle('Waltz (feat. Ann Lee)', ['Bo Fox', 'Ann Lee'])).toBe('Waltz')
  expect(songTitle('Jenta I Chicago (Live)', ['Lillebjørn Nilsen', 'Andy Irvine'])).toBe('Jenta I Chicago (Live)')
})
