import { ok, readJson, withUser } from "@/server/http"
import { ReleaseSeen } from "@/lib/api/schemas"
import { markReleaseSeen } from "@/server/services/releases"

/** Dismisses "Novedades" up to this release, on every device. */
export const POST = withUser(async ({ req, userId }) => ok(await markReleaseSeen(userId, ReleaseSeen.parse(await readJson(req)).id)))
