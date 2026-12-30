// Builds the site twice and checks it against the repository.
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { JSDOM } from 'jsdom'
import { EVENING, FAQ, GUIDES, SITE, build } from './build.mjs'
import { PIECES, match, readTitle } from './demo-data.ts'
import { OUT, draw } from './readme.mjs'

const root = new URL('..', import.meta.url).pathname
let out, html, doc, css
const PAGES = ['index.html', 'privacy/index.html', ...GUIDES().map((g) => g.path + 'index.html')]
const page = (p) => readFileSync(join(out, p), 'utf8')
const files = (d, at = '') => readdirSync(join(d, at)).flatMap((f) => (statSync(join(d, at, f)).isDirectory() ? files(d, join(at, f)) : [join(at, f)]))

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'wisc-on-'))
  await build(out)
  html = page('index.html')
  doc = new JSDOM(html).window.document
  css = readFileSync(join(root, 'site/site.css'), 'utf8')
}, 60_000)

describe('the build', () => {
  it('comes out the same twice', async () => {
    const two = mkdtempSync(join(tmpdir(), 'wisc-on-'))
    await build(two)
    expect(files(two)).toEqual(files(out))
    for (const f of files(out)) expect(readFileSync(join(two, f)).equals(readFileSync(join(out, f))), f).toBe(true)
  }, 60_000)

  it('writes everything a site needs', () => {
    for (const f of ['404.html', 'privacy/index.html', 'llms.txt', 'llms-full.txt', 'wisc-on.json', 'robots.txt', 'sitemap.xml', 'site.webmanifest', '.nojekyll', 'og.png', 'icon.svg']) expect(existsSync(join(out, f)), f).toBe(true)
    expect(html.length).toBeLessThan(420_000)
  })
})

describe('what the page says', () => {
  it('uses the evening that was really tested', () => {
    expect(EVENING).toEqual({ pieces: 15, found: 12, tracks: 18 })
  })
  it('shows every FAQ answer it gives to search engines', () => {
    const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)
    const faq = ld['@graph'].find((n) => n['@type'] === 'FAQPage').mainEntity
    const shown = doc.querySelector('#faq').textContent
    expect(faq).toHaveLength(FAQ.length)
    for (const q of faq) expect(shown).toContain(q.acceptedAnswer.text)
    for (const how of ld['@graph'].filter((n) => n['@type'] === 'HowTo')) for (const s of how.step) expect(doc.body.textContent).toContain(s.text)
  })
  it('lists the shows it works with, and links the playlist the extension runs on', () => {
    const shows = doc.querySelector('#shows')
    expect(shows.querySelectorAll('tbody tr')).toHaveLength(18)
    expect(shows.querySelector('.btn').href).toBe('https://www.wpr.org/music/wpr-music-network-playlists')
    for (const a of shows.querySelectorAll('th a')) expect(a.href).toMatch(/^https:\/\/www\.wpr\.org\/shows\/[a-z-]+$/)
  })
  it('says "I", claims no licence, and says whose project it is', () => {
    const clone = doc.body.cloneNode(true)
    // Music titles say what they like: "Let Us Garlands Bring" aired that day.
    clone.querySelectorAll('script,style,#day table').forEach((n) => n.remove())
    const text = clone.textContent
    expect(text).not.toMatch(/\b([Ww]e|[Oo]ur|[Uu]s)\b/)
    if (!existsSync(join(root, 'LICENSE'))) expect(text).not.toMatch(/open.source|MIT licen/i)
    for (const p of ['index.html', 'privacy/index.html', 'llms.txt']) expect(page(p)).toContain('not affiliated with or endorsed by Wisconsin Public Radio')
  })
  it('sends people to the Chrome Web Store, and never says it is in review', () => {
    const store = 'https://chromewebstore.google.com/detail/wisc-on/ookaaacholchidhphlbpaffmphhfljgc'
    for (const s of ['.hero .cta a.on', '#tutorials .cta a.on', 'footer nav a']) expect(doc.querySelector(s).href, s).toBe(store)
    for (const g of GUIDES()) expect(new JSDOM(page(g.path + 'index.html')).window.document.querySelector('.cta a.on').href, g.path).toBe(store)
    expect(page('llms.txt')).toContain(store)
    for (const p of [...PAGES, 'llms.txt', 'llms-full.txt']) expect(page(p), p).not.toMatch(/in review|once it's approved/i)
  })
  it('says what the store copy lacks for as long as the README does, and no longer', () => {
    const readme = readFileSync(join(root, 'README.md'), 'utf8')
    const [, next] = readme.match(/\n### Coming in (\d+\.\d+\.\d+)\n/) ?? []
    const [, now] = readme.match(/The store has version (\d+\.\d+\.\d+)\./)
    expect(JSON.parse(page('wisc-on.json')).version).toBe(now)
    expect(next).not.toBe(now)
    expect(doc.querySelector('.next h3')?.textContent).toBe(next && 'Coming in ' + next)
    // Take the section out and these sentences have to go with it.
    if (!next) expect(readme).not.toMatch(/calls it Wisc On/)
  })
  it('uses the old name only to say that it was the old name', () => {
    for (const p of [...PAGES, '404.html', 'llms.txt']) for (const [said] of page(p).matchAll(/[^.!?>"]*Wisc On[^.!?<"]*/g)) expect(said, p).toMatch(/^Wisc On$|calls it Wisc On|used to be called|the same as Wisc On|was its first name|Wisc On becomes/)
  })
  it('gives the setup guides the login address the store copy has', () => {
    for (const p of ['docs/setup-tidal.md', 'docs/setup-spotify.md']) expect(readFileSync(join(root, p), 'utf8'), p).toContain('https://ookaaacholchidhphlbpaffmphhfljgc.chromiumapp.org/')
  })
  it('keeps descriptions short enough to show whole', () => {
    for (const p of PAGES) expect(new JSDOM(page(p)).window.document.querySelector('meta[name=description]').content.length).toBeLessThanOrEqual(160)
  })
})

describe('the demos', () => {
  const run = async (id, on) => { const m = await match(PIECES.find((p) => p.id === id), on); return m.ok ? m.tracks.map((t) => t.id) : m.reason }
  it('run the real matcher', async () => {
    expect(await run('waltz', ['w1', 'w2'])).toEqual(['w1-1'])
    expect(await run('waltz', ['w2'])).toBe('other-recording')
    expect(await run('brandenburg', ['b1', 'b2'])).toHaveLength(4)
    expect(await run('tchaikovsky', ['t1', 't2'])).toEqual(['t1-3'])
    expect(await run('dolly', ['d1'])).toBe('excerpts')
    expect(await run('waltz', [])).toBe('not-found')
  })
  it('read a title', () => {
    expect(Object.fromEntries(readTitle('Piano Concerto No. 1 in b flat minor, Op. 23: III'))).toMatchObject({ Number: 'No. 1', Key: 'B flat minor', Catalogue: 'Op. 23', Movement: '3' })
  })
})

describe('markup', () => {
  it('has one h1, no repeated ids, and no dead anchors', () => {
    for (const p of [...PAGES, '404.html']) {
      const d = new JSDOM(page(p)).window.document
      expect(d.querySelectorAll('h1'), p).toHaveLength(1)
      const ids = [...d.querySelectorAll('[id]')].map((e) => e.id)
      expect(ids.filter((x, i) => ids.indexOf(x) !== i), p).toEqual([])
      for (const a of d.querySelectorAll('a[href^="#"]')) expect(ids, p).toContain(a.getAttribute('href').slice(1))
      for (const a of d.querySelectorAll('[data-for],[data-play]')) expect(ids).toContain(a.dataset.for ?? a.dataset.play)
    }
  })
  it('names or hides every picture', () => {
    for (const s of doc.querySelectorAll('svg')) {
      if (s.parentElement.closest('svg') || s.closest('[aria-hidden=true]') || s.getAttribute('aria-hidden') === 'true') continue
      expect(s.getAttribute('role')).toBe('img')
      for (const id of s.getAttribute('aria-labelledby').split(' ')) expect(doc.getElementById(id)?.textContent, id).toBeTruthy()
    }
  })
  it('loads nothing from anyone else', () => {
    for (const p of [...PAGES, '404.html']) {
      const d = new JSDOM(page(p)).window.document
      expect(d.querySelectorAll('iframe,img[src^=http],script[src^=http],link[rel=stylesheet]')).toHaveLength(0)
      const csp = d.querySelector('meta[http-equiv]').content
      const inline = [...d.querySelectorAll('script:not([src]):not([type])')]
      expect(inline).toHaveLength(1)
      expect(csp).toContain(createHash('sha256').update(inline[0].textContent).digest('base64'))
      expect(csp).toContain('connect-src https://api.github.com;')
    }
  })
  it('repeats only while a picture is playing and on screen', () => {
    for (const rule of css.match(/[^{}]*\{[^{}]*infinite[^{}]*\}/g)) expect(rule).toMatch(/\.play \.landart/)
    expect(css).toContain('.play.away .landart .a{animation-play-state:paused}')
    expect(html).not.toMatch(/repeatCount/)
  })
})

describe('the hero', () => {
  it('leaves room under its buttons for the tallest pine, and stops the rings before the headline', () => {
    const pines = doc.querySelector('.hero .near').getAttribute('d').split('M').slice(1).map((p) => 790 - parseFloat(p.split(' ')[1]))
    const [, least, share, more] = css.match(/\.hero \.wrap\{[^}]*padding-bottom:max\((\d+)px,calc\(([\d.]+)vw \+ (\d+)px\)\)/).map(Number)
    for (const width of [1001, 1280, 1440, 1920, 2560]) expect(Math.max(least, (share / 100) * width + more), width).toBeGreaterThan(Math.max(...pines) * (width / 1440) + 20)
    const shown = [...doc.querySelectorAll('.hero .rings circle')].slice(0, 5).map((c) => +c.getAttribute('r'))
    expect(Math.max(...shown, +css.match(/ringing-hero\{.*?r:(\d+)px\}\}/)[1])).toBeLessThan(390)
  })
})

describe('the lighthouse', () => {
  it('shines at night only', () => {
    expect(css).toMatch(/\.beam path\{fill:light-dark\(#0000,#\w{6}\)/)
    expect(css).toMatch(/\.lamp\{fill:light-dark\(#8fb0ba,#ffd768\)\}/)
  })
  it('sends its beam past the edge of the picture at every angle', () => {
    const [x, y, end] = doc.querySelector('.door .beam path').getAttribute('d').match(/^M(\d+) (\d+)L(\d+) /).slice(1).map(Number)
    const [, , w, h] = doc.querySelector('.door').getAttribute('viewBox').split(' ').map(Number)
    expect(css).toContain('.a.sweep{transform-origin:' + x + 'px ' + y + 'px}')
    expect(end - x).toBeGreaterThan(Math.hypot(w - x, h - y))
  })
})

describe('colour', () => {
  const lum = (hex) => { const h = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex; const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const pair = (block, name) => { const m = block.match(new RegExp('--' + name + ':(?:light-dark\\((#\\w+),(#\\w+)\\)|(#\\w+))')); return m && (m[3] ? [m[3], m[3]] : [m[1], m[2]]) }
  it('keeps text at 4.5:1 or better on every ground, day and night', () => {
    const base = css.match(/:root\{[\s\S]*?\n\}/)[0]
    for (const stop of ['madison', 'door', 'milwaukee', 'driftless', 'northwoods', 'apostles']) {
      const block = css.match(new RegExp('\\.s-' + stop + '\\{.*'))[0]
      for (const mode of [0, 1]) {
        const deepHead = stop === 'northwoods', deepGround = deepHead || stop === 'milwaukee'
        const say = (n, deep) => pair(base, n)[deep ? 1 : mode]
        for (const ink of ['ink', 'ink2']) expect(ratio(say(ink, deepHead), pair(block, 'sky1')[mode]), stop + ' sky ' + ink).toBeGreaterThanOrEqual(4.5)
        const floor = (pair(block, 'floor') ?? pair(base, 'floor'))[mode]
        for (const ink of ['ink', 'ink2', 'dim', 'pine', 'ok', 'red']) for (const ground of [floor, say('card', deepGround), say('card2', deepGround)]) expect(ratio(say(ink, deepGround), ground), [stop, mode, ink, ground].join(' ')).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

it('points its addresses at the real site', () => {
  expect(page('sitemap.xml')).toContain('<loc>' + SITE + '</loc>')
  expect(doc.querySelector('link[rel=canonical]').href).toBe(SITE)
})

describe('search', () => {
  const dom = (p) => new JSDOM(page(p)).window.document
  const graph = (d) => JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent)['@graph']
  it('gives every page its own title, description and address, all in the sitemap', () => {
    const seen = PAGES.map((p) => {
      const d = dom(p), url = SITE + p.replace('index.html', '')
      expect(d.title.length, d.title).toBeLessThanOrEqual(60)
      expect(d.querySelector('link[rel=canonical]').href).toBe(url)
      expect(page('sitemap.xml')).toContain('<loc>' + url + '</loc>')
      return [d.title, d.querySelector('meta[name=description]').content]
    })
    for (const i of [0, 1]) expect(new Set(seen.map((s) => s[i])).size).toBe(PAGES.length)
  })
  it('shows every step it gives to search engines, and links only to pages that exist', () => {
    for (const g of GUIDES()) {
      const d = dom(g.path + 'index.html')
      for (const how of graph(d).filter((n) => n['@type'] === 'HowTo')) for (const s of how.step) expect(d.body.textContent).toContain(s.text)
      for (const a of d.querySelectorAll('a[href^="../"]')) {
        const [path, id] = a.getAttribute('href').slice(3).split('#')
        const to = path === '' || path.endsWith('/') ? path + 'index.html' : path
        expect(existsSync(join(out, to)), a.outerHTML).toBe(true)
        if (id) expect(dom(to).getElementById(id), a.outerHTML).toBeTruthy()
      }
    }
  })
  it('answers the README’s questions in the README’s words', () => {
    const readme = readFileSync(join(root, 'README.md'), 'utf8')
    const asked = readme.split('\n## Questions\n')[1].split('\n## ')[0].match(/^### .+$/gm).map((q) => q.slice(4))
    expect(asked.length).toBeGreaterThan(4)
    expect(FAQ.map(([q]) => q)).toEqual(expect.arrayContaining(asked))
  })
  it('counts shows and pieces the same everywhere', () => {
    const { works } = JSON.parse(readFileSync(join(root, 'site/data/shows.json'), 'utf8'))
    const readme = readFileSync(join(root, 'README.md'), 'utf8')
    expect(works).toHaveLength(13)
    expect(readme).toContain('Thirteen WPR Music shows')
    for (const s of works.filter((w) => w.tried)) expect(readme).toContain(s.tried.found + ' of ' + s.tried.pieces)
    expect(works.find((w) => w.name.startsWith('Drivetime')).tried).toMatchObject({ pieces: EVENING.pieces, found: EVENING.found })
  })
})

describe('the README pictures', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8')
  const names = [...new Set(draw().map(([n]) => n.replace(/-(light|dark)\.svg$/, '')))]
  it('are the ones site/readme.mjs draws (npm run readme)', () => {
    for (const [name, svg] of draw()) expect(readFileSync(join(OUT, name), 'utf8') === svg, name).toBe(true)
  })
  it('are all shown, in both themes, and described', () => {
    for (const n of names) expect(readme).toMatch(new RegExp('srcset="docs/readme/' + n + '-dark\\.svg"><img src="docs/readme/' + n + '-light\\.svg" width="100%" alt="[^"]{30,}"'))
  })
  it('are well formed, load nothing, and can hold still', () => {
    for (const [name, svg] of draw()) {
      const d = new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document
      expect(d.documentElement.localName, name).toBe('svg')
      expect(svg, name).toContain('prefers-reduced-motion:reduce')
      expect(svg.replace('http://www.w3.org/2000/svg', ''), name).not.toMatch(/https?:|<script|light-dark/)
    }
  })
})
