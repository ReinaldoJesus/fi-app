import { ok, withUser } from "@/server/http"
import { getCardStatement } from "@/server/services/creditCards"

/** Credit card statement: what's due and by when, the open cycle, installments and spending by category. */
export const GET = withUser<{ id: string }>(async ({ userId, params }) => ok(await getCardStatement(userId, params.id)))
