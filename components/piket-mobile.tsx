"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  Loader2Icon,
  LockIcon,
  MoreVerticalIcon,
  SearchIcon,
  SendIcon,
  ShieldAlertIcon,
  ShirtIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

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

const STAT_KEYWORDS = ["berhias", "seragam", "terlambat"] as const

// Keyword statistik: ambil kata kunci jenis (berhias/seragam/terlambat)
// dari nama tipe, bukan kata pertama nama ("Siswa ...") yang terlalu umum.
function statKeywordOf(name: string) {
  const lower = name.toLowerCase()
  return STAT_KEYWORDS.find((k) => lower.includes(k)) ?? lower.split(" ")[0]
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
    const targets = ["berhias", "seragam", "terlambat", "atribut lengkap"]
    return targets
      .map((t) => violationTypes.find((v) => v.name.toLowerCase().includes(t)))
      .filter(Boolean) as ViolationType[]
  }, [violationTypes])

  // Statistik tampil 3 kartu (Berhias, Seragam, Terlambat);
  // pelanggaran "atribut lengkap" dihitung ke dalam Seragam.
  const statsTypes = useMemo(
    () => quickTypes.filter((t) => !t.name.toLowerCase().includes("atribut")),
    [quickTypes]
  )
  const atributTypeId = useMemo(
    () =>
      quickTypes.find((t) => t.name.toLowerCase().includes("atribut"))?.id ??
      null,
    [quickTypes]
  )

  const groupedRecap = useMemo(() => {
    const groups: Record<string, RecapEntry[]> = {}
    const filterType = filterTypeId
      ? quickTypes.find((t) => t.id === filterTypeId)
      : null
    const filterKeyword = filterType ? statKeywordOf(filterType.name) : null
    const includeAtribut = Boolean(
      filterType?.name.toLowerCase().includes("seragam") && atributTypeId
    )

    for (const v of todayRecap) {
      if (filterKeyword) {
        const matches =
          v.violation_type_id === filterTypeId ||
          v.violation_name?.toLowerCase().includes(filterKeyword) ||
          (includeAtribut && v.violation_type_id === atributTypeId)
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
  }, [todayRecap, filterTypeId, quickTypes, atributTypeId])

  const violationSummary = useMemo(() => {
    const result = new Map<number, number>()
    for (const qt of statsTypes) {
      const keyword = statKeywordOf(qt.name)
      const includeAtribut = Boolean(
        qt.name.toLowerCase().includes("seragam") && atributTypeId
      )
      let count = 0
      for (const v of todayRecap) {
        if (
          v.violation_name?.toLowerCase().includes(keyword) ||
          v.violation_type_id === qt.id ||
          (includeAtribut && v.violation_type_id === atributTypeId)
        ) {
          count++
        }
      }
      result.set(qt.id, count)
    }
    return result
  }, [todayRecap, statsTypes, atributTypeId])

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
    const classRecap = lateRecap.filter(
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
            : "min-h-svh pb-24 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-3xl sm:border"
        )}
      >
        {/* Topbar gaya Mockup A */}
        <div className="flex flex-col gap-3.5 px-4 pt-4">
          <header className="flex items-center justify-between gap-3">
            <span className="a-ico a-ico-amber shrink-0">
              <ShieldAlertIcon className="size-4" />
            </span>
            <p className="text-[15px] font-bold tracking-tight text-foreground">
              Piket OSIS
            </p>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Menu Opsi WA"
                  className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <MoreVerticalIcon className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 rounded-xl p-1.5"
              >
                <DropdownMenuLabel className="a-lbl px-2.5 py-1.5">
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
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold"
                >
                  <span className="a-ico a-ico-teal size-7 rounded-lg">
                    <SendIcon className="size-3.5" />
                  </span>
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
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold"
                >
                  <span className="a-ico a-ico-blue size-7 rounded-lg">
                    {isSendingToWalikelas ? (
                      <Loader2Icon className="size-3.5 animate-spin" />
                    ) : (
                      <SendIcon className="size-3.5" />
                    )}
                  </span>
                  <span>Kirim ke Walikelas</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>

          {/* Kartu ringkas hari ini */}
          <section className="a-card">
            <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-3.5">
              <div className="min-w-0">
                <p className="a-lbl">
                  {selectedStudent
                    ? "Pilih Pelanggaran"
                    : activeTab === "home" || embedded
                      ? "Catat Pelanggaran"
                      : "Rekap Pelanggaran"}
                </p>
                <p className="mt-1.5 text-[17px] font-bold tracking-tight text-foreground">
                  {SCHOOL_INFO.name}
                </p>
                <p className="mt-1 text-[11.5px] font-medium text-muted-foreground">
                  {todayLabel}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="a-lbl">Tercatat</p>
                <p className="a-num mt-1.5 text-[30px] text-foreground">
                  {todayRecap.length}
                </p>
                <p className="a-bar-key mt-0.5">Siswa</p>
              </div>
            </div>
          </section>

          {/* Tab Selector when embedded */}
          {embedded && (
            <div className="a-seg grid-cols-2" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "home"}
                data-active={activeTab === "home"}
                onClick={() => {
                  setActiveTab("home")
                  setSelectedStudent(null)
                }}
                className="a-seg-btn"
              >
                <span>Input Pelanggaran</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "rekap"}
                data-active={activeTab === "rekap"}
                onClick={() => setActiveTab("rekap")}
                className="a-seg-btn"
              >
                <span>Rekap Hari Ini</span>
                <span>{todayRecap.length}</span>
              </button>
            </div>
          )}
        </div>

        {/* Body Content Container */}
        <div className="flex-1 px-4 pt-5">
          {activeTab === "home" ? (
            <div className="flex flex-col gap-3">
              {!selectedStudent ? (
                <>
                  {/* Cari siswa + filter kelas */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Cari nama atau NIS..."
                        autoFocus={!embedded}
                        className="h-11 w-full rounded-xl border border-border bg-card pr-9 pl-9 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                      {search ? (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          aria-label="Bersihkan pencarian"
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:bg-muted"
                        >
                          <XIcon className="size-3.5" />
                        </button>
                      ) : null}
                    </div>

                    <div className="relative shrink-0">
                      <select
                        value={selectedClassroomId}
                        onChange={(e) =>
                          setSelectedClassroomId(
                            e.target.value === "all"
                              ? "all"
                              : Number(e.target.value)
                          )
                        }
                        className="h-11 max-w-[124px] appearance-none rounded-xl border border-border bg-card pr-7 pl-3 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary focus:outline-none"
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

                  {/* Hasil pencarian siswa */}
                  {filteredStudents.length > 0 ? (
                    <section>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="a-lbl">
                          {filteredStudents.length} Siswa Ditemukan
                        </p>
                        <p className="a-lbl a-lbl-muted">Tap untuk pilih</p>
                      </div>
                      <div className="a-card mt-2.5 px-5 pt-1 pb-2">
                        <ul>
                          {filteredStudents.map((s) => (
                            <li key={s.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStudent(s)
                                  setSearch("")
                                }}
                                className="flex w-full items-center gap-3 border-b border-border py-3.5 text-left last:border-b-0"
                              >
                                <span className="a-ico size-9 shrink-0 text-[10px] font-bold">
                                  {s.name
                                    .split(" ")
                                    .slice(0, 2)
                                    .map((w) => w[0])
                                    .join("")
                                    .toUpperCase()}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[13.5px] font-semibold text-foreground">
                                    {s.name}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
                                    {s.classroom_id
                                      ? classroomMap.get(s.classroom_id)
                                      : "Tanpa Kelas"}{" "}
                                    · NIS {s.nis || "-"}
                                  </p>
                                  {showStats &&
                                  ((s.late_count ?? 0) > 0 ||
                                    (s.total_points ?? 0) > 0) ? (
                                    <div className="mt-1 flex items-center gap-3">
                                      {(s.late_count ?? 0) > 0 ? (
                                        <span className="a-status text-attendance-sick">
                                          <i />
                                          {s.late_count}x Telat
                                        </span>
                                      ) : null}
                                      {(s.total_points ?? 0) > 0 ? (
                                        <span className="a-status text-destructive">
                                          <i />
                                          {s.total_points} Poin
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </section>
                  ) : search.length >= 2 ? (
                    <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-7 text-center sm:py-7 sm:py-11">
                      <span className="a-ico size-12 rounded-xl">
                        <SearchIcon className="size-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          Siswa tidak ditemukan
                        </p>
                        <p className="mt-1 max-w-60 text-xs leading-relaxed font-medium text-muted-foreground">
                          Pastikan ejaan nama atau NIS sudah benar
                        </p>
                      </div>
                    </div>
                  ) : selectedClassroomId === "all" ? (
                    <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-7 text-center sm:py-7 sm:py-11">
                      <span className="a-ico size-12 rounded-xl">
                        <SearchIcon className="size-5" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          Pencarian Siswa
                        </p>
                        <p className="mt-1 max-w-60 text-xs leading-relaxed font-medium text-muted-foreground">
                          Ketik nama/NIS di atas atau filter kelas untuk
                          mencatat pelanggaran.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-7 text-center sm:py-7 sm:py-11">
                      <span className="a-ico size-12 rounded-xl">
                        <SearchIcon className="size-5" />
                      </span>
                      <p className="text-sm font-bold text-foreground">
                        Tidak ada siswa di kelas ini
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Kartu siswa terpilih */}
                  <div className="a-card px-4 pt-4 pb-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold text-primary-foreground">
                        {selectedStudent.name
                          .split(" ")
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold tracking-tight text-foreground">
                          {selectedStudent.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
                          {selectedStudent.classroom_id
                            ? classroomMap.get(selectedStudent.classroom_id)
                            : "Tanpa Kelas"}{" "}
                          · NIS {selectedStudent.nis || "-"}
                        </p>
                        {showStats ? (
                          <div className="mt-1.5 flex items-center gap-3">
                            <span className="a-status text-attendance-sick">
                              <i />
                              {selectedStudent.late_count ?? 0}x Telat
                            </span>
                            <span className="a-status text-destructive">
                              <i />
                              {selectedStudent.total_points ?? 0} Poin Total
                            </span>
                          </div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        aria-label="Ganti siswa"
                        className="flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
                        onClick={() => setSelectedStudent(null)}
                      >
                        <XIcon className="size-4" />
                      </button>
                    </div>
                  </div>

                  {/* Jenis pelanggaran */}
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="a-lbl">Pilih Jenis Pelanggaran</p>
                    <p className="a-lbl a-lbl-muted">Tap untuk simpan</p>
                  </div>

                  <div className="a-card px-4 pt-1 pb-2">
                    {quickTypes.map((type) => {
                      const loading = isPending === type.id
                      const nameLower = type.name.toLowerCase()
                      const ico = nameLower.includes("berhias")
                        ? "a-ico a-ico-pink"
                        : nameLower.includes("seragam") ||
                            nameLower.includes("atribut")
                          ? "a-ico a-ico-blue"
                          : "a-ico a-ico-amber"
                      const Icon = nameLower.includes("berhias")
                        ? SparklesIcon
                        : nameLower.includes("seragam") ||
                            nameLower.includes("atribut")
                          ? ShirtIcon
                          : ClockIcon
                      return (
                        <button
                          key={type.id}
                          type="button"
                          disabled={isPending !== null}
                          onClick={() => handleLogViolation(type.id)}
                          className="flex w-full items-center gap-3 border-b border-border py-3.5 text-left disabled:opacity-50"
                        >
                          <span className={cn(ico, "size-10 shrink-0")}>
                            {loading ? (
                              <Loader2Icon className="size-5 animate-spin" />
                            ) : (
                              <Icon className="size-5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-semibold text-foreground">
                              {type.name}
                            </p>
                            {type.category_name && (
                              <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
                                {type.category_name}
                              </p>
                            )}
                          </div>
                          <span className="a-status shrink-0 text-destructive">
                            <i />
                            <span className="a-mono">+{type.points}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="mx-auto mt-1 flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <XIcon className="size-3.5" />
                    Pilih Siswa Lain
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Ringkasan per jenis */}
              <div className="grid grid-cols-3 gap-2.5">
                {statsTypes.map((type) => {
                  const isActive = filterTypeId === type.id
                  const nameLower = type.name.toLowerCase()
                  const style = nameLower.includes("berhias")
                    ? {
                        icon: SparklesIcon,
                        ico: "a-ico a-ico-pink",
                        activeCard: "border-primary/40",
                        label: "Berhias",
                        valueColor: "text-destructive",
                      }
                    : nameLower.includes("seragam")
                      ? {
                          icon: ShirtIcon,
                          ico: "a-ico a-ico-blue",
                          activeCard: "border-primary/40",
                          label: "Seragam",
                          valueColor: "text-attendance-permission",
                        }
                      : {
                          icon: ClockIcon,
                          ico: "a-ico a-ico-amber",
                          activeCard: "border-primary/40",
                          label: "Terlambat",
                          valueColor: "text-attendance-sick",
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
                          const isSeragam =
                            type.name.toLowerCase().includes("seragam")
                          for (const v of todayRecap) {
                            if (
                              v.violation_type_id === type.id ||
                              (isSeragam &&
                                v.violation_type_id === atributTypeId)
                            ) {
                              expanded[v.classroom || "Lainnya"] = true
                            }
                          }
                          setExpandedClasses(expanded)
                        }
                      }}
                      data-active={isActive}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-xl border bg-card px-2 pt-3 pb-2.5 text-center transition-colors active:scale-[0.98]",
                        isActive ? style.activeCard : "border-border"
                      )}
                    >
                      <span className={cn(style.ico, "size-8")}>
                        <Icon className="size-4" />
                      </span>
                      <p
                        className={cn(
                          "a-mono mt-1 text-[22px] leading-none font-bold tracking-tight",
                          count > 0 ? style.valueColor : "text-muted-foreground"
                        )}
                      >
                        {count}
                      </p>
                      <p className="a-bar-key">{style.label}</p>
                    </button>
                  )
                })}
              </div>

              {/* Grouped List by Class */}
              {Object.keys(groupedRecap).length === 0 ? (
                <div className="mt-1 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-7 sm:py-11 text-center">
                  <span className="a-ico a-ico-teal size-12 rounded-xl">
                    <CheckCircle2Icon className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      Tidak Ada Pelanggaran
                    </p>
                    <p className="mt-1 text-xs leading-relaxed font-medium text-muted-foreground">
                      Semua siswa tertib hari ini.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="a-lbl">
                      Rekap Per Kelas ({Object.keys(groupedRecap).length} Kelas)
                    </p>
                    {filterTypeId ? (
                      <button
                        type="button"
                        onClick={() => setFilterTypeId(null)}
                        className="a-lbl text-primary"
                      >
                        Reset filter
                      </button>
                    ) : null}
                  </div>

                  {Object.entries(groupedRecap).map(([className, entries]) => (
                    <div key={className} className="a-card">
                      <div className="flex items-stretch">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedClasses((prev) => ({
                              ...prev,
                              [className]: !prev[className],
                            }))
                          }
                          className="flex flex-1 items-center justify-between px-5 py-3.5 text-left"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <p className="truncate text-[13px] font-bold tracking-tight text-foreground">
                              {className}
                            </p>
                            <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-0.5 text-[9.5px] font-semibold text-muted-foreground">
                              {entries.length} catatan
                            </span>
                          </span>
                          {expandedClasses[className] ? (
                            <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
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
                            className="flex items-center gap-1 border-l border-border px-3 text-[10px] font-semibold text-attendance-permission transition hover:bg-muted disabled:opacity-50"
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
                        <ul className="border-t border-border">
                          {entries.map((v) => (
                            <li
                              key={v.id}
                              className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 last:border-b-0"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <p className="truncate text-[12.5px] font-semibold text-foreground">
                                      {v.student_name}
                                    </p>
                                    {showStats &&
                                      (() => {
                                        const st = studentMap.get(v.student_id)
                                        const lateCount = st?.late_count ?? 0
                                        return lateCount > 0 ? (
                                          <span className="a-status text-attendance-sick">
                                            <i />
                                            {lateCount}x Telat
                                          </span>
                                        ) : null
                                      })()}
                                  </div>
                                  <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                                    {v.violation_name} ·{" "}
                                    <span className="a-mono font-semibold text-destructive">
                                      +{v.points} poin
                                    </span>
                                  </p>
                                </div>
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
                                className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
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
          <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto grid w-full max-w-[440px] grid-cols-2 gap-1.5 border-t border-border bg-card/95 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+8px)] backdrop-blur-xl">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "home"}
              data-active={activeTab === "home"}
              onClick={() => {
                setActiveTab("home")
                setSelectedStudent(null)
              }}
              className={cn(
                "a-seg-btn mx-auto w-full max-w-[180px]",
                activeTab === "home" && "bg-card"
              )}
            >
              <span>Piket</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "rekap"}
              data-active={activeTab === "rekap"}
              onClick={() => setActiveTab("rekap")}
              className={cn(
                "a-seg-btn mx-auto w-full max-w-[180px]",
                activeTab === "rekap" && "bg-card"
              )}
            >
              <span>Rekap</span>
              <span>{todayRecap.length}</span>
            </button>
          </nav>
        )}

        {/* Delete Confirmation Alert */}
        <AlertDialog
          open={!!deleteConfirm}
          onOpenChange={(open) => !open && setDeleteConfirm(null)}
        >
          <AlertDialogContent className="max-w-[340px] rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-[15px] font-bold tracking-tight">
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
              <AlertDialogCancel className="h-9 rounded-xl text-xs font-bold">
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="text-destructive-foreground h-9 rounded-xl bg-destructive text-xs font-bold hover:bg-destructive/90"
              >
                Hapus Catatan
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* PIN Verification Dialog */}
        <Dialog open={isPinDialogOpen} onOpenChange={setIsPinDialogOpen}>
          <DialogContent className="max-w-[320px] rounded-2xl p-5">
            <DialogHeader className="items-center text-center">
              <span className="a-ico size-11 rounded-xl">
                <LockIcon className="size-5" />
              </span>
              <DialogTitle className="mt-2 text-[15px] font-bold tracking-tight">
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
                  className="h-10 flex-1 rounded-xl text-xs font-bold"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={!pinInput}
                  className="h-10 flex-1 rounded-xl text-xs font-bold"
                >
                  Verifikasi
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* WA Groups Selector Dialog */}
        <Dialog open={isWADialogOpen} onOpenChange={setIsWADialogOpen}>
          <DialogContent className="max-w-[360px] rounded-2xl p-5">
            <DialogHeader>
              <DialogTitle className="text-[15px] font-bold tracking-tight">
                Pilih Grup WhatsApp
              </DialogTitle>
              <DialogDescription className="text-xs">
                Pilih grup WhatsApp sekolah untuk mengirim rekap keterlambatan.
              </DialogDescription>
            </DialogHeader>
            {fetchingGroups ? (
              <div className="flex items-center justify-center py-5 sm:py-8">
                <Loader2Icon className="size-6 animate-spin text-primary" />
              </div>
            ) : waGroups.length === 0 ? (
              <div className="py-4 text-center text-xs font-medium text-muted-foreground sm:py-6">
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
                      className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left transition hover:bg-muted active:scale-[0.98] disabled:opacity-50"
                    >
                      <span className="a-ico a-ico-teal size-8 shrink-0">
                        <SendIcon className="size-4" />
                      </span>
                      <p className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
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
