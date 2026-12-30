// Central config: endpoints, scopes and playlist names.
//
// Client IDs are entered in Settings and are public by design. There is no
// client secret: login is Authorization Code + PKCE, the public-client flow.

export const TIDAL = {
  // This extension's own developer app. Its redirect list holds this extension's
  // login address, so listeners can log in without making an app.
  clientId: 'F5cpT9cnofITVFJL',
  authorizeUrl: 'https://login.tidal.com/authorize',
  tokenUrl: 'https://auth.tidal.com/v1/oauth2/token',
  apiBase: 'https://openapi.tidal.com/v2',
  countryCode: 'US',
  scopes: ['user.read', 'playlists.read', 'playlists.write', 'search.read'],
} as const

export const SPOTIFY = {
  // Spotify apps are personal (five listeners at most), so none ships here.
  clientId: '',
  authorizeUrl: 'https://accounts.spotify.com/authorize',
  tokenUrl: 'https://accounts.spotify.com/api/token',
  apiBase: 'https://api.spotify.com/v1',
  scopes: ['playlist-modify-private', 'playlist-modify-public'],
} as const

/** Log every API request and match decision in the service-worker console. */
export const DEBUG = false

/** One playlist per show per day: "WPR Simply Folk with Sile Shigley - 2026-12-20".
 *  Every button adds to it, so folk never lands in the middle of the classics. */
export function showPlaylistName(prefix: string, program: string, airDate: string): string {
  return `${prefix} ${program} - ${airDate}`
}
