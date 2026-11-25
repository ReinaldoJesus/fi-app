import { ok, readJson, withUser } from "@/server/http"
import { PasskeyAssertion } from "@/lib/api/schemas"
import type { AuthenticationResponseJSON } from "@simplewebauthn/types"
import { authenticationOptions, verifyAuthentication } from "@/server/services/passkeys"

/** Options to unlock the app with one of this user's passkeys. */
export const GET = withUser(async ({ req, userId }) => ok(await authenticationOptions(req, userId)))

/** Checks the Face ID answer for the signed-in user (app lock). */
export const POST = withUser(async ({ req, userId }) => {
  const { response } = PasskeyAssertion.parse(await readJson(req))
  await verifyAuthentication(req, response as unknown as AuthenticationResponseJSON, userId)
  return ok({ unlocked: true })
})
