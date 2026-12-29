// Everything a listener reads about a result, in one place.

import type { BlockResult, MissReason } from './types.ts'

const REASONS: Record<MissReason, (service: string) => string> = {
  'not-found': (s) => `not found on ${s}`,
  'other-recording': (s) => `${s} seems to have it only by other performers`,
  incomplete: (s) => `only part of it turned up on ${s}`,
  'too-long': () => 'the only match runs much longer than what aired',
  excerpts: () => "aired as excerpts, and the page doesn't say which",
  live: () => "a live broadcast or concert, so there's no recording to add",
  unnamed: () => "the page doesn't name a composer or artist",
  failed: (s) => `${s} didn't answer the search, so try this one again`,
}

export const reasonText = (reason: MissReason, service: string): string => REASONS[reason](service)

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

export function blockSummary(r: Extract<BlockResult, { ok: true }>, service: string): string {
  if (!r.piecesMatched) return `None of the ${count(r.pieces, 'piece')} had a match I trust on ${service}, so I added nothing.`
  const found = `Found ${r.piecesMatched} of ${count(r.pieces, 'piece')} on ${service}.`
  if (!r.tracksAdded) return `${found} They were already in the playlist.`
  const already = r.alreadyThere ? ` ${count(r.alreadyThere, 'track was', 'tracks were')} already there.` : ''
  return `${found} Added ${count(r.tracksAdded, 'track')}.${already}`
}
