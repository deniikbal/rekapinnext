"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  ClockIcon,
  Loader2Icon,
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

export function PiketMobile({ embedded = false }: { embedded?: boolean }) {
  const [students, setStudents] = useState<Student[]>([])
  const [violationTypes, setViolationTypes] = useState<ViolationType[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [todayRecap, setTodayRecap] = useState<RecapEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [activeTab, setActiveTab] = useState<PiketTab>("home")
  const [search, setSearch] = useState("")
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
  const [isPinDialogOpen, setIsPinDialogOpen] = useState(false)
  const [pinInput, setPinInput] = useState("")
  const [pinError, setPinError] = useState("")
  const [pinPendingAction, setPinPendingAction] = useState<
    "group" | "walikelas" | null
  >(null)
  const REKAP_PIN = process.env.NEXT_PUBLIC_REKAP_PIN || "123456"

  function handlePinSubmit() {
    if (pinInput !== REKAP_PIN) {
      setPinError("PIN salah")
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
    }
    setPinPendingAction(null)
  }

  useEffect(() => {
    async function load() {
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
        // silent
      } finally {
        setIsLoading(false)
      }
    }
    void load()
  }, [])

  const classroomMap = useMemo(
    () => new Map(classrooms.map((c) => [c.id, c.name])),
    [classrooms]
  )

  const filteredStudents = useMemo(() => {
    if (search.length < 2) return []
    const q = search.toLowerCase()
    return students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.nis?.toLowerCase().includes(q)
      )
      .slice(0, 5)
  }, [students, search])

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
    const counts = new Map<number, number>()
    for (const v of todayRecap) {
      const typeId = v.violation_type_id
      counts.set(typeId, (counts.get(typeId) || 0) + 1)
    }
    // Also aggregate by quickType matching (in case multiple type IDs match same keyword)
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
      // Group late students by classroom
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

      const vType = violationTypes.find((t) => t.id === violationTypeId)
      toast.success(`Dicatat: ${vType?.name}`, {
        description: selectedStudent.name,
      })
      setSelectedStudent(null)
      setSearch("")

      // Reload recap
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
    month: "short",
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
          <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
          <p className="text-sm font-medium text-muted-foreground">Memuat…</p>
        </div>
      </main>
    )
  }

  return (
    <main
      className={cn(
        "font-sans text-foreground",
        embedded ? "min-h-0 flex-1 bg-background" : "min-h-svh bg-muted/40"
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-[430px] flex-col bg-background",
          embedded
            ? "min-h-0 flex-1 pb-4"
            : "min-h-svh pb-20 sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:rounded-[2.5rem] sm:border sm:shadow-2xl sm:shadow-foreground/10"
        )}
      >
        {/* Hero Header */}
        <div
          className={cn(
            "relative overflow-hidden rounded-b-[2rem] bg-primary px-5 pt-4 pb-10 text-primary-foreground",
            !embedded && "sm:rounded-t-[2.5rem]"
          )}
        >
          <div className="pointer-events-none absolute -top-12 -right-12 size-40 rounded-full bg-foreground/5" />
          <div className="pointer-events-none absolute -right-6 -bottom-12 size-32 rounded-full bg-background/10" />
          <div className="pointer-events-none absolute -bottom-2 left-6 size-14 rounded-full bg-background/10" />

          <div className="relative mb-3 inline-flex items-center gap-2 rounded-full bg-background/30 px-3 py-1.5 shadow-sm backdrop-blur">
            <Image
              src="/logo.png"
              alt=""
              width={20}
              height={20}
              className="size-5"
            />
            <span className="text-[10px] font-black tracking-tight">
              {SCHOOL_INFO.name}
            </span>
          </div>

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-black tracking-tight">
                  <ShieldAlertIcon className="size-3.5" />
                  Piket OSIS
                </p>
                <h1 className="mt-3 text-3xl leading-tight font-black tracking-tight">
                  {activeTab === "home" || embedded
                    ? "Catat Pelanggaran"
                    : "Rekap Hari Ini"}
                </h1>
                <p className="mt-1 text-[10px] font-black tracking-wider uppercase opacity-80">
                  {todayLabel}
                </p>
              </div>
              <div className="flex items-start gap-2">
                <div className="flex flex-col items-end gap-1">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-background/15 text-xl font-black backdrop-blur">
                    {todayRecap.length}
                  </div>
                  <p className="text-[9px] font-black tracking-wider uppercase opacity-80">
                    tercatat
                  </p>
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Menu"
                        className="flex size-8 items-center justify-center rounded-full bg-background/15 text-primary-foreground backdrop-blur transition hover:bg-background/25 active:scale-95"
                      >
                        <MoreVerticalIcon className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52 rounded-2xl">
                      <DropdownMenuLabel className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                        Kirim Rekap
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => {
                          setPinPendingAction("group")
                          setPinInput("")
                          setPinError("")
                          setIsPinDialogOpen(true)
                        }}
                        className="gap-2 rounded-lg text-xs font-bold"
                      >
                        <SendIcon className="size-4" />
                        Kirim ke Grup
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={isSendingToWalikelas}
                        onClick={() => {
                          setPinPendingAction("walikelas")
                          setPinInput("")
                          setPinError("")
                          setIsPinDialogOpen(true)
                        }}
                        className="gap-2 rounded-lg text-xs font-bold"
                      >
                        {isSendingToWalikelas ? (
                          <Loader2Icon className="size-4 animate-spin" />
                        ) : (
                          <SendIcon className="size-4" />
                        )}
                        Kirim ke Walikelas
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className={cn("flex-1 px-5", embedded ? "-mt-3 pt-0" : "pt-5")}>
          {activeTab === "home" ? (
            <div className="flex flex-col gap-4">
              {/* Search or Action */}
              {!selectedStudent ? (
                <>
                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari nama atau NIS siswa..."
                      autoFocus
                      className="h-12 w-full rounded-2xl border bg-card pr-10 pl-12 text-sm font-medium shadow-sm placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30 focus:outline-none"
                    />
                    {search ? (
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                      >
                        <XIcon className="size-4" />
                      </button>
                    ) : null}
                  </div>

                  {filteredStudents.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                        {filteredStudents.length} hasil
                      </p>
                      <ul className="flex flex-col gap-2">
                        {filteredStudents.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudent(s)
                                setSearch("")
                              }}
                              className="flex w-full items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-[0.98]"
                            >
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary">
                                {s.name
                                  .split(" ")
                                  .slice(0, 2)
                                  .map((w) => w[0])
                                  .join("")
                                  .toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-black tracking-tight">
                                  {s.name}
                                </p>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <Badge className="rounded-full bg-muted px-1.5 py-0 text-[9px] font-black text-muted-foreground">
                                    {s.classroom_id
                                      ? classroomMap.get(s.classroom_id)
                                      : "N/A"}
                                  </Badge>
                                  <span className="text-[10px] text-muted-foreground">
                                    {s.nis || "N/A"}
                                  </span>
                                </div>
                              </div>
                              <ChevronRightIcon className="size-4 text-muted-foreground" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : search.length >= 2 ? (
                    <div className="flex flex-col items-center gap-2 py-12 text-center">
                      <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <SearchIcon className="size-6" />
                      </div>
                      <p className="text-sm font-bold">Siswa tidak ditemukan</p>
                      <p className="text-xs text-muted-foreground">
                        Coba kata kunci lain
                      </p>
                    </div>
                  ) : !embedded || todayRecap.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-10 text-center">
                      <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <ClipboardCheckIcon className="size-7" />
                      </div>
                      <div>
                        <p className="text-sm font-black">Mulai Mencatat</p>
                        <p className="mt-1 max-w-56 text-xs text-muted-foreground">
                          Cari siswa, pilih dari hasil, lalu tap jenis
                          pelanggaran.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {embedded ? (
                    <section className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-black tracking-wider text-muted-foreground uppercase">
                            Rekap Hari Ini
                          </p>
                          <p className="text-[10px] font-medium text-muted-foreground">
                            Data pelanggaran yang sudah tercatat.
                          </p>
                        </div>
                        <Badge className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-[10px] font-black text-destructive">
                          {todayRecap.length} tercatat
                        </Badge>
                      </div>

                      {Object.keys(groupedRecap).length === 0 ? (
                        <div className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-3 shadow-sm">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                            <CheckCircle2Icon className="size-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-black tracking-tight">
                              Belum ada pelanggaran
                            </p>
                            <p className="text-[11px] font-medium text-muted-foreground">
                              Semua siswa tertib hari ini 🎉
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {Object.entries(groupedRecap).map(
                            ([className, entries]) => (
                              <div
                                key={className}
                                className="overflow-hidden rounded-2xl border bg-card shadow-sm"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedClasses((prev) => ({
                                      ...prev,
                                      [className]: !prev[className],
                                    }))
                                  }
                                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                                >
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-black tracking-tight">
                                      {className}
                                    </p>
                                    <Badge className="rounded-full bg-destructive/10 px-2 py-0 text-[10px] font-black text-destructive">
                                      {entries.length}
                                    </Badge>
                                  </div>
                                  {expandedClasses[className] ? (
                                    <ChevronDownIcon className="size-4 text-muted-foreground" />
                                  ) : (
                                    <ChevronRightIcon className="size-4 text-muted-foreground" />
                                  )}
                                </button>
                                {expandedClasses[className] ? (
                                  <ul className="divide-y divide-border/70 border-t">
                                    {entries.map((v) => (
                                      <li
                                        key={v.id}
                                        className="flex items-center gap-3 px-4 py-2.5"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <p className="truncate text-xs font-bold">
                                            {v.student_name}
                                          </p>
                                          <p className="text-[10px] text-muted-foreground">
                                            {v.violation_name} · {v.points} poin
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
                                          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                        >
                                          <Trash2Icon className="size-3.5" />
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </section>
                  ) : null}
                </>
              ) : (
                /* Student selected — show violation buttons */
                <div className="flex flex-col gap-4">
                  {/* Selected student card */}
                  <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-card p-4 shadow-md ring-2 ring-primary/10">
                    <div className="pointer-events-none absolute -top-6 -right-6 size-24 rounded-full bg-primary/5" />
                    <div className="relative flex items-center gap-3">
                      <div className="relative flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md">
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
                        <p className="truncate text-base font-black tracking-tight">
                          {selectedStudent.name}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
                          <Badge className="rounded-full bg-primary/10 px-2 py-0 text-[9px] font-black text-primary">
                            {selectedStudent.classroom_id
                              ? classroomMap.get(selectedStudent.classroom_id)
                              : "N/A"}
                          </Badge>
                          <span>{selectedStudent.nis || "N/A"}</span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 rounded-full hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setSelectedStudent(null)}
                      >
                        <XIcon className="size-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Violation type buttons */}
                  <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase">
                    Pilih Pelanggaran
                  </p>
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
                              iconBg: "bg-primary/10 text-primary",
                              border: "hover:border-primary/40",
                            }
                          : {
                              icon: ClockIcon,
                              iconBg:
                                "bg-orange-500/10 text-orange-600 dark:text-orange-400",
                              border: "hover:border-orange-500/40",
                            }
                      const Icon = style.icon
                      return (
                        <button
                          key={type.id}
                          type="button"
                          disabled={isPending !== null}
                          onClick={() => handleLogViolation(type.id)}
                          className={cn(
                            "group flex items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 text-left shadow-sm transition hover:shadow-md active:scale-[0.98] disabled:opacity-50",
                            style.border
                          )}
                        >
                          <div
                            className={cn(
                              "flex size-12 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-110",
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
                            <p className="truncate text-sm font-black tracking-tight">
                              {type.name}
                            </p>
                            {type.category_name ? (
                              <p className="text-[10px] font-medium text-muted-foreground">
                                {type.category_name}
                              </p>
                            ) : null}
                          </div>
                          <Badge className="shrink-0 rounded-full bg-destructive/10 px-2.5 py-0.5 text-[10px] font-black text-destructive tabular-nums">
                            +{type.points}
                          </Badge>
                        </button>
                      )
                    })}
                  </div>

                  <Button
                    variant="ghost"
                    className="mx-auto mt-2 h-10 rounded-full px-6 text-xs font-black tracking-wider text-muted-foreground uppercase"
                    onClick={() => setSelectedStudent(null)}
                  >
                    <XIcon className="size-3.5" />
                    Ganti Siswa
                  </Button>
                </div>
              )}
            </div>
          ) : (
            /* Rekap Tab */
            <div className="flex flex-col gap-4">
              {/* Summary cards */}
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
                          "border-pink-500/40 ring-2 ring-pink-500/20 bg-pink-500/5",
                        label: "Berhias",
                        value: "text-pink-600 dark:text-pink-400",
                      }
                    : nameLower.includes("seragam")
                      ? {
                          icon: ShirtIcon,
                          iconBg: "bg-primary/10 text-primary",
                          activeBorder:
                            "border-primary/40 ring-2 ring-primary/20 bg-primary/5",
                          label: "Seragam",
                          value: "text-primary",
                        }
                      : {
                          icon: ClockIcon,
                          iconBg:
                            "bg-orange-500/10 text-orange-600 dark:text-orange-400",
                          activeBorder:
                            "border-orange-500/40 ring-2 ring-orange-500/20 bg-orange-500/5",
                          label: "Terlambat",
                          value: "text-orange-600 dark:text-orange-400",
                        }
                  const Icon = style.icon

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
                        "flex flex-col items-center gap-1.5 rounded-2xl border bg-card p-3 text-center shadow-sm transition active:scale-[0.98]",
                        isActive ? style.activeBorder : "hover:-translate-y-0.5"
                      )}
                    >
                      <div
                        className={cn(
                          "flex size-9 items-center justify-center rounded-xl",
                          style.iconBg
                        )}
                      >
                        <Icon className="size-4" />
                      </div>
                      <p
                        className={cn(
                          "text-2xl leading-none font-black tabular-nums",
                          style.value
                        )}
                      >
                        {violationSummary.get(type.id) || 0}
                      </p>
                      <p className="text-[9px] font-black tracking-wider text-muted-foreground uppercase">
                        {style.label}
                      </p>
                    </button>
                  )
                })}
              </div>

              {/* WA Send buttons */}
              {Object.keys(groupedRecap).length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <CheckCircle2Icon className="size-6" />
                  </div>
                  <p className="text-sm font-bold">Belum ada pelanggaran</p>
                  <p className="text-xs text-muted-foreground">
                    Semua siswa tertib hari ini 🎉
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {Object.entries(groupedRecap).map(([className, entries]) => (
                    <div
                      key={className}
                      className="overflow-hidden rounded-2xl border bg-card shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedClasses((prev) => ({
                            ...prev,
                            [className]: !prev[className],
                          }))
                        }
                        className="flex w-full items-center justify-between px-4 py-3 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-black tracking-tight">
                            {className}
                          </p>
                          <Badge className="rounded-full bg-destructive/10 px-2 py-0 text-[10px] font-black text-destructive">
                            {entries.length}
                          </Badge>
                        </div>
                        {expandedClasses[className] ? (
                          <ChevronDownIcon className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronRightIcon className="size-4 text-muted-foreground" />
                        )}
                      </button>
                      {expandedClasses[className] ? (
                        <ul className="divide-y divide-border/70 border-t">
                          {entries.map((v) => (
                            <li
                              key={v.id}
                              className="flex items-center gap-3 px-4 py-2.5"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold">
                                  {v.student_name}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  {v.violation_name} · {v.points} poin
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
                                className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2Icon className="size-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Nav */}
        {!embedded ? (
          <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto flex w-full max-w-[430px] justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
            <div className="flex w-full items-center gap-1 rounded-full border bg-card/90 p-1 shadow-xl shadow-foreground/10 backdrop-blur">
              <button
                type="button"
                onClick={() => setActiveTab("home")}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-2 text-[10px] font-black tracking-wide text-muted-foreground transition-all",
                  activeTab === "home" &&
                    "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                )}
              >
                <ClipboardCheckIcon className="size-5" />
                <span>Piket</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("rekap")}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 rounded-full px-2 py-2 text-[10px] font-black tracking-wide text-muted-foreground transition-all",
                  activeTab === "rekap" &&
                    "bg-primary text-primary-foreground shadow-md shadow-primary/30"
                )}
              >
                <ClockIcon className="size-5" />
                <span>Rekap</span>
              </button>
            </div>
          </nav>
        ) : null}

        {/* Delete confirmation */}
        <AlertDialog
          open={!!deleteConfirm}
          onOpenChange={(open) => !open && setDeleteConfirm(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Batalkan Pelanggaran</AlertDialogTitle>
              <AlertDialogDescription>
                Hapus catatan pelanggaran untuk{" "}
                <strong>{deleteConfirm?.name}</strong>?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete}>
                Hapus
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* PIN Dialog */}
        <Dialog open={isPinDialogOpen} onOpenChange={setIsPinDialogOpen}>
          <DialogContent className="max-w-[320px] rounded-2xl">
            <DialogHeader>
              <DialogTitle>Verifikasi PIN</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handlePinSubmit()
              }}
              className="space-y-4"
            >
              <Input
                type="password"
                inputMode="numeric"
                placeholder="Masukkan PIN"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value)
                  setPinError("")
                }}
                autoFocus
                className="text-center text-lg tracking-widest"
              />
              {pinError ? (
                <p className="text-center text-sm text-destructive">
                  {pinError}
                </p>
              ) : null}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsPinDialogOpen(false)
                    setPinInput("")
                    setPinError("")
                    setPinPendingAction(null)
                  }}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={!pinInput}>
                  Verifikasi
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* WA Groups Dialog */}
        <Dialog open={isWADialogOpen} onOpenChange={setIsWADialogOpen}>
          <DialogContent className="max-w-[360px] rounded-2xl">
            <DialogHeader>
              <DialogTitle>Kirim Rekap ke Grup WA</DialogTitle>
            </DialogHeader>
            {fetchingGroups ? (
              <div className="flex items-center justify-center py-8">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : waGroups.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Tidak ada grup ditemukan.
              </p>
            ) : (
              <ul className="max-h-60 space-y-1.5 overflow-y-auto">
                {waGroups.map((group) => (
                  <li key={group.jid}>
                    <button
                      type="button"
                      disabled={isSendingWA}
                      onClick={() => handleSendWA(group.jid)}
                      className="flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:bg-muted active:scale-[0.98]"
                    >
                      <div className="flex size-9 items-center justify-center rounded-lg bg-attendance-present/10 text-attendance-present">
                        <SendIcon className="size-4" />
                      </div>
                      <p className="min-w-0 flex-1 truncate text-sm font-bold">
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
