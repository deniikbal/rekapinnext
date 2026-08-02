"use client"

import { useEffect, useMemo, useState } from "react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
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

type AlfaClass = { name: string; percentage: number; alfa: number }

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

  const top5Alfa = useMemo(() => {
    return data
      .flatMap((item) => item.classes)
      .filter((cls) => cls.alfa && cls.alfa > 0)
      .sort((a, b) => b.alfa - a.alfa)
      .slice(0, 5)
  }, [data])

  const totalAlfa = top5Alfa.reduce((sum, cls) => sum + cls.alfa, 0)

  return (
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
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-sm font-black tabular-nums",
                    index === 0
                      ? "bg-destructive/10 text-destructive"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {cls.alfa} alfa
                </span>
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
  )
}
