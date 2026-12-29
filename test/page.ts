// Rebuilds the playlist page's structure around captured rows: the same roles,
// labels and nesting the page exposes (its class names aren't relied on).
import data from './fixtures/wpr-rows.json' with { type: 'json' }

export interface RawRow { at: string; program: string; title: string; fields: string[][] }
export const rawRows = data.rows as RawRow[]

export function rowElement(doc: Document, r: RawRow): HTMLElement {
  const li = doc.createElement('div')
  li.setAttribute('role', 'listitem')
  const article = doc.createElement('article')
  article.setAttribute('aria-label', `${r.title} from ${r.program} at ${r.at}`)
  const el = (tag: string, text?: string): HTMLElement => {
    const e = doc.createElement(tag)
    if (text !== undefined) e.textContent = text
    return e
  }
  const card = el('div')
  const when = el('div')
  when.append(el('div', r.at), el('div', r.program))
  const what = el('div')
  const fields = el('div')
  for (const [label, value] of r.fields) {
    const p = el('p')
    p.append(el('strong', `${label}:`), ` ${value}`)
    fields.append(p)
  }
  what.append(el('h3', r.title), fields)
  card.append(when, what)
  article.append(card)
  li.append(article)
  return li
}
