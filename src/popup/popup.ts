import { BRAND } from '../shared/brand.ts'
import type { AuthResult, Message } from '../shared/types.ts'

document.title = BRAND.name
document.getElementById('brand')!.textContent = BRAND.name
document.getElementById('settings')!.addEventListener('click', () => void chrome.runtime.openOptionsPage())

void (chrome.runtime.sendMessage({ type: 'GET_AUTH_STATE' } satisfies Message) as Promise<AuthResult>).then((res) => {
  document.getElementById('status')!.textContent = res.ok ? `${res.connected ? 'Connected' : 'Not connected'} to ${res.service}.` : res.error
})
