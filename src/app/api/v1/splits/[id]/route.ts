import { ok, withUser } from "@/server/http"
import { deleteSplit } from "@/server/services/splits"

/** Removes a pending share. */
export const DELETE = withUser<{ id: string }>(async ({ userId, params }) => ok(await deleteSplit(userId, params.id)))
