import { ok, withUser } from "@/server/http"
import { deletePasskey } from "@/server/services/passkeys"

/** Removes a device: it can no longer sign in with Face ID. */
export const DELETE = withUser<{ id: string }>(async ({ userId, params }) => ok(await deletePasskey(userId, params.id)))
