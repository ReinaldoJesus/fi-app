"use client"
import { useId, useRef, useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { useKeyboardInset } from "@/lib/useKeyboardInset"
import { api, type ProblemReport } from "@/lib/api/client"

type Kind = "bug" | "idea" | "other"

const KINDS: { value: Kind; emoji: string; label: string; placeholder: string }[] = [
  { value: "bug", emoji: "🐞", label: "Algo falló", placeholder: "¿Qué estabas haciendo y qué pasó? Por ejemplo: al guardar un gasto, la pantalla se quedó cargando." },
  { value: "idea", emoji: "💡", label: "Tengo una idea", placeholder: "¿Qué te gustaría que Clarifi hiciera por ti?" },
  { value: "other", emoji: "💬", label: "Otra cosa", placeholder: "Cuéntanos lo que quieras." },
]

function deviceName(): string {
  if (typeof navigator === "undefined") return "computador"
  const ua = navigator.userAgent
  if (/iPhone|iPod/i.test(ua)) return "iPhone"
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "iPad"
  if (/Android/i.test(ua)) return "Android"
  return "computador"
}

/** Friendly name of the screen the person was on. */
function screenName(path: string): string {
  const names: [RegExp, string][] = [
    [/^\/dashboard\/?$/, "Inicio"],
    [/^\/dashboard\/transactions/, "Movimientos"],
    [/^\/dashboard\/accounts/, "Cuentas"],
    [/^\/dashboard\/analytics/, "Análisis"],
    [/^\/dashboard\/budgets/, "Presupuestos"],
    [/^\/dashboard\/savings/, "Metas"],
    [/^\/dashboard\/subscriptions/, "Suscripciones"],
    [/^\/dashboard\/categories/, "Categorías"],
    [/^\/dashboard\/shared/, "Compartidos"],
    [/^\/dashboard\/profile/, "Perfil"],
  ]
  return names.find(([re]) => re.test(path))?.[1] ?? path
}

/**
 * "Reportar un problema": a trigger (its children) that opens a sheet to tell us
 * about a bug, an idea or anything else. The screen and device go along automatically.
 */
export default function ReportProblemButton({ children, className = "", onSent }: {
  children: ReactNode
  className?: string
  onSent?: (report: ProblemReport) => void
}) {
  const pathname = usePathname() ?? ""
  const uid = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<Kind>("bug")
  const [message, setMessage] = useState("")
  const [device, setDevice] = useState("computador")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [session, setSession] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  // On the phone the sheet rides on top of the keyboard instead of hiding under it.
  const keyboard = useKeyboardInset(isOpen)

  function open() {
    setDevice(deviceName())
    setSent(false)
    setError(null)
    setSession(s => s + 1)
    setIsOpen(true)
    dialogRef.current?.showModal()
  }
  function close() {
    dialogRef.current?.close()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (message.trim().length < 5) {
      setError("Cuéntanos un poco más (mínimo 5 caracteres).")
      return
    }
    setBusy(true)
    const r = await api.problemReports.create({ kind, message: message.trim(), path: pathname || undefined })
    setBusy(false)
    if (!r.ok) {
      setError(r.fields?.message?.[0] ?? r.error)
      return
    }
    setSent(true)
    setMessage("")
    setKind("bug")
    onSent?.(r.data)
  }

  const current = KINDS.find(k => k.value === kind)!

  return (
    <>
      <button type="button" onClick={open} className={className}>{children}</button>

      <dialog ref={dialogRef}
        aria-labelledby={`${uid}-title`}
        onClose={() => setIsOpen(false)}
        style={keyboard ? { marginBottom: keyboard, maxHeight: `calc(100dvh - ${keyboard}px - 8px)` } : undefined}
        className={`bg-white dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-white w-full max-w-none sm:max-w-md m-0 mt-auto sm:m-auto rounded-t-3xl sm:rounded-3xl p-0 shadow-2xl border border-black/[0.08] dark:border-white/[0.08] backdrop:bg-black/40 backdrop:backdrop-blur-[2px] overflow-y-auto overscroll-contain transition-[margin] duration-200 ${keyboard ? "rounded-3xl" : ""}`}
        onClick={e => { if (e.target === e.currentTarget) close() }}>
        <motion.div key={session} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className={`px-5 pt-3 sm:p-6 ${keyboard ? "pb-4" : "pb-[max(1.25rem,env(safe-area-inset-bottom))]"}`}>
          <div className="sm:hidden mx-auto mb-3 h-1 w-9 rounded-full bg-black/15 dark:bg-white/20" aria-hidden />

          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div key="sent" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                className="py-6 text-center">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 16 }}
                  className="mx-auto w-16 h-16 rounded-full bg-[#34c759] flex items-center justify-center shadow-[0_10px_30px_rgba(52,199,89,0.35)]">
                  <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3} aria-hidden>
                    <motion.path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"
                      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.2, ease: "easeOut" }} />
                  </svg>
                </motion.div>
                <h3 className="mt-5 text-[18px] font-semibold tracking-tight">¡Gracias!</h3>
                <p className="mt-1.5 text-[14px] text-[#86868b] leading-relaxed max-w-xs mx-auto">
                  Lo revisamos y te avisamos en Novedades cuando esté listo.
                </p>
                <button type="button" onClick={close}
                  className="mt-6 w-full py-3 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.08] text-[14px] font-semibold hover:opacity-80">
                  Cerrar
                </button>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 id={`${uid}-title`} className="text-[18px] font-semibold tracking-tight">Reportar un problema</h3>
                    <p className="text-[13px] text-[#86868b] mt-0.5">Lo lee una persona del equipo, no un bot.</p>
                  </div>
                  <button type="button" onClick={close} aria-label="Cerrar"
                    className="w-8 h-8 -mr-1 flex-shrink-0 flex items-center justify-center rounded-full bg-[#f5f5f7] dark:bg-white/[0.08] text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-white">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}><path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>

                <div role="radiogroup" aria-label="Tipo de reporte" className="mt-4 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#f5f5f7] dark:bg-white/[0.06]">
                  {KINDS.map(k => {
                    const active = k.value === kind
                    return (
                      <button key={k.value} type="button" role="radio" aria-checked={active} onClick={() => setKind(k.value)}
                        className={`relative flex flex-col items-center gap-0.5 py-2 rounded-xl text-[12px] font-semibold transition-colors ${active ? "text-[#1d1d1f] dark:text-white" : "text-[#86868b]"}`}>
                        {active && (
                          <motion.span layoutId={`${uid}-pill`} className="absolute inset-0 rounded-xl bg-white dark:bg-[#3a3a3c] shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                            transition={{ type: "spring", stiffness: 450, damping: 34 }} />
                        )}
                        <motion.span className="relative text-[18px] leading-none" animate={{ scale: active ? 1.15 : 1 }}>{k.emoji}</motion.span>
                        <span className="relative">{k.label}</span>
                      </button>
                    )
                  })}
                </div>

                <textarea value={message} onChange={e => setMessage(e.target.value)} maxLength={2000} rows={keyboard ? 3 : 5} autoFocus
                  placeholder={current.placeholder} aria-label="Tu mensaje"
                  className="mt-3 w-full resize-none px-4 py-3 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-transparent placeholder-[#aeaeb2] dark:placeholder-[#636366] text-[14px] leading-relaxed focus:outline-none focus:bg-white dark:focus:bg-[#1c1c1e] focus:border-[#007aff]/40 focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)] transition-all duration-200" />

                <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-[#86868b]">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.2 7.8l-6.4 6.4a2 2 0 102.8 2.8l6.4-6.4a4 4 0 10-5.6-5.6l-6.4 6.4a6 6 0 108.5 8.5L19 15.4" />
                    </svg>
                    <span className="truncate">Se adjunta: pantalla {screenName(pathname)} · {device}</span>
                  </span>
                  <span className="flex-shrink-0 tabular-nums">{message.length}/2000</span>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto", x: [0, -6, 5, -3, 0] }} exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden mt-2 text-[12px] text-[#ff3b30]">{error}</motion.p>
                  )}
                </AnimatePresence>

                <motion.button type="submit" disabled={busy} whileTap={{ scale: 0.97 }}
                  className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#007aff] hover:bg-[#0071eb] disabled:opacity-50 text-white text-[14px] font-semibold shadow-[0_8px_20px_rgba(0,122,255,0.25)]">
                  {busy && <span className="w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin" aria-hidden />}
                  {busy ? "Enviando…" : "Enviar"}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </dialog>
    </>
  )
}
