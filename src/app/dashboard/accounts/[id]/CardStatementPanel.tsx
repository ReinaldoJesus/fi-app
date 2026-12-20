"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { api, type CardStatement } from "@/lib/api/client"
import PrivateAmount from "@/components/PrivateAmount"
import { ProgressBar, Reveal } from "@/components/motion"
import { card, sectionTitle, eyebrow } from "@/lib/ui"

const clp = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n)
const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`))

const inputCls =
  "w-full px-3 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.06] text-[15px] text-[#1d1d1f] dark:text-white tabular-nums outline-none focus:ring-4 focus:ring-[#007aff]/15 focus:bg-white dark:focus:bg-white/[0.09] transition-all"

/** Closing and payment days of the card: what turns its movements into monthly bills. */
function CycleDays({ id, closingDay, dueDay, onDone }: { id: string; closingDay: number | null; dueDay: number | null; onDone: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(form: FormData) {
    setBusy(true)
    setError(null)
    const r = await api.accounts.update(id, { closingDay: form.get("closingDay") as never, dueDay: form.get("dueDay") as never })
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    onDone()
    router.refresh()
  }

  return (
    <form action={save} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-[12px] font-medium text-[#6e6e73] dark:text-[#8e8e93]">Día de cierre (facturación)</span>
          <input name="closingDay" type="number" inputMode="numeric" min={1} max={31} required defaultValue={closingDay ?? ""} placeholder="Ej: 20" className={`${inputCls} mt-1`} />
        </label>
        <label className="block">
          <span className="text-[12px] font-medium text-[#6e6e73] dark:text-[#8e8e93]">Día de pago (vencimiento)</span>
          <input name="dueDay" type="number" inputMode="numeric" min={1} max={31} required defaultValue={dueDay ?? ""} placeholder="Ej: 5" className={`${inputCls} mt-1`} />
        </label>
      </div>
      <p className="text-[11px] text-[#86868b]">Están en tu estado de cuenta o en la app del banco: “fecha de facturación” y “pagar hasta”.</p>
      {error && <p className="text-[12px] text-[#ff3b30]">{error}</p>}
      <motion.button type="submit" disabled={busy} whileTap={{ scale: 0.97 }}
        className="w-full py-2.5 rounded-xl bg-[#007aff] text-white text-[14px] font-semibold disabled:opacity-60">
        {busy ? "Guardando…" : "Guardar"}
      </motion.button>
    </form>
  )
}

/** Credit card: the bill to pay, the open cycle, installments and where the money went. */
export default function CardStatementPanel({ data }: { data: CardStatement }) {
  const [editing, setEditing] = useState(!data.configured)
  const [period, setPeriod] = useState<"current" | "previous">(data.byCategory.current.length ? "current" : "previous")
  const s = data.statement
  const maxUpcoming = Math.max(1, ...data.upcoming.map(u => u.amount))
  const cats = data.byCategory[period]
  const catTotal = cats.reduce((t, c) => t + c.amount, 0)

  const dueText = !s.dueOn ? null
    : s.remaining === 0 ? "Pagado ✓"
    : s.overdue ? `Venció el ${dayMonth(s.dueOn)}`
    : s.daysLeft === 0 ? "Vence hoy"
    : s.daysLeft === 1 ? "Vence mañana"
    : `Vence el ${dayMonth(s.dueOn)} · en ${s.daysLeft} días`
  const dueTone = s.remaining === 0 ? "#34c759" : s.overdue || s.daysLeft === 0 ? "#ff3b30" : (s.daysLeft ?? 99) <= 5 ? "#ff9500" : "#5e5ce6"

  return (
    <div className="space-y-4">
      {/* Bill to pay */}
      <Reveal>
        <section className={`${card} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className={eyebrow}>Estado de cuenta</p>
              <p className="text-[12px] text-[#86868b] mt-0.5">
                {data.configured ? `Cerró el ${dayMonth(s.closedOn)}` : "Por mes calendario (aún sin día de cierre)"}
              </p>
            </div>
            <button type="button" onClick={() => setEditing(e => !e)} className="text-[12px] font-semibold text-[#007aff]">
              {editing ? "Cerrar" : data.configured ? `Cierre ${data.closingDay} · Pago ${data.dueDay}` : "Configurar"}
            </button>
          </div>

          <AnimatePresence initial={false}>
            {editing && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="mt-4 rounded-2xl border border-[#007aff]/20 bg-[#007aff]/[0.04] p-4">
                  {!data.configured && (
                    <p className="text-[13px] text-[#1d1d1f] dark:text-white font-medium mb-3">
                      ¿Qué día cierra y qué día pagas esta tarjeta? Así te digo cuánto pagar y cuándo.
                    </p>
                  )}
                  <CycleDays id={data.account.id} closingDay={data.closingDay} dueDay={data.dueDay} onDone={() => setEditing(false)} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-4 flex items-end justify-between gap-4 flex-wrap">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#86868b]">A pagar</p>
              <PrivateAmount countUp value={clp(s.remaining)} className={`block text-[32px] font-semibold tracking-tight tabular-nums leading-tight ${s.overdue ? "text-[#ff3b30]" : "text-[#1d1d1f] dark:text-white"}`} />
            </div>
            {dueText && (
              <span className="px-3 py-1.5 rounded-full text-[12px] font-semibold" style={{ color: dueTone, backgroundColor: `${dueTone}1a` }}>{dueText}</span>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-xl bg-[#f5f5f7] dark:bg-white/[0.04] px-3 py-2">
              <p className="text-[#86868b]">Facturado</p>
              <PrivateAmount value={clp(s.amount)} className="block font-semibold tabular-nums text-[#1d1d1f] dark:text-white" />
            </div>
            <div className="rounded-xl bg-[#f5f5f7] dark:bg-white/[0.04] px-3 py-2">
              <p className="text-[#86868b]">Pagado desde el cierre</p>
              <PrivateAmount value={clp(s.paid)} className="block font-semibold tabular-nums text-[#248a3d] dark:text-[#30d158]" />
            </div>
          </div>
          {s.amount > 0 && (
            <div className="mt-3 h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
              <ProgressBar pct={Math.round((Math.min(s.paid, s.amount) / s.amount) * 100)} color="#34c759" />
            </div>
          )}
          <p className="mt-3 text-[11px] text-[#86868b]">
            Para marcarlo pagado, anota una transferencia desde tu cuenta hacia esta tarjeta.
          </p>
        </section>
      </Reveal>

      {/* Next statements */}
      <Reveal delay={0.05}>
        <section className={`${card} p-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className={sectionTitle}>Próximos estados</h2>
              <p className="text-[12px] text-[#86868b]">
                El que viene cierra el {dayMonth(data.current.closesOn)}{data.current.dueOn ? ` y se paga el ${dayMonth(data.current.dueOn)}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#86868b]">Va en</p>
              <PrivateAmount value={clp(data.current.amount)} className="block text-[17px] font-semibold tabular-nums text-[#5e5ce6]" />
            </div>
          </div>
          <div className="mt-5 flex items-end gap-2 h-28">
            {data.upcoming.map((u, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <motion.div className="w-full rounded-t-lg" style={{ backgroundColor: i === 0 ? "#5e5ce6" : "#5e5ce659" }}
                  initial={{ height: 0 }} whileInView={{ height: `${Math.max(u.amount > 0 ? 6 : 2, (u.amount / maxUpcoming) * 100)}%` }}
                  viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.1 + i * 0.06, ease: [0.22, 1, 0.36, 1] }} />
                <span className="text-[10px] text-[#86868b]">{u.label}</span>
              </div>
            ))}
          </div>
          {data.future > 0 && (
            <p className="mt-3 text-[12px] text-[#6e6e73] dark:text-[#8e8e93]">
              Ya tienes <PrivateAmount value={clp(data.future)} className="font-semibold text-[#1d1d1f] dark:text-white tabular-nums" /> en cuotas para después del próximo estado.
            </p>
          )}
        </section>
      </Reveal>

      {/* Installments */}
      {data.installments.length > 0 && (
        <Reveal delay={0.1}>
          <section className={card}>
            <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.05]">
              <h2 className={sectionTitle}>Compras en cuotas</h2>
              <p className="text-[12px] text-[#86868b]">{data.installments.length} {data.installments.length === 1 ? "compra" : "compras"} pagándose</p>
            </div>
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
              {data.installments.map(p => (
                <div key={p.transactionId} className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-[#5e5ce6]/[0.1] flex items-center justify-center text-[15px] flex-shrink-0">{p.icon ?? "🛍️"}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white truncate">{p.description ?? p.category ?? "Compra"}</p>
                      <p className="text-[12px] text-[#86868b]">
                        {p.current > 0 ? `Cuota ${p.current} de ${p.count}` : `${p.count} cuotas, parte el próximo estado`} · <PrivateAmount value={`${clp(p.monthly)}/mes`} className="tabular-nums" />
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[10px] text-[#86868b] font-semibold uppercase tracking-wide">Quedan</p>
                      <PrivateAmount value={clp(p.left)} className="block text-[14px] font-semibold tabular-nums text-[#1d1d1f] dark:text-white" />
                    </div>
                  </div>
                  <div className="mt-2.5 ml-12 flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                      <ProgressBar pct={Math.round((Math.max(0, p.current - 1) / p.count) * 100)} color="#5e5ce6" />
                    </div>
                    <span className="text-[10px] text-[#86868b] whitespace-nowrap">Termina {p.lastLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      )}

      {/* Where it went */}
      <Reveal delay={0.15}>
        <section className={`${card} p-5`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className={sectionTitle}>¿En qué se fue?</h2>
            <div className="relative flex p-0.5 rounded-full bg-[#f5f5f7] dark:bg-white/[0.06] text-[12px] font-semibold">
              {([["current", "Este ciclo"], ["previous", "Ciclo anterior"]] as const).map(([k, label]) => (
                <button key={k} type="button" onClick={() => setPeriod(k)}
                  className={`relative px-3 py-1 rounded-full transition-colors ${period === k ? "text-[#1d1d1f] dark:text-white" : "text-[#86868b]"}`}>
                  {period === k && <motion.span layoutId="card-period-pill" className="absolute inset-0 rounded-full bg-white dark:bg-white/[0.14] shadow-sm" />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
          </div>
          {cats.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-[#86868b]">Sin compras con esta tarjeta en ese ciclo.</p>
          ) : (
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={period} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
                {cats.map(c => {
                  const pct = catTotal > 0 ? Math.round((c.amount / catTotal) * 100) : 0
                  return (
                    <div key={c.name}>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="flex items-center gap-2 min-w-0 text-[#1d1d1f] dark:text-white">
                          <span>{c.icon ?? "•"}</span><span className="truncate">{c.name}</span>
                          <span className="text-[11px] text-[#86868b]">{pct}%</span>
                        </span>
                        <PrivateAmount value={clp(c.amount)} className="font-semibold tabular-nums text-[#1d1d1f] dark:text-white" />
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07] overflow-hidden">
                        <ProgressBar pct={pct} color={c.color} />
                      </div>
                    </div>
                  )
                })}
                <p className="pt-1 text-[11px] text-[#86868b]">Compras por su monto total, aunque sean en cuotas.</p>
              </motion.div>
            </AnimatePresence>
          )}
        </section>
      </Reveal>
    </div>
  )
}
