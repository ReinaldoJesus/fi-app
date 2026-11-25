import { ok, readJson, withUser } from "@/server/http"
import { PasskeyRegister } from "@/lib/api/schemas"
import type { RegistrationResponseJSON } from "@simplewebauthn/types"
import { listPasskeys, registerPasskey } from "@/server/services/passkeys"

/** Devices with Face ID / Touch ID / fingerprint that can sign in to this account. */
export const GET = withUser(async ({ userId }) => ok(await listPasskeys(userId)))

/** Saves the passkey the phone just created (after POST /me/passkeys/options). */
export const POST = withUser(async ({ req, userId }) => {
  const { response } = PasskeyRegister.parse(await readJson(req))
  return ok(await registerPasskey(userId, response as unknown as RegistrationResponseJSON, req), 201)
})
