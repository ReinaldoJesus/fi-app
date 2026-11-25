"use client"
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser"
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/types"
import { api } from "@/lib/api/client"

/** Face ID / Touch ID / fingerprint helpers for the browser. */

export const passkeysSupported = () => typeof window !== "undefined" && browserSupportsWebAuthn()

/** "Face ID" on iPhone/iPad, "Touch ID" on Mac, "huella" on Android, generic elsewhere. */
export function biometricName() {
  if (typeof navigator === "undefined") return "Face ID"
  const ua = navigator.userAgent
  if (/iPhone|iPad/.test(ua)) return "Face ID"
  if (/Macintosh/.test(ua)) return "Touch ID"
  if (/Android/.test(ua)) return "huella"
  return "llave de acceso"
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string; cancelled?: boolean }

function explain(err: unknown): { error: string; cancelled?: boolean } {
  const e = err as { name?: string; message?: string }
  if (e?.name === "NotAllowedError" || e?.name === "AbortError") return { error: "Se canceló.", cancelled: true }
  if (e?.name === "InvalidStateError") return { error: "Este dispositivo ya está agregado." }
  return { error: e?.message || "No se pudo usar la llave de acceso." }
}

/** Creates a passkey on this device for the signed-in account. */
export async function addPasskey(): Promise<Result<{ deviceName: string }>> {
  const opts = await api.me.passkeys.registrationOptions()
  if (!opts.ok) return { ok: false, error: opts.error }
  let response
  try {
    response = await startRegistration(opts.data as unknown as PublicKeyCredentialCreationOptionsJSON)
  } catch (err) {
    return { ok: false, ...explain(err) }
  }
  const r = await api.me.passkeys.register(response as unknown as Record<string, unknown>)
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.error }
}

/** Sign in: returns the one-time ticket for signIn("passkey", { ticket }). */
export async function passkeyLoginTicket(): Promise<Result<string>> {
  const opts = await api.auth.passkeyOptions()
  if (!opts.ok) return { ok: false, error: opts.error }
  let response
  try {
    response = await startAuthentication(opts.data as unknown as PublicKeyCredentialRequestOptionsJSON)
  } catch (err) {
    return { ok: false, ...explain(err) }
  }
  const r = await api.auth.passkeyLogin(response as unknown as Record<string, unknown>)
  return r.ok ? { ok: true, data: r.data.ticket } : { ok: false, error: r.error }
}

/** App lock: proves it's still the account's owner holding the phone. */
export async function passkeyUnlock(): Promise<Result<true>> {
  const opts = await api.me.passkeys.unlockOptions()
  if (!opts.ok) return { ok: false, error: opts.error }
  let response
  try {
    response = await startAuthentication(opts.data as unknown as PublicKeyCredentialRequestOptionsJSON)
  } catch (err) {
    return { ok: false, ...explain(err) }
  }
  const r = await api.me.passkeys.unlock(response as unknown as Record<string, unknown>)
  return r.ok ? { ok: true, data: true } : { ok: false, error: r.error }
}

// ── App lock preference (per device) ─────────────────────────────────────────

const LOCK_KEY = "clarifi-app-lock"
export const LOCK_EVENT = "clarifi-app-lock"

export function appLockOn(): boolean {
  try { return localStorage.getItem(LOCK_KEY) === "on" } catch { return false }
}

export function setAppLock(on: boolean) {
  try { if (on) localStorage.setItem(LOCK_KEY, "on"); else localStorage.removeItem(LOCK_KEY) } catch { /* ignore */ }
  window.dispatchEvent(new Event(LOCK_EVENT))
}
