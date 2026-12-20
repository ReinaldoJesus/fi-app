import "server-only"
import { prisma } from "@/lib/prisma"
import { RELEASES, releasesAfter, type Release } from "@/lib/releases"
import { badRequest } from "../errors"

export type PendingReleases = {
  releases: Release[]
  /** Ids of the user's own reports that these releases fix. */
  fixedForYou: string[]
}

/** "Novedades" the user hasn't dismissed yet (only the newest if they never dismissed one). */
export async function getPendingReleases(userId: string): Promise<PendingReleases> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { lastSeenRelease: true } })
  const releases = releasesAfter(user?.lastSeenRelease)
  return { releases, fixedForYou: await fixedReportsOf(userId, releases) }
}

/** Ids of the user's reports that any of `releases` resolves. */
export async function fixedReportsOf(userId: string, releases: Release[]): Promise<string[]> {
  const fixes = [...new Set(releases.flatMap(r => r.fixes ?? []))]
  if (!fixes.length) return []
  const mine = await prisma.problemReport.findMany({ where: { userId, id: { in: fixes } }, select: { id: true } })
  return mine.map(r => r.id)
}

/** Marks a release (and everything older) as seen. Never moves back to an older one. */
export async function markReleaseSeen(userId: string, id: string) {
  const next = RELEASES.findIndex(r => r.id === id)
  if (next === -1) throw badRequest("Esa versión no existe", { id: ["Versión desconocida"] })
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { lastSeenRelease: true } })
  const current = user?.lastSeenRelease ? RELEASES.findIndex(r => r.id === user.lastSeenRelease) : -1
  const lastSeenRelease = current !== -1 && current < next ? user!.lastSeenRelease! : id
  if (lastSeenRelease !== user?.lastSeenRelease) {
    await prisma.user.update({ where: { id: userId }, data: { lastSeenRelease } })
  }
  return { lastSeenRelease }
}
