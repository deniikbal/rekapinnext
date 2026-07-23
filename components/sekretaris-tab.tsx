"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  Loader2Icon,
  PenLineIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { cn, getDayOfWeekFromDate } from "@/lib/utils"

type ScheduleEntry = {
  id: number
  teacher_id: string
  teacher_name: string
  subject: string
  sort_order: number
}

type AttendanceRow = {
  schedule_id: number
  teacher_id: string
  teacher_name: string
  subject: string
  status: string | null
  attendance_id: number | null
}

type TeacherOption = {
  id: string
  nama: string
}

const dayNames = [
  "",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
]

function getCurrentDayOfWeek() {
  const jsDay = new Date().getDay()
  return jsDay === 0 ? 7 : jsDay
}

/** Keep one row per teacher_id for rekap UI. */
function dedupeAttendanceRows(rows: AttendanceRow[]): AttendanceRow[] {
  const map = new Map<string, AttendanceRow>()
  for (const row of rows) {
    if (!map.has(row.teacher_id)) {
      map.set(row.teacher_id, row)
    }
  }
  return Array.from(map.values())
}

export function SekretarisTab({
  portal,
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
}) {
  const classroomId = portal.student.classroom_id
  const [activeDay, setActiveDay] = useState(getCurrentDayOfWeek())
  const [schedule, setSchedule] = useState<Record<number, ScheduleEntry[]>>({})
  const [isLoadingSchedule, setIsLoadingSchedule] = useState(true)

  const [attendanceDate, setAttendanceDate] = useState(portal.today)
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRow[]>([])
  const [statusMap, setStatusMap] = useState<Record<string, string>>({})
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [isAddTeacherOpen, setIsAddTeacherOpen] = useState(false)
  const [teacherSearch, setTeacherSearch] = useState("")
  const [newSubject, setNewSubject] = useState("")
  const [allTeachers, setAllTeachers] = useState<TeacherOption[]>([])
  const [isLoadingTeachers, setIsLoadingTeachers] = useState(false)
  const [isAddingTeacher, setIsAddingTeacher] = useState(false)

  const [editEntry, setEditEntry] = useState<ScheduleEntry | null>(null)
  const [editSubject, setEditSubject] = useState("")
  const [editTeacherId, setEditTeacherId] = useState("")
  const [editTeacherSearch, setEditTeacherSearch] = useState("")
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    if (!classroomId) return

    fetch(`/api/teacher-schedule?classroom_id=${classroomId}`)
      .then((r) => (r.ok ? r.json() : { schedule: {} }))
      .then((data) => setSchedule(data.schedule || {}))
      .catch(() => toast.error("Gagal memuat jadwal"))
      .finally(() => setIsLoadingSchedule(false))
  }, [classroomId])

  useEffect(() => {
    if (!classroomId || !attendanceDate) return

    setIsLoadingAttendance(true)
    fetch(
      `/api/teacher-attendance?classroom_id=${classroomId}&date=${attendanceDate}`
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: AttendanceRow[]) => {
        const unique = dedupeAttendanceRows(rows)
        setAttendanceRows(unique)
        const map: Record<string, string> = {}
        for (const r of unique) {
          if (r.status) map[r.teacher_id] = r.status
        }
        setStatusMap(map)
      })
      .catch(() => toast.error("Gagal memuat rekap"))
      .finally(() => setIsLoadingAttendance(false))
  }, [classroomId, attendanceDate])

  function goToDay(day: number) {
    setActiveDay(day)
    const currentDay = getDayOfWeekFromDate(attendanceDate)
    const diff = day - currentDay
    if (diff === 0) return
    const [y, m, d] = attendanceDate.split("-").map(Number)
    const utcDate = new Date(Date.UTC(y, m - 1, d))
    utcDate.setUTCDate(utcDate.getUTCDate() + diff)
    const newDate = utcDate.toISOString().slice(0, 10)
    setAttendanceDate(newDate)
  }

  const daySchedule = schedule[activeDay] || []

  const sortedAttendanceRows = useMemo(() => {
    const orderMap = new Map(
      daySchedule.map((s, i) => [s.teacher_id, i])
    )
    return [...attendanceRows].sort(
      (a, b) =>
        (orderMap.get(a.teacher_id) ?? Infinity) -
        (orderMap.get(b.teacher_id) ?? Infinity)
    )
  }, [attendanceRows, daySchedule])

  const markedCount = Object.keys(statusMap).length

  /** Satu guru = satu status. Pilih status lain mengganti yang lama; tap ulang = batal pilih. */
  function setStatus(teacherId: string, status: string) {
    setStatusMap((prev) => {
      if (prev[teacherId] === status) {
        const next = { ...prev }
        delete next[teacherId]
        return next
      }
      // Ganti status lama — tidak pernah menyimpan lebih dari satu status
      return { ...prev, [teacherId]: status }
    })
  }

  function normalizeSubject(value: string) {
    return value.trim().replace(/\s+/g, " ")
  }

  async function addTeacher(teacherId: string) {
    if (!classroomId || isAddingTeacher) return

    const subject = normalizeSubject(newSubject)
    if (!subject) {
      toast.error("Isi mata pelajaran dulu sebelum menambah guru")
      return
    }

    // Client-side guard: same teacher already on this day
    const existing = daySchedule.find((e) => e.teacher_id === teacherId)
    if (existing) {
      const existingSubject = normalizeSubject(existing.subject || "")
      if (existingSubject.toLowerCase() === subject.toLowerCase()) {
        toast.error(
          `${existing.teacher_name} sudah ada di jadwal untuk mapel ${existingSubject}. Tidak boleh duplikat.`
        )
      } else {
        toast.error(
          `${existing.teacher_name} sudah dijadwalkan di hari ini (mapel: ${existingSubject || "—"}). Hapus dulu jika ingin diganti.`
        )
      }
      return
    }

    // Client-side guard: same teacher+subject pair (defensive)
    const sameSubjectTeacher = daySchedule.find(
      (e) =>
        e.teacher_id === teacherId &&
        normalizeSubject(e.subject || "").toLowerCase() ===
          subject.toLowerCase()
    )
    if (sameSubjectTeacher) {
      toast.error(
        `Jadwal ${sameSubjectTeacher.teacher_name} - ${subject} sudah ada. Tidak boleh duplikat.`
      )
      return
    }

    setIsAddingTeacher(true)
    try {
      const res = await fetch("/api/teacher-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: classroomId,
          teacher_id: teacherId,
          day_of_week: activeDay,
          subject,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan")
      setSchedule((prev) => {
        const current = prev[activeDay] || []
        // Never insert a second row for the same teacher on the same day
        if (current.some((e) => e.teacher_id === data.teacher_id)) {
          return {
            ...prev,
            [activeDay]: current.map((e) =>
              e.teacher_id === data.teacher_id ? { ...e, ...data } : e
            ),
          }
        }
        return {
          ...prev,
          [activeDay]: [...current, data],
        }
      })
      toast.success("Guru ditambahkan ke jadwal")
      setIsAddTeacherOpen(false)
      setTeacherSearch("")
      setNewSubject("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setIsAddingTeacher(false)
    }
  }

  async function removeTeacher(scheduleId: number) {
    try {
      const res = await fetch("/api/teacher-schedule", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scheduleId }),
      })
      if (!res.ok) throw new Error("Gagal menghapus")
      setSchedule((prev) => ({
        ...prev,
        [activeDay]: (prev[activeDay] || []).filter((e) => e.id !== scheduleId),
      }))
      toast.success("Guru dihapus dari jadwal")
    } catch {
      toast.error("Gagal menghapus jadwal")
    }
  }

  async function moveUp(entry: ScheduleEntry) {
    const idx = daySchedule.findIndex((e) => e.id === entry.id)
    if (idx <= 0) return
    const above = daySchedule[idx - 1]

    try {
      const res = await fetch("/api/teacher-schedule/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: [
            { id: entry.id, sort_order: above.sort_order },
            { id: above.id, sort_order: entry.sort_order },
          ],
        }),
      })
      if (!res.ok) throw new Error("Gagal mengubah urutan")
      setSchedule((prev) => {
        const current = [...(prev[activeDay] || [])]
        const aIdx = current.findIndex((e) => e.id === entry.id)
        const bIdx = current.findIndex((e) => e.id === above.id)
        if (aIdx === -1 || bIdx === -1) return prev
        const newArr = [...current]
        ;[newArr[aIdx], newArr[bIdx]] = [newArr[bIdx], newArr[aIdx]]
        return { ...prev, [activeDay]: newArr }
      })
    } catch {
      toast.error("Gagal mengubah urutan")
    }
  }

  async function moveDown(entry: ScheduleEntry) {
    const idx = daySchedule.findIndex((e) => e.id === entry.id)
    if (idx < 0 || idx >= daySchedule.length - 1) return
    const below = daySchedule[idx + 1]

    try {
      const res = await fetch("/api/teacher-schedule/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: [
            { id: entry.id, sort_order: below.sort_order },
            { id: below.id, sort_order: entry.sort_order },
          ],
        }),
      })
      if (!res.ok) throw new Error("Gagal mengubah urutan")
      setSchedule((prev) => {
        const current = [...(prev[activeDay] || [])]
        const aIdx = current.findIndex((e) => e.id === entry.id)
        const bIdx = current.findIndex((e) => e.id === below.id)
        if (aIdx === -1 || bIdx === -1) return prev
        const newArr = [...current]
        ;[newArr[aIdx], newArr[bIdx]] = [newArr[bIdx], newArr[aIdx]]
        return { ...prev, [activeDay]: newArr }
      })
    } catch {
      toast.error("Gagal mengubah urutan")
    }
  }

  function openAddTeacher() {
    setIsAddTeacherOpen(true)
    setTeacherSearch("")
    setNewSubject("")
    if (allTeachers.length === 0) {
      setIsLoadingTeachers(true)
      fetch("/api/teachers?status=active")
        .then((r) => (r.ok ? r.json() : []))
        .then(setAllTeachers)
        .catch(() => toast.error("Gagal memuat daftar guru"))
        .finally(() => setIsLoadingTeachers(false))
    }
  }

  function openEdit(entry: ScheduleEntry) {
    setEditEntry(entry)
    setEditSubject(entry.subject || "")
    setEditTeacherId(entry.teacher_id)
    setEditTeacherSearch("")
    setIsEditDialogOpen(true)
    if (allTeachers.length === 0) {
      setIsLoadingTeachers(true)
      fetch("/api/teachers?status=active")
        .then((r) => (r.ok ? r.json() : []))
        .then(setAllTeachers)
        .catch(() => toast.error("Gagal memuat daftar guru"))
        .finally(() => setIsLoadingTeachers(false))
    }
  }

  async function saveEdit() {
    if (!editEntry || isEditing) return
    const subject = editSubject.trim().replace(/\s+/g, " ")
    if (!subject) {
      toast.error("Mata pelajaran wajib diisi")
      return
    }
    if (subject.length > 100) {
      toast.error("Mata pelajaran maksimal 100 karakter")
      return
    }
    setIsEditing(true)
    try {
      const res = await fetch("/api/teacher-schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editEntry.id,
          teacher_id: editTeacherId,
          subject,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui")
      setSchedule((prev) => ({
        ...prev,
        [activeDay]: (prev[activeDay] || []).map((e) =>
          e.id === editEntry.id
            ? {
                ...e,
                teacher_id: data.teacher_id,
                teacher_name: data.teacher_name,
                subject: data.subject,
              }
            : e
        ),
      }))
      toast.success("Jadwal diperbarui")
      setIsEditDialogOpen(false)
      setEditEntry(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui")
    } finally {
      setIsEditing(false)
    }
  }

  const editFilteredTeachers = useMemo(() => {
    const q = editTeacherSearch.toLowerCase()
    return allTeachers.filter((t) => t.nama.toLowerCase().includes(q))
  }, [allTeachers, editTeacherSearch])

  const filteredTeachers = useMemo(() => {
    if (!teacherSearch.trim()) return allTeachers
    const q = teacherSearch.toLowerCase()
    return allTeachers.filter((t) => t.nama.toLowerCase().includes(q))
  }, [allTeachers, teacherSearch])

  // Satu guru hanya boleh satu slot per hari (unik: guru + hari)
  const scheduleTeacherIds = new Set(daySchedule.map((e) => e.teacher_id))
  const availableTeachers = filteredTeachers.filter(
    (t) => !scheduleTeacherIds.has(t.id)
  )
  const subjectReady = normalizeSubject(newSubject).length > 0

  async function submitAttendance() {
    if (!classroomId || !markedCount || isSubmitting) return
    setIsSubmitting(true)
    try {
      // Pastikan payload: 1 teacher_id → 1 status
      const entryMap = new Map<string, string>()
      for (const [teacherId, status] of Object.entries(statusMap)) {
        if (teacherId && status) entryMap.set(teacherId, status)
      }
      const entries = Array.from(entryMap.entries()).map(
        ([teacher_id, status]) => ({ teacher_id, status })
      )
      if (!entries.length) {
        toast.error("Belum ada status yang dipilih")
        setIsSubmitting(false)
        return
      }

      const res = await fetch("/api/teacher-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: classroomId,
          date: attendanceDate,
          filled_by: portal.student.id,
          entries,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan")
      toast.success(`Berhasil menyimpan rekap ${data.count} guru`)

      const reload = await fetch(
        `/api/teacher-attendance?classroom_id=${classroomId}&date=${attendanceDate}`
      )
      if (reload.ok) {
        const rows: AttendanceRow[] = await reload.json()
        const unique = dedupeAttendanceRows(rows)
        setAttendanceRows(unique)
        const map: Record<string, string> = {}
        for (const r of unique) {
          if (r.status) map[r.teacher_id] = r.status
        }
        setStatusMap(map)
      } else {
        toast.error("Gagal memuat ulang data rekap")
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setIsSubmitting(false)
    }
  }

  const yesterday = useMemo(() => {
    const d = new Date(portal.today + "T00:00:00")
    d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  }, [portal.today])

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-6 pb-6 text-primary-foreground">
        <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
        <div className="pointer-events-none absolute -right-6 -bottom-12 size-32 rounded-full bg-background/10" />

        <div className="relative">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-background/30 px-3 py-1.5 text-[10px] font-black tracking-tight shadow-sm backdrop-blur">
            <BookOpenIcon className="size-3.5" />
            {portal.student.classroom}
          </div>
          <h1 className="text-xl font-black tracking-tight">
            Rekap Kegiatan Guru
          </h1>
          <p className="mt-0.5 text-xs font-semibold opacity-90">
            Kelola jadwal dan isi rekap harian
          </p>
        </div>
      </div>

      <div className="-mt-2 flex flex-col gap-4 px-5">
        {/* ═══ PANEL ATAS: Atur Jadwal ═══ */}
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="border-b border-border/60 bg-muted/30 px-4 py-2.5">
            <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
              Atur Jadwal Mengajar
            </p>
          </div>

          {/* Day selector */}
          <div className="flex gap-1.5 px-4 pt-3">
            {[1, 2, 3, 4, 5].map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => goToDay(day)}
                className={cn(
                  "flex flex-1 items-center justify-center rounded-lg py-1.5 text-[10px] font-black tracking-wide transition",
                  activeDay === day
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                )}
              >
                {dayNames[day].slice(0, 3)}
              </button>
            ))}
          </div>

          {/* Teacher list for selected day */}
          <div className="px-4 pt-3 pb-4">
            <p className="mb-2 text-[11px] font-bold text-muted-foreground">
              Guru hari {dayNames[activeDay]}
            </p>

            {isLoadingSchedule ? (
              <div className="flex items-center justify-center py-6">
                <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : daySchedule.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-muted/30 py-6 text-center">
                <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <UserRoundIcon className="size-5" />
                </div>
                <p className="text-xs font-bold text-muted-foreground">
                  Belum ada jadwal
                </p>
                <p className="max-w-48 text-[10px] font-medium text-muted-foreground">
                  Tambah guru yang mengajar di hari {dayNames[activeDay]}
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {daySchedule.map((entry) => {
                  const initial = entry.teacher_name
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()

                  return (
                    <li
                      key={entry.id}
                      className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2 shadow-sm"
                    >
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-black text-primary-foreground dark:text-primary">
                        {initial}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">
                          {entry.teacher_name}
                        </p>
                        {entry.subject ? (
                          <p className="truncate text-[10px] font-medium text-muted-foreground">
                            {entry.subject}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveUp(entry)}
                          disabled={daySchedule.indexOf(entry) === 0}
                          className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-primary disabled:pointer-events-none disabled:opacity-20"
                          aria-label="Naikkan urutan"
                        >
                          <ArrowUpIcon className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveDown(entry)}
                          disabled={daySchedule.indexOf(entry) === daySchedule.length - 1}
                          className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-primary disabled:pointer-events-none disabled:opacity-20"
                          aria-label="Turunkan urutan"
                        >
                          <ArrowDownIcon className="size-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEdit(entry)}
                        className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
                        aria-label="Edit jadwal"
                      >
                        <PenLineIcon className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTeacher(entry.id)}
                        className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Hapus guru"
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openAddTeacher}
              className="mt-2 h-9 w-full gap-1.5 rounded-xl text-[11px] font-black"
            >
              <PlusIcon className="size-3.5" />
              Tambah Guru
            </Button>
          </div>
        </section>

        {/* ═══ PANEL BAWAH: Isi Rekap ═══ */}
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="border-b border-border/60 bg-muted/30 px-4 py-2.5">
            <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
              Isi Rekap Harian
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">
              Tiap guru hanya satu status per hari (Hadir / Tugas / Tdk Hadir).
            </p>
          </div>

          <div className="px-4 pt-3 pb-4">
            {/* Date picker */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="h-10 w-full rounded-xl border bg-card pr-3 pl-9 text-xs font-bold focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={cn(
                  "h-10 rounded-xl text-[11px] font-black",
                  attendanceDate === portal.today &&
                    "border-primary bg-primary/5 text-primary"
                )}
                onClick={() => setAttendanceDate(portal.today)}
              >
                Hari ini
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={cn(
                  "h-10 rounded-xl text-[11px] font-black",
                  attendanceDate === yesterday &&
                    "border-primary bg-primary/5 text-primary"
                )}
                onClick={() => setAttendanceDate(yesterday)}
              >
                Kemarin
              </Button>
            </div>

            {/* Teacher attendance rows */}
            <div className="mt-3">
              {isLoadingAttendance ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : sortedAttendanceRows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-muted/30 py-6 text-center">
                  <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <BookOpenIcon className="size-5" />
                  </div>
                  <p className="text-xs font-bold text-muted-foreground">
                    Tidak ada jadwal
                  </p>
                  <p className="max-w-48 text-[10px] font-medium text-muted-foreground">
                    Atur jadwal guru di panel atas untuk hari yang sesuai
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {sortedAttendanceRows.map((row, index) => {
                    const currentStatus = statusMap[row.teacher_id]
                    const initial = row.teacher_name
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()

                    return (
                      <li
                        key={row.teacher_id}
                        className="rounded-xl border bg-card p-3 shadow-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] font-black tabular-nums text-muted-foreground">
                            {index + 1}
                          </div>
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary">
                            {initial}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold">
                              {row.teacher_name}
                            </p>
                            {row.subject ? (
                              <p className="truncate text-[10px] font-medium text-muted-foreground">
                                {row.subject}
                              </p>
                            ) : null}
                          </div>
                          {currentStatus ? (
                            <Badge
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-black uppercase",
                                currentStatus === "hadir" &&
                                  "bg-attendance-present/10 text-attendance-present",
                                currentStatus === "tugas" &&
                                  "bg-primary/10 text-primary",
                                currentStatus === "tidak_hadir" &&
                                  "bg-destructive/10 text-destructive"
                              )}
                            >
                              {currentStatus === "hadir"
                                ? "Hadir"
                                : currentStatus === "tugas"
                                  ? "Tugas"
                                  : "Tdk Hadir"}
                            </Badge>
                          ) : null}
                        </div>
                        {/* Exclusive status: only one active button per teacher */}
                        <div
                          className="mt-2 grid grid-cols-3 gap-1.5"
                          role="radiogroup"
                          aria-label={`Status ${row.teacher_name}`}
                        >
                          {(["hadir", "tugas", "tidak_hadir"] as const).map(
                            (status) => {
                              const isActive = currentStatus === status
                              return (
                                <button
                                  key={status}
                                  type="button"
                                  role="radio"
                                  aria-checked={isActive}
                                  disabled={isSubmitting}
                                  onClick={() =>
                                    setStatus(row.teacher_id, status)
                                  }
                                  className={cn(
                                    "flex h-8 items-center justify-center rounded-lg text-[10px] font-black uppercase transition disabled:opacity-50",
                                    isActive
                                      ? status === "hadir"
                                        ? "bg-attendance-present text-attendance-present-foreground shadow-sm"
                                        : status === "tugas"
                                          ? "bg-primary text-primary-foreground shadow-sm"
                                          : "text-destructive-foreground bg-destructive shadow-sm"
                                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                                  )}
                                >
                                  {status === "hadir"
                                    ? "Hadir"
                                    : status === "tugas"
                                      ? "Tugas"
                                      : "Tdk Hadir"}
                                </button>
                              )
                            }
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            {/* Submit button */}
            {markedCount > 0 && !isLoadingAttendance ? (
              <Button
                type="button"
                onClick={submitAttendance}
                disabled={isSubmitting}
                className="mt-3 h-11 w-full gap-2 rounded-xl bg-primary text-sm font-black text-primary-foreground shadow-lg shadow-primary/30 hover:bg-primary/90"
              >
                {isSubmitting ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2Icon className="size-4" />
                    Simpan {markedCount} Perubahan
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </section>
      </div>

      {/* Add Teacher Dialog */}
      <Dialog
        open={isAddTeacherOpen}
        onOpenChange={(open) => {
          if (isAddingTeacher) return
          setIsAddTeacherOpen(open)
        }}
      >
        <DialogContent className="max-w-[360px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black tracking-tight">
              Tambah Guru - {dayNames[activeDay]}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            <Input
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Mata Pelajaran (wajib, cth: Kimia)"
              className="h-10 rounded-xl text-xs font-medium"
              maxLength={100}
              disabled={isAddingTeacher}
            />
            {!subjectReady ? (
              <p className="text-[10px] font-medium text-muted-foreground">
                Isi mapel dulu. Satu guru hanya sekali per hari (tidak boleh
                duplikat).
              </p>
            ) : (
              <p className="text-[10px] font-medium text-muted-foreground">
                Pilih guru untuk mapel{" "}
                <span className="font-bold text-foreground">
                  {normalizeSubject(newSubject)}
                </span>
                .
              </p>
            )}

            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="Cari nama guru..."
                className="h-10 rounded-xl pl-9 text-xs font-medium"
                disabled={isAddingTeacher}
              />
            </div>
          </div>

          <div className="max-h-[300px] overflow-y-auto">
            {isLoadingTeachers ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : !subjectReady ? (
              <p className="py-8 text-center text-xs font-medium text-muted-foreground">
                Isi mata pelajaran untuk melanjutkan
              </p>
            ) : availableTeachers.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-muted-foreground">
                {teacherSearch
                  ? "Guru tidak ditemukan"
                  : "Semua guru sudah ditambahkan di hari ini"}
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {availableTeachers.map((t) => {
                  const initial = t.nama
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        disabled={isAddingTeacher}
                        onClick={() => addTeacher(t.id)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-black text-primary">
                          {initial}
                        </div>
                        <span className="min-w-0 flex-1 truncate text-xs font-bold">
                          {t.nama}
                        </span>
                        {isAddingTeacher ? (
                          <Loader2Icon className="size-4 shrink-0 animate-spin text-muted-foreground" />
                        ) : (
                          <PlusIcon className="size-4 shrink-0 text-muted-foreground" />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Teacher Dialog */}
      <Dialog
        open={isEditDialogOpen}
        onOpenChange={(open) => {
          if (isEditing) return
          setIsEditDialogOpen(open)
          if (!open) setEditEntry(null)
        }}
      >
        <DialogContent className="max-w-[360px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black tracking-tight">
              Edit Jadwal
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            <Input
              value={editSubject}
              onChange={(e) => setEditSubject(e.target.value)}
              placeholder="Mata Pelajaran"
              className="h-10 rounded-xl text-xs font-medium"
              maxLength={100}
              disabled={isEditing}
            />
            <p className="text-[10px] font-medium text-muted-foreground">
              Ganti guru jika diperlukan:
            </p>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={editTeacherSearch}
                onChange={(e) => setEditTeacherSearch(e.target.value)}
                placeholder="Cari nama guru..."
                className="h-10 rounded-xl pl-9 text-xs font-medium"
                disabled={isEditing}
              />
            </div>
          </div>

          <div className="max-h-[260px] overflow-y-auto">
            {isLoadingTeachers ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {editFilteredTeachers.map((t) => {
                  const isSelected = t.id === editTeacherId
                  const initial = t.nama
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        disabled={isEditing}
                        onClick={() => setEditTeacherId(t.id)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition disabled:pointer-events-none disabled:opacity-50",
                          isSelected
                            ? "bg-primary/10 ring-1 ring-primary/20"
                            : "hover:bg-muted"
                        )}
                      >
                        <div
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-black",
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "bg-primary/10 text-primary"
                          )}
                        >
                          {initial}
                        </div>
                        <span className="min-w-0 flex-1 truncate text-xs font-bold">
                          {t.nama}
                        </span>
                        {isSelected ? (
                          <CheckCircle2Icon className="size-4 shrink-0 text-primary" />
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsEditDialogOpen(false)
                setEditEntry(null)
              }}
              disabled={isEditing}
              className="flex-1 rounded-xl text-xs font-black"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={saveEdit}
              disabled={isEditing}
              className="flex-1 rounded-xl text-xs font-black"
            >
              {isEditing ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
