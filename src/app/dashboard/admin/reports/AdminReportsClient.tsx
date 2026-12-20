"use client"
import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { api, type AdminProblemReport, type ProblemReportStatus } from "@/lib/api/client"

const STATUSES: { value: ProblemReportStatus; label: string; cls: string }[] = [
  { value: "new", label: "Nuevo", cls: "bg-[#007aff]/10 text-[#007aff]" },
  { value: "seen", label: "Visto", cls: "bg-[#5e5ce6]/12 text-[#5e5ce6]" },
  { value: "planned", label: "Planeado", cls: "bg-[#ff9500]/12 text-[#c76a00] dark:text-[#ff9f0a]" },
  { value: "done", label: "Listo", cls: "bg-[#34c759]/12 text-[#248a3d] dark:text-[#30d158]" },
  { value: "wontfix", label: "No se hará", cls: "bg-[#8e8e93]/15 text-[#6e6e73] dark:text-[#aeaeb2]" },
]
const STATUS = Object.fromEntries(STATUSES.map(s => [s.value, s])) as Record<ProblemReportStatus, (typeof STATUSES)[number]>
const KIND = { bug: "🐞 Algo falló", idea: "💡 Idea", other: "💬 Otra cosa" } as const

const card = "bg-white dark:bg-[#1c1c1e] rounded-2xl border border-black/[0.07] dark:border-white/[0.07] shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:shadow-none"
const fmt = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))

export default function AdminReportsClient({ initialReports, latestRelease }: { initialReports: AdminProblemReport[]; latestRelease: string | null }) {
  const [reports, setReports] = useState(initialReports)
  const [filter, setFilter] = useState<ProblemReportStatus | "all">("all")

  const counts = Object.fromEntries(STATUSES.map(s => [s.value, reports.filter(r => r.status === s.value).length]))
  const visible = filter === "all" ? reports : reports.filter(r => r.status === filter)
  const chips: { value: ProblemReportStatus | "all"; label: string; count: number }[] = [
    { value: "all", label: "Todos", count: reports.length },
    ...STATUSES.map(s => ({ value: s.value, label: s.label, count: counts[s.value] })),
  ]

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-5">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight text-[#1d1d1f] dark:text-white">Reportes</h1>
        <p className="text-[13px] text-[#86868b] mt-1 leading-relaxed">
          Lo que reportan las personas desde la app. Al publicar un arreglo, agrega el id del reporte a <code className="text-[12px]">fixes</code> de
          la versión en <code className="text-[12px]">src/lib/releases.ts</code>{latestRelease ? <> (la última es <code className="text-[12px]">{latestRelease}</code>)</> : null} y márcalo como Listo:
          quien lo reportó verá &quot;Arreglamos algo que nos reportaste&quot; en Novedades.
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none]">
        {chips.map(c => {
          const active = filter === c.value
          return (
            <button key={c.value} type="button" onClick={() => setFilter(c.value)}
              className={`relative flex-shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold transition-colors ${active ? "text-white dark:text-[#1d1d1f]" : "text-[#6e6e73] dark:text-[#aeaeb2] bg-black/[0.04] dark:bg-white/[0.06]"}`}>
              {active && <motion.span layoutId="admin-report-filter" className="absolute inset-0 rounded-full bg-[#1d1d1f] dark:bg-white" transition={{ type: "spring", stiffness: 450, damping: 34 }} />}
              <span className="relative">{c.label} <span className="opacity-60 tabular-nums">{c.count}</span></span>
            </button>
          )
        })}
      </div>

      {visible.length === 0 ? (
        <p className={`${card} px-4 py-10 text-center text-[13px] text-[#86868b]`}>No hay reportes aquí.</p>
      ) : (
        <motion.div layout className="space-y-3">
          <AnimatePresence initial={false}>
            {visible.map(r => (
              <motion.div key={r.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}>
                <ReportCard report={r} onSaved={next => setReports(list => list.map(x => (x.id === next.id ? { ...x, ...next } : x)))} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  )
}

function ReportCard({ report, onSaved }: { report: AdminProblemReport; onSaved: (r: Partial<AdminProblemReport> & { id: string }) => void }) {
  const [status, setStatus] = useState(report.status)
  const [note, setNote] = useState(report.adminNote ?? "")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const dirty = status !== report.status || note.trim() !== (report.adminNote ?? "")

  async function save() {
    setBusy(true)
    setMsg(null)
    const r = await api.admin.problemReports.update(report.id, { status, adminNote: note })
    setBusy(false)
    if (!r.ok) return setMsg({ ok: false, text: r.error })
    onSaved(r.data)
    setMsg({ ok: true, text: "Guardado" })
    setTimeout(() => setMsg(null), 2000)
  }

  return (
    <article className={`${card} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#1d1d1f] dark:text-white">{KIND[report.kind]}</p>
          <p className="text-[12px] text-[#86868b] truncate">{report.user.name ?? "Sin nombre"} · {report.user.email}</p>
        </div>
        <span className={`flex-shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS[report.status].cls}`}>{STATUS[report.status].label}</span>
      </div>

      <p className="mt-3 text-[14px] leading-relaxed text-[#1d1d1f] dark:text-white whitespace-pre-wrap break-words">{report.message}</p>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#86868b]">
        <span>{fmt(report.createdAt)}</span>
        {report.path && <span className="font-mono">{report.path}</span>}
        <button type="button" className="font-mono hover:text-[#007aff]" title="Copiar id" onClick={() => navigator.clipboard?.writeText(report.id)}>#{report.id}</button>
      </div>
      {report.userAgent && <p className="mt-1 text-[10px] text-[#aeaeb2] dark:text-[#636366] line-clamp-1 break-all" title={report.userAgent}>{report.userAgent}</p>}

      <div className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] space-y-2.5">
        <div className="flex items-center gap-2">
          <label className="text-[12px] font-semibold text-[#86868b]" htmlFor={`st-${report.id}`}>Estado</label>
          <select id={`st-${report.id}`} value={status} onChange={e => setStatus(e.target.value as ProblemReportStatus)}
            className="flex-1 sm:flex-none pl-3 pr-8 py-2 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[13px] font-medium text-[#1d1d1f] dark:text-white focus:outline-none focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)]">
            {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={2000}
          placeholder="Nota para la persona (la verá en Perfil → Mis reportes)"
          className="w-full resize-none px-3 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-transparent text-[13px] text-[#1d1d1f] dark:text-white placeholder-[#aeaeb2] dark:placeholder-[#636366] focus:outline-none focus:border-[#007aff]/40 focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)]" />
        <div className="flex items-center justify-end gap-3">
          <AnimatePresence>
            {msg && (
              <motion.span initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                className={`text-[12px] font-semibold ${msg.ok ? "text-[#34c759]" : "text-[#ff3b30]"}`}>{msg.text}</motion.span>
            )}
          </AnimatePresence>
          <motion.button type="button" onClick={save} disabled={busy || !dirty} whileTap={{ scale: 0.96 }}
            className="px-4 py-2 rounded-xl bg-[#007aff] text-white text-[13px] font-semibold disabled:opacity-40">
            {busy ? "Guardando…" : "Guardar"}
          </motion.button>
        </div>
      </div>
    </article>
  )
}
