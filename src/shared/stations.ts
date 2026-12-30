// Cadence is NPR's playlist tool, and each station embeds the same widget with
// its own channelId. Only channels listed here get buttons, so installing this
// for WPR never touches another station's page.

export interface Station {
  slug: string
  label: string
  /** Starts every playlist name. */
  prefix: string
}

const STATIONS: Record<string, Station> = {
  '30ec5dd9-90b2-442f-a528-027915d4ce31': { slug: 'wpr-music', label: 'WPR Music', prefix: 'WPR' },
}

export function detectStation(url: URL): Station | null {
  if (url.hostname !== 'cadence.nprstations.org') return null
  if (!url.pathname.startsWith('/widgets/iframe/playlist')) return null
  return STATIONS[url.searchParams.get('channelId') ?? ''] ?? null
}
