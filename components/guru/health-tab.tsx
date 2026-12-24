"use client"

// ─── BB & LP tab portal guru (wali kelas) ──────
import { useEffect, useMemo, useState } from "react"
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  Loader2Icon,
  SearchIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { TeacherSession } from "@/components/guru/shared"

type Period = { id: number; name: string; start_date: string; end_date: string }

type Row = {
  student_id: number
  student_name: string
  nis: string
  weight_kg: number | null
  waist_cm: number | null
  weight_gain: number | null
  waist_gain: number | null
  is_risk: boolean
  measured: boolean
}

type Report = {
  prev_period_id: number | null
  total: number
  measured: number
  risk_count: number
  rows: Row[]
}

export function TeacherHealthTab({
  session,
  onBack,
}: {
  session: TeacherSession
  onBack: () => void
}) {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState<number | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState("")

  useEffect(() => {
    if (!session.classroom_id) {
      setIsLoading(false)
      return
    }
    let cancelled = false
    fetch(`/api/guru-health?classroom_id=${session.classroom_id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        const ps: Period[] = data.periods ?? []
        setPeriods(ps)
        setPeriodId(data.period?.id ?? ps[0]?.id ?? null)
      })
      .catch(() => toast.error("Gagal memuat data"))
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [session.classroom_id])

  useEffect(() => {
    if (!session.classroom_id || !periodId) {
      setReport(null)
      return
    }
    let cancelled = false
    setIsLoading(true)
    fetch(
      `/api/guru-health?classroom_id=${session.classroom_id}&period_id=${periodId}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.report) return
        setReport(data.report)
      })
      .catch(() => toast.error("Gagal memuat data BB/LP"))
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [session.classroom_id, periodId])

  const filtered = useMemo(() => {
    if (!report) return []
    if (!search) return report.rows
    const q = search.toLowerCase()
    return report.rows.filter(
      (r) =>
        r.student_name.toLowerCase().includes(q) ||
        (r.nis ?? "").toLowerCase().includes(q)
    )
  }, [report, search])

  return (
    <div className="guru-page flex min-h-svh flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border/60 bg-card/95 px-4 py-3.5 backdrop-blur-xl">
        <button
          type="button"
          onClick={onBack}
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/50 text-foreground transition active:scale-95"
          aria-label="Kembali"
        >
          <ArrowLeftIcon className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15.5px] font-black tracking-tight text-foreground">
            BB &amp; Lingkar Perut
          </h2>
          <p className="truncate text-[11px] font-semibold text-muted-foreground">
            {session.classroom_name
              ? `Wali Kelas ${session.classroom_name}`
              : "Belum ada kelas"}
          </p>
        </div>
      </header>

      <main className="flex-1 px-4 pt-3.5 pb-8">
        {!session.classroom_id ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-14 text-center">
            <ActivityIcon className="size-6 text-muted-foreground/50" />
            <p className="text-sm font-bold text-foreground">
              Anda bukan wali kelas
            </p>
            <p className="max-w-[240px] text-xs font-medium text-muted-foreground">
              Data BB &amp; lingkar perut hanya tampil untuk guru yang menjadi
              wali kelas.
            </p>
          </div>
        ) : isLoading && !report ? (
          <div className="flex items-center justify-center py-14">
            <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : periods.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-14 text-center">
            <ActivityIcon className="size-6 text-muted-foreground/50" />
            <p className="text-sm font-bold text-foreground">
              Belum ada periode pendataan
            </p>
            <p className="max-w-[260px] text-xs font-medium text-muted-foreground">
              Admin belum membuka periode pendataan BB &amp; lingkar perut.
            </p>
          </div>
        ) : (
          <>
            {/* Periode chips */}
            <div className="a-seg grid grid-cols-2 gap-2">
              {periods.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriodId(p.id)}
                  data-active={periodId === p.id ? "true" : undefined}
                  className={cn(
                    "a-seg-btn rounded-xl border px-3 py-2 text-left transition",
                    periodId === p.id
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  <p className="truncate text-[10px] font-bold uppercase opacity-80">
                    Periode
                  </p>
                  <p className="truncate text-[12px] font-black">{p.name}</p>
                </button>
              ))}
            </div>

            {/* Summary */}
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase text-muted-foreground">
                  Siswa
                </p>
                <p className="a-mono text-lg font-black">{report?.total ?? 0}</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase text-muted-foreground">
                  Terdata
                </p>
                <p className="a-mono text-lg font-black text-primary">
                  {report?.measured ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-border/60 bg-card px-3 py-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase text-muted-foreground">
                  Perhatian
                </p>
                <p
                  className={cn(
                    "a-mono text-lg font-black",
                    report?.risk_count ? "text-destructive" : "text-muted-foreground/50"
                  )}
                >
                  {report?.risk_count ?? 0}
                </p>
              </div>
            </div>

            {/* Search */}
            <div className="relative mt-3">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama siswa..."
                className="h-10 rounded-xl border-border/60 bg-card pl-9 text-xs font-semibold"
              />
            </div>

            {/* Rows */}
            <div className="mt-3 overflow-hidden rounded-2xl border border-border/60 bg-card">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <ActivityIcon className="size-5 text-muted-foreground/50" />
                  <p className="text-xs font-semibold text-muted-foreground">
                    Belum ada data terisi oleh sekretaris kelas.
                  </p>
                </div>
              ) : (
                <ul>
                  {filtered.map((r) => (
                    <li
                      key={r.student_id}
                      className={cn(
                        "flex items-center gap-3 border-b border-border/50 px-3.5 py-3 last:border-b-0",
                        r.is_risk && "bg-destructive/5"
                      )}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-border bg-muted text-[10px] font-black">
                        {r.student_name
                          .split(" ")
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-foreground">
                          {r.student_name}
                        </p>
                        <p className="a-mono truncate text-[10.5px] font-semibold text-muted-foreground">
                          {r.nis}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {r.measured ? (
                          <>
                            <p className="a-mono text-[12.5px] font-black">
                              {r.weight_kg} kg
                            </p>
                            <p className="a-mono text-[10.5px] font-semibold text-muted-foreground">
                              LP {r.waist_cm} cm
                            </p>
                          </>
                        ) : (
                          <p className="text-[11px] font-bold text-muted-foreground/60">
                            —
                          </p>
                        )}
                      </div>
                      {r.is_risk ? (
                        <AlertTriangleIcon className="size-4 shrink-0 text-destructive" />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {report && !report.prev_period_id ? (
              <p className="mt-2.5 text-[10.5px] font-medium leading-4 text-muted-foreground">
                Catatan: indikator kenaikan belum aktif — belum ada periode
                sebelumnya sebagai pembanding.
              </p>
            ) : null}
          </>
        )}
      </main>
    </div>
  )
}
