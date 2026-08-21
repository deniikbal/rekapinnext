"use client"

import { FormEvent, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  CalendarDaysIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FlagIcon,
  Loader2Icon,
  Trash2Icon,
  UserXIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface Activity {
  id: number
  name: string
  activity_date: string
  is_all_classes: boolean
  total_hadir: number
  total_tidak_hadir: number
  total_terisi: number
  classroom_names: string
}

interface ClassroomOption {
  id: number
  name: string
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

export default function ActivitiesPage() {
  const router = useRouter()
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState("")
  const [activityDate, setActivityDate] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [isAllClasses, setIsAllClasses] = useState(true)
  const [selectedClassroomIds, setSelectedClassroomIds] = useState<number[]>([])
  const [classroomOptions, setClassroomOptions] = useState<ClassroomOption[]>(
    []
  )
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null)

  async function load() {
    try {
      const res = await fetch("/api/activities", { cache: "no-store" })
      if (res.status === 403) {
        toast.error("Tidak punya akses")
        return
      }
      const data = await res.json()
      if (data.activities) setActivities(data.activities)
    } catch {
      toast.error("Gagal memuat daftar kegiatan")
    } finally {
      setLoading(false)
    }
  }

  async function loadClassrooms() {
    try {
      const res = await fetch("/api/classrooms", { cache: "no-store" })
      if (!res.ok) return
      const data = await res.json()
      const list: ClassroomOption[] = (Array.isArray(data) ? data : []).map(
        (c: { id: number; name: string }) => ({ id: c.id, name: c.name })
      )
      setClassroomOptions(list)
    } catch {
      // silent
    }
  }

  useEffect(() => {
    void load()
    void loadClassrooms()
  }, [])

  function toggleClassroom(id: number) {
    setSelectedClassroomIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      toast.error("Nama kegiatan wajib diisi")
      return
    }
    if (!isAllClasses && selectedClassroomIds.length === 0) {
      toast.error("Pilih minimal satu kelas")
      return
    }
    setSaving(true)
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          activity_date: activityDate,
          is_all_classes: isAllClasses,
          classroom_ids: isAllClasses ? [] : selectedClassroomIds,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal membuat kegiatan")
        return
      }
      toast.success(`Kegiatan "${data.activity.name}" dibuat`)
      setName("")
      setActivityDate(new Date().toISOString().slice(0, 10))
      setIsAllClasses(true)
      setSelectedClassroomIds([])
      await load()
    } catch {
      toast.error("Terjadi kesalahan")
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      const res = await fetch(`/api/activities/${deleteTarget.id}`, { method: "DELETE" })
      if (!res.ok) {
        toast.error("Gagal menghapus kegiatan")
        return
      }
      toast.success("Kegiatan dihapus")
      await load()
    } catch {
      toast.error("Terjadi kesalahan")
    } finally {
      setDeleteTarget(null)
    }
  }

  return (
    <>
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Absensi Kegiatan
          </h1>
          <p className="text-sm text-muted-foreground">
            Catat kehadiran siswa pada kegiatan sekolah (upacara, class meeting,
            PHBI, dan lain-lain) — cukup status Hadir / Tidak Hadir.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlagIcon className="size-4" /> Buat Kegiatan Baru
            </CardTitle>
            <CardDescription>Contoh: Upacara 17 Agustus 2026</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex flex-col gap-4">
              <div className="flex flex-col gap-4 md:flex-row md:items-end">
                <div className="grid flex-1 gap-2">
                  <Label htmlFor="activity-name">Nama Kegiatan</Label>
                  <Input
                    id="activity-name"
                    placeholder="Misal: Upacara 17 Agustus"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="activity-date">Tanggal</Label>
                  <Input
                    id="activity-date"
                    type="date"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <Label>Ruang Lingkup Kelas</Label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="class-scope"
                      checked={isAllClasses}
                      onChange={() => setIsAllClasses(true)}
                      className="accent-primary"
                    />
                    Semua Kelas
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="class-scope"
                      checked={!isAllClasses}
                      onChange={() => setIsAllClasses(false)}
                      className="accent-primary"
                    />
                    Kelas Tertentu
                  </label>
                </div>

                {!isAllClasses && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {classroomOptions.map((c) => (
                      <label
                        key={c.id}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-sm transition-colors",
                          selectedClassroomIds.includes(c.id)
                            ? "border-primary bg-primary/5"
                            : "hover:bg-muted/50"
                        )}
                      >
                        <Checkbox
                          checked={selectedClassroomIds.includes(c.id)}
                          onCheckedChange={() => toggleClassroom(c.id)}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <FlagIcon className="size-4" />
                  )}
                  Buat Kegiatan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daftar Kegiatan</CardTitle>
            <CardDescription>
              Klik &quot;Input Kehadiran&quot; untuk mendata siswa pada kegiatan
              tersebut.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2Icon className="size-4 animate-spin" /> Memuat...
              </div>
            ) : activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada kegiatan. Buat kegiatan pertama di atas.
              </p>
            ) : (
              activities.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{a.name}</p>
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CalendarDaysIcon className="size-3.5" />
                      {formatTanggal(a.activity_date)}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge
                        variant="secondary"
                        className="gap-1 text-emerald-600 dark:text-emerald-400"
                      >
                        <CheckCircle2Icon className="size-3" />
                        Hadir: {a.total_hadir}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="gap-1 text-red-600 dark:text-red-400"
                      >
                        <UserXIcon className="size-3" />
                        Tidak Hadir: {a.total_tidak_hadir}
                      </Badge>
                      <Badge variant="outline">
                        Terdata: {a.total_terisi} siswa
                      </Badge>
                    </div>
                    {a.is_all_classes ? (
                      <Badge variant="outline" className="mt-1">
                        Semua Kelas
                      </Badge>
                    ) : a.classroom_names ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {a.classroom_names.split(", ").map((cls) => (
                          <Badge
                            key={cls}
                            variant="secondary"
                            className="text-xs"
                          >
                            {cls}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/activities/${a.id}/export`} download>
                        <DownloadIcon className="size-4" /> Export
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        router.push(`/dashboard/activities/${a.id}`)
                      }
                    >
                      Input Kehadiran
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setDeleteTarget({ id: a.id, name: a.name })
                      }
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </main>
    </DashboardShell>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Kegiatan?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-semibold text-foreground">"{deleteTarget?.name}"</span>{" "}
              akan dihapus. Semua data kehadiran + foto siswa terkait <span className="font-semibold text-destructive">ikut terhapus permanen</span> dari server.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Ya, Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
