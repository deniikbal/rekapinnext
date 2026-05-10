"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import {
  ArrowLeftIcon,
  BellIcon,
  Building2Icon,
  CalendarCheckIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  ClockIcon,
  HistoryIcon,
  HomeIcon,
  InfoIcon,
  LogInIcon,
  XIcon,
  BadgeCheckIcon,
  BookOpenIcon,
  FileTextIcon,
  HelpCircleIcon,
  LanguagesIcon,
  LockIcon,
  LogOutIcon,
  MapPinIcon,
  PencilIcon,
  ScanLineIcon,
  SchoolIcon,
  ShieldCheckIcon,
  SunIcon,
  UserIcon,
  UserRoundIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const storageKey = "rekapin-student-nis"

type StudentPortal = {
  student: {
    id: number
    name: string
    nis: string
    photo: string | null
    classroom: string
    homeroom: string
  }
  today: string
  attendance: Attendance | null
  summary: {
    hadir: number
    sakit: number
    izin: number
    alfa: number
  }
  settings: {
    radius: number | null
    is_gps_active: boolean | null
    start_time: string | null
    end_time: string | null
    deadline_time: string | null
    is_holiday_block_enabled: boolean | null
  } | null
  holiday: {
    isHoliday: boolean
    isWeekend: boolean
    name: string | null
    date: string
  }
}

type Attendance = {
  id: number
  status: string
  date: string
  late_minutes: number | null
  latitude: string | null
  longitude: string | null
  created_at: string
  updated_at: string
}

type StudentHistoryEntry = {
  id: number
  status: string
  date: string
  late_minutes: number | null
  attendance_time: string | null
  created_at: string | null
  updated_at: string | null
}

type StudentHistoryResponse = {
  month: string
  summary: StudentPortal["summary"]
  history: StudentHistoryEntry[]
}

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
}

const summaryItems = [
  { key: "hadir", label: "Hadir" },
  { key: "sakit", label: "Sakit" },
  { key: "izin", label: "Izin" },
  { key: "alfa", label: "Alfa" },
] as const

export default function StudentRootPage() {
  const [nis, setNis] = useState("")
  const [portal, setPortal] = useState<StudentPortal | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const initials = useMemo(() => {
    if (!portal?.student.name) return "SP"
    return portal.student.name
      .split(" ")
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase()
  }, [portal?.student.name])

  useEffect(() => {
    const savedNis = window.localStorage.getItem(storageKey)
    if (!savedNis) return

    void login(savedNis, { silent: true })
  }, [])

  async function login(targetNis: string, options?: { silent?: boolean }) {
    if (!targetNis.trim()) {
      setError("Masukkan NIS terlebih dahulu")
      return
    }

    setIsLoading(true)
    setError("")
    setMessage("")

    try {
      const response = await fetch("/api/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nis: targetNis.trim() }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal login")

      setPortal(data)
      window.localStorage.setItem(storageKey, targetNis.trim())
      if (!options?.silent)
        setMessage("Login berhasil. Silakan lakukan absensi.")
    } catch (loginError) {
      setPortal(null)
      window.localStorage.removeItem(storageKey)
      setError(loginError instanceof Error ? loginError.message : "Gagal login")
    } finally {
      setIsLoading(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void login(nis)
  }

  async function handleCheckIn() {
    if (!portal) return

    if (!navigator.geolocation) {
      setError("Browser tidak mendukung GPS/geolocation")
      return
    }

    setIsCheckingIn(true)
    setError("")
    setMessage("")

    try {
      const position = await getCurrentPosition()
      const response = await fetch("/api/student-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: portal.student.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      })
      const data = await response.json()

      if (!response.ok) throw new Error(data.error || "Gagal menyimpan absensi")

      await login(portal.student.nis, { silent: true })
      setMessage(
        data.distance === null
          ? "Absensi hadir berhasil disimpan."
          : `Absensi hadir berhasil disimpan. Jarak dari sekolah ${data.distance} meter.`
      )
    } catch (checkInError) {
      setError(
        checkInError instanceof Error
          ? checkInError.message
          : "Gagal mengambil lokasi atau menyimpan absensi"
      )
    } finally {
      setIsCheckingIn(false)
    }
  }

  function handleLogout() {
    setPortal(null)
    setNis("")
    setError("")
    setMessage("")
    window.localStorage.removeItem(storageKey)
  }

  return (
    <main className="min-h-svh bg-background font-sans text-foreground">
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col px-0 py-0 sm:px-8 sm:py-9">
        {portal ? (
          <AttendanceView
            portal={portal}
            initials={initials}
            isCheckingIn={isCheckingIn}
            onCheckIn={handleCheckIn}
            onLogout={handleLogout}
          />
        ) : (
          <LoginView
            nis={nis}
            isLoading={isLoading}
            onNisChange={setNis}
            onBarcodeDetected={(value) => {
              setNis(value)
              void login(value)
            }}
            onSubmit={handleSubmit}
          />
        )}

        <div className="mt-5 space-y-3">
          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Terjadi kendala</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {message ? (
            <Alert>
              <CheckCircle2Icon className="size-4" />
              <AlertTitle>Berhasil</AlertTitle>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      </div>
    </main>
  )
}

function LoginView({
  nis,
  isLoading,
  onNisChange,
  onBarcodeDetected,
  onSubmit,
}: {
  nis: string
  isLoading: boolean
  onNisChange: (value: string) => void
  onBarcodeDetected: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const [isScannerOpen, setIsScannerOpen] = useState(false)

  function handleBarcodeDetected(value: string) {
    setIsScannerOpen(false)
    onBarcodeDetected(value)
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-card px-6 py-8 sm:rounded-[2rem] sm:border sm:shadow-xl sm:shadow-foreground/10">
      <section className="text-center">
        <Image
          src="/img/login-hero.png"
          alt="Ilustrasi siswa dengan aplikasi absensi"
          width={520}
          height={520}
          priority
          className="mx-auto aspect-[1.12/1] w-full max-w-[330px] object-contain"
        />
        <h1 className="mt-5 text-3xl leading-tight font-black tracking-tight text-attendance-permission">
          Selamat Datang!
        </h1>
        <p className="mt-2 text-lg font-semibold text-muted-foreground">
          Aplikasi Absensi Siswa
        </p>
      </section>

      <form onSubmit={onSubmit} className="mt-9 space-y-6">
        <div className="space-y-3">
          <label
            htmlFor="student-nis"
            className="text-sm font-bold text-muted-foreground"
          >
            NISN
          </label>
          <div className="relative">
            <UserRoundIcon className="pointer-events-none absolute top-1/2 left-5 size-6 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="student-nis"
              aria-label="Masukkan NISN Anda"
              inputMode="numeric"
              placeholder="Masukkan NISN"
              value={nis}
              onChange={(event) => onNisChange(event.target.value)}
              autoComplete="username"
              className="h-14 rounded-2xl border-border bg-card pr-14 pl-16 text-base font-medium shadow-sm placeholder:text-muted-foreground/80 focus-visible:ring-attendance-permission/20"
              required
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-3 size-10 -translate-y-1/2 rounded-xl text-attendance-permission hover:text-attendance-permission"
              onClick={() => setIsScannerOpen(true)}
              aria-label="Scan barcode kartu pelajar"
            >
              <ScanLineIcon className="size-6" />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-medium text-muted-foreground">
            Gunakan NISN dari kartu pelajar.
          </p>
          <Button
            type="button"
            variant="link"
            className="h-auto px-0 text-sm font-bold text-attendance-permission"
            onClick={() => setIsScannerOpen(true)}
          >
            Scan kartu
          </Button>
        </div>

        <Button
          type="submit"
          className="h-14 w-full rounded-2xl bg-attendance-permission text-lg font-bold text-attendance-permission-foreground shadow-lg shadow-attendance-permission/25 hover:bg-attendance-permission/90"
          disabled={isLoading}
        >
          {isLoading ? "Memeriksa NISN..." : "Login"}
        </Button>
      </form>

      <div className="mt-auto pt-8 text-center">
        <p className="text-base font-medium text-muted-foreground">
          Belum punya akun?{" "}
          <a
            href="#"
            className="font-bold text-attendance-permission hover:underline"
          >
            Hubungi sekolah
          </a>
        </p>
        <Button
          variant="ghost"
          className="mt-4 h-auto rounded-full px-4 py-2 text-xs font-black tracking-[0.14em] text-muted-foreground uppercase"
          asChild
        >
          <a href="/login">Login Guru / Wali Kelas</a>
        </Button>
      </div>

      <BarcodeScannerDialog
        open={isScannerOpen}
        onOpenChange={setIsScannerOpen}
        onDetected={handleBarcodeDetected}
      />
    </div>
  )
}

function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (value: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationRef = useRef<number | null>(null)
  const [scannerError, setScannerError] = useState("")

  useEffect(() => {
    if (!open) return

    let isActive = true

    async function startScanner() {
      setScannerError("")

      const BarcodeDetector = (
        window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }
      ).BarcodeDetector

      if (!BarcodeDetector) {
        setScannerError(
          "Browser belum mendukung scan barcode otomatis. Gunakan Chrome di Android atau masukkan NIS manual."
        )
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        })

        if (!isActive) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        streamRef.current = stream

        const video = videoRef.current
        if (!video) return

        video.srcObject = stream
        await video.play()

        const detector = new BarcodeDetector({
          formats: ["code_128", "code_39", "ean_13", "qr_code"],
        })

        const scan = async () => {
          if (!isActive || !videoRef.current) return

          try {
            const barcodes = await detector.detect(videoRef.current)
            const value = barcodes[0]?.rawValue?.trim()

            if (value) {
              onDetected(value)
              return
            }
          } catch {
            // Keep scanning; some frames can fail while camera is adjusting.
          }

          animationRef.current = window.requestAnimationFrame(scan)
        }

        animationRef.current = window.requestAnimationFrame(scan)
      } catch {
        setScannerError(
          "Kamera tidak bisa dibuka. Pastikan izin kamera diaktifkan lalu coba lagi."
        )
      }
    }

    void startScanner()

    return () => {
      isActive = false
      if (animationRef.current)
        window.cancelAnimationFrame(animationRef.current)
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [onDetected, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[360px] rounded-[2rem] p-5">
        <DialogHeader>
          <DialogTitle>Scan Barcode Kartu Pelajar</DialogTitle>
          <DialogDescription>
            Arahkan kamera ke barcode kartu pelajar. Jika terbaca, NIS akan
            otomatis dipakai untuk login.
          </DialogDescription>
        </DialogHeader>

        <div className="relative overflow-hidden rounded-3xl border bg-muted">
          <video
            ref={videoRef}
            className="aspect-[3/4] w-full object-cover"
            muted
            playsInline
          />
          <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-attendance-permission" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 bg-attendance-permission shadow-[0_0_18px_var(--attendance-permission)]" />
        </div>

        {scannerError ? (
          <Alert variant="destructive">
            <AlertTitle>Scanner tidak tersedia</AlertTitle>
            <AlertDescription>{scannerError}</AlertDescription>
          </Alert>
        ) : (
          <p className="text-center text-xs font-medium text-muted-foreground">
            Pastikan barcode berada di dalam kotak scan.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

type StudentTab = "home" | "history" | "notifikasi" | "profile"

const studentTabs = [
  { value: "home", label: "Beranda", icon: HomeIcon },
  { value: "history", label: "Riwayat", icon: HistoryIcon },
  { value: "notifikasi", label: "Notifikasi", icon: BellIcon },
  { value: "profile", label: "Profil", icon: UserRoundIcon },
] as const

function AttendanceView({
  portal,
  initials,
  isCheckingIn,
  onCheckIn,
  onLogout,
}: {
  portal: StudentPortal
  initials: string
  isCheckingIn: boolean
  onCheckIn: () => void
  onLogout: () => void
}) {
  const isHolidayBlocked = Boolean(portal.holiday?.isHoliday)
  const [now, setNow] = useState(() => new Date())
  const [activeTab, setActiveTab] = useState<StudentTab>("home")
  const [historyData, setHistoryData] = useState<StudentHistoryResponse | null>(null)
  const [isHistoryLoading, setIsHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState("")

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (historyData || isHistoryLoading) return

    async function loadHistory() {
      setIsHistoryLoading(true)
      setHistoryError("")

      try {
        const response = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${portal.today.slice(0, 7)}`
        )
        const data = await response.json()

        if (!response.ok) throw new Error(data.error || "Gagal memuat riwayat")

        setHistoryData(data)
      } catch (error) {
        setHistoryError(
          error instanceof Error ? error.message : "Gagal memuat riwayat"
        )
      } finally {
        setIsHistoryLoading(false)
      }
    }

    void loadHistory()
  }, [historyData, isHistoryLoading, portal.student.id, portal.today])

  return (
    <div className="relative flex flex-1 flex-col bg-background pb-24">
      {activeTab === "home" ? (
        <StudentHomeTab
          portal={portal}
          now={now}
          historyData={historyData}
          isCheckingIn={isCheckingIn}
          isHolidayBlocked={isHolidayBlocked}
          onCheckIn={onCheckIn}
          onSeeAll={() => setActiveTab("history")}
        />
      ) : null}

      {activeTab === "history" ? (
        <StudentHistoryTab
          portal={portal}
          historyData={historyData}
          isLoading={isHistoryLoading}
          error={historyError}
          onBack={() => setActiveTab("home")}
        />
      ) : null}

      {activeTab === "notifikasi" ? (
        <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
          <BellIcon className="size-16 text-muted-foreground opacity-20" />
          <h2 className="mt-4 text-xl font-bold">Notifikasi</h2>
          <p className="mt-2 text-muted-foreground">Belum ada notifikasi baru.</p>
        </div>
      ) : null}

      {activeTab === "profile" ? (
        <StudentProfileTab
          portal={portal}
          initials={initials}
          onLogout={onLogout}
        />
      ) : null}

      <StudentBottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  )
}

function StudentHomeTab({
  portal,
  now,
  historyData,
  isCheckingIn,
  isHolidayBlocked,
  onCheckIn,
  onSeeAll,
}: {
  portal: StudentPortal
  now: Date
  historyData: StudentHistoryResponse | null
  isCheckingIn: boolean
  isHolidayBlocked: boolean
  onCheckIn: () => void
  onSeeAll: () => void
}) {
  return (
    <>
      <section className="relative overflow-hidden bg-attendance-permission px-6 pt-9 pb-24 text-attendance-permission-foreground">
        <div className="flex items-center justify-between text-sm font-bold">
          <span>9:41</span>
          <BellIcon className="size-7" />
        </div>
        <div className="mt-12">
          <h1 className="text-2xl font-black tracking-tight">
            Halo, {portal.student.name}
          </h1>
          <p className="mt-2 text-lg font-medium opacity-90">Selamat datang!</p>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-16 rounded-t-[50%] bg-background" />
      </section>

      {isHolidayBlocked ? (
        <HolidayHomeContent portal={portal} historyData={historyData} onSeeAll={onSeeAll} />
      ) : (
        <AttendanceHomeContent
          portal={portal}
          now={now}
          historyData={historyData}
          isCheckingIn={isCheckingIn}
          onCheckIn={onCheckIn}
          onSeeAll={onSeeAll}
        />
      )}
    </>
  )
}

function AttendanceHomeContent({
  portal,
  now,
  historyData,
  isCheckingIn,
  onCheckIn,
  onSeeAll,
}: {
  portal: StudentPortal
  now: Date
  historyData: StudentHistoryResponse | null
  isCheckingIn: boolean
  onCheckIn: () => void
  onSeeAll: () => void
}) {
  return (
    <div className="relative -mt-16 space-y-6 px-6">
      <section className="rounded-[1.75rem] border bg-card p-6 text-center shadow-xl shadow-foreground/10">
        <div className="flex items-center justify-center gap-3 text-base font-medium text-muted-foreground">
          <CalendarCheckIcon className="size-5 text-attendance-permission" />
          <span>{formatShortDate(portal.today)}</span>
        </div>
        <p className="mt-4 text-4xl font-black tracking-tight text-attendance-permission">
          {formatClockWithSecond(now)}
        </p>
        <Badge className="mt-5 rounded-full bg-attendance-present/15 px-5 py-1.5 text-base font-black text-attendance-present hover:bg-attendance-present/15">
          {portal.attendance ? "Sudah Absen Datang" : "Belum Absen Datang"}
        </Badge>
      </section>

      <h2 className="text-center text-xl font-black tracking-tight">
        Absen Datang
      </h2>

      <section className="rounded-[1.75rem] border bg-card p-6 text-center shadow-lg shadow-foreground/5">
        <div className="mx-auto flex size-40 items-center justify-center rounded-full bg-attendance-permission/10">
          <MapPinIcon className="size-20 fill-attendance-permission text-attendance-permission" />
        </div>
        <p className="mx-auto mt-4 max-w-72 text-base leading-7 font-medium text-muted-foreground">
          Pastikan Anda berada di area sekolah untuk melakukan absen datang.
        </p>
        <Button
          onClick={onCheckIn}
          className="mt-6 h-14 w-full rounded-2xl bg-attendance-permission text-lg font-bold text-attendance-permission-foreground shadow-lg shadow-attendance-permission/25 hover:bg-attendance-permission/90"
          disabled={isCheckingIn}
        >
          <LogInIcon className="size-6" />
          {isCheckingIn ? "Mengambil Lokasi..." : "Absen Datang"}
        </Button>
      </section>

      <LatestHistorySection historyData={historyData} onSeeAll={onSeeAll} />
      <SchoolInfoCard portal={portal} />
      <MonthlySummaryCard portal={portal} />
    </div>
  )
}
function HolidayHomeContent({
  portal,
  historyData,
  onSeeAll,
}: {
  portal: StudentPortal
  historyData: StudentHistoryResponse | null
  onSeeAll: () => void
}) {
  return (
    <div className="relative -mt-16 space-y-6 px-6">
      <section className="overflow-hidden rounded-[1.75rem] border bg-card p-4 shadow-xl shadow-foreground/10">
        <div className="relative overflow-hidden rounded-[1.25rem] bg-primary/10 p-5">
          <div className="absolute -left-8 bottom-3 size-32 rounded-3xl border-8 border-attendance-permission/80 bg-card/80" />
          <div className="absolute right-4 bottom-0 flex size-28 items-end justify-center rounded-full bg-attendance-present/20">
            <SunIcon className="mb-9 size-12 text-primary" />
          </div>
          <div className="relative ml-28 min-h-36 py-3">
            <div className="flex items-center gap-3 text-base font-medium text-muted-foreground">
              <CalendarCheckIcon className="size-5" />
              <span>{formatShortDate(portal.today)}</span>
            </div>
            <h2 className="mt-4 text-2xl font-black tracking-tight text-primary-foreground">
              Hari Libur
            </h2>
            <p className="mt-4 max-w-48 text-base leading-7 font-medium text-muted-foreground">
              {portal.holiday.name || "Hari ini adalah hari libur."} Tidak ada
              absensi datang.
            </p>
          </div>
        </div>
      </section>
 
      <LatestHistorySection historyData={historyData} onSeeAll={onSeeAll} />
      <SchoolInfoCard portal={portal} />
      <MonthlySummaryCard portal={portal} />
 
      <section className="flex items-center gap-4 rounded-[1.5rem] bg-attendance-permission/10 p-5 text-attendance-permission">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-attendance-permission">
          <InfoIcon className="size-6" />
        </div>
        <p className="text-base leading-7 font-medium">
          Karena hari libur, Anda tidak perlu melakukan absensi datang.
        </p>
      </section>
    </div>
  )
}
 
function LatestHistorySection({
  historyData,
  onSeeAll,
}: {
  historyData: StudentHistoryResponse | null
  onSeeAll: () => void
}) {
  const latest = useMemo(() => historyData?.history.slice(0, 5) ?? [], [historyData])
 
  if (latest.length === 0) return null
 
  return (
    <section className="rounded-[1.5rem] border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-lg font-black">Riwayat Terakhir</h3>
        <button
          type="button"
          onClick={onSeeAll}
          className="text-xs font-bold text-attendance-permission"
        >
          Lihat semua
        </button>
      </div>
      <div className="mt-5 divide-y divide-border">
        {latest.map((entry) => {
          const meta = getHistoryMeta(entry)
          return (
            <SimpleHistoryRow
              key={entry.id}
              icon={meta.icon}
              title={meta.label}
              subtitle={`${formatDate(entry.date)} ${meta.timeLabel}`}
              badge={meta.label}
              tone={meta.tone}
            />
          )
        })}
      </div>
    </section>
  )
}

function SchoolInfoCard({ portal }: { portal: StudentPortal }) {
  return (
    <section className="flex items-center gap-4 rounded-[1.5rem] border bg-card p-5 shadow-sm">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-attendance-permission/10 text-attendance-permission">
        <Building2Icon className="size-6" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-black">SMAN 1 BANTARUJEG</h3>
        <p className="mt-1 text-sm font-medium text-muted-foreground">
          Jl. Siliwangi No. 119
        </p>
        <div className="mt-3 border-t border-border/50 pt-3">
          <p className="font-bold text-sm">{portal.student.classroom}</p>
          <p className="truncate text-xs text-muted-foreground">
            Wali kelas: {portal.student.homeroom}
          </p>
        </div>
      </div>
      <ChevronRightIcon className="size-6 text-muted-foreground" />
    </section>
  )
}

function MonthlySummaryCard({ portal }: { portal: StudentPortal }) {
  return (
    <section className="rounded-[1.5rem] border bg-card p-5 shadow-sm">
      <h3 className="text-lg font-black">Ringkasan Bulan Ini</h3>
      <div className="mt-6 grid grid-cols-4 divide-x divide-border text-center">
        {summaryItems.map((item) => (
          <div key={item.key} className="px-2">
            <p className={cn("text-2xl font-black", getSummaryTextClass(item.key))}>
              {portal.summary[item.key]}
            </p>
            <p className="mt-2 text-sm font-medium text-muted-foreground">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

type HistoryTone = "holiday" | "present" | "late" | "sick" | "permission" | "absent"

const historyToneClass: Record<HistoryTone, string> = {
  holiday: "bg-attendance-permission/10 text-attendance-permission",
  present: "bg-attendance-present/10 text-attendance-present",
  late: "bg-primary/20 text-primary-foreground dark:text-primary",
  sick: "bg-destructive/10 text-destructive",
  permission: "bg-attendance-permission/10 text-attendance-permission",
  absent: "bg-destructive/10 text-destructive",
}

function SimpleHistoryRow({
  icon: Icon,
  title,
  subtitle,
  badge,
  tone,
}: {
  icon: typeof CalendarCheckIcon
  title: string
  subtitle: string
  badge: string
  tone: HistoryTone
}) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          historyToneClass[tone]
        )}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{title}</p>
        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{subtitle}</p>
      </div>
      <Badge
        className={cn(
          "rounded-full px-2 py-0.5 text-[10px] font-bold hover:opacity-90",
          historyToneClass[tone]
        )}
      >
        {badge}
      </Badge>
    </div>
  )
}

function HistoryRow({ entry }: { entry: StudentHistoryEntry }) {
  const meta = getHistoryMeta(entry)
  const Icon = meta.icon

  return (
    <div className="flex items-center gap-4 border-b py-5 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold tracking-tight">
          {formatDate(entry.date)}
        </p>
        <p className="mt-1.5 text-sm font-medium text-muted-foreground">
          {meta.timeLabel}
        </p>
      </div>
      <Badge
        className={cn(
          "shrink-0 gap-2 rounded-full px-3 py-1.5 text-sm font-bold hover:opacity-90",
          historyToneClass[meta.tone]
        )}
      >
        <Icon className="size-5" />
        {meta.label}
      </Badge>
    </div>
  )
}

function StudentHistoryTab({
  portal,
  historyData,
  isLoading,
  error,
  onBack,
}: {
  portal: StudentPortal
  historyData: StudentHistoryResponse | null
  isLoading: boolean
  error: string
  onBack: () => void
}) {
  const summary = historyData?.summary ?? portal.summary
  const history = historyData?.history ?? []

  return (
    <div className="space-y-6 px-5 pt-8">
      <div className="flex items-center justify-between gap-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-10 rounded-full"
          onClick={onBack}
          aria-label="Kembali ke beranda"
        >
          <ArrowLeftIcon className="size-6" />
        </Button>
        <h1 className="text-xl font-black tracking-tight">Riwayat Absensi</h1>
        <span className="size-10" aria-hidden="true" />
      </div>

      <button
        type="button"
        className="flex h-16 w-full items-center justify-between rounded-2xl border bg-card px-5 text-left shadow-sm"
      >
        <div className="flex items-center gap-4 text-base font-semibold">
          <CalendarCheckIcon className="size-5 text-foreground" />
          <span>{formatMonthLabel(historyData?.month ?? portal.today.slice(0, 7))}</span>
        </div>
        <ChevronRightIcon className="size-6 rotate-90 text-muted-foreground" />
      </button>

      <section className="rounded-[1.5rem] border bg-card p-4 shadow-lg shadow-foreground/5">
        <div className="grid grid-cols-4 gap-3">
          {summaryItems.map((item) => (
            <div
              key={item.key}
              className="rounded-2xl border bg-card px-2 py-4 text-center shadow-sm"
            >
              <p className={cn("text-2xl font-black", getSummaryTextClass(item.key))}>
                {summary[item.key]}
              </p>
              <p className="mt-2 text-[10px] font-semibold leading-none text-muted-foreground sm:text-xs">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Gagal memuat riwayat</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <section className="rounded-[1.5rem] bg-card px-5 shadow-sm">
        {isLoading ? (
          <div className="py-10 text-center text-sm font-medium text-muted-foreground">
            Memuat data dari database...
          </div>
        ) : history.length > 0 ? (
          history.map((entry) => <HistoryRow key={entry.id} entry={entry} />)
        ) : (
          <div className="py-10 text-center text-sm font-medium text-muted-foreground">
            Belum ada data absensi pada bulan ini.
          </div>
        )}
      </section>

      <section className="rounded-[1.5rem] bg-attendance-permission/10 p-5 text-attendance-permission">
        <div className="flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-attendance-permission">
            <InfoIcon className="size-6" />
          </div>
          <div>
            <h2 className="text-sm font-black">Keterangan Status</h2>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-3 text-xs font-medium text-muted-foreground">
              <StatusLegend icon={CheckCircle2Icon} label="Hadir" tone="present" />
              <StatusLegend icon={XIcon} label="Sakit" tone="sick" />
              <StatusLegend icon={CalendarCheckIcon} label="Izin" tone="permission" />
              <StatusLegend icon={XIcon} label="Alfa" tone="absent" />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function StatusLegend({
  icon: Icon,
  label,
  tone,
}: {
  icon: typeof CheckCircle2Icon
  label: string
  tone: HistoryTone
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className={cn("size-4", historyToneClass[tone])} />
      {label}
    </span>
  )
}

function getHistoryMeta(entry: StudentHistoryEntry) {
  const status = entry.status.toLowerCase()
  const isLate = status === "hadir" && Number(entry.late_minutes || 0) > 0

  if (isLate) {
    return {
      label: "Terlambat",
      tone: "late" as const,
      icon: ClockIcon,
      timeLabel: formatAttendanceTime(entry),
    }
  }

  if (status === "hadir") {
    return {
      label: "Hadir",
      tone: "present" as const,
      icon: CheckCircle2Icon,
      timeLabel: formatAttendanceTime(entry),
    }
  }

  if (status === "sakit") {
    return {
      label: "Sakit",
      tone: "sick" as const,
      icon: XIcon,
      timeLabel: "Sakit",
    }
  }

  if (status === "izin") {
    return {
      label: "Izin",
      tone: "permission" as const,
      icon: CalendarCheckIcon,
      timeLabel: "Izin",
    }
  }

  if (status === "alfa") {
    return {
      label: "Alfa",
      tone: "absent" as const,
      icon: XIcon,
      timeLabel: "Alfa",
    }
  }

  return {
    label: entry.status,
    tone: "holiday" as const,
    icon: CalendarCheckIcon,
    timeLabel: entry.status,
  }
}

function getSummaryTextClass(key: (typeof summaryItems)[number]["key"]) {
  if (key === "hadir") return "text-attendance-present"
  if (key === "sakit") return "text-orange-500"
  if (key === "izin") return "text-attendance-permission"
  if (key === "alfa") return "text-destructive"
  return "text-muted-foreground"
}

function formatAttendanceTime(entry: StudentHistoryEntry) {
  if (entry.status.toLowerCase() === "belum") return "-"
  if (entry.attendance_time) return entry.attendance_time

  if (entry.date && !isMidnightInJakarta(entry.date)) {
    return formatTimeInJakarta(addHours(entry.date, 7))
  }

  const source = entry.created_at || entry.updated_at
  if (!source) return "-"

  return formatTimeInJakarta(source)
}

function formatMonthLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}-01T00:00:00+07:00`))
}

function StudentProfileTab({
  portal,
  initials,
  onLogout,
}: {
  portal: StudentPortal
  initials: string
  onLogout: () => void
}) {
  return (
    <div className="flex flex-1 flex-col bg-slate-50 pb-8">
      {/* Blue Header Section */}
      <section className="relative flex flex-col items-center bg-[#1e5ae6] px-6 pt-14 pb-20 text-white">
        <h1 className="text-lg font-bold">Profil</h1>

        <div className="relative mt-8">
          <div className="flex size-32 items-center justify-center rounded-full border-[6px] border-white/30 bg-white shadow-2xl">
            <div className="size-full overflow-hidden rounded-full">
              {portal.student.photo ? (
                <img
                  src={portal.student.photo}
                  alt={portal.student.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-100 text-3xl font-black text-[#1e5ae6]">
                  {initials}
                </div>
              )}
            </div>
          </div>
          <button className="absolute right-0 bottom-1 flex size-10 items-center justify-center rounded-full border-[3px] border-white bg-white text-slate-600 shadow-lg transition-transform hover:scale-110">
            <PencilIcon className="size-5" />
          </button>
        </div>

        <div className="mt-6 text-center">
          <h2 className="text-2xl font-black tracking-tight">
            {portal.student.name}
          </h2>
          <p className="mt-1.5 text-sm font-medium opacity-90">
            NISN: {portal.student.nis}
          </p>
          <p className="mt-1 text-sm font-medium opacity-90">
            {portal.student.classroom}
          </p>
          <p className="mt-0.5 text-sm font-medium opacity-90">
            SMAN 1 BANTARUJEG
          </p>
        </div>
      </section>

      {/* Menu Sections */}
      <div className="relative -mt-8 space-y-4 px-5">
        {/* Data Diri */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-3 border-b px-5 py-4">
            <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <UserIcon className="size-5" />
            </div>
            <h3 className="font-bold">Data Diri</h3>
          </div>
          <div className="divide-y">
            <ProfileMenuItem
              icon={UserIcon}
              label="Nama Lengkap"
              value={portal.student.name}
            />
            <ProfileMenuItem
              icon={BadgeCheckIcon}
              label="NISN"
              value={portal.student.nis}
            />
            <ProfileMenuItem
              icon={BookOpenIcon}
              label="Kelas"
              value={portal.student.classroom}
            />
            <ProfileMenuItem
              icon={SchoolIcon}
              label="Sekolah"
              value="SMAN 1 BANTARUJEG"
            />
          </div>
        </div>

        {/* Pengaturan Akun */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-3 border-b px-5 py-4">
            <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <LockIcon className="size-5" />
            </div>
            <h3 className="font-bold">Pengaturan Akun</h3>
          </div>
          <div className="divide-y">
            <ProfileMenuItem icon={LockIcon} label="Ubah Password" />
            <ProfileMenuItem icon={BellIcon} label="Notifikasi" />
            <ProfileMenuItem icon={LanguagesIcon} label="Bahasa" />
          </div>
        </div>

        {/* Lainnya */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="flex items-center gap-3 border-b px-5 py-4">
            <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <InfoIcon className="size-5" />
            </div>
            <h3 className="font-bold">Lainnya</h3>
          </div>
          <div className="divide-y">
            <ProfileMenuItem icon={HelpCircleIcon} label="Bantuan" />
            <ProfileMenuItem icon={InfoIcon} label="Tentang Aplikasi" />
            <ProfileMenuItem icon={ShieldCheckIcon} label="Kebijakan Privasi" />
            <ProfileMenuItem icon={FileTextIcon} label="Syarat & Ketentuan" />
          </div>
        </div>

        {/* Logout Button */}
        <button
          onClick={onLogout}
          className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl border bg-card font-bold text-destructive shadow-sm transition-colors hover:bg-destructive/5"
        >
          <LogOutIcon className="size-6" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  )
}

function ProfileMenuItem({
  icon: Icon,
  label,
  value,
}: {
  icon: any
  label: string
  value?: string
}) {
  return (
    <button className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50">
      <div className="flex items-center gap-4 min-w-0">
        <Icon className="size-5 shrink-0 text-slate-400" />
        <span className="text-sm font-medium text-slate-700">{label}</span>
      </div>
      <div className="flex items-center gap-3 min-w-0">
        {value && (
          <span className="truncate text-sm font-bold text-slate-900">
            {value}
          </span>
        )}
        <ChevronRightIcon className="size-5 shrink-0 text-slate-300" />
      </div>
    </button>
  )
}

function StudentBottomNav({
  activeTab,
  onTabChange,
}: {
  activeTab: StudentTab
  onTabChange: (tab: StudentTab) => void
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px] border-t bg-card/95 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] backdrop-blur">
      <div className="grid grid-cols-4 gap-1">
        {studentTabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.value

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => onTabChange(tab.value)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-sm font-bold text-muted-foreground transition-colors",
                isActive && "text-attendance-permission"
              )}
            >
              <Icon className={cn("size-6", isActive && "fill-current")} />
              <span>{tab.label}</span>
              <span
                className={cn(
                  "h-1 w-8 rounded-full bg-transparent",
                  isActive && "bg-attendance-permission"
                )}
              />
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-bold">{value}</span>
    </div>
  )
}

function getCurrentPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    })
  })
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
  }).format(parseJakartaDate(value))
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(parseJakartaDate(value))
}

function parseJakartaDate(value: string) {
  const dateOnly = String(value || "").slice(0, 10)
  const date = new Date(`${dateOnly}T00:00:00+07:00`)

  if (!Number.isNaN(date.getTime())) return date

  return new Date()
}

function formatClockWithSecond(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(value)
    .replaceAll(".", ":")
}

function formatTimeInJakarta(date: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(date))
}

function isMidnightInJakarta(date: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date(date))

  const hour = parts.find((part) => part.type === "hour")?.value
  const minute = parts.find((part) => part.type === "minute")?.value

  return hour === "00" && minute === "00"
}

function addHours(date: string, hours: number) {
  return new Date(new Date(date).getTime() + hours * 60 * 60 * 1000)
}

function formatTimeRange(start?: string | null, deadline?: string | null) {
  if (!start && !deadline) return "Belum diatur"
  if (start && deadline)
    return `${start.slice(0, 5)} - ${deadline.slice(0, 5)} WIB`
  return `${(start || deadline || "").slice(0, 5)} WIB`
}
