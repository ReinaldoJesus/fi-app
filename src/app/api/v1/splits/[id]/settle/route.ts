import { ok, readJson, withUser } from "@/server/http"
import { SplitSettle } from "@/lib/api/schemas"
import { settleSplit } from "@/server/services/splits"

/** They paid back: the expense shrinks to the user's part and the money lands in accountId. */
export const POST = withUser<{ id: string }>(async ({ req, userId, params }) =>
  ok(await settleSplit(userId, params.id, SplitSettle.parse(await readJson(req)))))
