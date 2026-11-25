import { ok, withUser } from "@/server/http"
import { sendToUser, weeklySummary } from "@/server/services/push"
import { badRequest } from "@/server/errors"

/** Preview of the Monday summary (GET) or send it now to this user's devices (POST). */
export const GET = withUser(async ({ userId }) => ok(await weeklySummary(userId)))

export const POST = withUser(async ({ userId }) => {
  const payload = await weeklySummary(userId)
  if (!payload) throw badRequest("No hay gastos en las últimas dos semanas para resumir")
  const r = await sendToUser(userId, payload)
  if (!r.devices) throw badRequest("Activa las notificaciones en este dispositivo primero")
  return ok({ ...r, payload })
})
