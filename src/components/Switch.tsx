"use client"
import { motion } from "motion/react"

/** iOS-style switch; the knob springs across and squashes a little while pressed. */
export default function Switch({ checked, onChange, disabled, color = "#34c759", label }: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  color?: string
  label?: string
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative flex-shrink-0 w-[51px] h-[31px] rounded-full p-[2px] flex transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff] ${
        checked ? "justify-end" : "justify-start bg-[#e5e5ea] dark:bg-[#3a3a3c]"
      } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      style={checked ? { backgroundColor: color } : undefined}>
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }}
        whileTap={{ width: 33 }}
        className="block h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_1px_1px_rgba(0,0,0,0.16)]" />
    </button>
  )
}
