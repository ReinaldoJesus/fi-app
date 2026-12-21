"use client"
import { useEffect } from "react"
import { useKeyboardInset } from "@/lib/useKeyboardInset"

/**
 * Publishes the on-screen keyboard height as the CSS variable --kb on <html>.
 * globals.css uses it so every open <dialog> sits in the part of the screen
 * the keyboard leaves visible (and scrolls inside it) instead of going under it.
 */
export function KeyboardInsetVar() {
  const kb = useKeyboardInset()
  useEffect(() => {
    document.documentElement.style.setProperty("--kb", `${kb}px`)
  }, [kb])
  return null
}
