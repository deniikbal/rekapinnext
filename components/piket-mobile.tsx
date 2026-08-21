"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  ClockIcon,
  FilterIcon,
  Loader2Icon,
  LockIcon,
  MoreVerticalIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SendIcon,
  ShieldAlertIcon,
  ShirtIcon,
  SparklesIcon,
  Trash2Icon,
  UserCheckIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type Student = {
  id: number
  name: string
  nis: string | null
  classroom_id: number | null
  late_count?: number
  total_points?: number
}

type ViolationType = {
  id: number
  name: string
  points: number
  level: string | null
  category_name: string | null
}

type Classroom = { id: number; name: string; wa_group_id: string | null }

type RecapEntry = {
  id: number
  student_id: number
  student_name: string
  nis: string | null
  classroom: string | null
  violation_name: string
  points: number
  violation_type_id: number
  date: string
}

type PiketTab = "home" | "rekap"

const SCHOOL_INFO = {
  name: "SMAN 1 BANTARUJEG",
}

export function PiketMobile({
  embedded = false,
  showStats = !embedded,
}: {
  embedded?: boolean
  showStats?: boolean
}) {
  const [students, setStudents] = useState<Student[]>([])
  const [violationTypes, setViolationTypes] = useState<ViolationType[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [todayRecap, setTodayRecap] = useState<RecapEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [activeTab, setActiveTab] = useState<PiketTab>("home")
  const [search, setSearch] = useState("")
  const [selectedClassroomId, setSelectedClassroomId] = useState<
    number | "all"
  >("all")
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)
  const [isPending, setIsPending] = useState<number | null>(null)
  const [expandedClasses, setExpandedClasses] = useState<
    Record<string, boolean>
  >({})
  const [filterTypeId, setFilterTypeId] = useState<number | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: number
    name: string
  } | null>(null)
  const [isWADialogOpen, setIsWADialogOpen] = useState(false)
  const [waGroups, setWAGroups] = useState<{ name: string; jid: string }[]>([])
  const [fetchingGroups, setFetchingGroups] = useState(false)
  const [isSendingWA, setIsSendingWA] = useState(false)
  const [isSendingToWalikelas, setIsSendingToWalikelas] = useState(false)
  const [isSendingWAClass, setIsSendingWAClass] = useState<string | null>(null)
  const [isPinDialogOpen, setIsPinDialogOpen] = useState(false)
  const [pinInput, setPinInput] = useState("")
  const [pinError, setPinError] = useState("")
  const [pinPendingAction, setPinPendingAction] = useState<
    "group" | "walikelas" | "walikelas-class" | null
  >(null)
  const [pinPendingClass, setPinPendingClass] = useState<string | null>(null)
  const REKAP_PIN = process.env.NEXT_PUBLIC_REKAP_PIN || "123456"

  function handlePinSubmit() {
    if (pinInput !== REKAP_PIN) {
      setPinError("PIN salah, coba lagi")
      return
    }
    setPinError("")
    setPinInput("")
    setIsPinDialogOpen(false)
    if (pinPendingAction === "group") {
      setIsWADialogOpen(true)
      fetchWAGroups()
    } else if (pinPendingAction === "walikelas") {
      handleSendToWalikelas()
    } else if (pinPendingAction === "walikelas-class" && pinPendingClass) {
      handleSendToWalikelasClass(pinPendingClass)
    }
    setPinPendingAction(null)
    setPinPendingClass(null)
  }

  const loadData = async () => {
    try {
      const [sRes, vRes, cRes, rRes] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/violation-types"),
        fetch("/api/classrooms"),
        fetch("/api/violations?date=" + getJakartaDate()),
      ])
      if (sRes.ok) setStudents(await sRes.json())
      if (vRes.ok) setViolationTypes(await vRes.json())
      if (cRes.ok) setClassrooms(await cRes.json())
      if (rRes.ok) setTodayRecap(await rRes.json())
    } catch {
      // silent catch
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((c) => [c.id, c.name])),
    [classrooms]
  )

  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  )

  const filteredStudents = useMemo(() => {
    let list = students
    if (selectedClassroomId !== "all") {
      list = list.filter(
        (s) => Number(s.classroom_id) === Number(selectedClassroomId)
      )
    }
    if (search.length >= 2) {
      const q = search.toLowerCase()
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.nis?.toLowerCase().includes(q)
      )
    } else if (selectedClassroomId === "all") {
      return []
    }
    return list.slice(0, 50)
  }, [students, search, selectedClassroomId])

  const quickTypes = useMemo(() => {
    const targets = ["berhias", "seragam", "terlambat"]
    return targets
      .map((t) => violationTypes.find((v) => v.name.toLowerCase().includes(t)))
      .filter(Boolean) as ViolationType[]
  }, [violationTypes])

  const groupedRecap = useMemo(() => {
    const groups: Record<string, RecapEntry[]> = {}
    const filterType = filterTypeId
      ? quickTypes.find((t) => t.id === filterTypeId)
      : null
    const filterKeyword = filterType?.name.toLowerCase().split(" ")[0] || null

    for (const v of todayRecap) {
      if (filterKeyword) {
        const matches =
          v.violation_type_id === filterTypeId ||
          v.violation_name?.toLowerCase().includes(filterKeyword)
        if (!matches) continue
      }
      const cls = v.classroom || "Lainnya"
      if (!groups[cls]) groups[cls] = []
      groups[cls].push(v)
    }
    return Object.fromEntries(
      Object.entries(groups).sort(([a], [b]) =>
        a.localeCompare(b, undefined, { numeric: true })
      )
    )
  }, [todayRecap, filterTypeId, quickTypes])

  const violationSummary = useMemo(() => {
    const result = new Map<number, number>()
    for (const qt of quickTypes) {
      const keyword = qt.name.toLowerCase().split(" ")[0]
      let count = 0
      for (const v of todayRecap) {
        if (
          v.violation_name?.toLowerCase().includes(keyword) ||
          v.violation_type_id === qt.id
        ) {
          count++
        }
      }
      result.set(qt.id, count)
    }
    return result
  }, [todayRecap, quickTypes])

  const lateRecap = useMemo(
    () =>
      todayRecap.filter((v) =>
        v.violation_name?.toLowerCase().includes("terlambat")
      ),
    [todayRecap]
  )

  function formatWAMessage() {
    const dateStr = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date())

    let message = `*REKAP SISWA TERLAMBAT*\n_${dateStr}_\n\n`

    if (lateRecap.length === 0) {
      message += "Tidak ada siswa terlambat hari ini."
    } else {
      const groups: Record<string, RecapEntry[]> = {}
      for (const v of lateRecap) {
        const cls = v.classroom || "Lainnya"
        if (!groups[cls]) groups[cls] = []
        groups[cls].push(v)
      }
      Object.entries(groups)
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
        .forEach(([cls, list]) => {
          message += `*Kelas: ${cls}*\n`
          list.forEach((v, i) => {
            message += `${i + 1}. ${v.student_name} (*Terlambat*)\n`
          })
          message += "\n"
        })
    }

    message += `_Dicatat via Piket OSIS Digital_`
    return message
  }

  async function fetchWAGroups() {
    setFetchingGroups(true)
    try {
      const res = await fetch("/api/whatsapp-settings/groups")
      if (res.ok) setWAGroups(await res.json())
    } catch {
      toast.error("Gagal memuat grup WhatsApp")
    } finally {
      setFetchingGroups(false)
    }
  }

  async function handleSendWA(target: string) {
    setIsSendingWA(true)
    try {
      const res = await fetch("/api/piket-wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, message: formatWAMessage() }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      toast.success("Rekap berhasil dikirim via WhatsApp")
      setIsWADialogOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim")
    } finally {
      setIsSendingWA(false)
    }
  }

  async function handleSendToWalikelas() {
    if (lateRecap.length === 0) {
      toast.success("Tidak ada siswa terlambat hari ini")
      return
    }

    setIsSendingToWalikelas(true)
    try {
      const byClass: Record<
        string,
        { students: string[]; wa_group_id: string | null }
      > = {}
      for (const v of lateRecap) {
        const cls = v.classroom || "Lainnya"
        if (!byClass[cls]) {
          const classroom = classrooms.find((c) => c.name === cls)
          byClass[cls] = {
            students: [],
            wa_group_id: classroom?.wa_group_id || null,
          }
        }
        byClass[cls].students.push(v.student_name)
      }

      const dateStr = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date())

      let sent = 0
      let skipped = 0
      let failed = 0
      let lastError = ""

      for (const [cls, data] of Object.entries(byClass)) {
        if (!data.wa_group_id || data.wa_group_id.endsWith("@g.us")) {
          skipped++
          continue
        }
        const message =
          `🚨 LAPORAN SISWA TERLAMBAT\n` +
          `🏫 Kelas: ${cls}\n` +
          `📅 Tanggal: ${dateStr}\n\n` +
          `Berikut adalah daftar siswa yang terlambat hari ini:\n\n` +
          data.students
            .map((name, i) => `${i + 1}. ${name.toUpperCase()}`)
            .join("\n") +
          `\n\nMohon Bapak/Ibu Guru Walikelas untuk menjemputnya di gerbang sekolah. Haturnuhun\n\n` +
          `Pesan otomatis PIKET OSIS`

        try {
          const res = await fetch("/api/piket-wa", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ target: data.wa_group_id, message }),
          })
          if (res.ok) {
            sent++
          } else {
            failed++
            const errData = await res.json().catch(() => null)
            lastError = errData?.error || `HTTP ${res.status}`
          }
        } catch (e) {
          failed++
          lastError = e instanceof Error ? e.message : "Kesalahan jaringan"
        }
      }

      if (sent > 0) {
        toast.success(`Berhasil kirim ke ${sent} walikelas`, {
          description:
            skipped > 0 || failed > 0
              ? `${skipped} kelas dilewati, ${failed} gagal`
              : undefined,
        })
      } else if (failed > 0) {
        toast.error("Gagal mengirim rekap ke walikelas", {
          description:
            lastError || "Pastikan gateway WhatsApp aktif dan terhubung",
        })
      } else if (skipped > 0) {
        toast.error("Semua kelas belum punya nomor WA walikelas")
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengirim")
    } finally {
      setIsSendingToWalikelas(false)
    }
  }

  async function handleSendToWalikelasClass(className: string) {
    const classRecap = todayRecap.filter(
      (v) => (v.classroom || "Lainnya") === className
    )
    if (classRecap.length === 0) {
      toast.success(`Tidak ada siswa terlambat di kelas ${className}`)
      return
    }

    const classroom = classrooms.find((c) => c.name === className)
    const waGroupId = classroom?.wa_group_id

    if (!waGroupId || waGroupId.endsWith("@g.us")) {
      toast.error(`Kelas ${className} belum punya nomor WA walikelas`)
      return
    }

    setIsSendingWAClass(className)
    try {
      const dateStr = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date())

      const studentNames = classRecap.map((v) => v.student_name)

      const message =
        `🚨 LAPORAN SISWA TERLAMBAT\n` +
        `🏫 Kelas: ${className}\n` +
        `📅 Tanggal: ${dateStr}\n\n` +
        `Berikut adalah daftar siswa yang terlambat hari ini:\n\n` +
        studentNames
          .map((name, i) => `${i + 1}. ${name.toUpperCase()}`)
          .join("\n") +
        `\n\nMohon Bapak/Ibu Guru Walikelas untuk menjemputnya di gerbang sekolah. Haturnuhun\n\n` +
        `Pesan otomatis PIKET OSIS`

      const res = await fetch("/api/piket-wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: waGroupId, message }),
      })

      if (res.ok) {
        toast.success(`Terkirim ke walikelas ${className}`)
      } else {
        const errData = await res.json().catch(() => null)
        toast.error(errData?.error || `Gagal kirim ke walikelas ${className}`)
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Gagal kirim ke ${className}`
      )
    } finally {
      setIsSendingWAClass(null)
    }
  }

  async function handleLogViolation(violationTypeId: number) {
    if (!selectedStudent) return
    setIsPending(violationTypeId)

    try {
      const res = await fetch("/api/violations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_ids: [selectedStudent.id],
          violation_type_id: violationTypeId,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      if (data.inserted === 0) {
        toast.error("Sudah tercatat", {
          description: `${selectedStudent.name} sudah dicatat untuk pelanggaran ini hari ini`,
        })
        setSelectedStudent(null)
        setSearch("")
        return
      }

      const vType = violationTypes.find((t) => t.id === violationTypeId)
      toast.success(`Dicatat: ${vType?.name}`, {
        description: selectedStudent.name,
      })

      const studentId = selectedStudent.id
      const pointsToAdd = vType?.points ?? 0
      const isLate = Boolean(vType?.name?.toLowerCase().includes("terlambat"))

      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentId
            ? {
                ...s,
                late_count: isLate ? (s.late_count ?? 0) + 1 : s.late_count,
                total_points: (s.total_points ?? 0) + pointsToAdd,
              }
            : s
        )
      )

      setSelectedStudent(null)
      setSearch("")

      const rRes = await fetch("/api/violations?date=" + getJakartaDate())
      if (rRes.ok) setTodayRecap(await rRes.json())
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setIsPending(null)
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    try {
      const res = await fetch("/api/violations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteConfirm.id }),
      })
      if (!res.ok) throw new Error("Gagal menghapus")
      toast.success("Pelanggaran dibatalkan")
      setTodayRecap((prev) => prev.filter((v) => v.id !== deleteConfirm.id))
      setDeleteConfirm(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus")
    }
  }

  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date())

  if (isLoading) {
    return (
      <main
        className={cn(
          "flex items-center justify-center bg-muted/40",
          embedded ? "min-h-0 flex-1" : "min-h-svh"
        )}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="size-9 animate-spin rounded-full border-3 border-primary/20 border-t-primary" />
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Memuat Modul Piket OSIS…
          </p>
        </div>
      </main>
    )
  }

  return (
    <main
      className={cn(
        "font-sans text-foreground",
        embedded ? "min-h-0 flex-1 bg-background" : "min-h-svh bg-muted/30"
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-[440px] flex-col bg-background",
          embedded
            ? "min-h-0 flex-1 pb-6"
            : "min-h-svh pb-24 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10"
        )}
      >
        {/* Visual Hero Banner with Glassmorphic Elements */}
        <div
          className={cn(
            "relative overflow-hidden bg-gradient-to-br from-primary via-primary/95 to-primary/80 px-5 pt-5 pb-8 text-primary-foreground shadow-lg",
            embedded
              ? "rounded-b-[2rem]"
              : "rounded-b-[2rem] sm:rounded-t-[2.5rem]"
          )}
        >
          {/* Decorative Glowing Orbs */}
          <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 size-40 rounded-full bg-black/10 blur-xl" />

          {/* Top Bar Header */}
          <div className="relative mb-4 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 shadow-xs backdrop-blur-md">
              <Image
                src="/logo.png"
                alt=""
                width={18}
                height={18}
                className="size-4.5 object-contain"
              />
              <span className="text-[11px] font-bold tracking-tight text-white">
                {SCHOOL_INFO.name}
              </span>
            </div>

            {/* Quick Action Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Menu Opsi WA"
                  className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white shadow-xs backdrop-blur-md transition hover:bg-white/25 active:scale-95"
                >
                  <MoreVerticalIcon className="size-4.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 rounded-sm p-1.5 shadow-xl"
              >
                <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                  Kirim Rekap WhatsApp
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    setPinPendingAction("group")
                    setPinInput("")
                    setPinError("")
                    setIsPinDialogOpen(true)
                  }}
                  className="flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-xs font-semibold"
                >
                  <div className="flex size-7 items-center justify-center rounded-sm bg-emerald-500/10 text-emerald-600">
                    <SendIcon className="size-3.5" />
                  </div>
                  <span>Kirim ke Grup WA</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={isSendingToWalikelas}
                  onClick={() => {
                    setPinPendingAction("walikelas")
                    setPinInput("")
                    setPinError("")
                    setIsPinDialogOpen(true)
                  }}
                  className="flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-xs font-semibold"
                >
                  <div className="flex size-7 items-center justify-center rounded-sm bg-blue-500/10 text-blue-600">
                    {isSendingToWalikelas ? (
                      <Loader2Icon className="size-3.5 animate-spin" />
                    ) : (
                      <SendIcon className="size-3.5" />
                    )}
                  </div>
                  <span>Kirim ke Walikelas</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Main Hero Header Title */}
          <div className="relative flex items-end justify-between gap-3 pt-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase opacity-90">
                <ShieldAlertIcon className="size-4 text-emerald-300" />
                <span>Piket OSIS Digital</span>
              </div>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {selectedStudent
                  ? "Pilih Pelanggaran"
                  : activeTab === "home" || embedded
                    ? "Catat Pelanggaran"
                    : "Rekap Pelanggaran"}
              </h1>
              <p className="mt-1 text-[11px] font-medium text-white/80">
                {todayLabel}
              </p>
            </div>

            {/* Quick Stat Pill */}
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 rounded-sm border border-white/20 bg-white/15 px-3 py-2 text-center shadow-xs backdrop-blur-md">
                <span className="text-2xl leading-none font-black text-white tabular-nums">
                  {todayRecap.length}
                </span>
                <span className="text-[10px] font-bold tracking-wider text-white/80 uppercase">
                  Siswa
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Selector when embedded */}
        {embedded && (
          <div className="px-5 pt-3">
            <div className="flex rounded-sm bg-muted/60 p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("home")
                  setSelectedStudent(null)
                }}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-sm py-2 text-xs font-bold transition-all",
                  activeTab === "home"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ClipboardCheckIcon className="size-4" />
                <span>Input Pelanggaran</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("rekap")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-sm py-2 text-xs font-bold transition-all",
                  activeTab === "rekap"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ClockIcon className="size-4" />
                <span>Rekap Hari Ini ({todayRecap.length})</span>
              </button>
            </div>
          </div>
        )}

        {/* Body Content Container */}
        <div className="flex-1 px-5 pt-4">
          {activeTab === "home" ? (
            <div className="flex flex-col gap-4">
              {!selectedStudent ? (
                <>
                  {/* Search and Class Filter Bar */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Cari nama atau NIS siswa..."
                        autoFocus={!embedded}
                        className="h-11 w-full rounded-sm border border-border/80 bg-card pr-9 pl-10 text-xs font-semibold shadow-xs transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                      {search ? (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          aria-label="Bersihkan pencarian"
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      ) : null}
                    </div>

                    <div className="relative">
                      <select
                        value={selectedClassroomId}
                        onChange={(e) =>
                          setSelectedClassroomId(
                            e.target.value === "all"
                              ? "all"
                              : Number(e.target.value)
                          )
                        }
                        className="h-11 max-w-[130px] appearance-none rounded-sm border border-border/80 bg-card pr-7 pl-3 text-xs font-bold shadow-xs transition focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      >
                        <option value="all">Semua Kelas</option>
                        {classrooms.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    </div>
                  </div>

                  {/* Student Search Results */}
                  {filteredStudents.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-1">
                        <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                          Ditemukan {filteredStudents.length} Siswa
                        </p>
                        <span className="text-[10px] text-muted-foreground">
                          Klik untuk pilih
                        </span>
                      </div>
                      <ul className="flex flex-col gap-2">
                        {filteredStudents.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudent(s)
                                setSearch("")
                              }}
                              className="group flex w-full items-center gap-3 rounded-sm border border-border/60 bg-card p-3 text-left shadow-xs transition hover:border-primary/50 hover:bg-accent/40 hover:shadow-md active:scale-[0.98]"
                            >
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-primary/10 text-xs font-extrabold text-primary transition-transform group-hover:scale-105">
                                {s.name
                                  .split(" ")
                                  .slice(0, 2)
                                  .map((w) => w[0])
                                  .join("")
                                  .toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold tracking-tight text-foreground group-hover:text-primary">
                                  {s.name}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <Badge className="rounded-sm bg-muted px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
                                    {s.classroom_id
                                      ? classroomMap.get(s.classroom_id)
                                      : "Tanpa Kelas"}
                                  </Badge>
                                  <span className="text-[10px] font-medium text-muted-foreground">
                                    NIS: {s.nis || "-"}
                                  </span>
                                  {showStats && (s.late_count ?? 0) > 0 && (
                                    <Badge className="rounded-sm border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-700 dark:text-amber-400">
                                      {s.late_count}x Terlambat
                                    </Badge>
                                  )}
                                  {showStats && (s.total_points ?? 0) > 0 && (
                                    <Badge className="rounded-sm border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-700 dark:text-rose-400">
                                      {s.total_points} Poin
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : search.length >= 2 ? (
                    <div className="flex flex-col items-center gap-2 py-10 text-center">
                      <div className="flex size-12 items-center justify-center rounded-sm bg-muted text-muted-foreground">
                        <SearchIcon className="size-5" />
                      </div>
                      <p className="text-xs font-extrabold">
                        Siswa tidak ditemukan
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Pastikan ejaan nama atau NIS sudah benar
                      </p>
                    </div>
                  ) : selectedClassroomId === "all" ? (
                    <div className="flex flex-col items-center gap-3 rounded-sm border border-dashed border-border/80 bg-card/50 px-4 py-8 text-center">
                      <div className="flex size-12 items-center justify-center rounded-sm bg-primary/10 text-primary">
                        <SearchIcon className="size-5" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold">
                          Pencarian Siswa
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Ketik nama/NIS di atas atau filter kelas untuk
                          mencatat pelanggaran.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-8 text-center">
                      <p className="text-xs font-semibold text-muted-foreground">
                        Tidak ada siswa di kelas ini
                      </p>
                    </div>
                  )}
                </>
              ) : (
                /* Selected Student Form UI */
                <div className="flex flex-col gap-4">
                  {/* Selected Student Card */}
                  <div className="relative overflow-hidden rounded-sm border border-primary/30 bg-card p-4 shadow-md ring-2 ring-primary/10">
                    <div className="pointer-events-none absolute -top-8 -right-8 size-28 rounded-full bg-primary/5" />
                    <div className="relative flex items-center gap-3">
                      <div className="flex size-12 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground shadow-xs">
                        <span className="text-sm font-black">
                          {selectedStudent.name
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black tracking-tight text-foreground">
                          {selectedStudent.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge className="rounded-sm border border-primary/20 bg-primary/15 px-1.5 py-0.5 text-[9px] font-extrabold text-primary">
                            {selectedStudent.classroom_id
                              ? classroomMap.get(selectedStudent.classroom_id)
                              : "Tanpa Kelas"}
                          </Badge>
                          <span className="text-[10px] font-medium text-muted-foreground">
                            NIS: {selectedStudent.nis || "-"}
                          </span>
                          {showStats && (
                            <>
                              <Badge className="rounded-sm border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-700 dark:text-amber-400">
                                {selectedStudent.late_count ?? 0}x Terlambat
                              </Badge>
                              <Badge className="rounded-sm border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-700 dark:text-rose-400">
                                {selectedStudent.total_points ?? 0} Poin Total
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setSelectedStudent(null)}
                      >
                        <XIcon className="size-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Violation Options Grid */}
                  <div className="flex items-center justify-between px-1">
                    <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                      Pilih Jenis Pelanggaran
                    </p>
                    <span className="text-[10px] text-muted-foreground">
                      Tap untuk simpan
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {quickTypes.map((type) => {
                      const loading = isPending === type.id
                      const nameLower = type.name.toLowerCase()
                      const style = nameLower.includes("berhias")
                        ? {
                            icon: SparklesIcon,
                            iconBg:
                              "bg-pink-500/10 text-pink-600 dark:text-pink-400",
                            border: "hover:border-pink-500/40",
                          }
                        : nameLower.includes("seragam")
                          ? {
                              icon: ShirtIcon,
                              iconBg:
                                "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                              border: "hover:border-blue-500/40",
                            }
                          : {
                              icon: ClockIcon,
                              iconBg:
                                "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                              border: "hover:border-amber-500/40",
                            }
                      const Icon = style.icon
                      return (
                        <button
                          key={type.id}
                          type="button"
                          disabled={isPending !== null}
                          onClick={() => handleLogViolation(type.id)}
                          className={cn(
                            "group flex items-center gap-3.5 rounded-sm border border-border/70 bg-card p-3.5 text-left shadow-xs transition hover:shadow-md active:scale-[0.98] disabled:opacity-50",
                            style.border
                          )}
                        >
                          <div
                            className={cn(
                              "flex size-11 shrink-0 items-center justify-center rounded-sm transition-transform group-hover:scale-110",
                              style.iconBg
                            )}
                          >
                            {loading ? (
                              <Loader2Icon className="size-5 animate-spin" />
                            ) : (
                              <Icon className="size-5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-black tracking-tight text-foreground group-hover:text-primary">
                              {type.name}
                            </p>
                            {type.category_name && (
                              <p className="text-[10px] font-medium text-muted-foreground">
                                {type.category_name}
                              </p>
                            )}
                          </div>
                          <Badge className="shrink-0 rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-black text-rose-600 tabular-nums dark:text-rose-400">
                            +{type.points} Poin
                          </Badge>
                        </button>
                      )
                    })}
                  </div>

                  <Button
                    variant="outline"
                    className="mx-auto mt-2 h-9 rounded-full px-5 text-[11px] font-bold text-muted-foreground"
                    onClick={() => setSelectedStudent(null)}
                  >
                    <XIcon className="mr-1.5 size-3.5" />
                    Pilih Siswa Lain
                  </Button>
                </div>
              )}
            </div>
          ) : (
            /* Rekap Tab UI */
            <div className="flex flex-col gap-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-3 gap-2">
                {quickTypes.map((type) => {
                  const isActive = filterTypeId === type.id
                  const nameLower = type.name.toLowerCase()
                  const style = nameLower.includes("berhias")
                    ? {
                        icon: SparklesIcon,
                        iconBg:
                          "bg-pink-500/10 text-pink-600 dark:text-pink-400",
                        activeBorder:
                          "border-pink-500/50 ring-2 ring-pink-500/20 bg-pink-500/5",
                        label: "Berhias",
                        valueColor: "text-pink-600 dark:text-pink-400",
                      }
                    : nameLower.includes("seragam")
                      ? {
                          icon: ShirtIcon,
                          iconBg:
                            "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                          activeBorder:
                            "border-blue-500/50 ring-2 ring-blue-500/20 bg-blue-500/5",
                          label: "Seragam",
                          valueColor: "text-blue-600 dark:text-blue-400",
                        }
                      : {
                          icon: ClockIcon,
                          iconBg:
                            "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                          activeBorder:
                            "border-amber-500/50 ring-2 ring-amber-500/20 bg-amber-500/5",
                          label: "Terlambat",
                          valueColor: "text-amber-600 dark:text-amber-400",
                        }
                  const Icon = style.icon
                  const count = violationSummary.get(type.id) || 0

                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          setFilterTypeId(null)
                          setExpandedClasses({})
                        } else {
                          setFilterTypeId(type.id)
                          const expanded: Record<string, boolean> = {}
                          for (const v of todayRecap) {
                            if (v.violation_type_id === type.id) {
                              expanded[v.classroom || "Lainnya"] = true
                            }
                          }
                          setExpandedClasses(expanded)
                        }
                      }}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-sm border border-border/70 bg-card p-3 text-center shadow-xs transition active:scale-[0.98]",
                        isActive
                          ? style.activeBorder
                          : "hover:border-border hover:shadow-md"
                      )}
                    >
                      <div
                        className={cn(
                          "flex size-8 items-center justify-center rounded-sm",
                          style.iconBg
                        )}
                      >
                        <Icon className="size-4" />
                      </div>
                      <p
                        className={cn(
                          "text-xl leading-tight font-black tabular-nums",
                          style.valueColor
                        )}
                      >
                        {count}
                      </p>
                      <p className="text-[9px] font-extrabold tracking-wider text-muted-foreground uppercase">
                        {style.label}
                      </p>
                    </button>
                  )
                })}
              </div>

              {/* Grouped List by Class */}
              {Object.keys(groupedRecap).length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-sm border border-dashed border-border/70 bg-card/50 py-12 text-center">
                  <div className="flex size-14 items-center justify-center rounded-sm bg-emerald-500/10 text-emerald-600">
                    <CheckCircle2Icon className="size-6" />
                  </div>
                  <p className="text-xs font-extrabold">
                    Tidak Ada Pelanggaran
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Semua siswa tertib hari ini 🎉
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                      Rekap Per Kelas ({Object.keys(groupedRecap).length} Kelas)
                    </p>
                    {filterTypeId && (
                      <button
                        type="button"
                        onClick={() => setFilterTypeId(null)}
                        className="text-[10px] font-bold text-primary hover:underline"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>

                  {Object.entries(groupedRecap).map(([className, entries]) => (
                    <div
                      key={className}
                      className="overflow-hidden rounded-sm border border-border/70 bg-card shadow-xs transition hover:border-border"
                    >
                      <div className="flex items-stretch">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedClasses((prev) => ({
                              ...prev,
                              [className]: !prev[className],
                            }))
                          }
                          className="flex flex-1 items-center justify-between px-4 py-3 text-left transition hover:bg-muted/30"
                        >
                          <div className="flex items-center gap-2.5">
                            <p className="text-xs font-black tracking-tight text-foreground">
                              {className}
                            </p>
                            <Badge className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold text-rose-600 dark:text-rose-400">
                              {entries.length} Catatan
                            </Badge>
                          </div>
                          {expandedClasses[className] ? (
                            <ChevronDownIcon className="size-4 text-muted-foreground" />
                          ) : (
                            <ChevronRightIcon className="size-4 text-muted-foreground" />
                          )}
                        </button>
                        {lateRecap.some(
                          (v) => (v.classroom || "Lainnya") === className
                        ) && (
                          <button
                            type="button"
                            disabled={isSendingWAClass === className}
                            onClick={(e) => {
                              e.stopPropagation()
                              setPinPendingAction("walikelas-class")
                              setPinPendingClass(className)
                              setPinInput("")
                              setPinError("")
                              setIsPinDialogOpen(true)
                            }}
                            className="flex items-center gap-1 border-l border-border/60 px-3 text-[10px] font-bold text-blue-600 transition hover:bg-blue-500/10 disabled:opacity-50"
                            title={`Kirim rekap terlambat kelas ${className} ke walikelas`}
                          >
                            {isSendingWAClass === className ? (
                              <Loader2Icon className="size-3.5 animate-spin" />
                            ) : (
                              <SendIcon className="size-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {expandedClasses[className] && (
                        <ul className="divide-y divide-border/60 border-t border-border/60 bg-muted/20">
                          {entries.map((v) => (
                            <li
                              key={v.id}
                              className="flex items-center justify-between gap-3 px-4 py-2.5 transition hover:bg-muted/40"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate text-xs font-bold text-foreground">
                                    {v.student_name}
                                  </p>
                                  {showStats &&
                                    (() => {
                                      const st = studentMap.get(v.student_id)
                                      const lateCount = st?.late_count ?? 0
                                      const totalPoints = st?.total_points ?? 0
                                      return (
                                        <>
                                          {lateCount > 0 && (
                                            <Badge className="rounded-sm border border-amber-500/30 bg-amber-500/15 px-1.5 py-0 text-[9px] font-bold text-amber-700 dark:text-amber-400">
                                              {lateCount}x Terlambat
                                            </Badge>
                                          )}
                                          {totalPoints > 0 && (
                                            <Badge className="rounded-sm border border-rose-500/30 bg-rose-500/15 px-1.5 py-0 text-[9px] font-bold text-rose-700 dark:text-rose-400">
                                              {totalPoints} Poin
                                            </Badge>
                                          )}
                                        </>
                                      )
                                    })()}
                                </div>
                                <p className="mt-0.5 text-[10px] font-medium text-muted-foreground">
                                  {v.violation_name} ·{" "}
                                  <span className="font-bold text-rose-600 dark:text-rose-400">
                                    +{v.points} Poin
                                  </span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirm({
                                    id: v.id,
                                    name: v.student_name,
                                  })
                                }
                                aria-label={`Hapus ${v.student_name}`}
                                className="flex size-7 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-rose-500/10 hover:text-rose-600"
                              >
                                <Trash2Icon className="size-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Floating Navigation for Standalone Mobile mode */}
        {!embedded && (
          <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[440px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <div className="flex w-full items-center gap-1.5 rounded-full border border-border/80 bg-card/90 p-1.5 shadow-xl shadow-foreground/10 backdrop-blur-md">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("home")
                  setSelectedStudent(null)
                }}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-black transition-all",
                  activeTab === "home"
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ClipboardCheckIcon className="size-4" />
                <span>Piket</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("rekap")}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-black transition-all",
                  activeTab === "rekap"
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ClockIcon className="size-4" />
                <span>Rekap ({todayRecap.length})</span>
              </button>
            </div>
          </nav>
        )}

        {/* Delete Confirmation Alert */}
        <AlertDialog
          open={!!deleteConfirm}
          onOpenChange={(open) => !open && setDeleteConfirm(null)}
        >
          <AlertDialogContent className="max-w-[340px] rounded-sm">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-extrabold">
                Batalkan Catatan
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs">
                Hapus catatan pelanggaran untuk{" "}
                <strong className="text-foreground">
                  {deleteConfirm?.name}
                </strong>
                ?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-0">
              <AlertDialogCancel className="h-9 rounded-sm text-xs font-bold">
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="text-destructive-foreground h-9 rounded-sm bg-destructive text-xs font-bold hover:bg-destructive/90"
              >
                Hapus Catatan
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* PIN Verification Dialog */}
        <Dialog open={isPinDialogOpen} onOpenChange={setIsPinDialogOpen}>
          <DialogContent className="max-w-[320px] rounded-sm p-5">
            <DialogHeader className="items-center text-center">
              <div className="flex size-11 items-center justify-center rounded-sm bg-primary/10 text-primary">
                <LockIcon className="size-5" />
              </div>
              <DialogTitle className="mt-2 text-base font-extrabold">
                Verifikasi PIN
              </DialogTitle>
              <DialogDescription className="text-xs">
                Masukkan PIN petugas piket untuk melanjutkan pengiriman rekap.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handlePinSubmit()
              }}
              className="space-y-4 pt-2"
            >
              <div>
                <Input
                  type="password"
                  inputMode="numeric"
                  placeholder="• • • • • •"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value)
                    setPinError("")
                  }}
                  autoFocus
                  className="h-11 text-center text-xl font-bold tracking-widest"
                />
                {pinError && (
                  <p className="mt-1.5 text-center text-xs font-semibold text-destructive">
                    {pinError}
                  </p>
                )}
              </div>
              <DialogFooter className="flex-row gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsPinDialogOpen(false)
                    setPinInput("")
                    setPinError("")
                    setPinPendingAction(null)
                    setPinPendingClass(null)
                  }}
                  className="h-10 flex-1 rounded-sm text-xs font-bold"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={!pinInput}
                  className="h-10 flex-1 rounded-sm text-xs font-bold"
                >
                  Verifikasi
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* WA Groups Selector Dialog */}
        <Dialog open={isWADialogOpen} onOpenChange={setIsWADialogOpen}>
          <DialogContent className="max-w-[360px] rounded-sm p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold">
                Pilih Grup WhatsApp
              </DialogTitle>
              <DialogDescription className="text-xs">
                Pilih grup WhatsApp sekolah untuk mengirim rekap keterlambatan.
              </DialogDescription>
            </DialogHeader>
            {fetchingGroups ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-6 animate-spin text-primary" />
              </div>
            ) : waGroups.length === 0 ? (
              <div className="py-6 text-center text-xs font-medium text-muted-foreground">
                Tidak ada grup WhatsApp terhubung.
              </div>
            ) : (
              <ul className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {waGroups.map((group) => (
                  <li key={group.jid}>
                    <button
                      type="button"
                      disabled={isSendingWA}
                      onClick={() => handleSendWA(group.jid)}
                      className="flex w-full items-center gap-3 rounded-sm border border-border/70 p-3 text-left transition hover:bg-accent active:scale-[0.98] disabled:opacity-50"
                    >
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-emerald-500/10 text-emerald-600">
                        <SendIcon className="size-4" />
                      </div>
                      <p className="min-w-0 flex-1 truncate text-xs font-bold text-foreground">
                        {group.name}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </main>
  )
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}
