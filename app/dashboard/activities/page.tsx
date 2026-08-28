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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  ClockIcon,
  DownloadIcon,
  FlagIcon,
  Loader2Icon,
  PencilIcon,
  Trash2Icon,
  UserXIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface Activity {
  id: number
  name: string
  activity_date: string
  is_all_classes: boolean
  start_time: string | null
  end_time: string | null
  total_hadir: number
  total_tidak_hadir: number
  total_terisi: number
  classroom_names: string
  classroom_ids: number[]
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
  // Window absen opsional. Kosong = full day. Pakai "HH:MM" 24 jam.
  const [useTimeWindow, setUseTimeWindow] = useState(false)
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [classroomOptions, setClassroomOptions] = useState<ClassroomOption[]>(
    []
  )
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null)
  // Edit state — paralel dengan form create, hydrated saat editTarget di-set.
  const [editTarget, setEditTarget] = useState<Activity | null>(null)
  const [editName, setEditName] = useState("")
  const [editDate, setEditDate] = useState("")
  const [editIsAllClasses, setEditIsAllClasses] = useState(true)
  const [editClassroomIds, setEditClassroomIds] = useState<number[]>([])
  const [editUseTimeWindow, setEditUseTimeWindow] = useState(false)
  const [editStartTime, setEditStartTime] = useState("")
  const [editEndTime, setEditEndTime] = useState("")
  const [editSaving, setEditSaving] = useState(false)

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
    if (useTimeWindow) {
      if (!startTime || !endTime) {
        toast.error("Jam mulai dan jam akhir wajib diisi jika waktu absen diatur")
        return
      }
      if (startTime >= endTime) {
        toast.error("Jam mulai harus lebih awal dari jam akhir")
        return
      }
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
          start_time: useTimeWindow ? startTime : null,
          end_time: useTimeWindow ? endTime : null,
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
      setUseTimeWindow(false)
      setStartTime("")
      setEndTime("")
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

  function openEditDialog(a: Activity) {
    setEditTarget(a)
    setEditName(a.name)
    setEditDate(a.activity_date)
    setEditIsAllClasses(a.is_all_classes)
    // Pakai classroom_ids dari list API (sudah include di payload), tidak perlu fetch detail lagi.
    setEditClassroomIds(a.is_all_classes ? [] : a.classroom_ids)
    setEditUseTimeWindow(Boolean(a.start_time || a.end_time))
    setEditStartTime(a.start_time ?? "")
    setEditEndTime(a.end_time ?? "")
  }

  function closeEditDialog() {
    setEditTarget(null)
    setEditName("")
    setEditDate("")
    setEditIsAllClasses(true)
    setEditClassroomIds([])
    setEditUseTimeWindow(false)
    setEditStartTime("")
    setEditEndTime("")
  }

  async function submitEdit() {
    if (!editTarget) return
    if (!editName.trim()) {
      toast.error("Nama kegiatan wajib diisi")
      return
    }
    if (!editIsAllClasses && editClassroomIds.length === 0) {
      toast.error("Pilih minimal satu kelas")
      return
    }
    if (editUseTimeWindow) {
      if (!editStartTime || !editEndTime) {
        toast.error("Jam mulai dan jam akhir wajib diisi jika waktu absen diatur")
        return
      }
      if (editStartTime >= editEndTime) {
        toast.error("Jam mulai harus lebih awal dari jam akhir")
        return
      }
    }
    setEditSaving(true)
    try {
      const res = await fetch(`/api/activities/${editTarget.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          activity_date: editDate,
          is_all_classes: editIsAllClasses,
          classroom_ids: editIsAllClasses ? [] : editClassroomIds,
          start_time: editUseTimeWindow ? editStartTime : null,
          end_time: editUseTimeWindow ? editEndTime : null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal mengedit kegiatan")
        return
      }
      toast.success(`Kegiatan "${data.activity.name}" diperbarui`)
      closeEditDialog()
      await load()
    } catch {
      toast.error("Terjadi kesalahan")
    } finally {
      setEditSaving(false)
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

              {/* Window absen (opsional). Centang untuk aktifkan + isi jam. */}
              <div className="space-y-3 rounded-lg border border-dashed border-border/70 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={useTimeWindow}
                    onCheckedChange={(v) => setUseTimeWindow(Boolean(v))}
                  />
                  <ClockIcon className="size-4 text-muted-foreground" />
                  Atur jam mulai & akhir absen
                </label>
                {useTimeWindow ? (
                  <div className="grid grid-cols-2 gap-3 pl-7">
                    <div className="grid gap-1.5">
                      <Label htmlFor="activity-start" className="text-xs">
                        Mulai
                      </Label>
                      <Input
                        id="activity-start"
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="activity-end" className="text-xs">
                        Berakhir
                      </Label>
                      <Input
                        id="activity-end"
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                      />
                    </div>
                    <p className="col-span-2 text-[11px] text-muted-foreground">
                      Siswa hanya bisa absen di jam tersebut. Kosongkan untuk absen seharian.
                    </p>
                  </div>
                ) : null}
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
                      onClick={() => openEditDialog(a)}
                      aria-label={`Edit kegiatan ${a.name}`}
                    >
                      <PencilIcon className="size-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setDeleteTarget({ id: a.id, name: a.name })
                      }
                      aria-label={`Hapus kegiatan ${a.name}`}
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

      {/* Dialog edit kegiatan — pre-fill dari state, submit ke PUT /api/activities/[id]. */}
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) closeEditDialog()
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Kegiatan</DialogTitle>
            <DialogDescription>
              Ubah nama, tanggal, kelas, atau jam mulai &amp; akhir absen. Kehadiran siswa yang sudah masuk tetap tersimpan.
            </DialogDescription>
          </DialogHeader>

          {editTarget ? (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-activity-name">Nama Kegiatan</Label>
                <Input
                  id="edit-activity-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-activity-date">Tanggal</Label>
                <Input
                  id="edit-activity-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </div>

              <div className="space-y-3">
                <Label>Ruang Lingkup Kelas</Label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="edit-class-scope"
                      checked={editIsAllClasses}
                      onChange={() => setEditIsAllClasses(true)}
                      className="accent-primary"
                    />
                    Semua Kelas
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="edit-class-scope"
                      checked={!editIsAllClasses}
                      onChange={() => setEditIsAllClasses(false)}
                      className="accent-primary"
                    />
                    Kelas Tertentu
                  </label>
                </div>

                {!editIsAllClasses ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                    {classroomOptions.map((c) => {
                      const checked = editClassroomIds.includes(c.id)
                      return (
                        <label
                          key={c.id}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-sm transition-colors",
                            checked
                              ? "border-primary bg-primary/5"
                              : "hover:bg-muted/50"
                          )}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => {
                              setEditClassroomIds((prev) =>
                                prev.includes(c.id)
                                  ? prev.filter((x) => x !== c.id)
                                  : [...prev, c.id]
                              )
                            }}
                          />
                          {c.name}
                        </label>
                      )
                    })}
                  </div>
                ) : null}
              </div>

              {/* Window absen (opsional). Sama dengan form create. */}
              <div className="space-y-3 rounded-lg border border-dashed border-border/70 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={editUseTimeWindow}
                    onCheckedChange={(v) => setEditUseTimeWindow(Boolean(v))}
                  />
                  <ClockIcon className="size-4 text-muted-foreground" />
                  Atur jam mulai &amp; akhir absen
                </label>
                {editUseTimeWindow ? (
                  <div className="grid grid-cols-2 gap-3 pl-7">
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-activity-start" className="text-xs">
                        Mulai
                      </Label>
                      <Input
                        id="edit-activity-start"
                        type="time"
                        value={editStartTime}
                        onChange={(e) => setEditStartTime(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-activity-end" className="text-xs">
                        Berakhir
                      </Label>
                      <Input
                        id="edit-activity-end"
                        type="time"
                        value={editEndTime}
                        onChange={(e) => setEditEndTime(e.target.value)}
                      />
                    </div>
                    <p className="col-span-2 text-[11px] text-muted-foreground">
                      Siswa hanya bisa absen di jam tersebut. Kosongkan untuk absen seharian.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={closeEditDialog} disabled={editSaving}>
              Batal
            </Button>
            <Button onClick={submitEdit} disabled={editSaving}>
              {editSaving ? <Loader2Icon className="size-4 animate-spin" /> : null}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
