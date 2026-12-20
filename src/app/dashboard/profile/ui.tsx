"use client"
import type { ReactNode } from "react"
import Switch from "@/components/Switch"

/** Settings-style building blocks for Perfil: grouped cards, colored icon tiles, rows. */

export const profileCard =
  "bg-white dark:bg-[#1c1c1e] rounded-2xl border border-black/[0.07] dark:border-white/[0.07] shadow-[0_2px_12px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none"

const PATHS = {
  bell: "M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3A6 6 0 006 11v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 11-6 0",
  calendar: "M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z",
  gauge: "M12 14l3.5-3.5M20 14a8 8 0 10-16 0M6.3 18h11.4",
  moon: "M20.4 14.5A8 8 0 019.5 3.6a8 8 0 1010.9 10.9z",
  repeat: "M4 4v5h.6m15.4 2A8 8 0 004.6 9M4.6 9H9m11 11v-5h-.6m0 0A8 8 0 014 13m15.4 2H15",
  eyeOff: "M3 3l18 18M10.6 6.1A9.7 9.7 0 0112 6c6 0 9.5 6 9.5 6a17 17 0 01-3 3.6M6.4 7.6A16.6 16.6 0 002.5 12S6 18 12 18a9.6 9.6 0 004.3-1M9.9 9.9a3 3 0 004.2 4.2",
  globe: "M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.5-2.5 3.5-5.5 3.5-9S14.5 5.5 12 3m0 18c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3M3.5 9h17M3.5 15h17",
  wallet: "M3 7a2 2 0 012-2h13a1 1 0 011 1v2M3 7v11a2 2 0 002 2h14a1 1 0 001-1v-3M3 7h16a1 1 0 011 1v3m0 0h-4a2 2 0 100 4h4m0-4v4",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zm-8 8c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5",
  mail: "M3.5 7l8.5 6 8.5-6M5.5 5h13A2.5 2.5 0 0121 7.5v9a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 16.5v-9A2.5 2.5 0 015.5 5z",
  lock: "M8 11V7.5a4 4 0 018 0V11M7.5 11h9a2.5 2.5 0 012.5 2.5v5a2.5 2.5 0 01-2.5 2.5h-9A2.5 2.5 0 015 18.5v-5A2.5 2.5 0 017.5 11z",
  download: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4",
  chat: "M8 10h8M8 14h5M21 12a8.5 8.5 0 01-12.4 7.6L3 21l1.4-5.1A8.5 8.5 0 1121 12z",
  sparkles: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z",
  shield: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4",
  trash: "M19 7l-.9 12.1A2 2 0 0116.1 21H7.9a2 2 0 01-2-1.9L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16",
} as const
export type TileIcon = keyof typeof PATHS

export function IconTile({ icon, color }: { icon: TileIcon; color: string }) {
  return (
    <span className="flex-shrink-0 w-[30px] h-[30px] rounded-[8px] flex items-center justify-center text-white shadow-[inset_0_-1px_0_rgba(0,0,0,0.12)]"
      style={{ background: `linear-gradient(180deg, ${color}dd, ${color})` }}>
      <svg className="w-[17px] h-[17px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={PATHS[icon]} />
      </svg>
    </span>
  )
}

/** A titled group of rows, like iOS Settings. */
export function Group({ title, footer, children, aside }: { title: string; footer?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between px-4 mb-2">
        <h2 className="text-[12px] font-semibold text-[#86868b] uppercase tracking-[0.08em]">{title}</h2>
        {aside}
      </div>
      <div className={`${profileCard} divide-y divide-black/[0.06] dark:divide-white/[0.06] overflow-hidden`}>{children}</div>
      {footer && <p className="px-4 mt-2 text-[12px] text-[#86868b] leading-relaxed">{footer}</p>}
    </section>
  )
}

export function Row({ icon, color, label, description, children }: {
  icon: TileIcon; color: string; label: string; description?: ReactNode; children?: ReactNode
}) {
  return (
    <div className="flex items-center gap-3.5 px-4 py-3.5">
      <IconTile icon={icon} color={color} />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white">{label}</p>
        {description && <div className="text-[12px] text-[#86868b] mt-0.5 leading-snug">{description}</div>}
      </div>
      {children}
    </div>
  )
}

export function ToggleRow({ checked, onChange, saving, ...row }: {
  icon: TileIcon; color: string; label: string; description?: string
  checked: boolean; onChange: (v: boolean) => void; saving?: boolean
}) {
  return (
    <Row {...row}>
      <Switch checked={checked} onChange={onChange} disabled={saving} label={row.label} />
    </Row>
  )
}
