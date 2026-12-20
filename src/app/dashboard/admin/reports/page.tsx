import { notFound } from "next/navigation"
import { auth } from "@/auth"
import { isAdminUser } from "@/server/admin"
import { listAllReports } from "@/server/services/problemReports"
import { RELEASES } from "@/lib/releases"
import AdminReportsClient from "./AdminReportsClient"

/** Admin only (ADMIN_EMAILS): every problem report, to triage and answer. */
export default async function AdminReportsPage() {
  const session = await auth()
  const userId = session?.user?.id
  if (!userId || !(await isAdminUser(userId))) notFound()

  const reports = await listAllReports()
  const latestRelease = RELEASES[0]?.id ?? null
  return <AdminReportsClient initialReports={reports} latestRelease={latestRelease} />
}
