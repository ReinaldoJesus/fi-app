import { ok, readJson, withUser } from "@/server/http"
import { SplitCreate } from "@/lib/api/schemas"
import { createSplits, listSplits } from "@/server/services/splits"

/** Shared expenses: who owes the user what (pending) and recently paid back. */
export const GET = withUser(async ({ userId }) => ok(await listSplits(userId)))

/** Divides an expense: each person's part of a movement the user paid. */
export const POST = withUser(async ({ req, userId }) => ok(await createSplits(userId, SplitCreate.parse(await readJson(req))), 201))
