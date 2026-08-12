"use client"

import { useEffect, useState } from "react"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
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

type AlfaStudent = {
  student_id: string
  student_name: string
  nis: string | null
  alfa_count: number
  alfa_dates: string[]
}

type AlfaClassroom = {
  classroom_id: string | null
  classroom_name: string
  students: AlfaStudent[]
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value)
}

function formatDateID(value: string) {
  const date = new Date(value + "T00:00:00+07:00")
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(date)
}

export function StudentAlfaAccordion() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year] = useState(now.getFullYear())
  const [data, setData] = useState<AlfaClassroom[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/dashboard/student-alfa?month=${month}&year=${year}`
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

  return (
    <Card className="shadow-card">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle>Siswa Alfa</CardTitle>
          <CardDescription>
            Siswa dengan absen alfa bulan ini.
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
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <p className="rounded-sm border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            Tidak ada siswa dengan alfa bulan ini.
          </p>
        ) : (
          <Accordion type="multiple" className="w-full">
            {data.map((classroom) => {
              const classTotal = classroom.students.reduce(
                (s, st) => s + st.alfa_count,
                0
              )
              return (
                <AccordionItem
                  key={String(classroom.classroom_id || "no-class")}
                  value={String(classroom.classroom_id || "no-class")}
                  className="rounded-sm border px-3"
                >
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold">
                        {classroom.classroom_name}
                      </span>
                      <Badge
                        variant="secondary"
                        className="shrink-0 font-black text-destructive"
                      >
                        {formatNumber(classTotal)} alfa
                      </Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-1 pt-1">
                      {classroom.students.map((student) => (
                        <div
                          key={student.student_id}
                          className="flex items-center gap-2 rounded-sm border bg-card px-2.5 py-2"
                        >
                          <span className="min-w-0 shrink-0 truncate text-sm font-medium">
                            {student.student_name}
                          </span>
                          <div className="flex flex-1 flex-wrap items-center justify-end gap-1">
                            {student.alfa_dates.map((d) => (
                              <span
                                key={d}
                                className="rounded-sm bg-destructive/10 px-1.5 py-0 text-[11px] font-medium text-destructive"
                              >
                                {formatDateID(d)}
                              </span>
                            ))}
                          </div>
                          <span
                            className={cn(
                              "shrink-0 text-xs font-black tabular-nums",
                              student.alfa_count >= 5
                                ? "text-destructive"
                                : "text-muted-foreground"
                            )}
                          >
                            {formatNumber(student.alfa_count)}x
                          </span>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )
            })}
          </Accordion>
        )}
      </CardContent>
    </Card>
  )
}
