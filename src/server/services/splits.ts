import "server-only"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { SplitCreate, SplitSettle } from "@/lib/api/schemas"
import { badRequest, notFound } from "../errors"
import { assertAccounts, num } from "./guards"
import { createTransfer, updateTransaction } from "./transactions"

/**
 * Shared expenses: the user paid the whole bill and others owe their part.
 *
 * The movement keeps the full amount until each person pays back (the money did
 * leave the account). Settling a share shrinks the expense by that share, so
 * budgets and analytics end up counting only the user's part, and if the money
 * arrived in a different account it is moved there with a transfer. Balances
 * stay right either way.
 */

type SplitRow = Awaited<ReturnType<typeof loadSplits>>[number]

function loadSplits(userId: string, where: { settled?: boolean } = {}) {
  return prisma.sharedSplit.findMany({
    where: { userId, ...(where.settled === undefined ? {} : { settledAt: where.settled ? { not: null } : null }) },
    orderBy: { createdAt: "desc" },
    take: 300,
    select: {
      id: true, person: true, amount: true, settledAt: true, createdAt: true,
      transaction: { select: { id: true, description: true, amount: true, date: true, accountId: true, account: { select: { name: true } } } },
    },
  })
}

const serialize = (s: SplitRow) => ({
  id: s.id,
  person: s.person,
  amount: num(s.amount),
  settledAt: s.settledAt?.toISOString() ?? null,
  createdAt: s.createdAt.toISOString(),
  transaction: {
    id: s.transaction.id,
    description: s.transaction.description,
    amount: num(s.transaction.amount),
    date: s.transaction.date.toISOString(),
    accountId: s.transaction.accountId,
    accountName: s.transaction.account.name,
  },
})

export async function listSplits(userId: string) {
  const [open, settled] = await Promise.all([loadSplits(userId, { settled: false }), loadSplits(userId, { settled: true })])
  const pending = open.map(serialize)
  // Who owes what, biggest first.
  const byPerson = new Map<string, number>()
  for (const s of pending) byPerson.set(s.person, (byPerson.get(s.person) ?? 0) + s.amount)
  return {
    pending,
    settled: settled.slice(0, 30).map(serialize),
    owedTotal: pending.reduce((sum, s) => sum + s.amount, 0),
    people: [...byPerson].map(([person, amount]) => ({ person, amount })).sort((a, b) => b.amount - a.amount),
  }
}

/** Total others owe the user (for the home screen). */
export async function owedTotal(userId: string) {
  const r = await prisma.sharedSplit.aggregate({ where: { userId, settledAt: null }, _sum: { amount: true } })
  return num(r._sum.amount ?? 0)
}

export async function createSplits(userId: string, input: z.infer<typeof SplitCreate>) {
  const tx = await prisma.transaction.findFirst({
    where: { id: input.transactionId, userId },
    select: { id: true, type: true, amount: true, splits: { where: { settledAt: null }, select: { amount: true } } },
  })
  if (!tx) throw notFound("Transacción")
  if (tx.type !== "EXPENSE") throw badRequest("Solo se pueden dividir gastos")
  const already = tx.splits.reduce((s, x) => s + num(x.amount), 0)
  const adding = input.people.reduce((s, p) => s + p.amount, 0)
  if (already + adding >= num(tx.amount)) {
    throw badRequest("Las partes de los demás suman más que el gasto: tu parte tiene que ser mayor a $0", { people: ["Revisa los montos"] })
  }
  await prisma.sharedSplit.createMany({
    data: input.people.map(p => ({ userId, transactionId: tx.id, person: p.person, amount: Math.round(p.amount * 100) / 100 })),
  })
  return listSplits(userId)
}

/** They paid back: the expense shrinks to the user's part; the money lands in the chosen account. */
export async function settleSplit(userId: string, id: string, input: z.infer<typeof SplitSettle>) {
  const split = await prisma.sharedSplit.findFirst({
    where: { id, userId },
    select: { id: true, person: true, amount: true, settledAt: true, transaction: { select: { id: true, amount: true, accountId: true } } },
  })
  if (!split) throw notFound("Parte")
  if (split.settledAt) throw badRequest("Esta parte ya estaba pagada")
  const share = num(split.amount)
  const remaining = num(split.transaction.amount) - share
  if (remaining <= 0) throw badRequest("El gasto quedaría en $0")
  const accountId = input.accountId ?? split.transaction.accountId
  await assertAccounts(userId, [accountId])

  await updateTransaction(userId, split.transaction.id, { amount: remaining })
  let settleTransactionId: string | null = null
  if (accountId !== split.transaction.accountId) {
    const t = await createTransfer(userId, {
      fromAccountId: split.transaction.accountId,
      toAccountId: accountId,
      amount: share,
      description: `Reembolso de ${split.person}`,
      date: input.date,
    })
    settleTransactionId = t.id
  }
  await prisma.sharedSplit.update({ where: { id: split.id }, data: { settledAt: new Date(), settleTransactionId } })
  return listSplits(userId)
}

/** Removes a pending share (they won't pay, or it was a mistake). Paid ones stay as history. */
export async function deleteSplit(userId: string, id: string) {
  const res = await prisma.sharedSplit.deleteMany({ where: { id, userId, settledAt: null } })
  if (!res.count) throw notFound("Parte pendiente")
  return listSplits(userId)
}

/** Recent expenses (60 days), to divide one that was already recorded. */
export async function recentExpensesForSplit(userId: string) {
  const rows = await prisma.transaction.findMany({
    where: { userId, type: "EXPENSE", date: { gte: new Date(Date.now() - 60 * 86_400_000) } },
    orderBy: { date: "desc" },
    take: 60,
    select: { id: true, description: true, amount: true, date: true, category: { select: { icon: true } } },
  })
  return rows.map(t => ({ id: t.id, description: t.description, amount: num(t.amount), date: t.date.toISOString(), icon: t.category?.icon ?? null }))
}
