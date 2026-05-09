"use client"

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  ActivityIcon,
  CalendarCheckIcon,
  ClipboardListIcon,
  MoreHorizontalIcon,
  SchoolIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"

import { DashboardShell } from "@/components/dashboard-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const stats = [
  {
    title: "Total Siswa",
    value: "1.248",
    description: "+24 siswa bulan ini",
    icon: UsersIcon,
    trend: "+4,8%",
  },
  {
    title: "Kehadiran Hari Ini",
    value: "94,2%",
    description: "1.176 hadir dari 1.248",
    icon: CalendarCheckIcon,
    trend: "+2,1%",
  },
  {
    title: "Rekap Selesai",
    value: "38",
    description: "Dari 42 rombel aktif",
    icon: ClipboardListIcon,
    trend: "90%",
  },
  {
    title: "Laporan Terkirim",
    value: "126",
    description: "Sinkron otomatis berjalan",
    icon: ActivityIcon,
    trend: "+18",
  },
]

const attendanceData = [
  { day: "Sen", hadir: 92, izin: 5, alfa: 3 },
  { day: "Sel", hadir: 94, izin: 4, alfa: 2 },
  { day: "Rab", hadir: 91, izin: 6, alfa: 3 },
  { day: "Kam", hadir: 96, izin: 3, alfa: 1 },
  { day: "Jum", hadir: 95, izin: 4, alfa: 1 },
  { day: "Sab", hadir: 89, izin: 7, alfa: 4 },
]

const chartConfig = {
  hadir: {
    label: "Hadir",
    color: "var(--primary)",
  },
  izin: {
    label: "Izin/Sakit",
    color: "var(--muted-foreground)",
  },
  alfa: {
    label: "Alfa",
    color: "var(--destructive)",
  },
} satisfies ChartConfig

const classes = [
  {
    name: "XII IPA 1",
    homeroom: "Bu Rina",
    total: 36,
    present: 35,
    status: "Selesai",
  },
  {
    name: "XII IPS 2",
    homeroom: "Pak Dedi",
    total: 34,
    present: 31,
    status: "Perlu cek",
  },
  {
    name: "XI IPA 3",
    homeroom: "Bu Sari",
    total: 35,
    present: 33,
    status: "Selesai",
  },
  {
    name: "X TKJ 1",
    homeroom: "Pak Agus",
    total: 38,
    present: 36,
    status: "Diproses",
  },
]

const activities = [
  "Rekap absensi XII IPA 1 berhasil dibuat.",
  "3 data izin menunggu verifikasi wali kelas.",
  "Laporan mingguan sudah dikirim ke admin.",
  "Sinkronisasi data siswa selesai.",
]

export default function DashboardPage() {
  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
          <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-2">
              <Badge variant="secondary" className="w-fit">
                <SchoolIcon className="size-3.5" />
                Tahun Ajaran 2025/2026
              </Badge>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                  Dashboard Rekapitulasi
                </h1>
                <p className="text-muted-foreground">
                  Pantau absensi, progres rekap, dan laporan sekolah dalam satu
                  tampilan.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline">Unduh Laporan</Button>
              <Button>Tambah Data</Button>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {stats.map((item) => (
              <Card key={item.title}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {item.title}
                  </CardTitle>
                  <div className="rounded-lg bg-primary/10 p-2 text-primary">
                    <item.icon className="size-4" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-baseline gap-2">
                    <div className="text-2xl font-semibold tracking-tight">
                      {item.value}
                    </div>
                    <Badge variant="outline" className="gap-1 text-xs">
                      <TrendingUpIcon className="size-3" />
                      {item.trend}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Tren Kehadiran Mingguan</CardTitle>
                <CardDescription>
                  Persentase hadir, izin/sakit, dan alfa per hari aktif.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={chartConfig}
                  className="h-[300px] w-full"
                >
                  <AreaChart
                    data={attendanceData}
                    margin={{ left: 8, right: 8 }}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="day"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      domain={[0, 100]}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area
                      dataKey="hadir"
                      type="natural"
                      fill="var(--color-hadir)"
                      fillOpacity={0.2}
                      stroke="var(--color-hadir)"
                      strokeWidth={2}
                    />
                    <Area
                      dataKey="izin"
                      type="natural"
                      fill="var(--color-izin)"
                      fillOpacity={0.12}
                      stroke="var(--color-izin)"
                      strokeWidth={2}
                    />
                    <Area
                      dataKey="alfa"
                      type="natural"
                      fill="var(--color-alfa)"
                      fillOpacity={0.12}
                      stroke="var(--color-alfa)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Progres Bulanan</CardTitle>
                <CardDescription>
                  Ringkasan kelengkapan data dan target laporan bulan ini.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <ProgressItem label="Absensi tervalidasi" value={92} />
                <ProgressItem label="Data siswa lengkap" value={86} />
                <ProgressItem label="Laporan wali kelas" value={74} />
                <Separator />
                <div className="rounded-lg border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-secondary p-2 text-secondary-foreground">
                      <ClipboardListIcon className="size-5" />
                    </div>
                    <div>
                      <p className="font-medium">Target berikutnya</p>
                      <p className="text-sm text-muted-foreground">
                        Selesaikan 4 rombel tersisa sebelum pukul 15.00.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <div>
                  <CardTitle>Rekap Kelas Hari Ini</CardTitle>
                  <CardDescription>
                    Daftar kelas yang sudah masuk ke sistem rekap.
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm">
                  Lihat Semua
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kelas</TableHead>
                      <TableHead>Wali Kelas</TableHead>
                      <TableHead>Kehadiran</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {classes.map((item) => (
                      <TableRow key={item.name}>
                        <TableCell className="font-medium">
                          {item.name}
                        </TableCell>
                        <TableCell>{item.homeroom}</TableCell>
                        <TableCell>
                          {item.present}/{item.total} siswa
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.status === "Selesai"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {item.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon-sm">
                            <MoreHorizontalIcon />
                            <span className="sr-only">Buka menu</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Aktivitas Terbaru</CardTitle>
                <CardDescription>
                  Update sistem dan aktivitas rekap terkini.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {activities.map((activity, index) => (
                  <div key={activity} className="flex gap-3">
                    <div className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      {index + 1}
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm leading-none font-medium">
                        {activity}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {index + 1}0 menit lalu
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>
      </main>
    </DashboardShell>
  )
}

function ProgressItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{value}%</span>
      </div>
      <Progress value={value} />
    </div>
  )
}
