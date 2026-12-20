import "server-only"
import type { z } from "zod"
import { prisma } from "@/lib/prisma"
import type { ProblemReportCreate, ProblemReportUpdate } from "@/lib/api/schemas"
import { emailLayout, sendEmail } from "../email"
import { notFound } from "../errors"

export type ProblemReportKind = "bug" | "idea" | "other"
export type ProblemReportStatus = "new" | "seen" | "planned" | "done" | "wontfix"

export type ProblemReportDTO = {
  id: string
  kind: ProblemReportKind
  message: string
  path: string | null
  status: ProblemReportStatus
  adminNote: string | null
  createdAt: string
  updatedAt: string
}

export type AdminProblemReportDTO = ProblemReportDTO & {
  userAgent: string | null
  user: { id: string; name: string | null; email: string }
}

const KIND_LABEL: Record<string, string> = { bug: "🐞 Algo falló", idea: "💡 Idea", other: "💬 Otra cosa" }

type Row = {
  id: string; kind: string; message: string; path: string | null; status: string
  adminNote: string | null; createdAt: Date; updatedAt: Date
}

const toDTO = (r: Row): ProblemReportDTO => ({
  id: r.id,
  kind: r.kind as ProblemReportKind,
  message: r.message,
  path: r.path,
  status: r.status as ProblemReportStatus,
  adminNote: r.adminNote,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
})

/** Stores a report and emails ALERT_EMAIL (if set). Email failures never fail the request. */
export async function createProblemReport(
  userId: string,
  input: z.output<typeof ProblemReportCreate>,
  meta: { userAgent?: string | null; alert?: boolean } = {},
): Promise<ProblemReportDTO> {
  const row = await prisma.problemReport.create({
    data: {
      userId,
      kind: input.kind,
      message: input.message,
      path: input.path?.slice(0, 500) || null,
      userAgent: meta.userAgent?.slice(0, 300) || null,
    },
  })

  const to = process.env.ALERT_EMAIL
  if (to && meta.alert !== false) {
    try {
      const { html, text } = emailLayout({
        title: `Nuevo reporte: ${KIND_LABEL[input.kind] ?? input.kind}`,
        intro: `${input.message.slice(0, 1500)}${input.path ? ` — pantalla: ${input.path}` : ""}`,
        footer: `Reporte ${row.id} · usuario ${userId}${meta.userAgent ? ` · ${meta.userAgent.slice(0, 160)}` : ""}`,
      })
      await sendEmail({ to, subject: `📝 Clarifi: ${KIND_LABEL[input.kind] ?? "reporte"}`, html, text })
    } catch (err) {
      console.error("[problem-reports] alert email failed:", (err as Error).message, "| report", row.id)
    }
  }
  return toDTO(row)
}

export async function listMyReports(userId: string): Promise<ProblemReportDTO[]> {
  const rows = await prisma.problemReport.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 })
  return rows.map(toDTO)
}

/** Admin: every report, newest first. */
export async function listAllReports({ status }: { status?: ProblemReportStatus } = {}): Promise<AdminProblemReportDTO[]> {
  const rows = await prisma.problemReport.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { user: { select: { id: true, name: true, email: true } } },
  })
  return rows.map(r => ({ ...toDTO(r), userAgent: r.userAgent, user: r.user }))
}

/** Admin: change status and/or note. */
export async function updateReport(id: string, input: z.output<typeof ProblemReportUpdate>): Promise<ProblemReportDTO> {
  const exists = await prisma.problemReport.findUnique({ where: { id }, select: { id: true } })
  if (!exists) throw notFound("Reporte")
  const row = await prisma.problemReport.update({
    where: { id },
    data: {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.adminNote !== undefined ? { adminNote: input.adminNote } : {}),
    },
  })
  return toDTO(row)
}
