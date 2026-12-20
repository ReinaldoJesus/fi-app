"use client"
import { useRef, useActionState, useState } from "react"
import { useRouter } from "next/navigation"
import { api, type TransactionSuggestions } from "@/lib/api/client"
import { QuickActionContent, quickActionCls } from "@/components/QuickAction"

type Account = { id: string; name: string; type?: string }
type Category = { id: string; name: string; type: string; icon: string | null }

const inputCls = "w-full px-3.5 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-[#2c2c2e] border border-transparent text-[#1d1d1f] dark:text-white placeholder-[#c7c7cc] dark:placeholder-[#636366] focus:outline-none focus:bg-white dark:focus:bg-[#1c1c1e] focus:border-[#007aff]/40 focus:shadow-[0_0_0_4px_rgba(0,122,255,0.12)] transition-all duration-200 text-[14px]"
const labelCls = "block text-[11px] font-semibold text-[#86868b] uppercase tracking-wide mb-1.5"
const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n)

export default function NewTransactionButton({
  accounts, categories, defaultAccountId, budgetStatus, variant = "button",
}: {
  accounts: Account[]
  categories: Category[]
  defaultAccountId?: string | null
  budgetStatus?: Record<string, { budget: number; spent: number }>
  /** "button" = default dark button; "income"/"expense" = quick-action tile that opens preset to that type */
  variant?: "button" | "income" | "expense"
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const initialType = variant === "income" ? "INCOME" : "EXPENSE"
  const [type, setType] = useState<"INCOME" | "EXPENSE">(initialType)
  const [selectedCategoryId, setSelectedCategoryId] = useState("")
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [hints, setHints] = useState<TransactionSuggestions | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [accountId, setAccountId] = useState("")
  const [showNotes, setShowNotes] = useState(false)
  // "Lo pagué yo y lo comparto": names of the others; each owes an equal part.
  const [showSplit, setShowSplit] = useState(false)
  const [splitWith, setSplitWith] = useState("")
  // Credit card purchase: how many monthly installments (1 = a single payment).
  const [cuotas, setCuotas] = useState(1)
  const [customCuotas, setCustomCuotas] = useState(false)
  const today = new Date().toLocaleDateString("en-CA")

  const budgetInfo = type === "EXPENSE" && selectedCategoryId && budgetStatus?.[selectedCategoryId]
    ? budgetStatus[selectedCategoryId]
    : null

  /** Smart default: the category this user picks most often for the type. */
  function defaultCategory(t: "INCOME" | "EXPENSE", h: TransactionSuggestions | null) {
    const id = h?.topCategory[t]
    return id && categories.some(c => c.id === id && c.type === t) ? id : ""
  }

  /** Smart default: the account set in the profile, else the one used most, else the first. */
  function defaultAccount(h: TransactionSuggestions | null) {
    const known = (id?: string | null) => (id && accounts.some(a => a.id === id) ? id : null)
    return known(defaultAccountId) ?? known(h?.topAccount) ?? accounts[0]?.id ?? ""
  }

  function openDialog(t: "INCOME" | "EXPENSE") {
    setType(t)
    setAmount("")
    setDescription("")
    setCategoryTouched(false)
    setShowNotes(false)
    setShowSplit(false)
    setSplitWith("")
    setCuotas(1)
    setCustomCuotas(false)
    setSelectedCategoryId(defaultCategory(t, hints))
    setAccountId(defaultAccount(hints))
    setFormKey(k => k + 1)
    dialogRef.current?.showModal()
    if (!hints) {
      api.transactions.suggestions().then(r => {
        if (!r.ok) return
        setHints(r.data)
        // Only fill the category if the user hasn't picked one meanwhile.
        setSelectedCategoryId(cur => cur || defaultCategory(t, r.data))
        if (!defaultAccountId) setAccountId(defaultAccount(r.data))
      })
    }
  }

  function changeType(t: "INCOME" | "EXPENSE") {
    setType(t)
    if (!categoryTouched) setSelectedCategoryId(defaultCategory(t, hints))
  }

  /** Picking a known description fills its usual category and amount (never overwrites what you typed). */
  function changeDescription(value: string) {
    setDescription(value)
    const match = hints?.suggestions.find(s => s.type === type && s.description.toLowerCase() === value.trim().toLowerCase())
    if (!match) return
    if (match.categoryId && (!categoryTouched || !selectedCategoryId)) setSelectedCategoryId(match.categoryId)
    if (!amount) setAmount(String(match.amount))
  }

  const typed = Number(amount) || 0
  const splitNames = splitWith.split(/[,;]+| y /).map(n => n.trim()).filter(Boolean).slice(0, 20)
  const splitShare = splitNames.length ? Math.round(typed / (splitNames.length + 1)) : 0
  const typeSuggestions = hints?.suggestions.filter(s => s.type === type) ?? []

  const [state, action, pending] = useActionState(async (_: unknown, formData: FormData) => {
    const result = await api.transactions.create(formData)
    if (result.ok && type === "EXPENSE" && showSplit && splitNames.length && splitShare > 0) {
      const r = await api.splits.create({ transactionId: result.data.id, people: splitNames.map(person => ({ person, amount: splitShare })) })
      if (r.error) return { ok: false as const, error: `El gasto se guardó, pero no se pudo dividir: ${r.error}` }
    }
    if (!result.error) {
      dialogRef.current?.close()
      router.refresh()
      // The new movement becomes a future suggestion.
      setHints(null)
    }
    return result
  }, undefined)

  return (
    <>
      {variant === "button" ? (
        <button onClick={() => openDialog("EXPENSE")}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#1d1d1f] dark:bg-white hover:opacity-90 text-white dark:text-[#1d1d1f] text-[13px] font-semibold rounded-xl transition-all">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nueva
        </button>
      ) : (
        <button type="button" className={quickActionCls}
          onClick={() => openDialog(initialType)}>
          <QuickActionContent kind={variant} label={variant === "income" ? "Ingreso" : "Gasto"} />
        </button>
      )}

      <dialog ref={dialogRef}
        className="bg-white dark:bg-[#1c1c1e] rounded-2xl p-6 w-full max-w-sm shadow-2xl border border-black/[0.08] dark:border-white/[0.08] backdrop:bg-black/40 open:flex open:flex-col m-auto"
        onClick={(e) => { if (e.target === e.currentTarget) dialogRef.current?.close() }}>

        <div className="flex items-center justify-between mb-6">
          <h3 className="text-[17px] font-semibold text-[#1d1d1f] dark:text-white">Nueva transacción</h3>
          <button type="button" onClick={() => dialogRef.current?.close()} className="text-[#86868b] hover:text-[#1d1d1f] dark:hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {state?.error && <p className="mb-4 text-[13px] text-[#ff3b30] bg-[#ff3b30]/10 border border-[#ff3b30]/20 px-3 py-2 rounded-xl">{state.error}</p>}

        {accounts.length === 0 ? (
          <p className="text-sm text-[#86868b] text-center py-6">Primero crea una cuenta en la sección Cuentas.</p>
        ) : (
          <form key={formKey} action={action} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#f5f5f7] dark:bg-white/[0.06] rounded-xl">
              {(["EXPENSE", "INCOME"] as const).map((t) => (
                <label key={t} className="cursor-pointer">
                  <input type="radio" name="type" value={t} checked={type === t} onChange={() => changeType(t)} className="sr-only" />
                  <span className={`block text-center py-2 rounded-lg text-[13px] font-semibold transition-all ${
                    type === t ? "bg-white dark:bg-white/[0.12] text-[#1d1d1f] dark:text-white shadow-sm" : "text-[#86868b]"
                  }`}>{t === "EXPENSE" ? "Gasto" : "Ingreso"}</span>
                </label>
              ))}
            </div>

            <div><label className={labelCls}>Monto (CLP)</label>
              <input name="amount" type="number" min="1" step="1" required placeholder="0" inputMode="numeric"
                value={amount} onChange={e => setAmount(e.target.value)} className={inputCls} /></div>

            <div><label className={labelCls}>Descripción</label>
              <input name="description" placeholder="Ej: Supermercado" autoComplete="off" list={`tx-hints-${type}`}
                value={description} onChange={e => changeDescription(e.target.value)} className={inputCls} />
              <datalist id={`tx-hints-${type}`}>
                {typeSuggestions.map(s => <option key={s.description} value={s.description} />)}
              </datalist>
            </div>

            {showNotes ? (
              <div><label className={labelCls}>Notas (opcional)</label>
                <textarea name="notes" placeholder="Detalles adicionales..." rows={2} autoFocus
                  className={inputCls + " resize-none"} /></div>
            ) : (
              <button type="button" onClick={() => setShowNotes(true)}
                className="text-[12px] font-medium text-[#007aff] hover:opacity-70 transition-opacity">
                + Agregar nota
              </button>
            )}

            {type === "EXPENSE" && (showSplit ? (
              <div className="rounded-xl border border-[#ff9500]/25 bg-[#ff9500]/[0.06] p-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label className={labelCls + " mb-0"}>👥 ¿Con quién lo compartes?</label>
                  <button type="button" onClick={() => { setShowSplit(false); setSplitWith("") }} className="text-[11px] font-semibold text-[#86868b]">Quitar</button>
                </div>
                <input value={splitWith} onChange={e => setSplitWith(e.target.value)} autoFocus autoComplete="off"
                  placeholder="Ej: Juan, Caro, Pedro" className={inputCls} />
                <p className="mt-1.5 text-[11px] text-[#86868b] leading-snug">
                  {splitNames.length && typed > 0
                    ? <>Son {splitNames.length + 1} con tú: cada uno pone <b className="text-[#1d1d1f] dark:text-white">{fmt(splitShare)}</b>. Te deben {fmt(splitShare * splitNames.length)}; lo ves en <b>Compartidos</b>.</>
                    : "Separa los nombres con comas. Se divide en partes iguales (las puedes cambiar después)."}
                </p>
              </div>
            ) : (
              <button type="button" onClick={() => setShowSplit(true)}
                className="block text-[12px] font-medium text-[#ff9500] hover:opacity-70 transition-opacity">
                👥 Lo pagué yo y lo comparto
              </button>
            ))}

            <div><label className={labelCls}>Fecha</label>
              <input name="date" type="date" defaultValue={today} required className={inputCls} /></div>

            <div><label className={labelCls}>Cuenta</label>
              <select name="accountId" required value={accountId} onChange={e => setAccountId(e.target.value)} className={inputCls}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.type === "CREDIT_CARD" ? `💳 ${a.name}` : a.name}</option>)}
              </select></div>

            {type === "EXPENSE" && accounts.find(a => a.id === accountId)?.type === "CREDIT_CARD" && (
              <div>
                <label className={labelCls}>Cuotas</label>
                <input type="hidden" name="installments" value={cuotas > 1 ? cuotas : ""} />
                <div className="flex gap-1.5 flex-wrap">
                  {[1, 3, 6, 12].map(n => (
                    <button key={n} type="button" onClick={() => { setCuotas(n); setCustomCuotas(false) }}
                      className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors ${!customCuotas && cuotas === n ? "bg-[#5e5ce6] text-white" : "bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white"}`}>
                      {n === 1 ? "Sin cuotas" : n}
                    </button>
                  ))}
                  <button type="button" onClick={() => { setCustomCuotas(true); if ([1, 3, 6, 12].includes(cuotas)) setCuotas(2) }}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-colors ${customCuotas ? "bg-[#5e5ce6] text-white" : "bg-[#f5f5f7] dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white"}`}>
                    Otra
                  </button>
                </div>
                {customCuotas && (
                  <input type="number" min={2} max={48} inputMode="numeric" value={cuotas} autoFocus
                    onChange={e => setCuotas(Math.max(1, Math.min(48, Number(e.target.value) || 1)))}
                    className={`${inputCls} mt-2`} placeholder="Número de cuotas" />
                )}
                {cuotas > 1 && typed > 0 && (
                  <p className="mt-1.5 text-[12px] text-[#6e6e73] dark:text-[#8e8e93]">
                    {cuotas} cuotas de <b className="text-[#5e5ce6]">{fmt(Math.round(typed / cuotas))}</b> al mes. El cupo se usa completo hoy.
                  </p>
                )}
              </div>
            )}

            {categories.filter((c) => c.type === type).length > 0 && (
              <div>
                <label className={labelCls}>Categoría</label>
                <select name="categoryId" value={selectedCategoryId} onChange={e => { setCategoryTouched(true); setSelectedCategoryId(e.target.value) }} className={inputCls}>
                  <option value="">Sin categoría</option>
                  {categories.filter((c) => c.type === type).map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </select>
                {budgetInfo && (() => {
                  // In context: what this amount does to the category's budget, as you type it.
                  const spentAfter = budgetInfo.spent + typed
                  const remaining = budgetInfo.budget - spentAfter
                  const pct = Math.round((spentAfter / budgetInfo.budget) * 100)
                  const share = Math.round((typed / budgetInfo.budget) * 100)
                  const over = remaining < 0
                  const color = over ? "#ff3b30" : pct >= 80 ? "#ff9500" : "#34c759"
                  return (
                    <div className="mt-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium" style={{ backgroundColor: `${color}15`, color }}>
                      {typed > 0 && <p className="mb-0.5">Este gasto es el {share}% de tu presupuesto de {categories.find(c => c.id === selectedCategoryId)?.name ?? "la categoría"}.</p>}
                      {over
                        ? <p>⚠️ {typed > 0 ? "Con este gasto lo superas" : "Superado"} por {fmt(Math.abs(remaining))} · {pct}% usado</p>
                        : <p>{typed > 0 ? "Después de este gasto quedan" : "Quedan"} {fmt(remaining)} de {fmt(budgetInfo.budget)} · {pct}% usado</p>
                      }
                    </div>
                  )
                })()}
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button type="button" onClick={() => dialogRef.current?.close()}
                className="flex-1 py-2.5 rounded-xl bg-[#f5f5f7] dark:bg-white/[0.06] text-[#1d1d1f] dark:text-white text-[13px] font-semibold hover:opacity-80 transition-opacity">
                Cancelar
              </button>
              <button type="submit" disabled={pending}
                className="flex-1 py-2.5 rounded-xl bg-[#1d1d1f] dark:bg-white hover:opacity-90 disabled:opacity-40 text-white dark:text-[#1d1d1f] font-semibold text-[13px] transition-all">
                {pending ? "Guardando..." : typed > 0 ? `Guardar ${type === "INCOME" ? "ingreso" : "gasto"} de ${fmt(typed)}` : "Guardar"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}
