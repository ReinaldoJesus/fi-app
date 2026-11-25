"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { api, type SubscriptionCandidate } from "@/lib/api/client"
import { fmtCurrency } from "@/lib/fmt"

/** "Parece que pagas Netflix cada mes": one tap adds it, another says it isn't. */
export default function DetectedSubscriptions() {
  const router = useRouter()
  const [items, setItems] = useState<SubscriptionCandidate[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    api.subscriptions.candidates().then(r => { if (alive && r.ok) setItems(r.data) })
    return () => { alive = false }
  }, [])

  async function add(c: SubscriptionCandidate) {
    setBusy(c.key)
    const r = await api.subscriptions.create({ name: c.name, amount: c.amount, billingDay: c.billingDay, icon: "🔁" })
    setBusy(null)
    if (r.ok) { setItems(list => list.filter(x => x.key !== c.key)); router.refresh() }
  }

  async function dismiss(c: SubscriptionCandidate) {
    setItems(list => list.filter(x => x.key !== c.key))
    await api.subscriptions.dismissCandidate(c.key)
  }

  if (!items.length) return null
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="mb-6 rounded-2xl border border-[#af52de]/25 bg-gradient-to-br from-[#af52de]/[0.08] to-[#007aff]/[0.05] p-4">
      <div className="flex items-center gap-2 mb-3">
        <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ duration: 0.8, delay: 0.4 }} className="text-[18px]">✨</motion.span>
        <p className="text-[13px] font-semibold text-[#1d1d1f] dark:text-white">Encontramos cobros que se repiten cada mes</p>
      </div>
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {items.map((c, i) => (
            <motion.li key={c.key} layout
              initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.1 + i * 0.06 } }}
              exit={{ opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.25 } }}
              className="flex items-center gap-3 rounded-xl bg-white/80 dark:bg-[#1c1c1e]/80 border border-black/[0.05] dark:border-white/[0.06] px-3.5 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-white truncate">{c.name}</p>
                <p className="text-[12px] text-[#86868b]">
                  {fmtCurrency(c.amount)} · {c.months} meses seguidos · día {c.billingDay}
                </p>
              </div>
              <button type="button" onClick={() => dismiss(c)} className="text-[12px] font-medium text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-white px-1">
                No es
              </button>
              <motion.button type="button" whileTap={{ scale: 0.93 }} onClick={() => add(c)} disabled={busy === c.key}
                className="flex-shrink-0 px-3 py-1.5 rounded-full bg-[#af52de] text-white text-[12px] font-semibold disabled:opacity-50">
                {busy === c.key ? "…" : "Agregar"}
              </motion.button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </motion.section>
  )
}
