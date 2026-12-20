import "server-only"
import { prisma } from "@/lib/prisma"
import { ApiError } from "./errors"

/**
 * Admins are listed in ADMIN_EMAILS (comma-separated, case-insensitive).
 * Everything admin-only answers 404 to everyone else, so it isn't discoverable.
 */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
}

export function isAdmin(user: { email?: string | null } | null | undefined): boolean {
  const email = user?.email?.trim().toLowerCase()
  return !!email && adminEmails().includes(email)
}

/** Checks the stored email of `userId` (not the session copy) against ADMIN_EMAILS. */
export async function isAdminUser(userId: string): Promise<boolean> {
  if (!adminEmails().length) return false
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } })
  return isAdmin(user)
}

/** Throws 404 unless the user is an admin. */
export async function assertAdmin(userId: string) {
  if (!(await isAdminUser(userId))) throw new ApiError(404, "not_found", "No encontrado")
}
