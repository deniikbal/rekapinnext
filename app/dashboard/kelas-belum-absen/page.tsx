"use client"

import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
  SendIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

const DAY_NAMES = [
  "",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const

type MissingTeacher = {
  teacher_id: string
  teacher_name: string
  subject: string | null
}

type MissingClassroom = {
  classroom_id: number
  classroom_name: string
  teachers: MissingTeacher[]
}

type MissingResponse = {
  date: string
  day_of_week: number
  total_classrooms: number
  total_missing: number
  classrooms: MissingClassroom[]
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
}

function formatDateId(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00+07:00")
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function shiftDate(dateStr: string, days: number) {
  const [y, m, d] = dateStr.split("-").map(Number)
  const dt = new Date(y, m - 1, d + days)
  const yyyy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, "0")
  const dd = String(dt.getDate()).padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
}

export default function KelasBelumAbsenPage() {
  const today = getJakartaDate()
  const [date, setDate] = useState(today)
  const [search, setSearch] = useState("")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc")
  const [testMode, setTestMode] = useState(false)
  const [sending, setSending] = useState(false)

  async function sendRecap() {
    setSending(true)
    try {
      const res = await fetch("/api/teacher-attendance/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, test_mode: testMode }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || json.reason || "Gagal mengirim rekap guru")
        return
      }
      toast.success(
        testMode
          ? `Rekap terkirim ke nomor test (${json.total_classrooms} kelas belum lapor)`
          : `Rekap terkirim ke group sekretaris (${json.total_classrooms} kelas belum lapor)`
      )
    } catch (err) {
      console.error("Error sending teacher recap:", err)
      toast.error("Terjadi kesalahan saat mengirim rekap guru")
    } finally {
      setSending(false)
    }
  }

  const { data, isPending, isFetching, error, refetch } =
    useQuery<MissingResponse>({
      queryKey: ["teacher-attendance-missing", date],
      queryFn: async () => {
        const res = await fetch(`/api/teacher-attendance/missing?date=${date}`)
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || "Gagal memuat data")
        return json
      },
    })

  const filtered = useMemo(() => {
    if (!data) return []
    const q = search.toLowerCase().trim()
    let list = data.classrooms
    if (q) {
      list = list.filter(
        (c) =>
          c.classroom_name.toLowerCase().includes(q) ||
          c.teachers.some(
            (t) =>
              t.teacher_name.toLowerCase().includes(q) ||
              (t.subject || "").toLowerCase().includes(q)
          )
      )
    }
    const collator = new Intl.Collator("id", { numeric: true })
    list = [...list].sort((a, b) => {
      const cmp = collator.compare(a.classroom_name, b.classroom_name)
      return sortOrder === "asc" ? cmp : -cmp
    })
    return list
  }, [data, search, sortOrder])

  const isWeekend = data ? data.day_of_week > 5 : false

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Kelas Belum Absen
            </h1>
            <p className="text-sm text-muted-foreground">
              Kelas yang belum mengisi rekap kehadiran guru melalui sekretaris.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setDate(shiftDate(date, -1))}
                aria-label="Hari sebelumnya"
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              <div className="flex items-center gap-2 rounded-sm border bg-card px-3 py-1.5">
                <CalendarDaysIcon className="size-4 text-muted-foreground" />
                <input
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-transparent text-sm font-medium outline-none"
                  aria-label="Pilih tanggal"
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setDate(shiftDate(date, 1))}
                disabled={date >= today}
                aria-label="Hari berikutnya"
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDate(today)}
              disabled={date === today}
            >
              Hari ini
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label="Muat ulang data"
            >
              <RefreshCwIcon
                className={cn("size-4", isFetching && "animate-spin")}
              />
            </Button>
            <div className="flex items-center gap-2 rounded-sm border bg-card px-3 py-1.5">
              <Switch
                id="recap-test-mode"
                checked={testMode}
                onCheckedChange={setTestMode}
              />
              <Label htmlFor="recap-test-mode" className="text-xs font-normal">
                Mode test
              </Label>
            </div>
            <Button
              onClick={sendRecap}
              disabled={sending || isPending}
              className="gap-1.5"
            >
              {sending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SendIcon className="size-4" />
              )}
              {sending ? "Mengirim..." : "Kirim Rekap Guru"}
            </Button>
          </div>
        </section>

        {isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-9 w-full sm:max-w-xs" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertTriangleIcon />
            <AlertTitle>Gagal memuat data</AlertTitle>
            <AlertDescription>
              {error instanceof Error ? error.message : "Gagal memuat data"}
            </AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Coba lagi
              </Button>
            </AlertAction>
          </Alert>
        ) : data ? (
          <>
            <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-sm border bg-card px-4 py-3">
              <div className="flex items-baseline gap-2">
                <span
                  className={cn(
                    "text-2xl font-semibold tabular-nums",
                    data.total_classrooms > 0 && "text-destructive"
                  )}
                >
                  {data.total_classrooms}
                </span>
                <span className="text-xs text-muted-foreground">
                  kelas belum lapor
                </span>
              </div>
              <div aria-hidden className="hidden h-6 w-px bg-border sm:block" />
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums">
                  {data.total_missing}
                </span>
                <span className="text-xs text-muted-foreground">
                  guru belum direkap
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground sm:ml-auto">
                <CalendarDaysIcon className="size-4" />
                <span className="font-medium text-foreground">
                  {formatDateId(data.date)}
                </span>
                {isWeekend ? (
                  <Badge variant="secondary">Hari libur</Badge>
                ) : null}
              </div>
            </section>

            {data.total_classrooms === 0 ? (
              <Empty className="border py-12">
                <EmptyHeader>
                  {isWeekend ? (
                    <>
                      <EmptyMedia variant="icon">
                        <CalendarDaysIcon />
                      </EmptyMedia>
                      <EmptyTitle>Hari libur, tidak ada jadwal</EmptyTitle>
                      <EmptyDescription>
                        Hari {DAY_NAMES[data.day_of_week]} bukan hari sekolah,
                        jadi tidak ada jadwal mengajar yang perlu direkap.
                      </EmptyDescription>
                    </>
                  ) : (
                    <>
                      <EmptyMedia variant="icon">
                        <CheckCircle2Icon />
                      </EmptyMedia>
                      <EmptyTitle>Semua kelas sudah lapor</EmptyTitle>
                      <EmptyDescription>
                        Tidak ada kelas yang belum mengisi rekap kehadiran guru
                        pada tanggal ini.
                      </EmptyDescription>
                    </>
                  )}
                </EmptyHeader>
              </Empty>
            ) : (
              <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-56 flex-1 sm:max-w-xs">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari kelas atau guru..."
                      className="pl-9"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSortOrder((o) => (o === "asc" ? "desc" : "asc"))
                    }
                    className="gap-1.5"
                  >
                    {sortOrder === "asc" ? (
                      <ArrowDownIcon className="size-3.5" />
                    ) : (
                      <ArrowUpIcon className="size-3.5" />
                    )}
                    {sortOrder === "asc" ? "A-Z" : "Z-A"}
                  </Button>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {filtered.length === data.total_classrooms
                      ? `${data.total_classrooms} kelas`
                      : `${filtered.length} dari ${data.total_classrooms} kelas`}
                  </span>
                </div>

                <div className="overflow-hidden rounded-sm border bg-card">
                  <div className="hidden grid-cols-[12rem_1fr] items-center gap-4 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground sm:grid">
                    <span>Kelas</span>
                    <span>Guru belum direkap</span>
                  </div>
                  {filtered.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                      Tidak ada hasil untuk &ldquo;{search}&rdquo;.
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {filtered.map((cls) => (
                        <li
                          key={cls.classroom_id}
                          className="grid gap-2 px-4 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4"
                        >
                          <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:justify-start sm:gap-0.5">
                            <span className="text-sm font-medium">
                              {cls.classroom_name}
                            </span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {cls.teachers.length} guru
                            </span>
                          </div>
                          <ul className="flex flex-wrap content-start gap-1.5">
                            {cls.teachers.map((t) => (
                              <Badge
                                key={t.teacher_id}
                                variant="outline"
                                className="max-w-full gap-1 font-normal"
                              >
                                <span className="truncate">
                                  {t.teacher_name}
                                </span>
                                {t.subject ? (
                                  <span className="shrink-0 text-muted-foreground">
                                    · {t.subject}
                                  </span>
                                ) : null}
                              </Badge>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}
          </>
        ) : null}
      </main>
    </DashboardShell>
  )
}
