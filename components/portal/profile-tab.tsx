"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  AwardIcon,
  BadgeCheckIcon,
  BookOpenIcon,
  Building2Icon,
  CalendarCheckIcon,
  CalendarIcon,
  CameraIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronLeftIcon,
  HistoryIcon,
  Loader2Icon,
  LockIcon,
  LogOutIcon,
  PencilIcon,
  PhoneIcon,
  SchoolIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  UserIcon,
  XIcon,
  CreditCardIcon,
  ChevronRightIcon,
  MapPinIcon,
  DownloadIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { KartuPelajar } from "@/components/kartu-pelajar-client"
import { KartuPelajarBelakang } from "@/components/kartu-pelajar-belakang"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { cn } from "@/lib/utils"
import { getHistoryMeta } from "@/lib/portal-utils"
import { SCHOOL_INFO } from "@/lib/portal-utils"
import { PermissionSection } from "@/components/portal/permission-section"
import type { StudentHistoryEntry, StudentPortal } from "@/types/portal"

// ─── Status colors ──────────────────────────────────────────────
const STATUS: Record<
  "hadir" | "sakit" | "izin" | "alfa",
  { label: string; text: string; bg: string; dot: string }
> = {
  hadir: {
    label: "Hadir",
    text: "text-attendance-present",
    bg: "bg-attendance-present",
    dot: "#10b981",
  },
  sakit: {
    label: "Sakit",
    text: "text-attendance-sick",
    bg: "bg-attendance-sick",
    dot: "#f59e0b",
  },
  izin: {
    label: "Izin",
    text: "text-attendance-permission",
    bg: "bg-attendance-permission",
    dot: "#3b82f6",
  },
  alfa: {
    label: "Alfa",
    text: "text-destructive",
    bg: "bg-destructive",
    dot: "#ef4444",
  },
}

// ─── Main component ─────────────────────────────────────────────
export function StudentProfileTab({
  portal,
  initials,
  onPhoneChange,
  onAddressChange,
  onDobChange,
  onPhotoChange,
  onLogout,
  onBack,
  onGoHistory,
}: {
  portal: StudentPortal
  initials: string
  onPhoneChange: (phone: string | null) => void
  onAddressChange: (address: string | null) => void
  onDobChange: (dob: string | null) => void
  onPhotoChange: (photo: string) => void
  onLogout: () => void
  onBack: () => void
  onGoHistory: () => void
}) {
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  async function handlePhotoChange(file: File | null) {
    if (!file || uploadingPhoto) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Format harus JPG, PNG, atau WebP")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 5 MB")
      return
    }
    setUploadingPhoto(true)
    try {
      const form = new FormData()
      form.append("student_id", String(portal.student.id))
      form.append("photo", file)
      const res = await fetch("/api/student-photo", {
        method: "POST",
        body: form,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah foto")
      onPhotoChange(data.photo)
      toast.success("Foto profil berhasil diperbarui.")
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Gagal mengunggah foto profil"
      )
    } finally {
      setUploadingPhoto(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const summary = portal.summary
  const totalDays = summary.hadir + summary.sakit + summary.izin + summary.alfa
  const attendanceRate =
    totalDays > 0 ? Math.round((summary.hadir / totalDays) * 100) : 0

  // ─── Achievements otomatis ────────────────────────────────────
  const achievements = buildAchievements(summary, totalDays, attendanceRate)

  // ─── Recent history (lazy) ────────────────────────────────────
  const [recent, setRecent] = useState<StudentHistoryEntry[] | null>(null)
  const [recentLoading, setRecentLoading] = useState(true)
  useEffect(() => {
    const month = portal.today.slice(0, 7)
    let cancelled = false
    setRecentLoading(true)
    fetch(`/api/student-history?student_id=${portal.student.id}&month=${month}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return
        const list = d?.history ?? []
        setRecent(list.slice(0, 4))
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRecentLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [portal.student.id, portal.today])

  return (
    // Layout: 6 section, RHYTHM 2 (variasi section, tidak monoton).
    <div className="flex flex-1 flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Section 0: topbar minimal — 1 tombol kembali, 1 label, 1 spacer (R-05). */}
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
          Profil Siswa
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* Section 1: hero — focal point pertama, identity (foto + nama + role). */}
      <ProfileHero
        portal={portal}
        initials={initials}
        uploading={uploadingPhoto}
        onPickPhoto={() => fileInputRef.current?.click()}
        fileInputRef={fileInputRef}
        onPhotoFile={handlePhotoChange}
      />

      {/* Section 1.5: kartu pelajar — dibuka via bottom sheet agar profil tetap ringkas. */}
      <StudentCardButton portal={portal} />

      {/* Section 2: donut ring — komposisi visual dari 4 status, rate% jadi focal point kedua. */}
      <DonutStats
        hadir={summary.hadir}
        sakit={summary.sakit}
        izin={summary.izin}
        alfa={summary.alfa}
        total={totalDays}
        rate={attendanceRate}
      />

      {/* Section 3: capaian — reinforce perilaku baik dari data (maks 3 item, R-14). */}
      {achievements.length > 0 ? (
        <AchievementsCard items={achievements} />
      ) : null}

      {/* Section 4: riwayat singkat 4 terakhir — preview dari tab Riwayat. */}
      <RecentHistory
        loading={recentLoading}
        items={recent}
        today={portal.today}
        onSeeAll={onGoHistory}
      />

      {/* Section 5: data diri — facts yang tidak berubah; phone inline edit (R-26: ada behavior). */}
      <section>
        <p className="a-lbl">Data Diri</p>
        <div className="a-card mt-2 px-5 pt-1 pb-2">
          <ProfileInfoRow
            icon={UserIcon}
            label="Nama Lengkap"
            value={portal.student.name}
          />
          <ProfileInfoRow
            icon={BadgeCheckIcon}
            label="NISN"
            value={portal.student.nis}
          />
          <DobInfoRow
            dob={portal.student.dob}
            onSave={onDobChange}
            studentId={portal.student.id}
          />
          <PhoneInfoRow
            phone={portal.student.phone}
            onSave={onPhoneChange}
            studentId={portal.student.id}
          />
          <AddressInfoRow
            address={portal.student.address}
            onSave={onAddressChange}
            studentId={portal.student.id}
          />
          <ProfileInfoRow
            icon={BookOpenIcon}
            label="Kelas"
            value={portal.student.classroom}
          />
          <ProfileInfoRow
            icon={SchoolIcon}
            label="Wali Kelas"
            value={portal.student.homeroom}
          />
          <ProfileInfoRow
            icon={Building2Icon}
            label="Sekolah"
            value={SCHOOL_INFO.name}
          />
        </div>
      </section>

      {/* Section 5.5: Izin keluar/pulang (digital, approval via WA wali kelas)
          HIDDEN sementara: belum disetujui pimpinan. Code tetap ada di disk.
          Untuk enable: ubah `false` jadi `true`. */}
      {false ? <PermissionSection portal={portal} /> : null}

      {/* Section 6: logout — destructive, ditaruh terakhir agar tidak salah tap (R-31). */}
      <button
        type="button"
        onClick={onLogout}
        className="a-card mt-1 flex items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-destructive/5"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 text-destructive">
          <LogOutIcon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-destructive">
            Keluar Akun
          </span>
          <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
            Login kembali dengan NIS
          </span>
        </span>
        <span className="shrink-0 text-destructive/40">
          <LockIcon className="size-4" />
        </span>
      </button>
    </div>
  )
}

// ─── 1) Profile hero ────────────────────────────────────────────
function ProfileHero({
  portal,
  initials,
  uploading,
  onPickPhoto,
  fileInputRef,
  onPhotoFile,
}: {
  portal: StudentPortal
  initials: string
  uploading: boolean
  onPickPhoto: () => void
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onPhotoFile: (file: File | null) => void
}) {
  const roleChip =
    portal.student.organization_role === "sekretaris"
      ? "Sekretaris Kelas"
      : portal.student.organization_role === "osis"
        ? "Pengurus OSIS"
        : null

  // Hero: focal point pertama, identity (foto + nama + role).
  // Solid surface (R-01): gradient = AI default. bg-card polos, ring primary jadi identity motif.
  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/15 bg-card">
      <div className="relative flex flex-col items-center gap-3 px-5 pt-6 pb-5 text-center">
        {/* Foto lingkaran */}
        <div className="relative">
          <div className="flex size-[88px] items-center justify-center overflow-hidden rounded-full border-[3px] border-primary bg-secondary">
            {portal.student.photo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={portal.student.photo}
                alt={`Foto profil ${portal.student.name}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-2xl font-black text-primary">
                {initials}
              </span>
            )}
            {uploading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                <Loader2Icon className="size-5 animate-spin text-white" />
              </div>
            ) : null}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => onPhotoFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={onPickPhoto}
            disabled={uploading}
            aria-label={
              portal.student.photo ? "Ganti foto profil" : "Tambah foto profil"
            }
            className="absolute right-0 bottom-0 flex size-10 items-center justify-center rounded-full border-[3px] border-card bg-primary text-primary-foreground transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
          >
            {portal.student.photo ? (
              <PencilIcon className="size-3" />
            ) : (
              <CameraIcon className="size-3.5" />
            )}
          </button>
        </div>

        {/* Nama & role */}
        <div className="w-full min-w-0">
          <h2 className="text-[18px] leading-tight font-bold tracking-tight text-foreground">
            {portal.student.name}
          </h2>
          <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">
            NISN {portal.student.nis}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10.5px] font-bold text-primary tabular-nums">
              {portal.student.classroom}
            </span>
            {roleChip ? (
              <span className="rounded-md border border-border bg-card px-2 py-0.5 text-[10.5px] font-semibold text-foreground">
                {roleChip}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── 2) Donut ring 4 status ─────────────────────────────────────
function DonutStats({
  hadir,
  sakit,
  izin,
  alfa,
  total,
  rate,
}: {
  hadir: number
  sakit: number
  izin: number
  alfa: number
  total: number
  rate: number
}) {
  // Buat segmen lingkaran
  const segs = (["hadir", "sakit", "izin", "alfa"] as const)
    .map((k) => ({ key: k, value: { hadir, sakit, izin, alfa }[k] }))
    .filter((s) => s.value > 0)
  const r = 36
  const c = 2 * Math.PI * r
  let offset = 0
  const segments = segs.map((s) => {
    const len = total > 0 ? (s.value / total) * c : 0
    const seg = { ...s, len, offset }
    offset += len
    return seg
  })

  // Verdict ring
  const verdict =
    total === 0
      ? { label: "Belum ada catatan", color: "text-muted-foreground" }
      : rate >= 90
        ? { label: "Sangat rajin", color: "text-attendance-present" }
        : rate >= 75
          ? { label: "Rajin", color: "text-attendance-present" }
          : rate >= 50
            ? { label: "Cukup", color: "text-attendance-permission" }
            : { label: "Perlu ditingkatkan", color: "text-destructive" }

  return (
    <section className="a-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="a-lbl">Statistik Kehadiran</p>
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
          {total} hari
        </span>
      </div>

      <div className="mt-3 flex items-center gap-5">
        {/* Donut */}
        <div className="relative size-[120px] shrink-0">
          {total > 0 ? (
            <svg viewBox="0 0 90 90" className="size-full -rotate-90">
              <circle
                cx="45"
                cy="45"
                r={r}
                fill="none"
                strokeWidth="10"
                className="stroke-muted"
              />
              {segments.map((s) => (
                <circle
                  key={s.key}
                  cx="45"
                  cy="45"
                  r={r}
                  fill="none"
                  strokeWidth="10"
                  stroke={STATUS[s.key].dot}
                  strokeDasharray={`${s.len} ${c - s.len}`}
                  strokeDashoffset={-s.offset}
                  className="transition-all"
                />
              ))}
            </svg>
          ) : null}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[26px] leading-none font-black tracking-tight text-foreground tabular-nums">
              {rate}%
            </span>
            <span className="mt-1 text-[10px] font-medium text-muted-foreground">
              hadir
            </span>
          </div>
        </div>

        {/* Legend grid 2x2 */}
        <div className="grid flex-1 grid-cols-2 gap-x-2 gap-y-2.5">
          {(["hadir", "sakit", "izin", "alfa"] as const).map((k) => {
            const cfg = STATUS[k]
            const v = { hadir, sakit, izin, alfa }[k]
            return (
              <div key={k} className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full", cfg.bg)} />
                  <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {cfg.label}
                  </span>
                </div>
                <p className="mt-0.5 text-[16px] leading-none font-black text-foreground tabular-nums">
                  {v}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Verdict + total — R-06: TrendingUp misleading untuk status (bukan tren) */}
      <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
        <span className="text-[11.5px] font-semibold text-muted-foreground">
          Status kamu
        </span>
        <span className={cn("text-[12px] font-bold", verdict.color)}>
          {verdict.label}
        </span>
      </div>
    </section>
  )
}

// ─── 3) Capaian otomatis ────────────────────────────────────────
type Achievement = {
  icon: typeof ShieldCheckIcon
  title: string
  desc: string
  tone: "good" | "neutral" | "warn"
}

function buildAchievements(
  s: { hadir: number; sakit: number; izin: number; alfa: number },
  total: number,
  rate: number
): Achievement[] {
  const out: Achievement[] = []
  if (total === 0) return out

  if (s.hadir >= 20 && s.alfa === 0) {
    out.push({
      icon: ShieldCheckIcon,
      title: "20 hari tanpa alfa",
      desc: "Disiplin penuh tercatat bulan ini",
      tone: "good",
    })
  } else if (s.alfa === 0 && total > 0) {
    out.push({
      icon: ShieldCheckIcon,
      title: "Tanpa alfa bulan ini",
      desc: "Tidak ada absen tanpa keterangan",
      tone: "good",
    })
  }

  if (rate === 100) {
    out.push({
      icon: AwardIcon,
      title: "Hadir 100% bulan ini",
      desc: `Semua ${total} hari tercatat hadir`,
      tone: "good",
    })
  } else if (rate >= 95) {
    out.push({
      icon: AwardIcon,
      title: `Tingkat kehadiran ${rate}%`,
      desc: "Di atas rata-rata, lanjutkan",
      tone: "good",
    })
  }

  if (s.hadir >= 10) {
    out.push({
      icon: CalendarCheckIcon,
      title: `${s.hadir} hari hadir tercatat`,
      desc: "Total hari masuk bulan ini",
      tone: "good",
    })
  }

  if (s.alfa >= 3) {
    out.push({
      icon: TrendingUpIcon,
      title: `${s.alfa} hari alfa bulan ini`,
      desc: "Lebih disiplin mulai besok",
      tone: "warn",
    })
  }

  if (out.length === 0) {
    out.push({
      icon: HistoryIcon,
      title: "Belum ada catatan bulan ini",
      desc: "Absen pertama akan tercatat di sini",
      tone: "neutral",
    })
  }

  return out.slice(0, 3)
}

function AchievementsCard({ items }: { items: Achievement[] }) {
  // Section 3: capaian — reinforce perilaku baik dari data, max 3 item (R-14).
  // Tidak ada dekorasi icon di header (R-09): "Sparkles" = AI tell.
  return (
    <section>
      <div className="flex items-end justify-between px-1">
        <p className="a-lbl">Capaian</p>
      </div>
      <div className="a-card mt-2 divide-y divide-border/70">
        {items.map((a, idx) => {
          const Icon = a.icon
          const toneClass =
            a.tone === "good"
              ? "bg-attendance-present/10 text-attendance-present"
              : a.tone === "warn"
                ? "bg-destructive/10 text-destructive"
                : "bg-muted text-muted-foreground"
          // C-4: 1 item lebih rapat, 2-3 item lebih lega (RHYTHM 2).
          const pyClass = items.length === 1 ? "py-2.5" : "py-3"
          return (
            <div
              key={a.title}
              className={cn(
                "flex items-center gap-3 px-4",
                pyClass,
                idx === items.length - 1 && "last:border-b-0"
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                  toneClass
                )}
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-bold text-foreground">
                  {a.title}
                </p>
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  {a.desc}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ─── 4) Recent history 4 terakhir ──────────────────────────────
function RecentHistory({
  loading,
  items,
  today,
  onSeeAll,
}: {
  loading: boolean
  items: StudentHistoryEntry[] | null
  today: string // YYYY-MM-DD dari portal.today (WIB, dari API)
  onSeeAll: () => void
}) {
  return (
    <section>
      <div className="flex items-center justify-between px-1">
        <p className="a-lbl">Riwayat Singkat</p>
        <button
          type="button"
          onClick={onSeeAll}
          className="text-[11px] font-semibold text-primary hover:underline"
        >
          Lihat semua
        </button>
      </div>
      <div className="a-card mt-2 divide-y divide-border/70">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-6 text-xs text-muted-foreground">
            <Loader2Icon className="size-3.5 animate-spin" />
            Memuat…
          </div>
        ) : !items || items.length === 0 ? (
          <div className="flex items-center gap-3 px-4 py-5 text-xs text-muted-foreground">
            <HistoryIcon className="size-4 shrink-0" />
            Belum ada catatan bulan ini
          </div>
        ) : (
          items.map((entry) => (
            <RecentRow key={entry.id} entry={entry} today={today} />
          ))
        )}
      </div>
    </section>
  )
}

function RecentRow({
  entry,
  today,
}: {
  entry: StudentHistoryEntry
  today: string
}) {
  const meta = getHistoryMeta(entry)
  const toneClass =
    meta.tone === "present"
      ? "text-attendance-present"
      : meta.tone === "sick"
        ? "text-attendance-sick"
        : meta.tone === "permission"
          ? "text-attendance-permission"
          : "text-destructive"
  const dotColor =
    meta.tone === "present"
      ? "bg-attendance-present"
      : meta.tone === "sick"
        ? "bg-attendance-sick"
        : meta.tone === "permission"
          ? "bg-attendance-permission"
          : "bg-destructive"
  const date = formatRecentDate(entry.date, today)
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className={cn("size-2 shrink-0 rounded-full", dotColor)} />
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-bold text-foreground">{date}</p>
        <p className="text-[11px] font-medium text-muted-foreground tabular-nums">
          {meta.timeLabel}
        </p>
      </div>
      <span
        className={cn(
          "text-[11px] font-bold tracking-wider uppercase",
          toneClass
        )}
      >
        {meta.label}
      </span>
    </div>
  )
}

function formatRecentDate(dateStr: string, todayStr: string): string {
  // Compare pakai string YYYY-MM-DD, bukan millis (timezone-safe).
  // dateStr = "2026-08-26" (WIB date dari API)
  // todayStr = "2026-08-27" (WIB today dari portal.today)
  const today = new Date(todayStr + "T00:00:00")
  const entry = new Date(dateStr + "T00:00:00")
  const diffDays = Math.round((today.getTime() - entry.getTime()) / 86_400_000)
  if (diffDays === 0) return "Hari ini"
  if (diffDays === 1) return "Kemarin"
  if (diffDays > 1 && diffDays < 7) return `${diffDays} hari lalu`
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(dateStr + "T00:00:00+07:00"))
}

// ─── 5) Data diri rows ──────────────────────────────────────────
export function ProfileInfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserIcon
  label: string
  value: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0">
      <span className="flex items-center gap-2 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
        <Icon className="size-3.5 shrink-0" />
        {label}
      </span>
      <span className="text-[12.5px] font-semibold text-foreground">
        {value}
      </span>
    </div>
  )
}

// ─── 6) PhoneInfoRow inline edit (slide down) ───────────────────
function PhoneInfoRow({
  phone,
  onSave,
  studentId,
}: {
  phone: string | null
  onSave: (phone: string | null) => void
  studentId: number
}) {
  return (
    <InlineEditRow
      icon={<PhoneIcon className="size-3.5 shrink-0" />}
      label="No. HP Siswa"
      value={phone}
      placeholder="08xxxxxxxxxx"
      emptyHint="Belum ada nomor — ketuk Tambah"
      endpoint="/api/student-phone"
      payloadKey="phone"
      successMessage="Nomor HP berhasil diperbarui"
      studentId={studentId}
      onSave={onSave}
      validate={(value) => {
        const digits = value.replace(/[^\d]/g, "")
        if (digits.length < 8 || digits.length > 15) {
          return "Nomor HP harus 8-15 digit angka"
        }
        return null
      }}
      inputProps={{ type: "tel", inputMode: "numeric" }}
    />
  )
}

// ─── 6b) AddressInfoRow — alamat siswa (inline edit, pola sama) ──
function AddressInfoRow({
  address,
  onSave,
  studentId,
}: {
  address: string | null
  onSave: (address: string | null) => void
  studentId: number
}) {
  return (
    <InlineEditRow
      icon={<MapPinIcon className="size-3.5 shrink-0" />}
      label="Alamat"
      value={address}
      placeholder="mis. Desa Cigaleuh, Kec. Lemahsugih, Kab. Majalengka"
      emptyHint="Belum ada alamat — ketuk Tambah"
      endpoint="/api/student-address"
      payloadKey="address"
      successMessage="Alamat berhasil diperbarui"
      studentId={studentId}
      onSave={onSave}
      validate={(value) =>
        value.length > 300 ? "Alamat maksimal 300 karakter" : null
      }
      multiline
    />
  )
}

// Ambil bagian tanggal saja dari nilai apa pun ("YYYY-MM-DD" atau ISO).
// Server mengirim "YYYY-MM-DD", tapi kalau ada yang masih mengirim ISO,
// kita TIDAK memakai new Date() (rawan geser zona) — cukup ambil 10 karakter pertama.
function toDateInputValue(value: string | null | undefined) {
  if (!value) return ""
  return value.slice(0, 10)
}

// Format "YYYY-MM-DD" -> "23 Mei 2009" — dibangun manual tanpa Date,
// supaya tanggal tidak pernah bergeser karena zona waktu.
const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

function formatTanggalLahir(value: string | null) {
  const dateStr = toDateInputValue(value)
  if (!dateStr) return ""
  const [y, m, d] = dateStr.split("-").map(Number)
  if (!y || !m || !d) return dateStr
  const namaBulan = BULAN_ID[m - 1]
  if (!namaBulan) return dateStr
  return `${d} ${namaBulan} ${y}`
}

// ─── 6c) DobInfoRow — tanggal lahir (inline edit, banyak yang salah) ──
function DobInfoRow({
  dob,
  onSave,
  studentId,
}: {
  dob: string | null
  onSave: (dob: string | null) => void
  studentId: number
}) {
  // Server mengirim "YYYY-MM-DD"; ambil 10 karakter pertama untuk <input type=date>.
  const valueForInput = toDateInputValue(dob)

  return (
    <InlineEditRow
      icon={<CalendarIcon className="size-3.5 shrink-0" />}
      label="Tanggal Lahir"
      value={valueForInput || null}
      placeholder="Pilih tanggal lahir"
      emptyHint="Belum ada tanggal lahir — ketuk Tambah"
      endpoint="/api/student-dob"
      payloadKey="dob"
      successMessage="Tanggal lahir berhasil diperbarui"
      studentId={studentId}
      onSave={onSave}
      validate={(value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Pilih tanggal lahir yang valid"
        }
        const year = Number(value.slice(0, 4))
        if (year < 1950 || year > new Date().getFullYear()) {
          return "Tahun lahir tidak masuk akal"
        }
        return null
      }}
      inputProps={{ type: "date" }}
      displayValue={formatTanggalLahir(valueForInput || null)}
    />
  )
}

// ─── Komponen bersama: baris dengan inline edit (slide down) ────
function InlineEditRow({
  icon,
  label,
  value,
  placeholder,
  emptyHint,
  endpoint,
  payloadKey,
  successMessage,
  studentId,
  onSave,
  validate,
  multiline,
  inputProps,
  displayValue,
}: {
  icon: React.ReactNode
  label: string
  value: string | null
  placeholder: string
  emptyHint: string
  endpoint: string
  payloadKey: string
  successMessage: string
  studentId: number
  onSave: (value: string | null) => void
  validate?: (value: string) => string | null
  multiline?: boolean
  inputProps?: React.ComponentProps<"input">
  // Teks tampilan saat tidak mengedit (mis. tanggal lahir diformat "23 Mei 2009")
  displayValue?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value || "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  function startEdit() {
    setDraft(value || "")
    setError("")
    setEditing(true)
  }

  function cancelEdit() {
    setEditing(false)
    setError("")
    setDraft(value || "")
  }

  async function handleSave() {
    const trimmed = draft.trim()
    const validationError = validate?.(trimmed)
    if (validationError) {
      setError(validationError)
      return
    }
    setSaving(true)
    setError("")
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: studentId, [payloadKey]: trimmed }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui")
      onSave(data[payloadKey])
      toast.success(successMessage)
      setEditing(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan")
    } finally {
      setSaving(false)
    }
  }

  const hasValue = Boolean((value || "").trim())

  return (
    <div className="border-b border-border py-2.5 last:border-b-0">
      <div className="flex items-center justify-between gap-3 py-1.5">
        <span className="flex items-center gap-2 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
          {icon}
          {label}
        </span>
        <button
          type="button"
          onClick={editing ? cancelEdit : startEdit}
          className="flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
        >
          {editing ? (
            <>
              <XIcon className="size-3" />
              Batal
            </>
          ) : (
            <>
              <PencilIcon className="size-3" />
              {hasValue ? "Ubah" : "Tambah"}
            </>
          )}
        </button>
      </div>

      {editing ? (
        <div className="mt-2 space-y-2">
          {multiline ? (
            <Textarea
              value={draft}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setDraft(e.target.value)
              }
              placeholder={placeholder}
              rows={3}
              className="rounded-md text-sm"
              autoFocus
            />
          ) : (
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={placeholder}
              className="h-10 rounded-md text-sm"
              autoFocus
              {...inputProps}
            />
          )}
          {error ? (
            <p className="text-[11px] font-medium text-destructive">{error}</p>
          ) : null}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-primary text-[12px] font-bold text-primary-foreground transition active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckIcon className="size-3.5" />
              )}
              Simpan
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              disabled={saving}
              className="h-9 rounded-md border border-border bg-card px-4 text-[12px] font-bold text-foreground transition active:scale-[0.98]"
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <p
          className={cn(
            "py-1.5 text-[12.5px] font-semibold",
            hasValue ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {hasValue ? displayValue || value : emptyHint}
        </p>
      )}
    </div>
  )
}

// ─── Kartu Pelajar (dibuka via bottom sheet) ────────────────────
function StudentCardButton({ portal }: { portal: StudentPortal }) {
  const [isDownloading, setIsDownloading] = useState(false)
  const [isDownloadingBack, setIsDownloadingBack] = useState(false)
  const exportId = `kartu-portal-${portal.student.id}`
  const exportIdBelakang = `kartu-portal-${portal.student.id}-belakang`

  async function unduhKartu(
    nodeId: string,
    suffix: string,
    setBusy: (v: boolean) => void
  ) {
    const node = document.getElementById(nodeId)
    if (!node) {
      toast.error("Kartu belum siap, coba lagi sebentar")
      return
    }

    setBusy(true)
    try {
      // Elemen lepas layar ukuran asli (404×634) — bebas dari transform scale parent.
      const holder = document.createElement("div")
      holder.style.position = "fixed"
      holder.style.left = "-10000px"
      holder.style.top = "0"
      holder.style.width = "404px"
      holder.style.height = "634px"
      holder.style.overflow = "hidden"
      holder.style.background = "#ffffff"

      const clone = node.cloneNode(true) as HTMLElement
      clone.removeAttribute("id")
      clone.style.transform = "none"
      clone.style.transformOrigin = "top left"
      clone.style.width = "404px"
      clone.style.height = "634px"
      holder.appendChild(clone)
      document.body.appendChild(holder)

      function toDataUrl(blob: Blob) {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = () => reject(new Error("FileReader gagal"))
          reader.readAsDataURL(blob)
        })
      }

      try {
        // Semua gambar di-inline jadi data URL. Gambar yang gagal disembunyikan,
        // jadi tidak ada resource eksternal tersisa saat screenshot.
        const images = Array.from(clone.querySelectorAll("img"))

        // Dekode gambar sebelum capture: elemen di holder lepas layar sering belum
        // selesai dimuat ketika screenshot jalan, sehingga fotonya kosong.
        async function waitForImage(img: HTMLImageElement) {
          if (img.complete && img.naturalWidth > 0) {
            try {
              await img.decode()
            } catch {
              /* dekode opsional */
            }
            return
          }
          await new Promise<void>((resolve) => {
            const done = () => resolve()
            img.addEventListener("load", done, { once: true })
            img.addEventListener("error", done, { once: true })
            // jaring pengaman: jangan menggantung lebih dari 8 detik
            window.setTimeout(done, 8000)
          })
          try {
            await img.decode()
          } catch {
            /* dekode opsional */
          }
        }

        await Promise.all(
          images.map(async (img) => {
            const src = img.getAttribute("src") || ""
            if (!src) return
            if (src.startsWith("data:")) {
              await waitForImage(img)
              return
            }
            try {
              const res = await fetch(src, { cache: "force-cache" })
              if (!res.ok) throw new Error(`HTTP ${res.status}`)
              const blob = await res.blob()
              img.setAttribute("src", await toDataUrl(blob))
              await waitForImage(img)
            } catch (error) {
              console.warn("Gagal inline gambar, disembunyikan:", src, error)
              img.style.visibility = "hidden"
            }
          })
        )

        // Latar kartu (background.png) ikut di-inline.
        const bgEl = clone.querySelector<HTMLElement>('[id$="-bg"]')
        if (bgEl) {
          const match = bgEl.style.backgroundImage.match(/url\(["']?([^"')]+)["']?\)/)
          const bgUrl = match?.[1]
          if (bgUrl && !bgUrl.startsWith("data:")) {
            try {
              const res = await fetch(bgUrl, { cache: "force-cache" })
              bgEl.style.backgroundImage = `url("${await toDataUrl(await res.blob())}")`
            } catch (error) {
              console.warn("Gagal inline background:", bgUrl, error)
            }
          }
        }

        // modern-screenshot memakai jalur SVG foreignObject — tidak menggantungkan
        // canvas pada gambar eksternal yang bisa memicu event error.
        const { domToPng } = await import("modern-screenshot")

        const photo = portal.student.photo
        let dataUrl = ""
        let lastError: unknown = null

        // Percobaan capture dengan gambar asli (foreignObject bisa butuh 1-2 kali).
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            dataUrl = await domToPng(clone, {
              width: 404,
              height: 634,
              scale: 3,
              backgroundColor: "#ffffff",
              features: { removeControlCharacter: false },
            })
            break
          } catch (error) {
            lastError = error
            console.warn(`domToPng percobaan ${attempt + 1} gagal:`, error)
            await new Promise((resolve) => window.setTimeout(resolve, 400))
          }
        }

        // Jaring pengaman terakhir: kalau foto tetap jadi tersangka, coba sekali
        // lagi dengan foto disembunyikan — supaya kartu tetap bisa diunduh
        // (walau tanpa foto) daripada gagal total.
        if (!dataUrl) {
          if (photo) {
            const photoEl = clone.querySelector<HTMLImageElement>(
              `img[src^="data:"], img[alt="${CSS.escape(portal.student.name)}"]`
            )
            if (photoEl) photoEl.style.visibility = "hidden"
          }
          dataUrl = await domToPng(clone, {
            width: 404,
            height: 634,
            scale: 3,
            backgroundColor: "#ffffff",
            features: { removeControlCharacter: false },
          })
        }

        if (!dataUrl) {
          throw lastError instanceof Error
            ? lastError
            : new Error("Screenshot gagal")
        }

        // Kompres: gambar PNG 1212×1902 bisa 2-3 MB. Konversi ke JPEG kualitas 0.9
        // (kartu berfoto — JPEG jauh lebih kecil dan tetap tajam untuk cetak).
        const compressed = await new Promise<string>((resolve) => {
          const img = new Image()
          img.onload = () => {
            try {
              const canvas = document.createElement("canvas")
              canvas.width = img.naturalWidth
              canvas.height = img.naturalHeight
              const ctx = canvas.getContext("2d")
              if (!ctx) return resolve(dataUrl)
              ctx.fillStyle = "#ffffff"
              ctx.fillRect(0, 0, canvas.width, canvas.height)
              ctx.drawImage(img, 0, 0)
              resolve(canvas.toDataURL("image/jpeg", 0.9))
            } catch {
              resolve(dataUrl)
            }
          }
          img.onerror = () => resolve(dataUrl)
          img.src = dataUrl
        })

        const isJpeg = compressed.startsWith("data:image/jpeg")
        const anchor = document.createElement("a")
        anchor.href = compressed
        anchor.download = `${(portal.student.name || "siswa").replace(/\s+/g, "-").toUpperCase()}-${portal.student.nis || ""}${suffix}.${isJpeg ? "jpg" : "png"}`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()

        toast.success("Kartu pelajar berhasil diunduh")
      } finally {
        holder.remove()
      }
    } catch (error) {
      console.error("Gagal mengunduh kartu pelajar:", error)
      const detail =
        error instanceof Error
          ? error.message
          : error && typeof error === "object" && "type" in error
            ? `event ${String((error as Event).type)}`
            : String(error)
      toast.error(`Gagal mengunduh kartu: ${detail.slice(0, 120)}`)
    } finally {
      setBusy(false)
    }
  }

  function handleDownload() {
    return unduhKartu(exportId, "", setIsDownloading)
  }

  function handleDownloadBelakang() {
    return unduhKartu(exportIdBelakang, "-belakang", setIsDownloadingBack)
  }

  return (
    <Drawer>
      <DrawerTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition-colors active:scale-[0.99]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CreditCardIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-bold text-foreground">
              Kartu Pelajar
            </span>
            <span className="block text-[11.5px] text-muted-foreground">
              Lihat kartu identitas digital
            </span>
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DrawerTrigger>
      <DrawerContent className="max-h-[92dvh]">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle>Kartu Pelajar</DrawerTitle>
          <DrawerDescription>
            Kartu identitas digital siswa.
          </DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-8">
          <div
            className="mx-auto"
            style={{
              width: 404 * 0.82,
              height: 634 * 0.82,
            }}
          >
            <div
              style={{
                transform: "scale(0.82)",
                transformOrigin: "top left",
              }}
            >
              <KartuPelajar
                exportId={exportId}
                student={{
                  id: portal.student.id,
                  name: portal.student.name,
                  nis: portal.student.nis,
                  nisn: portal.student.nisn,
                  pob: portal.student.pob,
                  dob: portal.student.dob,
                  gender: portal.student.gender,
                  phone: portal.student.phone,
                  address: portal.student.address,
                  agama: portal.student.agama,
                  photo: portal.student.photo
                    ? `/api/students/photo?id=${portal.student.id}`
                    : portal.student.photo,
                  classroom_id: portal.student.classroom_id,
                  classroom_name: portal.student.classroom,
                }}
              />
            </div>
          </div>

          <p className="mx-auto mt-5 max-w-[331px] text-center text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
            Sisi Belakang
          </p>
          <div
            className="mx-auto mt-2"
            style={{
              width: 404 * 0.82,
              height: 634 * 0.82,
            }}
          >
            <div
              style={{
                transform: "scale(0.82)",
                transformOrigin: "top left",
              }}
            >
              <KartuPelajarBelakang
                exportId={exportIdBelakang}
                nis={portal.student.nis}
              />
            </div>
          </div>

          <Button
            type="button"
            className="mx-auto mt-4 flex w-full max-w-[331px] gap-2"
            onClick={handleDownload}
            disabled={isDownloading}
          >
            {isDownloading ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <DownloadIcon className="size-4" />
            )}
            {isDownloading ? "Menyiapkan gambar..." : "Download Sisi Depan"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="mx-auto mt-2 flex w-full max-w-[331px] gap-2"
            onClick={handleDownloadBelakang}
            disabled={isDownloadingBack}
          >
            {isDownloadingBack ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <DownloadIcon className="size-4" />
            )}
            {isDownloadingBack ? "Menyiapkan gambar..." : "Download Sisi Belakang"}
          </Button>
          <p className="mx-auto mt-2 max-w-[331px] text-center text-[11px] text-muted-foreground">
            Gambar diunduh sesuai tampilan kartu (404 × 634 px, kualitas 3×).
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
