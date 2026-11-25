"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import BrandMark from "@/components/BrandMark"
import { FaceIdIcon } from "@/components/PasskeyLoginButton"
import { LOCK_EVENT, appLockOn, biometricName, passkeyUnlock } from "@/lib/passkeyClient"
import { logout } from "@/app/actions/auth"
import { UNLOCKED_KEY } from "@/lib/appLock"

/**
 * Optional privacy lock: when it's on (Perfil → Seguridad, per device), Clarifi
 * asks for Face ID when it opens and after 5 minutes in the background. The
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
  const hiddenAt = useRef<number | null>(null)
  const tried = useRef(false)

  const unlock = useCallback(async () => {
    setBusy(true)
    setError(null)
    const r = await passkeyUnlock()
    setBusy(false)
    if (r.ok) { markUnlocked(true); setLocked(false); return }
    if (!r.cancelled) setError(r.error)
  }, [])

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
    void unlock()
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
          <motion.button type="button" onClick={unlock} disabled={busy} whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#1d1d1f] dark:bg-white text-white dark:text-[#1d1d1f] font-semibold text-[15px] shadow-[0_10px_30px_rgba(0,0,0,0.18)] disabled:opacity-60">
            <motion.span animate={busy ? { scale: [1, 1.15, 1] } : { scale: 1 }} transition={busy ? { repeat: Infinity, duration: 1 } : {}}>
              <FaceIdIcon className="w-6 h-6" />
            </motion.span>
            Desbloquear
          </motion.button>
          {error && <p className="text-[13px] text-[#ff3b30] max-w-xs">{error}</p>}
          <form action={logout}>
            <button type="submit" className="text-[13px] font-medium text-[#007aff]">Cerrar sesión y entrar con contraseña</button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
