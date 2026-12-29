// Just enough of chrome.* for the worker's code: storage and the login address.
export function fakeChrome(initial: Record<string, unknown> = {}): { store: Record<string, unknown> } {
  const store: Record<string, unknown> = structuredClone(initial)
  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 1))
  ;(globalThis as Record<string, unknown>).chrome = {
    storage: {
      local: {
        async get(key: string) { await tick(); return key in store ? { [key]: structuredClone(store[key]) } : {} },
        async set(patch: Record<string, unknown>) { await tick(); Object.assign(store, structuredClone(patch)) },
        async remove(key: string) { await tick(); delete store[key] },
      },
    },
    identity: { getRedirectURL: () => 'https://example.chromiumapp.org/' },
  }
  return { store }
}

export const LOGGED_IN = {
  tidalTokens: { accessToken: 't', refreshToken: 'r', expiresAt: Date.now() + 3_600_000 },
  spotifyTokens: { accessToken: 's', refreshToken: 'r', expiresAt: Date.now() + 3_600_000 },
}
