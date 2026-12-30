// Builds the site twice and checks it against the repository.
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { JSDOM } from 'jsdom'
import { EVENING, FAQ, SITE, build } from './build.mjs'
import { PIECES, match, readTitle } from './demo-data.ts'
import { OUT, draw } from './readme.mjs'

const root = new URL('..', import.meta.url).pathname
let out, html, doc, css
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
  it('keeps descriptions short enough to show whole', () => {
    for (const p of ['index.html', 'privacy/index.html']) expect(new JSDOM(page(p)).window.document.querySelector('meta[name=description]').content.length).toBeLessThanOrEqual(160)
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
    for (const p of ['index.html', 'privacy/index.html', '404.html']) {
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
    for (const p of ['index.html', 'privacy/index.html', '404.html']) {
      const d = new JSDOM(page(p)).window.document
      expect(d.querySelectorAll('iframe,img[src^=http],script[src^=http],link[rel=stylesheet]')).toHaveLength(0)
      const csp = d.querySelector('meta[http-equiv]').content
      const inline = [...d.querySelectorAll('script:not([src]):not([type])')]
      expect(inline).toHaveLength(1)
      expect(csp).toContain(createHash('sha256').update(inline[0].textContent).digest('base64'))
      expect(csp).toContain('connect-src https://api.github.com;')
    }
  })
  it('plays each picture once', () => {
    expect(css).not.toMatch(/infinite/)
    expect(html).not.toMatch(/repeatCount/)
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
