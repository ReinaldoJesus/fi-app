import { ok, readJson, withPublic } from "@/server/http"
import { PasskeyAssertion } from "@/lib/api/schemas"
import type { AuthenticationResponseJSON } from "@simplewebauthn/types"
import { assertRateLimit, clientIp, RULES } from "@/server/rateLimit"
import { authenticationOptions, issueLoginTicket, verifyAuthentication } from "@/server/services/passkeys"

/** Options to sign in with any passkey saved for this site (the phone shows its own list). */
export const GET = withPublic(async ({ req }) => {
  await assertRateLimit(`passkey:ip:${await clientIp()}`, RULES.passkeyIp)
  return ok(await authenticationOptions(req, null))
})

/**
 * Verifies the Face ID answer and returns a one-time ticket (60 s) for
 * signIn("passkey", { ticket }), which starts the normal session.
 */
export const POST = withPublic(async ({ req }) => {
  await assertRateLimit(`passkey:ip:${await clientIp()}`, RULES.passkeyIp)
  const { response } = PasskeyAssertion.parse(await readJson(req))
  const userId = await verifyAuthentication(req, response as unknown as AuthenticationResponseJSON, null)
  return ok({ ticket: await issueLoginTicket(userId) })
})
