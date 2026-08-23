"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CameraIcon,
  CheckCircle2Icon,
  Loader2Icon,
  MapPinIcon,
  RefreshCwIcon,
  XCircleIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

interface ActivityItem {
  id: number
  name: string
  activity_date: string
  is_all_classes: boolean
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
        const dist = calcDistanceMeters(lat, lng, Number(settings.latitude), Number(settings.longitude))
        setGpsDistance(Math.round(dist))
        if (settings.is_gps_active && settings.radius !== null && dist > Number(settings.radius)) {
          setGpsState("outside")
          setGpsError(`Lokasi Anda di luar radius sekolah (${Math.round(dist)} m)`)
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
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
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
    c.toBlob((b) => {
      if (!b) return
      setPhotoBlob(b)
      setPhotoPreview(URL.createObjectURL(b))
      stopCamera()
    }, "image/jpeg", 0.8)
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
      const res = await fetch("/api/student-activity-attendance", { method: "POST", body: fd })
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
  const upcomingActivities = unattended.filter((a) => isMasaDepan(a.activity_date))
  const pastUnattended = unattended.filter((a) => isMasaLalu(a.activity_date))

  const totalKegiatan = activities.length
  const totalHadir = attended.length
  const persentase = totalKegiatan > 0 ? Math.round((totalHadir / totalKegiatan) * 100) : 0

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-4 pb-6">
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
        <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-1 text-[10px] font-semibold text-muted-foreground">
          {totalKegiatan}
        </span>
      </header>

      {loading ? (
        <div className="a-card flex flex-col items-center gap-3 px-5 py-14">
          <div className="size-9 animate-spin rounded-full border-2 border-border border-t-foreground" />
          <p className="text-xs font-medium text-muted-foreground">
            Memuat kegiatan…
          </p>
        </div>
      ) : activities.length === 0 ? (
        <div className="mt-2 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-14 text-center">
          <div className="a-ico size-12 rounded-xl">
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
          {/* KARTU REKAP KEGIATAN */}
          <section className="a-card">
            <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
              <div>
                <p className="a-lbl">Kehadiran Kegiatan</p>
                <p className="mt-1.5 text-xs font-medium text-muted-foreground">
                  {totalHadir} dari {totalKegiatan} kegiatan diikuti
                </p>
              </div>
              <div className="text-right">
                <p className="a-num text-[34px] text-foreground">
                  {persentase}%
                </p>
              </div>
            </div>

            <div className="flex gap-3.5 px-5 pb-4">
              <div className="flex-1">
                <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
                  {totalKegiatan}
                </p>
                <p className="a-bar-key mt-0.5">Total</p>
                <span className="a-bar-track mt-2 block bg-accent" />
              </div>
              <div className="flex-1">
                <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
                  {totalHadir}
                </p>
                <p className="a-bar-key mt-0.5">Hadir</p>
                <span className="a-bar-track mt-2 block bg-attendance-present" />
              </div>
              <div className="flex-1">
                <p className="a-mono text-[19px] leading-none font-bold tracking-tight text-foreground">
                  {unattended.length}
                </p>
                <p className="a-bar-key mt-0.5">Belum</p>
                <span
                  className={cn(
                    "a-bar-track mt-2 block",
                    unattended.length > 0 && "bg-attendance-permission"
                  )}
                />
              </div>
            </div>

            <div className="a-perf" />

            <div className="px-5 pt-4 pb-3.5">
              <div className="flex items-center justify-between">
                <p className="a-lbl">Progres</p>
                <p className="a-mono text-[11.5px] font-semibold text-foreground">
                  {totalHadir}/{totalKegiatan}
                </p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-attendance-present transition-all duration-500"
                  style={{ width: `${persentase}%` }}
                />
              </div>
            </div>
          </section>

          {/* Hari ini */}
          {todayActivities.length > 0 && (
            <section>
              <p className="a-lbl">Hari Ini</p>
              <div className="a-card mt-2 px-5 pt-1 pb-2">
                {todayActivities.map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    tone="today"
                    action={
                      <button
                        type="button"
                        disabled={checkingId === a.id}
                        onClick={() => handleCheckIn(a.id)}
                        className="a-chip flex h-8 items-center gap-1"
                        data-active={true}
                      >
                        {checkingId === a.id ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <MapPinIcon className="size-3.5" />
                        )}
                        Absen
                      </button>
                    }
                  />
                ))}
              </div>
            </section>
          )}

          {/* Belum diabsen */}
          {(upcomingActivities.length > 0 || pastUnattended.length > 0) && (
            <section>
              <div className="flex items-center justify-between">
                <p className="a-lbl">Belum Diabsen</p>
                <span className="a-mono text-[11px] font-semibold text-muted-foreground">
                  {upcomingActivities.length + pastUnattended.length}
                </span>
              </div>
              <div className="a-card mt-2 px-5 pt-1 pb-2">
                {[...upcomingActivities, ...pastUnattended].map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    tone={isMasaDepan(a.activity_date) ? "upcoming" : "late"}
                    action={
                      <button
                        type="button"
                        disabled={checkingId === a.id}
                        onClick={() => handleCheckIn(a.id)}
                        className="a-chip flex h-8 items-center gap-1"
                      >
                        {checkingId === a.id ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <MapPinIcon className="size-3.5" />
                        )}
                        Absen
                      </button>
                    }
                  />
                ))}
              </div>
            </section>
          )}

          {/* Sudah diabsen */}
          {attended.length > 0 && (
            <section>
              <div className="flex items-center justify-between">
                <p className="a-lbl">Sudah Diabsen</p>
                <span className="a-mono text-[11px] font-semibold text-muted-foreground">
                  {attended.length}
                </span>
              </div>
              <div className="a-card mt-2 px-5 pt-1 pb-2">
                {attended.map((a) => (
                  <ActivityRow
                    key={a.id}
                    name={a.name}
                    dateLabel={formatTanggal(a.activity_date)}
                    tone="done"
                    action={
                      <span className="a-status text-attendance-present">
                        <i />
                        Hadir
                      </span>
                    }
                  />
                ))}
              </div>
            </section>
          )}

          {/* GPS di luar radius */}
          {gpsState === "outside" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-attendance-permission/35 bg-attendance-permission/8 px-4 py-3">
              <XCircleIcon className="mt-0.5 size-4 shrink-0 text-attendance-permission" />
              <div>
                <p className="text-xs font-bold text-attendance-permission">
                  Lokasi di luar radius
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed font-medium text-attendance-permission/80">
                  {gpsError}
                </p>
              </div>
            </div>
          )}
        </>
      )}
      {/* Modal Kamera */}
      {cameraId !== null && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="a-lbl">Foto Wajah</p>
              <button
                onClick={closeCamera}
                aria-label="Tutup kamera"
                className="flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
              >
                <XCircleIcon className="size-4" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-border bg-black">
              {!photoPreview ? (
                <video ref={videoRef} autoPlay playsInline muted className="h-64 w-full object-cover" />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={photoPreview} alt="Preview" className="h-64 w-full object-cover" />
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>
            <div className="mt-4 flex gap-2">
              {!photoPreview ? (
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="a-btn flex flex-1 items-center justify-center gap-2"
                >
                  <CameraIcon className="size-4" /> Ambil Foto
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={retakePhoto}
                    className="a-chip flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl"
                  >
                    <RefreshCwIcon className="size-4" /> Ulangi
                  </button>
                  <button
                    type="button"
                    onClick={confirmAttendance}
                    disabled={checkingId !== null}
                    className="a-btn flex flex-1 items-center justify-center gap-2"
                  >
                    {checkingId !== null ? (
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
      )}
    </div>
  )
}

/* Baris kegiatan gaya Mockup A */
function ActivityRow({
  name,
  dateLabel,
  tone,
  action,
}: {
  name: string
  dateLabel: string
  tone: "today" | "upcoming" | "late" | "done"
  action: React.ReactNode
}) {
  const barClass =
    tone === "done"
      ? "bg-attendance-present"
      : tone === "today"
        ? "bg-primary"
        : tone === "late"
          ? "bg-destructive"
          : "bg-attendance-permission"

  return (
    <div className="flex items-center gap-3 border-b border-border py-3.5 last:border-b-0">
      <span className={cn("h-8 w-[3px] shrink-0 rounded-full", barClass)} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold text-foreground">
          {name}
        </p>
        <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
          {dateLabel}
        </p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  )
}
