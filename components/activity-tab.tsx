"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CameraIcon,
  CheckCircle2Icon,
  ClockIcon,
  Loader2Icon,
  MapPinIcon,
  RefreshCwIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

interface ActivityItem {
  id: number
  name: string
  activity_date: string
  is_all_classes: boolean
  start_time: string | null
  end_time: string | null
  already_attended: boolean
  attendance_status: string | null
}

interface ActivityTabProps {
  studentId: number
  onBack: () => void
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

function formatTanggalSingkat(dateStr: string) {
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "short",
    })
  } catch {
    return dateStr
  }
}

function isHariIni(dateStr: string) {
  const today = new Date().toISOString().split("T")[0]
  return dateStr === today
}

function isMasaLalu(dateStr: string) {
  const today = new Date().toISOString().split("T")[0]
  return dateStr < today
}

function isMasaDepan(dateStr: string) {
  const today = new Date().toISOString().split("T")[0]
  return dateStr > today
}

// Window status kegiatan untuk "hari ini" (return null kalau kegiatan bukan hari ini).
// todayStr + nowHHMM supaya render pure (tidak pakai Date.now() — biar tidak re-render tiap detik).
function activityWindowStatus(
  activityDate: string,
  startTime: string | null,
  endTime: string | null,
  nowHHMM: string
): {
  state: "open" | "upcoming" | "closed"
  start: string
  end: string
} | null {
  if (!isHariIni(activityDate)) return null
  if (!startTime && !endTime) return null // full-day
  const start = startTime ?? "00:00"
  const end = endTime ?? "23:59"
  if (nowHHMM < start) return { state: "upcoming", start, end }
  if (nowHHMM > end) return { state: "closed", start, end }
  return { state: "open", start, end }
}

function currentJakartaHHMM(): string {
  // Asia/Jakarta = UTC+7, no DST.
  const now = new Date()
  const utc = now.getTime() + now.getTimezoneOffset() * 60_000
  const wib = new Date(utc + 7 * 3600_000)
  return wib.toTimeString().slice(0, 5)
}

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Browser tidak mendukung GPS/geolocation"))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    })
  })
}

function calcDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const earthRadius = 6371e3
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) *
      Math.cos(phi2) *
      Math.sin(deltaLambda / 2) *
      Math.sin(deltaLambda / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return earthRadius * c
}

export function ActivityTab({ studentId, onBack }: ActivityTabProps) {
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [checkingId, setCheckingId] = useState<number | null>(null)
  const [gpsState, setGpsState] = useState<
    "idle" | "checking" | "inside" | "outside" | "error"
  >("idle")
  const [gpsError, setGpsError] = useState("")
  const [gpsDistance, setGpsDistance] = useState<number | null>(null)
  const [cameraId, setCameraId] = useState<number | null>(null)
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [pendingLat, setPendingLat] = useState<number | null>(null)
  const [pendingLng, setPendingLng] = useState<number | null>(null)
  // HH:MM Jakarta untuk hitung window absen. Update tiap 30 detik.
  const [nowHHMM, setNowHHMM] = useState(() => currentJakartaHHMM())
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  async function load() {
    try {
      const res = await fetch(
        `/api/student-activity-activities?student_id=${studentId}`,
        { cache: "no-store" }
      )
      if (!res.ok) return
      const data = await res.json()
      setActivities(data.activities || [])
    } catch {
      toast.error("Gagal memuat daftar kegiatan")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [studentId])

  // Tick jam Jakarta tiap 30 detik — biar status "Tunggu / Tutup / Buka" update otomatis.
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowHHMM(currentJakartaHHMM())
    }, 30_000)
    return () => window.clearInterval(id)
  }, [])

  async function handleCheckIn(activityId: number) {
    setCheckingId(activityId)
    setGpsState("checking")
    setGpsError("")
    setGpsDistance(null)
    try {
      const position = await getCurrentPosition()
      const lat = position.coords.latitude
      const lng = position.coords.longitude
      const settingsRes = await fetch("/api/attendance-settings")
      const settings = await settingsRes.json()
      if (settings?.latitude && settings.longitude) {
        const dist = calcDistanceMeters(
          lat,
          lng,
          Number(settings.latitude),
          Number(settings.longitude)
        )
        setGpsDistance(Math.round(dist))
        if (
          settings.is_gps_active &&
          settings.radius !== null &&
          dist > Number(settings.radius)
        ) {
          setGpsState("outside")
          setGpsError(
            `Lokasi Anda di luar radius sekolah (${Math.round(dist)} m)`
          )
          return
        }
      }
      setGpsState("inside")
      setPendingLat(lat)
      setPendingLng(lng)
      setCameraId(activityId)
      setPhotoBlob(null)
      setPhotoPreview(null)
      setTimeout(() => startCamera(), 100)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengambil lokasi"
      setGpsState("error")
      setGpsError(msg)
      toast.error(msg)
    } finally {
      setCheckingId(null)
    }
  }

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
    } catch {
      toast.error("Gagal membuka kamera. Periksa izin kamera.")
    }
  }

  function stopCamera() {
    if (videoRef.current?.srcObject) {
      const s = videoRef.current.srcObject as MediaStream
      s.getTracks().forEach((t) => t.stop())
      videoRef.current.srcObject = null
    }
  }

  function closeCamera() {
    stopCamera()
    setCameraId(null)
    setPhotoBlob(null)
    setPhotoPreview(null)
    setPendingLat(null)
    setPendingLng(null)
  }

  function capturePhoto() {
    const v = videoRef.current
    const c = canvasRef.current
    if (!v || !c) return
    c.width = v.videoWidth
    c.height = v.videoHeight
    const ctx = c.getContext("2d")
    if (!ctx) return
    ctx.drawImage(v, 0, 0)
    c.toBlob(
      (b) => {
        if (!b) return
        setPhotoBlob(b)
        setPhotoPreview(URL.createObjectURL(b))
        stopCamera()
      },
      "image/jpeg",
      0.8
    )
  }

  function retakePhoto() {
    setPhotoBlob(null)
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setPhotoPreview(null)
    setTimeout(() => startCamera(), 100)
  }

  async function confirmAttendance() {
    if (cameraId === null || pendingLat === null || pendingLng === null) return
    if (!photoBlob) {
      toast.error("Ambil foto wajah terlebih dahulu")
      return
    }
    setCheckingId(cameraId)
    try {
      const fd = new FormData()
      fd.append("student_id", String(studentId))
      fd.append("activity_id", String(cameraId))
      fd.append("latitude", String(pendingLat))
      fd.append("longitude", String(pendingLng))
      fd.append("photo", photoBlob, "selfie.jpg")
      const res = await fetch("/api/student-activity-attendance", {
        method: "POST",
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kehadiran")
      toast.success("Kehadiran kegiatan berhasil dicatat")
      closeCamera()
      await load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan")
    } finally {
      setCheckingId(null)
    }
  }

  const attended = activities.filter((a) => a.already_attended)
  const unattended = activities.filter((a) => !a.already_attended)
  const todayActivities = unattended.filter((a) => isHariIni(a.activity_date))
  const upcomingActivities = unattended.filter((a) =>
    isMasaDepan(a.activity_date)
  )
  const pastUnattended = unattended.filter((a) => isMasaLalu(a.activity_date))

  const totalKegiatan = activities.length
  const totalHadir = attended.length
  const totalBelum = unattended.length
  const persentase =
    totalKegiatan > 0 ? Math.round((totalHadir / totalKegiatan) * 100) : 0
  const todayCount = todayActivities.length

  return (
    <div className="flex flex-1 flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Topbar */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="flex size-9 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
        </button>
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Kegiatan
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {loading ? (
        <div className="a-card flex flex-col items-center gap-3 px-5 py-14">
          <Loader2Icon className="size-7 animate-spin text-muted-foreground" />
          <p className="text-xs font-medium text-muted-foreground">
            Memuat kegiatan…
          </p>
        </div>
      ) : activities.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <CalendarCheckIcon className="size-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              Belum ada kegiatan
            </p>
            <p className="mx-auto mt-1 max-w-60 text-xs leading-relaxed font-medium text-muted-foreground">
              Kegiatan untuk kelas Anda akan muncul di sini.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Hero: ring + ringkasan + bar komposisi */}
          <ActivityHero
            total={totalKegiatan}
            hadir={totalHadir}
            belum={totalBelum}
            persentase={persentase}
            todayCount={todayCount}
          />

          {/* Hari ini */}
          {todayActivities.length > 0 ? (
            <section>
              <SectionHeader
                title="Hari Ini"
                count={todayActivities.length}
                tone="primary"
              />
              <div className="a-card mt-2 divide-y divide-border/70">
                {todayActivities.map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    dateShort={formatTanggalSingkat(a.activity_date)}
                    tone="today"
                    checking={checkingId === a.id}
                    onCheckIn={() => handleCheckIn(a.id)}
                    windowStatus={activityWindowStatus(
                      a.activity_date,
                      a.start_time,
                      a.end_time,
                      nowHHMM
                    )}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* Akan datang */}
          {upcomingActivities.length > 0 ? (
            <section>
              <SectionHeader
                title="Akan Datang"
                count={upcomingActivities.length}
                tone="permission"
              />
              <div className="a-card mt-2 divide-y divide-border/70">
                {upcomingActivities.map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    dateShort={formatTanggalSingkat(a.activity_date)}
                    tone="upcoming"
                    checking={checkingId === a.id}
                    onCheckIn={() => handleCheckIn(a.id)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* Terlewat */}
          {pastUnattended.length > 0 ? (
            <section>
              <SectionHeader
                title="Terlewat"
                count={pastUnattended.length}
                tone="destructive"
              />
              <div className="a-card mt-2 divide-y divide-border/70">
                {pastUnattended.map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    dateShort={formatTanggalSingkat(a.activity_date)}
                    tone="late"
                    checking={checkingId === a.id}
                    onCheckIn={() => handleCheckIn(a.id)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* Sudah diabsen */}
          {attended.length > 0 ? (
            <section>
              <SectionHeader
                title="Sudah Diabsen"
                count={attended.length}
                tone="present"
              />
              <div className="a-card mt-2 divide-y divide-border/70">
                {attended.map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    dateShort={formatTanggalSingkat(a.activity_date)}
                    tone="done"
                    checked
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* GPS error info */}
          {gpsState === "outside" || gpsState === "error" ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
              <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div>
                <p className="text-xs font-bold text-destructive">
                  {gpsState === "outside"
                    ? "Lokasi di luar radius"
                    : "GPS tidak dapat dibaca"}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed font-medium text-destructive/80">
                  {gpsError}
                </p>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Modal Kamera */}
      {cameraId !== null ? (
        <CameraModal
          onClose={closeCamera}
          onCapture={capturePhoto}
          onRetake={retakePhoto}
          onConfirm={confirmAttendance}
          videoRef={videoRef}
          canvasRef={canvasRef}
          photoPreview={photoPreview}
          saving={checkingId !== null && checkingId === cameraId}
        />
      ) : null}
    </div>
  )
}

// ─── Section header ─────────────────────────────────────────────
function SectionHeader({
  title,
  count,
  tone,
}: {
  title: string
  count: number
  tone: "primary" | "permission" | "destructive" | "present"
}) {
  const dotClass =
    tone === "primary"
      ? "bg-primary"
      : tone === "permission"
        ? "bg-attendance-permission"
        : tone === "destructive"
          ? "bg-destructive"
          : "bg-attendance-present"
  return (
    <div className="flex items-center justify-between px-1">
      <p className="a-lbl flex items-center gap-1.5">
        <span className={cn("size-1.5 rounded-full", dotClass)} />
        {title}
      </p>
      <span className="a-mono text-[10.5px] font-semibold text-muted-foreground tabular-nums">
        {count}
      </span>
    </div>
  )
}

// ─── Hero: ring + komposisi + hari ini chip ─────────────────────
function ActivityHero({
  total,
  hadir,
  belum,
  persentase,
  todayCount,
}: {
  total: number
  hadir: number
  belum: number
  persentase: number
  todayCount: number
}) {
  // Bar komposisi 3 status (hadir / belum / tidak_hadir_alias=0)
  const sum = total
  const hadirW = sum > 0 ? (hadir / sum) * 100 : 0
  const belumW = sum > 0 ? (belum / sum) * 100 : 0

  const ringClass =
    persentase >= 90
      ? "stroke-attendance-present"
      : persentase >= 60
        ? "stroke-primary"
        : "stroke-attendance-permission"

  return (
    <section className="a-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="a-lbl">Kehadiran Kegiatan</p>
        {todayCount > 0 ? (
          <span className="flex items-center gap-1 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-primary-foreground uppercase">
            <SparklesIcon className="size-2.5" />
            {todayCount} hari ini
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-center gap-5">
        {/* Ring */}
        <div className="relative size-[120px] shrink-0">
          <svg viewBox="0 0 90 90" className="size-full -rotate-90">
            <circle
              cx="45"
              cy="45"
              r="36"
              fill="none"
              strokeWidth="10"
              className="stroke-muted"
            />
            <circle
              cx="45"
              cy="45"
              r="36"
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${(persentase / 100) * 226.2} 226.2`}
              className={cn("transition-all", ringClass)}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[26px] leading-none font-black tracking-tight text-foreground tabular-nums">
              {persentase}%
            </span>
            <span className="mt-1 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
              hadir
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="grid flex-1 grid-cols-2 gap-x-2 gap-y-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-attendance-present" />
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Hadir
              </span>
            </div>
            <p className="mt-0.5 text-[16px] leading-none font-black text-foreground tabular-nums">
              {hadir}
            </p>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-attendance-permission" />
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Belum
              </span>
            </div>
            <p className="mt-0.5 text-[16px] leading-none font-black text-foreground tabular-nums">
              {belum}
            </p>
          </div>
          <div className="col-span-2 min-w-0 border-t border-border/70 pt-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Total kegiatan
              </span>
              <span className="text-[12px] font-bold text-foreground tabular-nums">
                {total}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bar komposisi */}
      <div className="mt-4 border-t border-border/70 pt-3">
        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
          {hadirW > 0 ? (
            <div
              className="h-full bg-attendance-present first:rounded-l-full"
              style={{ width: `${hadirW}%` }}
            />
          ) : null}
          {belumW > 0 ? (
            <div
              className="h-full bg-attendance-permission last:rounded-r-full"
              style={{ width: `${belumW}%` }}
            />
          ) : null}
        </div>
        <p className="mt-2 text-[11px] font-medium text-muted-foreground">
          {hadir} dari {total} kegiatan sudah diikuti
        </p>
      </div>
    </section>
  )
}

// ─── Row: baris kegiatan ───────────────────────────────────────
function ActivityRow({
  name,
  dateLabel,
  dateShort,
  tone,
  checking,
  onCheckIn,
  checked,
  windowStatus,
}: {
  name: string
  dateLabel: string
  dateShort: string
  tone: "today" | "upcoming" | "late" | "done"
  checking?: boolean
  onCheckIn?: () => void
  checked?: boolean
  windowStatus?: {
    state: "open" | "upcoming" | "closed"
    start: string
    end: string
  } | null
}) {
  const dotClass =
    tone === "done"
      ? "bg-attendance-present"
      : tone === "today"
        ? "bg-primary"
        : tone === "late"
          ? "bg-destructive"
          : "bg-attendance-permission"

  // Tombol disabled kalau ada window dan belum/sudah lewat.
  // "upcoming" = belum mulai (info: mulai jam X)
  // "closed" = sudah lewat (info: berakhir jam Y)
  const isWindowBlocked =
    !checked && windowStatus != null && windowStatus.state !== "open"
  const windowInfo =
    windowStatus && windowStatus.state === "upcoming"
      ? `Mulai pukul ${windowStatus.start}`
      : windowStatus && windowStatus.state === "closed"
        ? `Berakhir pukul ${windowStatus.end}`
        : null

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      {/* Bar indikator kiri */}
      <span className={cn("h-10 w-[3px] shrink-0 rounded-full", dotClass)} />

      {/* Tanggal mini */}
      <div className="hidden flex-col items-center leading-none sm:flex">
        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase tabular-nums">
          {/* ex: 25 AGU */}
          {dateShort.split(" ")[0]}
        </span>
        <span className="mt-0.5 text-[15px] font-black text-foreground tabular-nums">
          {dateShort.match(/\d+/)?.[0] ?? "—"}
        </span>
      </div>

      {/* Name + date */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-bold text-foreground">
          {name}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">
          {dateLabel}
        </p>
        {windowInfo ? (
          <p
            className={cn(
              "mt-0.5 truncate text-[10.5px] font-bold tracking-wider uppercase",
              windowStatus?.state === "closed"
                ? "text-destructive"
                : "text-attendance-permission"
            )}
          >
            {windowInfo}
          </p>
        ) : null}
      </div>

      {/* Action */}
      {checked ? (
        <span className="flex items-center gap-1 rounded-md bg-attendance-present/10 px-2 py-1 text-[10.5px] font-bold tracking-wider text-attendance-present uppercase">
          <CheckCircle2Icon className="size-3" />
          Hadir
        </span>
      ) : (
        <button
          type="button"
          disabled={Boolean(checking) || isWindowBlocked}
          onClick={onCheckIn}
          className={cn(
            "flex h-8 items-center gap-1 rounded-md px-2.5 text-[10.5px] font-bold tracking-wider uppercase transition active:scale-[0.97] disabled:opacity-50",
            isWindowBlocked
              ? "bg-muted text-muted-foreground"
              : "bg-primary text-primary-foreground"
          )}
        >
          {checking ? (
            <Loader2Icon className="size-3 animate-spin" />
          ) : windowStatus?.state === "upcoming" ? (
            <ClockIcon className="size-3" />
          ) : windowStatus?.state === "closed" ? (
            <XCircleIcon className="size-3" />
          ) : tone === "upcoming" ? (
            <ClockIcon className="size-3" />
          ) : (
            <MapPinIcon className="size-3" />
          )}
          {windowStatus?.state === "upcoming"
            ? "Tunggu"
            : windowStatus?.state === "closed"
              ? "Tutup"
              : "Absen"}
        </button>
      )}
    </div>
  )
}

// ─── Modal kamera (dipertahankan UI-nya) ────────────────────────
function CameraModal({
  onClose,
  onCapture,
  onRetake,
  onConfirm,
  videoRef,
  canvasRef,
  photoPreview,
  saving,
}: {
  onClose: () => void
  onCapture: () => void
  onRetake: () => void
  onConfirm: () => void
  videoRef: React.RefObject<HTMLVideoElement | null>
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  photoPreview: string | null
  saving: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="a-lbl">Foto Wajah</p>
          <button
            onClick={onClose}
            aria-label="Tutup kamera"
            className="flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
          >
            <XCircleIcon className="size-4" />
          </button>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-black">
          {!photoPreview ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-64 w-full object-cover"
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photoPreview}
              alt="Preview"
              className="h-64 w-full object-cover"
            />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>
        <div className="mt-4 flex gap-2">
          {!photoPreview ? (
            <button
              type="button"
              onClick={onCapture}
              className="a-btn flex flex-1 items-center justify-center gap-2"
            >
              <CameraIcon className="size-4" /> Ambil Foto
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onRetake}
                className="a-chip flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl"
              >
                <RefreshCwIcon className="size-4" /> Ulangi
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={saving}
                className="a-btn flex flex-1 items-center justify-center gap-2"
              >
                {saving ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <CheckCircle2Icon className="size-4" />
                )}
                Konfirmasi
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
