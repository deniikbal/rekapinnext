"use client"

import { useEffect } from "react"

export function RegisterSW() {
  useEffect(() => {
    if (
      "serviceWorker" in navigator &&
      typeof window !== "undefined" &&
      (window as any).serwist
    ) {
      ;(window as any).serwist.register()
    }
  }, [])
  return null
}
