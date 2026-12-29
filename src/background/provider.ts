import type { Catalog } from '../shared/match.ts'
import type { ProviderId } from '../shared/types.ts'

/** A music service: a catalogue to match against, and playlists to add to. */
export interface MusicProvider extends Catalog {
  readonly id: ProviderId
  readonly label: string
  /** Most tracks one add request may carry. */
  readonly addLimit: number

  login(): Promise<void>
  logout(): Promise<void>
  isConnected(): Promise<boolean>

  createPlaylist(name: string, description: string): Promise<string>
  addItems(playlistId: string, trackIds: string[]): Promise<void>
  playlistUrl(playlistId: string): string
}
