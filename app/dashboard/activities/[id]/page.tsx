"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  Clock3Icon,
  Loader2Icon,
  SaveIcon,
  Trash2Icon,
  UserXIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface Student {
  id: number
  name: string
  nis: string | null
  status: string | null
}

interface Classroom {
  id: number
  name: string
  students: Student[]
}

interface Activity {
  id: number
  name: string
  activity_date: string
}

function compareNatural(a: string, b: string) {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" })
}

function formatTanggal(dateStr: string) {
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  } catch {
    return dateStr
  }
}

function StatCard({
  icon,
  label,
  value,
  iconClassName,
}: {
  icon: ReactNode
  label: string
  value: number
  iconClassName?: string
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 p-4">
        <div className="space-y-0.5">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold tracking-tight">{value}</p>
        </div>
        <div className={cn("rounded-full bg-muted p-2.5", iconClassName)}>
          {icon}
        </div>
      </CardContent>
    </Card>
  )
}

export default function ActivityAttendancePage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const activityId = Number(params.id)

  const [activity, setActivity] = useState<Activity | null>(null)
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>("")
  const [records, setRecords] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch(`/api/activities/${activityId}`, {
          cache: "no-store",
        })
        if (res.status === 403) {
          toast.error("Tidak punya akses")
          return
        }
        if (!res.ok) {
          toast.error("Kegiatan tidak ditemukan")
          return
        }
        const data = await res.json()
        if (cancelled) return
        setActivity(data.activity)
        const sorted = [...data.classrooms].sort((a, b) =>
          compareNatural(a.name, b.name)
        )
        setClassrooms(sorted)
        if (sorted.length > 0) {
          setSelectedClassId(String(sorted[0].id))
          const init: Record<number, string> = {}
          for (const s of sorted[0].students) {
            if (s.status) init[s.id] = s.status
          }
          setRecords(init)
        }
      } catch {
        toast.error("Gagal memuat data kegiatan")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activityId])

  const selectedClass = useMemo(
    () => classrooms.find((c) => String(c.id) === selectedClassId),
    [classrooms, selectedClassId]
  )

  const stats = useMemo(() => {
    const list = selectedClass?.students || []
    let hadir = 0
    let tidakHadir = 0
    let belumDiabsen = 0
    for (const s of list) {
      const status = records[s.id]
      if (status === "Hadir") hadir += 1
      else if (status === "Tidak Hadir") tidakHadir += 1
      else belumDiabsen += 1
    }
    return {
      total: list.length,
      hadir,
      tidakHadir,
      belumDiabsen,
      sudahDiabsen: hadir + tidakHadir,
    }
  }, [selectedClass, records])

  function handleClassChange(value: string) {
    setSelectedClassId(value)
    const cls = classrooms.find((c) => String(c.id) === value)
    if (cls) {
      const init: Record<number, string> = {}
      for (const s of cls.students) {
        if (s.status) init[s.id] = s.status
      }
      setRecords(init)
    }
  }

  function setAll(status: string) {
    if (!selectedClass) return
    const next: Record<number, string> = {}
    for (const s of selectedClass.students) {
      next[s.id] = status
    }
    setRecords(next)
  }

  async function handleSave() {
    if (!selectedClass) return
    setSaving(true)
    try {
      const recordsList = selectedClass.students.map((s) => ({
        student_id: s.id,
        status: records[s.id] || "Hadir",
      }))
      const res = await fetch(`/api/activities/${activityId}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: recordsList }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal menyimpan")
        return
      }
      toast.success(
        `Tersimpan ${data.saved} siswa (${data.inserted} baru, ${data.updated} diperbarui)`
      )
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan")
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteAttendance(studentId: number) {
    try {
      const res = await fetch(`/api/activities/${activityId}/attendance`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId }),
      })
      if (!res.ok) {
        const data = await res.json()
        toast.error(data.error || "Gagal menghapus kehadiran")
        return
      }
      setRecords((prev) => {
        const next = { ...prev }
        delete next[studentId]
        return next
      })
      toast.success("Kehadiran dihapus")
    } catch {
      toast.error("Terjadi kesalahan")
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground"
            onClick={() => router.push("/dashboard/activities")}
          >
            <ArrowLeftIcon className="size-4" /> Kembali ke daftar
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {activity ? activity.name : "Kegiatan"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {activity ? formatTanggal(activity.activity_date) : "..."} — Catat
            kehadiran siswa (Hadir / Tidak Hadir).
          </p>
        </section>

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" /> Memuat...
          </div>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                icon={<Clock3Icon className="size-5" />}
                label="Belum diabsen"
                value={stats.belumDiabsen}
                iconClassName="bg-muted text-muted-foreground"
              />
              <StatCard
                icon={<ClipboardCheckIcon className="size-5" />}
                label="Sudah diabsen"
                value={stats.sudahDiabsen}
                iconClassName="bg-primary/10 text-primary"
              />
              <StatCard
                icon={<CheckCircle2Icon className="size-5" />}
                label="Hadir"
                value={stats.hadir}
                iconClassName="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              />
              <StatCard
                icon={<UserXIcon className="size-5" />}
                label="Tidak hadir"
                value={stats.tidakHadir}
                iconClassName="bg-red-500/15 text-red-600 dark:text-red-400"
              />
            </section>

            <Card>
              <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-base">Pilih Kelas</CardTitle>
                  <CardDescription>
                    {stats.total} siswa ·{" "}
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {stats.hadir} hadir
                    </span>{" "}
                    ·{" "}
                    <span className="text-red-600 dark:text-red-400">
                      {stats.tidakHadir} tidak hadir
                    </span>{" "}
                    ·{" "}
                    <span className="text-muted-foreground">
                      {stats.belumDiabsen} belum diabsen
                    </span>
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAll("Hadir")}
                  >
                    <CheckCircle2Icon className="size-4" /> Semua Hadir
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAll("Tidak Hadir")}
                  >
                    <UserXIcon className="size-4" /> Semua Tidak Hadir
                  </Button>
                  <Button size="sm" onClick={handleSave} disabled={saving}>
                    {saving ? (
                      <Loader2Icon className="size-4 animate-spin" />
                    ) : (
                      <SaveIcon className="size-4" />
                    )}
                    Simpan
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Select
                  value={selectedClassId}
                  onValueChange={handleClassChange}
                >
                  <SelectTrigger className="w-full md:w-64">
                    <SelectValue placeholder="Pilih kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    {classrooms.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name} ({c.students.length} siswa)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {selectedClass && (
                  <div className="mt-4 max-h-[55vh] overflow-y-auto rounded-lg border">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-muted/80 backdrop-blur">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">
                            No
                          </th>
                          <th className="px-4 py-2 text-left font-medium">
                            Nama
                          </th>
                          <th className="px-4 py-2 text-left font-medium">
                            NIS
                          </th>
                          <th className="px-4 py-2 text-right font-medium">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedClass.students.map((s, index) => {
                          const status = records[s.id]
                          return (
                            <tr key={s.id} className="border-t">
                              <td className="px-4 py-2 text-muted-foreground">
                                {index + 1}
                              </td>
                              <td className="px-4 py-2 font-medium">
                                {s.name}
                              </td>
                              <td className="px-4 py-2 text-muted-foreground">
                                {s.nis || "-"}
                              </td>
                              <td className="px-4 py-2">
                                <div className="flex items-center justify-end gap-1.5">
                                  {!status && (
                                    <span className="mr-1 text-xs text-muted-foreground">
                                      Belum diabsen
                                    </span>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className={cn(
                                      "h-8",
                                      status === "Hadir" &&
                                        "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    )}
                                    onClick={() =>
                                      setRecords((prev) => ({
                                        ...prev,
                                        [s.id]: "Hadir",
                                      }))
                                    }
                                  >
                                    Hadir
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className={cn(
                                      "h-8",
                                      status === "Tidak Hadir" &&
                                        "bg-red-500/15 text-red-600 dark:text-red-400"
                                    )}
                                    onClick={() =>
                                      setRecords((prev) => ({
                                        ...prev,
                                        [s.id]: "Tidak Hadir",
                                      }))
                                    }
                                  >
                                    Tidak Hadir
                                  </Button>
                                  {status && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-8 text-muted-foreground hover:text-destructive"
                                      onClick={() =>
                                        handleDeleteAttendance(s.id)
                                      }
                                    >
                                      <Trash2Icon className="size-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </DashboardShell>
  )
}
