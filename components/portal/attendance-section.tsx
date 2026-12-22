"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import {
  Building2Icon,
  CalendarOffIcon,
  CameraOffIcon,
  CheckCircle2Icon,
  InfoIcon,
  LocateFixedIcon,
  LogInIcon,
  MapIcon,
  RadioIcon,
  SparklesIcon,
  SunIcon,
  XCircleIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { SCHOOL_INFO, formatShortDate, splitClock } from "@/lib/portal-utils"
import type {
  StudentPortal,
  LocationState,
  StatTone,
  HistoryTone,
  StudentHistoryEntry,
  HistoryFilter,
} from "@/types/portal"

export function AbsenHeader() {
  return (
    <header className="flex items-center justify-between gap-3 pt-2">
      <div>
        <p className="a-lbl">Presensi Datang</p>
        <h1 className="mt-1.5 text-[22px] leading-tight font-bold tracking-tight text-foreground">
          Absen di mana saja.
        </h1>
      </div>
      <span className="a-mono shrink-0 rounded-md border border-border px-2 py-1 text-[10px] font-semibold text-muted-foreground">
        REKAPIN
      </span>
    </header>
  )
}

export function AbsenMainCard({
  portal,
  now,
  hasCheckedIn,
  isHoliday,
  controlStatus,
  attendanceTime,
  lateMinutes,
  isCheckingIn,
  locationState,
  locationDistance,
  onCheckLocation,
  onCheckIn,
}: {
  portal: StudentPortal
  now: Date
  hasCheckedIn: boolean
  isHoliday: boolean
  controlStatus: StudentPortal["attendance_control"]
  attendanceTime: string | null
  lateMinutes: number
  isCheckingIn: boolean
  locationState: LocationState
  locationDistance: number | null
  onCheckLocation: () => void
  onCheckIn: () => void
}) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])
  // Form absen dimatikan admin / tanggal tanpa absen (bukan hari libur).
  const isInactive =
    Boolean(controlStatus && !controlStatus.active) && !isHoliday
  const statusPill = getStatusPill({
    hasCheckedIn,
    isHoliday,
    isInactive,
    inactiveReason: controlStatus?.reason ?? null,
    locationState,
    locationDistance,
    attendanceTime,
    lateMinutes,
  })
  const buttonState = getButtonState({
    hasCheckedIn,
    isHoliday,
    isInactive,
    isCheckingIn,
    attendanceTime,
    lateMinutes,
  })
  const StatusIcon = statusPill.icon
  const ButtonIcon = buttonState.icon
  const gpsActive = Boolean(portal.settings?.is_gps_active)
  const radius = portal.settings?.radius

  return (
    <section className="a-card">
      {/* Jam besar monospace */}
      <div className="px-5 pt-[15px] pb-4 text-center">
        <p className="a-lbl">Waktu Sekarang (WIB)</p>
        <p className="a-num mt-2 text-[44px] text-foreground">
          {hour}
          <span className="text-muted-foreground">:</span>
          {minute}
          <span className="text-muted-foreground">:</span>
          {second}
        </p>
        <p className="mt-2 text-xs font-medium text-muted-foreground">
          {formatShortDate(portal.today)}
        </p>
      </div>

      {isHoliday || isInactive ? (
        <div className="flex flex-col items-center gap-3 px-5 pb-5">
          <HolidayIllustration />
          <div className="text-center">
            <p className="text-[15px] font-bold tracking-tight text-foreground">
              {isInactive
                ? "Absensi Dinonaktifkan"
                : portal.holiday?.name || "Hari Libur"}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              {isInactive
                ? (controlStatus?.reason ?? "Form absensi tidak tersedia hari ini")
                : "Absensi tidak aktif hari ini"}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-center px-5">
            <span className={cn("a-status", statusPill.tone)}>
              <i />
              {statusPill.label}
            </span>
          </div>
          <div className="mt-4">
            <SchoolIllustration />
          </div>
        </>
      )}

      <div className="a-perf" />

      <ul className="px-5 pt-1 pb-2">
        <InfoRow
          icon={Building2Icon}
          label="Sekolah"
          value={SCHOOL_INFO.name}
        />
        <InfoRow icon={MapIcon} label="Alamat" value={SCHOOL_INFO.address} />
        <InfoRow
          icon={LocateFixedIcon}
          label="Metode Presensi"
          value={gpsActive ? "GPS (Lokasi)" : "Tanpa Verifikasi GPS"}
        />
        <InfoRow
          icon={RadioIcon}
          label="Jangkauan Radius"
          value={radius ? `${radius} meter` : "Tidak Dibatasi"}
        />
      </ul>

      {!isHoliday && !isInactive ? (
        <div className="space-y-2.5 px-5 pt-2 pb-5">
          {/* Status lokasi */}
          {locationState !== "idle" ? (
            <div
              className={cn(
                "flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold",
                locationState === "inside" &&
                  "border-attendance-present/30 bg-attendance-present/8 text-attendance-present",
                locationState === "outside" &&
                  "border-destructive/30 bg-destructive/8 text-destructive",
                locationState === "checking" &&
                  "border-border bg-secondary text-muted-foreground",
                locationState === "error" &&
                  "border-destructive/30 bg-destructive/8 text-destructive"
              )}
            >
              <span className="flex items-center gap-2">
                <StatusIcon className="size-4" />
                {statusPill.label}
              </span>
              {locationState === "checking" ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : locationDistance !== null ? (
                <span className="a-mono">{locationDistance} m</span>
              ) : null}
            </div>
          ) : null}

          {/* Tombol utama:
              - checking  -> indikator mengecek otomatis
              - inside    -> Absen Sekarang (buka kamera)
              - outside   -> status + cek ulang
              - error     -> status + cek ulang */}
          {locationState === "checking" ? (
            <div className="a-btn pointer-events-none flex w-full items-center justify-center gap-2 opacity-80">
              <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Mengecek lokasi &amp; jarak...
            </div>
          ) : locationState === "inside" ? (
            <button
              type="button"
              onClick={onCheckIn}
              disabled={buttonState.disabled || isCheckingIn}
              className="a-btn flex w-full items-center justify-center gap-2 transition-transform active:scale-[0.99]"
            >
              <ButtonIcon className="size-4" />
              {isCheckingIn ? "Menyimpan absensi..." : "Absen Datang Sekarang"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCheckLocation}
              className="a-btn flex w-full items-center justify-center gap-2 transition-transform active:scale-[0.99]"
            >
              <LocateFixedIcon className="size-4" />
              {locationState === "outside" ? "Cek Lokasi" : "Cek Lokasi"}
            </button>
          )}
        </div>
      ) : null}
    </section>
  )
}

export function HolidayHero({
  portal,
  now,
}: {
  portal: StudentPortal
  now: Date
}) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])
  const isWeekend = Boolean(portal.holiday?.isWeekend)
  const holidayName =
    portal.holiday?.name || (isWeekend ? "Akhir Pekan" : "Hari Libur Nasional")
  const pillLabel = isWeekend ? "Akhir Pekan" : "Hari Libur"

  return (
    <div className="flex flex-col gap-3.5">
      <section className="a-card">
        {/* Top: pill libur + jam */}
        <div className="flex items-center justify-between gap-3 px-5 pt-[15px] pb-4">
          <span className="a-status text-primary">
            <i />
            {pillLabel}
          </span>
          <span className="a-num text-[22px] text-foreground">
            {hour}
            <span className="text-muted-foreground">:</span>
            {minute}
            <span className="text-muted-foreground">:</span>
            {second}
          </span>
        </div>

        <HolidayIllustration />

        <div className="px-5 pt-4 pb-3.5 text-center">
          <p className="a-lbl">Selamat Libur</p>
          <h2 className="mt-1.5 text-[26px] leading-tight font-bold tracking-tight text-balance text-foreground">
            {holidayName}
          </h2>
          <p className="mt-1.5 text-xs font-medium text-muted-foreground">
            {formatShortDate(portal.today)}
          </p>
        </div>

        <div className="a-perf" />

        <div className="flex items-start gap-3 px-5 pt-4 pb-3.5">
          <span className="a-ico a-ico-amber shrink-0">
            <SparklesIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold tracking-tight text-foreground">
              Absensi nonaktif hari ini
            </p>
            <p className="mt-0.5 text-xs leading-5 font-medium text-muted-foreground">
              Nikmati waktu istirahatmu. Sampai jumpa kembali di hari sekolah
              berikutnya.
            </p>
          </div>
        </div>
      </section>

      <section className="a-card">
        <div className="flex items-start gap-3 px-5 py-[18px]">
          <span className="a-ico a-ico-blue shrink-0">
            <Building2Icon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="a-lbl">Sekolah</p>
            <p className="mt-0.5 truncate text-sm font-semibold tracking-tight text-foreground">
              {SCHOOL_INFO.name}
            </p>
            <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
              {SCHOOL_INFO.address}
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

export function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2Icon
  label: string
  value: string
}) {
  return (
    <li className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
      <span className="a-ico shrink-0">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="a-bar-key">{label}</p>
        <p className="mt-0.5 truncate text-[13px] font-semibold text-foreground">
          {value}
        </p>
      </div>
    </li>
  )
}

export function SchoolIllustration() {
  return (
    <Image
      src="/img/school.webp"
      alt="Ilustrasi sekolah dengan pin lokasi"
      width={1280}
      height={677}
      priority
      className="h-auto w-full object-contain"
    />
  )
}

export function HolidayIllustration() {
  return (
    <Image
      src="/img/holiday.webp"
      alt="Ilustrasi hari libur"
      width={600}
      height={400}
      className="h-auto w-full"
      priority={false}
    />
  )
}

function getStatusPill({
  hasCheckedIn,
  isHoliday,
  isInactive,
  inactiveReason,
  locationState,
  locationDistance,
  attendanceTime,
  lateMinutes,
}: {
  hasCheckedIn: boolean
  isHoliday: boolean
  isInactive: boolean
  inactiveReason: string | null
  locationState: LocationState
  locationDistance: number | null
  attendanceTime: string | null
  lateMinutes: number
}) {
  if (isInactive) {
    return {
      label: inactiveReason ?? "Absensi tidak aktif",
      icon: CalendarOffIcon,
      tone: "text-destructive",
    }
  }
  if (isHoliday) {
    return {
      label: "Hari libur, absensi tidak aktif",
      icon: SunIcon,
      tone: "text-primary",
    }
  }
  if (hasCheckedIn) {
    return {
      label: attendanceTime
        ? lateMinutes > 0
          ? `Absen tercatat ${attendanceTime} · telat ${lateMinutes}m`
          : `Absen tercatat pukul ${attendanceTime}`
        : "Absensi sudah tercatat",
      icon: CheckCircle2Icon,
      tone: "text-attendance-present",
    }
  }
  if (locationState === "checking") {
    return {
      label: "Mengecek lokasi…",
      icon: LocateFixedIcon,
      tone: "text-muted-foreground",
    }
  }
  if (locationState === "inside") {
    return {
      label: "Anda berada dalam area sekolah",
      icon: CheckCircle2Icon,
      tone: "text-attendance-present",
    }
  }
  if (locationState === "outside") {
    return {
      label:
        locationDistance !== null
          ? `Di luar radius (${locationDistance} m)`
          : "Di luar radius sekolah",
      icon: XCircleIcon,
      tone: "text-destructive",
    }
  }
  if (locationState === "error") {
    return {
      label: "Izinkan akses GPS",
      icon: XCircleIcon,
      tone: "text-destructive",
    }
  }
  return {
    label: "Menyiapkan lokasi…",
    icon: LocateFixedIcon,
    tone: "text-muted-foreground",
  }
}

function getButtonState({
  hasCheckedIn,
  isHoliday,
  isInactive,
  isCheckingIn,
  attendanceTime,
  lateMinutes,
}: {
  hasCheckedIn: boolean
  isHoliday: boolean
  isInactive: boolean
  isCheckingIn: boolean
  attendanceTime: string | null
  lateMinutes: number
}) {
  if (isInactive) {
    return {
      label: "Absensi Dinonaktifkan",
      icon: CalendarOffIcon,
      disabled: true,
    }
  }
  if (isHoliday) {
    return {
      label: "Absensi libur",
      icon: SunIcon,
      disabled: true,
    }
  }
  if (hasCheckedIn) {
    return {
      label: attendanceTime
        ? lateMinutes > 0
          ? `Sudah absen (terlambat ${lateMinutes}m)`
          : `Sudah absen pukul ${attendanceTime}`
        : "Sudah absen hari ini",
      icon: CheckCircle2Icon,
      disabled: true,
    }
  }
  if (isCheckingIn) {
    return {
      label: "Memproses lokasi…",
      icon: LogInIcon,
      disabled: true,
    }
  }
  return {
    label: "Absen Datang Sekarang",
    icon: LogInIcon,
    disabled: false,
  }
}

// ─── Selfie Camera Modal (absen pakai wajah) ──────────────────────
export function SelfieCameraModal({
  open,
  onConfirm,
  onCancel,
}: {
  open: boolean
  onConfirm: (photoBlob: Blob | null) => void
  onCancel: () => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [camError, setCamError] = useState("")
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!open) {
      // cleanup saat tutup
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop()
        streamRef.current = null
      }
      setCamError("")
      return
    }

    let cancelled = false
    async function startCamera() {
      setStarting(true)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1080 },
            height: { ideal: 1440 },
          },
          audio: false,
        })
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
          // Tunggu frame pertama benar2 ter-decode agar capture tidak blur/blank
          await new Promise<void>((resolve) => {
            const v = videoRef.current
            if (!v) return resolve()
            if (v.readyState >= 2) return resolve()
            v.onloadeddata = () => resolve()
            setTimeout(resolve, 1500)
          })
        }
      } catch {
        setCamError(
          "Tidak bisa membuka kamera. Izinkan akses kamera di browser Anda."
        )
      } finally {
        setStarting(false)
      }
    }
    void startCamera()

    return () => {
      cancelled = true
    }
  }, [open])

  function captureAndSubmit() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    // Coba trigger auto-focus via ImageCapture API bila tersedia
    try {
      const track = streamRef.current?.getVideoTracks()[0]
      if (track && "ImageCapture" in window) {
        const ic = new (
          window as unknown as {
            ImageCapture: new (t: MediaStreamTrack) => {
              takePhoto?: () => Promise<Blob>
            }
          }
        ).ImageCapture(track)
        void ic.takePhoto?.().catch(() => {})
      }
    } catch {
      /* fallback ke grabFrame di bawah */
    }
    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    // Mirror horizontal agar sesuai preview selfie
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0)
    // stop kamera setelah foto
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop()
      streamRef.current = null
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          onCancel()
          return
        }
        // Auto kirim: langsung absen tanpa langkah konfirmasi
        onConfirm(blob)
      },
      "image/jpeg",
      0.92
    )
  }

  if (!open) return null

  return (
    // Kamera vertikal penuh layar seperti aplikasi kamera HP
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[430px] flex-col bg-black">
      {/* Bar atas */}
      <div className="flex shrink-0 items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-3">
        <p className="text-[13px] font-bold tracking-tight text-white">
          "Foto Wajah untuk Absen"
        </p>
        <button
          onClick={onCancel}
          aria-label="Tutup kamera"
          className="flex size-9 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white transition active:scale-95"
        >
          ✕
        </button>
      </div>

      {/* Viewport 3:4 — bingkai vertikal seperti kamera HP */}
      <div className="relative mx-auto aspect-[3/4] w-full max-w-[430px] flex-1 overflow-hidden bg-black">
        {camError ? (
          <div className="absolute inset-0 flex items-center justify-center px-8">
            <div className="rounded-2xl border border-destructive/40 bg-black/60 p-5 text-center backdrop-blur">
              <CameraOffIcon className="mx-auto size-7 text-destructive" />
              <p className="mt-2.5 text-[13px] leading-relaxed font-medium text-white">
                {camError}
              </p>
              <button
                onClick={onCancel}
                className="mt-4 h-11 w-full rounded-xl bg-white px-4 text-sm font-bold text-black active:scale-[0.98]"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 h-full w-full scale-x-[-1] object-cover"
            />
            {/* Bingkai oval panduan wajah */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="aspect-[3/4] h-[62%] rounded-[50%] border-2 border-dashed border-white/50" />
            </div>
            {/* Top & bottom shade ala kamera HP */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 to-transparent" />
          </>
        )}
      </div>

      {/* Kontrol bawah gaya kamera HP */}
      <div className="shrink-0 px-6 pt-5 pb-[calc(env(safe-area-inset-bottom)+22px)]">
        {!camError ? (
          <>
            <p className="mb-4 text-center text-[11.5px] font-medium text-white/70">
              Posisikan wajah di dalam garis, lalu ketuk tombol kamera — foto
              langsung dikirim
            </p>
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={captureAndSubmit}
                disabled={starting}
                aria-label="Ambil foto dan absen"
                className="flex size-[74px] items-center justify-center rounded-full border-[3px] border-white active:scale-95 disabled:opacity-50"
              >
                <span className="size-[58px] rounded-full bg-white" />
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
