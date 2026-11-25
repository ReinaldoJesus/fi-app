"use client"
import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { api, type Split, type SplitsOverview } from "@/lib/api/client"
import { CountUp, Stagger, StaggerItem } from "@/components/motion"
import PrivateAmount from "@/components/PrivateAmount"
import { fmtCurrency as fmt } from "@/lib/fmt"

type Account = { id: string; name: string }
type Expense = { id: string; description: string | null; amount: number; date: string; icon: string | null }

const card = "bg-white dark:bg-[#1c1c1e] rounded-2xl border border-black/[0.07] dark:border-white/[0.07] shadow-[0_2px_12px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none"
const inputCls = "w-full px-3.5 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-transparent text-[#1d1d1f] dark:text-white placeholder-[#c7c7cc] dark:placeholder-[#636366] focus:outline-none focus:bg-white dark:focus:bg-[#1c1c1e] focus:border-[#007aff]/40 focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)] transition-all duration-200 text-[14px]"
const labelCls = "block text-[11px] font-semibold text-[#86868b] uppercase tracking-wide mb-1.5"
const COLORS = ["#ff9500", "#007aff", "#af52de", "#34c759", "#ff2d55", "#5ac8fa", "#ffcc00"]
const colorFor = (name: string) => COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length]
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "short" })

function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span className="flex-shrink-0 rounded-full flex items-center justify-center text-white font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${colorFor(name)}cc, ${colorFor(name)})` }}>
      {name.trim()[0]?.toUpperCase() ?? "?"}
    </span>
  )
}

export default function SharedClient({ initial, accounts, recent }: { initial: SplitsOverview; accounts: Account[]; recent: Expense[] }) {
  const router = useRouter()
  const [data, setData] = useState(initial)
  const [settling, setSettling] = useState<Split | null>(null)
  const [busy, setBusy] = useState(false)
  const settleRef = useRef<HTMLDialogElement>(null)
  const splitRef = useRef<HTMLDialogElement>(null)

  // Pending shares grouped by the movement they came from.
  const groups = useMemo(() => {
    const map = new Map<string, Split[]>()
    for (const s of data.pending) map.set(s.transaction.id, [...(map.get(s.transaction.id) ?? []), s])
    return [...map.values()]
  }, [data.pending])

  function apply(r: { ok: boolean; data?: SplitsOverview }) {
    if (r.ok && r.data) { setData(r.data); router.refresh() }
  }

  async function settle(accountId: string) {
    if (!settling) return
    setBusy(true)
    const r = await api.splits.settle(settling.id, { accountId })
    setBusy(false)
    settleRef.current?.close()
    setSettling(null)
    apply(r)
  }

  async function remove(id: string) {
    apply(await api.splits.remove(id))
  }

  return (
    <Stagger className="space-y-6">
      <StaggerItem className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold text-[#1d1d1f] dark:text-white tracking-tight">Compartidos</h1>
          <p className="text-[14px] text-[#86868b] mt-0.5">Lo que pagaste tú y te deben devolver</p>
        </div>
        <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => splitRef.current?.showModal()}
          className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-[#1d1d1f] dark:bg-white text-white dark:text-[#1d1d1f] text-[13px] font-semibold rounded-xl">
          <span className="text-[15px] leading-none">+</span> Dividir un gasto
        </motion.button>
      </StaggerItem>

      {/* Hero */}
      <StaggerItem>
        <section className="relative isolate overflow-hidden [transform:translateZ(0)] rounded-3xl bg-gradient-to-br from-[#ff9500] to-[#ff5e3a] text-white p-6">
          <div className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 bg-[radial-gradient(closest-side,rgba(255,255,255,0.28),transparent)]" />
          <p className="relative text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">Te deben</p>
          <div className="relative mt-1.5 text-[38px] font-semibold tracking-tight tabular-nums leading-none">
            <PrivateAmount countUp value={fmt(data.owedTotal)} />
          </div>
          <div className="relative mt-4 flex flex-wrap gap-2">
            {data.people.length ? data.people.map((p, i) => (
              <motion.span key={p.person} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + i * 0.06 }}
                className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-white/20 text-[12px] font-semibold">
                <Avatar name={p.person} size={20} /> {p.person} · <CountUp value={fmt(p.amount)} />
              </motion.span>
            )) : <span className="text-[13px] text-white/80">Nadie te debe nada. 🎉</span>}
          </div>
        </section>
      </StaggerItem>

      {/* Pending */}
      {groups.length > 0 ? (
        <StaggerItem className="space-y-3">
          <h2 className="px-1 text-[12px] font-semibold text-[#86868b] uppercase tracking-[0.08em]">Pendientes</h2>
          <AnimatePresence initial={false}>
            {groups.map(shares => {
              const tx = shares[0].transaction
              const others = shares.reduce((s, x) => s + x.amount, 0)
              return (
                <motion.div key={tx.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
                  className={`${card} overflow-hidden`}>
                  <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-white truncate">{tx.description ?? "Gasto"}</p>
                      <p className="text-[12px] text-[#86868b]">{shortDate(tx.date)} · {tx.accountName} · pagaste {fmt(tx.amount)}</p>
                    </div>
                    <span className="text-[12px] font-semibold text-[#ff9500] whitespace-nowrap">Te deben {fmt(others)}</span>
                  </div>
                  <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
                    <AnimatePresence initial={false}>
                      {shares.map(s => (
                        <motion.li key={s.id} layout exit={{ opacity: 0, height: 0, x: 40 }} className="overflow-hidden">
                          <div className="flex items-center gap-3 px-4 py-2.5">
                            <Avatar name={s.person} />
                            <div className="flex-1 min-w-0">
                              <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white truncate">{s.person}</p>
                              <p className="text-[12px] text-[#86868b] tabular-nums">{fmt(s.amount)}</p>
                            </div>
                            <button type="button" onClick={() => remove(s.id)} className="text-[12px] font-medium text-[#86868b] hover:text-[#ff3b30] px-1">Quitar</button>
                            <motion.button type="button" whileTap={{ scale: 0.93 }}
                              onClick={() => { setSettling(s); settleRef.current?.showModal() }}
                              className="px-3 py-1.5 rounded-full bg-[#34c759] text-white text-[12px] font-semibold">
                              Me pagó
                            </motion.button>
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </StaggerItem>
      ) : (
        <StaggerItem className={`${card} px-6 py-10 text-center`}>
          <motion.p animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }} className="text-[34px]">👥</motion.p>
          <p className="mt-2 text-[15px] font-semibold text-[#1d1d1f] dark:text-white">¿Pagaste la cuenta por todos?</p>
          <p className="mt-1 text-[13px] text-[#86868b] leading-relaxed">
            Al anotar un gasto toca <b>“Lo pagué yo y lo comparto”</b>, o divide uno que ya anotaste con el botón de arriba.
            Cuando te devuelvan, toca <b>Me pagó</b>: el gasto queda solo en tu parte.
          </p>
        </StaggerItem>
      )}

      {/* History */}
      {data.settled.length > 0 && (
        <StaggerItem className="space-y-2">
          <h2 className="px-1 text-[12px] font-semibold text-[#86868b] uppercase tracking-[0.08em]">Ya te pagaron</h2>
          <ul className={`${card} divide-y divide-black/[0.05] dark:divide-white/[0.05]`}>
            {data.settled.map(s => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 opacity-80">
                <Avatar name={s.person} size={28} />
                <p className="flex-1 min-w-0 text-[13px] text-[#1d1d1f] dark:text-white truncate">
                  {s.person} <span className="text-[#86868b]">· {s.transaction.description ?? "Gasto"}</span>
                </p>
                <span className="text-[13px] font-semibold text-[#34c759] tabular-nums">✓ {fmt(s.amount)}</span>
              </li>
            ))}
          </ul>
        </StaggerItem>
      )}

      {/* "Me pagó": where did the money arrive? */}
      <dialog ref={settleRef} onClose={() => setSettling(null)}
        className="bg-white dark:bg-[#1c1c1e] rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-black/[0.08] dark:border-white/[0.08] backdrop:bg-black/40 open:flex open:flex-col m-auto"
        onClick={e => { if (e.target === e.currentTarget) settleRef.current?.close() }}>
        {settling && (
          <>
            <div className="flex items-center gap-3 mb-4">
              <Avatar name={settling.person} size={44} />
              <div>
                <h3 className="text-[17px] font-semibold text-[#1d1d1f] dark:text-white">{settling.person} te pagó {fmt(settling.amount)}</h3>
                <p className="text-[12px] text-[#86868b]">¿A qué cuenta llegó la plata?</p>
              </div>
            </div>
            <div className="space-y-2">
              {[settling.transaction.accountId, ...accounts.map(a => a.id).filter(id => id !== settling.transaction.accountId)].map(id => {
                const a = accounts.find(x => x.id === id)
                if (!a) return null
                const same = id === settling.transaction.accountId
                return (
                  <motion.button key={id} type="button" whileTap={{ scale: 0.98 }} disabled={busy} onClick={() => settle(id)}
                    className={`w-full text-left px-4 py-3 rounded-xl border transition-colors disabled:opacity-50 ${same ? "border-[#34c759]/40 bg-[#34c759]/[0.07]" : "border-black/[0.08] dark:border-white/[0.08] hover:bg-black/[0.02]"}`}>
                    <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-white">{a.name}</p>
                    <p className="text-[11px] text-[#86868b]">{same ? "La misma con que pagaste" : "Se mueve con una transferencia"}</p>
                  </motion.button>
                )
              })}
            </div>
            <p className="mt-3 text-[11px] text-[#86868b] leading-snug">El gasto “{settling.transaction.description ?? "Gasto"}” queda en {fmt(settling.transaction.amount - settling.amount)}, así tus presupuestos cuentan solo tu parte.</p>
            <button type="button" onClick={() => settleRef.current?.close()} className="mt-4 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.06] text-[13px] font-semibold text-[#1d1d1f] dark:text-white">Cancelar</button>
          </>
        )}
      </dialog>

      <SplitDialog dialogRef={splitRef} recent={recent} onDone={apply} />
    </Stagger>
  )
}

/** Divide an expense that was already recorded. */
function SplitDialog({ dialogRef, recent, onDone }: {
  dialogRef: React.RefObject<HTMLDialogElement | null>
  recent: Expense[]
  onDone: (r: { ok: boolean; data?: SplitsOverview }) => void
}) {
  const [txId, setTxId] = useState("")
  const [people, setPeople] = useState<{ person: string; amount: string }[]>([{ person: "", amount: "" }])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const tx = recent.find(t => t.id === txId)
  const filled = people.filter(p => p.person.trim())
  const others = filled.reduce((s, p) => s + (Number(p.amount) || 0), 0)

  function equalParts(list = people) {
    if (!tx) return list
    const n = list.filter(p => p.person.trim()).length || list.length
    const share = Math.round(tx.amount / (n + 1))
    return list.map(p => ({ ...p, amount: String(share) }))
  }

  async function save() {
    if (!tx) { setError("Elige el gasto"); return }
    const list = filled.map(p => ({ person: p.person.trim(), amount: Number(p.amount) || 0 }))
    if (!list.length) { setError("Agrega al menos una persona"); return }
    setBusy(true)
    setError(null)
    const r = await api.splits.create({ transactionId: tx.id, people: list })
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    onDone(r)
    dialogRef.current?.close()
    setTxId("")
    setPeople([{ person: "", amount: "" }])
  }

  return (
    <dialog ref={dialogRef}
      className="bg-white dark:bg-[#1c1c1e] rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-black/[0.08] dark:border-white/[0.08] backdrop:bg-black/40 open:flex open:flex-col m-auto"
      onClick={e => { if (e.target === e.currentTarget) dialogRef.current?.close() }}>
      <h3 className="text-[17px] font-semibold text-[#1d1d1f] dark:text-white mb-4">Dividir un gasto</h3>
      <form onSubmit={e => { e.preventDefault(); void save() }} className="space-y-4">
        <div>
          <label className={labelCls}>Gasto</label>
          <select value={txId} onChange={e => { setTxId(e.target.value); setPeople(p => equalPartsFor(recent.find(t => t.id === e.target.value), p)) }} className={inputCls}>
            <option value="">Elige uno de los últimos 60 días</option>
            {recent.map(t => <option key={t.id} value={t.id}>{t.icon ?? "•"} {t.description ?? "Gasto"} · {fmt(t.amount)} · {shortDate(t.date)}</option>)}
          </select>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={labelCls + " mb-0"}>¿Quién te debe?</label>
            {tx && <button type="button" onClick={() => setPeople(equalParts())} className="text-[11px] font-semibold text-[#007aff]">Partes iguales</button>}
          </div>
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {people.map((p, i) => (
                <motion.div key={i} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex gap-2">
                  <input value={p.person} placeholder="Nombre" autoComplete="off"
                    onChange={e => setPeople(list => list.map((x, j) => j === i ? { ...x, person: e.target.value } : x))} className={inputCls} />
                  <input value={p.amount} placeholder="$" inputMode="numeric" type="number" min="1"
                    onChange={e => setPeople(list => list.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} className={`${inputCls} w-28`} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <button type="button" onClick={() => setPeople(list => equalPartsFor(tx, [...list, { person: "", amount: "" }]))}
            className="mt-2 text-[12px] font-semibold text-[#007aff]">+ Otra persona</button>
        </div>
        {tx && (
          <p className={`text-[12px] ${others >= tx.amount ? "text-[#ff3b30]" : "text-[#86868b]"}`}>
            Te deben {fmt(others)} · tu parte queda en {fmt(Math.max(0, tx.amount - others))}
          </p>
        )}
        {error && <p className="text-[12px] text-[#ff3b30]">{error}</p>}
        <div className="flex gap-2.5">
          <button type="button" onClick={() => dialogRef.current?.close()} className="flex-1 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.06] text-[13px] font-semibold text-[#1d1d1f] dark:text-white">Cancelar</button>
          <button type="submit" disabled={busy} className="flex-1 py-2.5 rounded-xl bg-[#1d1d1f] dark:bg-white text-white dark:text-[#1d1d1f] text-[13px] font-semibold disabled:opacity-50">
            {busy ? "Guardando…" : "Dividir"}
          </button>
        </div>
      </form>
    </dialog>
  )
}

/** Equal parts for everyone listed plus the user, when an expense is chosen. */
function equalPartsFor(tx: Expense | undefined, list: { person: string; amount: string }[]) {
  if (!tx) return list
  const share = Math.round(tx.amount / (list.length + 1))
  return list.map(p => ({ ...p, amount: String(share) }))
}
