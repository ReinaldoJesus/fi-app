import "server-only"
import { z } from "zod"
import webpush from "web-push"
import { prisma } from "@/lib/prisma"
import { fmtCurrency } from "@/lib/fmt"
import { PushSubscriptionInput } from "@/lib/api/schemas"
import { ApiError, notFound } from "../errors"
import { todayParts } from "../dates"
import { getBudgetMonth } from "./budgets"
import { generateDueRecurring } from "./recurring"
import { pruneErrorLogs } from "./monitoring"

export type PushPayload = { title: string; body: string; url?: string; tag?: string }

const publicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || undefined
export const pushConfigured = () => !!(publicKey() && process.env.VAPID_PRIVATE_KEY)

let vapidReady = false
function ensureVapid() {
  if (!pushConfigured()) throw new ApiError(503, "push_not_configured", "Las notificaciones push no están configuradas en el servidor")
  if (vapidReady) return
  // Contact for the push services: explicit VAPID_SUBJECT, else the production URL.
  // A blank or malformed VAPID_SUBJECT (e.g. a stray space in the dashboard) falls back instead of breaking push.
  const explicit = process.env.VAPID_SUBJECT?.trim()
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim().replace(/^https?:\/\//, "")
  const subject = explicit && /^(https:\/\/\S+|mailto:\S+@\S+)$/.test(explicit)
    ? explicit
    : host ? `https://${host}` : "https://clarifi.vercel.app"
  webpush.setVapidDetails(subject, publicKey()!.trim(), process.env.VAPID_PRIVATE_KEY!.trim())
  vapidReady = true
}

export async function listPushDevices(userId: string) {
  const devices = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, userAgent: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  })
  return { configured: pushConfigured(), publicKey: publicKey() ?? null, devices: devices.map(d => ({ ...d, createdAt: d.createdAt.toISOString() })) }
}

/** Registers this browser/device. The endpoint is unique: a device moves to whoever subscribed last. */
export async function savePushSubscription(userId: string, input: z.infer<typeof PushSubscriptionInput>, userAgent?: string | null) {
  const data = { userId, p256dh: input.keys.p256dh, auth: input.keys.auth, userAgent: userAgent?.slice(0, 300) ?? null }
  const row = await prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: { endpoint: input.endpoint, ...data },
    update: data,
    select: { id: true },
  })
  return { id: row.id, subscribed: true }
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  const res = await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } })
  if (!res.count) throw notFound("Suscripción")
  return { subscribed: false }
}

/** Sends to every device of the user; drops devices the push service says are gone. */
export async function sendToUser(userId: string, payload: PushPayload) {
  ensureVapid()
  const subs = await prisma.pushSubscription.findMany({ where: { userId } })
  let sent = 0
  let removed = 0
  await Promise.all(subs.map(async s => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 12, urgency: "normal" },
      )
      sent++
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {})
        removed++
      } else {
        console.error("[push] send failed", status, (err as Error).message)
      }
    }
  }))
  return { devices: subs.length, sent, removed }
}

export async function sendTestPush(userId: string) {
  const r = await sendToUser(userId, {
    title: "Clarifi",
    body: "¡Listo! Así se verán tus avisos de cobros y presupuestos.",
    url: "/dashboard/profile",
    tag: "test",
  })
  if (!r.devices) throw new ApiError(400, "no_devices", "Activa las notificaciones en este dispositivo primero")
  return r
}

/** Records an alert as sent; false when it was already sent (so it's never repeated). */
async function claimDelivery(userId: string, key: string) {
  try {
    await prisma.notificationDelivery.create({ data: { userId, key } })
    return true
  } catch {
    return false
  }
}

function lastDayOfMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Alerts for one user: subscriptions billed tomorrow and budgets at 90% / 100%. */
async function alertsForUser(user: { id: string; notifSubscriptions: boolean; notifBudget: boolean }) {
  const today = todayParts()
  const tomorrow = todayParts(new Date(Date.now() + 86_400_000))
  const period = `${today.year}-${String(today.month).padStart(2, "0")}`
  const alerts: (PushPayload & { key: string })[] = []

  if (user.notifSubscriptions) {
    const isLastDay = tomorrow.day === lastDayOfMonth(tomorrow.year, tomorrow.month)
    const subs = await prisma.subscription.findMany({
      where: { userId: user.id, active: true, billingDay: isLastDay ? { gte: tomorrow.day } : tomorrow.day },
      select: { id: true, name: true, amount: true, currency: true },
    })
    const billPeriod = `${tomorrow.year}-${String(tomorrow.month).padStart(2, "0")}`
    for (const s of subs) {
      alerts.push({
        key: `sub:${s.id}:${billPeriod}`,
        title: `Mañana se cobra ${s.name}`,
        body: `${fmtCurrency(Number(s.amount), s.currency)} · Revisa que tengas saldo.`,
        url: "/dashboard/subscriptions",
        tag: `sub-${s.id}`,
      })
    }
  }

  if (user.notifBudget) {
    const month = await getBudgetMonth(user.id, today.month, today.year)
    for (const item of month.items) {
      if (!item.budget) continue
      const pct = item.spent / item.budget
      const level = pct >= 1 ? 100 : pct >= 0.9 ? 90 : 0
      if (!level) continue
      alerts.push({
        key: `budget${level}:${item.categoryId}:${period}`,
        title: level === 100 ? `Superaste el presupuesto de ${item.name}` : `${item.name}: llevas el ${Math.round(pct * 100)}% del presupuesto`,
        body: `${fmtCurrency(item.spent)} de ${fmtCurrency(item.budget)} este mes.`,
        url: "/dashboard/budgets",
        tag: `budget-${item.categoryId}`,
      })
    }
  }

  let sent = 0
  for (const { key, ...payload } of alerts) {
    if (!(await claimDelivery(user.id, key))) continue
    const r = await sendToUser(user.id, payload)
    if (r.sent) sent++
  }
  return sent
}

const ymd = (p: { year: number; month: number; day: number }) =>
  `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`

/** Calendar day (Chile) `offset` days from today. */
const dayFromToday = (offset: number) => todayParts(new Date(Date.now() + offset * 86_400_000))

/**
 * Monday's summary of last week (Mon–Sun): what was spent, the change against
 * the week before, the category that took the most and what's left of the
 * month's budgets.
 */
export async function weeklySummary(userId: string): Promise<PushPayload | null> {
  const t = todayParts()
  const weekday = new Date(Date.UTC(t.year, t.month - 1, t.day)).getUTCDay() // 0 Sun … 1 Mon
  const back = (weekday + 6) % 7 // days since this Monday
  const lastMon = ymd(dayFromToday(-back - 7))
  const thisMon = ymd(dayFromToday(-back))
  const prevMon = ymd(dayFromToday(-back - 14))

  const txs = await prisma.transaction.findMany({
    where: { userId, type: "EXPENSE", date: { gte: new Date(Date.now() - (back + 16) * 86_400_000) } },
    select: { amount: true, date: true, category: { select: { name: true } } },
  })
  let week = 0, prev = 0
  const byCat = new Map<string, number>()
  for (const tx of txs) {
    const d = ymd(todayParts(tx.date))
    const amount = Number(tx.amount)
    if (d >= lastMon && d < thisMon) {
      week += amount
      const c = tx.category?.name ?? "Sin categoría"
      byCat.set(c, (byCat.get(c) ?? 0) + amount)
    } else if (d >= prevMon && d < lastMon) prev += amount
  }
  if (!week && !prev) return null

  const parts: string[] = []
  if (prev > 0) {
    const pct = Math.round(((week - prev) / prev) * 100)
    parts.push(pct === 0 ? "Igual que la semana anterior" : `${pct > 0 ? "↑" : "↓"} ${Math.abs(pct)}% vs la semana anterior`)
  }
  const top = [...byCat].sort((a, b) => b[1] - a[1])[0]
  if (top) parts.push(`Más en ${top[0]} (${fmtCurrency(top[1])})`)
  const month = await getBudgetMonth(userId, t.month, t.year)
  const budget = month.items.reduce((s, i) => s + (i.budget ?? 0), 0)
  if (budget > 0) {
    const left = budget - month.items.reduce((s, i) => s + (i.budget ? i.spent : 0), 0)
    parts.push(left >= 0 ? `Te quedan ${fmtCurrency(left)} del presupuesto del mes` : `Vas ${fmtCurrency(-left)} sobre el presupuesto del mes`)
  }
  return {
    title: week > 0 ? `Tu semana: gastaste ${fmtCurrency(week)}` : "Tu semana: sin gastos anotados",
    body: parts.join(" · ") || "Revisa tus movimientos de la semana.",
    url: "/dashboard/analytics",
    tag: "weekly",
  }
}

/** Sends the weekly summary once per week (Mondays). */
async function weeklyForUser(userId: string) {
  const t = todayParts()
  if (new Date(Date.UTC(t.year, t.month - 1, t.day)).getUTCDay() !== 1) return 0
  const payload = await weeklySummary(userId)
  if (!payload || !(await claimDelivery(userId, `weekly:${ymd(t)}`))) return 0
  return (await sendToUser(userId, payload)).sent ? 1 : 0
}

/**
 * Daily job (Vercel Cron, 09:00 Chile): generates due recurring movements for
 * everyone, sends push alerts, and prunes expired operational data.
 */
export async function runDailyJob() {
  const result = { recurringGenerated: 0, usersNotified: 0, alertsSent: 0, errorLogsPruned: 0, failures: 0 }

  const withRecurring = await prisma.recurringTransaction.findMany({ where: { active: true }, select: { userId: true }, distinct: ["userId"] })
  for (const { userId } of withRecurring) {
    try {
      result.recurringGenerated += (await generateDueRecurring(userId)).generated
    } catch (err) {
      result.failures++
      console.error("[daily] recurring failed for user", userId, (err as Error).message)
    }
  }

  if (pushConfigured()) {
    const users = await prisma.user.findMany({
      where: { pushSubscriptions: { some: {} } },
      select: { id: true, notifSubscriptions: true, notifBudget: true, notifWeekly: true },
    })
    for (const u of users) {
      try {
        const sent = (await alertsForUser(u)) + (u.notifWeekly ? await weeklyForUser(u.id) : 0)
        result.alertsSent += sent
        if (sent) result.usersNotified++
      } catch (err) {
        result.failures++
        console.error("[daily] alerts failed for user", u.id, (err as Error).message)
      }
    }
  }

  result.errorLogsPruned = (await pruneErrorLogs()).deleted
  const now = new Date()
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } })
  await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } })
  // "dismiss-…" rows are choices ("this isn't a subscription"), not sent alerts: keep them.
  await prisma.notificationDelivery.deleteMany({ where: { sentAt: { lt: new Date(Date.now() - 400 * 86_400_000) }, NOT: { key: { startsWith: "dismiss-" } } } })
  await prisma.authChallenge.deleteMany({ where: { expiresAt: { lt: now } } })
  return result
}
