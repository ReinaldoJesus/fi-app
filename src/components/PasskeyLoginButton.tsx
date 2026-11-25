"use client"
import { useEffect, useState } from "react"
import { signIn } from "next-auth/react"
import { AnimatePresence, motion } from "motion/react"
import { biometricName, markSessionUnlocked, passkeyLoginTicket, passkeysSupported } from "@/lib/passkeyClient"
import { LoadingScreen } from "@/components/BrandLoader"

/** Face ID outline (also reads fine as a generic "biometric" glyph). */
export function FaceIdIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2" />
      <path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5a3.5 3.5 0 005 0" />
    </svg>
  )
}

/** "Entrar con Face ID": the phone lists the passkeys saved for Clarifi; no email needed. */
export default function PasskeyLoginButton() {
  const [supported, setSupported] = useState(false)
  const [name, setName] = useState("Face ID")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Any sign-in from this screen (password, Google, Face ID) counts as unlocking.
    markSessionUnlocked()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability, client-only
    setSupported(passkeysSupported())
    setName(biometricName())
  }, [])

  if (!supported) return null

  async function go() {
    setError(null)
    setBusy(true)
    const r = await passkeyLoginTicket()
    if (!r.ok) {
      setBusy(false)
      if (!r.cancelled) setError(r.error)
      return
    }
    await signIn("passkey", { ticket: r.data, redirectTo: "/dashboard" })
  }

  return (
    <>
      {busy && <LoadingScreen overlay label="Entrando…" />}
      <motion.button type="button" onClick={go} disabled={busy} whileTap={{ scale: 0.97 }}
        className="mt-2.5 w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-[#007aff]/30 bg-[#007aff]/[0.06] text-[#007aff] font-semibold text-[14px] hover:bg-[#007aff]/[0.1] transition-colors">
        <FaceIdIcon />
        Entrar con {name}
      </motion.button>
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="mt-2 text-[12px] text-[#ff3b30] text-center overflow-hidden">{error}</motion.p>
        )}
      </AnimatePresence>
    </>
  )
}
