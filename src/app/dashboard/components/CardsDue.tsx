import Link from "next/link"
import PrivateAmount from "@/components/PrivateAmount"
import { card, sectionTitle } from "@/lib/ui"

type CardDue = {
  accountId: string; name: string; dueOn: string | null; daysLeft: number | null
  remaining: number; current: number; overdue: boolean; configured: boolean
}

const clp = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n)
const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`))

function when(c: CardDue) {
  if (c.daysLeft == null || !c.dueOn) return null
  if (c.overdue) return { text: `Venció el ${dayMonth(c.dueOn)}`, tone: "#ff3b30" }
  if (c.daysLeft === 0) return { text: "Vence hoy", tone: "#ff3b30" }
  if (c.daysLeft === 1) return { text: "Vence mañana", tone: "#ff9500" }
  return { text: `Vence el ${dayMonth(c.dueOn)} · en ${c.daysLeft} días`, tone: c.daysLeft <= 5 ? "#ff9500" : "#86868b" }
}

/** Home: each credit card's bill (what to pay and by when) and what the next one carries so far. */
export default function CardsDue({ cards }: { cards: CardDue[] }) {
  return (
    <section className={card}>
      <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.05]">
        <h2 className={sectionTitle}>Tarjetas: por pagar</h2>
        <p className="text-[12px] text-[#86868b]">Según lo que anotaste en Clarifi, con las cuotas de cada mes</p>
      </div>
      <div className="divide-y divide-black/[0.05] dark:divide-white/[0.05]">
        {cards.map(c => {
          const w = when(c)
          const paid = c.remaining === 0
          return (
            <Link key={c.accountId} href={`/dashboard/accounts/${c.accountId}`}
              className="flex items-center gap-3.5 px-5 py-3.5 hover:bg-[#f5f5f7]/80 dark:hover:bg-white/[0.03] transition-colors">
              <span className="w-9 h-9 rounded-full bg-[#5e5ce6]/[0.12] text-[#5e5ce6] flex items-center justify-center text-[16px] flex-shrink-0">💳</span>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white truncate">{c.name}</p>
                {!c.configured ? (
                  <p className="text-[12px] text-[#007aff] font-medium">Pon el día de cierre y de pago →</p>
                ) : paid ? (
                  <p className="text-[12px] text-[#248a3d] dark:text-[#30d158]">Estado pagado ✓</p>
                ) : w ? (
                  <p className="text-[12px] font-medium" style={{ color: w.tone }}>{w.text}</p>
                ) : null}
                <p className="text-[11px] text-[#86868b] mt-0.5">
                  Próximo estado: <PrivateAmount value={clp(c.current)} className="tabular-nums" />
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-[10px] text-[#86868b] font-semibold uppercase tracking-wide">A pagar</p>
                <PrivateAmount value={clp(c.remaining)}
                  className={`block text-[15px] font-semibold tabular-nums ${c.overdue ? "text-[#ff3b30]" : "text-[#1d1d1f] dark:text-white"}`} />
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
