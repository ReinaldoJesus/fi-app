"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import BrandMark from "@/components/BrandMark"
import { FaceIdIcon } from "@/components/PasskeyLoginButton"
import { LOCK_EVENT, appLockOn, biometricName, passkeyUnlock, setAppLock } from "@/lib/passkeyClient"
import { logout } from "@/app/actions/auth"
import { UNLOCKED_KEY } from "@/lib/appLock"

/**
 * Privacy lock: always on in a device where Face ID was activated (or used to
 * sign in). Clarifi asks for it when it opens and after 5 minutes in the
 * background; if it fails, the way in is the regular sign-in (password). The
 * screen behind is hidden before React even loads (see LOCK_BOOT in the layout).
 *
 * It's a curtain for whoever picks up the unlocked phone, not a second login:
 * the session itself stays as it is.
 */

const RELOCK_AFTER_MS = 5 * 60_000

function markUnlocked(on: boolean) {
  try { if (on) sessionStorage.setItem(UNLOCKED_KEY, "1"); else sessionStorage.removeItem(UNLOCKED_KEY) } catch { /* ignore */ }
  if (on) delete document.documentElement.dataset.applock
  else document.documentElement.dataset.applock = "1"
}

export default function AppLock() {
  const [locked, setLocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState("Face ID")
  const [failed, setFailed] = useState(0)
  const hiddenAt = useRef<number | null>(null)
  const tried = useRef(false)

  const unlock = useCallback(async (auto = false) => {
    setBusy(true)
    setError(null)
    const r = await passkeyUnlock()
    if (r.ok) { setBusy(false); setFailed(0); markUnlocked(true); setLocked(false); return }
    // The automatic ask on opening may need a tap first on iPhone: that one doesn't count.
    if (auto && r.cancelled) { setBusy(false); return }
    // Face ID was removed from the account (e.g. from another device): no lock without it.
    if (/Primero agrega/.test(r.error)) { setAppLock(false); markUnlocked(true); setLocked(false); setBusy(false); return }
    const n = failed + 1
    setFailed(n)
    // After 3 failed tries, fall back to the regular sign-in.
    if (n >= 3) { await logout(); return }
    setBusy(false)
    setError(r.cancelled ? `No se pudo leer ${biometricName()}. Inténtalo de nuevo o entra con tu contraseña.` : r.error)
  }, [failed])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads per-device storage
    setName(biometricName())
    const sync = () => {
      const needs = appLockOn() && document.documentElement.dataset.applock === "1"
      setLocked(needs)
      if (!appLockOn()) markUnlocked(true)
    }
    sync()
    window.addEventListener(LOCK_EVENT, sync)
    const onVisibility = () => {
      if (!appLockOn()) return
      if (document.visibilityState === "hidden") { hiddenAt.current = Date.now(); return }
      if (hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_AFTER_MS) {
        markUnlocked(false)
        tried.current = false
        setLocked(true)
      }
      hiddenAt.current = null
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      window.removeEventListener(LOCK_EVENT, sync)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])

  // Ask right away once; if the phone wants a tap first, the button is there.
  useEffect(() => {
    if (!locked || tried.current) return
    tried.current = true
    void unlock(true)
  }, [locked, unlock])

  return (
    <AnimatePresence>
      {locked && (
        <motion.div key="lock" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.35 }}
          className="fixed inset-0 z-[2000] bg-[#f2f2f7] dark:bg-black flex flex-col items-center justify-center gap-6 px-8 text-center pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}>
            <BrandMark size={64} />
          </motion.div>
          <div>
            <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-white tracking-tight">Clarifi está bloqueada</p>
            <p className="text-[14px] text-[#86868b] mt-1">Usa {name} para ver tus finanzas.</p>
          </div>
          <motion.button type="button" onClick={() => unlock()} disabled={busy} whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#1d1d1f] dark:bg-white text-white dark:text-[#1d1d1f] font-semibold text-[15px] shadow-[0_10px_30px_rgba(0,0,0,0.18)] disabled:opacity-60">
            <motion.span animate={busy ? { scale: [1, 1.15, 1] } : { scale: 1 }} transition={busy ? { repeat: Infinity, duration: 1 } : {}}>
              <FaceIdIcon className="w-6 h-6" />
            </motion.span>
            Desbloquear
          </motion.button>
          <AnimatePresence>
            {error && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }}
                className="flex flex-col items-center gap-3">
                <p className="text-[13px] text-[#ff3b30] max-w-xs">{error}</p>
                {/* Face ID didn't work: the normal sign-in is the way in. */}
                <form action={logout}>
                  <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#007aff] text-white text-[14px] font-semibold">
                    Entrar con mi contraseña
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
          {!error && (
            <form action={logout}>
              <button type="submit" className="text-[13px] font-medium text-[#007aff]">Entrar con mi contraseña</button>
            </form>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
