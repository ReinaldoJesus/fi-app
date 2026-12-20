import { ok, readJson, withUser } from "@/server/http"
import { ProblemReportCreate } from "@/lib/api/schemas"
import { createProblemReport, listMyReports } from "@/server/services/problemReports"
import { assertRateLimit, RULES } from "@/server/rateLimit"

/** The signed-in person's own reports and their status. */
export const GET = withUser(async ({ userId }) => ok(await listMyReports(userId)))

/** "Reportar un problema": stores it and alerts the team. */
export const POST = withUser(async ({ req, userId }) => {
  const input = ProblemReportCreate.parse(await readJson(req))
  await assertRateLimit(`problem-report:user:${userId}`, RULES.problemReportUser, "Demasiados reportes")
  // Automated tests mark their reports so they're stored without emailing.
  const isTest = req.headers.get("x-clarifi-test") === "1"
  return ok(await createProblemReport(userId, input, { userAgent: req.headers.get("user-agent"), alert: !isTest }), 201)
})
