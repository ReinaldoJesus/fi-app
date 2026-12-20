/**
 * In-app release notes ("Novedades"). Newest first. Each person sees, once, the
 * releases newer than the last one they dismissed (User.lastSeenRelease); someone
 * who never dismissed any sees only the newest.
 *
 * To ship one: add an entry at the top with a new unique id. If it resolves
 * problem reports, list their ids in `fixes` (and mark them "done" in
 * /dashboard/admin/reports): the people who reported them get a special line.
 */
export type ReleaseItem = { icon: string; text: string }
export type Release = {
  /** Unique and stable, e.g. "2026-12-20-tarjetas". */
  id: string
  /** YYYY-MM-DD */
  date: string
  title: string
  items: ReleaseItem[]
  /** ProblemReport ids this release resolves. */
  fixes?: string[]
}

export const RELEASES: Release[] = [
  {
    id: "2026-12-21-movimientos",
    date: "2026-12-21",
    title: "Movimientos más claros",
    items: [
      { icon: "🗂️", text: "Movimientos separados: Todo, Cuenta y débito o Tarjeta de crédito, con lo importante de cada una." },
      { icon: "🎨", text: "Cada cuenta y tarjeta se ve con el color que le elegiste." },
      { icon: "📅", text: "Movimientos abre en el mes en curso; cambia el mes cuando quieras ver otro." },
      { icon: "💳", text: "Tarjetas de crédito con estado de cuenta, cuotas y cuánto pagar y cuándo." },
      { icon: "🐞", text: "Nuevo: \"Reportar un problema\" en Perfil → Ayuda." },
    ],
  },
  {
    id: "2026-12-20-tarjetas",
    date: "2026-12-20",
    title: "Tus tarjetas de crédito, claras",
    items: [
      { icon: "💳", text: "Estado de cuenta de cada tarjeta: cuánto pagar y hasta cuándo." },
      { icon: "🧾", text: "Compras en cuotas: anota en cuántas cuotas y ve cuánto te queda por pagar." },
      { icon: "🏠", text: "\"Tarjetas: por pagar\" en Inicio, para que no se te pase ningún pago." },
      { icon: "⚖️", text: "Crédito vs tu plata en Inicio y Análisis: cuánto gastaste con tarjeta y cuánto con tu dinero." },
      { icon: "📊", text: "Gastos por categoría de cada ciclo de facturación." },
      { icon: "🗂️", text: "Movimientos separados: Todo, Cuenta y débito o Tarjeta de crédito, con lo importante de cada una." },
      { icon: "🐞", text: "Nuevo botón \"Reportar un problema\" en Perfil: cuéntanos qué falla o qué te gustaría." },
    ],
  },
]

export const LATEST_RELEASE: Release | undefined = RELEASES[0]

/**
 * Releases to show to someone whose last dismissed release is `lastSeen`:
 * all newer ones, or only the newest when they never dismissed one (or it's unknown).
 */
export function releasesAfter(lastSeen: string | null | undefined): Release[] {
  if (!RELEASES.length) return []
  const i = lastSeen ? RELEASES.findIndex(r => r.id === lastSeen) : -1
  return i === -1 ? RELEASES.slice(0, 1) : RELEASES.slice(0, i)
}
