import { ok, withUser } from "@/server/http"
import { getPendingReleases } from "@/server/services/releases"

/** "Novedades" not dismissed yet (only the newest if none was ever dismissed). */
export const GET = withUser(async ({ userId }) => ok(await getPendingReleases(userId)))
