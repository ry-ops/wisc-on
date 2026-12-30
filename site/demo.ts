// The two things to play with: the matcher and the title reader. Both are the
// extension's own code, bundled from src/shared by build.mjs.
import { PIECES, match, readTitle, verdict } from './demo-data.ts'

const box = document.querySelector<HTMLElement>('.matcher')
if (box) {
  const picks = [...box.querySelectorAll<HTMLInputElement>('input[name=piece]')]
  const run = async (): Promise<void> => {
    const id = picks.find((p) => p.checked)?.value
    for (const panel of box.querySelectorAll<HTMLElement>('[data-piece]')) panel.hidden = panel.dataset.piece !== id
    const piece = PIECES.find((p) => p.id === id)
    const panel = box.querySelector<HTMLElement>('[data-piece="' + id + '"]')
    if (!piece || !panel) return
    const on = [...panel.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].filter((c) => c.checked).map((c) => c.value)
    const m = await match(piece, on)
    const got = new Set(m.ok ? m.tracks.map((t) => t.id) : [])
    for (const li of panel.querySelectorAll<HTMLElement>('[data-track]')) li.classList.toggle('got', got.has(li.dataset.track ?? ''))
    for (const a of panel.querySelectorAll<HTMLElement>('.album')) a.classList.toggle('off', !a.querySelector<HTMLInputElement>('input')?.checked)
    const out = panel.querySelector<HTMLElement>('.verdict')
    if (out) { out.textContent = verdict(m); out.classList.toggle('no', !m.ok) }
  }
  box.addEventListener('change', () => void run())
  void run()
}

const input = document.querySelector<HTMLInputElement>('#title-in')
const out = document.querySelector<HTMLElement>('#title-out')
if (input && out) {
  const show = (): void => {
    const rows = input.value.trim() ? readTitle(input.value) : []
    out.replaceChildren(...rows.map(([k, v]) => {
      const div = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd')
      dt.textContent = k
      dd.textContent = v
      div.append(dt, dd)
      return div
    }))
  }
  input.addEventListener('input', show)
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-title]')) b.addEventListener('click', () => { input.value = b.dataset.title ?? ''; show() })
}
