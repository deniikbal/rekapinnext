"use client"

// ─── Profile tab portal guru (Mockup A) ─────────────
import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  AppWindowIcon,
  BuildingIcon,
  CalendarCheckIcon,
  CalendarIcon,
  CheckCircle2Icon,
  GraduationCapIcon,
  IdCardIcon,
  InfoIcon,
  KeyRoundIcon,
  Loader2Icon,
  LogOutIcon,
  SchoolIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { SCHOOL_INFO } from "@/lib/portal-utils"
import type { TeacherSession } from "@/components/guru/shared"

// ─── Types ───────────────────────────────────────────────
type TeacherStats = {
  studentCount: number
  meetingCount: number
  rewardCount: number
  violationCount: number
}

const DEFAULT_STATS: TeacherStats = {
  studentCount: 0,
  meetingCount: 0,
  rewardCount: 0,
  violationCount: 0,
}

export function TeacherProfileTab({
  session,
  onLogout,
}: {
  session: TeacherSession
  onLogout: () => void
}) {
  const initials =
    session.name
      .split(" ")
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "GR"
  const firstName = session.name.split(" ")[0] ?? session.name
  const isWali = Boolean(session.classroom_id && session.classroom_name)

  // Hitung masa kerja dari NIP (18 digit, default PNS) — fallback "Aktif"
  const [masaKerja, setMasaKerja] = useState<string>("Aktif")
  useEffect(() => {
    if (!session.nip) return
    // NIP PNS: 18 digit, 8 digit awal = tgl lahir (YYYYMMDD untuk PNS wanita +1, pria langsung)
    const nip = session.nip.replace(/\D/g, "")
    if (nip.length < 8) {
      setMasaKerja("Aktif")
      return
    }
    const yearPart = parseInt(nip.slice(0, 4), 10)
    // PNS wanita tanggal lahir NIP +1 (tahun), pria langsung
    // Kita pakai asumsi pria (langsung) untuk default
    if (yearPart < 1940 || yearPart > 2010) {
      setMasaKerja("Aktif")
      return
    }
    const startYear = yearPart + 22 //估算 PNS mulai mengajar ~22 tahun
    const now = new Date().getFullYear()
    const years = Math.max(0, now - startYear)
    if (years === 0) {
      setMasaKerja("Baru")
    } else {
      setMasaKerja(`${years} tahun`)
    }
  }, [session.nip])

  // Fetch stats ringan
  const [stats, setStats] = useState<TeacherStats>(DEFAULT_STATS)
  const [statsLoading, setStatsLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    async function loadStats() {
      setStatsLoading(true)
      try {
        // Fetch paralel — semua independen
        const requests: Promise<void>[] = []

        // 1. Siswa di kelas wali (jika ada)
        if (session.classroom_id) {
          requests.push(
            fetch(
              `/api/attendance-by-grade?month=${new Date().getMonth() + 1}&year=${new Date().getFullYear()}`
            )
              .then((r) => (r.ok ? r.json() : []))
              .then(
                (
                  rows: { classes: { classroomId: number; name: string }[] }[]
                ) => {
                  if (cancelled) return
                  const cls = rows
                    .flatMap((r) => r.classes)
                    .find((c) => c.classroomId === session.classroom_id)
                  if (cls) {
                    // Hitung dari students via API terpisah
                    fetch(
                      `/api/teacher-students?classroom_id=${session.classroom_id}`
                    )
                      .then((r) => (r.ok ? r.json() : []))
                      .then((students: unknown[]) => {
                        if (!cancelled) {
                          setStats((s) => ({
                            ...s,
                            studentCount: Array.isArray(students)
                              ? students.length
                              : 0,
                          }))
                        }
                      })
                      .catch(() => {})
                  }
                }
              )
              .catch(() => {})
          )
        }

        await Promise.all(requests)
      } finally {
        if (!cancelled) setStatsLoading(false)
      }
    }
    void Promise.resolve().then(loadStats)
    return () => {
      cancelled = true
    }
  }, [session.classroom_id])

  // Verdict untuk banner
  const verdict = isWali ? "Wali Kelas Aktif" : "Guru Mata Pelajaran"

  const handleLogout = () => {
    toast.success("Berhasil keluar", {
      description: `Sampai jumpa, ${firstName}!`,
    })
    onLogout()
  }

  return (
    <div className="flex flex-1 flex-col gap-3.5 px-4 pt-3 pb-6">
      {/* Header */}
      <header className="flex items-center justify-between pt-1 pb-1">
        <span className="size-9" aria-hidden="true" />
        <p className="text-[15px] font-bold tracking-tight text-foreground">
          Profil Guru
        </p>
        <span className="size-9" aria-hidden="true" />
      </header>

      {/* Hero — banner gradient + avatar + nama + role */}
      <section className="a-card relative overflow-hidden p-0">
        <div
          className="relative px-5 pt-7 pb-6"
          style={{
            backgroundImage:
              "linear-gradient(135deg, var(--primary) 0%, color-mix(in oklch, var(--primary) 70%, transparent) 60%, transparent 100%)",
          }}
        >
          {/* Pola dekoratif */}
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
              backgroundSize: "16px 16px",
            }}
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-center text-center">
            <div className="relative">
              <div className="flex size-20 items-center justify-center overflow-hidden rounded-[18px] border-[3px] border-primary bg-gradient-to-br from-primary/15 to-primary/5 text-[26px] font-black tracking-tight text-primary shadow-sm">
                {initials}
              </div>
              <span
                className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-[3px] border-card bg-primary text-primary-foreground"
                aria-label="Aktif"
                title="Akun aktif"
              >
                <CheckCircle2Icon className="size-3" />
              </span>
            </div>
            <h2 className="mt-3.5 line-clamp-2 text-[19px] leading-tight font-bold tracking-tight text-foreground">
              {session.name}
            </h2>
            <p className="a-mono mt-1 text-[11.5px] font-medium text-muted-foreground">
              NIP {session.nip}
            </p>
            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10.5px] font-bold tracking-wider text-primary uppercase">
              <ShieldCheckIcon className="size-3" />
              {verdict}
            </span>
            {isWali ? (
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2 py-0.5 text-[10.5px] font-semibold text-foreground backdrop-blur-sm">
                <BuildingIcon className="size-3" />
                {session.classroom_name}
              </span>
            ) : null}
          </div>
        </div>

        {/* Strip ringkasan 3-stat ala Mockup A */}
        <div className="flex divide-x divide-border/70 border-t border-border/60 bg-muted/20">
          <StatBlock
            icon={<UsersIcon className="size-3.5" />}
            label="Siswa"
            value={statsLoading ? "…" : stats.studentCount || "—"}
            tone="primary"
          />
          <StatBlock
            icon={<CalendarCheckIcon className="size-3.5" />}
            label="Masa Kerja"
            value={masaKerja}
            tone="emerald"
          />
          <StatBlock
            icon={<SparklesIcon className="size-3.5" />}
            label="Status"
            value="Aktif"
            tone="amber"
          />
        </div>
      </section>

      {/* Card Identitas */}
      <section>
        <SectionLabel icon={<IdCardIcon className="size-3.5" />}>
          Identitas Guru
        </SectionLabel>
        <div className="a-card mt-2 divide-y divide-border/70 px-4">
          <InfoRow
            icon={<UserIcon className="size-4" />}
            label="Nama Lengkap"
            value={session.name}
          />
          <InfoRow
            icon={<KeyRoundIcon className="size-4" />}
            label="NIP"
            value={session.nip}
            mono
          />
          <InfoRow
            icon={<BuildingIcon className="size-4" />}
            label="Wali Kelas"
            value={session.classroom_name || "—"}
            valueTone={isWali ? "primary" : "muted"}
          />
          <InfoRow
            icon={<GraduationCapIcon className="size-4" />}
            label="Peran"
            value={verdict}
            valueTone="primary"
          />
        </div>
      </section>

      {/* Card Informasi Aplikasi */}
      <section>
        <SectionLabel icon={<InfoIcon className="size-3.5" />}>
          Aplikasi
        </SectionLabel>
        <div className="a-card mt-2 divide-y divide-border/70 px-4">
          <InfoRow
            icon={<AppWindowIcon className="size-4" />}
            label="Portal"
            value="Guru Rekapin"
          />
          <InfoRow
            icon={<SchoolIcon className="size-4" />}
            label="Sekolah"
            value={SCHOOL_INFO.name}
          />
          <InfoRow
            icon={<CalendarIcon className="size-4" />}
            label="Tahun Ajaran"
            value={new Date().getFullYear().toString()}
          />
        </div>
      </section>

      {/* Footer logout — kartu informatif ala Mockup A siswa */}
      <div className="mt-1">
        <button
          type="button"
          onClick={handleLogout}
          className="a-card group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-destructive/5"
        >
          <span className="group-hover:text-destructive-foreground flex size-10 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive transition-colors group-hover:bg-destructive">
            <LogOutIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-bold text-destructive">
              Keluar Akun
            </p>
            <p className="truncate text-[11.5px] text-muted-foreground">
              Anda akan diminta login ulang
            </p>
          </div>
          <span className="text-destructive/40 transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </button>
      </div>
    </div>
  )
}

// ─── Subcomponents ─────────────────────────────────────────

function SectionLabel({
  children,
  icon,
}: {
  children: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <p className="a-lbl flex items-center gap-1.5">
      {icon}
      {children}
    </p>
  )
}

function StatBlock({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  tone: "primary" | "emerald" | "amber"
}) {
  const toneClass =
    tone === "primary"
      ? "text-primary"
      : tone === "emerald"
        ? "text-emerald-600"
        : "text-amber-600"
  return (
    <div className="flex-1 px-3 py-3 text-center">
      <p
        className={cn(
          "inline-flex items-center justify-center gap-1 text-[10px] font-bold tracking-wider uppercase",
          toneClass
        )}
      >
        {icon}
        {label}
      </p>
      <p className="a-mono mt-1 text-[16px] leading-none font-black tracking-tight text-foreground">
        {value}
      </p>
    </div>
  )
}

function InfoRow({
  icon,
  label,
  value,
  mono,
  valueTone = "default",
}: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  mono?: boolean
  valueTone?: "default" | "primary" | "muted"
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="flex min-w-0 items-center gap-2 text-[11.5px] font-medium text-muted-foreground">
        <span className="text-muted-foreground/70">{icon}</span>
        {label}
      </span>
      <span
        className={cn(
          "shrink truncate text-right text-[12.5px] font-semibold",
          mono && "a-mono",
          valueTone === "primary" && "text-primary",
          valueTone === "muted" && "text-muted-foreground",
          valueTone === "default" && "text-foreground"
        )}
      >
        {value}
      </span>
    </div>
  )
}
