import { ok, readJson, withUser } from "@/server/http"
import { ProblemReportUpdate } from "@/lib/api/schemas"
import { assertAdmin } from "@/server/admin"
import { updateReport } from "@/server/services/problemReports"

/** Admin (ADMIN_EMAILS): sets a report's status and note. 404 for everyone else. */
export const PATCH = withUser<{ id: string }>(async ({ req, userId, params }) => {
  await assertAdmin(userId)
  return ok(await updateReport(params.id, ProblemReportUpdate.parse(await readJson(req))))
})
