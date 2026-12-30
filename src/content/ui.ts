// Buttons on each row, and a notice near where you clicked.
//
// Titles and error messages come from the page and the network, so everything
// is built from text nodes. Nothing here is ever parsed as HTML.

import { BRAND } from '../shared/brand.ts'

const CSS = `
[data-wiscon-row="static"] { position: relative !important; }
.wiscon-bar {
  position: absolute; top: 8px; right: 8px; z-index: 5;
  display: flex; gap: 4px;
  opacity: 0; pointer-events: none;
  transition: opacity .12s ease;
}
[data-wiscon-row]:hover > .wiscon-bar,
.wiscon-bar:focus-within, .wiscon-bar.wiscon-keep { opacity: 1; pointer-events: auto; }
/* No hover on a touch screen, so the buttons stay out. */
@media (hover: none) { .wiscon-bar { opacity: 1; pointer-events: auto; } }
.wiscon-btn {
  all: unset; box-sizing: border-box;
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 32px; padding: 0 12px;
  font: 600 13px/1 system-ui, sans-serif; white-space: nowrap;
  color: #fff; background: #17463c;
  border: 1px solid #0f332b; border-radius: 6px;
  cursor: pointer;
}
.wiscon-btn:hover { background: #1f5c4f; }
.wiscon-btn:focus-visible { outline: 3px solid #e0a526; outline-offset: 2px; }
.wiscon-btn[disabled] { cursor: default; opacity: .75; }
.wiscon-btn.wiscon-more { color: #17463c; background: #fff; border-color: #17463c; }
.wiscon-btn.wiscon-more:hover { background: #e9f1ee; }
.wiscon-btn[data-state="done"] { background: #2b6e2f; }
.wiscon-btn[data-state="dupe"] { background: #555; }
.wiscon-btn[data-state="miss"], .wiscon-btn[data-state="error"] { background: #8a3b12; }
.wiscon-btn svg { width: 18px; height: 18px; flex: none; }
.wiscon-note {
  position: fixed; left: 12px; right: 12px; z-index: 2147483647;
  box-sizing: border-box; max-width: 460px; margin: 0 0 0 auto;
  max-height: min(340px, calc(100vh - 24px));
  display: flex; flex-direction: column;
  padding: 12px 14px;
  font: 400 14px/1.45 system-ui, sans-serif; text-align: left;
  color: #1c1c1c; background: #fff;
  border: 1px solid #17463c; border-left-width: 6px; border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0,0,0,.28);
}
.wiscon-note[data-kind="bad"] { border-color: #8a3b12; }
.wiscon-note p { margin: 0; padding-right: 28px; }
.wiscon-note p + p { margin-top: 6px; }
.wiscon-note a, .wiscon-note .wiscon-link {
  all: unset; color: #17463c; font: inherit; font-weight: 600;
  text-decoration: underline; cursor: pointer;
}
.wiscon-note a:focus-visible, .wiscon-note button:focus-visible { outline: 3px solid #e0a526; outline-offset: 2px; }
.wiscon-note ul { margin: 8px 0 0; padding: 0 0 0 18px; overflow-y: auto; list-style: disc; }
.wiscon-note li { margin: 0 0 6px; }
.wiscon-close {
  all: unset; position: absolute; top: 6px; right: 6px;
  width: 28px; height: 28px; text-align: center;
  font: 400 20px/28px system-ui, sans-serif; color: #555; cursor: pointer; border-radius: 4px;
}
.wiscon-close:hover { background: #eee; }
@media (prefers-reduced-motion: reduce) { .wiscon-bar { transition: none; } }
`

export function injectStyles(): void {
  if (document.getElementById('wiscon-styles')) return
  const style = document.createElement('style')
  style.id = 'wiscon-styles'
  style.textContent = CSS
  document.head.appendChild(style)
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

/** The mark: the outline of Wisconsin, as in scripts/icon-small.svg. */
function outline(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 32 32')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', 'M7.2 4.0L12.3 2.5L12.6 2.9L11.8 4.7L12.7 4.1L14.9 5.2L15.3 6.3L24.0 8.8L23.9 9.4L25.4 10.3L25.0 12.0L25.9 12.1L25.5 13.1L26.2 13.8L24.3 17.0L27.1 15.2L28.5 12.6L28.5 13.8L27.4 15.6L24.8 25.0L25.3 29.5L13.1 29.4L10.9 27.0L11.3 24.9L9.9 20.7L3.8 15.7L4.5 11.7L3.5 10.8L3.6 10.0L6.0 7.8L6.0 4.3z')
  path.setAttribute('fill', 'none')
  path.setAttribute('stroke', 'currentColor')
  path.setAttribute('stroke-width', '3')
  path.setAttribute('stroke-linejoin', 'round')
  svg.append(path)
  return svg
}

export type ButtonState = 'idle' | 'busy' | 'done' | 'dupe' | 'miss' | 'error'
export type Action = 'piece' | 'hour' | 'show'

const LABEL: Record<ButtonState, string> = { idle: 'Add', busy: 'Adding…', done: 'Added', dupe: 'Already in', miss: 'No match', error: 'Try again' }

/** Put the buttons on a row, or bring the ones it has up to date. */
export function renderBar(row: HTMLElement, key: string, title: string, state: ButtonState, locked: boolean, onClick: (action: Action, at: number) => void): void {
  let bar = row.querySelector<HTMLElement>(':scope > .wiscon-bar')
  if (!bar) {
    // Rows can already be positioned by the page's own list; leave those be.
    row.dataset.wisconRow = getComputedStyle(row).position === 'static' ? 'static' : 'placed'
    bar = el('div', 'wiscon-bar')
    for (const [action, label] of [['piece', ''], ['hour', 'Add hour'], ['show', 'Add show']] as const) {
      const btn = el('button', action === 'piece' ? 'wiscon-btn' : 'wiscon-btn wiscon-more')
      btn.type = 'button'
      btn.dataset.action = action
      if (action === 'piece') btn.append(outline())
      btn.append(el('span', '', label))
      bar.append(btn)
    }
    row.append(bar)
  }
  const signature = `${key}|${state}|${locked}`
  if (bar.dataset.signature === signature) return
  bar.dataset.signature = signature
  bar.classList.toggle('wiscon-keep', state === 'busy')
  for (const btn of bar.querySelectorAll<HTMLButtonElement>('button')) {
    const action = btn.dataset.action as Action
    btn.disabled = locked || (action === 'piece' && state === 'busy')
    // The list reuses row elements, so the handler is set again with the row.
    btn.onclick = (e) => {
      e.preventDefault()
      e.stopPropagation()
      onClick(action, btn.getBoundingClientRect().bottom)
    }
    if (action === 'piece') {
      btn.dataset.state = state
      btn.querySelector('span')!.textContent = LABEL[state]
      btn.setAttribute('aria-label', `${LABEL[state]}: ${title}`)
    } else {
      btn.title = action === 'hour' ? "Add this show's pieces from this hour" : 'Add everything this show played'
    }
  }
}

export type Part = string | { strong: string } | { href: string; text: string } | { button: string; onClick: () => void }

function partNode(part: Part): Node {
  if (typeof part === 'string') return document.createTextNode(part)
  if ('strong' in part) return el('strong', '', part.strong)
  if ('button' in part) {
    const b = el('button', 'wiscon-link', part.button)
    b.type = 'button'
    b.onclick = part.onClick
    return b
  }
  if (!part.href.startsWith('https://')) return document.createTextNode(part.text)
  const a = el('a', '', part.text)
  a.href = part.href
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}

let current: HTMLElement | null = null
let timer: ReturnType<typeof setTimeout> | undefined

export interface Notice {
  kind: 'ok' | 'bad'
  lines: Part[][]
  list?: string[]
  /** Where the click was, in the frame's viewport. The playlist is a tall
   *  frame inside a page: its bottom corner is often off screen. */
  at: number
  /** Stays until closed or replaced when left out. */
  ms?: number
}

export function notify(n: Notice): void {
  clearTimeout(timer)
  current?.remove()
  const box = el('div', 'wiscon-note')
  box.dataset.kind = n.kind
  box.setAttribute('role', n.kind === 'bad' ? 'alert' : 'status')
  box.setAttribute('aria-label', BRAND.name)
  for (const line of n.lines) {
    const p = el('p')
    p.append(...line.map(partNode))
    box.append(p)
  }
  if (n.list?.length) {
    const ul = el('ul')
    ul.tabIndex = 0
    ul.append(...n.list.map((text) => el('li', '', text)))
    box.append(ul)
  }
  const close = el('button', 'wiscon-close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Close')
  close.onclick = () => box.remove()
  box.append(close)
  document.body.append(box)

  // Under the click, or above it when that would run off the end.
  const height = box.offsetHeight
  const below = n.at + 8
  const top = below + height + 12 <= window.innerHeight ? below : n.at - height - 44
  box.style.top = `${Math.max(12, Math.min(top, window.innerHeight - height - 12))}px`

  current = box
  if (n.ms) timer = setTimeout(() => box.remove(), n.ms)
}
