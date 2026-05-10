"use client"

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import {
  CalendarCheckIcon,
  CheckCircle2Icon,
  ClockIcon,
  GraduationCapIcon,
  LogOutIcon,
  MapPinIcon,
  ScanLineIcon,
  ShieldCheckIcon,
  SunIcon,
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
import { Separator } from "@/components/ui/separator"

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
      <div className="mx-auto flex min-h-svh w-full max-w-[430px] flex-col px-8 py-9">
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
    <div className="relative flex flex-1 flex-col overflow-hidden rounded-[2.25rem] border bg-card p-6 shadow-sm">
      <div className="pointer-events-none absolute -top-24 -right-24 size-56 rounded-full bg-attendance-permission/10" />
      <div className="pointer-events-none absolute top-20 -left-20 size-44 rounded-full bg-primary/25" />
      <div className="pointer-events-none absolute top-28 -right-16 h-44 w-64 rotate-6 rounded-[2rem] border bg-background/90 p-5 opacity-45 shadow-sm backdrop-blur">
        <div className="flex items-center justify-between">
          <div>
            <div className="h-2 w-16 rounded-full bg-attendance-permission/70" />
            <div className="mt-2 h-2 w-24 rounded-full bg-muted" />
          </div>
          <div className="size-10 rounded-2xl bg-secondary" />
        </div>
        <div className="mt-7 flex h-14 items-end gap-1.5">
          {[18, 34, 24, 44, 28, 38, 20, 48, 30, 40, 22, 36].map(
            (height, index) => (
              <span
                key={index}
                className="w-1.5 rounded-full bg-foreground/70"
                style={{ height }}
              />
            )
          )}
        </div>
        <div className="mt-4 h-2 w-32 rounded-full bg-muted" />
      </div>
      <div className="pointer-events-none absolute top-44 right-4 flex size-40 items-center justify-center rounded-full border border-attendance-permission/20 opacity-60">
        <div className="size-28 rounded-full border border-attendance-permission/25" />
        <MapPinIcon className="absolute size-8 text-attendance-permission" />
      </div>
      <div className="pointer-events-none absolute right-8 bottom-28 grid grid-cols-3 gap-2 opacity-40">
        {Array.from({ length: 9 }).map((_, index) => (
          <span
            key={index}
            className="size-1.5 rounded-full bg-muted-foreground"
          />
        ))}
      </div>

      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-attendance-permission text-attendance-permission-foreground shadow-sm">
            <ShieldCheckIcon className="size-5" />
          </div>
          <div>
            <p className="text-base font-black tracking-tight">SIGAP</p>
            <p className="text-[10px] font-bold tracking-[0.18em] text-muted-foreground uppercase">
              Student Access
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="rounded-full">
          SMA
        </Badge>
      </div>

      <section className="relative mt-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
          <GraduationCapIcon className="size-3.5" />
          Absensi digital sekolah
        </div>
        <h1 className="mt-5 text-4xl leading-tight font-black tracking-tight">
          Halo, Siswa!
          <span className="block text-muted-foreground">
            Siap absen hari ini?
          </span>
        </h1>
        <p className="mt-4 max-w-72 text-sm leading-6 font-medium text-muted-foreground">
          Masukkan NIS dari kartu pelajar untuk masuk dan melakukan absensi
          harian.
        </p>
      </section>

      <form onSubmit={onSubmit} className="relative mt-8 space-y-5">
        <div className="rounded-[2rem] border bg-background/80 p-4 shadow-sm backdrop-blur">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-black tracking-[0.2em] text-muted-foreground uppercase">
                Kartu Pelajar
              </p>
              <p className="mt-1 text-lg font-black">Student ID Login</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="size-12 rounded-2xl"
              onClick={() => setIsScannerOpen(true)}
              aria-label="Scan barcode kartu pelajar"
            >
              <ScanLineIcon className="size-6" />
            </Button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="student-nis"
              className="text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase"
            >
              Nomor Induk Siswa
            </label>
            <Input
              id="student-nis"
              aria-label="Masukkan NIS Anda"
              inputMode="numeric"
              placeholder="Contoh: 123456"
              value={nis}
              onChange={(event) => onNisChange(event.target.value)}
              autoComplete="username"
              className="h-14 rounded-2xl border bg-card px-4 text-lg font-black tracking-[0.12em] shadow-none placeholder:text-muted-foreground/40"
              required
            />
          </div>

          <p className="mt-3 text-xs font-medium text-muted-foreground">
            Barcode kartu pelajar berisi NIS yang sama dengan data siswa aktif.
          </p>
        </div>

        <Button
          type="submit"
          className="h-14 w-full rounded-full text-sm font-black tracking-[0.18em] uppercase shadow-sm"
          disabled={isLoading}
        >
          {isLoading ? "Memeriksa NIS..." : "Masuk & Absen"}
        </Button>
      </form>

      <div className="relative mt-auto pt-8 text-center">
        <Button
          variant="ghost"
          className="h-auto rounded-full px-4 py-3 text-xs font-black tracking-[0.14em] text-muted-foreground uppercase"
          asChild
        >
          <a href="/login">Login Guru / Wali Kelas</a>
        </Button>
        <p className="mt-4 text-xs font-black text-attendance-present">
          App Version (1.0.0)
        </p>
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

  useEffect(() => {
    if (!isHolidayBlocked) return

    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [isHolidayBlocked])

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-black tracking-[0.28em] text-muted-foreground/50 uppercase">
            SIGAP
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight">
            Absensi Siswa
          </h1>
        </div>
        <Button variant="ghost" size="icon" onClick={onLogout}>
          <LogOutIcon className="size-5" />
          <span className="sr-only">Keluar</span>
        </Button>
      </div>

      <section className="mt-8 rounded-[2rem] border bg-card p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <Avatar className="size-16 border">
            <AvatarImage
              src={portal.student.photo ?? undefined}
              alt={portal.student.name}
            />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
              Selamat datang
            </p>
            <h2 className="mt-1 truncate text-xl font-black">
              {portal.student.name}
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="secondary">NIS {portal.student.nis}</Badge>
              <Badge variant="outline">{portal.student.classroom}</Badge>
            </div>
          </div>
        </div>

        <Separator className="my-6" />

        <div className="grid gap-3 text-sm">
          <DetailRow label="Wali kelas" value={portal.student.homeroom} />
          <DetailRow label="Tanggal" value={formatDate(portal.today)} />
          <DetailRow
            label="Jam masuk"
            value={formatTimeRange(
              portal.settings?.start_time,
              portal.settings?.deadline_time
            )}
          />
        </div>
      </section>

      {isHolidayBlocked ? (
        <HolidayPanel
          now={now}
          date={portal.today}
          holidayName={portal.holiday.name}
        />
      ) : (
        <section className="mt-5 rounded-[2rem] bg-attendance-permission p-6 text-attendance-permission-foreground shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold opacity-80">Status Hari Ini</p>
              <p className="mt-2 text-4xl font-black">
                {portal.attendance?.status ?? "Belum"}
              </p>
              <p className="mt-2 text-sm font-semibold opacity-80">
                {portal.attendance
                  ? `Update ${formatDateTime(portal.attendance.updated_at)}`
                  : "Anda belum melakukan absensi hari ini"}
              </p>
            </div>
            <div className="rounded-2xl bg-background/20 p-3">
              <CalendarCheckIcon className="size-7" />
            </div>
          </div>
        </section>
      )}

      <section className="mt-5 grid grid-cols-2 gap-3">
        <MiniInfo
          icon={MapPinIcon}
          label="GPS"
          value={
            portal.settings?.is_gps_active
              ? `${portal.settings.radius ?? "-"} m`
              : "Nonaktif"
          }
        />
        <MiniInfo
          icon={ClockIcon}
          label="Terlambat"
          value={
            portal.attendance?.late_minutes
              ? `${portal.attendance.late_minutes} menit`
              : "0 menit"
          }
        />
      </section>

      <Button
        onClick={onCheckIn}
        className="mt-6 h-14 rounded-full text-xs font-black tracking-[0.28em] uppercase"
        disabled={isCheckingIn || isHolidayBlocked}
      >
        <MapPinIcon className="size-4" />
        {isHolidayBlocked
          ? "Absensi Libur"
          : isCheckingIn
            ? "Mengambil Lokasi..."
            : "Absen Hadir"}
      </Button>

      <section className="mt-7">
        <h3 className="text-sm font-black tracking-[0.18em] text-muted-foreground uppercase">
          Rekap Bulan Ini
        </h3>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {summaryItems.map((item) => (
            <div
              key={item.key}
              className="rounded-2xl border bg-card p-3 text-center shadow-sm"
            >
              <p className="text-xl font-black">{portal.summary[item.key]}</p>
              <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function HolidayPanel({
  now,
  date,
  holidayName,
}: {
  now: Date
  date: string
  holidayName: string | null
}) {
  return (
    <section className="mt-5 overflow-hidden rounded-[2.25rem] border bg-card p-6 text-center shadow-sm">
      <div className="mx-auto flex w-fit items-center gap-2 rounded-full border bg-secondary px-4 py-2 text-xs font-black tracking-[0.28em] text-muted-foreground uppercase">
        <span className="size-2 rounded-full bg-destructive" />
        Hari Libur
      </div>

      <div className="mt-8 flex items-end justify-center font-light tracking-tight text-foreground">
        <span className="text-7xl leading-none">{formatClock(now)}</span>
        <span className="mb-2 text-3xl text-muted-foreground">
          :{formatSecond(now)}
        </span>
      </div>

      <p className="mt-4 text-sm font-black tracking-[0.26em] text-muted-foreground uppercase">
        {formatShortDate(date)}
      </p>

      <div className="mt-8 rounded-[2rem] border bg-secondary/40 px-5 py-8">
        <SunIcon className="mx-auto size-10 text-primary" />
        <h2 className="mt-5 text-sm font-black tracking-[0.22em] text-muted-foreground uppercase">
          Nikmati Hari Libur
        </h2>
        <p className="mx-auto mt-3 max-w-56 text-sm leading-6 font-semibold text-muted-foreground">
          {holidayName || "Absensi hari ini dinonaktifkan oleh sekolah."}
        </p>
      </div>
    </section>
  )
}

function MiniInfo({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPinIcon
  label: string
  value: string
}) {
  return (
    <div className="rounded-3xl border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        <p className="text-xs font-bold uppercase">{label}</p>
      </div>
      <p className="mt-2 text-lg font-black">{value}</p>
    </div>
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
  }).format(new Date(`${value}T00:00:00+07:00`))
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(`${value}T00:00:00+07:00`))
}

function formatClock(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(value)
    .replace(".", ":")
}

function formatSecond(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    second: "2-digit",
  }).format(value)
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

function formatTimeRange(start?: string | null, deadline?: string | null) {
  if (!start && !deadline) return "Belum diatur"
  if (start && deadline)
    return `${start.slice(0, 5)} - ${deadline.slice(0, 5)} WIB`
  return `${(start || deadline || "").slice(0, 5)} WIB`
}
