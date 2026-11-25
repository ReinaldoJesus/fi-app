import { ok, withUser } from "@/server/http"
import { registrationOptions } from "@/server/services/passkeys"

/** WebAuthn options to create a passkey on this device (valid 5 minutes). */
export const POST = withUser(async ({ req, userId }) => ok(await registrationOptions(userId, req)))
