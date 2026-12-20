import "server-only"
import { prisma } from "@/lib/prisma"
import { badRequest, notFound } from "../errors"
import { APP_TIMEZONE } from "../dates"
import { num, numOrNull } from "./guards"

/**
 * Credit card statement, the way the bank bills it.
 *
 * Every purchase falls in the billing cycle that ends on the next closing day.
 * A purchase in N installments puts one installment in that cycle and one in
 * each of the next N−1. The closed cycle is what gets paid by the due day; the
 * open one is what the next statement will carry.
 *
 * Cycles are numbered by the month they close in (year·12 + month), so
 * "the next cycle" is just +1. Without a closing day, the cycle is the calendar month.
 */

type Parts = { y: number; m: number; d: number }

const fmtParts = new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" })

/** Calendar day in Chile (an Apple Pay at 23:30 is still that day, not tomorrow's UTC). */
function chileParts(date: Date): Parts {
  const p = fmtParts.formatToParts(date)
  const get = (t: string) => Number(p.find(x => x.type === t)!.value)
  return { y: get("year"), m: get("month"), d: get("day") }
}

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const clampDay = (y: number, m: number, d: number) => Math.min(d, daysIn(y, m))
const toKey = (y: number, m: number) => y * 12 + (m - 1)
const fromKey = (k: number) => ({ y: Math.floor(k / 12), m: (k % 12) + 1 })
const isoDay = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`

/** The cycle a day belongs to: the month of the closing that bills it. */
export function cycleOf(p: Parts, closingDay: number): number {
  const closing = clampDay(p.y, p.m, closingDay)
  return toKey(p.y, p.m) + (p.d <= closing ? 0 : 1)
}

/** Closing date of a cycle. */
export function closingDate(key: number, closingDay: number) {
  const { y, m } = fromKey(key)
  return isoDay(y, m, clampDay(y, m, closingDay))
}

/** Due date of a cycle: the due day after its closing (same month if it comes later, else the next). */
export function dueDate(key: number, closingDay: number, dueDay: number) {
  const { y, m } = fromKey(key)
  const closeDay = clampDay(y, m, closingDay)
  const sameMonth = dueDay > closeDay
  const due = fromKey(key + (sameMonth ? 0 : 1))
  return isoDay(due.y, due.m, clampDay(due.y, due.m, dueDay))
}

/** Splits an amount in N installments; the last one takes the rounding. */
export function installmentAmounts(amount: number, n: number): number[] {
  if (n <= 1) return [amount]
  const base = Math.round((amount / n) * 100) / 100
  const out = Array<number>(n).fill(base)
  out[n - 1] = Math.round((amount - base * (n - 1)) * 100) / 100
  return out
}

const daysBetween = (fromIso: string, toIso: string) =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000)

const monthLabel = (key: number) => {
  const { y, m } = fromKey(key)
  const s = new Intl.DateTimeFormat("es-CL", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)))
  return s.charAt(0).toUpperCase() + s.slice(1).replace(".", "")
}

type Cat = { name: string; color: string; icon: string | null; amount: number }

export async function getCardStatement(userId: string, accountId: string, now = new Date()) {
  const account = await prisma.finAccount.findFirst({
    where: { id: accountId, userId },
    select: { id: true, name: true, type: true, balance: true, creditLimit: true, closingDay: true, dueDay: true },
  })
  if (!account) throw notFound("Cuenta")
  if (account.type !== "CREDIT_CARD") throw badRequest("Esta cuenta no es una tarjeta de crédito")

  const configured = account.closingDay != null
  const closingDay = account.closingDay ?? 31 // calendar month until the user sets it
  const today = chileParts(now)
  const todayIso = isoDay(today.y, today.m, today.d)
  const open = cycleOf(today, closingDay) // the cycle running now
  const closed = open - 1 // the statement to pay now

  // Installment purchases can reach 4 years back; payments only matter in the open cycle.
  const since = new Date(Date.UTC(today.y - 4, today.m - 1, 1))
  const [expenses, payments] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, accountId, type: "EXPENSE", date: { gte: since } },
      select: {
        id: true, amount: true, description: true, date: true, installments: true,
        category: { select: { name: true, color: true, icon: true } },
      },
      orderBy: { date: "desc" },
    }),
    // Paying the card: a transfer into it, or money back (refund) on it.
    prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: new Date(Date.UTC(today.y, today.m - 3, 1)) },
        OR: [{ type: "TRANSFER", toAccountId: accountId }, { type: "INCOME", accountId }],
      },
      select: { amount: true, date: true },
    }),
  ])

  const perCycle = new Map<number, number>()
  const add = (k: number, v: number) => perCycle.set(k, Math.round(((perCycle.get(k) ?? 0) + v) * 100) / 100)
  const plans: {
    transactionId: string; description: string | null; date: string; total: number; count: number
    monthly: number; current: number; left: number; lastLabel: string; category: string | null; icon: string | null
  }[] = []
  const cats: { open: Record<string, Cat>; closed: Record<string, Cat> } = { open: {}, closed: {} }

  for (const t of expenses) {
    const amount = num(t.amount)
    const n = t.installments ?? 1
    const start = cycleOf(chileParts(t.date), closingDay)
    const parts = installmentAmounts(amount, n)
    parts.forEach((v, i) => add(start + i, v))

    // What it was spent on, by the cycle the purchase falls in (full amount: that's what was bought).
    const bucket = start === open ? cats.open : start === closed ? cats.closed : null
    if (bucket) {
      const key = t.category?.name ?? "Sin categoría"
      bucket[key] ??= { name: key, color: t.category?.color ?? "#86868b", icon: t.category?.icon ?? null, amount: 0 }
      bucket[key].amount += amount
    }

    const end = start + n - 1
    if (n > 1 && end >= open) {
      // Installment billed in the open cycle (1-based); before the purchase's first cycle it's 0.
      const current = Math.max(0, Math.min(n, open - start + 1))
      const left = parts.slice(Math.max(0, open - start)).reduce((s, v) => s + v, 0)
      plans.push({
        transactionId: t.id, description: t.description, date: t.date.toISOString(), total: amount, count: n,
        monthly: parts[0], current, left: Math.round(left * 100) / 100, lastLabel: `${monthLabel(end)} ${fromKey(end).y}`,
        category: t.category?.name ?? null, icon: t.category?.icon ?? null,
      })
    }
  }

  const lastClosing = closingDate(closed, closingDay)
  const billed = perCycle.get(closed) ?? 0
  const paid = payments
    .filter(p => { const d = chileParts(p.date); return isoDay(d.y, d.m, d.d) > lastClosing })
    .reduce((s, p) => s + num(p.amount), 0)
  const remaining = Math.max(0, Math.round((billed - paid) * 100) / 100)
  const due = account.dueDay != null ? dueDate(closed, closingDay, account.dueDay) : null
  const daysLeft = due ? daysBetween(todayIso, due) : null

  let future = 0
  for (const [k, v] of perCycle) if (k > open) future += v
  const sortCats = (r: Record<string, Cat>) => Object.values(r).sort((a, b) => b.amount - a.amount)

  return {
    account: { ...account, balance: num(account.balance), creditLimit: numOrNull(account.creditLimit) },
    configured,
    closingDay: account.closingDay,
    dueDay: account.dueDay,
    /** Last statement: what's due now. */
    statement: {
      closedOn: lastClosing, dueOn: due, amount: billed, paid: Math.round(paid * 100) / 100, remaining,
      daysLeft, overdue: daysLeft != null && daysLeft < 0 && remaining > 0,
    },
    /** Cycle running now: what the next statement will carry so far. */
    current: { closesOn: closingDate(open, closingDay), amount: perCycle.get(open) ?? 0, dueOn: account.dueDay != null ? dueDate(open, closingDay, account.dueDay) : null },
    /** Installments billed after the next statement. */
    future: Math.round(future * 100) / 100,
    /** Next 6 statements (installments already committed plus what's been spent in the open cycle). */
    upcoming: Array.from({ length: 6 }, (_, i) => ({ label: monthLabel(open + i), amount: perCycle.get(open + i) ?? 0 })),
    installments: plans.sort((a, b) => b.left - a.left),
    byCategory: { current: sortCats(cats.open), previous: sortCats(cats.closed) },
  }
}

export type CardStatement = Awaited<ReturnType<typeof getCardStatement>>

/** Small summary per card for the home screen: what to pay and by when. */
export async function cardsDueSummary(userId: string, now = new Date()) {
  const cards = await prisma.finAccount.findMany({ where: { userId, type: "CREDIT_CARD" }, select: { id: true } })
  const out = await Promise.all(cards.map(async c => {
    const s = await getCardStatement(userId, c.id, now)
    return {
      accountId: c.id, name: s.account.name, dueOn: s.statement.dueOn, daysLeft: s.statement.daysLeft,
      remaining: s.statement.remaining, current: s.current.amount, overdue: s.statement.overdue, configured: s.configured,
    }
  }))
  return out
}
