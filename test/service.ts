// A stand-in for TIDAL or Spotify: a small catalogue and a search that ranks
// by shared words, the way a real one happily returns near misses.
import type { Album, Track } from '../src/shared/types.ts'
import type { Catalog } from '../src/shared/match.ts'
import { words } from '../src/shared/text.ts'

type T = string | [title: string, minutes: number] | [title: string, minutes: number, artists: string[]]
let nextId = 0
function album(title: string, artists: string[], tracks: T[]): Album {
  const id = `al${++nextId}`
  return {
    id, title, artists,
    tracks: tracks.map((t, i) => {
      const [name, min, by] = typeof t === 'string' ? [t, 4, undefined] : [t[0], t[1], t[2]]
      return { id: `${id}-${i + 1}`, title: name, artists: by ?? artists, albumId: id, album: title, durationMs: min * 60_000, disc: 1, number: i + 1 }
    }),
  }
}

// ── Track lists as published (titles and lengths copied from store pages) ───
const RSNO = ['Royal Scottish National Orchestra', 'Martin Yates']
export const published = {
  // The service files this record under another name than WPR does, and
  // credits its tracks to the composer alone.
  bucolic: album('Folk Songs of the Four Seasons Suite / Bucolic Suite / Dark Pastoral for Cello & Orchestra / Serenade in A Minor (1898)', ['Ralph Vaughan Williams', 'Guy Johnson', ...RSNO],
    ([
      ['Folk Songs of the Four Seasons: I. To the Ploughboy / May Song', 3.4], ['Folk Songs of the Four Seasons: V. Wassail Song / Children\'s Christmas Song', 3],
      ['Bucolic Suite: I. Allegro', 3.8], ['Bucolic Suite: II. Andante', 6.1], ['Bucolic Suite: III. Intermezzo (Allegretto)', 3.9], ['Bucolic Suite: IV. Finale (Allegro)', 5.8],
      ['Dark Pastoral for Cello and Orchestra', 11], ['Serenade in A minor: I. Prelude', 4.4], ['Serenade in A minor: II. Scherzo', 3.8],
    ] as Array<[string, number]>).map(([t, m]) => [t, m, ['Ralph Vaughan Williams']])),
  prokofievConcertos: album('Prokofiev: Piano Concertos Nos. 1, 4 & 5', ['Nikolai Demidenko', 'London Philharmonic Orchestra', 'Alexander Lazarev'], [
    ['Piano Concerto No. 1 in D-Flat Major, Op. 10: Ia. Allegro brioso', 3.4], ['Piano Concerto No. 1 in D-Flat Major, Op. 10: Ib. Meno mosso', 3.3],
    ['Piano Concerto No. 1 in D-Flat Major, Op. 10: II. Andante assai', 4.6], ['Piano Concerto No. 1 in D-Flat Major, Op. 10: III. Allegro scherzando', 4.7],
    ['Piano Concerto No. 4 for the Left Hand in B-Flat Major, Op. 53: I. Vivace', 4.6], ['Piano Concerto No. 4 for the Left Hand in B-Flat Major, Op. 53: II. Andante', 11.7],
    ['Piano Concerto No. 4 for the Left Hand in B-Flat Major, Op. 53: III. Moderato', 8.3], ['Piano Concerto No. 4 for the Left Hand in B-Flat Major, Op. 53: IV. Vivace', 1.9],
    ['Piano Concerto No. 5 in G Major, Op. 55: II. Moderato ben accentuato', 4.5],
  ]),
  romance: album('Romance of the Violin', ['Joshua Bell', 'Academy of St. Martin in the Fields', 'Michael Stern'], [
    ['O mio babbino caro (From "Gianni Schicchi")', 3.4, ['Joshua Bell']], ['The Girl with Flaxen Hair', 2.6, ['Joshua Bell']],
    ['Andante from Piano Concerto No. 21 in C Major K. 467', 6.3, ['Joshua Bell']], ['Nocturne from String Quartet No. 2 in D Major', 6.6, ['Joshua Bell']],
  ]),
  mutiRomeo: album('Prokofiev: Suite from Romeo & Juliet (Live)', ['Chicago Symphony Orchestra', 'Riccardo Muti'], ['Montagues and Capulets', 'Juliet the Young Girl', 'Madrigal', 'Minuet', 'Masks', 'Romeo and Juliet', 'Death of Tybalt']),
  viennaDanzi: album('Danzi: Wind Quintet, Op. 56, No. 1; Cambini: Quintet No. 3; Reicha: Wind Quintet, Op. 91, No. 9', ['Wiener Bläsersolisten'], [
    ['Danzi: Wind Quintet in B-Flat Major, Op. 56 No. 1: I. Allegretto', 5.4], ['Danzi: Wind Quintet in B-Flat Major, Op. 56 No. 1: II. Andante con moto', 4],
    ['Danzi: Wind Quintet in B-Flat Major, Op. 56 No. 1: III. Minuet & Trio. Allegretto', 2.3], ['Danzi: Wind Quintet in B-Flat Major, Op. 56 No. 1: IV. Allegro', 2.6],
  ]),
}

// ── Written for these tests, in the usual style of store listings ───────────
const EWIND = ['Michael Thompson Wind Quintet']
export const invented = {
  danzi: album('Danzi: Wind Quintets, Op. 56, Nos. 1-3 / Sextet in E-Flat Major', EWIND, [
    ...['No. 1 in B-Flat Major', 'No. 2 in G Minor', 'No. 3 in F Major'].flatMap((n): T[] => ['I. Allegretto', 'II. Andante con moto', 'III. Menuetto', 'IV. Allegretto'].map((m) => [`Wind Quintet in ${n.split(' in ')[1]}, Op. 56, ${n.split(' in ')[0]}: ${m}`, 4.5])),
  ]),
  danziOther: album('Danzi: Wind Quintets, Op. 68', EWIND, ['Wind Quintet in A Major, Op. 68 No. 1: I. Allegro moderato', 'Wind Quintet in A Major, Op. 68 No. 1: II. Larghetto']),
  mozartPerahia: album('Mozart: Piano Concertos Nos. 20 & 21', ['Murray Perahia', 'English Chamber Orchestra'], ['Piano Concerto No. 21 in C Major, K. 467: I. Allegro maestoso', 'Piano Concerto No. 21 in C Major, K. 467: II. Andante', 'Piano Concerto No. 21 in C Major, K. 467: III. Allegro vivace assai']),
  prokofievOther: album('Prokofiev: The Piano Concertos', ['Vladimir Ashkenazy', 'London Symphony Orchestra', 'André Previn'], ['Piano Concerto No. 4 in B-Flat Major, Op. 53: I. Vivace', 'Piano Concerto No. 4 in B-Flat Major, Op. 53: II. Andante']),
  griegDavis: album('Grieg: Peer Gynt Suites', ['Philharmonia Orchestra', 'Sir Andrew Davis'], ['Peer Gynt Suite No. 1, Op. 46: I. Morning Mood', 'Peer Gynt Suite No. 1, Op. 46: II. The Death of Åse', "Peer Gynt Suite No. 1, Op. 46: III. Anitra's Dance", 'Peer Gynt Suite No. 1, Op. 46: IV. In the Hall of the Mountain King', "Peer Gynt Suite No. 2, Op. 55: IV. Solveig's Song"]),
  griegKarajan: album('Grieg: Peer Gynt', ['Berliner Philharmoniker', 'Herbert von Karajan'], ['Peer Gynt Suite No. 1, Op. 46: IV. In the Hall of the Mountain King', "Peer Gynt Suite No. 2, Op. 55: IV. Solveig's Song"]),
  tomita: album('Kosmos', ['Isao Tomita'], ['Star Wars: Main Title', "Peer Gynt Suite No. 2, Op. 55: Solveig's Song"]),
  rossiniMuti: album('Rossini: Overtures', ['Philharmonia Orchestra', 'Riccardo Muti'], ['Guillaume Tell: Overture', 'La scala di seta: Overture', 'Il barbiere di Siviglia: Overture', 'La gazza ladra: Overture']),
  rossiniChailly: album('Rossini: Overtures', ['National Philharmonic Orchestra', 'Riccardo Chailly'], ['Il barbiere di Siviglia: Overture', 'The Barber of Seville: Overture']),
  ormandy: album('Clair de Lune: Ormandy Conducts Debussy', ['Eugene Ormandy', 'The Philadelphia Orchestra'], ['Rêverie, L. 68', 'Clair de lune']),
  berliozReverie: album('Berlioz: Orchestral Works', ['Eugene Ormandy', 'The Philadelphia Orchestra'], ['Rêverie et Caprice, Op. 8']),
  satie: album('Satie: Piano Works', ['Håkon Austbø'], ['3 Gymnopédies: No. 1, Lent et douloureux', '3 Gymnopédies: No. 2, Lent et triste', 'Gnossienne No. 1']),
  bachBatiashvili: album('Bach', ['Lisa Batiashvili', 'Bavarian Radio Chamber Orchestra'], [
    ['J.S. Bach: Violin Concerto No. 2 in E Major, BWV 1042: I. Allegro', 7.5], ['J.S. Bach: Violin Concerto No. 2 in E Major, BWV 1042: II. Adagio', 6], ['J.S. Bach: Violin Concerto No. 2 in E Major, BWV 1042: III. Allegro assai', 2.7]]),
  brucknerTe: album('Bruckner: Te Deum', ['Eugen Jochum', 'Berliner Philharmoniker'], ['Te Deum in C Major, WAB 45: I. Te Deum laudamus', 'Te Deum in C Major, WAB 45: II. Te ergo']),
  mahlerBernstein: album('Mahler: Symphony No. 2', ['Leonard Bernstein', 'New York Philharmonic'], ['Symphony No. 2 in C Minor "Resurrection": I. Allegro maestoso', 'Symphony No. 2 in C Minor "Resurrection": II. Andante moderato']),
  goldmark: album('Goldmark: Rustic Wedding Symphony, Op. 26', ['Los Angeles Philharmonic', 'Jesús López Cobos'], ['Rustic Wedding Symphony, Op. 26: 1. Hochzeitsmarsch (Moderato molto)', 'Rustic Wedding Symphony, Op. 26: 2. Brautlied (Allegretto)']),
  telemann: album('Telemann: Tafelmusik (Highlights)', ['Musica Antiqua Köln', 'Reinhard Goebel'], [
    ['Trio Sonata in E-Flat Major, TWV 42:Es1: I. Affettuoso', 3], ['Trio Sonata in E-Flat Major, TWV 42:Es1: II. Vivace', 3], ['Trio Sonata in E-Flat Major, TWV 42:Es1: III. Grave', 2], ['Trio Sonata in E-Flat Major, TWV 42:Es1: IV. Allegro', 3], ['Quartet in G Major, TWV 43:G2: I. Largo', 3]]),
  carmenOpera: album('Bizet: Carmen', ['Wiener Philharmoniker', 'Herbert von Karajan'], Array.from({ length: 12 }, (_, i): T => [`Carmen: ${i + 1}. Scene`, 12])),
  hammerstein: album('Something Wonderful: Bryn Terfel Sings Rodgers & Hammerstein', ['Bryn Terfel'], ['Edelweiss (From "The Sound of Music")', 'Some Enchanted Evening']),
  guaraldi: album('Oh, Good Grief!', ['Vince Guaraldi Trio'], ['Linus and Lucy', "You're in Love, Charlie Brown"]),
  elvis: album("Elvis' Christmas Album", ['Elvis Presley'], ['Blue Christmas', 'Silent Night']),
  lumineers: album('Blue Christmas', ['The Lumineers'], ['Blue Christmas']),
  dale: album('This Endris Night', ['Heather Dale'], ['Huron Carol', 'The Holly and the Ivy']),
  grassi: album("A Winter's Solstice V", ['Various Artists'], [['The Holly and the Ivy', 4, ['Alex de Grassi']]]),
  cannonball: album('Nancy Wilson & Cannonball Adderley', ['Nancy Wilson', 'Cannonball Adderley'], ['Unit 7', '(I\'m Afraid) The Masquerade Is Over', 'Never Will I Marry']),
  evans: album('The Solo Sessions, Vol. 2', ['Bill Evans'], ['All the Things You Are', 'Santa Claus Is Coming to Town']),
  ella: album('The Jerome Kern Song Book', ['Ella Fitzgerald'], ['All the Things You Are']),
  kessel: album('The Poll Winners Ride Again!', ['Barney Kessel', 'Shelly Manne', 'Ray Brown'], ['The Merry-Go-Round Broke Down', 'Volare']),
  hisaishi: album('Dream Songs: The Essential Joe Hisaishi', ['Joe Hisaishi'], ['Fantasia (for Nausicaä)', 'One Summer\'s Day']),
}

export function service(...extra: Album[]): Catalog & { queries: string[] } {
  const albums = [...Object.values(published), ...Object.values(invented), ...extra]
  const queries: string[] = []
  return {
    queries,
    async search(query) {
      queries.push(query)
      const q = new Set(words(query))
      return albums
        .flatMap((a) => a.tracks.map((t) => ({ t, n: [...new Set(words(`${t.title} ${t.artists.join(' ')} ${a.title} ${a.artists.join(' ')}`))].filter((w) => q.has(w)).length })))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .slice(0, 10)
        .map((x) => x.t as Track)
    },
    async album(id) {
      return albums.find((a) => a.id === id) ?? null
    },
  }
}
