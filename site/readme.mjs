// Draws the README's animated pictures: node site/readme.mjs
//
// GitHub shows an SVG file as an image: no scripts, no outside fonts, and no
// way to press play. So each picture carries its own styles and repeats, one
// clock per picture. Everything's plain style is how it looks at the end,
// which is what people who ask their computer for less motion get.
// Each picture is written twice, for GitHub's light and dark themes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { esc, madison, outline } from './art.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const OUT = join(HERE, '../docs/readme')
const DAY = JSON.parse(readFileSync(join(HERE, 'data/day.json'), 'utf8'))
const f = (n) => String(Math.round(n * 100) / 100)
const clock = (m) => ((Math.floor(m / 60) % 12) || 12) + ':' + String(m % 60).padStart(2, '0') + (m < 720 ? ' AM' : ' PM')
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

const PALETTE = {
  light: { ground: '#eef0e2', card: '#fffdf6', card2: '#f1eddd', line: '#cfd0bd', ink: '#14241f', dim: '#4c5d55', pine: '#17463c', gold: '#e0a526', glow: '#f8e3ad', red: '#8a3b12', ok: '#24622a', ghost: '#d6d8c5', s0: '#7ea6cf', s1: '#d2961a', s2: '#8a72c0' },
  dark: { ground: '#101f22', card: '#16292a', card2: '#1f3536', line: '#35504e', ink: '#f3efe2', dim: '#a9b6ab', pine: '#8fd0b8', gold: '#e0a526', glow: '#4b4020', red: '#f0a37a', ok: '#8fd694', ghost: '#2a4143', s0: '#7ea6cf', s1: '#e0a526', s2: '#b59be0' },
}
const SANS = '-apple-system,BlinkMacSystemFont,Segoe UI,Noto Sans,Helvetica,Arial,sans-serif'
const base = (p) => 'text{font-family:' + SANS + ';fill:' + p.ink + '}.b{font-weight:650}.dim{fill:' + p.dim + '}.red{fill:' + p.red + '}.ok{fill:' + p.ok + '}.mid{text-anchor:middle}.end{text-anchor:end}.white{fill:#fff}.dark{fill:#14241f}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}' +
  '.ground{fill:' + p.ground + '}.card{fill:' + p.card + ';stroke:' + p.line + '}.card2{fill:' + p.card2 + '}.lit{fill:' + p.glow + ';stroke:' + p.gold + ';stroke-width:2}.btn{fill:#17463c}.done{fill:#2b6e2f}.hair{stroke:' + p.line + ';fill:none}.wire{stroke:' + p.line + ';stroke-width:3;fill:none;stroke-linecap:round}.gold{fill:' + p.gold + '}.ghost{fill:' + p.ghost + '}.s0{fill:' + p.s0 + '}.s1{fill:' + p.s1 + '}.s2{fill:' + p.s2 + '}.yes{stroke:' + p.ok + '}.no{stroke:' + p.red + '}.mark{fill:none;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.frame{fill:' + p.gold + ';fill-opacity:.16;stroke:' + p.gold + ';stroke-width:3}.disc{fill:#17463c;stroke:#5f9c89}.hole{fill:#fffdf6}.cur{fill:#14241f;stroke:#fff;stroke-width:2;stroke-linejoin:round}'
const STILL = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

/** One picture, D seconds long, with the keyframes its parts ask for. */
function reel(D) {
  let n = 0, css = ''
  const pc = (t) => f((Math.min(Math.max(t, 0), D) / D) * 100) + '%'
  const add = (frames, rest = '', ease = 'ease-in-out') => {
    const id = 'k' + ++n
    css += '@keyframes ' + id + '{' + frames.map(([t, s]) => pc(t) + '{' + s + '}').join('') + '}.' + id + '{' + rest + 'animation:' + id + ' ' + D + 's ' + ease + ' infinite}'
    return 'class="' + id + '"'
  }
  return {
    D, css: () => css, add,
    /** Arrives at t and stays until the picture starts over. */
    on: (t, y = 0) => add([[0, 'opacity:0;transform:translateY(' + y + 'px)'], [t, 'opacity:0;transform:translateY(' + y + 'px)'], [t + 0.45, 'opacity:1;transform:none'], [D - 0.5, 'opacity:1;transform:none'], [D, 'opacity:0;transform:none']]),
    /** Here only from t to end. */
    during: (t, end) => add([...(t > 0 ? [[0, 'opacity:0'], [t, 'opacity:0']] : []), [t + 0.25, 'opacity:1'], [end - 0.25, 'opacity:1'], [end, 'opacity:0'], ...(end < D ? [[D, 'opacity:0']] : [])], 'opacity:0;'),
    /** Travels from one point to another between t and end. */
    fly: (t, end, [x0, y0], [x1, y1]) => add([[0, 'opacity:0;transform:translate(' + x0 + 'px,' + y0 + 'px)'], [t, 'opacity:0;transform:translate(' + x0 + 'px,' + y0 + 'px)'], [t + 0.12, 'opacity:1'], [end - 0.12, 'opacity:1'], [end, 'opacity:0;transform:translate(' + x1 + 'px,' + y1 + 'px)'], [D, 'opacity:0;transform:translate(' + x1 + 'px,' + y1 + 'px)']], 'opacity:0;'),
  }
}
const T = (x, y, s, cls = '', size = 17) => '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + size + '" class="' + cls + '">' + esc(s) + '</text>'
const box = (x, y, w, h, cls = 'card', r = 10) => '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="' + r + '" class="' + cls + '"/>'
const G = (attr, s) => '<g ' + attr + '>' + s + '</g>'
const yes = (x, y) => '<path class="mark yes" d="M' + (x - 8) + ' ' + y + 'l6 7l11 -14"/>'
const no = (x, y) => '<path class="mark no" d="M' + (x - 7) + ' ' + (y - 7) + 'l14 14m0 -14l-14 14"/>'
const button = (x, y, w, s, cls = 'btn') => box(x, y, w, 30, cls, 7) + T(x + w / 2, y + 20.5, s, 'b mid white', 15)
const state = (x, y, size, width) => '<svg x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" viewBox="0 0 200 200"><path d="' + outline(200, 14) + '" fill="none" stroke="#f7f3e8" stroke-width="' + width + '" stroke-linejoin="round"/></svg>'
const cursor = '<path class="cur" d="M0 0L0 24L6.4 18.4L10.6 27.6L15 25.6L10.8 16.8L19 16z"/>'
/** Lines under a picture that say what is happening now. The last one is
 *  what stays when nothing moves. */
const captions = (r, y, lines) => lines.map(([t, s], i) => G(i === lines.length - 1 ? r.on(t) : r.during(t, lines[i + 1][0]), T(440, y, s, 'mid b', 18))).join('')

const picture = (h, title, r, body) => (theme) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 ' + h + '" role="img"><title>' + esc(title) + '</title><style>' + base(PALETTE[theme]) + r.css() + STILL + '</style>' + box(0, 0, 880, h, 'ground', 18) + body + '</svg>\n'

// ── The banner ──────────────────────────────────────────────────────────────

/** The site's Capitol, with its own colours settled for one theme. */
function hero(theme) {
  const css = readFileSync(join(HERE, 'site.css'), 'utf8')
  const pick = (s) => s.replace(/light-dark\((#\w+),(#\w+)\)/g, theme === 'light' ? '$1' : '$2')
  const colours = pick(css.slice(css.indexOf('.s-madison{'), css.indexOf('/* ── Scenes'))).split('\n').filter((l) => !/^(@media|html|\.s-(?!madison))/.test(l)).join('')
  const font = readFileSync(join(HERE, 'fonts/source-serif-4-latin-wght-normal.woff2')).toString('base64')
  const waves = [0, 1, 2, 3, 4].map((i) => '<circle class="wave" cx="1236" cy="300" r="6" style="animation-delay:-' + f(i * 1.8) + 's"/>').join('')
  const art = madison().replace(/^<svg[^>]*>/, '').replace(/<title.*?<\/desc>/, '').replace(/<\/svg>$/, '').replace('<g class="rings">', waves + '<g class="rings">')
  const ink = theme === 'light' ? '#14241f' : '#f3efe2'
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 130 1440 660" class="landart s-madison" role="img"><title>Play On, Wisconsin: what WPR Music plays, in your playlist</title><style>@font-face{font-family:S;font-weight:200 900;src:url(data:font/woff2;base64,' + font + ')}' + colours +
    '.landart .stars{opacity:' + (theme === 'light' ? 0 : 0.8) + '}.name,.line{font-family:S,Georgia,serif;fill:' + ink + '}.name{font-size:122px;font-weight:680;letter-spacing:-4.9px}.line{font-size:42px;font-weight:500;letter-spacing:-.5px}' +
    '.wave{fill:none;stroke:' + (theme === 'light' ? '#17463c' : '#ffd36b') + ';stroke-width:3;opacity:0;animation:wave 9s linear infinite}@keyframes wave{0%{r:6px;opacity:0}6%{opacity:.75}100%{r:720px;opacity:0}}.rings{opacity:0}' +
    '.a.move{animation:sail 60s ease-in-out infinite alternate}@keyframes sail{from{transform:translateX(-130px)}to{transform:translateX(170px)}}.glint path{stroke-dasharray:1 1;animation:glint 7s ease-in-out infinite alternate}.glint path:nth-child(3n){animation-delay:-3s}.glint path:nth-child(3n+1){animation-delay:-5s}@keyframes glint{from{stroke-dashoffset:.75}to{stroke-dashoffset:0}}.beacon{animation:beacon 1.8s ease-in-out infinite}@keyframes beacon{50%{opacity:.35}}' +
    '@media (prefers-reduced-motion:reduce){*{animation:none!important}.rings{opacity:1}}</style><defs><clipPath id="round"><rect y="130" width="1440" height="660" rx="28"/></clipPath></defs><g clip-path="url(#round)">' + art + '</g><text class="name" x="64" y="280">Play On,</text><text class="name" x="64" y="396">Wisconsin</text><text class="line" x="70" y="468">What WPR Music plays,</text><text class="line" x="70" y="520">in your playlist</text></svg>\n'
}

// ── One click, start to finish ──────────────────────────────────────────────

function journey() {
  const r = reel(15)
  const at = DAY.findIndex((p) => p.title.startsWith('Emperor Waltz'))
  const rows = DAY.slice(at + 1, at + 4)
  const by = (p) => (p.composer || p.artist || '').split('/')[0]
  const node = (i, t, end, name, line) => { const y = 62 + i * 82; return box(312, y, 236, 66) + G(r.during(t, end), box(312, y, 236, 66, 'lit')) + '<circle cx="340" cy="' + (y + 33) + '" r="15" class="gold"/>' + T(340, y + 39, i + 1, 'b mid dark', 16) + T(368, y + 29, name, 'b', 17) + T(368, y + 50, line, 'dim', 14.5) }
  const wire = (x0, x1, y) => '<path class="wire" d="M' + x0 + ' ' + y + 'H' + x1 + '"/>'
  const dot = '<circle r="8" class="gold"/>'
  return picture(476, 'One click, start to finish', r,
    T(20, 40, 'WPR’s playlist page', 'b', 18) + T(312, 40, 'Play On, Wisconsin', 'b', 18) + T(590, 40, 'TIDAL or Spotify', 'b', 18) +
    wire(270, 312, 95) + wire(548, 590, 177) + wire(548, 590, 259) + wire(548, 590, 341) + [62, 144, 226].map((y) => '<path class="wire" d="M430 ' + (y + 66) + 'v16"/>').join('') +
    box(20, 60, 250, 332) + G(r.during(1.4, 4.6), box(20, 60, 250, 90, 'lit')) + T(36, 86, '5:48 PM', 'red b', 14) + T(36, 116, 'Emperor Waltz, Op. 437', 'b', 17) + T(36, 138, 'Pretre, Vienna Philharmonic', 'dim', 14.5) +
    button(206, 66, 56, 'Add') + G(r.on(12.2), button(198, 66, 64, 'Added', 'done')) +
    rows.map((p, i) => '<path class="hair" d="M20 ' + (150 + i * 81) + 'H270"/>' + T(36, 175 + i * 81, clock(p.at), 'red b', 14) + T(36, 200 + i * 81, cut(p.title, 25), 'b', 16) + T(36, 221 + i * 81, cut(by(p), 28), 'dim', 14.5)).join('') +
    node(0, 2.4, 4.8, 'Read the row', 'title, players, album') + node(1, 4.8, 7.6, 'Search', 'by work and performer') + node(2, 7.8, 10.8, 'Check', 'same players, all of it') + node(3, 10.8, 13.4, 'Save', 'one playlist per show') +
    box(590, 144, 270, 148) + T(608, 170, 'Kaiser-Walzer, Op. 437', 'dim', 14.5) +
    G(r.on(6.4, 8), T(608, 200, 'Georges Prêtre', 'b', 16) + T(608, 219, 'Wiener Philharmoniker', 'dim', 14)) + G(r.on(6.9, 8), T(608, 253, 'Mariss Jansons', 'b', 16) + T(608, 272, 'Wiener Philharmoniker', 'dim', 14)) +
    G(r.on(8.6), yes(832, 204)) + G(r.on(9.4), no(832, 257)) +
    box(590, 308, 270, 84) + T(608, 334, 'WPR Drivetime Classics…', 'b', 16) + T(608, 353, '2026-12-29', 'dim', 14) + G(r.on(12, -14), '<circle cx="617" cy="374" r="9" class="disc"/><circle cx="617" cy="374" r="2.5" class="hole"/>' + T(634, 379, 'Kaiser-Walzer, Prêtre', 'b', 15)) +
    G(r.fly(1.8, 2.5, [270, 95], [312, 95]), dot) + G(r.fly(4.5, 4.9, [430, 128], [430, 144]), dot) + G(r.fly(5.5, 6.3, [548, 177], [590, 177]), dot) + G(r.fly(7.3, 8, [590, 259], [548, 259]), dot) + G(r.fly(10.5, 10.9, [430, 292], [430, 308]), dot) + G(r.fly(11.4, 12.1, [548, 341], [590, 341]), dot) +
    G(r.add([[0, 'opacity:0;transform:translate(150px,300px)'], [0.3, 'opacity:1;transform:translate(150px,300px)'], [1.2, 'transform:translate(234px,84px)'], [2.3, 'opacity:1;transform:translate(234px,84px)'], [2.7, 'opacity:0;transform:translate(234px,84px)'], [15, 'opacity:0;transform:translate(234px,84px)']], 'opacity:0;'), cursor) +
    captions(r, 442, [[0, 'You click Add on a piece WPR played.'], [2.4, 'The extension reads the row that’s already on the page.'], [4.8, 'It asks your music service for that recording.'], [7.8, 'Same waltz, same orchestra. Only one has the right conductor.'], [10.8, 'The track lands in that show’s playlist for the day.']]))
}

// ── Reading WPR's page ──────────────────────────────────────────────────────

function page() {
  const r = reel(16)
  const first = DAY.findIndex((p) => p.show.startsWith('Drivetime'))
  const show = DAY.filter((p) => p.show.startsWith('Drivetime')), pad = 3
  const all = DAY.slice(first - pad, first + show.length + 1)
  const total = show.length + pad * 2, H = 17, top = 62, SEEN = 6
  const kind = (i) => (i < pad ? 's0' : i >= pad + show.length ? 's2' : 's1')
  const width = (i) => 90 + ((i * 37) % 60)
  // The clicked row, then up until another show appears, back, and down.
  const from = 8
  const stops = [[0, from], [2.6, from], [3.4, 6], [4.2, 4], [5, 2], [6, 2], [6.8, from], [7.6, from + 2], [8.4, from + 4], [9.2, from + 6], [10, total - SEEN], [16, total - SEEN]]
  const seenAt = (i) => { for (const [t, w] of stops) if (t >= 2.2 && i >= w && i < w + SEEN) return Math.max(t, 2.4); return 10 }
  const slide = r.add(stops.map(([t, w]) => [t, 'transform:translateY(' + w * H + 'px)']), 'transform:translateY(' + (total - SEEN) * H + 'px);')
  let list = '', got = ''
  for (let i = 0; i < total; i++) {
    const y = top + i * H
    list += box(34, y + 3, width(i), 11, 'ghost', 3)
    list += G(r.on(seenAt(i)), box(34, y + 3, width(i), 11, kind(i), 3))
    if (i >= pad && i < pad + show.length) { const p = show[i - pad], yy = 74 + (i - pad) * 23; got += T(548, yy, clock(p.at), 'dim mono end', 13.5) + G(r.on(seenAt(i) + 0.2, 0), T(562, yy, cut(p.title, 36), 'b', 15)) }
  }
  const note = (y, a, b) => T(230, y, a, 'b', 17) + T(230, y + 22, b, 'dim', 15)
  return picture(476, 'Reading a whole show from WPR’s page', r,
    T(20, 40, 'The list', 'b', 18) + T(230, 40, 'What the extension does', 'b', 18) + T(484, 40, 'What it has read', 'b', 18) +
    box(20, 54, 186, total * H + 16) + list + G(slide, box(24, top, 178, SEEN * H, 'frame', 6)) + G(r.during(0.2, 2.6), '<g transform="translate(150 ' + (top + (from + 2.6) * H) + ')">' + cursor + '</g>') +
    note(90, 'Only this window exists.', 'WPR loads a few rows at a time.') + note(160, 'So it scrolls up', 'until another show turns up,') + T(230, 204, 'then back, and down.', 'dim', 15) +
    [['s0', 'Afternoon Classics'], ['s1', 'Drivetime Classics'], ['s2', 'Nighttime Classics']].map(([c, s], i) => box(230, 262 + i * 28, 16, 16, c, 4) + T(256, 276 + i * 28, s, '', 15.5)).join('') +
    box(484, 54, 376, total * H + 16)  + got +
    captions(r, 454, [[0, 'You click Add show on one row.'], [2.4, 'It reads upward until the show before.'], [6.4, 'Then downward until the show after.'], [10.4, show.length + ' pieces, one show, ready to look up.']]))
}

// ── The matcher ─────────────────────────────────────────────────────────────

function matcher() {
  const r = reel(15)
  const cols = [['Same piece?', 372], ['Same players?', 484], ['All of it?', 592], ['Right length?', 694]]
  const rows = [
    ['Kaiser-Walzer, Op. 437', 'Prêtre, Vienna Philharmonic', 4, 'Added'],
    ['Kaiser-Walzer, Op. 437', 'Jansons, Vienna Philharmonic', 1, 'Other players'],
    ['A symphony on a “best of”', 'right orchestra, no finale', 2, 'Part missing'],
    ['A whole opera', 'when only the suite aired', 3, 'Too long'],
  ]
  let out = ''
  rows.forEach(([a, b, passed, end], i) => {
    const y = 70 + i * 82, t0 = 1 + i * 3
    out += box(20, y, 840, 68) + G(r.during(t0 - 0.2, t0 + 2.9), box(20, y, 840, 68, 'lit')) + T(40, y + 29, a, 'b', 17) + T(40, y + 51, b, 'dim', 15)
    cols.forEach(([, x], c) => {
      if (c < passed) out += G(r.on(t0 + 0.3 + c * 0.5), yes(x, y + 34))
      else if (c === passed) out += G(r.on(t0 + 0.3 + c * 0.5), no(x, y + 34))
      else out += G(r.on(t0 + 0.8 + passed * 0.5), '<path class="wire" d="M' + (x - 7) + ' ' + (y + 34) + 'h14"/>')
    })
    out += G(r.on(t0 + 0.7 + Math.min(passed, 3) * 0.5), passed === 4 ? box(766, y + 18, 78, 32, 'done', 7) + T(805, y + 40, end, 'b mid white', 15) : T(844, y + 40, end, 'b end red', 15))
  })
  return picture(462, 'Four checks before anything is added', r, T(20, 46, 'What the search found', 'b', 18) + cols.map(([s, x]) => T(x, 46, s, 'mid b', 15.5)).join('') + out +
    captions(r, 434, [[0, 'Every recording goes through the same four checks.'], [4, 'Same waltz, same orchestra, another conductor: no.'], [7, 'A movement short, on an album WPR didn’t name: no.'], [10, 'Longer than the time it had on air: no.'], [13, 'When it isn’t sure, it adds nothing and says why.']]))
}

// ── Logging in ──────────────────────────────────────────────────────────────

const login = (theme) => {
  const r = reel(15)
  const lane = (y, t, out, label, line) => {
    const [a, b] = out ? [292, 588] : [588, 292]
    return '<path class="wire" d="M292 ' + y + 'H588"/><path class="mark" style="stroke:var(--w)" d="' + (out ? 'M578 ' + (y - 8) + 'l9 8l-9 8' : 'M302 ' + (y - 8) + 'l-9 8l9 8') + '"/>' + T(440, y - 30, label, 'mid b', 16.5) + T(440, y - 11, line, 'mid dim', 14.5) + G(r.fly(t, t + 1.5, [a, y], [b, y]), '<circle r="9" class="gold"/>')
  }
  const step = (x, y, t, a, b, mono) => box(x, y, 252, 62) + G(r.during(t, t + 2.2), box(x, y, 252, 62, 'lit')) + T(x + 18, y + 27, a, 'b', 16) + T(x + 18, y + 48, b, 'dim' + (mono ? ' mono' : ''), mono ? 14 : 14.5)
  return picture(462, 'Logging in without giving the extension your password', r,
    '<g style="--w:' + PALETTE[theme].line + '">' + T(20, 40, 'Play On, Wisconsin in your browser', 'b', 18) + T(608, 40, 'TIDAL or Spotify', 'b', 18) +
    step(20, 62, 0.4, 'Makes a secret', 'and keeps it here') + lane(134, 2.4, true, 'A fingerprint of the secret', 'SHA-256, can’t be turned back') +
    step(608, 104, 4, 'Asks you to log in', 'on its own page') + lane(218, 6.2, false, 'A one-time code', 'no use without the secret') +
    step(20, 188, 7.8, 'Has both halves', 'the code and the secret') + lane(302, 9.2, true, 'The code and the secret', 'proves who started the login') +
    step(608, 272, 10.8, 'Checks they match', 'fingerprint against secret') + lane(376, 12, false, 'A login token', 'kept in Chrome’s local storage') +
    step(20, 345, 13, 'Connected', 'and it never saw your password') + '</g>' +
    captions(r, 436, [[0, 'Your browser starts with a secret nobody else has.'], [4, 'You type your password on their page, not in the extension.'], [7.8, 'Only the browser that began the login can finish it.'], [12, 'There’s no server of mine in the middle.']]))(theme)
}

// ── Saving ──────────────────────────────────────────────────────────────────

function saving() {
  const r = reel(16), half = 8
  const tracks = [['Concert Overture', 'Luigi Cherubini'], ['Kaiser-Walzer, Op. 437', 'Georges Prêtre'], ['Mallorca, Op. 202', 'David Russell'], ['Symphony No. 4: I', 'Czech Philharmonic']]
  const side = (x, name, host, facts, t0, dir) => box(x, 62, 290, 334) + G(r.during(t0, t0 + half), box(x, 62, 290, 334, 'lit')) + T(x + 20, 96, name, 'b', 22) + T(x + 20, 119, host, 'dim mono', 13.5) +
    '<path class="hair" d="M' + (x + 20) + ' 134h250"/>' + G(r.on(t0 + 1.4), T(x + 20, 158, 'WPR Drivetime Classics…', 'b', 15.5)) +
    tracks.map(([a, b], i) => G(r.on(t0 + 2 + i * 0.7), '<circle cx="' + (x + 33) + '" cy="' + (186 + i * 38) + '" r="12" class="disc"/><circle cx="' + (x + 33) + '" cy="' + (186 + i * 38) + '" r="3.2" class="hole"/>' + T(x + 56, 184 + i * 38, a, 'b', 15.5) + T(x + 56, 201 + i * 38, b, 'dim', 13.5)) + G(r.fly(t0 + 1.1 + i * 0.7, t0 + 2.1 + i * 0.7, [440, 214], [x + 33 + (dir < 0 ? 200 : 0), 186 + i * 38]), '<circle r="11" class="disc"/><circle r="3" class="hole"/>')).join('') +
    '<path class="hair" d="M' + (x + 20) + ' 330h250"/>' + facts.map((s, i) => T(x + 20, 354 + i * 22, s, '', 15)).join('')
  return picture(424, 'Saving to TIDAL or Spotify, whichever you chose', r, '<g transform="translate(0 -38)">' +
    side(20, 'TIDAL', 'openapi.tidal.com', ['Unlisted playlist', '20 tracks at a time'], 0, -1) + side(570, 'Spotify', 'api.spotify.com', ['Private playlist', '100 tracks at a time'], half, 1) +
    '<path class="wire" d="M310 214H570"/><circle cx="440" cy="214" r="62" class="disc" stroke-width="2"/>' + state(394, 166, 92, 9) +
    T(440, 304, 'You choose', 'mid b', 17) + box(398, 318, 84, 40, 'btn', 20) + G(r.add([[0, 'transform:none'], [half - 0.4, 'transform:none'], [half, 'transform:translateX(44px)'], [15.6, 'transform:translateX(44px)'], [16, 'transform:none']]), '<circle cx="418" cy="338" r="15" class="hole"/>') +
    T(440, 384, 'in Settings', 'mid dim', 15) +
    captions(r, 436, [[0, 'It makes the show’s playlist once there’s a track to put in it.'], [half, 'The matching is the same. Only the service changes.']]) + '</g>')
}

const PICTURES = { hero, journey: journey(), page: page(), matcher: matcher(), login, saving: saving() }
/** Every file, as [name, contents]. */
export const draw = () => Object.entries(PICTURES).flatMap(([name, make]) => ['light', 'dark'].map((theme) => [name + '-' + theme + '.svg', make(theme)]))

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true })
  for (const [name, svg] of draw()) writeFileSync(join(OUT, name), svg)
  console.log('Drew ' + draw().length + ' pictures in ' + OUT)
}
