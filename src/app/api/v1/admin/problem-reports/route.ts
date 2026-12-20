import { ok, readQuery, withUser } from "@/server/http"
import { ProblemReportQuery } from "@/lib/api/schemas"
import { assertAdmin } from "@/server/admin"
import { listAllReports } from "@/server/services/problemReports"

/** Admin (ADMIN_EMAILS): every problem report, newest first. 404 for everyone else. */
export const GET = withUser(async ({ req, userId }) => {
  await assertAdmin(userId)
  return ok(await listAllReports(ProblemReportQuery.parse(readQuery(req))))
})
