"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  CalendarOffIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  Loader2Icon,
  LockIcon,
  PenLineIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UserRoundIcon,
} from "lucide-react"
import { toast } from "sonner"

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

function EditorialEmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof UserRoundIcon
  title: string
  description: string
}) {
  return (
    <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-11 text-center">
      <div className="a-ico size-12 rounded-xl">
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="mt-1 max-w-52 text-xs leading-relaxed font-medium text-muted-foreground">
          {description}
        </p>
      </div>
    </div>
  )
}

function SkeletonRows({ rows = 3 }: { rows?: number }) {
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

export function SekretarisTab({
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
  const [activeDay, setActiveDay] = useState(getCurrentDayOfWeek())
  const [schedule, setSchedule] = useState<Record<number, ScheduleEntry[]>>({})
  const [isLoadingSchedule, setIsLoadingSchedule] = useState(true)

  const [attendanceDate, setAttendanceDate] = useState(portal.today)
  const [attendanceRows, setAttendanceRows] = useState<AttendanceRow[]>([])
  const [statusMap, setStatusMap] = useState<Record<string, string>>({})
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(true)
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({})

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
  const [holidayInfo, setHolidayInfo] = useState<{
    isHoliday: boolean
    isWeekend: boolean
    name: string | null
  } | null>(null)

  useEffect(() => {
    if (!attendanceDate) return
    let cancelled = false
    fetch(`/api/holiday-check?date=${attendanceDate}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setHolidayInfo({
          isHoliday: Boolean(data.isHoliday),
          isWeekend: Boolean(data.isWeekend),
          name: data.name ?? null,
        })
      })
      .catch(() => {
        if (cancelled) return
        setHolidayInfo(null)
      })
    return () => {
      cancelled = true
    }
  }, [attendanceDate])

  // Lock status (rekap pending 1 Agt – 4 Sept 2026)
  const [lockInfo, setLockInfo] = useState<{
    locked: boolean
    pendingCount: number
  } | null>(null)
  useEffect(() => {
    if (!classroomId) return
    let cancelled = false
    fetch(`/api/teacher-attendance/lock-status?classroom_id=${classroomId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setLockInfo({
          locked: Boolean(data.locked),
          pendingCount: Number(data.pendingCount || 0),
        })
      })
      .catch(() => {
        if (cancelled) return
        setLockInfo(null)
      })
    return () => {
      cancelled = true
    }
  }, [classroomId])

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
    const orderMap = new Map(daySchedule.map((s, i) => [s.teacher_id, i]))
    return [...attendanceRows].sort(
      (a, b) =>
        (orderMap.get(a.teacher_id) ?? Infinity) -
        (orderMap.get(b.teacher_id) ?? Infinity)
    )
  }, [attendanceRows, daySchedule])

  /** Auto-save setiap kali status guru diubah. */
  async function setStatus(teacherId: string, status: string) {
    const prevStatus = statusMap[teacherId]
    const newStatus = prevStatus === status ? null : status

    // Optimistic update
    setStatusMap((prev) => {
      if (newStatus === null) {
        const next = { ...prev }
        delete next[teacherId]
        return next
      }
      return { ...prev, [teacherId]: newStatus }
    })

    if (!classroomId || !attendanceDate) return

    setSavingMap((prev) => ({ ...prev, [teacherId]: true }))
    try {
      if (newStatus === null) {
        // Hapus attendance jika deselect
        const row = attendanceRows.find((r) => r.teacher_id === teacherId)
        if (row?.attendance_id) {
          await fetch("/api/teacher-attendance", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: row.attendance_id }),
          })
        }
        toast.success("Status guru dihapus", {
          classNames: { content: "text-center" },
        })
      } else {
        const entryMeta = daySchedule.find((e) => e.teacher_id === teacherId)
        const res = await fetch("/api/teacher-attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            classroom_id: classroomId,
            date: attendanceDate,
            filled_by: portal.student.id,
            entries: [
              {
                teacher_id: teacherId,
                status: newStatus,
                subject: entryMeta?.subject || null,
              },
            ],
          }),
        })
        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error || "Gagal menyimpan")
        }
        const label =
          newStatus === "hadir"
            ? "Hadir"
            : newStatus === "tugas"
              ? "Tugas"
              : "Tidak Hadir"
        toast.success(`Status guru disimpan: ${label}`, {
          classNames: { content: "text-center" },
        })
      }
    } catch (err) {
      // Rollback on error
      setStatusMap((prev) => {
        const next = { ...prev, [teacherId]: prevStatus }
        if (!prevStatus) delete next[teacherId]
        return next
      })
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setSavingMap((prev) => {
        const next = { ...prev }
        delete next[teacherId]
        return next
      })
    }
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

    // Client-side guard: same teacher + same subject on this day
    const existing = daySchedule.find((e) => e.teacher_id === teacherId)
    if (existing) {
      const existingSubject = normalizeSubject(existing.subject || "")
      if (existingSubject.toLowerCase() === subject.toLowerCase()) {
        toast.error(
          `${existing.teacher_name} sudah ada di jadwal untuk mapel ${existingSubject}. Tidak boleh duplikat.`
        )
        return
      }
      // Same teacher, different subject — izinkan (1 guru 2 mapel di hari yang sama)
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

  async function persistOrder(list: ScheduleEntry[]) {
    const entries = list.map((e, i) => ({ id: e.id, sort_order: i + 1 }))
    const res = await fetch("/api/teacher-schedule/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries }),
    })
    if (!res.ok) throw new Error("Gagal mengubah urutan")
    setSchedule((prev) => ({ ...prev, [activeDay]: list }))
  }

  async function moveUp(entry: ScheduleEntry) {
    const idx = daySchedule.findIndex((e) => e.id === entry.id)
    if (idx <= 0) return

    const list = [...daySchedule]
    const tmp = list[idx - 1]
    list[idx - 1] = list[idx]
    list[idx] = tmp

    try {
      await persistOrder(list)
    } catch {
      toast.error("Gagal mengubah urutan")
    }
  }

  async function moveDown(entry: ScheduleEntry) {
    const idx = daySchedule.findIndex((e) => e.id === entry.id)
    if (idx < 0 || idx >= daySchedule.length - 1) return

    const list = [...daySchedule]
    const tmp = list[idx + 1]
    list[idx + 1] = list[idx]
    list[idx] = tmp

    try {
      await persistOrder(list)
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

  const yesterday = useMemo(() => {
    const d = new Date(portal.today + "T00:00:00")
    d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  }, [portal.today])

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4 pb-24">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke beranda"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Rekap Guru
        </p>
        <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {portal.student.classroom}
        </span>
      </header>

      {/* ═══ PANEL ATAS: Atur Jadwal ═══ */}
      <section>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="a-lbl">Atur Jadwal Mengajar</p>
            <p className="mt-1 text-[15px] font-bold tracking-tight text-foreground">
              Guru hari {dayNames[activeDay]}
            </p>
          </div>
        </div>

        {/* Pilih hari */}
        <div className="a-seg mt-2.5 grid-cols-5" role="tablist">
          {[1, 2, 3, 4, 5].map((day) => (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={activeDay === day}
              onClick={() => goToDay(day)}
              data-active={activeDay === day}
              className="a-seg-btn py-2.5"
            >
              <span>{dayNames[day].slice(0, 3)}</span>
            </button>
          ))}
        </div>

        {/* Daftar guru hari terpilih */}
        <div className="a-card mt-2.5 px-5 pt-1 pb-4">
          {isLoadingSchedule ? (
            <SkeletonRows rows={2} />
          ) : daySchedule.length === 0 ? (
            <EditorialEmptyState
              icon={UserRoundIcon}
              title="Belum ada jadwal"
              description={`Tambah guru yang mengajar di hari ${dayNames[activeDay]}`}
            />
          ) : (
            <ul>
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
                    className="flex items-center gap-3 border-b border-border py-3.5 last:border-b-0"
                  >
                    <span className="a-ico size-8 shrink-0 text-[10px] font-bold">
                      {initial}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-foreground">
                        {entry.teacher_name}
                      </p>
                      {entry.subject ? (
                        <p className="truncate text-[11px] font-medium text-muted-foreground">
                          {entry.subject}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveUp(entry)}
                        disabled={daySchedule.indexOf(entry) === 0}
                        className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-20"
                        aria-label="Naikkan urutan"
                      >
                        <ArrowUpIcon className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDown(entry)}
                        disabled={
                          daySchedule.indexOf(entry) === daySchedule.length - 1
                        }
                        className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-20"
                        aria-label="Turunkan urutan"
                      >
                        <ArrowDownIcon className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(entry)}
                        className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        aria-label="Edit jadwal"
                      >
                        <PenLineIcon className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTeacher(entry.id)}
                        className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Hapus guru"
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          <button
            type="button"
            onClick={openAddTeacher}
            className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-card text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <PlusIcon className="size-3.5" />
            Tambah Guru
          </button>
        </div>
      </section>

      {/* ═══ PANEL BAWAH: Isi Rekap ═══ */}
      <section>
        <div>
          <p className="a-lbl">Isi Rekap Harian</p>
          <p className="mt-1 text-[11.5px] font-medium text-muted-foreground">
            Tiap guru hanya satu status per hari (Hadir / Tugas / Tdk Hadir).
          </p>
        </div>

        <div className="pt-2.5">
          {/* Date picker */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <CalendarDaysIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="a-mono h-10 w-full rounded-lg border border-border bg-card pr-3 pl-9 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
            <button
              type="button"
              data-active={attendanceDate === portal.today}
              onClick={() => setAttendanceDate(portal.today)}
              className="a-chip h-10"
            >
              Hari ini
            </button>
            <button
              type="button"
              data-active={attendanceDate === yesterday}
              onClick={() => setAttendanceDate(yesterday)}
              className="a-chip h-10"
            >
              Kemarin
            </button>
          </div>

          {/* Lock: rekap pending di kelas ini, hubungi admin */}
          {lockInfo?.locked ? (
            <div className="mt-2.5 flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/8 px-3 py-2.5 text-destructive dark:border-destructive/40 dark:bg-destructive/15">
              <LockIcon className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0 flex-1 text-[12px]">
                <p className="font-semibold">
                  Rekap sedang dikunci untuk kelas ini
                </p>
                <p className="mt-0.5 text-destructive/85">
                  Ada {lockInfo.pendingCount} rekap pending (1 Agt – 4 Sept
                  2026). Silakan hubungi admin (Pak Deni) untuk membuka
                  kunci.
                </p>
              </div>
            </div>
          ) : null}

          {/* Hari libur: blokir input + tampilkan alasan */}
          {holidayInfo && (holidayInfo.isHoliday || holidayInfo.isWeekend) ? (
            <div className="mt-2.5 flex items-start gap-2.5 rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2.5 text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/30 dark:text-amber-200">
              <CalendarOffIcon className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0 flex-1 text-[12px]">
                <p className="font-semibold">
                  {holidayInfo.isWeekend && !holidayInfo.isHoliday
                    ? "Akhir Pekan"
                    : "Hari Libur"}
                  {holidayInfo.name ? ` — ${holidayInfo.name}` : ""}
                </p>
                <p className="mt-0.5 text-amber-800/80 dark:text-amber-300/80">
                  Tidak perlu mengisi rekap kehadiran guru pada hari ini.
                </p>
              </div>
            </div>
          ) : null}

          {/* Daftar rekap guru */}
          <div className="a-card mt-2.5 px-5 pt-1 pb-2">
            {isLoadingAttendance ? (
              <SkeletonRows rows={3} />
            ) : sortedAttendanceRows.length === 0 ? (
              <EditorialEmptyState
                icon={BookOpenIcon}
                title="Tidak ada jadwal"
                description="Atur jadwal guru di panel atas untuk hari yang sesuai"
              />
            ) : (
              <ul>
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
                      className="border-b border-border py-3.5 last:border-b-0"
                    >
                      <div className="flex items-center gap-3">
                        <span className="a-mono w-4 shrink-0 text-center text-[11px] font-semibold text-muted-foreground">
                          {index + 1}
                        </span>
                        <span className="a-ico size-8 shrink-0 text-[10px] font-bold">
                          {initial}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-foreground">
                            {row.teacher_name}
                          </p>
                          {row.subject ? (
                            <p className="truncate text-[11.5px] font-medium text-muted-foreground">
                              {row.subject}
                            </p>
                          ) : null}
                        </div>
                        {Boolean(savingMap[row.teacher_id]) ? (
                          <Loader2Icon className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
                        ) : currentStatus ? (
                          <span
                            className={cn(
                              "a-status shrink-0",
                              currentStatus === "hadir" &&
                                "text-attendance-present",
                              currentStatus === "tugas" && "text-primary",
                              currentStatus === "tidak_hadir" &&
                                "text-destructive"
                            )}
                          >
                            <i />
                            {currentStatus === "hadir"
                              ? "Hadir"
                              : currentStatus === "tugas"
                                ? "Tugas"
                                : "Tdk Hadir"}
                          </span>
                        ) : null}
                      </div>
                      {/* Exclusive status: only one active button per teacher */}
                      <div
                        className="mt-2.5 grid grid-cols-3 gap-1.5"
                        role="radiogroup"
                        aria-label={`Status ${row.teacher_name}`}
                      >
                        {(["hadir", "tugas", "tidak_hadir"] as const).map(
                          (status) => {
                            const isActive = currentStatus === status
                            const tone =
                              status === "hadir"
                                ? "!text-attendance-present !bg-attendance-present/10 border-attendance-present/40 hover:border-attendance-present"
                                : status === "tugas"
                                  ? "!text-primary !bg-primary/10 border-primary/40 hover:border-primary"
                                  : "!text-destructive !bg-destructive/10 border-destructive/40 hover:border-destructive"
                            const solid =
                              status === "hadir"
                                ? "!bg-attendance-present !text-attendance-present-foreground shadow-sm"
                                : status === "tugas"
                                  ? "!bg-primary !text-primary-foreground shadow-sm"
                                  : "!bg-destructive !text-destructive-foreground shadow-sm"
                            return (
                              <button
                                key={status}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                disabled={
                                  Boolean(savingMap[row.teacher_id]) ||
                                  Boolean(
                                    holidayInfo?.isHoliday ||
                                      holidayInfo?.isWeekend
                                  ) ||
                                  Boolean(lockInfo?.locked)
                                }
                                onClick={() =>
                                  setStatus(row.teacher_id, status)
                                }
                                data-active={isActive}
                                className={cn(
                                  "a-chip flex h-9 items-center justify-center rounded-lg transition-colors disabled:opacity-50",
                                  isActive
                                    ? cn(solid, "!border-transparent")
                                    : tone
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
        </div>
      </section>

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
            <DialogTitle className="text-[15px] font-bold tracking-tight">
              Tambah Guru - {dayNames[activeDay]}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            <Input
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Mata Pelajaran (wajib, cth: Kimia)"
              className="h-10 rounded-lg text-xs font-medium"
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
                className="h-10 rounded-lg pl-9 text-xs font-medium"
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
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
                      >
                        <span className="a-ico size-8 shrink-0 text-[10px] font-bold">
                          {initial}
                        </span>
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
            <DialogTitle className="text-[15px] font-bold tracking-tight">
              Edit Jadwal
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            <Input
              value={editSubject}
              onChange={(e) => setEditSubject(e.target.value)}
              placeholder="Mata Pelajaran"
              className="h-10 rounded-lg text-xs font-medium"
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
                className="h-10 rounded-lg pl-9 text-xs font-medium"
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
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition disabled:pointer-events-none disabled:opacity-50",
                          isSelected
                            ? "bg-primary/10 ring-1 ring-primary/20"
                            : "hover:bg-muted"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-[10px] border text-[10px] font-bold",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border text-muted-foreground"
                          )}
                        >
                          {initial}
                        </span>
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
              className="flex-1 rounded-xl text-xs font-bold"
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={saveEdit}
              disabled={isEditing}
              className="flex-1 rounded-xl text-xs font-bold"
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
