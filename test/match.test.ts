// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { readRow } from '../src/content/read.ts'
import { findPiece, looksClassical, isLiveBroadcast } from '../src/shared/match.ts'
import { rawRows, rowElement } from './page.ts'
import { service } from './service.ts'
import type { AiredPiece } from '../src/shared/types.ts'

const all = rawRows.map((r) => readRow(rowElement(document, r).querySelector('article')!)!)
const row = (title: string, program = ''): AiredPiece => {
  const p = all.find((x) => x.title.startsWith(title) && x.program.startsWith(program))
  if (!p) throw new Error(`no captured row "${title}"`)
  return p
}
async function match(p: AiredPiece): Promise<string[] | string> {
  const m = await findPiece(p, service())
  return m.ok ? m.tracks.map((t) => `${t.title} | ${t.artists[0]}`) : m.reason
}

describe('whole works', () => {
  it('adds every movement, in order, on an album filed under another name', async () => {
    expect(await match({ ...row('Bucolic Suite'), slotMinutes: 21 })).toEqual(['I. Allegro', 'II. Andante', 'III. Intermezzo (Allegretto)', 'IV. Finale (Allegro)'].map((m) => `Bucolic Suite: ${m} | Ralph Vaughan Williams`))
  })
  it('takes Op. 56 No. 1 and not No. 2, No. 3 or another group’s', async () => {
    const got = await match(row('Wind Quintet'))
    expect(got).toHaveLength(4)
    for (const t of got) expect(t).toMatch(/B-Flat Major, Op\. 56, No\. 1: .* \| Michael Thompson/)
  })
  it('finds a piece named after its collection', async () => {
    expect(await match(row('Tafelmusik'))).toHaveLength(4)
  })
  it('matches a bare "Violin Concerto No. 2" by who plays it', async () => {
    const got = await match(row('Violin Concerto No. 2'))
    expect(got).toHaveLength(3)
    expect(got[0]).toContain('BWV 1042')
  })
  it('tells Rêverie from Rêverie et Caprice', async () => {
    expect(await match(row('Reverie'))).toEqual(['Rêverie, L. 68 | Eugene Ormandy'])
  })
  it('leaves out a whole opera when the slot was suite-sized', async () => {
    const p: AiredPiece = { title: 'Carmen', program: 'x', airDate: '2026-12-29', airMinute: 0, composer: 'Georges Bizet', ensembles: 'Vienna Philharmonic', conductor: 'Herbert von Karajan, conductor', slotMinutes: 14 }
    expect(await match(p)).toBe('too-long')
    expect(await match({ ...p, slotMinutes: 180 })).toHaveLength(12)
  })
})

describe('single movements and named parts', () => {
  it('adds only the movement that aired, by the right performers', async () => {
    expect(await match(row('Piano Concerto No. 4'))).toEqual(['Piano Concerto No. 4 for the Left Hand in B-Flat Major, Op. 53: II. Andante | Nikolai Demidenko'])
    expect(await match(row('Rustic Wedding'))).toEqual(['Rustic Wedding Symphony, Op. 26: 1. Hochzeitsmarsch (Moderato molto) | Los Angeles Philharmonic'])
  })
  it('finds a movement a collection names by its tempo', async () => {
    expect(await match(row('Piano Concerto No. 21'))).toEqual(['Andante from Piano Concerto No. 21 in C Major K. 467 | Joshua Bell'])
  })
  it('matches a part by name', async () => {
    expect(await match(row('Romeo and Juliet'))).toEqual(['Montagues and Capulets | Chicago Symphony Orchestra'])
    expect(await match(row('Peer Gynt Suite No. 1'))).toEqual(['Peer Gynt Suite No. 1, Op. 46: IV. In the Hall of the Mountain King | Philharmonia Orchestra'])
  })
  it('sees through a translated opera title, and picks Muti over Chailly', async () => {
    expect(await match(row('The Barber'))).toEqual(['Il barbiere di Siviglia: Overture | Philharmonia Orchestra'])
  })
  it('forgives the station’s typos', async () => {
    expect(await match(row('The Sound of Music'))).toEqual(['Edelweiss (From "The Sound of Music") | Bryn Terfel'])
  })
})

describe('songs: folk, jazz and world', () => {
  it('never swaps in another artist’s version', async () => {
    expect(await match(row('Blue Christmas'))).toEqual(['Blue Christmas | The Lumineers'])
    expect(await match({ ...row('Blue Christmas'), artist: 'Someone Else' })).toBe('other-recording')
    expect(await match(row('All the things'))).toEqual(['All the Things You Are | Bill Evans'])
    expect(await match(row('The Holly'))).toEqual(['The Holly and the Ivy | Alex de Grassi'])
  })
  it('matches any of the players on a jazz row', async () => {
    expect(await match(row('Unit 7'))).toEqual(['Unit 7 | Nancy Wilson'])
    expect(await match(row("I'm Afraid"))).toEqual(["(I'm Afraid) The Masquerade Is Over | Nancy Wilson"])
    expect(await match(row('The Merry Go'))).toEqual(['The Merry-Go-Round Broke Down | Barney Kessel'])
    expect(await match(row('The Huron'))).toEqual(['Huron Carol | Heather Dale'])
  })
})

describe('rows where the show doesn’t say what kind of music it is', () => {
  it('reads each row by what it carries', () => {
    expect(looksClassical(row('Peer Gynt Suite No. 2'))).toBe(true)
    expect(looksClassical(row('Symphonie Fantastique'))).toBe(true)
    expect(looksClassical(row('Squatty Roo'))).toBe(false)
    expect(looksClassical(row('Stoli Hori'))).toBe(false)
  })
  it('gets Tomita’s Solveig, not an orchestra’s', async () => {
    expect(await match(row('Peer Gynt Suite No. 2'))).toEqual(["Peer Gynt Suite No. 2, Op. 55: Solveig's Song | Isao Tomita"])
  })
  it('finds Gymnopédie No. 1 among the three', async () => {
    expect(await match(row('Gymnopedie'))).toEqual(['3 Gymnopédies: No. 1, Lent et douloureux | Håkon Austbø'])
  })
})

describe('adding nothing', () => {
  it('skips live broadcasts, including a full Met matinee', async () => {
    const live = all.filter(isLiveBroadcast)
    expect(new Set(live.map((p) => p.program))).toEqual(new Set(['Metropolitan Opera', 'Special Programming']))
    expect(live).toHaveLength(9)
    expect(await match(row('The Magic Flute'))).toBe('live')
  })
  it('won’t guess which excerpts', async () => {
    expect(await match(row('Amahl'))).toBe('excerpts')
  })
  it('says when only other people’s recordings turned up', async () => {
    expect(await match(row('Te Deum'))).toBe('other-recording')
    expect(await match(row('Symphony No. 2'))).toBe('other-recording')
  })
  it('never matches a captured row to a recording by strangers', async () => {
    // Everything not covered above has no recording in this catalogue.
    const expected = new Set(['Bucolic Suite', 'Wind Quintet', 'Tafelmusik', 'Violin Concerto No. 2', 'Reverie', 'Piano Concerto No. 4', 'Rustic Wedding', 'Piano Concerto No. 21', 'Romeo and Juliet', 'Peer Gynt', 'The Barber', 'The Sound of Music', 'Blue Christmas', 'All the things', 'The Holly', 'Unit 7', "I'm Afraid", 'The Merry Go', 'The Huron', 'Gymnopedie', 'Linus and Lucy', 'Nausicaa'])
    for (const p of all) {
      const m = await findPiece(p, service())
      if (m.ok) expect([...expected].some((t) => p.title.startsWith(t)), `${p.title} → ${m.tracks[0].title}`).toBe(true)
    }
  })
})

describe('sets of short pieces', () => {
  const satie = (title: string): AiredPiece => ({ title, program: 'x', airDate: '2026-12-29', airMinute: 0, composer: 'Erik Satie', soloists: 'Hakon Austbo, piano' })
  it('adds the whole set when the set aired', async () => {
    const got = await findPiece({ ...satie('Gymnopedies'), album: 'Satie: Piano Works' }, service())
    expect(got.ok && got.tracks).toHaveLength(2)
  })
})
