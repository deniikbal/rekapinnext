"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2Icon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

const months = [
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

type AlfaStudent = {
  studentId: number
  studentName: string
  nis: string | null
  alfaCount: number
}

type AlfaClass = {
  classroomId: number
  name: string
  percentage: number
  alfa: number
}

type GradeAttendance = {
  grade: string
  percentage: number
  classes: AlfaClass[]
}

export function AttendanceAlfaTop() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year] = useState(now.getFullYear())
  const [data, setData] = useState<GradeAttendance[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedClass, setSelectedClass] = useState<AlfaClass | null>(null)
  const [alfaStudents, setAlfaStudents] = useState<AlfaStudent[]>([])
  const [alfaStudentsLoading, setAlfaStudentsLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/attendance-by-grade?month=${month}&year=${year}`
        )
        const json = res.ok ? await res.json() : []
        if (!cancelled) setData(json)
      } catch {
        if (!cancelled) setData([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void Promise.resolve().then(loadData)

    return () => {
      cancelled = true
    }
  }, [month, year])

  useEffect(() => {
    if (!selectedClass) {
      setAlfaStudents([])
      return
    }
    let cancelled = false
    async function loadStudents() {
      setAlfaStudentsLoading(true)
      try {
        const res = await fetch(
          `/api/attendance-by-grade/students?classroom_id=${selectedClass!.classroomId}&month=${month}&year=${year}`
        )
        const json: AlfaStudent[] = res.ok ? await res.json() : []
        if (!cancelled) setAlfaStudents(json)
      } catch {
        if (!cancelled) setAlfaStudents([])
      } finally {
        if (!cancelled) setAlfaStudentsLoading(false)
      }
    }
    void Promise.resolve().then(loadStudents)
    return () => {
      cancelled = true
    }
  }, [selectedClass, month, year])

  const top5Alfa = useMemo(() => {
    return data
      .flatMap((item) => item.classes)
      .filter((cls) => cls.alfa && cls.alfa > 0)
      .sort((a, b) => b.alfa - a.alfa)
      .slice(0, 5)
  }, [data])

  const totalAlfa = top5Alfa.reduce((sum, cls) => sum + cls.alfa, 0)

  return (
    <>
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle>Alfa Terbanyak</CardTitle>
          <CardDescription>
            5 kelas dengan jumlah alfa terbanyak per bulan.
          </CardDescription>
        </div>
        <NativeSelect
          value={month}
          onChange={(e) => setMonth(Number(e.target.value))}
          className="w-full sm:w-auto"
        >
          {months.map((name, i) => (
            <option key={i} value={i + 1}>
              {name}
            </option>
          ))}
        </NativeSelect>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="rounded-sm border bg-card p-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-8 w-16" />
                <Skeleton className="mt-4 h-2 w-full" />
              </div>
            ))}
          </div>
        ) : top5Alfa.length === 0 ? (
          <p className="rounded-sm border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            Tidak ada data alfa bulan ini.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {top5Alfa.map((cls, index) => (
              <div
                key={cls.name}
                className="flex items-center gap-3 rounded-sm border bg-card p-2.5 shadow-sm"
              >
                <Badge
                  variant="secondary"
                  className="size-8 shrink-0 justify-center rounded-full p-0 text-xs"
                >
                  {index + 1}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{cls.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Kehadiran {cls.percentage.toFixed(2)}% · {cls.alfa} alfa
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedClass(cls)}
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-sm font-black tabular-nums underline-offset-4 hover:underline",
                    index === 0
                      ? "bg-destructive/10 text-destructive"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {cls.alfa} alfa
                </button>
              </div>
            ))}

            {top5Alfa.length > 1 ? (
              <div className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-muted">
                {top5Alfa.map((cls, index) => (
                  <div
                    key={cls.name}
                    className="h-full bg-destructive/60"
                    style={{
                      width: `${totalAlfa > 0 ? (cls.alfa / totalAlfa) * 100 : 0}%`,
                      opacity: 1 - index * 0.15,
                    }}
                  />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>

    <Dialog
      open={!!selectedClass}
      onOpenChange={(open) => !open && setSelectedClass(null)}
    >
      <DialogContent className="grid max-h-[85vh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            Daftar Siswa Alfa {selectedClass?.name}
          </DialogTitle>
          <DialogDescription>
            Rekap siswa dengan absen alfa bulan {months[month - 1]} {year}.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto rounded-sm border">
          {alfaStudentsLoading ? (
            <div className="flex h-32 items-center justify-center text-muted-foreground">
              <Loader2Icon className="size-5 animate-spin" />
            </div>
          ) : alfaStudents.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Tidak ada siswa alfa di kelas ini.
            </p>
          ) : (
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-background">
                <TableRow>
                  <TableHead>Nama Siswa</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead className="text-right">Jumlah Alfa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alfaStudents.map((student) => (
                  <TableRow key={student.studentId}>
                    <TableCell className="font-medium">
                      {student.studentName}
                    </TableCell>
                    <TableCell>{student.nis || "-"}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {student.alfaCount}x
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
    </>
  )
}
