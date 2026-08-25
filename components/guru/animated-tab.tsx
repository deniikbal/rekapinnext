"use client"

// Wrapper animasi transisi antar tab portal guru — pola sama AnimatedTab siswa.

import { useEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { TeacherTab } from "@/components/guru/shared"

const TAB_ORDER: TeacherTab[] = ["home", "rekap", "kegiatan", "poin", "profile"]

export function TeacherAnimatedTab({
  active,
  children,
}: {
  active: TeacherTab
  children: ReactNode
}) {
  const [displayTab, setDisplayTab] = useState<TeacherTab>(active)
  const [animClass, setAnimClass] = useState<string>("")
  const prevActive = useRef<TeacherTab>(active)

  useEffect(() => {
    if (active === prevActive.current) return
    const from = TAB_ORDER.indexOf(prevActive.current)
    const to = TAB_ORDER.indexOf(active)

    setAnimClass(to > from ? "tab-enter-right" : "tab-enter-left")
    setDisplayTab(active)
    prevActive.current = active

    const t = setTimeout(() => setAnimClass(""), 300)
    return () => clearTimeout(t)
  }, [active])

  return (
    <div key={displayTab} className={cn(animClass)}>
      {children}
    </div>
  )
}
