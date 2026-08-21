"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"

import { DashboardShell } from "@/components/dashboard-shell"
import SuratPerjanjianPage from "@/app/kesiswaan/surat-perjanjian/page"

export default function DashboardSuratPerjanjianPage() {
  const router = useRouter()
  const [allowed, setAllowed] = useState<boolean | null>(null)

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        const role = (data?.role ?? "").toLowerCase()
        if (role === "admin" || role === "guru_bk") {
          setAllowed(true)
        } else {
          setAllowed(false)
          router.replace("/dashboard")
        }
      })
      .catch(() => {
        setAllowed(false)
        router.replace("/dashboard")
      })
  }, [router])

  if (allowed === null) {
    return (
      <DashboardShell>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardShell>
    )
  }

  if (!allowed) return null

  return (
    <DashboardShell>
      <SuratPerjanjianPage />
    </DashboardShell>
  )
}
