"use client"
import { useEffect, useState } from "react"

/**
 * Height the on-screen keyboard covers at the bottom of the screen (0 when closed).
 *
 * On iPhone the keyboard draws over the page without shrinking it, so a sheet
 * pinned to the bottom ends up under it. The visual viewport is the part still
 * visible: what's below it is keyboard. Use the value as the sheet's bottom offset.
 */
export function useKeyboardInset(active = true) {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null
    if (!vv || !active) return
    const update = () => {
      const covered = window.innerHeight - vv.height - vv.offsetTop
      // Ignore small changes (Safari's toolbar showing/hiding), only a keyboard counts.
      setInset(covered > 80 ? Math.round(covered) : 0)
    }
    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      setInset(0)
    }
  }, [active])

  return inset
}
