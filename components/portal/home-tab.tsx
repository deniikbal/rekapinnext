"use client"

// Tab Beranda portal siswa — diekstrak dari app/page.tsx tanpa mengubah logika.
//
// DEP BELUM DIEKSTRAK (masih privat di app/page.tsx) — tambahkan import-nya
// begitu file tujuannya jadi:
//   HolidayHero, CaptainTab, AbsenHeader, AbsenMainCard,
//   HistoryCard, EditorialEmptyState

import { useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import {
  ActivityIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  Building2Icon,
  CalendarOffIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  FileTextIcon,
  HistoryIcon,
  SchoolIcon,
  ShieldAlertIcon,
  SunIcon,
  UserRoundIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import {
  SCHOOL_INFO,
  addMonths,
  formatMonthLabel,
  formatShortDate,
  splitClock,
  statBarClass,
  statTextClass,
  summaryItems,
} from "@/lib/portal-utils"
import type {
  BannerProps,
  LocationState,
  StatTone,
  StudentHistoryEntry,
  StudentHistoryResponse,
  StudentPortal,
} from "@/types/portal"

const BerkasTab = dynamic(
  () => import("@/components/portal/berkas-tab").then((m) => m.BerkasTab),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat berkas...
      </div>
    ),
  }
)

const PiketMobile = dynamic(
  () => import("@/components/piket-mobile").then((mod) => mod.PiketMobile),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat modul piket...
      </div>
    ),
  }
)

const SekretarisTab = dynamic(
  () => import("@/components/sekretaris-tab").then((mod) => mod.SekretarisTab),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[320px] items-center justify-center text-sm text-muted-foreground">
        Memuat...
      </div>
    ),
  }
)

// ponytail: salinan lokal — versi lib/portal-utils ambil 1 arg (attendance saja)
// dan formatTimeInJakarta-nya beda format (ada detik). Perilaku page.tsx asli
// dipertahankan. Upgrade: samakan signature di lib lalu hapus kedua salinan.
function formatTimeInJakarta(date: string | Date) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(date))
}

function getTodayAttendanceTime(
  portal: StudentPortal,
  historyData: StudentHistoryResponse | null
) {
  if (!portal.attendance) return null

  const todayEntry = historyData?.history.find(
    (entry) => entry.date === portal.today
  )
  if (todayEntry?.attendance_time) return todayEntry.attendance_time

  if (portal.attendance.attendance_time)
    return portal.attendance.attendance_time

  // types/portal.ts Attendance belum punya created_at/updated_at — baca via cast
  const stamp = portal.attendance as {
    created_at?: string | null
    updated_at?: string | null
  }
  const source = stamp.created_at || stamp.updated_at
  if (!source) return null

  try {
    return formatTimeInJakarta(source)
  } catch {
    return null
  }
}

// ponytail: masih hidup di app/page.tsx (belum diekspor lib). Pindah ke
// lib/portal-utils.ts begitu tersedia.
const summaryTone: Record<(typeof summaryItems)[number]["key"], StatTone> = {
  hadir: "present",
  sakit: "sick",
  izin: "permission",
  alfa: "absent",
}

import { HolidayHero } from "@/components/portal/attendance-section"
import { CaptainTab } from "@/components/portal/captain-tab"
import { HealthTab } from "@/components/portal/health-tab"
import { PullToRefresh } from "@/components/portal/pull-to-refresh"
import { EditorialEmptyState } from "@/components/portal/shared"
import { HistoryCard } from "@/components/portal/history-tab"

export function HomeTab({
  portal,
  initials,
  now,
  historyData,
  isCheckingIn,
  onCheckIn,
  onCheckLocation,
  locationState,
  locationDistance,
  onOpenProfile,
  onOpenHistory,
  banner,
}: {
  portal: StudentPortal
  initials: string
  now: Date
  historyData: StudentHistoryResponse | null
  isCheckingIn: boolean
  onCheckIn: () => void
  onCheckLocation: () => void
  locationState: LocationState
  locationDistance: number | null
  onOpenProfile: () => void
  onOpenHistory: () => void
  banner: BannerProps
}) {
  const hasCheckedIn = Boolean(portal.attendance)
  const isSekretaris = portal.student.organization_role === "sekretaris"
  const isOsis = portal.student.organization_role === "osis"
  const [activeRoleTab, setActiveRoleTab] = useState<
    "kelas" | "rekapguru" | "piket" | "health" | "berkas" | null
  >(null)
  const isHoliday =
    Boolean(portal.holiday?.isHoliday) &&
    portal.settings?.is_holiday_block_enabled !== false
  const lateMinutes = Number(portal.attendance?.late_minutes || 0)
  const attendanceTime = useMemo(
    () => getTodayAttendanceTime(portal, historyData),
    [portal, historyData]
  )

  const bannerBlock = banner.message ? (
    <Alert className="rounded-xl border-attendance-present/30 bg-attendance-present/8 text-attendance-present">
      <CheckCircle2Icon className="size-4" />
      <AlertTitle>Berhasil</AlertTitle>
      <AlertDescription className="text-attendance-present/80">
        {banner.message}
      </AlertDescription>
    </Alert>
  ) : null

  if (isHoliday && !hasCheckedIn && !activeRoleTab) {
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
        <HolidayHero portal={portal} now={now} />

        {bannerBlock}
      </div>
    )
  }

  // Berkas siswa dibuka dari kartu Beranda — tersedia untuk semua siswa.
  if (activeRoleTab === "berkas") {
    return <BerkasTab portal={portal} onBack={() => setActiveRoleTab(null)} />
  }

  // Halaman peran (sekretaris) dibuka dari kartu Beranda
  if (isSekretaris && activeRoleTab === "health") {
    return <HealthTab portal={portal} onBack={() => setActiveRoleTab(null)} />
  }
  if (isSekretaris && activeRoleTab === "kelas") {
    return <CaptainTab portal={portal} onBack={() => setActiveRoleTab(null)} />
  }
  if (isSekretaris && activeRoleTab === "rekapguru") {
    return (
      <SekretarisTab portal={portal} onBack={() => setActiveRoleTab(null)} />
    )
  }
  if (isOsis && activeRoleTab === "piket") {
    return (
      <div className="flex min-h-svh flex-col">
        <PiketMobile embedded />
      </div>
    )
  }

  return (
      <PullToRefresh onRefresh={onCheckIn} refreshing={isCheckingIn}>
        <div className="flex flex-col gap-3.5 px-4 pt-2 pb-6">
          <GreetingHeader
            portal={portal}
            initials={initials}
            onOpenProfile={onOpenProfile}
          />

          <HeroStatusCard
            portal={portal}
            now={now}
            hasCheckedIn={hasCheckedIn}
            isHoliday={isHoliday}
            controlStatus={portal.attendance_control ?? null}
            attendanceTime={attendanceTime}
            lateMinutes={lateMinutes}
          />

          {bannerBlock}

          <MonthStatsGrid summary={portal.summary} portal={portal} />

          <section>
            <p className="a-lbl">Berkas</p>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveRoleTab("berkas")}
                className="a-card flex flex-col items-start gap-2 p-4 text-left transition-transform active:scale-[0.98]"
              >
                <span className="a-ico a-ico-blue">
                  <FileTextIcon className="size-4" />
                </span>
                <span className="text-[13.5px] font-bold tracking-tight text-foreground">
                  Berkas
                </span>
                <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                  Unggah & lihat berkas siswa
                </span>
              </button>
            </div>
          </section>

          {isSekretaris || isOsis ? (
            <RoleQuickActions
              isSekretaris={isSekretaris}
              isOsis={isOsis}
              onSelect={(tab) => setActiveRoleTab(tab)}
            />
          ) : null}

          <SchoolInfoCard portal={portal} />

          <RecentActivityCard
            entries={historyData?.history.slice(0, 5) ?? []}
            onSeeAll={onOpenHistory}
          />
        </div>
      </PullToRefresh>
    )
}

// Kartu aksi cepat per peran — pengganti menu nav peran
export function RoleQuickActions({
  isSekretaris,
  isOsis,
  onSelect,
}: {
  isSekretaris: boolean
  isOsis: boolean
  onSelect: (tab: "kelas" | "rekapguru" | "piket" | "health") => void
}) {
  const actions = [
    ...(isSekretaris
      ? [
          {
            key: "health" as const,
            label: "BB & Lingkar Perut",
            desc: "Pendataan BB & LP",
            icon: ActivityIcon,
            ico: "a-ico-lime",
          },
          {
            key: "kelas" as const,
            label: "Absen Kelas",
            desc: "Catat kehadiran kelas",
            icon: SchoolIcon,
            ico: "",
          },
          {
            key: "rekapguru" as const,
            label: "Rekap Guru",
            desc: "Rekap kehadiran guru",
            icon: BookOpenIcon,
            ico: "a-ico-blue",
          },
        ]
      : []),
    ...(isOsis
      ? [
          {
            key: "piket" as const,
            label: "Piket OSIS",
            desc: "Modul piket OSIS",
            icon: ShieldAlertIcon,
            ico: "a-ico-amber",
          },
        ]
      : []),
  ]

  return (
    <section>
      <p className="a-lbl">
        {isSekretaris && isOsis
          ? "Tugas Organisasi"
          : isOsis
            ? "Tugas OSIS"
            : "Tugas Sekretaris"}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-3">
        {actions.map((action) => {
          const Icon = action.icon
          return (
            <button
              key={action.key}
              type="button"
              onClick={() => onSelect(action.key)}
              className="a-card flex flex-col items-start gap-2 p-4 text-left transition-transform active:scale-[0.98]"
            >
              <span className={cn("a-ico", action.ico)}>
                <Icon className="size-4" />
              </span>
              <span className="text-[13.5px] font-bold tracking-tight text-foreground">
                {action.label}
              </span>
              <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                {action.desc}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function GreetingHeader({
  portal,
  initials,
  onOpenProfile,
}: {
  portal: StudentPortal
  initials: string
  onOpenProfile: () => void
}) {
  return (
    <section className="a-card relative overflow-hidden border-primary/20 bg-primary/10">
      <div className="relative z-10 flex items-center gap-4 px-5 pt-5 pb-4">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Buka profil"
          className="shrink-0 rounded-full transition active:scale-95"
        >
          <Avatar className="size-14 ring-2 ring-primary ring-offset-2 ring-offset-background">
            {portal.student.photo ? (
              <AvatarImage
                src={portal.student.photo}
                alt={portal.student.name}
              />
            ) : null}
            <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-primary/70">
            Selamat datang,
          </p>
          <h1 className="mt-0.5 truncate text-[19px] font-bold tracking-tight text-foreground">
            {portal.student.name}
          </h1>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              {portal.student.classroom}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Buka profil"
          className="a-ico shrink-0"
        >
          <UserRoundIcon className="size-4" />
        </button>
      </div>
    </section>
  )
}

export function HeroStatusCard({
  portal,
  now,
  hasCheckedIn,
  isHoliday,
  controlStatus,
  attendanceTime,
  lateMinutes,
}: {
  portal: StudentPortal
  now: Date
  hasCheckedIn: boolean
  isHoliday: boolean
  controlStatus: StudentPortal["attendance_control"]
  attendanceTime: string | null
  lateMinutes: number
}) {
  const { hour, minute, second } = useMemo(() => splitClock(now), [now])
  const controlInactive = Boolean(controlStatus && !controlStatus.active)

  const pill = controlInactive
    ? {
        label: "Absensi Dinonaktifkan",
        icon: CalendarOffIcon,
      }
    : isHoliday
      ? {
          label: portal.holiday?.name ? "Hari Libur" : "Libur Nasional",
          icon: SunIcon,
        }
      : hasCheckedIn
        ? {
            label: lateMinutes > 0 ? "Hadir · Terlambat" : "Sudah Absen",
            icon: CheckCircle2Icon,
          }
        : {
            label: "Belum Absen",
            icon: ClockIcon,
          }

  const PillIcon = pill.icon

  return (
    <section className="a-card">
      <div className="flex items-start justify-between gap-2.5 px-5 pt-[15px] pb-4">
        <div className="min-w-0">
          <p className="a-lbl">Hari ini</p>
          <p className="mt-1.5 text-sm font-semibold text-foreground">
            {formatShortDate(portal.today)}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span
              className={cn(
                "a-ico size-10 shrink-0",
                controlInactive || isHoliday
                  ? "a-ico-amber"
                  : hasCheckedIn
                    ? "a-ico-teal"
                    : "a-ico-pink"
              )}
            >
              <PillIcon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="a-lbl">Status Presensi</p>
              <p className="mt-0.5 text-[15px] leading-6 font-bold tracking-tight whitespace-nowrap text-foreground">
                {pill.label}
              </p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="a-lbl">Waktu WIB</p>
          <p className="a-num mt-2 text-[25px] text-foreground">
            {hour}
            <span className="text-muted-foreground">:</span>
            {minute}
            <span className="text-muted-foreground">:</span>
            {second}
          </p>
          {hasCheckedIn ? (
            <span
              className={cn(
                "a-status mt-2.5 justify-end",
                lateMinutes > 0
                  ? "text-attendance-sick"
                  : "text-attendance-present"
              )}
            >
              <i />
              {lateMinutes > 0 ? `Telat ${lateMinutes}m` : "Tepat waktu"}
            </span>
          ) : null}
        </div>
      </div>

      {hasCheckedIn && attendanceTime ? (
        <>
          <div className="a-perf" />
          <p className="a-mono px-5 py-3.5 text-[11.5px] text-muted-foreground">
            Tercatat pukul {attendanceTime} WIB
          </p>
        </>
      ) : controlInactive ? (
        <>
          <div className="a-perf" />
          <p className="px-5 py-3.5 text-[11.5px] font-medium text-muted-foreground">
            {controlStatus?.reason ?? "Form absensi tidak tersedia hari ini"}
          </p>
        </>
      ) : isHoliday && portal.holiday?.name ? (
        <>
          <div className="a-perf" />
          <p className="px-5 py-3.5 text-[11.5px] font-medium text-muted-foreground">
            {portal.holiday.name}
          </p>
        </>
      ) : null}
    </section>
  )
}

export function MonthStatsGrid({
  summary,
  portal,
}: {
  summary: StudentPortal["summary"]
  portal: StudentPortal
}) {
  const currentMonth = portal.today.slice(0, 7)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [monthSummary, setMonthSummary] = useState(summary)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadMonthSummary() {
      if (selectedMonth === currentMonth) {
        setMonthSummary(summary)
        setLoading(false)
        return
      }

      setLoading(true)

      try {
        const res = await fetch(
          `/api/student-history?student_id=${portal.student.id}&month=${selectedMonth}`
        )
        const data = res.ok ? await res.json() : null
        if (cancelled || !data) return
        setMonthSummary(data.summary)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void Promise.resolve().then(loadMonthSummary)

    return () => {
      cancelled = true
    }
  }, [selectedMonth, currentMonth, summary, portal.student.id])

  const monthLabel = formatMonthLabel(selectedMonth)
  const canGoNext = selectedMonth < currentMonth
  const totalDays =
    (monthSummary?.hadir || 0) +
    (monthSummary?.sakit || 0) +
    (monthSummary?.izin || 0) +
    (monthSummary?.alfa || 0)

  return (
    <section className="a-card">
      <div className="flex items-start justify-between gap-4 px-5 pt-[15px] pb-4">
        <div>
          <p className="a-lbl">Rangkuman Presensi</p>
          <p className="mt-1 text-[15px] font-bold tracking-tight text-foreground">
            {monthLabel}
          </p>
        </div>
        <div className="inline-flex overflow-hidden rounded-lg border border-border">
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))}
            aria-label="Bulan sebelumnya"
            className="flex h-7 w-[30px] items-center justify-center bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
            disabled={!canGoNext}
            aria-label="Bulan berikutnya"
            className="flex h-7 w-[30px] items-center justify-center border-l border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ChevronRightIcon className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="flex gap-3.5 px-5 pb-3.5">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex-1 animate-pulse">
                <div className="h-5 w-8 rounded bg-muted" />
                <div className="mt-1.5 h-2 w-10 rounded bg-muted" />
                <div className="a-bar-track mt-2" />
              </div>
            ))
          : summaryItems.map((item) => {
              const count = monthSummary[item.key]
              const isEmpty = count === 0
              return (
                <div key={item.key} className="flex-1">
                  <p
                    className={cn(
                      "a-mono text-[19px] leading-none font-bold tracking-tight",
                      isEmpty
                        ? "text-muted-foreground"
                        : statTextClass[summaryTone[item.key]]
                    )}
                  >
                    {count}
                  </p>
                  <p className="a-bar-key mt-0.5">{item.label}</p>
                  <svg className="mt-2 size-6 -rotate-90" viewBox="0 0 24 24">
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      className="text-muted/15"
                    />
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={`${totalDays > 0 ? (count / totalDays) * 56.55 : 0} ${56.55}`}
                      className={cn(
                        !isEmpty
                          ? statTextClass[summaryTone[item.key]]
                          : "text-muted-foreground"
                      )}
                    />
                  </svg>
                </div>
              )
            })}
      </div>
    </section>
  )
}

export function SchoolInfoCard({ portal }: { portal: StudentPortal }) {
  const rows = [
    { k: "Alamat", v: SCHOOL_INFO.address },
    { k: "Kelas", v: portal.student.classroom },
    { k: "Wali Kelas", v: portal.student.homeroom },
  ]

  return (
    <section className="a-card">
      <div className="flex items-center gap-3 px-5 pt-[15px] pb-4">
        <span className="a-ico a-ico-blue shrink-0">
          <Building2Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="a-lbl">Sekolah</p>
          <p className="mt-0.5 truncate text-sm font-bold tracking-tight text-foreground">
            {SCHOOL_INFO.name}
          </p>
        </div>
      </div>

      <div className="a-perf" />

      <div className="px-5 pt-1 pb-2">
        {rows.map((row) => (
          <div
            key={row.k}
            className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
          >
            <span className="a-bar-key">{row.k}</span>
            <span className="truncate text-xs font-semibold text-foreground">
              {row.v}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function RecentActivityCard({
  entries,
  onSeeAll,
}: {
  entries: StudentHistoryEntry[]
  onSeeAll: () => void
}) {
  return (
    <section>
      <header className="flex items-baseline justify-between gap-3">
        <p className="a-lbl">Riwayat Terbaru</p>
        <button
          type="button"
          onClick={onSeeAll}
          className="a-lbl inline-flex items-center gap-1 text-primary"
        >
          Lihat semua
          <ArrowUpRightIcon className="size-3" />
        </button>
      </header>

      {entries.length === 0 ? (
        <EditorialEmptyState
          icon={HistoryIcon}
          title="Belum ada riwayat"
          description="Absensi pertamamu akan muncul di sini setelah melakukan presensi datang."
        />
      ) : (
        <ul className="mt-0.5">
          {entries.map((entry) => (
            <HistoryCard
              key={entry.id}
              entry={entry}
              onZoom={() => {
                /* beranda: zoom tidak dibuka */
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
