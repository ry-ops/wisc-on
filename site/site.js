// The page's own script. Everything reads without it: pictures show their final
// frame, and the lists behind the interactive parts are in the HTML.
(() => {
  const d = document, root = d.documentElement
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const save = (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} }
  const still = () => reduce || root.classList.contains('still')

  const theme = d.querySelector('.toggle')
  const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  theme.setAttribute('aria-pressed', String(dark()))
  theme.addEventListener('click', () => {
    root.dataset.theme = dark() ? 'light' : 'dark'
    save('theme', root.dataset.theme)
    theme.setAttribute('aria-pressed', String(dark()))
  })

  // ── Pictures ──────────────────────────────────────────────────────────────
  // A picture moves only while it has .play. Its clock is its CSS animations'.
  const figs = [...d.querySelectorAll('[data-scene]')]
  const anims = fig => fig.getAnimations({ subtree: true })
  const steps = fig => [...d.querySelectorAll('[data-for="' + fig.id + '"] button[data-t]')]
  const mark = (fig, k) => steps(fig).forEach((b, i) => i === k ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))
  const follow = fig => {
    const bs = steps(fig), dur = +fig.dataset.dur, run = fig._run = (fig._run || 0) + 1, t0 = performance.now()
    if (!bs.length) return
    const tick = () => {
      if (fig._run !== run) return
      const t = (performance.now() - t0) / 1000
      if (t >= dur) { mark(fig, -1); return }
      let k = 0
      bs.forEach((b, i) => { if (t >= +b.dataset.t) k = i })
      mark(fig, k)
      requestAnimationFrame(tick)
    }
    tick()
  }
  // A picture starts over a few seconds after it ends, if it's on screen, and
  // waits if it isn't. A landscape never ends: its CSS keeps it moving.
  const HOLD = 3500
  const again = (fig, run) => {
    if (fig._run !== run || still()) return
    if (fig._seen) play(fig)
    else fig._due = true
  }
  const play = fig => {
    fig._due = false
    fig._run = (fig._run || 0) + 1
    fig.classList.remove('play')
    void fig.offsetWidth
    fig.classList.add('play')
    follow(fig)
    const run = fig._run, end = Math.max(0, ...anims(fig).map(a => a.effect.getComputedTiming().endTime))
    if (end && end < Infinity) setTimeout(() => again(fig, run), end + HOLD)
  }
  const stop = fig => { fig._due = false; fig._run = (fig._run || 0) + 1; fig.classList.remove('play'); mark(fig, -1) }
  const seek = (fig, t) => {
    fig._due = false
    fig._run = (fig._run || 0) + 1
    fig.classList.add('play')
    anims(fig).forEach(a => { a.pause(); a.currentTime = t * 1000 })
  }
  figs.forEach(fig => {
    const bs = steps(fig)
    bs.forEach((b, i) => {
      b.addEventListener('click', () => {
        seek(fig, i === bs.length - 1 ? +fig.dataset.dur : +bs[i + 1].dataset.t - 0.25)
        mark(fig, i)
      })
      b.addEventListener('keydown', e => {
        const j = i + ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key] || 0)
        if (j === i || !bs[j]) return
        e.preventDefault()
        bs[j].focus()
        bs[j].click()
      })
    })
  })
  d.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => {
    const fig = d.getElementById(b.dataset.play)
    if (still()) { stop(fig); return }
    play(fig)
  }))
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      const fig = e.target
      fig._seen = e.isIntersecting
      fig.classList.toggle('away', !fig._seen)
      // A step clicked before the picture first played wins.
      if (fig._seen && !still() && (!fig._run || fig._due)) play(fig)
    }), { threshold: 0.3 })
    figs.forEach(f => io.observe(f))
  }
  const motion = d.querySelector('.motion')
  const sync = () => {
    const off = root.classList.contains('still')
    motion.setAttribute('aria-pressed', String(off))
    motion.textContent = off ? 'Play motion' : 'Pause motion'
  }
  motion.addEventListener('click', () => {
    root.classList.toggle('still')
    save('motion', root.classList.contains('still') ? 'off' : 'on')
    figs.forEach(fig => { if (still()) stop(fig); else if (fig._seen) play(fig); else fig._due = true })
    sync()
  })
  sync()
  addEventListener('beforeprint', () => figs.forEach(stop))

  // ── The map: a dot that drives to whichever stop is on screen ─────────────
  const stops = [...d.querySelectorAll('[data-stop]')]
  const maps = [...d.querySelectorAll('.mm')]
  const nav = [...d.querySelectorAll('.top nav a')]
  const where = i => {
    maps.forEach(m => {
      const c = m.querySelector('[data-i="' + i + '"]')
      m.querySelector('.mm-dot').style.transform = 'translate(' + c.getAttribute('cx') + 'px,' + c.getAttribute('cy') + 'px)'
      const name = m.querySelector('.mm-name')
      if (name) name.textContent = stops[i].dataset.stop
    })
    nav.forEach(a => a.getAttribute('href') === '#' + stops[i].id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))
  }
  if (stops.length && maps.length) {
    let last = -1, due = false
    const look = () => {
      due = false
      let k = 0
      stops.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.55) k = i })
      if (k !== last) where(last = k)
    }
    addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(look) } }, { passive: true })
    look()
  }

  // ── The record ────────────────────────────────────────────────────────────
  const rec = d.querySelector('.day')
  if (rec) {
    // Someone using the record shouldn't have it start over under them.
    const fig = rec.querySelector('[data-scene]')
    for (const kind of ['input', 'click']) rec.addEventListener(kind, () => stop(fig))
    const day = JSON.parse(d.getElementById('day-data').textContent)
    const range = rec.querySelector('input[type=range]'), needle = rec.querySelector('.needle')
    const segs = [...rec.querySelectorAll('.seg')]
    const put = (c, v) => { const el = rec.querySelector(c); el.textContent = v || ''; el.hidden = !v }
    const clock = m => { const h = Math.floor(m / 60); return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM') }
    const show = min => {
      let i = 0
      day.forEach((p, j) => { if (p.at <= min) i = j })
      const p = day[i]
      segs.forEach((s, j) => s.classList.toggle('now', j === i))
      needle.style.transform = 'rotate(' + min / 4 + 'deg)'
      range.value = min
      range.setAttribute('aria-valuetext', clock(p.at) + ', ' + p.title)
      put('.d-time', clock(p.at))
      put('.d-title', p.title)
      put('.d-by', p.composer)
      put('.d-perf', p.perf)
      put('.d-show', p.show)
    }
    range.addEventListener('input', () => show(+range.value))
    segs.forEach((s, i) => s.addEventListener('click', () => show(Math.min(1439, day[i].at + 1))))
    rec.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
      const p = day.reduce((k, x, j) => (x.at <= +range.value ? j : k), 0) + +b.dataset.go
      if (day[p]) show(day[p].at)
    }))
    show(+range.value)
  }

  // ── Copy, stars, share ────────────────────────────────────────────────────
  const copy = (b, text) => navigator.clipboard.writeText(text).then(() => {
    const was = b.textContent
    b.textContent = 'Copied'
    setTimeout(() => { b.textContent = was }, 1600)
  })
  if (navigator.clipboard) d.querySelectorAll('[data-copy]').forEach(b => { b.hidden = false; b.addEventListener('click', () => copy(b, b.dataset.copy)) })
  if (navigator.share) d.querySelectorAll('.native').forEach(b => { b.hidden = false; b.addEventListener('click', () => navigator.share({ title: d.title, url: b.dataset.url }).catch(() => {})) })

  const stars = [...d.querySelectorAll('[data-stars]')]
  if (stars.length) {
    const repo = stars[0].dataset.stars, key = 'stars:' + repo
    const put = n => stars.forEach(s => { s.textContent = n.toLocaleString('en-US'); s.setAttribute('aria-label', n + (n === 1 ? ' star' : ' stars')) })
    let had = null
    try { had = JSON.parse(localStorage.getItem(key)) } catch (e) {}
    if (had) put(had.n)
    if (!had || Date.now() - had.t > 36e5) fetch('https://api.github.com/repos/' + repo).then(r => r.ok ? r.json() : Promise.reject()).then(j => { put(j.stargazers_count); save(key, JSON.stringify({ n: j.stargazers_count, t: Date.now() })) }).catch(() => { if (!had) root.classList.add('nostars') })
  }
})()
