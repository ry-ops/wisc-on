// Evening Jazz, 26 December 2026. Jazz players record the same tunes over and
// over, so one shared name let the wrong recordings in. Credits are TIDAL's.
import { describe, expect, it } from 'vitest'
import { creditOf } from '../src/background/capture.ts'
import { findPiece } from '../src/shared/match.ts'
import type { AiredPiece, Track } from '../src/shared/types.ts'

type Row = [title: string, artist: string, album: string, composer?: string]
type Have = [title: string, artists: string[], album: string]
const piece = ([title, artist, album, composer]: Row): AiredPiece => ({ program: 'Jazz Network', airDate: '2026-12-26', airMinute: 1300, title, artist, album, composer })

async function find(row: Row, have: Have[], search?: (query: string, tracks: Track[]) => Track[]): Promise<string> {
  const tracks = have.map(([title, artists, album], i): Track => ({ id: String(i), title, artists, album }))
  const m = await findPiece(piece(row), { search: async (q) => (search ? search(q, tracks) : tracks), album: async () => null })
  return m.ok ? m.tracks[0].album! : m.reason
}

const SWEET: Row = ['Sweet Georgia Brown', 'Oscar Peterson, Herb Ellis, Ray Brown, Bobby Durham', 'The Legendary Oscar Peterson Trio Live at the Blue Not', 'Ben Bernie, Maceo Pinkard']

describe('the same tune by the same player on another day', () => {
  it('refuses the leader alone, or with other people', async () => {
    expect(await find(['So In Love', 'Chick Corea, John Patitucci, Dave Weckl', 'Akoustic Band', 'Cole Porter'], [['So In Love (Live)', ['Chick Corea'], 'Solo Piano: Standards']])).toBe('other-recording')
    expect(await find(SWEET, [['Sweet Georgia Brown', ['Herb Ellis', 'Buddy Rich', 'Oscar Peterson', 'Ray Brown'], 'Essential Jazz Masters']])).toBe('other-recording')
    expect(await find(['Canadian Sunset', 'Danny Gatton, Buddy Emmons, John Previti, Dave Elliott', 'Redneck Jazz', 'Eddie Heywood'], [['Canadian Sunset', ['Danny Gatton'], 'Danny Gatton Live in 1977 - The Humbler Stakes His Claim']])).toBe('other-recording')
  })
  it('refuses a player on someone else’s record', async () => {
    expect(await find(['Peter Gunn', 'Tom Scott, Studio Orchestra', 'Ultimate Mancini', 'Henry Mancini'], [['Peter Gunn (Album Version)', ['Dave Grusin', 'Harvey Mason', 'Tom Scott'], 'Two For The Road']])).toBe('other-recording')
  })
  it('prefers the album WPR names, even when a line-up already fits', async () => {
    expect(await find(['Stella by Starlight', 'Ray Brown, Milt Jackson, All Star Big Band', 'Much In Common', 'Victor Young'], [
      ['Stella By Starlight', ['Ray Brown', 'Milt Jackson'], 'Some Collection'],
      ['Stella By Starlight', ['Ray Brown', 'Milt Jackson'], 'Much In Common - All Star Big Band'],
    ])).toBe('Much In Common - All Star Big Band')
  })
})

describe('the right recording, credited differently', () => {
  it('takes the leader alone on the album WPR names', async () => {
    expect(await find(['Silver Hollow', 'Marc Seales, Chuck Deardorf, Gary Hobbs, Thomas Marriott', 'Perception', 'Jack DeJohnette'], [['Silver Hollow', ['Chuck Deardorf'], 'Perception']])).toBe('Perception')
  })
  it('finds the concert in the track title when the album is a collection', async () => {
    expect(await find(['Peace for South Africa', SWEET[1], 'The Legendary Oscar Peterson Trio Live at the Blue Note', 'Oscar Peterson'], [['Peace For South Africa (Live At The Blue Note, New York City, NY / March 16, 1990)', ['Oscar Peterson Trio'], 'Triple Play']])).toBe('Triple Play')
  })
  it('takes part of the line-up while nobody else is named', async () => {
    expect(await find(['In a Crowd', 'Ray Brown, Milt Jackson, All Star Big Band', 'Much In Common', 'John Lewis'], [['In A Crowd', ['Ray Brown', 'Milt Jackson'], 'The Argo, Verve And Impulse Big Band Studio Sessions']])).toBe('The Argo, Verve And Impulse Big Band Studio Sessions')
  })
  it('lets a solo artist have guests, and doesn’t count the composer as one', async () => {
    expect(await find(['Hixa Mia', 'Pilar Almale', 'Mixa Mia'], [['Hixa Mía', ['Pilar Almalé', 'Thomas Kretzschmar', 'Alex Comín'], 'Hixa Mía']])).toBe('Hixa Mía')
    expect(await find(['Autumn Song', 'Ann Lee', 'Evenings', 'Bo Fox'], [['Autumn Song', ['Bo Fox', 'Ann Lee'], 'Collected']])).toBe('Collected')
  })
  it('searches under the band as well as the singer', async () => {
    const row: Row = ['The Look of Love', 'Rene Marie, H2 Big Band', 'It Could Happen to You', 'Burt Bacharach']
    const have: Have[] = [['The Look of Love', ['The H2 Big Band'], 'It Could Happen']]
    expect(await find(row, have, (q, t) => (q.startsWith('H2 Big Band') ? t : []))).toBe('It Could Happen')
  })
})

it('names the players, not the composer, when a song is left out', () => {
  expect(creditOf(piece(['The Look of Love', 'Rene Marie, H2 Big Band', '', 'Burt Bacharach']))).toBe('Rene Marie, H2 Big Band')
  expect(creditOf(piece(['Blues Everywhere', 'Shirley Scott, Houston Person, Virgil Jones, Arthur Harper', '', 'Shirley Scott']))).toBe('Shirley Scott, Houston Person and others')
  expect(creditOf({ ...piece(['Symphony No. 5', '', '', 'Ludwig van Beethoven']), artist: undefined })).toBe('Ludwig van Beethoven')
})
