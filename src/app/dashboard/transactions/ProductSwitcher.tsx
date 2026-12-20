"use client"
import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { CountUp, ProgressBar } from "@/components/motion"
import PrivateAmount from "@/components/PrivateAmount"

export type Product = "all" | "debit" | "credit"

type Account = { id: string; name: string; type: string; balance: number; creditLimit?: number | null; color?: string }
type CardDue = { accountId: string; name: string; dueOn: string | null; daysLeft: number | null; remaining: number; current: number; overdue: boolean; configured: boolean }
type MonthStats = { spent: number; income: number; count: number }

const clp = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n)
const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`))

export const isCredit = (a: { type: string }) => a.type === "CREDIT_CARD"

const TABS: { key: Product; label: string; short: string; icon: string; tint: string }[] = [
  { key: "all", label: "Todo", short: "Todo", icon: "≡", tint: "#1d1d1f" },
  { key: "debit", label: "Cuenta y débito", short: "Débito", icon: "🏦", tint: "#34c759" },
  { key: "credit", label: "Tarjeta de crédito", short: "Crédito", icon: "💳", tint: "#5e5ce6" },
]

const ORDER: Record<Product, number> = { all: 0, debit: 1, credit: 2 }

/**
 * Movimientos: switch between everything, the money accounts (checking account
 * and its debit card, savings, cash) and the credit cards, each with what
 * matters for it and a sub-menu to narrow to one account.
 */
export default function ProductSwitcher({
  product, onProduct, accounts, accountId, onAccount, cards, stats, prev,
}: {
  product: Product
  onProduct: (p: Product) => void
  accounts: Account[]
  accountId: string
  onAccount: (id: string) => void
  cards: CardDue[]
  stats: Record<Product, MonthStats>
  /** The tab before the last change, so the card slides in from the right side. */
  prev: Product
}) {
  const debitAccs = accounts.filter(a => !isCredit(a))
  const creditAccs = accounts.filter(isCredit)
  const group = product === "debit" ? debitAccs : product === "credit" ? creditAccs : []
  const dir = ORDER[product] >= ORDER[prev] ? 1 : -1

  const available = debitAccs.reduce((s, a) => s + a.balance, 0)
  const used = creditAccs.reduce((s, a) => s + Math.abs(Math.min(0, a.balance)), 0)
  const limit = creditAccs.reduce((s, a) => s + (a.creditLimit ?? 0), 0)
  const usedPct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : null
  const toPay = cards.reduce((s, c) => s + c.remaining, 0)
  const nextDue = cards.filter(c => c.remaining > 0 && c.dueOn).sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))[0]
  const visibleCards = accountId ? cards.filter(c => c.accountId === accountId) : cards

  return (
    <div className="mb-5">
      {/* Tabs */}
      <div className="relative flex p-1 rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/[0.07] shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:shadow-none">
        {TABS.map(t => {
          const active = product === t.key
          return (
            <button key={t.key} type="button" onClick={() => onProduct(t.key)}
              className={`relative isolate flex-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 py-2 rounded-xl text-[12px] sm:text-[13px] font-semibold transition-colors ${active ? "text-white" : "text-[#6e6e73] dark:text-[#8e8e93]"}`}>
              {active && (
                <motion.span layoutId="product-pill" className="absolute inset-0 -z-10 rounded-xl shadow-md"
                  style={{ backgroundColor: t.key === "all" ? undefined : t.tint }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}>
                  {t.key === "all" && <span className="absolute inset-0 rounded-xl bg-[#1d1d1f] dark:bg-white/[0.16]" />}
                </motion.span>
              )}
              <motion.span animate={{ scale: active ? 1.12 : 1 }} className="text-[15px] leading-none">{t.icon}</motion.span>
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.short}</span>
              <span className={`text-[10px] font-medium tabular-nums ${active ? "text-white/70" : "text-[#86868b]"}`}>{stats[t.key].count}</span>
            </button>
          )
        })}
      </div>

      {/* What matters for this tab */}
      <div className="relative mt-3 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={product} custom={dir}
            initial={{ opacity: 0, x: 40 * dir, scale: 0.98 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -40 * dir, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}>
            {product === "all" && (
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => onProduct("debit")}
                  className="text-left rounded-2xl p-4 bg-gradient-to-br from-[#34c759]/[0.14] to-[#34c759]/[0.04] border border-[#34c759]/20 active:scale-[0.98] transition-transform">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#248a3d] dark:text-[#30d158]">🏦 Cuenta y débito</p>
                  <PrivateAmount countUp value={clp(available)} className="block mt-1.5 text-[18px] font-semibold tabular-nums text-[#1d1d1f] dark:text-white" />
                  <p className="text-[11px] text-[#86868b] mt-0.5">Disponible · gastaste {clp(stats.debit.spent)} este mes</p>
                </button>
                <button type="button" onClick={() => onProduct("credit")} disabled={!creditAccs.length}
                  className="text-left rounded-2xl p-4 bg-gradient-to-br from-[#5e5ce6]/[0.16] to-[#5e5ce6]/[0.04] border border-[#5e5ce6]/20 active:scale-[0.98] transition-transform disabled:opacity-60">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5e5ce6]">💳 Tarjetas de crédito</p>
                  {creditAccs.length ? (
                    <>
                      <PrivateAmount countUp value={clp(used)} className="block mt-1.5 text-[18px] font-semibold tabular-nums text-[#1d1d1f] dark:text-white" />
                      <p className="text-[11px] text-[#86868b] mt-0.5">Usado · gastaste {clp(stats.credit.spent)} este mes</p>
                    </>
                  ) : <p className="mt-1.5 text-[12px] text-[#86868b]">Aún no agregas una tarjeta</p>}
                </button>
              </div>
            )}

            {product === "debit" && (
              <div className="relative isolate overflow-hidden rounded-2xl p-5 text-white bg-gradient-to-br from-[#1f9d55] to-[#0b6b3a] shadow-[0_12px_30px_rgba(36,138,61,0.25)]">
                <div className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)]" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/70">Disponible en tus cuentas</p>
                <PrivateAmount countUp value={clp(accountId ? (debitAccs.find(a => a.id === accountId)?.balance ?? 0) : available)} className="block mt-1 text-[30px] font-semibold tracking-tight tabular-nums leading-tight" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/[0.12] px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-white/65 font-semibold">Gastos del mes</p>
                    <PrivateAmount value={`−${clp(stats.debit.spent)}`} className="block text-[15px] font-semibold tabular-nums" />
                  </div>
                  <div className="rounded-xl bg-white/[0.12] px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-white/65 font-semibold">Ingresos del mes</p>
                    <PrivateAmount value={`+${clp(stats.debit.income)}`} className="block text-[15px] font-semibold tabular-nums" />
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-white/65">Lo que pagas con la tarjeta de débito sale de tu cuenta corriente al tiro.</p>
              </div>
            )}

            {product === "credit" && (
              <div className="relative isolate overflow-hidden rounded-2xl p-5 text-white bg-gradient-to-br from-[#5e5ce6] to-[#2e2a8f] shadow-[0_12px_30px_rgba(94,92,230,0.3)]">
                <div className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)]" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/70">A pagar</p>
                    <PrivateAmount countUp value={clp(accountId ? visibleCards.reduce((s, c) => s + c.remaining, 0) : toPay)} className="block mt-1 text-[30px] font-semibold tracking-tight tabular-nums leading-tight" />
                  </div>
                  {nextDue?.dueOn && (
                    <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15 }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${nextDue.overdue || (nextDue.daysLeft ?? 99) <= 3 ? "bg-[#ff453a]" : "bg-white/[0.18]"}`}>
                      {nextDue.overdue ? "Vencido" : nextDue.daysLeft === 0 ? "Vence hoy" : `Vence ${dayMonth(nextDue.dueOn)}`}
                    </motion.span>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/[0.12] px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-white/65 font-semibold">Compras del mes</p>
                    <PrivateAmount value={clp(stats.credit.spent)} className="block text-[15px] font-semibold tabular-nums" />
                  </div>
                  <div className="rounded-xl bg-white/[0.12] px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-white/65 font-semibold">Próximo estado</p>
                    <PrivateAmount value={clp(visibleCards.reduce((s, c) => s + c.current, 0))} className="block text-[15px] font-semibold tabular-nums" />
                  </div>
                </div>
                {usedPct != null && !accountId && (
                  <div className="mt-3">
                    <div className="h-1.5 rounded-full bg-white/[0.16] overflow-hidden">
                      <ProgressBar pct={usedPct} color={usedPct >= 80 ? "#ff453a" : "#ffffff"} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-white/65">
                      Usas el <CountUp value={`${usedPct}%`} duration={1} /> del cupo · disponible {clp(Math.max(0, limit - used))}
                    </p>
                  </div>
                )}
                {visibleCards.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {visibleCards.map(c => (
                      <Link key={c.accountId} href={`/dashboard/accounts/${c.accountId}`}
                        className="text-[12px] font-semibold px-3 py-1.5 rounded-full bg-white text-[#5e5ce6] active:scale-95 transition-transform">
                        {c.configured ? `Estado de cuenta ${visibleCards.length > 1 ? c.name : ""}`.trim() : `Configurar ${c.name}`} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Sub-menu: one account of the group */}
      <AnimatePresence initial={false}>
        {group.length > 1 && (
          <motion.div key={`chips-${product}`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden">
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]">
              {[{ id: "", name: product === "credit" ? "Todas las tarjetas" : "Todas las cuentas", color: undefined }, ...group].map((a, i) => {
                const active = accountId === a.id
                return (
                  <motion.button key={a.id || "all"} type="button" onClick={() => onAccount(a.id)}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
                    whileTap={{ scale: 0.95 }}
                    className={`relative isolate flex-shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-semibold border transition-colors ${active ? "text-white border-transparent" : "text-[#1d1d1f] dark:text-white border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#1c1c1e]"}`}>
                    {active && <motion.span layoutId="account-chip" className="absolute inset-0 -z-10 rounded-full" style={{ backgroundColor: product === "credit" ? "#5e5ce6" : "#248a3d" }} />}
                    {a.color && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: active ? "#fff" : a.color }} />}
                    {a.name}
                  </motion.button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
