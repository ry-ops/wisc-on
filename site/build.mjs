// Builds the site into one folder: node site/build.mjs [_site]
//
// Every fact comes from the repository: the version and permissions from the
// manifest, FAQ answers word for word from the docs, reasons from the
// extension's own copy, and the demo from its own matcher. If a sentence the
// page quotes changes in the docs, the build stops and names it.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as bundle } from 'esbuild'
import * as art from './art.mjs'
import { PIECES, TITLES, match, readTitle, verdict } from './demo-data.ts'
import { reasonText, blockSummary } from '../src/shared/copy.ts'

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..')
const read = (p) => readFileSync(join(ROOT, p), 'utf8')
const { esc } = art

export const SITE = 'https://ry-ops.github.io/wisc-on/'
const REPO = 'https://github.com/ry-ops/wisc-on', SLUG = 'ry-ops/wisc-on', HOME = 'https://ry-ops.dev'
/** The README says where the store copy is and which version it holds. The code
 *  can be ahead of it: "Coming in" lists what the store copy lacks, and once
 *  that section is gone, so is every line here that depends on it. */
const [, STORE] = read('README.md').match(/\]\((https:\/\/chromewebstore\.google\.com\/detail\/[a-z-]+\/[a-p]{32})\)/) ?? stopFor('the Chrome Web Store link')
const [, VERSION] = read('README.md').match(/The store has version (\d+\.\d+\.\d+)\./) ?? stopFor('"The store has version …"')
const COMING = read('README.md').match(/\n### Coming in (\d+\.\d+\.\d+)\n\n[\s\S]*?\n\n((?:- .+\n)+)/)
function stopFor(what) { throw new Error('site/build.mjs needs ' + what + ' in README.md') }
const TITLE = 'Save WPR Music to TIDAL or Spotify | Play On, Wisconsin'
const DESC = 'A free Chrome extension for Wisconsin Public Radio listeners. Click Add on the WPR Music playlist and what aired goes into your TIDAL or Spotify playlist.'
const UNOFFICIAL = 'An unofficial listener project, not affiliated with or endorsed by Wisconsin Public Radio, NPR, TIDAL or Spotify.'
const UPDATED = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'site', 'src', 'docs', 'README.md', 'PRIVACY.md', 'manifest.config.ts'], { cwd: ROOT, encoding: 'utf8' }).trim()

// ── The repository's own words ──────────────────────────────────────────────

const flat = (s) => s.replace(/\s+/g, ' ')
/** A passage that must still be in the file, word for word. */
export function quote(path, text) {
  if (!flat(read(path)).includes(text)) throw new Error('site/build.mjs quotes ' + path + ', which no longer says: ' + text)
  return text
}
/** A sentence of the README's that's only true while the store copy is behind. */
const behind = (text) => COMING ? ' ' + quote('README.md', text) : ''
const plain = (md) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '')
const inline = (md) => esc(md).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/&lt;(https:[^&]+)&gt;/g, '<a href="$1">$1</a>')

const R = 'README.md', P = 'PRIVACY.md', A = 'docs/adr/0001-match-works-not-just-songs.md', TD = 'docs/setup-tidal.md', SP = 'docs/setup-spotify.md'
/** The README's own Questions section, so the two can't disagree. */
const ASKED = read(R).split('\n## Questions\n')[1].split('\n## ')[0].trim().split(/^### /m).filter(Boolean).map((b) => { const [q, ...a] = b.trim().split('\n\n'); return [q, a.join(' ')] })
export const FAQ = [
  ...ASKED,
  ['Why was a piece left out?', quote(A, "A wrong recording in a playlist is worse than a missing one, because nobody notices it. Each miss carries a reason, and adding a show lists every piece it left out.")],
  ['Can it add live concerts and opera broadcasts?', quote(R, 'Live concerts, Metropolitan Opera matinees and unspecified "excerpts" are always left out, since there\'s no recording of what aired.')],
  ['Does it work with Spotify yet?', quote(R, 'It works on the live WPR page with TIDAL. Spotify is only tested with a stand-in so far.')],
  ['Can the extension see my password?', 'No. ' + quote(P, 'Play On, Wisconsin never sees your password.')],
  ['How do I remove what it stored?', quote(P, '**Log out** in Settings deletes that service\'s login tokens. **Forget playlists** deletes the record of playlists. Removing the extension deletes everything it stored. Playlists already on your account stay there until you delete them.')],
  ['Will it work with other public radio stations?', quote(A, 'Other stations use the same widget. Adding one is a line in `src/shared/stations.ts`, after checking how that station fills in its fields.')],
  ['Can I run it next to Rawk On?', quote(R, 'It has its own extension ID, so it runs next to Rawk On.')],
  ['Is this made by Wisconsin Public Radio?', 'No. ' + quote(R, UNOFFICIAL)],
]
const PERMS = [
  ['Storage', quote('docs/cws-listing.md', "Keeps the user's settings, login tokens and a record of the playlists it made, on their own device.").replace("the user's", 'your').replace('their own', 'your own')],
  ['Identity', quote('docs/cws-listing.md', "Gets the extension's login redirect address, and opens Spotify's login window (OAuth with PKCE).")],
  ['Web navigation', quote('docs/cws-listing.md', "Detects when TIDAL's login page, opened in a normal tab, redirects back with the login code.")],
  ['TIDAL and Spotify addresses', 'To log you in, search for the piece, and create and fill your playlist.'],
  ['The WPR Music playlist frame', 'To read the listed pieces and show the buttons. It runs on no other page.'],
]
for (const p of ["'storage', 'identity', 'webNavigation'", 'https://cadence.nprstations.org/widgets/iframe/playlist*']) quote('manifest.config.ts', p)

// ── One real broadcast ──────────────────────────────────────────────────────

const DAY = JSON.parse(readFileSync(join(HERE, 'data/day.json'), 'utf8'))
export const clock = (m) => ((Math.floor(m / 60) % 12) || 12) + ':' + String(m % 60).padStart(2, '0') + (m < 720 ? ' AM' : ' PM')
/** Checked against WPR's playlist page and show pages on the date in the file. */
const WPR = JSON.parse(readFileSync(join(HERE, 'data/shows.json'), 'utf8'))
const SHOWS = [...new Set(DAY.map((p) => p.show))]
/** Tried against TIDAL on 29 December 2026: 12 of 15 pieces, 18 tracks. */
const LEFT_OUT = ['Violin Concerto in B Flat Major, Op. 3 No. 5', 'Six Italian Dance Tunes', 'Dolly, Op. 56 (excerpts)']
const DRIVE = DAY.filter((p) => p.show.startsWith('Drivetime'))
export const EVENING = { pieces: DRIVE.length, found: DRIVE.filter((p) => !LEFT_OUT.includes(p.title)).length, tracks: 18 }
const SUMMARY = blockSummary({ ok: true, pieces: EVENING.pieces, piecesMatched: EVENING.found, tracksAdded: EVENING.tracks, alreadyThere: 0, misses: [] }, 'TIDAL')
const perf = (p) => [p.ensembles || p.artist, (p.conductor || '').replace(/, conductor$/, ''), p.soloists].filter(Boolean).join(' · ')

// ── Page pieces ─────────────────────────────────────────────────────────────

const css = readFileSync(join(HERE, 'site.css'), 'utf8')
const THEME = "(function(){var r=document.documentElement;r.classList.add('js');try{var t=localStorage.getItem('theme');if(t)r.dataset.theme=t;if(localStorage.getItem('motion')==='off')r.classList.add('still')}catch(e){}})()"
const CSP = "default-src 'none'; script-src 'self' 'sha256-" + createHash('sha256').update(THEME).digest('base64') + "'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src https://api.github.com; manifest-src 'self'; base-uri 'none'; form-action 'none'"
const MARK = '<svg viewBox="0 0 163.493 180.469" aria-hidden="true"><path d="' + readFileSync(join(HERE, 'ry-ops.svg'), 'utf8').match(/ d="([^"]+)"/)[1] + '"/></svg>'
const NAV = [['buttons', 'Buttons'], ['matching', 'Matching'], ['titles', 'Titles'], ['day', 'A day of radio'], ['tutorials', 'Set up'], ['faq', 'Questions']]

function head({ title, desc, path = '', graph, extra = '', scripts = true, index = true }) {
  const up = path ? '../' : ''
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="' + CSP + '"><title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '">' +
    (index ? '<link rel="canonical" href="' + SITE + path + '"><meta name="robots" content="index,follow,max-image-preview:large">' : '<meta name="robots" content="noindex">') +
    '<meta name="theme-color" content="#17463c"><meta property="og:type" content="website"><meta property="og:site_name" content="Play On, Wisconsin"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + SITE + path + '"><meta property="og:image" content="' + SITE + 'og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="The Wisconsin State Capitol at sunrise with radio rings in the sky, and the words Play On, Wisconsin"><meta name="twitter:card" content="summary_large_image">' +
    '<link rel="icon" href="' + up + 'icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="' + up + 'icon-128.png"><link rel="manifest" href="' + up + 'site.webmanifest"><link rel="alternate" type="text/plain" title="llms.txt" href="' + up + 'llms.txt"><link rel="preload" href="' + up + 'fonts/source-serif-4-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>' +
    '<script>' + THEME + '</script><style>' + css.replace(/url\(fonts/g, 'url(' + up + 'fonts') + extra + '</style>' +
    (scripts ? '<script defer src="' + up + 'site.js"></script>' + (path ? '' : '<script defer src="demo.js"></script>') : '') +
    (graph ? '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c') + '</script>' : '') + '</head>'
}
const header = (up = '') => '<a class="skip" href="#main">Skip to the page</a><header class="top"><div class="wrap"><a class="brand" href="' + (up || '#top') + '"><span class="mm">' + art.minimap() + '</span><span class="name">Play On, <span>Wisconsin</span></span></a><a class="by" href="' + HOME + '" aria-label="ry-ops">' + MARK + '</a><nav aria-label="Page"><ul>' + NAV.map(([id, t]) => '<li><a href="' + up + '#' + id + '">' + t + '</a></li>').join('') + '</ul></nav>' +
  '<a class="star" href="' + REPO + '">Star <span data-stars="' + SLUG + '"></span></a><button class="motion" type="button">Pause motion</button><button class="toggle" type="button" aria-label="Dark mode" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg></button></div></header>'

function footer(up = '') {
  const u = encodeURIComponent(SITE), t = encodeURIComponent('Play On, Wisconsin adds what WPR Music plays to your TIDAL or Spotify playlist')
  const links = [['X', 'https://x.com/intent/post?url=' + u + '&text=' + t], ['Bluesky', 'https://bsky.app/intent/compose?text=' + t + '%20' + u], ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u], ['Reddit', 'https://www.reddit.com/submit?url=' + u + '&title=' + t], ['Hacker News', 'https://news.ycombinator.com/submitlink?u=' + u + '&t=' + t]]
  return '<footer><div class="wrap"><div class="share"><b>Know another WPR listener?</b>' + links.map(([n, h]) => '<a href="' + esc(h) + '" rel="noopener">' + n + '</a>').join('') + '<button type="button" data-copy="' + SITE + '" hidden>Copy link</button><button class="native" type="button" data-url="' + SITE + '" hidden>Share…</button></div>' +
    '<div class="foot"><div><h2>Hi, I’m Ryan.</h2><p>I make things under the name ry-ops. Play On, Wisconsin is a small browser extension that puts what you hear on WPR Music into a playlist of your own. WPR didn’t make it and doesn’t run it. If you like the station, <a href="https://www.wpr.org/">visit them at wpr.org</a>.</p><p><a class="by" href="' + HOME + '">' + MARK + 'ry-ops.dev</a></p></div>' +
    '<nav aria-label="Project"><h2>Play On, Wisconsin</h2><ul><li><a href="' + STORE + '">Chrome Web Store</a></li><li><a href="' + REPO + '">Code on GitHub</a></li><li><a href="' + REPO + '/issues">Report a problem</a></li><li><a href="' + REPO + '/blob/main/' + A + '">Why it matches the way it does</a></li><li><a href="' + (up || '') + 'privacy/">Privacy</a></li></ul></nav>' +
    '<nav aria-label="Guides"><h2>Guides</h2><ul><li><a href="' + up + 'tidal/">WPR Music to TIDAL</a></li><li><a href="' + up + 'spotify/">WPR Music to Spotify</a></li><li><a href="' + up + 'shows/">WPR Music shows</a></li></ul></nav><nav aria-label="Plain text"><h2>Plain text</h2><ul><li><a href="' + up + 'llms.txt">llms.txt</a></li><li><a href="' + up + 'llms-full.txt">llms-full.txt</a></li><li><a href="' + up + 'wisc-on.json">wisc-on.json</a></li></ul></nav></div>' +
    '<p class="legal">' + UNOFFICIAL + ' Those names belong to their owners. State outline from US Census Bureau boundary data. Type: Source Serif 4, Schibsted Grotesk and JetBrains Mono, under the SIL Open Font License. Every picture on this page was drawn for it.</p></div></footer>'
}

const view = (id, svg) => '<figure class="view" id="v-' + id + '" data-scene>' + svg + '</figure>'
function stop(i, cls, h2, answer, svg, body, deep = '') {
  const s = art.STOPS[i]
  return '<section class="stop s-' + cls + '" id="' + s.id + '" data-stop="' + s.name + '"><div class="shead ' + (cls === 'northwoods' ? 'deep' : '') + '"><div class="wrap"><p class="placename">' + s.name + '</p><h2>' + h2 + '</h2><p class="answer">' + answer + '</p></div></div>' + view(cls, svg) + '<div class="ground ' + deep + '" ' + (deep ? 'style="color:var(--ink);background:var(--floor)"' : '') + '><div class="wrap">' + body + '</div></div></section>'
}
const tutorial = (s, h3, text, more = '') => '<div class="tut"><figure class="pic" id="' + s.id + '" data-scene data-dur="' + s.dur + '">' + s.svg + '</figure><div><h3>' + h3 + '</h3>' + (text ? '<p>' + text + '</p>' : '') + more + '<ol class="tsteps" data-for="' + s.id + '">' + s.steps.map(([t, line]) => '<li><button type="button" data-t="' + t + '"><span>' + esc(line) + '</span></button></li>').join('') + '</ol><button class="replay" type="button" data-play="' + s.id + '">Play all the steps</button></div></div>'

async function matcher() {
  const panels = await Promise.all(PIECES.map(async (p, i) => {
    const m = await match(p, p.albums.map((a) => a.id)), got = new Set(m.ok ? m.tracks.map((t) => t.id) : [])
    const line = (k, v) => v ? '<p><b>' + k + ':</b> ' + esc(v) + '</p>' : ''
    return '<div data-piece="' + p.id + '"' + '><div class="bench"><div><p class="lbl">What WPR lists</p><div class="airrow"><p class="when">' + p.aired + '</p><h4>' + esc(p.row.title) + '</h4>' + line('COMPOSER', p.row.composer) + line('ENSEMBLES', p.row.ensembles) + line('CONDUCTOR', p.row.conductor) + line('SOLOISTS', p.row.soloists) + line('ALBUM', p.row.album) + '</div></div>' +
      '<div><p class="lbl">What TIDAL has. Untick one to take it away.</p>' + p.albums.map((a) => '<div class="album"><label><input type="checkbox" value="' + a.id + '" checked><span><strong>' + esc(a.title) + '</strong>' + esc(a.artists.join(', ')) + '</span></label><ol>' + a.tracks.map((t) => '<li data-track="' + t.id + '"' + (got.has(t.id) ? ' class="got"' : '') + '>' + esc(t.title) + '</li>').join('') + '</ol></div>').join('') + '</div></div>' +
      '<p class="verdict' + (m.ok ? '' : ' no') + '" aria-live="polite">' + esc(verdict(m)) + '</p><p class="small">' + esc(p.try) + '</p></div>'
  }))
  return '<div class="matcher"><fieldset class="picks"><legend>Pick a piece from December 29, 2026</legend>' + PIECES.map((p, i) => '<label><input type="radio" name="piece" value="' + p.id + '"' + (i ? '' : ' checked') + '><span>' + esc(p.label) + '</span></label>').join('') + '</fieldset>' + panels.join('') + '</div>'
}
const table = (cap, heads, rows) => '<table><caption>' + cap + '</caption><thead><tr>' + heads.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(([a, b]) => '<tr><th scope="row">' + a + '</th><td>' + b + '</td></tr>').join('') + '</tbody></table>'
const TRIED = WPR.works.filter((s) => s.tried)
const LIST = new Intl.ListFormat('en-US')
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][TRIED.length] ?? TRIED.length
const showLink = (s) => '<a href="' + esc(s.url) + '">' + esc(s.name) + '</a>'
function shows() {
  return '<div class="gap" id="shows"><h3>Which shows can I use it on?</h3><p class="showlede">WPR Music keeps one playlist page for all its shows, and that’s the page Play On, Wisconsin works on. Use the Program and date boxes at the top to find a show.</p><div class="cta"><a class="btn on" href="' + WPR.playlist + '">Open the WPR Music playlist</a></div><div class="two showlists">' +
    table('Shows that list their recordings', ['Show', 'When it airs'], WPR.works.map((s) => [showLink(s), esc(s.when) + (s.listed ? (s.when.endsWith('.') ? '' : '.') + ' Look for “' + esc(s.listed) + '” on the playlist.' : '')])) +
    '<div>' + table('Shows it can’t do much with', ['Show', 'Why'], WPR.rarely.map((s) => [showLink(s), esc(s.why)])) +
    '<p class="small" style="margin-top:24px">I checked what each show lists, and its times, on December 30, 2026. So far I’ve run ' + COUNT + ' whole shows through TIDAL: ' + LIST.format(TRIED.map((s) => s.name.replace(/ with .*/, '') + ' (' + s.tried.found + ' of ' + s.tried.pieces + ' pieces)')) + '.' + ' If another one trips it up, <a href="' + REPO + '/issues">tell me</a>.</p></div></div></div>'
}
const ADD_IT = '<a class="btn on" href="' + STORE + '">Add to Chrome</a>'
const RENAMED = behind('The Chrome Web Store calls it Wisc On until version ' + COMING?.[1] + ' is out.')
const NEXT = COMING ? '<div class="next"><h3>Coming in ' + COMING[1] + '</h3><p>The store has version ' + VERSION + '. These changes reach it with version ' + COMING[1] + ':</p><ul>' + COMING[2].trim().split('\n').map((l) => '<li>' + inline(l.slice(2)) + '</li>').join('') + '</ul></div>' : ''
const cap1 = (s) => s[0].toUpperCase() + s.slice(1)

// ── The landing page ────────────────────────────────────────────────────────

const GET = art.store(), INSTALL = art.install(), TIDAL = art.tidal(), SPOTIFY = art.spotify(), ADD = art.addPiece(), ROW = art.rowParts(), SIGNAL = art.signal()
const SHOW = art.addShow({ rows: DRIVE.map((p) => ({ time: clock(p.at), title: p.title, n: LEFT_OUT.includes(p.title) ? 0 : 1 })), found: EVENING.found, tracks: EVENING.tracks })
/** The stars that would sit behind the headline, marked so site.css can hide them. */
const HERO_ART = art.madison().replace(/<g class="stars">.*?<\/g>/g, (g) => g.replace(/<circle (?=cx="([\d.]+)")/g, (c, x) => (x < 880 ? c + 'class="behind" ' : c)))
const HERO = [['Concert Overture', 'Luigi Cherubini'], ['Così fan tutte: Overture', 'Wolfgang Amadeus Mozart'], ['Kaiser-Walzer, Op. 437', 'Johann Strauss II'], ['Mallorca, Op. 202', 'Isaac Albéniz'], ['Symphony No. 4: I', 'Gustav Mahler']]

/** Named so search engines know which WPR this is. Not a claim of any tie. */
const MENTIONS = [{ '@type': 'Organization', name: 'Wisconsin Public Radio', alternateName: 'WPR', url: 'https://www.wpr.org/', sameAs: 'https://en.wikipedia.org/wiki/Wisconsin_Public_Radio' }, { '@type': 'Organization', name: 'TIDAL', url: 'https://tidal.com/' }, { '@type': 'Organization', name: 'Spotify', url: 'https://www.spotify.com/' }]
const ORG = { '@type': 'Organization', '@id': SITE + '#ry-ops', name: 'ry-ops', url: HOME, logo: SITE + 'ry-ops.png', sameAs: ['https://github.com/ry-ops'] }

async function landing() {
  const howto = (id, name, s) => ({ '@type': 'HowTo', '@id': SITE + '#' + id, name, step: s.steps.map(([, text], i) => ({ '@type': 'HowToStep', position: i + 1, text, url: SITE + '#' + s.id })) })
  const org = ORG
  const graph = [org,
    { '@type': 'WebSite', '@id': SITE + '#site', url: SITE, name: 'Play On, Wisconsin', alternateName: 'Wisc On', publisher: { '@id': org['@id'] } },
    { '@type': 'WebPage', '@id': SITE + '#page', url: SITE, name: TITLE, description: DESC, isPartOf: { '@id': SITE + '#site' }, about: { '@id': SITE + '#app' }, mentions: MENTIONS, dateModified: UPDATED, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.answer'] } },
    { '@type': 'SoftwareApplication', '@id': SITE + '#app', name: 'Play On, Wisconsin', alternateName: 'Wisc On', softwareVersion: VERSION, applicationCategory: 'BrowserApplication', operatingSystem: 'Chrome', url: SITE, installUrl: STORE, description: DESC, isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, sameAs: [STORE, REPO], featureList: ['Add one piece, with every movement of a symphony', 'Add what a show played in an hour', 'Add a whole show', 'Leaves a piece out, and says why, when the performers don’t match'], author: { '@id': org['@id'] }, publisher: { '@id': org['@id'] }, image: SITE + 'og.png' },
    { '@type': 'SoftwareSourceCode', '@id': SITE + '#code', name: 'wisc-on', codeRepository: REPO, programmingLanguage: 'TypeScript', author: { '@id': org['@id'] } },
    { '@type': 'FAQPage', '@id': SITE + '#faq', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
    howto('howto-add', 'Add one piece from WPR Music to a playlist', ADD), howto('howto-show', 'Add a whole WPR Music show to a playlist', SHOW), howto('howto-install', 'Add Play On, Wisconsin to Chrome from the Chrome Web Store', GET), howto('howto-tidal', 'Connect Play On, Wisconsin to TIDAL', TIDAL), howto('howto-spotify', 'Connect Play On, Wisconsin to Spotify', SPOTIFY)]

  const hero = '<section class="hero s-madison" id="top" data-stop="Madison"><div class="wrap"><h1>What WPR Music plays, in your playlist</h1><p class="lede">Play On, Wisconsin is a free Chrome extension. Point at a piece on the WPR Music playlist page, click Add, and the recording that aired goes into your TIDAL or Spotify playlist.' + RENAMED + '</p><div class="cta">' + ADD_IT + '<a class="btn" href="#buttons">See how it works</a></div></div>' + view('madison', HERO_ART) + '</section>'
  const about = '<section class="ground" id="what"><div class="wrap about"><div><h2>What is Play On, Wisconsin?</h2><p class="answer">It’s a free Chrome extension for people who listen to WPR Music, Wisconsin Public Radio’s music network. It puts buttons on the station’s playlist page, and one click saves what aired to your own TIDAL or Spotify account. Each show gets its own playlist for the day it aired, and nothing is added twice. <a href="shows/">See which shows it works with</a>.</p><ul class="tally"><li><b>' + EVENING.pieces + '</b><span>pieces aired</span></li><li><b>' + EVENING.found + '</b><span>found on TIDAL</span></li><li><b>' + EVENING.tracks + '</b><span>tracks added</span></li></ul><p class="small">That was Drivetime Classics with Jason Heilman on December 29, 2026, added with one click. Two pieces weren’t on TIDAL, and one aired as excerpts without saying which.</p></div><figure class="pic" id="s-hero" data-scene>' + art.heroCard(HERO) + '</figure></div></section>'

  const buttons = stop(1, 'door', 'How do I add what I just heard?', 'Open the <a href="' + WPR.playlist + '">WPR Music playlist</a> and point at a piece. Three buttons appear: Add for that piece, Add hour for what the show played that hour, and Add show for the whole broadcast.', art.door(),
    tutorial(ADD, 'Add one piece', 'If it’s a symphony, you get every movement. Click a step to see that moment.') + tutorial(SHOW, 'Add a whole show', 'This is the real list from that December evening. Green means found, outlined means left out. The extension’s own words at the end: “' + esc(SUMMARY) + '”') + shows())
  const matching = stop(2, 'milwaukee', 'How does it find the right recording?', 'It checks who is playing. There are hundreds of recordings of Beethoven’s Fifth, and Play On, Wisconsin adds one only when the performers or the album match what WPR lists.', art.milwaukee(),
    tutorial(SIGNAL, 'From the page to your playlist', '') + '<div class="gap"><h3>Try the matcher</h3><p style="max-width:40em;margin-top:12px">This is the extension’s own matching code, running in your browser. The rows are from WPR’s page and the albums are listed the way TIDAL lists them. Nothing is sent anywhere.</p>' + await matcher() + '</div>' +
    '<div class="gap">' + table('What does it say when it leaves a piece out?', ['It says', 'What that means'], [
      [cap1(reasonText('not-found', 'TIDAL')), 'The search turned up nothing that fits the row.'],
      [cap1(reasonText('other-recording', 'TIDAL')), 'The work is there, played by someone WPR didn’t name.'],
      [cap1(reasonText('incomplete', 'TIDAL')), 'Some movements are missing, on an album WPR didn’t name.'],
      [cap1(reasonText('too-long', 'TIDAL')), 'A suite aired, and the match is the whole opera.'],
      [cap1(reasonText('excerpts', 'TIDAL')), 'It would have to guess, so it doesn’t.'],
      [cap1(reasonText('live', 'TIDAL')), 'A studio version would be a different performance.'],
    ].map(([a, b]) => [esc(a), b])) + '</div>', 'deep')
  const titles = stop(3, 'driftless', 'How does it read a classical title?', 'It takes the title apart. WPR and TIDAL write the same piece differently, but the number, the key and the catalogue number agree, so those are what it compares.', art.driftless(),
    tutorial(ROW, 'What it reads in one row', '') + '<div class="gap"><h3>Take a title apart</h3><div class="reader" style="margin-top:24px"><div><label for="title-in">Type a title the way WPR writes it</label><input id="title-in" type="text" autocomplete="off" spellcheck="false" value="' + esc(TITLES[0]) + '"><div class="ex">' + TITLES.slice(1).map((t) => '<button type="button" data-title="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div><dl class="parts" id="title-out" aria-live="polite">' + readTitle(TITLES[0]).map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl></div></div>')
  const start = DRIVE.find((p) => p.title.startsWith('Emperor')).at + 1
  const day = stop(4, 'northwoods', 'What does a day on WPR Music look like?', DAY.length + ' pieces, from ' + clock(DAY[0].at) + ' to ' + clock(DAY.at(-1).at) + '. This is what the playlist page listed for December 29, 2026, up to when I copied it that evening, pressed onto one record.', art.northwoods(),
    '<div class="day"><figure class="pic" id="s-day" data-scene>' + art.record(DAY, SHOWS) + '</figure><div><div class="now-card" aria-live="polite"><p class="d-time"></p><p class="d-title"></p><p class="d-by"></p><p class="d-perf"></p><p class="d-show"></p></div><div class="scrub"><label for="needle">Move the needle through the day</label><input id="needle" type="range" min="0" max="1439" value="' + start + '"><div class="keys"><button type="button" data-go="-1">Previous piece</button><button type="button" data-go="1">Next piece</button></div></div>' +
    '<ul class="legend">' + SHOWS.map((s, i) => '<li class="s' + i + '"><i></i>' + esc(s) + '<b>' + DAY.filter((p) => p.show === s).length + '</b></li>').join('') + '</ul></div></div><details class="gap"><summary>Read the whole day as a list</summary><table><caption class="sr">Every piece listed for December 29, 2026</caption><thead><tr><th scope="col">Time</th><th scope="col">Piece</th></tr></thead><tbody>' + DAY.map((p) => '<tr><th scope="row" style="width:7em">' + clock(p.at) + '</th><td>' + esc(p.title) + (p.composer || p.artist ? ', ' + esc(p.composer || p.artist) : '') + '</td></tr>').join('') + '</tbody></table></details><script type="application/json" id="day-data">' + JSON.stringify(DAY.map((p) => ({ at: p.at, title: p.title, composer: p.composer, perf: perf(p), show: p.show }))).replace(/</g, '\\u003c') + '</script>', 'deep')
  const setup = stop(5, 'apostles', 'How do I set it up?', 'Add it from the Chrome Web Store, in Chrome on a computer. Then connect TIDAL or Spotify. TIDAL needs only a login. Spotify needs a free developer app of your own, which takes a few more steps.', art.apostles(),
    tutorial(GET, 'Add it to Chrome', 'Chrome warns that the extension can “read your browsing history”. That’s how Chrome describes the permission it uses to notice when your TIDAL login is done. It keeps no history and sends none anywhere. <a href="#privacy-short">See every permission</a>.', '<div class="cta">' + ADD_IT + '</div>') + NEXT +
    '<div class="gap"></div>' + tutorial(TIDAL, 'Connect TIDAL', 'You need a TIDAL subscription. The Client ID is already filled in. <a href="tidal/">Read the TIDAL guide</a>.') + tutorial(SPOTIFY, 'Connect Spotify', 'The account that owns the developer app needs Premium. I’ve only tested this path with a stand-in for Spotify so far, so <a href="' + REPO + '/issues">tell me</a> if a step goes wrong. <a href="spotify/">Read the Spotify guide</a>.') +
    '<details class="gap code" id="from-code"><summary>Install it from the code instead</summary>' + tutorial(INSTALL, 'Build it yourself', 'For developers, or to try the newest changes early. You need Node 20 or later. If you have the store copy, turn it off first, or you’ll see two sets of buttons.') + '<div style="max-width:560px"><pre><code>git clone ' + REPO + '\ncd wisc-on\nnpm install\nnpm run build</code></pre><button class="copy" type="button" hidden data-copy="git clone ' + REPO + ' &amp;&amp; cd wisc-on &amp;&amp; npm install &amp;&amp; npm run build">Copy the commands</button></div></details>')
  const rest = '<section class="ground" id="privacy-short" style="background:var(--floor)"><div class="wrap"><div class="two"><div><h2>What does it do with my data?</h2><p class="answer" style="margin-top:22px">It keeps it on your computer. There is no server, no analytics and no ads, and I receive nothing from it. It talks to the music service you chose and to nobody else.</p><p><a href="privacy/">Read the whole privacy policy</a></p></div><div>' + table('What it asks Chrome for', ['Permission', 'Why'], PERMS.map(([a, b]) => [a, esc(b)])) + '</div></div>' +
    '<div class="gap" id="faq"><h2>Questions people ask</h2><div style="margin-top:28px">' + FAQ.map(([q, a]) => '<details><summary>' + q + '</summary><p>' + inline(a) + '</p></details>').join('') + '</div></div></div></section>'

  return head({ title: TITLE, desc: DESC, graph, extra: art.sceneCss() }) + '<body>' + header() + '<main id="main">' + hero + about + buttons + matching + titles + day + setup + rest + '</main>' + footer() + '<div class="mm mm-big" aria-hidden="true">' + art.minimap() + '<span class="mm-name">Madison</span></div></body></html>'
}

// ── The other files ─────────────────────────────────────────────────────────

/** One guide: a page that answers one question people search for. */
function guide(g) {
  const url = SITE + g.path
  const graph = [ORG,
    { '@type': 'WebPage', '@id': url + '#page', url, name: g.h1, description: g.desc, isPartOf: { '@type': 'WebSite', '@id': SITE + '#site', url: SITE, name: 'Play On, Wisconsin' }, about: { '@id': SITE + '#app' }, mentions: MENTIONS, dateModified: UPDATED, publisher: { '@id': ORG['@id'] }, breadcrumb: { '@id': url + '#crumbs' }, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.answer'] } },
    { '@type': 'BreadcrumbList', '@id': url + '#crumbs', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Play On, Wisconsin', item: SITE }, { '@type': 'ListItem', position: 2, name: g.crumb, item: url }] },
    ...g.graph.map((n) => ({ ...n, '@id': url + n['@id'] }))]
  return head({ title: g.title, desc: g.desc, path: g.path, graph, extra: art.sceneCss() }) + '<body>' + header('../') + '<main id="main" class="doc guide"><div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="../">Play On, Wisconsin</a> / <span aria-current="page">' + g.crumb + '</span></nav><h1>' + g.h1 + '</h1><p class="answer">' + g.answer + '</p><div class="cta">' + ADD_IT + '</div>' + g.body + '<h2>Read next</h2><ul>' + GUIDES().filter((o) => o.path !== g.path).map((o) => '<li><a href="../' + o.path + '">' + o.h1 + '</a></li>').join('') + '<li><a href="../#matching">How it finds the right recording</a></li><li><a href="../privacy/">What it does with your data</a></li></ul><p class="small">' + UNOFFICIAL + '</p></div></main>' + footer('../') + '</body></html>'
}
const steps = (id, name, list) => ({ '@type': 'HowTo', '@id': '#' + id, name, step: list.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })) })
/** The table under "If it doesn't work" in a setup doc. */
const fixes = (path) => table('What if it doesn’t work?', ['What you see', 'What to do'], read(path).split("## If it doesn't work")[1].trim().split('\n').slice(2).map((l) => l.split('|').slice(1, 3).map((c) => inline(c.trim()))))
const RESULTS = LIST.format(TRIED.map((s) => s.tried.found + ' of ' + s.tried.pieces + ' pieces from ' + s.name.replace(/ with .*/, '')))
const FREE = 'Play On, Wisconsin, free from the <a href="' + STORE + '">Chrome Web Store</a>.' + RENAMED

export const GUIDES = () => [
  { path: 'tidal/', crumb: 'TIDAL', title: 'How to save WPR Music to TIDAL | Play On, Wisconsin', h1: 'How to save WPR Music to a TIDAL playlist',
    desc: 'Save what Wisconsin Public Radio’s music network plays to a TIDAL playlist: what you need, how to connect, and what to do if it doesn’t work.',
    answer: 'Add Play On, Wisconsin to Chrome and log in to TIDAL once. Then click Add next to any piece on the <a href="' + WPR.playlist + '">WPR Music playlist</a>, and the recording that aired goes into a playlist on your TIDAL account.',
    graph: [steps('connect', 'Connect Play On, Wisconsin to TIDAL', TIDAL.steps.map(([, t]) => t)), steps('add', 'Add a piece from WPR Music to TIDAL', ADD.steps.map(([, t]) => t))],
    body: '<h2>What do I need?</h2><ul><li>Chrome on a computer.</li><li>A TIDAL subscription. There’s no developer app to set up.</li><li>' + FREE + '</li></ul><h2>How do I connect TIDAL?</h2>' + tutorial(TIDAL, 'Log in once', '') + '<h2>How do I add what I heard?</h2>' + tutorial(ADD, 'Point, then click Add', 'Add hour and Add show do the same for more of the broadcast.') +
      '<h2>What ends up in my account?</h2><p>One playlist for each show and day, with a name like <code>WPR Simply Folk with Sile Shigley - 2026-12-27</code>. TIDAL calls these playlists unlisted: anyone who has the link can open one. Nothing is added twice.</p><h2>How much does it find on TIDAL?</h2><p>I’ve run ' + COUNT + ' whole shows: it found ' + RESULTS + '.' + ' For each piece it leaves out, it says why.</p><div class="gap">' + fixes(TD) + '</div>' },
  { path: 'spotify/', crumb: 'Spotify', title: 'How to save WPR Music to Spotify | Play On, Wisconsin', h1: 'How to save WPR Music to a Spotify playlist',
    desc: 'Save what Wisconsin Public Radio’s music network plays to a Spotify playlist: the free developer app you need, how to connect it, and common errors.',
    answer: 'Add Play On, Wisconsin to Chrome, make a free Spotify developer app, and paste its Client ID into the extension’s settings. Then click Add next to a piece on the <a href="' + WPR.playlist + '">WPR Music playlist</a>, and it goes into a playlist on your Spotify account.',
    graph: [steps('connect', 'Connect Play On, Wisconsin to Spotify', SPOTIFY.steps.map(([, t]) => t)), steps('add', 'Add a piece from WPR Music to Spotify', ADD.steps.map(([, t]) => t))],
    body: '<p><b>I haven’t tried this on the real Spotify yet.</b> I’ve only tested it with a stand-in, so <a href="' + REPO + '/issues">tell me</a> if a step goes wrong.</p><h2>What do I need?</h2><ul><li>Chrome on a computer.</li><li>A Spotify developer app of your own. The account that owns it needs Premium.</li><li>' + FREE + '</li></ul><h2>How do I connect Spotify?</h2>' + tutorial(SPOTIFY, 'Make the app, then log in', '') + '<h2>How do I add what I heard?</h2>' + tutorial(ADD, 'Point, then click Add', 'Add hour and Add show do the same for more of the broadcast.') +
      '<h2>What ends up in my account?</h2><p>One private playlist for each show and day it aired. Nothing is added twice.</p><div class="gap">' + fixes(SP) + '</div>' },
  { path: 'shows/', crumb: 'Shows', title: 'WPR Music shows and when they air | Play On, Wisconsin', h1: 'WPR Music shows, and how to look up what they played',
    desc: 'When each WPR Music show airs, how to look up what it played, and which shows Play On, Wisconsin can save to a TIDAL or Spotify playlist.',
    answer: 'WPR keeps one <a href="' + WPR.playlist + '">playlist page</a> for all its music shows. ' + WPR.works.length + ' of them list their recordings there, and those are the ones Play On, Wisconsin can save to TIDAL or Spotify.',
    graph: [steps('lookup', 'Look up what a WPR Music show played', LOOKUP), { '@type': 'ItemList', '@id': '#list', name: 'WPR Music shows that list their recordings', numberOfItems: WPR.works.length, itemListElement: WPR.works.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: s.url })) }],
    body: '<h2>How do I look up what a show played?</h2><ol>' + LOOKUP.map((t) => '<li>' + t + '</li>').join('') + '</ol><p>With Play On, Wisconsin installed, you can then point at any piece and click Add show to save the whole broadcast.</p><div class="gap">' + table('When does each show air?', ['Show', 'Times'], WPR.works.map((s) => [showLink(s), esc(s.when) + (s.listed ? (s.when.endsWith('.') ? '' : '.') + ' Look for “' + esc(s.listed) + '” on the playlist.' : '') + (s.tried ? (s.when.endsWith('.') ? '' : '.') + ' It found ' + s.tried.found + ' of ' + s.tried.pieces + ' pieces on TIDAL.' : '')])) + '</div><div class="gap">' + table('Which shows can’t it do much with?', ['Show', 'Why'], WPR.rarely.map((s) => [showLink(s), esc(s.why)])) + '</div><p class="small" style="margin-top:24px">I checked the listings and times on December 30, 2026. WPR can change them, so its own show pages have the last word.' + '</p>' },
]
const LOOKUP = ['Open the WPR Music playlist page.', 'Choose the show in the Program box.', 'Choose the day in the date box.', 'Scroll the list. Each piece shows its time, title and, usually, who is playing.']

/** PRIVACY.md is the policy, so the page is that file and nothing else. */
function privacy() {
  const html = read(P).trim().split(/\n\n+/).map((b) => b.startsWith('# ') ? '<h1>' + inline(b.slice(2)) + '</h1>' : b.startsWith('## ') ? '<h2>' + inline(b.slice(3)) + '</h2>' : b.startsWith('- ') ? '<ul>' + b.split(/\n(?=- )/).map((l) => '<li>' + inline(l.slice(2)) + '</li>').join('') + '</ul>' : '<p>' + inline(b) + '</p>').join('')
  return head({ title: 'Privacy policy | Play On, Wisconsin', desc: 'What Play On, Wisconsin reads, what it keeps in your browser, and what it sends to TIDAL or Spotify when you click Add.', path: 'privacy/', graph: [{ '@type': 'WebPage', '@id': SITE + 'privacy/#page', url: SITE + 'privacy/', name: 'Play On, Wisconsin privacy policy', dateModified: UPDATED }] }) + '<body>' + header('../') + '<main id="main" class="doc"><div class="wrap">' + html + '</div></main>' + footer('../') + '</body></html>'
}
const lost = () => head({ title: 'Page not found | Play On, Wisconsin', desc: 'That page isn’t here.', index: false, scripts: false }).replace(/(href|url)(="|\()(fonts|icon|site\.web|llms)/g, '$1$2/wisc-on/$3') + '<body><main id="main" class="doc s-northwoods deep" style="background:var(--sky1);color:var(--ink);min-height:100svh"><div class="wrap"><h1>You’ve driven off the map</h1><p class="answer">There’s no page here. <a href="/wisc-on/">Go back to Madison</a>.</p></div>' + art.northwoods() + '</main></body></html>'

const llms = () => '# Play On, Wisconsin\n\n> ' + DESC + '\n\nVersion ' + VERSION + ', free in the Chrome Web Store. Made by ry-ops (' + HOME + '). ' + UNOFFICIAL + '\n\n## Links\n\n- [Add to Chrome, from the Chrome Web Store](' + STORE + ')\n- [Site](' + SITE + ')\n' + GUIDES().map((g) => '- [' + g.h1 + '](' + SITE + g.path + '): ' + g.desc + '\n').join('') + '- [Code](' + REPO + ')\n- [Privacy policy](' + SITE + 'privacy/)\n- [Everything in one file](' + SITE + 'llms-full.txt)\n- [One broadcast day and the reasons, as JSON](' + SITE + 'wisc-on.json)\n\n## Shows\n\nIt works on one page, the [WPR Music playlist](' + WPR.playlist + ').\n\nShows that list their recordings:\n\n' + WPR.works.map((s) => '- ' + s.name + ': ' + s.when + (s.listed ? ' Listed as ' + s.listed + '.' : '')).join('\n') + '\n\nShows it can’t do much with:\n\n' + WPR.rarely.map((s) => '- ' + s.name + ': ' + s.why).join('\n') + '\n\n## Questions\n\n' + FAQ.map(([q, a]) => '### ' + q + '\n\n' + plain(a) + '\n').join('\n')
const full = () => llms() + '\n' + [R, TD, SP, A, P].map((p) => '\n---\n\nFrom ' + p + '\n\n' + read(p).replace(/<picture>.*?alt="([^"]*)".*?<\/picture>/g, '[Picture: $1]').trim() + '\n').join('')

/** The social card. Draw it again when the hero changes:
 *  node site/build.mjs --og /tmp/og.html, then open that in Chrome at
 *  1200x630 and save the screenshot as site/og.png. */
const card = () => '<!doctype html><meta charset="utf-8"><style>' + css.replace(/url\(fonts/g, 'url(file://' + join(HERE, 'fonts')) + 'body{width:1200px;height:630px;overflow:hidden;position:relative;color-scheme:light}.landart{position:absolute;inset:0;width:1200px;height:630px}.t{position:absolute;left:64px;top:62px}.t b{display:block;font:680 96px/.98 var(--serif);letter-spacing:-.04em}.t p{font:500 36px/1.25 var(--serif);max-width:13em;margin:22px 0 0}.t .by{margin-top:26px;font-size:25px}.t .by svg{width:26px;height:29px}</style><body class="s-madison">' + art.madison() + '<div class="t"><b>Play On,<br>Wisconsin</b><p>What WPR Music plays, in your playlist</p><span class="by">' + MARK + 'ry-ops.dev</span></div>'

export async function build(out) {
  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'privacy'), { recursive: true })
  const put = (p, s) => writeFileSync(join(out, p), s)
  put('index.html', await landing())
  put('privacy/index.html', privacy())
  for (const g of GUIDES()) { mkdirSync(join(out, g.path)); put(g.path + 'index.html', guide(g)) }
  put('404.html', lost())
  put('llms.txt', llms())
  put('llms-full.txt', full())
  put('wisc-on.json', JSON.stringify({ name: 'Play On, Wisconsin', version: VERSION, site: SITE, store: STORE, repository: REPO, publisher: 'ry-ops', note: UNOFFICIAL, evening: { show: DRIVE[0].show, date: '2026-12-29', ...EVENING }, reasons: Object.fromEntries(['not-found', 'other-recording', 'incomplete', 'too-long', 'excerpts', 'live', 'unnamed', 'failed'].map((r) => [r, reasonText(r, 'TIDAL')])), shows: WPR, day: DAY }, null, 1) + '\n')
  put('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + 'sitemap.xml\n')
  put('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ['', ...GUIDES().map((g) => g.path), 'privacy/'].map((p) => '<url><loc>' + SITE + p + '</loc><lastmod>' + UPDATED + '</lastmod></url>').join('') + '</urlset>\n')
  put('site.webmanifest', JSON.stringify({ name: 'Play On, Wisconsin', short_name: 'Play On', start_url: './', display: 'browser', background_color: '#f7f3e8', theme_color: '#17463c', icons: [{ src: 'icon-128.png', sizes: '128x128', type: 'image/png' }, { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] }) + '\n')
  put('.nojekyll', '')
  await bundle({ entryPoints: [join(HERE, 'demo.ts')], outfile: join(out, 'demo.js'), bundle: true, minify: true, format: 'iife', target: 'es2022', logLevel: 'error' })
  cpSync(join(HERE, 'site.js'), join(out, 'site.js'))
  cpSync(join(HERE, 'fonts'), join(out, 'fonts'), { recursive: true })
  cpSync(join(ROOT, 'scripts/icon.svg'), join(out, 'icon.svg'))
  cpSync(join(ROOT, 'public/icons/icon-128.png'), join(out, 'icon-128.png'))
  for (const f of ['og.png', 'ry-ops.png']) cpSync(join(HERE, f), join(out, f))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const og = process.argv[2] === '--og', out = resolve(process.argv[og ? 3 : 2] ?? '_site')
  if (og) writeFileSync(out, card())
  else await build(out)
  console.log('Built ' + out)
}
