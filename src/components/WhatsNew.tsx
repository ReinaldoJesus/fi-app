"use client"
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, type Variants } from "motion/react"
import { api } from "@/lib/api/client"
import { LATEST_RELEASE, type Release } from "@/lib/releases"

const OPEN_EVENT = "clarifi:whats-new"

/** Reopens the latest release notes (e.g. "Ver novedades" in Perfil). */
export function openWhatsNew() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } } }
const row: Variants = {
  hidden: { opacity: 0, x: -14 },
  show: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 380, damping: 30 } },
}

function formatDate(ymd: string) {
  const d = new Date(`${ymd}T12:00:00`)
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric" }).format(d)
}

/**
 * "Novedades": shown once, on the first dashboard load after an improvement
 * ships. "¡Entendido!" dismisses it on every device.
 */
export default function WhatsNew({ releases, fixedForYou }: { releases: Release[]; fixedForYou: string[] }) {
  const [shown, setShown] = useState<{ releases: Release[]; fixed: boolean; manual: boolean } | null>(
    releases.length ? { releases, fixed: fixedForYou.length > 0, manual: false } : null,
  )

  // The app refreshes its data when you come back to it (no full reload), so new
  // releases can arrive as new props after the first render: show them then too.
  const dismissed = useRef(new Set<string>())
  const pendingKey = releases.map(r => r.id).join(",")
  useEffect(() => {
    if (!releases.length || dismissed.current.has(releases[0].id)) return
    setShown(s => (s && !s.manual ? s : { releases, fixed: fixedForYou.length > 0, manual: false }))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the release ids
  }, [pendingKey])

  useEffect(() => {
    const onOpen = () => { if (LATEST_RELEASE) setShown({ releases: [LATEST_RELEASE], fixed: false, manual: true }) }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  function dismiss() {
    const newest = shown?.releases[0]
    if (newest && !shown.manual) {
      dismissed.current.add(newest.id)
      void api.me.releases.markSeen(newest.id)
    }
    setShown(null)
  }

  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }) // re-binds each render so it always sees the current release

  return (
    <AnimatePresence>
      {shown && (
        <motion.div key="whats-new" className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={dismiss} />
          <motion.section role="dialog" aria-modal="true" aria-labelledby="whats-new-title"
            initial={{ y: 80, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="relative w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-white shadow-2xl border border-black/[0.06] dark:border-white/[0.08]">

            {/* Header */}
            <div className="relative isolate overflow-hidden px-6 pt-7 pb-6 text-white bg-gradient-to-br from-[#1d1d1f] via-[#232326] to-[#2c2c2e]">
              <div className="pointer-events-none absolute -top-24 -left-16 w-72 h-72 bg-[radial-gradient(closest-side,rgba(0,122,255,0.45),transparent)]" />
              <div className="pointer-events-none absolute -bottom-28 -right-10 w-72 h-72 bg-[radial-gradient(closest-side,rgba(52,199,89,0.22),transparent)]" />
              <div className="relative flex items-center gap-3">
                <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
                  className="w-11 h-11 rounded-2xl bg-[#007aff] flex items-center justify-center text-[22px] shadow-[0_8px_24px_rgba(0,122,255,0.45)]" aria-hidden>
                  ✨
                </motion.span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">Clarifi</p>
                  <h2 id="whats-new-title" className="text-[22px] font-semibold tracking-tight leading-tight">Novedades</h2>
                </div>
              </div>
            </div>

            <div className="px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {shown.fixed && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                  className="mb-4 flex items-center gap-2.5 px-3.5 py-3 rounded-2xl bg-[#34c759]/[0.12] border border-[#34c759]/25 text-[13px] font-semibold text-[#248a3d] dark:text-[#30d158]">
                  <span className="text-[18px]" aria-hidden>🙌</span>
                  Arreglamos algo que nos reportaste
                </motion.div>
              )}

              <div className="space-y-6">
                {shown.releases.map(r => (
                  <div key={r.id}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#86868b]">{formatDate(r.date)}</p>
                    <h3 className="mt-0.5 text-[16px] font-semibold tracking-tight">{r.title}</h3>
                    <motion.ul className="mt-3 space-y-2.5" variants={list} initial="hidden" animate="show">
                      {r.items.map((it, i) => (
                        <motion.li key={i} variants={row} className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.07] flex items-center justify-center text-[16px]" aria-hidden>{it.icon}</span>
                          <span className="pt-1.5 text-[14px] leading-snug text-[#1d1d1f] dark:text-white/90">{it.text}</span>
                        </motion.li>
                      ))}
                    </motion.ul>
                  </div>
                ))}
              </div>

              <motion.button type="button" onClick={dismiss} autoFocus
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} whileTap={{ scale: 0.97 }}
                className="mt-6 w-full py-3.5 rounded-xl bg-[#007aff] hover:bg-[#0071eb] text-white text-[15px] font-semibold shadow-[0_8px_20px_rgba(0,122,255,0.25)]">
                ¡Entendido!
              </motion.button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
