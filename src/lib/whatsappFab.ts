/**
 * Whether the floating WhatsApp button is shown on this device. Off by default:
 * it only appears after the person turns it on in Perfil. A per-device
 * convenience, so it lives in localStorage; an event keeps the button and the
 * setting in Perfil in sync without a reload.
 */
const KEY = "clarifi-whatsapp-fab"
export const FAB_EVENT = "clarifi-whatsapp-fab"

export function fabHidden(): boolean {
  try { return localStorage.getItem(KEY) !== "shown" } catch { return true }
}

export function setFabHidden(hidden: boolean) {
  try { if (hidden) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "shown") } catch { /* ignore */ }
  window.dispatchEvent(new Event(FAB_EVENT))
}
