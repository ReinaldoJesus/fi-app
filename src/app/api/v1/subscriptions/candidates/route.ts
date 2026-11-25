import { ok, readJson, withUser } from "@/server/http"
import { SubscriptionCandidateDismiss } from "@/lib/api/schemas"
import { detectSubscriptionCandidates, dismissSubscriptionCandidate } from "@/server/services/subscriptionDetect"

/** Monthly charges that look like a subscription not added yet. */
export const GET = withUser(async ({ userId }) => ok(await detectSubscriptionCandidates(userId)))

/** "No es una suscripción": stop suggesting that merchant. */
export const DELETE = withUser(async ({ req, userId }) => {
  const { key } = SubscriptionCandidateDismiss.parse(await readJson(req))
  return ok(await dismissSubscriptionCandidate(userId, key))
})
