// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { readRow, rowElements } from '../src/content/read.ts'
import { blockAround, RowLog, withSlots } from '../src/content/block.ts'
import { rawRows, rowElement } from './page.ts'
import type { AiredPiece } from '../src/shared/types.ts'

export const pieces = (): AiredPiece[] => rawRows.map((r) => readRow(rowElement(document, r).querySelector('article')!)!)
const find = (title: string): AiredPiece => pieces().find((p) => p.title.startsWith(title))!

describe('reading rows', () => {
  it('reads every captured row, field for field', () => {
    const names: Record<string, keyof AiredPiece> = { COMPOSER: 'composer', ARTIST: 'artist', ENSEMBLES: 'ensembles', CONDUCTOR: 'conductor', SOLOISTS: 'soloists', ALBUM: 'album' }
    pieces().forEach((p, i) => {
      expect(p).toMatchObject({ title: rawRows[i].title, program: rawRows[i].program })
      for (const [label, value] of rawRows[i].fields) expect(p[names[label]]).toBe(value)
    })
  })

  it('reads times around noon and midnight', () => {
    expect(find('All the things')).toMatchObject({ airDate: '2026-12-27', airMinute: 21 })
    expect(find('Symphony No. 102')).toMatchObject({ airDate: '2026-12-27', airMinute: 720 })
    expect(find('Bucolic')).toMatchObject({ airDate: '2026-12-29', airMinute: 550 })
  })

  it('falls back to the row label when the time is laid out another way', () => {
    const row = rowElement(document, { at: '9:31 AM Dec 29, 2026', program: 'From the Top', title: 'Dances from Galanta', fields: [['COMPOSER', 'Zoltan Kodaly']] }).querySelector('article')!
    row.querySelector('h3')!.parentElement!.previousElementSibling!.remove()
    expect(readRow(row)).toMatchObject({ program: 'From the Top', title: 'Dances from Galanta', airMinute: 571 })
  })

  it('ignores articles that are not rows', () => {
    const div = document.createElement('div')
    div.innerHTML = '<article>Loading</article>'
    expect(rowElements(div)).toHaveLength(0)
  })
})

describe('collecting a show or an hour', () => {
  const day = (): AiredPiece[] => pieces().filter((p) => p.airDate === '2026-12-29').sort((a, b) => a.airMinute - b.airMinute)

  it('stops where the next show starts', () => {
    const b = blockAround(day(), find('Reverie'), 'show')
    expect(b.rows.map((r) => r.title)).toEqual(day().filter((r) => r.program.startsWith('Morning')).map((r) => r.title))
    expect(b).toMatchObject({ closedAbove: true, closedBelow: true })
  })

  it('takes one hour of one show', () => {
    expect(blockAround(day(), find('Reverie'), 'hour').rows.map((r) => r.airMinute)).toEqual([550, 571, 577, 584])
  })

  it('keeps last week’s edition of the same show out', () => {
    const met = pieces().filter((p) => p.program === 'Metropolitan Opera')
    expect(blockAround(met, met[2], 'show').rows.map((r) => r.title)).toEqual(['The Magic Flute'])
    const wi = pieces().filter((p) => p.program.startsWith('Wisconsin'))
    expect(blockAround(wi, wi[2], 'show').rows).toHaveLength(2)
  })

  it('crosses midnight', () => {
    const late = { ...find('Unit 7'), airDate: '2026-12-26', airMinute: 1429, title: 'Before midnight' }
    const jazz = [late, ...pieces().filter((p) => p.program === 'Jazz Network')]
    expect(blockAround(jazz, find('Unit 7'), 'show').rows[0].title).toBe('Before midnight')
  })

  it('works out each piece’s time on air', () => {
    expect(withSlots(day()).find((r) => r.title === 'Bucolic Suite')!.slotMinutes).toBe(21)
  })

  it('puts overlapping screenfuls in page order, scrolling either way', () => {
    const rows = day()
    const log = new RowLog()
    log.add(rows.slice(8, 13)); log.add(rows.slice(4, 10)); log.add(rows.slice(0, 5)); log.add(rows.slice(11))
    expect(log.all().map((r) => r.title)).toEqual(rows.map((r) => r.title))
  })
})
