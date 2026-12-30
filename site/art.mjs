// Every picture on the site, drawn as SVG at build time.
//
// Two kinds. Landscapes are full-width views of real places in Wisconsin,
// coloured by CSS variables so dark mode turns them to night. Scenes are the
// tutorials: 560 units wide so their type stays readable on a phone.
//
// Motion is CSS only, on one clock per picture. An element's plain style is
// its final frame; site.css animates it only while its figure has .play.
// --d is when it starts and --t how long it takes, both in seconds.
import { readFileSync } from 'node:fs'

const geo = JSON.parse(readFileSync(new URL('./data/wisconsin.json', import.meta.url), 'utf8'))
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const f = (n) => String(Math.round(n * 10) / 10)

/** Seeded, so two builds draw the same trees. */
function rng(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Class and timing for one animated element. */
export const a = (kind, d = 0, t = 0.6, more = '') => 'class="a ' + kind + '" style="--d:' + f(d * 10) / 10 + 's;--t:' + t + 's' + (more ? ';' + more : '') + '"'

// ── Wisconsin ────────────────────────────────────────────────────────────────

const K = Math.cos((44.8 * Math.PI) / 180)
const X0 = -92.889 * K, X1 = -86.8 * K, Y0 = -47.09, Y1 = -42.49
/** Longitude and latitude to a point in a box of the given size. */
export function place(lon, lat, size, pad = 0) {
  const k = (size - 2 * pad) / Math.max(X1 - X0, Y1 - Y0)
  return [pad + (size - 2 * pad - k * (X1 - X0)) / 2 + k * (lon * K - X0), pad + (size - 2 * pad - k * (Y1 - Y0)) / 2 + k * (-lat - Y0)]
}
export const outline = (size, pad = 0) => geo.rings.map((r) => 'M' + r.slice(0, -1).map(([x, y]) => place(x, y, size, pad).map(f).join(' ')).join('L') + 'z').join('')

/** The stops, in page order. */
export const STOPS = [
  { id: 'top', name: 'Madison', lon: -89.384, lat: 43.075, coords: '43.07° N, 89.38° W' },
  { id: 'buttons', name: 'Door County', lon: -87.05, lat: 45.088, coords: '45.09° N, 87.05° W' },
  { id: 'matching', name: 'Milwaukee', lon: -87.897, lat: 43.04, coords: '43.04° N, 87.90° W' },
  { id: 'titles', name: 'The Driftless', lon: -90.889, lat: 43.557, coords: '43.56° N, 90.89° W' },
  { id: 'day', name: 'The Northwoods', lon: -89.71, lat: 45.871, coords: '45.87° N, 89.71° W' },
  { id: 'tutorials', name: 'Apostle Islands', lon: -90.88, lat: 46.95, coords: '46.95° N, 90.88° W' },
]

// ── Landscape kit ────────────────────────────────────────────────────────────

const W = 1440
function ridge(seed, base, amp, { step = 24, lump = 1, h = 1000 } = {}) {
  const r = rng(seed)
  const waves = Array.from({ length: 5 }, (_, i) => ({ k: (0.0016 + 0.0024 * i * lump) * (0.8 + r() * 0.5), p: r() * 6.28, a: amp / (i + 1.3) }))
  const y = (x) => base - waves.reduce((n, w) => n + Math.sin(x * w.k + w.p) * w.a, 0)
  const pts = []
  for (let x = 0; x <= W; x += step) pts.push(f(x) + ' ' + f(y(x)))
  return { y, d: 'M0 ' + h + 'L' + pts.join('L') + 'L' + W + ' ' + h + 'z' }
}
function pine(x, y, h, r) {
  const w = h * (0.3 + r() * 0.08)
  let d = 'M' + f(x) + ' ' + f(y - h)
  const tiers = 5
  const right = [], left = []
  for (let i = 1; i <= tiers; i++) {
    const ty = y - h + (h * 0.92 * i) / tiers, tw = (w * i) / tiers / 1.1
    right.push('L' + f(x + tw) + ' ' + f(ty) + 'L' + f(x + tw * 0.5) + ' ' + f(ty - h * 0.025))
    left.unshift('L' + f(x - tw * 0.5) + ' ' + f(ty - h * 0.025) + 'L' + f(x - tw) + ' ' + f(ty))
  }
  return d + right.join('') + 'L' + f(x + h * 0.025) + ' ' + f(y - h * 0.08) + 'V' + f(y + 4) + 'H' + f(x - h * 0.025) + 'V' + f(y - h * 0.08) + left.join('') + 'z'
}
function pines(seed, y, { from = 0, to = W, gap = 26, h = 70, vary = 0.5 } = {}) {
  const r = rng(seed)
  let d = ''
  for (let x = from; x < to; x += gap * (0.5 + r())) d += pine(x, typeof y === 'function' ? y(x) + 4 : y, h * (1 - vary / 2 + r() * vary), r)
  return d
}
function stars(seed, n, h) {
  const r = rng(seed)
  return '<g class="stars">' + Array.from({ length: n }, () => '<circle cx="' + f(r() * W) + '" cy="' + f(r() * h) + '" r="' + f(0.6 + r() * 1.3) + '"/>').join('') + '</g>'
}
function glints(seed, y, h, n, cls = 'glint') {
  const r = rng(seed)
  let out = ''
  for (let i = 0; i < n; i++) {
    const k = r(), w = 20 + 110 * k, gx = r() * W, gy = y + h * Math.pow(r(), 1.3)
    out += '<path d="M' + f(gx) + ' ' + f(gy) + 'h' + f(w) + '" ' + a('draw', 0.4 + r() * 2.6, 1.6) + ' pathLength="1"/>'
  }
  return '<g class="' + cls + '">' + out + '</g>'
}
const sky = (id) => '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky1"/><stop offset=".62" class="sky2"/><stop offset="1" class="sky3"/></linearGradient></defs>'
const orb = (x, y, r) => '<g ' + a('rise', 0, 2.4, '--y:90px') + '><circle class="halo" cx="' + x + '" cy="' + y + '" r="' + r * 2.1 + '"/><circle class="halo" cx="' + x + '" cy="' + y + '" r="' + r * 1.5 + '"/><circle class="orb" cx="' + x + '" cy="' + y + '" r="' + r + '"/></g>'

function land(name, h, title, desc, body) {
  return '<svg class="landart ' + name + '" viewBox="0 0 ' + W + ' ' + h + '" preserveAspectRatio="xMidYMax slice" role="img" aria-labelledby="' + name + '-t ' + name + '-d"><title id="' + name + '-t">' + esc(title) + '</title><desc id="' + name + '-d">' + esc(desc) + '</desc>' + sky(name + '-sky') + '<rect width="' + W + '" height="' + h + '" fill="url(#' + name + '-sky)"/>' + body + '</svg>'
}

// ── The places ───────────────────────────────────────────────────────────────

function capitol(cx, y, s) {
  const R = (x, yy, w, h, c = 'st1') => '<rect class="' + c + '" x="' + f(cx + x * s) + '" y="' + f(y + yy * s) + '" width="' + f(w * s) + '" height="' + f(h * s) + '"/>'
  const P = (d, c = 'st1') => '<path class="' + c + '" transform="translate(' + cx + ' ' + y + ') scale(' + s + ')" d="' + d + '"/>'
  let o = ''
  // wings, each with a row of columns and a pediment
  for (const side of [-1, 1]) {
    const x = side < 0 ? -150 : 52
    o += R(x, -46, 98, 46, 'st2') + R(x - 4, -50, 106, 5)
    for (let i = 0; i < 8; i++) o += R(x + 6 + i * 11.6, -44, 4, 40)
    const e = side < 0 ? -176 : 142
    o += R(e, -58, 34, 58) + P('M' + (e - 3) + ' -58L' + (e + 17) + ' -72L' + (e + 37) + ' -58z')
    for (let i = 0; i < 3; i++) o += R(e + 5 + i * 9.4, -48, 5, 34, 'lit')
  }
  o += R(-52, -62, 104, 62) + P('M-46 -62L0 -84L46 -62z', 'st2')
  for (let i = 0; i < 6; i++) o += R(-38 + i * 14, -52, 6, 44, 'lit')
  // corner turrets
  for (const x of [-62, 46]) o += R(x, -88, 16, 32, 'st2') + P('M' + x + ' -88a8 9 0 0 1 16 0z')
  // drum and dome
  o += R(-38, -112, 76, 34) + R(-42, -116, 84, 5, 'st2')
  for (let i = 0; i < 9; i++) o += R(-34 + i * 8, -110, 3.4, 26, 'st2')
  o += R(-31, -132, 62, 17, 'st2')
  for (let i = 0; i < 6; i++) o += R(-26 + i * 9.4, -129, 4, 10, 'lit')
  o += P('M-32 -132C-32 -176 -14 -194 0 -194C14 -194 32 -176 32 -132z')
  o += P('M-16 -133C-16 -170 -8 -190 0 -193M16 -133C16 -170 8 -190 0 -193M0 -133V-193', 'rib')
  o += R(-7, -212, 14, 19, 'st2') + R(-4, -209, 3, 12, 'lit') + R(1.5, -209, 3, 12, 'lit') + P('M-8 -212a8 9 0 0 1 16 0z')
  o += P('M-1.4 -221h2.8l1 -13l5 -4l-5.4 1.6l-1 -4.6h-2l-.6 5z', 'gold')
  return o
}

export function madison() {
  const h = 790
  const hills = ridge(11, 590, 26), shore = ridge(5, 640, 9, { lump: 1.6 })
  const r = rng(8)
  let town = ''
  for (let x = 330; x < 1420; x += 24 + r() * 26) {
    if (x > 590 && x < 1110) continue
    const w = 22 + r() * 34, t = 18 + r() * 52
    town += '<rect x="' + f(x) + '" y="' + f(650 - t) + '" width="' + f(w) + '" height="' + f(t + 10) + '"/>'
  }
  let wins = ''
  for (let i = 0; i < 70; i++) { const x = 340 + r() * 1070; if (x < 590 || x > 1130) wins += '<rect x="' + f(x) + '" y="' + f(618 + r() * 26) + '" width="3" height="4"/>' }
  const mx = 1236, my = 300
  let mast = 'M' + (mx - 20) + ' 650L' + mx + ' ' + my + 'L' + (mx + 20) + ' 650'
  for (let i = 0; i < 9; i++) { const y1 = 650 - i * 38, y2 = y1 - 38, w1 = 20 * (y1 - my) / 350, w2 = 20 * (y2 - my) / 350; mast += 'M' + f(mx - w1) + ' ' + y1 + 'L' + f(mx + w2) + ' ' + y2 + 'M' + f(mx + w1) + ' ' + y1 + 'L' + f(mx - w2) + ' ' + y2 }
  const rings = [44, 92, 150, 220, 302, 396, 502, 620].map((q, i) => '<circle cx="' + mx + '" cy="' + my + '" r="' + q + '" ' + a('ring', 0.7 + i * 0.28, 1.9, '--o:' + f((0.72 - i * 0.075) * 10) / 10) + '/>').join('')
  return land('madison', h, 'The Wisconsin State Capitol in Madison', 'The Capitol dome over the isthmus and its lake, with a radio mast on the hill sending rings across the sky.',
    '<g transform="translate(0 -760)">' + stars(4, 130, 760) + '</g>' + stars(3, 110, 520) + orb(850, 460, 80) + '<g class="rings">' + rings + '</g>' +
    '<path class="far" d="' + hills.d + '"/><path class="mast" d="' + mast + '"/><circle class="beacon" cx="' + mx + '" cy="' + my + '" r="6"/>' +
    '<g class="town">' + town + '</g><g class="wins">' + wins + '</g><path class="mid" d="' + shore.d + '"/>' + capitol(850, 640, 1.35) +
    '<path class="near" d="' + pines(21, 662, { from: 0, to: 330, gap: 24, h: 74 }) + pines(22, 662, { from: 1240, to: 1440, gap: 24, h: 66 }) + '"/>' +
    '<rect class="water" y="656" width="' + W + '" height="140"/><g class="mirror">' + [[440, 0], [396, 12], [300, 24], [150, 36], [120, 48], [128, 60], [104, 72], [84, 84], [52, 96], [26, 108]].map(([w, y]) => '<rect x="' + (850 - w / 2) + '" y="' + (661 + y) + '" width="' + w + '" height="6" rx="3"/>').join('') + '</g>' + glints(31, 672, 108, 36) +
    '<g ' + a('move', 0.2, 9, '--x:-240px;--y:0px') + '><path class="sail" d="M330 724V640L382 716zM324 718V660L294 714z"/><path class="hull" d="M284 726h110l-16 18h-78z"/></g>')
}

export function door() {
  const h = 520, r = rng(4)
  const bluff = 'M0 520V250L40 236L120 232L170 240L262 238L300 252L330 300L352 306L380 352L430 366L470 404L540 418L560 520z'
  let strata = ''
  for (let i = 0; i < 7; i++) strata += '<path d="M0 ' + (274 + i * 30) + 'C120 ' + (266 + i * 31) + ' 240 ' + (282 + i * 29) + ' ' + (300 + i * 34) + ' ' + (282 + i * 26) + '"/>'
  let rocks = ''
  for (let i = 0; i < 26; i++) { const x = 560 + r() * 420, w = 14 + r() * 40; rocks += '<ellipse cx="' + f(x) + '" cy="' + f(436 + r() * 26) + '" rx="' + f(w / 2) + '" ry="' + f(w / 4.5) + '"/>' }
  // The beam is longer than the way from the lamp to the farthest corner, so it
  // leaves the picture at every angle of its sweep.
  const T = 'translate(760 430)'
  return land('door', h, 'A lighthouse in Door County', 'A white lighthouse and its keeper’s house on a rocky point, limestone bluffs with cedars behind, and Lake Michigan.',
    stars(9, 70, 300) + orb(1060, 300, 46) + '<rect class="water" y="350" width="' + W + '" height="170"/><path class="far" d="M900 352C1000 334 1090 338 1180 342S1360 334 1440 338V354H900z"/>' + glints(12, 362, 120, 34) +
    '<g class="beam"><path d="M760 176L1660 70V274z" ' + a('sweep', 0.8, 3.4) + '/></g>' +
    '<path class="rock1" d="' + bluff + '"/><g class="strata">' + strata + '</g><path class="near" d="' + pines(41, (x) => (x < 270 ? 240 : 240 + (x - 270) * 1.02), { from: -6, to: 372, gap: 22, h: 88 }) + '"/>' +
    '<path class="ground2" d="M470 470C540 430 620 424 700 424S900 426 990 452S1100 480 1160 520H440z"/><g class="rocks">' + rocks + '</g>' +
    '<g transform="' + T + '"><path class="wall" d="M-19 0L-13 -226H13L19 0z"/><path class="wallsh" d="M4 0L3 -226H13L19 0z"/><path class="ironw" d="M-21 -226H21V-234H-21zM-16 -262H16V-234H-16zM-19 -262L0 -284L19 -262zM-2 -296H2V-282H-2z"/><rect class="lamp" x="-10" y="-257" width="20" height="21"/><path class="ironl" d="M-21 -240H21M-21 -240V-228M21 -240V-228M-10 -240V-228M10 -240V-228"/><rect class="win" x="-4" y="-170" width="8" height="14"/><rect class="win" x="-4" y="-96" width="8" height="14"/>' +
    '<path class="wall" d="M26 0V-58H132V0z"/><path class="roofr" d="M18 -56L44 -92H114L140 -56z"/><path class="wallsh" d="M100 -92h12v-16h-12z"/><rect class="win" x="42" y="-42" width="15" height="20"/><rect class="win" x="72" y="-42" width="15" height="20"/><rect class="doorr" x="104" y="-36" width="16" height="36"/></g>' +
    '<path class="near" d="' + pines(43, 440, { from: 560, to: 716, gap: 26, h: 78 }) + pines(44, 444, { from: 908, to: 1020, gap: 28, h: 62 }) + '"/>' +
    '<g ' + a('move', 0, 9, '--x:150px;--y:0px') + '><path class="sail" d="M1246 380V322L1282 374zM1242 376V336L1222 374z"/><path class="hull" d="M1216 382h74l-10 11h-54z"/></g>' +
    '<path class="floor" d="' + ridge(6, 508, 6).d + '"/>')
}

export function milwaukee() {
  const h = 520, r = rng(17)
  let city = '', wins = ''
  const towers = [[80, 90, 60], [150, 130, 46], [206, 74, 70], [286, 168, 48], [344, 108, 60], [414, 214, 54], [476, 120, 62], [1010, 150, 56], [1074, 236, 60], [1142, 120, 58], [1206, 176, 44], [1260, 92, 70], [1338, 140, 52], [1396, 84, 60]]
  for (const [x, t, w] of towers) {
    city += '<path d="M' + x + ' 420V' + (420 - t) + (t > 200 ? 'l' + w / 2 + ' -30l' + w / 2 + ' 30' : 'h' + w) + 'V420z"/>'
    for (let yy = 420 - t + 14; yy < 404; yy += 15) for (let xx = x + 8; xx < x + w - 8; xx += 11) if (r() > 0.5) wins += '<rect x="' + xx + '" y="' + yy + '" width="5" height="7"/>'
  }
  // the Hoan Bridge: one tied arch and a long deck
  let hoan = 'M0 356H560M150 356C210 238 330 238 390 356M150 356C206 256 334 256 390 356'
  for (let i = 1; i < 12; i++) { const x = 150 + i * 20, u = i / 12, y = 356 - 4 * 89 * u * (1 - u); hoan += 'M' + x + ' 356V' + f(y) }
  let piers = ''
  for (const x of [20, 84, 150, 390, 454, 520]) piers += 'M' + x + ' 356V430'
  // the art museum: a leaning mast, cables, and wings that open
  let wing = ''
  const n = 15
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const u = i / (n - 1), x = s * (4 + u * 34), y = -74 + u * 14
    const tx = s * (206 - 112 * u * u - 12 * u), ty = -150 + 104 * u
    wing += 'M' + f(x) + ' ' + f(y) + 'Q' + f((x + tx) / 2) + ' ' + f((y + ty) / 2 - 34 + u * 16) + ' ' + f(tx) + ' ' + f(ty)
  }
  let cables = ''
  for (let i = 0; i < 9; i++) cables += 'M' + f(-64 + i * 6.4) + ' ' + f(-196 + i * 14) + 'L' + f(-250 + i * 22) + ' -34'
  return land('milwaukee', h, 'The Milwaukee lakefront', 'The art museum opening its white wings between the Hoan Bridge and downtown, on Lake Michigan.',
    stars(14, 60, 260) + orb(860, 230, 58) + '<g class="town">' + city + '</g><g class="wins">' + wins + '</g>' +
    '<path class="bridge" d="' + hoan + '" pathLength="1"/><path class="pier" d="' + piers + '"/>' +
    '<rect class="water" y="418" width="' + W + '" height="110"/>' + glints(19, 432, 70, 34) +
    '<g transform="translate(740 418)"><path class="cable" d="' + cables + '"/><path class="mastw" d="M-68 -206L-60 -204L18 -34H4z"/><g class="wings"><path d="' + wing + '" ' + a('wing', 0.5, 3) + '/></g><path class="hallg" d="M-58 -30C-46 -68 46 -68 58 -30z"/><path class="ribs" d="M-40 -30L-10 -66M-20 -30L-2 -68M0 -30V-68M20 -30L2 -68M40 -30L10 -66"/><path class="wall" d="M-250 -34H190V-14H-250z"/><path class="wallsh" d="M-250 -14H190V2H-250z"/>' +
    Array.from({ length: 20 }, (_, i) => '<rect class="win" x="' + (-240 + i * 21) + '" y="-28" width="13" height="9"/>').join('') + '</g>' +
    '<path class="floor" d="' + ridge(26, 506, 5).d + '"/>')
}

export function driftless() {
  const h = 520
  const h1 = ridge(51, 260, 46), h2 = ridge(57, 330, 42), h3 = ridge(63, 400, 30, { lump: 0.8 })
  const strips = (hill, from, to, n, drop) => {
    let o = ''
    for (let i = 0; i < n; i++) {
      const pts = [], back = []
      for (let x = from; x <= to; x += 20) {
        const u = (x - from) / (to - from), bulge = Math.sin(u * Math.PI)
        pts.push(f(x) + ' ' + f(hill.y(x) + 8 + i * drop * (0.35 + bulge)))
        back.unshift(f(x) + ' ' + f(hill.y(x) + 8 + (i + 0.52) * drop * (0.35 + bulge)))
      }
      o += '<path d="M' + pts.join('L') + 'L' + back.join('L') + 'z" ' + a('fade', 0.5 + i * 0.22, 0.9) + '/>'
    }
    return o
  }
  const cow = (x, y, s, flip) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (flip ? -s : s) + ' ' + s + ')"><path class="cow" d="M0 0V-14Q1 -20 8 -20H30Q35 -24 40 -22L43 -16L38 -14L34 -12V0H31V-9H6V0z"/><path class="spot" d="M10 -19q6 -2 8 3t-5 5t-3 -8zM23 -19q6 0 4 5t-5 1z"/></g>'
  return land('driftless', h, 'A farm in the Driftless region', 'Contour strips on steep green hills, a red barn with its silo, and a herd of Holsteins.',
    stars(23, 70, 220) + orb(330, 178, 50) + '<path class="far" d="' + h1.d + '"/><path class="hill1" d="' + h2.d + '"/><g class="strip1">' + strips(h2, 40, 620, 6, 20) + '</g><g class="strip2">' + strips(h2, 860, 1420, 6, 19) + '</g>' +
    '<path class="wood" d="' + pines(71, h2.y, { from: 600, to: 880, gap: 20, h: 40 }) + '"/><path class="hill2" d="' + h3.d + '"/>' +
    '<path class="creek" d="M1010 520C980 480 1120 462 1050 436S940 414 1000 398" pathLength="1"/>' +
    '<g transform="translate(700 432)"><path class="barn" d="M-86 0V-62L-66 -98L-34 -118H34L66 -98L86 -62V0z"/><path class="barnroof" d="M-94 -60L-72 -102L-37 -124H37L72 -102L94 -60L84 -58L64 -94L32 -113H-32L-64 -94L-84 -58z"/><path class="trim" d="M-24 0V-46H24V0M-24 0L24 -46M24 0L-24 -46M-12 -96H12V-74H-12z"/><rect class="win" x="-66" y="-42" width="16" height="16"/><rect class="win" x="50" y="-42" width="16" height="16"/>' +
    '<path class="silo" d="M100 0V-128A21 21 0 0 1 142 -128V0z"/><path class="silol" d="M100 -108H142M100 -84H142M100 -60H142M100 -36H142M100 -12H142"/><path class="wall" d="M-206 0V-46H-138V0z"/><path class="roofr" d="M-214 -44L-172 -78L-130 -44z"/><rect class="win" x="-192" y="-34" width="14" height="16"/><rect class="win" x="-166" y="-34" width="14" height="16"/></g>' +
    cow(430, 456, 1.1) + cow(344, 470, 1.35, true) + cow(910, 458, 1.1) + cow(560, 480, 1.4) +
    '<path class="fence" d="M0 486H1440M0 474H1440' + Array.from({ length: 30 }, (_, i) => 'M' + (12 + i * 49) + ' 464V500').join('') + '"/><path class="floor" d="' + ridge(29, 503, 5).d + '"/>')
}

// The lake is drawn to one scale. The eye sits 1.12 m above the water, so
// anything that floats is as large as its distance says: a 5 m canoe out on
// the lake, and an 80 cm loon half as far away.
const HORIZON = 336, EYE = 1.12, LENS = 1400
/** Units to a metre for something whose waterline is drawn at y. */
const metre = (y) => (y - HORIZON) / EYE
/** A point x metres right of centre, up metres above the water, z metres away. */
const spot = (x, up, z) => [W / 2 + (x * LENS) / z, HORIZON + ((EYE - up) * LENS) / z]
const poly = (...pts) => 'M' + pts.map((p) => p.map(f).join(' ')).join('L') + 'z'

/** Someone sitting in the canoe, facing right, hips at 0 0. The arms and the
 *  paddle turn together about the shoulder, so the hands never leave it.
 *  Returns the body, then what passes in front of the hull. */
function paddler(x, y, who, head, d) {
  const at = (s) => '<g class="' + who + '" transform="translate(' + x + ' ' + y + ') scale(1.1)">' + s + '</g>'
  const turn = (s) => '<g transform="translate(2 -36)"><g ' + a('stroke', d, 26) + '><g transform="translate(-2 36)">' + s + '</g></g></g>'
  return [at(turn('<path class="arm" d="M5 -35L17 -33L25 -40"/>') +
    '<path class="coat" d="M-12 10C-14 -10 -13 -30 -8 -38C-4 -43 5 -43 8 -38C13 -28 13 -8 13 10z"/><path class="vest" d="M-12.5 6C-14 -10 -12 -28 -8 -37L-3 -40C-4 -30 2 -26 8 -30L10 -34C13 -24 13 -8 12.6 6z"/><path class="strap" d="M-13 -9H12.5"/>' +
    '<path class="skin" d="M-2 -37V-48H7V-38C4 -35 0 -35 -2 -37z"/><path class="skin" d="M-5 -56C-5 -64 0 -67 5 -67C11 -67 14 -63 14 -58L17 -53.5L14 -52C14 -47 11 -45 7 -45C0 -45 -5 -49 -5 -56z"/><circle class="nose" cx="10" cy="-56" r="1.3"/>' + head), at(turn('<path class="shaft" d="M25 -44L28 4"/><path class="shaft" d="M21.5 -44.5L28.5 -44"/><path class="blade" d="M25.5 0C22.5 7 22.5 21 25.5 30C28 33 31 32 32.5 29C34.5 21 33.5 7 30.5 0z"/><path class="arm" d="M-1 -34L8 -18L25 -18"/><circle class="skin" cx="26.5" cy="-18" r="4"/><circle class="skin" cx="25.2" cy="-40.5" r="3.8"/>'))]
}

/** Canoe, two paddlers and a dog. 0 0 is the waterline amidships. */
function canoe() {
  const brim = '<path class="hair" d="M-5 -58C-6 -50 -5 -47 -2 -46L1 -56z"/><path class="hat" d="M-6 -61C-5 -72 -1 -74 5 -73C11 -74 14 -71 14 -62L21 -60C22 -58 20 -57 17 -57.5L-11 -60C-14 -60.5 -14 -62.5 -11 -62.5z"/><path class="band" d="M-5.5 -62.5L14 -61"/>'
  const knit = '<path class="hair" d="M-5 -60C-8 -54 -13 -50 -13 -40C-8 -41 -3 -46 -1 -52L2 -58z"/><path class="hat" d="M-6.5 -57C-7 -68 -1 -73 5 -73C12 -73 15 -67 14.5 -60z"/><path class="band" d="M-6 -59L14 -62"/><circle class="pom" cx="3" cy="-75" r="4"/>'
  const stern = paddler(-116, -17, 'stern', brim, 0), bow = paddler(100, -17, 'bow', knit, -0.35)
  return '<path class="inside" d="M-184 -38C-130 -31 -70 -29 0 -29S130 -31 184 -38C130 -20 -130 -20 -184 -38z"/>' +
    '<path class="pack" d="M-72 -6V-34C-72 -40 -68 -42 -62 -42H-44C-38 -42 -36 -38 -36 -34V-6z"/><path class="flap" d="M-73 -34C-73 -41 -68 -43 -62 -43H-44C-38 -43 -35 -40 -35 -34L-37 -28H-71zM-62 -30V-20M-46 -30V-20"/>' +
    '<g class="dog"><path d="M-2 -6C-3 -26 4 -40 14 -44L28 -40C32 -30 31 -14 30 -6z"/><path d="M12 -44C11 -56 17 -62 25 -61C30 -60 32 -57 34 -54L43 -51C45 -48 43 -44 39 -44L31 -43C27 -38 14 -38 12 -44z"/><path class="ear" d="M14 -58C10 -56 8 -46 11 -41C16 -41 20 -48 20 -57C18 -60 16 -60 14 -58z"/><path class="collar" d="M13 -41C18 -37 24 -37 29 -40"/><circle class="nose" cx="43" cy="-50" r="2.4"/><circle class="nose" cx="29" cy="-54" r="1.5"/></g>' +
    stern[0] + bow[0] +
    '<path class="canoe" d="M-194 -46C-150 -29 -80 -23 0 -23S150 -29 194 -46C205 -36 203 -14 184 8H-184C-203 -14 -205 -36 -194 -46z"/><path class="canoes" d="M-199 -17C-150 -9 -80 -7 0 -7S150 -9 199 -17C196 -8 191 0 184 8H-184C-191 0 -196 -8 -199 -17z"/><path class="canoel" d="M-194 -46C-150 -29 -80 -23 0 -23S150 -29 194 -46"/>' + stern[1] + bow[1]
}

/** A loon riding low, facing right, with a chick on its back. 160 units to a
 *  metre; 0 0 is the waterline. */
function loon(chick) {
  let spots = ''
  for (const [x0, x1, y, n] of [[-46, 8, -8, 9], [-42, 12, -13, 9], [-33, 14, -18, 8], [-20, 12, -22.5, 6]]) for (let i = 0; i < n; i++) spots += '<rect x="' + f(x0 + ((x1 - x0) * i) / (n - 1)) + '" y="' + f(y - 1.5 * Math.sin((Math.PI * i) / (n - 1))) + '" width="3.4" height="2.6"/>'
  return (chick ? '<g class="chick"><path d="M-34 -20C-36 -31 -29 -37 -20 -36C-19 -43 -14 -46 -9 -45C-3 -44 -1 -39 -2 -35L3 -32L-3 -31C-4 -26 -6 -22 -8 -19z"/><circle class="eye2" cx="-7" cy="-39.5" r="1.3"/></g>' : '') +
    '<path class="loon" d="M-66 -7C-56 -13 -40 -24 -10 -26C8 -27 20 -25 27 -24C31 -31 30 -40 32 -48C35 -60 46 -66 56 -63C62 -61 65 -57 67 -53L91 -46C83 -42 74 -42 67 -43C61 -42 58 -38 57 -31C56 -24 60 -18 59 -10C58 -3 54 3 48 5H-50C-58 3 -63 -1 -66 -7z"/>' +
    '<path class="loonb" d="M57 -31C56 -24 60 -18 59 -10C58 -3 54 3 48 5H-8C18 3 36 -4 43 -16C46 -22 47 -28 47 -31C50 -29 54 -29 57 -31z"/><path class="loonb" d="M-60 -6C-40 0 10 0 34 -8C24 1 0 4 -20 5H-50C-55 3 -58 -1 -60 -6z" opacity=".5"/>' +
    '<g class="spots">' + spots + '</g><path class="loonw" d="M33 -39L32.5 -33M37 -38L36.5 -31M41 -37L41 -30M45 -36.5L45.5 -30M49 -37L50 -31M53 -38L54 -32.5M47 -44L48 -41M51 -44.5L52 -41.5M55 -45.5L55.5 -42.5"/>' +
    '<circle class="eye" cx="57" cy="-54" r="3"/><circle class="eye2" cx="57" cy="-54" r="1.2"/>'
}

/** What floats, with its reflection. They're one group, so they move as one. */
const afloat = (x, y, s, flip, body) => '<g transform="translate(' + x + ' ' + y + ') scale(' + f(s * 100) / 100 * (flip ? -1 : 1) + ' ' + f(s * 100) / 100 + ')"><g class="under" transform="scale(1 -.72)"><g clip-path="url(#nw-dry)">' + body + '</g></g><g clip-path="url(#nw-dry)">' + body + '</g></g>'

/** The dock runs away from the bank: 1.2 m wide, 40 cm above the water. */
function dock() {
  const x0 = 3.3, x1 = 4.5, near = 8.6, far = 22.4, up = 0.4
  let posts = '', planks = ''
  for (const z of [far - 0.2, 18.4, 14.8, 11.8, 9.8]) for (const x of z < 12 ? [x0] : [x1, x0]) {
    const [px, py] = spot(x, 0.62, z), [, foot] = spot(x, 0, z), w = (0.13 * LENS) / z
    posts += '<path class="post" d="M' + f(px - w / 2) + ' ' + f(py) + 'h' + f(w) + 'V' + f(foot) + 'h-' + f(w) + 'z"/><path class="postr" d="M' + f(px - w / 2) + ' ' + f(foot) + 'h' + f(w) + 'l' + f(w * 0.2) + ' ' + f((foot - py) * 0.6) + 'h-' + f(w * 1.2) + 'z"/>'
  }
  for (let z = far - 0.5; z > near; z -= 0.5) { const [ax, ay] = spot(x0, up, z), [bx] = spot(x1, up, z); planks += 'M' + f(ax + 1.5) + ' ' + f(ay) + 'H' + f(bx - 1.5) }
  const side = poly(spot(x0, up, near), spot(x0, up, far), spot(x0, up - 0.16, far), spot(x0, up - 0.16, near))
  const end = spot(3.95, up, 21.4), s = f(LENS / 21.4)
  return '<g class="dock">' + posts + '<path class="deck" d="' + poly(spot(x0, up, near), spot(x0, up, far), spot(x1, up, far), spot(x1, up, near)) + '"/><path class="planks" d="' + planks + '"/><path class="side" d="' + side + '"/></g>' + chair(...end, s) + lantern(...spot(3.36, 0.62, 22.2), f(LENS / 22.2))
}
/** A slatted lake chair, seen from its side and looking left over the water. */
const chair = (x, y, s) => '<g class="chair" transform="translate(' + f(x) + ' ' + f(y) + ') scale(' + s + ')"><path class="chairs" d="M.07 -.2L.36 -.97L.45 -.94L.19 -.14z"/><path d="M-.4 -.38L-.38 -.45L.2 -.24L.46 0H.33L.13 -.15z"/><path d="M-.38 0V-.56H-.3V0z"/><path d="M-.45 -.54H.3V-.61H-.45z"/></g>'
const lantern = (x, y, s) => '<g transform="translate(' + f(x) + ' ' + f(y) + ')"><circle class="glow" cy="-9" r="' + f(s * 0.9) + '"/><path class="iron" d="M-5 0H5V-3H-5zM-5 -16H5L0 -21zM0 -21V-25"/><rect class="flame" x="-3.8" y="-15" width="7.6" height="12"/></g>'

function reeds(seed, x, y, n, h) {
  const r = rng(seed)
  let stems = '', tails = ''
  for (let i = 0; i < n; i++) {
    const sx = x + r() * 74, t = h * (0.6 + r() * 0.5), lean = (r() - 0.35) * 26, tx = sx + lean, ty = y - t
    stems += 'M' + f(sx) + ' ' + y + 'Q' + f(sx + lean * 0.2) + ' ' + f(y - t * 0.6) + ' ' + f(tx) + ' ' + f(ty)
    if (i % 3 === 0) tails += 'M' + f(tx) + ' ' + f(ty) + 'l' + f(-lean * 0.13) + ' ' + f(h * 0.17)
  }
  return '<g class="reeds"><path d="' + stems + '"/><path class="tails" d="' + tails + '"/></g>'
}

export function northwoods() {
  const h = 560
  const far = ridge(81, 316, 12, { lump: 1.5 })
  const aur = (y, amp, p) => { const top = [], bot = []; for (let x = -40; x <= 1480; x += 40) { const yy = y + Math.sin(x * 0.006 + p) * amp + Math.sin(x * 0.0021 + p * 2) * amp * 1.4; top.push(x + ' ' + f(yy - 110 - 30 * Math.sin(x * 0.011 + p))); bot.unshift(x + ' ' + f(yy)) } return 'M' + top.join('L') + 'L' + bot.join('L') + 'z' }
  const moon = 900, r = rng(77)
  let glade = ''
  for (let i = 0; i < 40; i++) { const u = (i + r()) / 40, w = (8 + 58 * u) * (0.45 + r() * 0.9), at = moon + (r() - 0.5) * (18 + 96 * u); glade += '<path d="M' + f(at - w / 2) + ' ' + f(346 + 196 * u) + 'h' + f(w) + '" ' + a('draw', r() * 2.4, 1.6) + ' pathLength="1"/>' }
  const boatY = 426, loonY = 504, boat = metre(boatY) / 78, bird = metre(loonY) / 160
  return land('northwoods', h, 'A lake in the Northwoods', 'Two people and a dog paddle a red canoe toward a dock with a lit lantern and an empty chair. Closer in, a loon carries its chick across the moon’s reflection. Pines ring the lake under the northern lights.',
    '<defs><linearGradient id="aur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="au0"/><stop offset=".75" class="au1"/><stop offset="1" class="au0"/></linearGradient><radialGradient id="nw-glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".6"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient><clipPath id="nw-dry"><rect x="-260" y="-130" width="520" height="130"/></clipPath></defs>' +
    stars(33, 150, 320) + '<g class="aurora"><path fill="url(#aur)" d="' + aur(230, 20, 0.4) + '" ' + a('fade', 0.4, 3) + '/><path fill="url(#aur)" d="' + aur(290, 26, 2.1) + '" ' + a('fade', 1.4, 3) + '/></g>' + orb(moon, 150, 40) +
    '<path class="far" d="' + far.d + '"/><path id="nw-p" class="mid" d="' + pines(91, 338, { gap: 15, h: 62 }) + '"/><path class="mid" d="M0 324H1440V338H0z"/><rect class="water" y="336" width="' + W + '" height="230"/><g class="mirror2" transform="translate(0 676) scale(1 -1)"><use href="#nw-p"/><path class="shade" d="M0 324H1440V340H0z"/></g>' + glints(35, 372, 150, 44) + '<g class="glade">' + glade + '</g>' +
    '<path class="near" d="' + pines(95, 484, { from: -50, to: 170, gap: 58, h: 390, vary: 0.5 }) + pines(97, 490, { from: 1300, to: 1470, gap: 58, h: 380, vary: 0.5 }) + '"/>' +
    '<path class="near" d="M0 560V436C110 426 210 434 280 468S350 530 400 560z"/>' + dock() + '<path class="near" d="M1440 560V446C1390 442 1310 444 1262 453S1190 510 1130 560z"/>' +
    '<g ' + a('glide', 0, 26) + '><g ' + a('bob', 0, 3.4) + '>' + afloat(584, boatY, boat, false, canoe()) + '</g><g class="ripple"><path d="M368 429H452M352 435H398M742 429H816M770 435H806M520 432H640"/></g></g>' +
    '<g ' + a('drift', 0, 19) + '><g class="ripple"><path d="M806 512H1000M838 522H970M770 503H812"/></g><g ' + a('bob', 0.6, 2.6) + '>' + afloat(900, loonY, bird, true, loon(true)) + '</g></g>' +
    '<path class="floor" d="' + ridge(39, 548, 5).d + '"/>' + reeds(61, 296, 556, 15, 118))
}

export function apostles() {
  const h = 520, r = rng(5)
  // sandstone, with caves cut by the lake
  const cliff = 'M316 520L322 420L336 350L326 290L336 214C380 198 440 206 520 200S690 190 780 198S940 188 1040 200S1180 214 1240 240S1290 300 1310 330L1330 420V520z'
  const caves = [[392, 58, 92], [508, 74, 120], [640, 60, 86], [764, 92, 142], [902, 64, 96], [1020, 80, 118], [1146, 56, 78]]
  let holes = '', arches = ''
  for (const [x, w, t] of caves) {
    holes += 'M' + (x - w / 2) + ' 432V' + (432 - t * 0.55) + 'C' + (x - w / 2) + ' ' + (432 - t) + ' ' + (x + w / 2) + ' ' + (432 - t) + ' ' + (x + w / 2) + ' ' + (432 - t * 0.5) + 'V432z'
    arches += 'M' + (x - w / 2 - 9) + ' 430V' + (432 - t * 0.55) + 'C' + (x - w / 2 - 9) + ' ' + (420 - t) + ' ' + (x + w / 2 + 9) + ' ' + (420 - t) + ' ' + (x + w / 2 + 9) + ' ' + (432 - t * 0.5) + 'V430'
  }
  let bands = ''
  for (let i = 0; i < 13; i++) { const y = 226 + i * 16; bands += 'M' + (332 + r() * 12) + ' ' + y + 'C520 ' + f(y - 10 + r() * 14) + ' 760 ' + f(y + 8 - r() * 14) + ' ' + f(1228 + i * 7) + ' ' + f(y + 4 + i * 0.6) }
  return land('apostles', h, 'Sea caves in the Apostle Islands', 'Red sandstone caves carved by Lake Superior, pines along the top, and a kayak passing by.',
    stars(43, 80, 240) + orb(190, 230, 44) + '<path class="far" d="M0 420V372C60 356 170 350 236 368L276 420zM1300 420V392C1360 366 1420 370 1440 372V420z"/><path class="far2" d="' + pines(101, 372, { from: 6, to: 250, gap: 13, h: 30 }) + '"/>' +
    '<path class="near" d="' + pines(103, (x) => (x < 1060 ? 206 : 206 + (x - 1060) * 0.2), { from: 338, to: 1262, gap: 21, h: 84 }) + '"/><path class="sand" d="' + cliff + '"/><path class="bands" d="' + bands + '"/><path class="archl" d="' + arches + '"/><path class="cave" d="' + holes + '"/>' +
    '<rect class="water" y="418" width="' + W + '" height="110"/><g class="mirror3"><path d="M336 420H1326L1290 452H372z"/></g>' + glints(45, 430, 74, 42) +
    '<g ' + a('move', 0, 9, '--x:-220px;--y:0px') + '><g transform="translate(700 462)"><path class="kayak" d="M-84 0C-40 -12 40 -12 84 0C40 12 -40 12 -84 0z"/><path class="body" d="M-8 -6C-10 -26 -4 -32 2 -32S14 -24 12 -6z"/><circle class="head" cx="2" cy="-40" r="8"/><path class="paddle" d="M-46 -34L50 -4"/><ellipse class="blade" cx="-52" cy="-36" rx="13" ry="5" transform="rotate(17 -52 -36)"/><ellipse class="blade" cx="56" cy="-2" rx="13" ry="5" transform="rotate(17 56 -2)"/></g></g>' +
    '<path class="floor" d="' + ridge(49, 508, 5).d + '"/>')
}

/** The little map that follows the reader down the page. */
export function minimap() {
  const p = STOPS.map((s) => place(s.lon, s.lat, 200, 14))
  return '<svg viewBox="0 0 200 200" aria-hidden="true"><path class="mm-o" d="' + outline(200, 14) + '"/><path class="mm-r" d="M' + p.map((q) => q.map(f).join(' ')).join('L') + '"/>' +
    p.map(([x, y], i) => '<circle class="mm-s" data-i="' + i + '" cx="' + f(x) + '" cy="' + f(y) + '" r="4"/>').join('') + '<g class="mm-dot"><circle r="13" class="mm-h"/><circle r="6"/></g></svg>'
}

// ── Scenes ───────────────────────────────────────────────────────────────────

let made = 0
const css = []
/** Keyframes made while drawing, for the page's stylesheet. */
export const sceneCss = () => css.join('\n')

const T = (x, y, s, cls = '', size = 18, more = '') => '<text x="' + x + '" y="' + y + '" class="' + cls + '" font-size="' + size + '" ' + more + '>' + esc(s) + '</text>'
const box = (x, y, w, h, cls = 'card', r = 12) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" class="' + cls + '"/>'
const pill = (x, y, w, label, cls = 'pill', h = 40) => box(x, y, w, h, cls, 8) + T(x + w / 2, y + h / 2 + 6, label, cls + 't', 17, 'text-anchor="middle"')

/** A pointer that visits points, [seconds, x, y, click?], and leaves. */
function pointer(points, dur) {
  const id = 'cur' + ++made
  const pc = (t) => f((t / dur) * 100) + '%'
  const at = (x, y) => 'transform:translate(' + x + 'px,' + y + 'px)'
  let k = '0%{opacity:0;' + at(points[0][1], points[0][2]) + '}'
  points.forEach(([t, x, y], i) => {
    const hold = i < points.length - 1 ? Math.min(points[i + 1][0] - 0.6, t + 1.2) : t + 0.7
    k += pc(t) + '{opacity:1;' + at(x, y) + '}' + pc(Math.max(t, hold)) + '{opacity:1;' + at(x, y) + '}'
  })
  const [, lx, ly] = points[points.length - 1]
  k += pc(Math.min(dur, points[points.length - 1][0] + 1.1)) + ',100%{opacity:0;' + at(lx, ly) + '}'
  css.push('@keyframes ' + id + '{' + k + '}')
  const clicks = points.filter((p) => p[3]).map(([t, x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="22" class="a click" style="--d:' + (t + 0.1) + 's;--t:.6s"/>').join('')
  return clicks + '<g class="a cursor" style="--d:0s;--t:' + dur + 's;--k:' + id + '"><path d="M0 0L0 24L6.4 18.4L10.6 27.6L15 25.6L10.8 16.8L19 16z"/></g>'
}
const scene = (id, h, dur, steps, title, desc, body) => ({ id, dur, steps, svg: '<svg class="scene" viewBox="13 0 534 ' + h + '" role="img" aria-labelledby="' + id + '-t ' + id + '-d"><title id="' + id + '-t">' + esc(title) + '</title><desc id="' + id + '-d">' + esc(desc) + '</desc>' + body + '</svg>' })

function airRow(y, r, h = 146) {
  return box(20, y, 520, h, 'card', 4) + '<rect x="20" y="' + y + '" width="6" height="' + h + '" class="bar"/>' + T(42, y + 32, r.when, 'red b', 17) + T(42, y + 78, r.title, 'serif b', 23) + T(42, y + 106, r.l1, '', 16) + T(42, y + 130, r.l2, '', 16)
}
const waltz = { when: '5:48 PM Dec 29, 2026', title: 'Emperor Waltz, Op. 437', l1: 'COMPOSER: Johann Strauss II', l2: 'CONDUCTOR: Georges Pretre · Vienna Philharmonic' }

export function addPiece() {
  const D = 9
  const swap = (d, t, label, cls) => '<g ' + a(t ? 'win' : 'fade', d, t || 0.3) + '>' + pill(250, 34, 84, label, cls) + '</g>'
  return scene('s-add', 470, D, [
    [0, 'Point at a piece. Three buttons appear on it.'],
    [2, 'Click Add. Play On, Wisconsin searches your music service for that recording.'],
    [4.4, 'The button turns green, and a note says which recording it added.'],
    [6.2, 'The track is in the playlist for that show and that day.'],
  ], 'Adding one piece', 'The pointer moves to the Emperor Waltz on the WPR Music playlist and clicks Add. The button says Added, and the track arrives in the show’s playlist.',
    airRow(24, waltz) +
    '<g ' + a('fade', 0.9, 0.3) + '>' + pill(250, 34, 84, 'Add', 'pill') + pill(340, 34, 92, 'Add hour', 'pill2') + pill(438, 34, 92, 'Add show', 'pill2') + '</g>' +
    swap(2.7, 1.7, 'Adding…', 'pill') + swap(4.4, 0, 'Added', 'pillg') +
    '<g ' + a('rise', 4.8, 0.5) + '>' + box(110, 186, 430, 92, 'note', 3) + '<rect x="110" y="186" width="7" height="92" class="noteb"/>' + T(134, 217, 'Added: Kaiser-Walzer, Op. 437,', 'b', 17) + T(134, 240, 'Georges Pretre, Vienna Philharmonic.', '', 17) + T(134, 264, 'Open the playlist on TIDAL', 'link b', 16) + '</g>' +
    '<g>' + box(20, 304, 520, 146, 'card', 12) + T(42, 338, 'WPR Drivetime Classics with Jason Heilman', 'b', 19) + T(42, 362, '2026-12-29 · on your own account', 'dim', 16) + '<path class="hair" d="M42 380H518"/></g>' +
    '<g ' + a('rise', 6.4, 0.8, '--y:-60px') + '><circle cx="58" cy="416" r="15" class="disc"/><circle cx="58" cy="416" r="4" class="hole"/>' + T(88, 411, 'Kaiser-Walzer, Op. 437', 'b', 18) + T(88, 433, 'Georges Prêtre, Wiener Philharmoniker', 'dim', 16) + '</g>' +
    pointer([[0.4, 470, 150], [1.6, 292, 58], [2.4, 292, 58, true], [5.4, 240, 262]], D))
}

export function addShow(show) {
  const D = 11, rows = show.rows
  const list = rows.map((r, i) => '<g transform="translate(0 ' + i * 46 + ')"><path class="hair" d="M40 45H520"/>' + T(40, 29, r.time, 'mono red', 15) + T(128, 29, r.title.length > 35 ? r.title.slice(0, 34) + '…' : r.title, 'serif', 18) + '</g>').join('')
  const id = 'scroll' + ++made
  const max = rows.length * 46 - 230
  css.push('@keyframes ' + id + '{0%{transform:translateY(0)}100%{transform:translateY(-' + max + 'px)}}')
  const ticks = rows.map((r, i) => '<rect x="' + (42 + i * 31.9) + '" y="372" width="26" height="12" rx="3" class="' + (r.n ? 'tick' : 'tickn') + ' a fade" style="--d:' + f(5 + i * 0.2) + 's;--t:.2s"/>').join('')
  return scene('s-show', 480, D, [
    [0, 'Click Add show on any piece from the broadcast.'],
    [2, 'The extension scrolls the list to read the whole show: ' + rows.length + ' pieces here.'],
    [4.8, 'It looks each piece up on your service.'],
    [8.4, 'You get the count, and a reason for every piece it left out.'],
  ], 'Adding a whole show', 'Play On, Wisconsin scrolls through ' + rows.length + ' pieces of Drivetime Classics, looks each one up, and reports ' + show.found + ' found.',
    '<defs><clipPath id="sc-clip"><rect x="20" y="84" width="520" height="230"/></clipPath></defs>' + box(20, 20, 520, 300, 'card', 12) + T(40, 56, 'Drivetime Classics', 'b', 20) + pill(428, 32, 96, 'Add show', 'pill2') +
    '<path class="hair" d="M20 84H540"/><g clip-path="url(#sc-clip)"><g transform="translate(0 84)"><g class="a cursor2" style="--d:2s;--t:2.6s;--k:' + id + '">' + list + '</g></g></g>' +
    box(20, 338, 520, 122, 'note', 3) + '<rect x="20" y="338" width="7" height="122" class="noteb"/>' + ticks +
    '<g ' + a('win', 2.1, 2.7) + '>' + T(42, 420, 'Reading the show from the page…', '', 18) + '</g><g ' + a('win', 4.8, 3.6) + '>' + T(42, 420, 'Looking up ' + rows.length + ' pieces on TIDAL…', '', 18) + '</g>' +
    '<g ' + a('fade', 8.4, 0.4) + '>' + T(42, 418, 'Found ' + show.found + ' of ' + rows.length + ' pieces on TIDAL.', 'b', 19) + T(42, 443, 'Added ' + show.tracks + ' tracks. Left out 3, each with a reason.', '', 17) + '</g>' +
    pointer([[0.3, 300, 200], [1.2, 476, 52], [1.6, 476, 52, true]], D))
}

function frame(y, h, addr) {
  return box(20, y, 520, h, 'card', 12) + '<path class="hair" d="M20 ' + (y + 44) + 'H540"/><circle cx="42" cy="' + (y + 22) + '" r="6" class="dot"/><circle cx="62" cy="' + (y + 22) + '" r="6" class="dot"/><circle cx="82" cy="' + (y + 22) + '" r="6" class="dot"/>' + box(104, y + 8, 420, 28, 'addr', 14) + T(120, y + 28, addr, 'mono', 15)
}

/** The Chrome Web Store, for most people. install() is for developers. */
export function store() {
  const D = 11
  const mini = (x, y, size, r) => box(x, y, size, size, 'icon', r) + '<svg x="' + (x + size * 0.09) + '" y="' + (y + size * 0.09) + '" width="' + f(size * 0.82) + '" height="' + f(size * 0.82) + '" viewBox="0 0 200 200"><path class="iconl" d="' + outline(200, 14) + '"/></svg>'
  return scene('s-store', 470, D, [
    [0, 'Open Play On, Wisconsin in the Chrome Web Store and click Add to Chrome.'],
    [2.8, 'Chrome asks if you’re sure. Click Add extension.'],
    [5.8, 'Play On, Wisconsin is installed. Chrome keeps it up to date from here.'],
    [7.2, 'To keep it in your toolbar, click the puzzle piece, then the pin.'],
  ], 'Adding Play On, Wisconsin to Chrome', 'On its page in the Chrome Web Store, Add to Chrome is clicked, then Add extension. The puzzle piece and the pin put its icon in the toolbar.',
    box(20, 20, 520, 430, 'card', 12) + '<path class="hair" d="M20 64H540"/><circle cx="42" cy="42" r="6" class="dot"/><circle cx="62" cy="42" r="6" class="dot"/><circle cx="82" cy="42" r="6" class="dot"/>' + box(104, 28, 318, 28, 'addr', 14) + T(120, 48, 'chromewebstore.google.com', 'mono', 15) +
    '<path class="off" d="M487 34h7a5 5 0 1 1 9 0h7v7a5 5 0 1 1 0 9v6h-23v-6a5 5 0 1 0 0-9z"/><g ' + a('fade', 9.5, 0.4) + '>' + mini(442, 29, 26, 6) + '</g>' +
    mini(42, 86, 66, 14) + T(126, 114, 'Play On, Wisconsin', 'b', 19) + T(126, 140, 'Free · Extension', 'dim', 16) +
    '<g ' + a('gone', 5.8, 0.3) + '>' + pill(366, 99, 152, 'Add to Chrome', 'pill') + '</g><g ' + a('fade', 6, 0.3) + '>' + pill(320, 99, 198, 'Remove from Chrome', 'pill2') + '</g>' +
    box(42, 176, 476, 252, 'card2', 10) + box(66, 206, 428, 192, 'card', 4) + '<rect x="66" y="206" width="6" height="192" class="bar"/>' + T(88, 240, waltz.when, 'red b', 17) + T(88, 280, waltz.title, 'serif b', 23) + T(88, 308, waltz.l1, '', 16) + pill(88, 336, 84, 'Add', 'pill') + pill(180, 336, 96, 'Add hour', 'pill2') + pill(284, 336, 98, 'Add show', 'pill2') +
    '<g ' + a('win', 2.8, 3) + '>' + box(130, 172, 390, 190, 'dark', 12) + T(156, 212, 'Add “Play On, Wisconsin”?', 'darkt b', 21) + T(156, 244, 'It can:', 'darkt', 16) + T(156, 270, '• Read your browsing history …', 'darkt', 16) + T(300, 325, 'Cancel', 'darkt b', 17, 'text-anchor="middle"') + pill(352, 299, 146, 'Add extension', 'pillw') + '</g>' +
    '<g ' + a('win', 7.9, 2) + '>' + box(262, 72, 264, 96, 'note', 8) + T(280, 100, 'Extensions', 'b', 17) + mini(280, 118, 28, 6) + T(320, 138, 'Play On, Wisconsin', '', 17) + '<path class="off" d="M488 116h16v3l-3 2v8l5 5v3h-8.500v9l-1.500 3l-1.500-3v-9h-8.500v-3l5-5v-8l-3-2z"/></g>' +
    pointer([[0.5, 300, 330], [1.6, 440, 122], [2.2, 440, 122, true], [4.8, 424, 322, true], [7.4, 498, 48, true], [9, 496, 134, true]], D))
}

export function install() {
  const D = 12
  return scene('s-install', 480, D, [
    [0, 'Get the code from GitHub, then run npm install and npm run build.'],
    [3.4, 'Open chrome://extensions and turn on Developer mode.'],
    [6.4, 'Click Load unpacked and choose the dist folder.'],
    [9, 'Play On, Wisconsin is in your toolbar.'],
  ], 'Installing Play On, Wisconsin from the code', 'A terminal builds the extension. In chrome://extensions, Developer mode is switched on, Load unpacked is clicked, and Play On, Wisconsin appears.',
    box(20, 20, 520, 140, 'term', 12) + '<g ' + a('fade', 0.3, 0.2) + '>' + T(42, 58, '$ npm install', 'termt', 18) + '</g><g ' + a('fade', 1.3, 0.2) + '>' + T(42, 92, '$ npm run build', 'termt', 18) + '</g><g ' + a('fade', 2.5, 0.2) + '>' + T(42, 126, '✓ built', 'termg', 18) + '</g>' +
    frame(180, 280, 'chrome://extensions') + T(42, 260, 'Extensions', 'b', 21) + T(384, 259, 'Developer mode', '', 16, 'text-anchor="end"') + box(398, 242, 48, 26, 'off', 13) + '<g ' + a('fade', 5, 0.3) + '>' + box(398, 242, 48, 26, 'on', 13) + '</g><g ' + a('move', 5, 0.3, '--x:-22px;--y:0px') + '><circle cx="433" cy="255" r="9" class="knob"/></g>' +
    '<g ' + a('fade', 5.3, 0.4) + '>' + pill(42, 280, 150, 'Load unpacked', 'pill2') + '</g>' +
    '<g ' + a('win', 7.4, 1.6) + '>' + box(210, 280, 200, 40, 'addr', 8) + T(226, 306, 'wisc-on / dist', 'mono', 16) + '</g>' +
    '<g ' + a('rise', 9.1, 0.6) + '>' + box(42, 338, 476, 104, 'card2', 10) + box(60, 356, 66, 66, 'icon', 14) + '<svg x="66" y="362" width="54" height="54" viewBox="0 0 200 200"><path class="iconl" d="' + outline(200, 14) + '"/></svg>' + T(146, 386, 'Play On, Wisconsin', 'b', 20) + T(146, 411, 'Add pieces from the WPR Music page', 'dim', 16) + '</g>' +
    pointer([[3.6, 200, 420], [4.8, 424, 256, true], [6.8, 116, 302, true], [8, 310, 302, true]], D))
}

export function tidal() {
  const D = 11
  return scene('s-tidal', 440, D, [
    [0, 'Click the extension’s icon, then Settings and login.'],
    [2.6, 'Leave the Client ID as it is, and click Log in to TIDAL.'],
    [5, 'Approve the login in the tab that opens. You type your password on TIDAL’s page, never in the extension.'],
    [8.2, 'Settings says Connected to TIDAL.'],
  ], 'Connecting TIDAL', 'In the extension’s settings, Log in to TIDAL is clicked, the login is approved in a TIDAL tab, and the settings page says Connected to TIDAL.',
    frame(20, 400, 'Play On, Wisconsin settings') + T(46, 106, 'Music service', 'b', 20) + pill(46, 120, 92, 'TIDAL', 'pill') + pill(148, 120, 98, 'Spotify', 'pill2') +
    T(46, 200, 'Client ID', 'b', 20) + box(46, 214, 330, 42, 'field', 6) + T(62, 241, 'Filled in for you', 'dim', 17) + T(46, 300, 'Connect', 'b', 20) +
    '<g ' + a('gone', 8.2, 0.3) + '>' + T(46, 328, 'Not connected to TIDAL.', '', 18) + pill(46, 344, 166, 'Log in to TIDAL', 'pill') + '</g><g ' + a('fade', 8.4, 0.4) + '>' + T(46, 328, 'Connected to TIDAL.', 'green b', 18) + pill(46, 344, 100, 'Log out', 'pill2') + '</g>' +
    '<g ' + a('win', 0.3, 2.3) + '><rect x="300" y="60" width="226" height="150" rx="3" class="note"/>' + T(320, 96, 'Play On, Wisconsin', 'b', 18) + T(320, 124, 'Not connected to TIDAL.', '', 15) + pill(316, 146, 194, 'Settings and login', 'pill2') + '</g>' +
    '<g ' + a('win', 4.9, 3.3) + '>' + box(120, 90, 390, 250, 'dark', 12) + T(150, 134, 'login.tidal.com', 'mono darkt', 16) + T(150, 184, 'Let wisc-on use your', 'darkt b', 21) + T(150, 212, 'TIDAL account?', 'darkt b', 21) + pill(150, 250, 150, 'Continue', 'pillw', 46) + '</g>' +
    pointer([[0.4, 480, 380], [1.6, 412, 168, true], [3.4, 128, 366], [4.2, 128, 366, true], [7, 226, 276, true]], D))
}

export function spotify() {
  const D = 13
  return scene('s-spotify', 556, D, [
    [0, 'In the extension’s settings choose Spotify, and copy the login address it shows.'],
    [3, 'At developer.spotify.com, create an app. Paste the address under Redirect URIs and tick Web API.'],
    [6.4, 'Under User Management, add the account you listen with.'],
    [8.4, 'Copy the app’s Client ID into the extension and click Save.'],
    [10.6, 'Click Log in to Spotify.'],
  ], 'Connecting Spotify', 'The login address is copied from the extension into a new Spotify developer app, and the app’s Client ID is copied back.',
    box(20, 20, 520, 206, 'card', 12) + T(42, 54, 'Play On, Wisconsin settings', 'b', 19) + pill(420, 32, 100, 'Spotify', 'pill') + T(42, 92, 'Your app’s login address', '', 16) + box(42, 102, 376, 38, 'field', 6) + T(54, 126, 'https://….chromiumapp.org/', 'mono', 15) + pill(430, 101, 90, 'Copy', 'pill2') +
    T(42, 170, 'Client ID', '', 16) + box(42, 178, 376, 38, 'field', 6) + '<g ' + a('fade', 9.3, 0.3) + '>' + T(54, 203, 'your app’s Client ID', 'mono', 15) + '</g>' + pill(430, 177, 90, 'Save', 'pill2') +
    box(20, 250, 520, 210, 'dark', 12) + T(42, 286, 'developer.spotify.com', 'mono darkt', 16) + T(42, 320, 'Redirect URIs', 'darkt', 16) + box(42, 330, 330, 36, 'darkf', 6) + '<g ' + a('fade', 4.4, 0.3) + '>' + T(54, 354, 'https://….chromiumapp.org/', 'mono darkt', 15) + '</g>' +
    box(392, 334, 26, 26, 'darkf', 5) + T(428, 353, 'Web API', 'darkt', 16) + '<path d="M397 347l6 7l11 -14" pathLength="1" ' + a('draw', 5.6, 0.3) + ' stroke="#5fd38a" stroke-width="3.4" fill="none"/>' +
    '<g ' + a('fade', 6.5, 0.4) + '>' + T(42, 400, 'User Management', 'darkt', 16) + T(42, 424, '+ the account you listen with', 'mono darkg', 15) + '</g><g ' + a('fade', 8.3, 0.4) + '>' + T(518, 400, 'Client ID', 'darkt', 16, 'text-anchor="end"') + pill(418, 412, 100, 'Copy', 'pillw', 36) + '</g>' +
    '<g ' + a('rise', 11, 0.5) + '>' + box(20, 474, 520, 70, 'note', 3) + '<rect x="20" y="474" width="7" height="70" class="noteb"/>' + T(46, 504, 'Connected to Spotify.', 'green b', 19) + T(46, 528, 'You’re ready to add music.', '', 16) + '</g>' +
    pointer([[0.6, 300, 180], [1.8, 474, 122, true], [4.1, 200, 348, true], [5.4, 405, 347, true], [8.7, 468, 430, true], [9.9, 474, 198, true]], D))
}

/** One row of the playlist, taken apart. */
export function rowParts() {
  const D = 10
  const n = (i, x, y, tx, ty) => '<g ' + a('fade', 0.5 + i * 1.3, 0.3) + '><path class="lead" d="M' + x + ' ' + y + 'L' + tx + ' ' + ty + '"/><circle cx="' + x + '" cy="' + y + '" r="16" class="num"/>' + T(x, y + 6, i + 1, 'numt b', 17, 'text-anchor="middle"') + '</g>'
  return scene('s-row', 440, D, [
    [0, 'Air time. The date names the playlist. The minutes until the next piece say how long this one had.'],
    [1.6, 'The show. Each one gets its own playlist.'],
    [2.9, 'The title: the work, its number and key, and the movement if only one aired.'],
    [4.2, 'The composer. A row with one is treated as a work; a row without one is a song.'],
    [5.5, 'The orchestra, the conductor and the soloists. This is what tells one recording from hundreds.'],
    [6.8, 'The album, which settles it when the performers can’t.'],
  ], 'What the extension reads in a row', 'A row from the WPR Music playlist with its air time, show, title, composer, performers and album numbered one to six.',
    box(70, 70, 420, 300, 'card', 6) + '<rect x="70" y="70" width="8" height="300" class="bar"/>' + T(100, 108, '4:52 PM Dec 29, 2026', 'red b', 18) + T(100, 136, 'Drivetime Classics with Jason Heilman', 'dim i', 17) + T(100, 176, 'Piano Concerto No. 1 in', 'serif b', 24) + T(100, 204, 'b flat minor, Op. 23: III', 'serif b', 24) +
    T(100, 244, 'COMPOSER: Peter Ilyich Tchaikovsky', '', 16) + T(100, 272, 'ENSEMBLES: Chicago Symphony Orch.', '', 16) + T(100, 298, 'CONDUCTOR: Daniel Barenboim', '', 16) + T(100, 324, 'SOLOISTS: Lang Lang, piano', '', 16) + T(100, 352, 'ALBUM: First Piano Concertos', '', 16) +
    n(0, 30, 102, 92, 102) + n(1, 530, 131, 408, 131) + n(2, 30, 190, 92, 190) + n(3, 530, 239, 384, 239) + n(4, 30, 296, 92, 292) + n(5, 530, 347, 332, 347))
}

/** From the page to the playlist. */
export function signal() {
  const D = 11
  const node = (i, y, name, line) => '<g ' + a('fade', 0.2 + i * 2, 0.4) + '>' + box(110, y, 420, 76, 'card', 12) + T(134, y + 32, name, 'b', 20) + T(134, y + 58, line, 'dim', 16) + '<circle cx="56" cy="' + (y + 38) + '" r="24" class="num"/>' + T(56, y + 45, i + 1, 'numt b', 20, 'text-anchor="middle"') + '</g>'
  const wire = (i, y) => '<path class="wire a draw" pathLength="1" style="--d:' + (1.2 + i * 2) + 's;--t:.9s" d="M56 ' + (y + 64) + 'V' + (y + 86) + '"/>'
  const ys = [16, 114, 212, 310, 408]
  return scene('s-signal', 500, D, [
    [0, 'The page. WPR’s playlist is a frame inside wpr.org. The script runs only in that frame.'],
    [2.2, 'The reader. It takes the rows apart by their labels, scrolling when you add a whole show.'],
    [4.2, 'The search. It asks the service you chose for the piece, and asks again another way if it has to.'],
    [6.2, 'The matcher. It checks work, movements, performers, album and length. When it isn’t sure, it stops.'],
    [8.2, 'The playlist. It makes the day’s playlist if there isn’t one, and skips what is already in it.'],
  ], 'How a piece gets from the page to your playlist', 'Five steps, from top to bottom: the page, the reader, the search, the matcher and the playlist.',
    node(0, ys[0], 'The page', 'The WPR Music playlist') + node(1, ys[1], 'The reader', 'Title, composer, performers, album') + node(2, ys[2], 'The search', 'TIDAL or Spotify, whichever you chose') + node(3, ys[3], 'The matcher', 'The right recording, or nothing') + node(4, ys[4], 'The playlist', 'One per show, per day') + ys.slice(0, 4).map((y, i) => wire(i, y)).join(''))
}

/** The card in the hero: four pieces from one broadcast land in a playlist. */
export function heroCard(tracks) {
  return '<svg class="scene herocard" viewBox="0 0 460 440" role="img" aria-labelledby="hc-t"><title id="hc-t">A playlist filling with pieces from Drivetime Classics on December 29, 2026</title>' + box(10, 10, 440, 420, 'card shade', 18) + T(36, 50, 'WPR Drivetime Classics', 'serif b', 25) + T(36, 78, 'with Jason Heilman · 2026-12-29', 'dim', 17) + '<path class="hair" d="M36 98H424"/>' +
    tracks.map((t, i) => '<g ' + a('rise', 1.6 + i * 0.75, 0.8, '--x:60px;--y:-120px') + '><circle cx="56" cy="' + (134 + i * 62) + '" r="18" class="disc d' + i + '"/><circle cx="56" cy="' + (134 + i * 62) + '" r="5" class="hole"/>' + T(88, 129 + i * 62, t[0], 'b', 18) + T(88, 151 + i * 62, t[1], 'dim', 16) + '</g>').join('') +
    '<path class="hair" d="M36 410H424"/></svg>'
}

/** A broadcast day as a record: one arc per piece, noon at the bottom. */
export function record(day, shows) {
  const C = 360
  const pt = (min, r) => { const t = (min / 1440) * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(t), C + r * Math.sin(t)] }
  const arc = (from, to, r0, r1) => { const g = Math.min(0.9, (to - from) * 0.12); const [a0, a1] = [from + g, to - g]; const big = a1 - a0 > 720 ? 1 : 0; return 'M' + pt(a0, r1).map(f).join(' ') + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 1 ' + pt(a1, r1).map(f).join(' ') + 'L' + pt(a1, r0).map(f).join(' ') + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + pt(a0, r0).map(f).join(' ') + 'z' }
  let out = '<circle cx="360" cy="360" r="352" class="vinyl"/>'
  for (let r = 150; r < 345; r += 9) out += '<circle cx="360" cy="360" r="' + r + '" class="groove"/>'
  day.forEach((p, i) => {
    const end = i < day.length - 1 ? day[i + 1].at : p.at + 25
    const lane = shows.indexOf(p.show)
    out += '<path class="seg s' + lane + ' a fade" style="--d:' + f(0.3 + i * 0.03) + 's;--t:.4s" data-i="' + i + '" d="' + arc(p.at, end, 214, 330) + '"/>'
  })
  for (let hr = 0; hr < 24; hr += 3) { const [x, y] = pt(hr * 60, 186); out += T(f(x), f(y + 6), hr === 0 ? '12 AM' : hr === 12 ? '12 PM' : hr > 12 ? hr - 12 + ' PM' : hr + ' AM', 'hr', 16, 'text-anchor="middle"') }
  out += '<circle cx="360" cy="360" r="146" class="label"/><g transform="translate(250 246)"><path class="labelo" d="' + outline(220, 14) + '"/></g><circle cx="360" cy="360" r="9" class="spindle"/>'
  out += '<g class="needle"><path d="M360 360L360 26"/><circle cx="360" cy="26" r="9"/></g>'
  return '<svg class="record" viewBox="0 0 720 720" role="img" aria-labelledby="rec-t rec-d"><title id="rec-t">One day on WPR Music as a record</title><desc id="rec-d">' + day.length + ' pieces that aired on December 29, 2026, drawn around a 24-hour dial and coloured by show.</desc>' + out + '</svg>'
}
