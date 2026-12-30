import { defineManifest } from '@crxjs/vite-plugin'
import { BRAND } from './src/shared/brand.ts'
import pkg from './package.json' with { type: 'json' }

export default defineManifest({
  manifest_version: 3,
  // Pinned public key: the unpacked extension keeps one ID on every machine,
  //   jbkedgoaekegoombclnmjadflmnhbfdl
  // and with it one login redirect address,
  //   https://jbkedgoaekegoombclnmjadflmnhbfdl.chromiumapp.org/
  // It is this extension's own, so it installs next to Rawk On. The private
  // half was thrown away: loading unpacked and the Chrome Web Store don't need
  // it. scripts/pack.mjs strips the key, since the store assigns its own ID.
  key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAwb3M+PNsIn6QlWnQpYKjxwzVK3BkowMkS08FSS0pNbAivLPgaV8LoLTkTyyTpMEHb4iB6ww2zJMSnNMsL9zdVKjLoW5xrBLfWSXzRtTyJO2yoT0mTRuC1w2ifsPGUPa6ezMzD27aMaeWK16g3cWu/6DnLz6m+Sr76urruAyTJEFi4saPoZQU6Sswet/oa+ncGmXe0Cawl8jOTgpTpsz+q/1TrBc9VVcDMEUyNg3issodkj04c3bP8V3w4Che3H8f5grKQwbKqnBCNJqB4pJPooSPF1jjabzS8+loWB5GGb0KBlENYO9CX06RtSjiZAj/ZsaHHXLoiQzJNulbaqyXWQIDAQAB',
  name: BRAND.name,
  version: pkg.version,
  description: pkg.description,
  icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
  action: {
    default_popup: 'src/popup/index.html',
    default_title: BRAND.name,
    default_icon: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png' },
  },
  options_ui: { page: 'src/options/index.html', open_in_tab: true },
  background: { service_worker: 'src/background/service-worker.ts', type: 'module' },
  content_scripts: [
    {
      // The playlist is an iframe from NPR's Cadence, inside wpr.org. Matching
      // the frame's own address means wpr.org itself needs no permission.
      matches: ['https://cadence.nprstations.org/widgets/iframe/playlist*'],
      js: ['src/content/main.ts'],
      run_at: 'document_idle',
      all_frames: true,
    },
  ],
  permissions: ['storage', 'identity', 'webNavigation'],
  host_permissions: [
    'https://openapi.tidal.com/*',
    'https://auth.tidal.com/*',
    'https://login.tidal.com/*',
    'https://api.spotify.com/*',
    'https://accounts.spotify.com/*',
  ],
})
