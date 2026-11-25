import "server-only"
import { prisma } from "@/lib/prisma"
import { num } from "./guards"

/**
 * Finds charges that look like a subscription nobody has added yet: the same
 * merchant, about the same amount, once a month for at least two months in a
 * row (Netflix, Spotify, the gym…). Things bought many times a month (Uber,
 * the supermarket) are not subscriptions and are left out.
 */

const DISMISS_PREFIX = "dismiss-sub:"

/** "NETFLIX.COM 8392" and "Netflix" → "netflix com". */
export function merchantKey(description: string) {
  return description
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[0-9#*]+/g, " ")
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
}

const monthIndex = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth()

export type SubscriptionCandidate = {
  key: string
  name: string
  amount: number
  billingDay: number
  months: number
  lastDate: string
  category: string | null
}

export async function detectSubscriptionCandidates(userId: string): Promise<SubscriptionCandidate[]> {
  const since = new Date(Date.now() - 125 * 86_400_000)
  const [txs, subs, dismissed] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, type: "EXPENSE", date: { gte: since }, description: { not: null } },
      select: { description: true, amount: true, date: true, category: { select: { name: true } } },
      orderBy: { date: "desc" },
    }),
    prisma.subscription.findMany({ where: { userId }, select: { name: true } }),
    prisma.notificationDelivery.findMany({ where: { userId, key: { startsWith: DISMISS_PREFIX } }, select: { key: true } }),
  ])

  const known = subs.map(s => merchantKey(s.name)).filter(Boolean)
  const skip = new Set(dismissed.map(d => d.key.slice(DISMISS_PREFIX.length)))
  const groups = new Map<string, typeof txs>()
  for (const t of txs) {
    const key = merchantKey(t.description!)
    if (key.length < 3) continue
    const list = groups.get(key) ?? []
    list.push(t)
    groups.set(key, list)
  }

  const nowMonth = monthIndex(new Date())
  const out: SubscriptionCandidate[] = []
  for (const [key, list] of groups) {
    if (skip.has(key)) continue
    // Already a subscription ("Netflix" covers "netflix com").
    if (known.some(k => key.includes(k) || k.includes(key))) continue

    const perMonth = new Map<number, number[]>()
    for (const t of list) {
      const m = monthIndex(t.date)
      perMonth.set(m, [...(perMonth.get(m) ?? []), num(t.amount)])
    }
    // Bought several times a month: a habit, not a subscription.
    if ([...perMonth.values()].some(v => v.length > 2)) continue
    const months = [...perMonth.keys()].sort((a, b) => b - a)
    if (months.length < 2) continue
    // Charged recently, and at least two months in a row.
    if (nowMonth - months[0] > 1) continue
    let streak = 1
    for (let i = 1; i < months.length && months[i - 1] - months[i] === 1; i++) streak++
    if (streak < 2) continue

    const amounts = months.slice(0, streak).map(m => perMonth.get(m)![0])
    const latest = amounts[0]
    if (amounts.some(a => Math.abs(a - latest) > latest * 0.15)) continue

    const last = list[0]
    out.push({
      key,
      name: last.description!.trim().slice(0, 80),
      amount: latest,
      billingDay: last.date.getUTCDate(),
      months: streak,
      lastDate: last.date.toISOString(),
      category: last.category?.name ?? null,
    })
  }
  return out.sort((a, b) => b.amount - a.amount).slice(0, 6)
}

/** "No es una suscripción": never suggest it again. */
export async function dismissSubscriptionCandidate(userId: string, key: string) {
  await prisma.notificationDelivery.upsert({
    where: { userId_key: { userId, key: `${DISMISS_PREFIX}${key}` } },
    create: { userId, key: `${DISMISS_PREFIX}${key}` },
    update: { sentAt: new Date() },
  })
  return { dismissed: true }
}
