"use client"
import { useActionState, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { api, type ProblemReport } from "@/lib/api/client"
import ReportProblemButton from "@/components/ReportProblemButton"
import { openWhatsNew } from "@/components/WhatsNew"
import { useSession } from "next-auth/react"
import ProviderBadge, { PROVIDER_LABEL } from "@/components/ProviderBadge"
import { LoadingScreen } from "@/components/BrandLoader"
import { FormAlert, IconInput, SubmitButton } from "@/components/AuthField"
import { Stagger, StaggerItem } from "@/components/motion"
import { logout } from "@/app/actions/auth"
import PushSettings from "./PushSettings"
import ShortcutsSettings from "./ShortcutsSettings"
import WhatsAppSettings from "./WhatsAppSettings"
import { Group, Row, ToggleRow } from "./ui"
import { COUNTRIES, countryOf } from "@/lib/countries"

type Account = { id: string; name: string }

type Settings = {
  budgetCarryOver: boolean
  notifSubscriptions: boolean
  notifInactivity: boolean
  notifBudget: boolean
  notifWeekly: boolean
  hideAmountsOnStart: boolean
  defaultAccountId: string | null
  country: string | null
}

const inputCls = "w-full px-4 py-3 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-transparent text-[#1d1d1f] dark:text-white placeholder-[#c7c7cc] dark:placeholder-[#636366] focus:outline-none focus:bg-white dark:focus:bg-[#1c1c1e] focus:border-[#007aff]/40 focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)] transition-all duration-200 text-[14px]"
const labelCls = "block text-[11px] font-semibold text-[#86868b] uppercase tracking-wide mb-1.5"
const selectCls = "max-w-[46%] truncate pl-3 pr-8 py-2 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-transparent text-[#1d1d1f] dark:text-white text-[13px] font-medium focus:outline-none focus:border-[#007aff]/40 focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)] transition-all duration-200"

export default function ProfileClient({
  initialSettings,
  accounts,
  hasPassword,
  reports,
  isAdmin,
}: {
  initialSettings: Settings
  accounts: Account[]
  /** From the server: whether the account can sign in with email + password. */
  hasPassword: boolean
  /** The person's own problem reports, newest first. */
  reports: ProblemReport[]
  isAdmin: boolean
}) {
  const { data: session, update } = useSession()
  const [showPassword, setShowPassword] = useState(false)
  const [settings, setSettings] = useState(initialSettings)
  const [settingsSaved, setSettingsSaved] = useState(false)
  const [, startSave] = useTransition()

  const [state, action, pending] = useActionState(async (_: unknown, formData: FormData) => {
    const name = String(formData.get("name") ?? "").trim()
    const currentPassword = String(formData.get("currentPassword") ?? "")
    const newPassword = String(formData.get("newPassword") ?? "")

    if (name) {
      const r = await api.me.update({ name })
      if (r.error) return { error: r.error }
    }
    if (newPassword) {
      const r = await api.me.changePassword({ currentPassword, newPassword })
      if (r.error) return { error: r.error }
    }
    await update()
    return { success: "Cambios guardados correctamente" }
  }, undefined)

  const user = session?.user
  const initial = (user?.name ?? user?.email ?? "U")[0].toUpperCase()
  const country = countryOf(settings.country)

  function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
    const next = { ...settings, [key]: value }
    setSettings(next)
    setSettingsSaved(false)
    startSave(async () => {
      await api.me.update({ [key]: value })
      setSettingsSaved(true)
      setTimeout(() => setSettingsSaved(false), 2000)
    })
  }

  const saved = (
    <AnimatePresence>
      {settingsSaved && (
        <motion.span initial={{ opacity: 0, scale: 0.8, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34c759] bg-[#34c759]/10 px-2 py-0.5 rounded-full">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          Guardado
        </motion.span>
      )}
    </AnimatePresence>
  )

  return (
    <Stagger className="max-w-xl mx-auto px-4 lg:px-8 py-6 lg:py-8 space-y-7">

      {/* Hero */}
      <StaggerItem>
        <section className="relative isolate overflow-hidden [transform:translateZ(0)] rounded-3xl bg-gradient-to-br from-[#1d1d1f] via-[#232326] to-[#2c2c2e] dark:from-[#1c1c1e] dark:via-[#161618] dark:to-[#0b0b0c] dark:border dark:border-white/[0.08] text-white px-6 pt-7 pb-6 text-center">
          <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[30rem] h-[22rem] bg-[radial-gradient(closest-side,rgba(0,122,255,0.30),transparent)]" />
          <div className="pointer-events-none absolute -bottom-40 -right-24 w-[22rem] h-[22rem] bg-[radial-gradient(closest-side,rgba(52,199,89,0.14),transparent)]" />
          <div className="relative">
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
              className="relative mx-auto w-[84px] h-[84px] rounded-full p-[3px] bg-[conic-gradient(from_200deg,#007aff,#34c759,#ffcc00,#ff9500,#007aff)]">
              {user?.image ? (
                <img src={user.image} alt="" className="w-full h-full rounded-full border-[3px] border-[#1d1d1f] object-cover" />
              ) : (
                <div className="w-full h-full rounded-full border-[3px] border-[#1d1d1f] bg-gradient-to-br from-[#3a3a3c] to-[#1d1d1f] flex items-center justify-center text-[32px] font-semibold">
                  {initial}
                </div>
              )}
              {user?.image && <ProviderBadge provider={user.provider} size={26} ringClass="ring-[#1d1d1f]" />}
            </motion.div>
            <p className="mt-4 text-[22px] font-semibold tracking-tight">{user?.name ?? "—"}</p>
            <p className="text-[13px] text-white/55 mt-0.5 truncate">{user?.email}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-white/[0.08] border border-white/[0.08] px-2.5 py-1 rounded-full">
                {country.flag} {country.name} · {country.currency}
              </span>
              {(user?.provider === "google" || user?.provider === "github") ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-white/[0.08] border border-white/[0.08] px-2.5 py-1 rounded-full">
                  Entras con {PROVIDER_LABEL[user.provider]}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-white/[0.08] border border-white/[0.08] px-2.5 py-1 rounded-full">
                  <svg className="w-3 h-3 text-[#30d158]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}><rect x="5" y="11" width="14" height="10" rx="2" /><path strokeLinecap="round" d="M8 11V7a4 4 0 118 0v4" /></svg>
                  Email y contraseña
                </span>
              )}
            </div>
          </div>
        </section>
      </StaggerItem>

      {/* Account */}
      <StaggerItem>
        <form action={action}>
          <Group title="Tu cuenta">
            <div className="p-4 space-y-3">
              <div>
                <label className={labelCls}>Nombre</label>
                <IconInput icon="user" name="name" type="text" defaultValue={user?.name ?? ""} placeholder="Tu nombre" />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <IconInput icon="mail" type="email" value={user?.email ?? ""} readOnly className="text-[#86868b] cursor-not-allowed" />
                <p className="text-[11px] text-[#86868b] mt-1.5">El email no se puede cambiar.</p>
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="flex-shrink-0 w-[30px] h-[30px] rounded-[8px] bg-gradient-to-b from-[#8e8e93] to-[#636366] text-white flex items-center justify-center">
                    <svg className="w-[17px] h-[17px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 11V7.5a4 4 0 018 0V11M7.5 11h9a2.5 2.5 0 012.5 2.5v5a2.5 2.5 0 01-2.5 2.5h-9A2.5 2.5 0 015 18.5v-5A2.5 2.5 0 017.5 11z" /></svg>
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white">Contraseña</p>
                    {!hasPassword && <p className="text-[12px] text-[#86868b] mt-0.5">Entras con una cuenta social.</p>}
                  </div>
                </div>
                {hasPassword ? (
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="text-[13px] text-[#007aff] font-semibold hover:opacity-70 transition-opacity">
                    {showPassword ? "Cancelar" : "Cambiar"}
                  </button>
                ) : (
                  <Link href="/forgot-password" className="text-[13px] text-[#007aff] font-semibold hover:opacity-70">Crear una</Link>
                )}
              </div>
              <AnimatePresence initial={false}>
                {hasPassword && showPassword && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden">
                    <div className="space-y-3 pt-4">
                      <div>
                        <label className={labelCls}>Contraseña actual</label>
                        <IconInput icon="lock" name="currentPassword" type="password" autoComplete="current-password" placeholder="••••••••" />
                      </div>
                      <div>
                        <label className={labelCls}>Nueva contraseña</label>
                        <IconInput icon="shield" name="newPassword" type="password" autoComplete="new-password" placeholder="Mínimo 8, una mayúscula y un número" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="p-4 space-y-3">
              <AnimatePresence>
                {state?.success && <FormAlert key="ok" tone="success" className="">{state.success}</FormAlert>}
                {state?.error && <FormAlert key={state.error} tone="error" className="">{state.error}</FormAlert>}
              </AnimatePresence>
              <SubmitButton pending={pending} pendingLabel="Guardando…">Guardar cambios</SubmitButton>
            </div>
          </Group>
        </form>
      </StaggerItem>

      {/* Notifications */}
      <StaggerItem>
        <Group title="Notificaciones" aside={saved}>
          <PushSettings />
          <ToggleRow icon="calendar" color="#ff9500" label="Cobros que se acercan"
            description="Suscripciones que se cobran en los próximos 3 días."
            checked={settings.notifSubscriptions} onChange={v => updateSetting("notifSubscriptions", v)} />
          <ToggleRow icon="gauge" color="#ff3b30" label="Alertas de presupuesto"
            description="Cuando una categoría llega al 90% del mes."
            checked={settings.notifBudget} onChange={v => updateSetting("notifBudget", v)} />
          <ToggleRow icon="calendar" color="#30b0c7" label="Resumen de los lunes"
            description="Cuánto gastaste la semana pasada, en qué y cuánto te queda del mes."
            checked={settings.notifWeekly} onChange={v => updateSetting("notifWeekly", v)} />
          <WeeklyPreview />
          <ToggleRow icon="moon" color="#5e5ce6" label="Recordatorio diario"
            description="Si no has anotado movimientos en el día."
            checked={settings.notifInactivity} onChange={v => updateSetting("notifInactivity", v)} />
        </Group>
      </StaggerItem>

      {/* Preferences */}
      <StaggerItem>
        <Group title="Preferencias" footer={`Sugerimos bancos y moneda de ${country.name} al crear cuentas.`}>
          <ToggleRow icon="eyeOff" color="#8e8e93" label="Ocultar montos al abrir"
            description="Se ven como •••• hasta que toques el ojo."
            checked={settings.hideAmountsOnStart} onChange={v => updateSetting("hideAmountsOnStart", v)} />
          <ToggleRow icon="repeat" color="#007aff" label="Repetir presupuestos"
            description="Copia los del mes anterior al empezar un mes."
            checked={settings.budgetCarryOver} onChange={v => updateSetting("budgetCarryOver", v)} />
          <Row icon="globe" color="#30b0c7" label="País">
            <select value={settings.country ?? ""} onChange={e => updateSetting("country", e.target.value || null)} className={selectCls}>
              {!settings.country && <option value="">Elige tu país</option>}
              {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}
            </select>
          </Row>
          {accounts.length > 0 && (
            <Row icon="wallet" color="#34c759" label="Cuenta por defecto" description="Al anotar un movimiento.">
              <select value={settings.defaultAccountId ?? ""} onChange={e => updateSetting("defaultAccountId", e.target.value || null)} className={selectCls}>
                <option value="">Ninguna</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Row>
          )}
        </Group>
      </StaggerItem>

      {/* Automations */}
      <StaggerItem className="space-y-7">
        <WhatsAppSettings />
        <ShortcutsSettings />
      </StaggerItem>

      <StaggerItem>
        <Help initialReports={reports} isAdmin={isAdmin} />
      </StaggerItem>

      <StaggerItem>
        <YourData hasPassword={hasPassword} />
      </StaggerItem>

      <StaggerItem>
        <p className="text-center text-[12px] text-[#86868b] pb-2">
          <Link href="/privacy" className="hover:text-[#007aff]">Política de privacidad</Link>
          {" · "}
          <Link href="/terms" className="hover:text-[#007aff]">Términos de uso</Link>
        </p>
      </StaggerItem>
    </Stagger>
  )
}

/** Shows what Monday's summary would say, and can send it now as a test. */
function WeeklyPreview() {
  const [state, setState] = useState<{ text: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  async function preview() {
    setBusy(true)
    const r = await api.me.weeklySummary.preview()
    setBusy(false)
    setState(r.ok
      ? r.data ? { ok: true, text: `${r.data.title}. ${r.data.body}` } : { ok: true, text: "Aún no hay gastos en las últimas dos semanas." }
      : { ok: false, text: r.error })
  }
  async function send() {
    setBusy(true)
    const r = await api.me.weeklySummary.send()
    setBusy(false)
    setState(r.ok ? { ok: true, text: "Te lo enviamos a tus dispositivos." } : { ok: false, text: r.error })
  }
  return (
    <div className="px-4 py-2.5 pl-[60px]">
      <div className="flex gap-4">
        <button type="button" onClick={preview} disabled={busy} className="text-[12px] font-semibold text-[#007aff] disabled:opacity-40">Ver cómo se ve</button>
        <button type="button" onClick={send} disabled={busy} className="text-[12px] font-semibold text-[#007aff] disabled:opacity-40">Enviármelo ahora</button>
      </div>
      <AnimatePresence>
        {state && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className={`overflow-hidden mt-2 text-[12px] leading-snug ${state.ok ? "text-[#1d1d1f] dark:text-white" : "text-[#ff3b30]"}`}>{state.text}</motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

const chevron = (
  <svg className="w-4 h-4 text-[#c7c7cc]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
)

const STATUS: Record<ProblemReport["status"], { label: string; cls: string }> = {
  new: { label: "Nuevo", cls: "bg-[#007aff]/10 text-[#007aff]" },
  seen: { label: "Visto", cls: "bg-[#5e5ce6]/12 text-[#5e5ce6]" },
  planned: { label: "Planeado", cls: "bg-[#ff9500]/12 text-[#c76a00] dark:text-[#ff9f0a]" },
  done: { label: "Listo", cls: "bg-[#34c759]/12 text-[#248a3d] dark:text-[#30d158]" },
  wontfix: { label: "No se hará", cls: "bg-[#8e8e93]/15 text-[#6e6e73] dark:text-[#aeaeb2]" },
}
const KIND_EMOJI: Record<ProblemReport["kind"], string> = { bug: "🐞", idea: "💡", other: "💬" }
const shortDate = (iso: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" }).format(new Date(iso))

/** "Ayuda": report a problem, see what's new, and follow your reports. */
function Help({ initialReports, isAdmin }: { initialReports: ProblemReport[]; isAdmin: boolean }) {
  const [reports, setReports] = useState(initialReports)
  const rowCls = "block w-full text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04] transition-colors"
  return (
    <div className="space-y-7">
      <Group title="Ayuda" footer="Cuando arreglemos algo que reportaste, te lo contamos en Novedades.">
        <ReportProblemButton className={rowCls} onSent={r => setReports(list => [r, ...list])}>
          <Row icon="chat" color="#ff9500" label="Reportar un problema" description="Algo falló, una idea o cualquier cosa.">{chevron}</Row>
        </ReportProblemButton>
        <button type="button" onClick={openWhatsNew} className={rowCls}>
          <Row icon="sparkles" color="#007aff" label="Ver novedades" description="Lo último que agregamos a Clarifi.">{chevron}</Row>
        </button>
        {isAdmin && (
          <Link href="/dashboard/admin/reports" className={rowCls}>
            <Row icon="shield" color="#1d1d1f" label="Reportes (admin)" description="Revisa y responde los reportes de todos.">{chevron}</Row>
          </Link>
        )}
      </Group>

      {reports.length > 0 && (
        <Group title="Mis reportes">
          <AnimatePresence initial={false}>
            {reports.map(r => (
              <motion.div key={r.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                className="overflow-hidden">
                <div className="px-4 py-3.5 flex gap-3">
                  <span className="flex-shrink-0 w-[30px] h-[30px] rounded-[8px] bg-[#f5f5f7] dark:bg-white/[0.07] flex items-center justify-center text-[15px]" aria-hidden>{KIND_EMOJI[r.kind]}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                      <span className="text-[11px] text-[#86868b] flex-shrink-0">{shortDate(r.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] text-[#1d1d1f] dark:text-white leading-snug line-clamp-3 break-words">{r.message}</p>
                    {r.adminNote && (
                      <p className="mt-2 text-[12px] leading-snug text-[#3a3a3c] dark:text-white/75 bg-[#f5f5f7] dark:bg-white/[0.06] rounded-xl px-3 py-2">
                        <span className="font-semibold">Equipo Clarifi: </span>{r.adminNote}
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </Group>
      )}
    </div>
  )
}

/** "Tus datos": download everything, or permanently delete the account. */
function YourData({ hasPassword }: { hasPassword: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState<{ message?: string; fields?: Record<string, string[]> }>({})
  const [deleting, setDeleting] = useState(false)

  async function onDelete(form: FormData) {
    setError({})
    setDeleting(true)
    const r = await api.me.remove({
      confirm: String(form.get("confirm") ?? "") as "ELIMINAR",
      password: String(form.get("password") ?? "") || undefined,
    })
    if (!r.ok) {
      setDeleting(false)
      setError({ message: r.fields ? undefined : r.error, fields: r.fields })
      return
    }
    await logout()
  }

  return (
    <>
      {deleting && <LoadingScreen overlay label="Eliminando tu cuenta…" />}
      <Group title="Tus datos" footer="Tus datos son tuyos: puedes llevártelos o borrarlos cuando quieras.">
        <a href={api.me.exportUrl} download className="block hover:bg-black/[0.02] dark:hover:bg-white/[0.03] active:bg-black/[0.04] transition-colors">
          <Row icon="download" color="#007aff" label="Descargar mis datos" description="Un archivo con todas tus cuentas y movimientos.">
            <svg className="w-4 h-4 text-[#c7c7cc]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </Row>
        </a>
        <button type="button" onClick={() => { setError({}); dialogRef.current?.showModal() }}
          className="block w-full text-left hover:bg-[#ff3b30]/[0.04] active:bg-[#ff3b30]/[0.08] transition-colors">
          <Row icon="trash" color="#ff3b30" label="Eliminar mi cuenta" description="Borra todo para siempre.">
            <svg className="w-4 h-4 text-[#c7c7cc]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
          </Row>
        </button>
      </Group>

      <dialog ref={dialogRef}
        className="bg-white dark:bg-[#1c1c1e] rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-black/[0.08] dark:border-white/[0.08] backdrop:bg-black/40 open:flex open:flex-col m-auto"
        onClick={e => { if (e.target === e.currentTarget) dialogRef.current?.close() }}>
        <h3 className="text-[17px] font-semibold text-[#1d1d1f] dark:text-white">¿Eliminar tu cuenta?</h3>
        <p className="text-[13px] text-[#86868b] mt-1.5 mb-4 leading-relaxed">
          Se borrarán para siempre tus cuentas, movimientos, presupuestos, metas, suscripciones y boletas.
          <strong className="text-[#1d1d1f] dark:text-white"> No se puede deshacer.</strong> Si quieres, descarga tus datos antes.
        </p>
        <form action={onDelete} className="space-y-3">
          {error.message && <p className="text-[12px] text-[#ff3b30]">{error.message}</p>}
          <div>
            <label className={labelCls}>Escribe ELIMINAR para confirmar</label>
            <input name="confirm" required autoComplete="off" placeholder="ELIMINAR" className={inputCls} />
            {error.fields?.confirm && <p className="text-[12px] text-[#ff3b30] mt-1">{error.fields.confirm[0]}</p>}
          </div>
          {hasPassword && (
            <div>
              <label className={labelCls}>Tu contraseña</label>
              <input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" className={inputCls} />
              {error.fields?.password && <p className="text-[12px] text-[#ff3b30] mt-1">{error.fields.password[0]}</p>}
            </div>
          )}
          <div className="flex gap-2.5 pt-1">
            <button type="button" onClick={() => dialogRef.current?.close()}
              className="flex-1 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.06] text-[#1d1d1f] dark:text-white text-[13px] font-semibold hover:opacity-80">
              Cancelar
            </button>
            <button type="submit" disabled={deleting}
              className="flex-1 py-2.5 rounded-xl bg-[#ff3b30] text-white text-[13px] font-semibold hover:opacity-90 disabled:opacity-50">
              Eliminar para siempre
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
