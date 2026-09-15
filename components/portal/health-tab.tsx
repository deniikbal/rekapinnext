"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  Loader2Icon,
  RulerIcon,
  ScaleIcon,
  SearchIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { EditorialEmptyState } from "@/components/portal/shared"

type HealthPeriod = {
  id: number
  name: string
  start_date: string
  end_date: string
}

// Nav bawah portal siswa fixed ±60px + safe area — toast bottom harus di atasnya.
const TOAST_BOTTOM = { position: "bottom-center" as const }

type FemaleStudent = {
  student_id: number
  student_name: string
  nis: string
  weight_kg: number | null
  waist_cm: number | null
}

function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="mt-1.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex animate-pulse items-center gap-3 border-b border-border py-3.5 last:border-b-0"
        >
          <div className="size-9 shrink-0 rounded-[10px] bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/2 rounded bg-muted" />
            <div className="h-3 w-1/3 rounded bg-muted" />
          </div>
          <div className="h-3.5 w-12 rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}

export function HealthTab({
  portal,
  onBack,
}: {
  portal: {
    student: {
      id: number
      name: string
      classroom_id: number | null
      classroom: string
    }
    today: string
  }
  onBack: () => void
}) {
  const classroomId = portal.student.classroom_id
  const today = portal.today

  const [period, setPeriod] = useState<HealthPeriod | null>(null)
  const [students, setStudents] = useState<FemaleStudent[]>([])
  const [values, setValues] = useState<Record<number, { w: string; c: string }>>(
    {}
  )
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [savingIds, setSavingIds] = useState<Record<number, boolean>>({})
  const autoSavedRef = useRef<Record<number, string>>({})
  const [search, setSearch] = useState("")

  // Find period covering today
  useEffect(() => {
    fetch("/api/health/periods")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: HealthPeriod[]) => {
        if (!Array.isArray(data)) return
        // Hanya periode yang sedang aktif (hari ini masuk rentang).
        // Sekretaris tidak boleh mengisi di luar rentang periode.
        const active = data.find(
          (p) => p.start_date <= today && today <= p.end_date
        )
        setPeriod(active ?? null)
      })
      .catch(() => toast.error("Gagal memuat periode pendataan"))
  }, [today])

  useEffect(() => {
    if (!classroomId || !period) return
    setIsLoading(true)
    fetch(`/api/health/students?classroom_id=${classroomId}&period_id=${period.id}`)
      .then((r) => (r.ok ? r.json() : { students: [] }))
      .then((data: { students: (Omit<FemaleStudent, "weight_kg" | "waist_cm"> & { weight_kg: string | null; waist_cm: string | null })[] }) => {
        const rows = (data.students ?? []).map((s) => ({
          student_id: s.student_id,
          student_name: s.student_name,
          nis: s.nis,
          weight_kg: s.weight_kg === null ? null : Number(s.weight_kg),
          waist_cm: s.waist_cm === null ? null : Number(s.waist_cm),
        }))
        setStudents(rows)
        const map: Record<number, { w: string; c: string }> = {}
        for (const s of rows) {
          map[s.student_id] = {
            w: s.weight_kg !== null ? String(s.weight_kg) : "",
            c: s.waist_cm !== null ? String(s.waist_cm) : "",
          }
        }
        setValues(map)
      })
      .catch(() => toast.error("Gagal memuat daftar siswa"))
      .finally(() => setIsLoading(false))
  }, [classroomId, period])

  const filtered = useMemo(() => {
    if (!search) return students
    const q = search.toLowerCase()
    return students.filter(
      (s) =>
        s.student_name.toLowerCase().includes(q) || s.nis?.toLowerCase().includes(q)
    )
  }, [students, search])

  const filledCount = students.filter(
    (s) => values[s.student_id]?.w && values[s.student_id]?.c
  ).length

  async function saveOne(student: FemaleStudent) {
    if (!period || !student.student_id) return
    const v = values[student.student_id]
    if (!v?.w || !v?.c) return
    const w = Number(v.w)
    const c = Number(v.c)
    if (!Number.isFinite(w) || !Number.isFinite(c)) return
    if (w < 20 || w > 200 || c < 30 || c > 200) {
      toast.error(`Nilai di luar wajar untuk ${student.student_name} (BB 20-200 kg, LP 30-200 cm)`, TOAST_BOTTOM)
      return
    }
    // Skip kalau nilai sama dengan yang tersimpan di server
    if (w === student.weight_kg && c === student.waist_cm) return
    if (autoSavedRef.current[student.student_id] === `${w}|${c}`) return

    setSavingIds((prev) => ({ ...prev, [student.student_id]: true }))
    try {
      const res = await fetch("/api/health/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: period.id,
          measured_by_student_id: portal.student.id,
          entries: [{ student_id: student.student_id, weight_kg: w, waist_cm: c }],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan")
      const failed = (data.results ?? []).find((r: { ok: boolean }) => !r.ok)
      if (failed) throw new Error(failed.error || "Gagal menyimpan")
      autoSavedRef.current[student.student_id] = `${w}|${c}`
      setStudents((prev) =>
        prev.map((s) =>
          s.student_id === student.student_id
            ? { ...s, weight_kg: w, waist_cm: c }
            : s
        )
      )
      toast.success(`Tersimpan: ${student.student_name}`, TOAST_BOTTOM)
    } catch (e) {
      toast.error(
        `Gagal simpan ${student.student_name}: ${e instanceof Error ? e.message : "coba lagi"}`,
        TOAST_BOTTOM
      )
    } finally {
      setSavingIds((prev) => ({ ...prev, [student.student_id]: false }))
    }
  }

  async function saveAll() {
    if (!period) return
    const entries: {
      student_id: number
      weight_kg: number
      waist_cm: number
    }[] = []
    for (const s of students) {
      const v = values[s.student_id]
      if (!v?.w || !v?.c) continue
      const w = Number(v.w)
      const c = Number(v.c)
      if (!Number.isFinite(w) || !Number.isFinite(c) || w <= 0 || c <= 0) {
        toast.error(`Angka tidak valid untuk ${s.student_name}`, TOAST_BOTTOM)
        return
      }
      if (w < 20 || w > 200 || c < 30 || c > 200) {
        toast.error(`Nilai di luar wajar untuk ${s.student_name} (BB 20-200 kg, LP 30-200 cm)`, TOAST_BOTTOM)
        return
      }
      entries.push({
        student_id: s.student_id,
        weight_kg: w,
        waist_cm: c,
      })
    }
    if (!entries.length) {
      toast.error("Belum ada data yang diisi", TOAST_BOTTOM)
      return
    }
    setIsSaving(true)
    try {
      const res = await fetch("/api/health/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: period.id,
          measured_by_student_id: portal.student.id,
          entries,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan")
      const failed = (data.results ?? []).filter((r: { ok: boolean }) => !r.ok)
      const okIds = new Set(
        (data.results ?? [])
          .filter((r: { ok: boolean }) => r.ok)
          .map((r: { student_id: number }) => r.student_id)
      )
      setStudents((prev) =>
        prev.map((s) =>
          okIds.has(s.student_id)
            ? { ...s, weight_kg: Number(values[s.student_id]?.w), waist_cm: Number(values[s.student_id]?.c) }
            : s
        )
      )
      for (const s of students) {
        if (okIds.has(s.student_id) && values[s.student_id]) {
          autoSavedRef.current[s.student_id] = `${values[s.student_id].w}|${values[s.student_id].c}`
        }
      }
      if (failed.length) {
        toast.warning(`${entries.length - failed.length} tersimpan, ${failed.length} gagal`, TOAST_BOTTOM)
      } else {
        toast.success(`${entries.length} data siswa tersimpan`, {
          description: period.name,
          ...TOAST_BOTTOM,
        })
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan data", TOAST_BOTTOM)
    } finally {
      setIsSaving(false)
    }
  }

  if (!classroomId) {
    return (
      <div className="px-4 pt-3 pb-6">
        <EditorialEmptyState
          icon={ActivityIcon}
          title="Kelas belum terdaftar"
          description="Hubungi admin untuk pengaturan kelas."
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-2 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="a-ico shrink-0"
          aria-label="Kembali"
        >
          <ArrowLeftIcon className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-bold tracking-tight text-foreground">
            Pendataan BB &amp; Lingkar Perut
          </h2>
          <p className="truncate text-[11px] font-medium text-muted-foreground">
            {portal.student.classroom} · {period ? period.name : "—"}
          </p>
        </div>
      </div>

      {!period && !isLoading ? (
        <EditorialEmptyState
          icon={ActivityIcon}
          title="Belum ada periode pendataan"
          description="Admin belum membuka periode pendataan berat badan & lingkar perut."
        />
      ) : (
        <>
          {/* Status periode */}
          {period ? (
            <div className="a-card flex items-center gap-3 px-4 py-3">
              <span className="a-ico a-ico-teal size-9 shrink-0">
                <ActivityIcon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-foreground">
                  {period.name}
                </p>
                <p className="text-[11px] font-medium text-muted-foreground">
                  {period.start_date} s.d. {period.end_date}
                </p>
              </div>
              <span className="a-mono text-[11px] font-bold text-primary">
                {filledCount}/{students.length}
              </span>
            </div>
          ) : null}

          {/* Search */}
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NIS siswa..."
              className="h-10 rounded-xl pl-9 text-xs font-medium"
            />
          </div>

          {/* Daftar Siswa */}
          <div className="a-card px-5 pt-1 pb-4">
            {isLoading ? (
              <SkeletonRows />
            ) : filtered.length === 0 ? (
              <EditorialEmptyState
                icon={ActivityIcon}
                title="Tidak ada siswa"
                description="Daftar Siswa di kelas ini kosong atau tidak cocok dengan pencarian."
              />
            ) : (
              <ul>
                {filtered.map((s) => {
                  const v = values[s.student_id] ?? { w: "", c: "" }
                  const done = Boolean(v.w && v.c)
                  const saved =
                    s.weight_kg !== null && s.waist_cm !== null
                  const isSavingRow = Boolean(savingIds[s.student_id])
                  return (
                    <li
                      key={s.student_id}
                      className="border-b border-border py-3.5 last:border-b-0"
                    >
                      <div className="flex items-center gap-3">
                        <span className="a-ico size-8 shrink-0 text-[10px] font-bold">
                          {s.student_name
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-foreground">
                            {s.student_name}
                          </p>
                          <p className="a-mono truncate text-[11px] font-medium text-muted-foreground">
                            {s.nis}
                          </p>
                        </div>
                        {isSavingRow ? (
                          <Loader2Icon className="size-4 shrink-0 animate-spin text-primary" />
                        ) : done && saved ? (
                          <CheckCircle2Icon className="size-4 shrink-0 text-attendance-present" />
                        ) : null}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2.5">
                        <label className="flex items-center gap-2 rounded-xl border border-border bg-background px-2.5 py-1.5">
                          <ScaleIcon className="size-3.5 shrink-0 text-muted-foreground" />
                          <input
                            type="number"
                            inputMode="decimal"
                            min={20}
                            max={200}
                            step={0.1}
                            value={v.w}
                            onChange={(e) =>
                              setValues((prev) => ({
                                ...prev,
                                [s.student_id]: { ...v, w: e.target.value },
                              }))
                            }
                            onBlur={() => void saveOne(s)}
                            placeholder="BB (kg)"
                            className="a-mono w-full min-w-0 bg-transparent text-[13px] font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground/60"
                          />
                        </label>
                        <label className="flex items-center gap-2 rounded-xl border border-border bg-background px-2.5 py-1.5">
                          <RulerIcon className="size-3.5 shrink-0 text-muted-foreground" />
                          <input
                            type="number"
                            inputMode="decimal"
                            min={30}
                            max={200}
                            step={0.1}
                            value={v.c}
                            onChange={(e) =>
                              setValues((prev) => ({
                                ...prev,
                                [s.student_id]: { ...v, c: e.target.value },
                              }))
                            }
                            onBlur={() => void saveOne(s)}
                            placeholder="LP (cm)"
                            className="a-mono w-full min-w-0 bg-transparent text-[13px] font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground/60"
                          />
                        </label>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Simpan */}
          {period && students.length > 0 ? (
            <Button
              type="button"
              onClick={saveAll}
              disabled={isSaving || filledCount === 0}
              className={cn(
                "h-11 w-full rounded-xl text-[13px] font-bold tracking-tight"
              )}
            >
              {isSaving ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <CheckCircle2Icon className="size-4" />
                  Simpan Semua ({filledCount})
                </>
              )}
            </Button>
          ) : null}
        </>
      )}
    </div>
  )
}
