"use client"

// Wrapper animasi transisi antar tab portal siswa.
// Arah slide ditentukan urutan tab: ke kanan = masuk dari kanan, ke kiri = masuk dari kiri.

import { useEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { StudentTab } from "@/types/portal"

const TAB_ORDER: StudentTab[] = [
  "home",
  "attendance",
  "history",
  "points",
  "profile",
]

export function AnimatedTab({
  active,
  children,
}: {
  active: StudentTab
  children: ReactNode
}) {
  const [displayTab, setDisplayTab] = useState<StudentTab>(active)
  const [animClass, setAnimClass] = useState<string>("")
  const prevActive = useRef<StudentTab>(active)

  useEffect(() => {
    if (active === prevActive.current) return
    const from = TAB_ORDER.indexOf(prevActive.current)
    const to = TAB_ORDER.indexOf(active)

    // Arah: kalau index baru lebih besar → konten baru masuk dari kanan
    setAnimClass(to > from ? "tab-enter-right" : "tab-enter-left")
    setDisplayTab(active)
    prevActive.current = active

    // Bersihkan class animasi setelah selesai supaya re-mount berikutnya tetap animasi
    const t = setTimeout(() => setAnimClass(""), 300)
    return () => clearTimeout(t)
  }, [active])

  return (
    <div key={displayTab} className={cn(animClass)}>
      {children}
    </div>
  )
}
