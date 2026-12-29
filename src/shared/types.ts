import type { Station } from './stations.ts'

export type ProviderId = 'tidal' | 'spotify'

/** One row of the playlist, exactly as the page words it. */
export interface AiredPiece {
  title: string
  program: string
  /** YYYY-MM-DD, the day it aired (not today). */
  airDate: string
  /** Minutes after midnight, station time. */
  airMinute: number
  composer?: string
  /** Folk, jazz and world rows, but overnight classical uses it too. */
  artist?: string
  ensembles?: string
  conductor?: string
  soloists?: string
  album?: string
  /** Minutes until the next row started, when that row is on the page. */
  slotMinutes?: number
}

/** A track as a music service returns it. */
export interface Track {
  id: string
  title: string
  artists: string[]
  albumId?: string
  album?: string
  albumArtists?: string[]
  durationMs?: number
  disc?: number
  number?: number
}

export interface Album {
  id: string
  title: string
  artists: string[]
  tracks: Track[]
}

/** Why nothing was added. Shown to the listener in plain words. */
export type MissReason =
  | 'not-found'
  | 'other-recording'
  | 'incomplete'
  | 'too-long'
  | 'excerpts'
  | 'live'
  | 'unnamed'
  /** The search itself broke, so nothing is known either way. */
  | 'failed'

export type Match =
  | { ok: true; tracks: Track[]; album?: string; performers: string[] }
  | { ok: false; reason: MissReason }

export interface Miss {
  title: string
  by: string
  reason: MissReason
}

export type AddResult =
  | {
      ok: true
      status: 'added' | 'duplicate'
      playlistUrl: string
      /** Titles of the tracks this piece matched, so a wrong match shows. */
      matched: string[]
      by: string
      added: number
    }
  | { ok: false; miss: Miss }
  | { ok: false; error: string; needsAuth?: boolean }

export type BlockResult =
  | {
      ok: true
      playlistUrl?: string
      pieces: number
      piecesMatched: number
      tracksAdded: number
      alreadyThere: number
      misses: Miss[]
    }
  | { ok: false; error: string; needsAuth?: boolean }

export type AuthResult =
  | { ok: true; connected: boolean; provider: ProviderId; service: string }
  | { ok: false; error: string }

export interface Tokens {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

export type Message =
  | { type: 'ADD_PIECE'; piece: AiredPiece; station: Station }
  | { type: 'GET_AUTH_STATE' }
  | { type: 'LOGIN' }
  | { type: 'LOGOUT' }
  | { type: 'GET_REDIRECT_URI' }
  | { type: 'OPEN_SETTINGS' }
  | { type: 'CLEAR_CACHE'; provider: ProviderId }

/** An hour or a whole program goes over a port: progress streams back, and
 *  the traffic keeps the MV3 worker awake while it matches. */
export const BLOCK_PORT = 'add-block'
export type BlockRequest = {
  type: 'ADD_BLOCK'
  station: Station
  /** The day the broadcast started; names the playlist. */
  airDate: string
  program: string
  pieces: AiredPiece[]
}
export type BlockMessage =
  | { type: 'progress'; done: number; total: number }
  | { type: 'result'; result: BlockResult }
