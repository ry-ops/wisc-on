import { expect, it } from 'vitest'
import { BRAND } from '../src/shared/brand.ts'
import { getSettings, setSettings } from '../src/shared/settings.ts'
import { fakeChrome } from './chrome.ts'

it('finds what people saved while this was Wisc On', async () => {
  const { store } = fakeChrome({ wiscOnSettings: { provider: 'spotify', tidalClientId: '', spotifyClientId: 'mine' } })
  expect(await getSettings()).toMatchObject({ provider: 'spotify', spotifyClientId: 'mine' })
  await setSettings({ provider: 'tidal' })
  expect(Object.keys(store)).toEqual(['wiscOnSettings'])
  expect(BRAND.name).toBe('Play On, Wisconsin')
})
