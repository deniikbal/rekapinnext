"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  DownloadIcon,
  FileSpreadsheetIcon,
  GraduationCapIcon,
  ListIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SchoolIcon,
  Trash2Icon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

type AcademicYear = { id: number; name: string; is_active: boolean }
type Classroom = { id: number; name: string; student_count: number }
type Student = {
  id: number
  name: string
  nis: string | null
  classroom_id: number | null
  status: string
}
type MappingRow = { fromClassroomId: string; toClassroomId: string }
type ImportRow = {
  nis: string
  name: string
  className: string
  studentName?: string
  classroomId?: number
  classroomName?: string
  valid: boolean
  error: string
}

const initialMappings: MappingRow[] = Array.from({ length: 8 }, () => ({
  fromClassroomId: "",
  toClassroomId: "",
}))

export default function KenaikanKelasPage() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [sourceYearId, setSourceYearId] = useState("")
  const [targetYearId, setTargetYearId] = useState("")
  const [mappings, setMappings] = useState<MappingRow[]>(initialMappings)
  const [importRows, setImportRows] = useState<ImportRow[]>([])
  const [importFileName, setImportFileName] = useState("")
  const [importMode, setImportMode] = useState<"excel" | "manual">("excel")
  const [manualNis, setManualNis] = useState("")
  const [manualClassroomId, setManualClassroomId] = useState("")

  useEffect(() => {
    async function loadData() {
      try {
        const [yearsResponse, classroomsResponse, studentsResponse] =
          await Promise.all([
            fetch("/api/academic-years"),
            fetch("/api/classrooms"),
            fetch("/api/students"),
          ])

        const yearsData = yearsResponse.ok ? await yearsResponse.json() : []
        setYears(yearsData)
        setClassrooms(
          classroomsResponse.ok ? await classroomsResponse.json() : []
        )
        setStudents(studentsResponse.ok ? await studentsResponse.json() : [])

        const active = yearsData.find((year: AcademicYear) => year.is_active)
        if (active) setSourceYearId(String(active.id))
      } catch (error) {
        console.error(error)
        toast.error("Gagal memuat data kenaikan kelas")
      } finally {
        setLoading(false)
      }
    }

    void loadData()
  }, [])

  const classroomMap = useMemo(
    () =>
      new Map(classrooms.map((classroom) => [String(classroom.id), classroom])),
    [classrooms]
  )

  const gradeXClassrooms = useMemo(
    () =>
      classrooms
        .filter((item) => /^X(\s|$)/i.test(item.name))
        .sort(sortClassroom),
    [classrooms]
  )
  const gradeXiClassrooms = useMemo(
    () =>
      classrooms
        .filter((item) => /^XI(\s|$)/i.test(item.name))
        .sort(sortClassroom),
    [classrooms]
  )
  const gradeXiiClassrooms = useMemo(
    () =>
      classrooms
        .filter((item) => /^XII(\s|$)/i.test(item.name))
        .sort(sortClassroom),
    [classrooms]
  )

  const stats = useMemo(
    () => ({
      active: students.filter((student) => student.classroom_id).length,
      x: countStudentsByClassrooms(students, gradeXClassrooms),
      xi: countStudentsByClassrooms(students, gradeXiClassrooms),
      xii: countStudentsByClassrooms(students, gradeXiiClassrooms),
    }),
    [students, gradeXClassrooms, gradeXiClassrooms, gradeXiiClassrooms]
  )

  const mappingPreview = useMemo(() => {
    return mappings
      .filter((row) => row.fromClassroomId && row.toClassroomId)
      .map((row) => {
        const from = classroomMap.get(row.fromClassroomId)
        const to = classroomMap.get(row.toClassroomId)
        const count = students.filter(
          (student) =>
            String(student.classroom_id || "") === row.fromClassroomId
        ).length
        return {
          ...row,
          fromName: from?.name || "-",
          toName: to?.name || "-",
          count,
        }
      })
  }, [mappings, classroomMap, students])

  const validImportRows = useMemo(
    () => importRows.filter((row) => row.valid),
    [importRows]
  )
  const xiiCount = stats.xii
  const canProcess = Boolean(sourceYearId)

  function updateMapping(
    index: number,
    field: keyof MappingRow,
    value: string | null
  ) {
    setMappings((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value || "" } : row
      )
    )
  }

  function resetMapping() {
    setMappings(initialMappings)
  }

  const manualPreview = useMemo(() => {
    const nis = manualNis.trim()
    if (!nis) return null
    const s = students.find((st) => st.nis === nis && st.status === "aktif")
    if (!s) return { found: false as const, name: null, classroom: null }
    const cls = classrooms.find((c) => c.id === s.classroom_id)
    return { found: true as const, name: s.name, classroom: cls?.name ?? null }
  }, [manualNis, students, classrooms])

  function handleManualAdd() {
    const nis = manualNis.trim()
    if (!nis || !manualClassroomId) return

    const student = students.find((s) => s.nis === nis && s.status === "aktif")
    const classroom = classrooms.find((c) => String(c.id) === manualClassroomId)

    const existing = importRows.find((r) => r.nis === nis)
    if (existing) {
      toast.error(`NIS ${nis} sudah ada di daftar`)
      return
    }

    const error = !student
      ? "NIS tidak ditemukan"
      : !classroom
        ? "Kelas tidak ditemukan"
        : ""

    setImportRows((prev) => [
      ...prev,
      {
        nis,
        name: student?.name ?? "",
        className: classroom?.name ?? "",
        studentName: student?.name,
        classroomId: classroom?.id,
        classroomName: classroom?.name,
        valid: !error,
        error,
      },
    ])
    setManualNis("")
    setManualClassroomId("")
  }

  function handleManualRemove(nis: string) {
    setImportRows((prev) => prev.filter((r) => r.nis !== nis))
  }

  async function handleImportFile(file: File | null) {
    if (!file) return

    setImportFileName(file.name)
    try {
      const rows = await readPromotionExcel(file, classrooms, students)
      setImportRows(rows)
      toast.success(
        `Berhasil membaca ${rows.length.toLocaleString("id-ID")} baris dari Excel`
      )
    } catch (error) {
      console.error(error)
      setImportRows([])
      toast.error("Gagal membaca file Excel")
    }
  }

  async function downloadImportTemplate() {
    const { default: ExcelJS } = await import("exceljs")
    const { saveAs } = await import("file-saver")
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Import X ke XI")

    worksheet.columns = [
      { header: "nis", key: "nis", width: 18 },
      { header: "nama", key: "nama", width: 32 },
      { header: "kelas_baru", key: "kelas_baru", width: 24 },
    ]
    worksheet.addRow({ nis: "12345", nama: "Andi", kelas_baru: "XI MIPA 2" })
    worksheet.getRow(1).font = { bold: true }

    const buffer = await workbook.xlsx.writeBuffer()
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "template-import-kenaikan-x-ke-xi.xlsx"
    )
  }

  async function processPromotion(
    action: "graduate-xii" | "map-xi-xii" | "import-x-xi"
  ) {
    if (!sourceYearId) {
      toast.error("Pilih tahun ajaran asal terlebih dahulu")
      return
    }
    if (action !== "graduate-xii" && !targetYearId) {
      toast.error("Pilih tahun ajaran tujuan terlebih dahulu")
      return
    }

    const payload = {
      action,
      sourceYearId,
      targetYearId,
      mappings: mappingPreview.map((row) => ({
        fromClassroomId: row.fromClassroomId,
        toClassroomId: row.toClassroomId,
      })),
      imports: validImportRows.map((row) => ({
        nis: row.nis,
        classroomId: row.classroomId,
      })),
    }

    setProcessing(true)
    try {
      const response = await fetch("/api/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || "Gagal memproses kenaikan kelas")
        return
      }
      toast.success(
        `Proses berhasil untuk ${Number(data.count || 0).toLocaleString("id-ID")} siswa`
      )
      const studentsResponse = await fetch("/api/students")
      if (studentsResponse.ok) setStudents(await studentsResponse.json())
    } catch (error) {
      console.error(error)
      toast.error("Terjadi kesalahan saat memproses kenaikan kelas")
    } finally {
      setProcessing(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Kenaikan Kelas
          </h1>
          <p className="text-sm text-muted-foreground">
            Proses lulus kelas XII, mapping XI ke XII, dan import pembagian X ke
            XI.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <StatCard
            label="Siswa Aktif"
            value={stats.active}
            description="Memiliki kelas"
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Kelas X"
            value={stats.x}
            description="Siap diacak ke XI"
            icon={SchoolIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Kelas XI"
            value={stats.xi}
            description="Mapping ke XII"
            icon={ArrowRightIcon}
            accent="from-amber-500/10 to-amber-500/0 text-amber-600 dark:text-amber-400"
            ringClass="ring-amber-500/20"
          />
          <StatCard
            label="Kelas XII"
            value={stats.xii}
            description="Siap diluluskan"
            icon={GraduationCapIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
        </section>

        {!loading && years.length === 0 ? (
          <Alert>
            <CalendarAlert />
            <AlertTitle>Tahun ajaran belum tersedia</AlertTitle>
            <AlertDescription>
              Buat tahun ajaran di Data Master &gt; Tahun Ajaran sebelum
              memproses kenaikan kelas.
            </AlertDescription>
          </Alert>
        ) : null}

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Proses Kenaikan Kelas</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    Preview wajib dicek
                  </Badge>
                </div>
                <CardDescription>
                  Pilih tahun ajaran asal dan tujuan, lalu cek preview sebelum
                  memproses.
                </CardDescription>
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="space-y-2 md:col-span-6">
                <Label>Tahun ajaran asal</Label>
                <YearSelect
                  value={sourceYearId}
                  onChange={setSourceYearId}
                  years={years}
                  placeholder="Pilih tahun asal"
                />
              </div>
              <div className="space-y-2 md:col-span-6">
                <Label>Tahun ajaran tujuan</Label>
                <YearSelect
                  value={targetYearId}
                  onChange={setTargetYearId}
                  years={years.filter(
                    (year) => String(year.id) !== sourceYearId
                  )}
                  placeholder="Pilih tahun tujuan"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-32 items-center justify-center gap-2 text-muted-foreground">
                <Loader2Icon className="size-4 animate-spin" />
                Memuat data...
              </div>
            ) : (
              <Tabs defaultValue="graduate" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="graduate">Luluskan XII</TabsTrigger>
                  <TabsTrigger value="mapping">XI ke XII</TabsTrigger>
                  <TabsTrigger value="import">X ke XI</TabsTrigger>
                  <TabsTrigger value="fix">Koreksi</TabsTrigger>
                </TabsList>

                <TabsContent value="graduate" className="mt-6 space-y-4">
                  <Alert>
                    <GraduationCapIcon className="size-4" />
                    <AlertTitle>Luluskan kelas XII</AlertTitle>
                    <AlertDescription>
                      Sistem akan mengubah siswa kelas XII menjadi status lulus
                      dan mengosongkan kelas aktifnya.
                    </AlertDescription>
                  </Alert>
                  <PreviewTable
                    rows={gradeXiiClassrooms.map((item) => ({
                      from: item.name,
                      to: "Alumni / Lulus",
                      count: students.filter(
                        (student) => student.classroom_id === item.id
                      ).length,
                    }))}
                  />
                  <Button
                    className="gap-2"
                    disabled={!canProcess || processing || xiiCount === 0}
                    onClick={() => processPromotion("graduate-xii")}
                  >
                    <CheckCircle2Icon className="size-4" />
                    {processing
                      ? "Memproses..."
                      : `Luluskan ${xiiCount.toLocaleString("id-ID")} Siswa`}
                  </Button>
                </TabsContent>

                <TabsContent value="mapping" className="mt-6 space-y-4">
                  <div className="grid gap-3">
                    {mappings.map((row, index) => (
                      <div
                        key={index}
                        className="grid gap-3 rounded-sm border p-3 md:grid-cols-[1fr_auto_1fr] md:items-center"
                      >
                        <Select
                          value={row.fromClassroomId}
                          onValueChange={(value) =>
                            updateMapping(index, "fromClassroomId", value)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Kelas XI asal" />
                          </SelectTrigger>
                          <SelectContent>
                            {getAvailableClassrooms(
                              gradeXiClassrooms,
                              mappings,
                              index,
                              "fromClassroomId"
                            ).map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <ArrowRightIcon className="mx-auto hidden size-4 text-muted-foreground md:block" />
                        <Select
                          value={row.toClassroomId}
                          onValueChange={(value) =>
                            updateMapping(index, "toClassroomId", value)
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Kelas XII tujuan" />
                          </SelectTrigger>
                          <SelectContent>
                            {getAvailableClassrooms(
                              gradeXiiClassrooms,
                              mappings,
                              index,
                              "toClassroomId"
                            ).map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                  <PreviewTable
                    rows={mappingPreview.map((row) => ({
                      from: row.fromName,
                      to: row.toName,
                      count: row.count,
                    }))}
                  />
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      className="gap-2"
                      disabled={
                        !canProcess ||
                        !targetYearId ||
                        processing ||
                        mappingPreview.length === 0
                      }
                      onClick={() => processPromotion("map-xi-xii")}
                    >
                      <CheckCircle2Icon className="size-4" />
                      Proses Mapping
                    </Button>
                    <Button
                      variant="outline"
                      className="gap-2"
                      onClick={resetMapping}
                    >
                      <RotateCcwIcon className="size-4" />
                      Reset Mapping
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="import" className="mt-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant={importMode === "excel" ? "default" : "outline"}
                      size="sm"
                      className="gap-1.5"
                      onClick={() => setImportMode("excel")}
                    >
                      <FileSpreadsheetIcon className="size-3.5" />
                      Import Excel
                    </Button>
                    <Button
                      variant={importMode === "manual" ? "default" : "outline"}
                      size="sm"
                      className="gap-1.5"
                      onClick={() => setImportMode("manual")}
                    >
                      <ListIcon className="size-3.5" />
                      Input Manual
                    </Button>
                  </div>

                  {importMode === "excel" ? (
                    <div
                      className="space-y-3 rounded-sm border p-4"
                      key="import-excel"
                    >
                      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                        <div className="space-y-2">
                          <Label htmlFor="promotion-file">
                            File Excel pembagian kelas baru
                          </Label>
                          <Input
                            id="promotion-file"
                            type="file"
                            accept=".xlsx,.xls"
                            defaultValue=""
                            onChange={(event) =>
                              handleImportFile(event.target.files?.[0] ?? null)
                            }
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-2"
                          onClick={downloadImportTemplate}
                        >
                          <DownloadIcon className="size-4" />
                          Unduh Template
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Format kolom: nis, nama, kelas_baru. Kolom nama
                        opsional, kelas baru harus sama dengan nama kelas di
                        Data Master Kelas.
                      </p>
                      {importFileName ? (
                        <Badge
                          variant="secondary"
                          className="w-fit font-normal"
                        >
                          {importFileName}
                        </Badge>
                      ) : null}
                    </div>
                  ) : (
                    <div
                      className="space-y-3 rounded-sm border p-4"
                      key="import-manual"
                    >
                      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
                        <div className="space-y-2">
                          <Label htmlFor="manual-nis">NIS Siswa</Label>
                          <Input
                            id="manual-nis"
                            placeholder="Masukkan NIS"
                            value={manualNis}
                            onChange={(e) => setManualNis(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleManualAdd()
                            }}
                          />
                          {manualPreview ? (
                            manualPreview.found ? (
                              <p className="text-xs font-medium">
                                <span className="text-foreground">
                                  {manualPreview.name}
                                </span>{" "}
                                <span className="text-muted-foreground">
                                  · {manualPreview.classroom || "(tanpa kelas)"}
                                </span>
                              </p>
                            ) : (
                              <p className="text-xs font-medium text-destructive">
                                NIS tidak ditemukan
                              </p>
                            )
                          ) : null}
                        </div>
                        <div className="space-y-2">
                          <Label>Kelas XI Tujuan</Label>
                          <Select
                            value={manualClassroomId}
                            onValueChange={setManualClassroomId}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Pilih kelas" />
                            </SelectTrigger>
                            <SelectContent>
                              {gradeXiClassrooms.map((item) => (
                                <SelectItem
                                  key={item.id}
                                  value={String(item.id)}
                                >
                                  {item.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          className="gap-1.5"
                          disabled={!manualNis.trim() || !manualClassroomId}
                          onClick={handleManualAdd}
                        >
                          <PlusIcon className="size-3.5" />
                          Tambah
                        </Button>
                      </div>
                    </div>
                  )}

                  {importMode === "manual" && importRows.length > 0 ? (
                    <div className="overflow-hidden rounded-sm border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableHead>NIS</TableHead>
                            <TableHead>Nama</TableHead>
                            <TableHead>Kelas Tujuan</TableHead>
                            <TableHead className="w-12"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {importRows.map((row) => (
                            <TableRow key={row.nis}>
                              <TableCell className="font-mono text-xs">
                                {row.nis}
                              </TableCell>
                              <TableCell>
                                {row.studentName || row.name || "-"}
                              </TableCell>
                              <TableCell>
                                {row.valid ? (
                                  row.classroomName
                                ) : (
                                  <Badge
                                    variant="destructive"
                                    className="font-normal"
                                  >
                                    {row.error}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 text-muted-foreground hover:text-destructive"
                                  onClick={() => handleManualRemove(row.nis)}
                                >
                                  <Trash2Icon className="size-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : importMode === "excel" ? (
                    <ImportPreview rows={importRows} />
                  ) : null}

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      className="gap-2"
                      disabled={
                        !canProcess ||
                        !targetYearId ||
                        processing ||
                        validImportRows.length === 0
                      }
                      onClick={() => processPromotion("import-x-xi")}
                    >
                      <CheckCircle2Icon className="size-4" />
                      Proses {validImportRows.length.toLocaleString(
                        "id-ID"
                      )}{" "}
                      Siswa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="gap-2"
                      disabled={importRows.length === 0}
                      onClick={() => {
                        setImportRows([])
                        setImportFileName("")
                        setManualNis("")
                        setManualClassroomId("")
                      }}
                    >
                      <RotateCcwIcon className="size-4" />
                      Reset
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="fix" className="mt-6 space-y-4">
                  <FixMappingTab
                    years={years}
                    classrooms={classrooms.sort(sortClassroom)}
                    targetYearId={targetYearId}
                    setTargetYearId={setTargetYearId}
                    processing={processing}
                    setProcessing={setProcessing}
                    onSuccess={() => {
                      fetch("/api/students")
                        .then((res) => res.json())
                        .then(setStudents)
                        .catch(console.error)
                    }}
                  />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </main>
    </DashboardShell>
  )
}

function YearSelect({
  value,
  onChange,
  years,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  years: AcademicYear[]
  placeholder: string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {years.map((year) => (
          <SelectItem key={year.id} value={String(year.id)}>
            {year.name}
            {year.is_active ? " (aktif)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function PreviewTable({
  rows,
}: {
  rows: Array<{ from: string; to: string; count: number }>
}) {
  return (
    <div className="overflow-hidden rounded-sm border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>Dari</TableHead>
            <TableHead>Menjadi</TableHead>
            <TableHead className="text-right">Jumlah Siswa</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={3}
                className="h-24 text-center text-muted-foreground"
              >
                Belum ada preview.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row, index) => (
              <TableRow
                key={`${row.from}-${row.to}-${index}`}
                className="transition-colors hover:bg-muted/40"
              >
                <TableCell>{row.from}</TableCell>
                <TableCell>{row.to}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {row.count.toLocaleString("id-ID")}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}

function ImportPreview({ rows }: { rows: ImportRow[] }) {
  return (
    <div className="overflow-hidden rounded-sm border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>NIS</TableHead>
            <TableHead>Nama</TableHead>
            <TableHead>Kelas Baru</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={4}
                className="h-24 text-center text-muted-foreground"
              >
                Upload file Excel untuk melihat preview.
              </TableCell>
            </TableRow>
          ) : (
            rows.slice(0, 50).map((row, index) => (
              <TableRow
                key={`${row.nis}-${index}`}
                className="transition-colors hover:bg-muted/40"
              >
                <TableCell className="font-mono text-xs">{row.nis}</TableCell>
                <TableCell>{row.studentName || row.name || "-"}</TableCell>
                <TableCell>{row.classroomName || row.className}</TableCell>
                <TableCell>
                  <Badge
                    variant={row.valid ? "secondary" : "destructive"}
                    className="font-normal"
                  >
                    {row.valid ? "Valid" : row.error}
                  </Badge>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}

async function readPromotionExcel(
  file: File,
  classrooms: Classroom[],
  students: Student[]
): Promise<ImportRow[]> {
  const { default: ExcelJS } = await import("exceljs")
  const workbook = new ExcelJS.Workbook()
  const buffer = await file.arrayBuffer()
  await workbook.xlsx.load(buffer)

  const worksheet = workbook.worksheets[0]
  if (!worksheet) return []

  const classroomMap = new Map(
    classrooms.map((item) => [normalize(item.name), item])
  )
  const studentMap = new Map(
    students
      .filter((item) => item.nis)
      .map((item) => [String(item.nis).trim(), item])
  )

  const rows: ImportRow[] = []
  worksheet.eachRow((row, rowNumber) => {
    const values = row.values as Array<unknown>
    const nis = getCellText(values[1])
    const name = getCellText(values[2])
    const className = getCellText(values[3])

    if (rowNumber === 1 && normalize(nis) === "nis") return
    if (!nis && !name && !className) return

    const student = studentMap.get(nis)
    const classroom = classroomMap.get(normalize(className))
    const error = !nis
      ? "NIS kosong"
      : !className
        ? "Kelas kosong"
        : !student
          ? "NIS tidak ditemukan"
          : !classroom
            ? "Kelas tidak ditemukan"
            : ""

    rows.push({
      nis,
      name,
      className,
      studentName: student?.name,
      classroomId: classroom?.id,
      classroomName: classroom?.name,
      valid: !error,
      error,
    })
  })

  return rows
}

function getCellText(value: unknown) {
  if (value == null) return ""
  if (typeof value === "object" && "text" in value) {
    return String((value as { text?: unknown }).text || "").trim()
  }
  if (typeof value === "object" && "result" in value) {
    return String((value as { result?: unknown }).result || "").trim()
  }
  return String(value).trim()
}

function getAvailableClassrooms(
  classrooms: Classroom[],
  mappings: MappingRow[],
  currentIndex: number,
  field: keyof MappingRow
) {
  const selectedIds = new Set(
    mappings
      .map((row, index) => (index === currentIndex ? "" : row[field]))
      .filter(Boolean)
  )

  return classrooms.filter(
    (classroom) => !selectedIds.has(String(classroom.id))
  )
}

function countStudentsByClassrooms(
  students: Student[],
  classrooms: Classroom[]
) {
  const ids = new Set(classrooms.map((item) => item.id))
  return students.filter(
    (student) => student.classroom_id && ids.has(student.classroom_id)
  ).length
}

function sortClassroom(a: Classroom, b: Classroom) {
  return a.name.localeCompare(b.name, "id", {
    numeric: true,
    sensitivity: "base",
  })
}

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim()
}

function FixMappingTab({
  years,
  classrooms,
  targetYearId,
  setTargetYearId,
  processing,
  setProcessing,
  onSuccess,
}: {
  years: AcademicYear[]
  classrooms: Classroom[]
  targetYearId: string
  setTargetYearId: (value: string) => void
  processing: boolean
  setProcessing: (value: boolean) => void
  onSuccess: () => void
}) {
  const [nis, setNis] = useState("")
  const [newClassroomId, setNewClassroomId] = useState("")
  const [fixFileName, setFixFileName] = useState("")
  const [fixRows, setFixRows] = useState<ImportRow[]>([])
  const [batchProcessing, setBatchProcessing] = useState(false)

  async function handleFixFile(file: File | null) {
    if (!file) return
    setFixFileName(file.name)
    try {
      const { default: ExcelJS } = await import("exceljs")
      const workbook = new ExcelJS.Workbook()
      const buffer = await file.arrayBuffer()
      await workbook.xlsx.load(buffer)
      const worksheet = workbook.worksheets[0]
      if (!worksheet) {
        setFixRows([])
        return
      }

      const classroomMap = new Map(
        classrooms.map((c) => [normalize(c.name), c])
      )
      const rows: ImportRow[] = []
      worksheet.eachRow((row, rowNumber) => {
        const values = row.values as Array<unknown>
        const nis = getCellText(values[1])
        const name = getCellText(values[2])
        const className = getCellText(values[3])

        if (rowNumber === 1 && normalize(nis) === "nis") return
        if (!nis && !className) return

        const classroom = classroomMap.get(normalize(className))
        const error = !nis
          ? "NIS kosong"
          : !className
            ? "Kelas kosong"
            : !classroom
              ? "Kelas tidak ditemukan"
              : ""

        rows.push({
          nis,
          name,
          className,
          studentName: name || "",
          classroomId: classroom?.id,
          classroomName: classroom?.name,
          valid: !error,
          error,
        })
      })
      setFixRows(rows)
      toast.success(
        `Berhasil membaca ${rows.length.toLocaleString("id-ID")} baris`
      )
    } catch {
      setFixRows([])
      toast.error("Gagal membaca file Excel")
    }
  }

  async function downloadFixTemplate() {
    const { default: ExcelJS } = await import("exceljs")
    const { saveAs } = await import("file-saver")
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("Koreksi Kelas")

    worksheet.columns = [
      { header: "nis", key: "nis", width: 18 },
      { header: "nama", key: "nama", width: 32 },
      { header: "kelas_baru", key: "kelas_baru", width: 24 },
    ]
    worksheet.addRow({ nis: "12345", nama: "Andi", kelas_baru: "X1" })
    worksheet.getRow(1).font = { bold: true }

    const buffer = await workbook.xlsx.writeBuffer()
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      "template-koreksi-kelas.xlsx"
    )
  }

  async function handleBatchFix() {
    if (!targetYearId) {
      toast.error("Pilih tahun ajaran terlebih dahulu")
      return
    }
    const valid = fixRows.filter((r) => r.valid)
    if (!valid.length) {
      toast.error("Tidak ada data valid untuk diproses")
      return
    }

    setBatchProcessing(true)
    try {
      const res = await fetch("/api/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reassign-batch",
          targetYearId: Number(targetYearId),
          imports: valid.map((r) => ({
            nis: r.nis,
            classroomId: r.classroomId,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Gagal memproses batch")
        return
      }
      const ok = data.results.filter(
        (r: { success: boolean }) => r.success
      ).length
      toast.success(`${ok}/${data.results.length} siswa berhasil dikoreksi`)
      setFixFileName("")
      setFixRows([])
      onSuccess()
    } catch {
      toast.error("Terjadi kesalahan saat memproses batch")
    } finally {
      setBatchProcessing(false)
    }
  }

  async function handleFix() {
    if (!nis.trim()) {
      toast.error("Masukkan NIS siswa")
      return
    }
    if (!targetYearId) {
      toast.error("Pilih tahun ajaran tujuan")
      return
    }
    if (!newClassroomId) {
      toast.error("Pilih kelas yang benar")
      return
    }

    setProcessing(true)
    try {
      const response = await fetch("/api/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reassign",
          nis: nis.trim(),
          targetYearId: Number(targetYearId),
          newClassroomId: Number(newClassroomId),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || "Gagal mengoreksi kelas")
        return
      }
      toast.success(
        `${data.studentName} berhasil dipindahkan ke ${data.newClassroom}`
      )
      setNis("")
      setNewClassroomId("")
      onSuccess()
    } catch {
      toast.error("Terjadi kesalahan saat mengoreksi kelas")
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="space-y-4">
      <Alert>
        <PencilIcon className="size-4" />
        <AlertTitle>Koreksi hasil kenaikan kelas</AlertTitle>
        <AlertDescription>
          Jika ada siswa yang salah kelas setelah diproses, masukkan NIS dan
          pilih kelas yang benar. History akan otomatis diperbarui.
        </AlertDescription>
      </Alert>

      <div className="grid gap-3 md:grid-cols-12">
        <div className="space-y-2 md:col-span-4">
          <Label htmlFor="fix-nis">NIS Siswa</Label>
          <Input
            id="fix-nis"
            placeholder="Masukkan NIS"
            value={nis}
            onChange={(e) => setNis(e.target.value)}
          />
        </div>
        <div className="space-y-2 md:col-span-4">
          <Label>Tahun ajaran</Label>
          <YearSelect
            value={targetYearId}
            onChange={setTargetYearId}
            years={years}
            placeholder="Pilih tahun"
          />
        </div>
        <div className="space-y-2 md:col-span-4">
          <Label>Kelas yang benar</Label>
          <Select value={newClassroomId} onValueChange={setNewClassroomId}>
            <SelectTrigger>
              <SelectValue placeholder="Pilih kelas" />
            </SelectTrigger>
            <SelectContent>
              {classrooms.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button
        className="gap-2"
        disabled={processing || !nis.trim() || !newClassroomId}
        onClick={handleFix}
      >
        <PencilIcon className="size-4" />
        {processing ? "Memproses..." : "Koreksi Kelas"}
      </Button>

      <div className="border-t pt-4">
        <p className="mb-3 text-sm font-medium">
          Atau koreksi massal via Excel
        </p>
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
            <div className="space-y-2">
              <Label htmlFor="fix-excel">
                Upload file Excel (nis, nama, kelas_baru)
              </Label>
              <Input
                id="fix-excel"
                type="file"
                accept=".xlsx,.xls"
                defaultValue=""
                onChange={(e) => handleFixFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={downloadFixTemplate}
            >
              <DownloadIcon className="size-4" />
              Unduh Template
            </Button>
          </div>
          {fixFileName ? (
            <Badge variant="secondary" className="w-fit font-normal">
              {fixFileName}
            </Badge>
          ) : null}

          {fixRows.length > 0 && (
            <>
              <div className="max-h-64 overflow-auto rounded-sm border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">#</TableHead>
                      <TableHead>NIS</TableHead>
                      <TableHead>Nama</TableHead>
                      <TableHead>Kelas Baru</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fixRows.map((row, i) => (
                      <TableRow key={`${row.nis}-${i}`}>
                        <TableCell className="text-muted-foreground">
                          {i + 1}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {row.nis}
                        </TableCell>
                        <TableCell>
                          {row.studentName || row.name || "-"}
                        </TableCell>
                        <TableCell>
                          {row.classroomName || row.className || "-"}
                        </TableCell>
                        <TableCell>
                          {row.valid ? (
                            <Badge
                              variant="outline"
                              className="border-emerald-500 text-emerald-600"
                            >
                              Valid
                            </Badge>
                          ) : (
                            <Badge variant="destructive">{row.error}</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Button
                className="gap-2"
                disabled={batchProcessing || !fixRows.some((r) => r.valid)}
                onClick={handleBatchFix}
              >
                <FileSpreadsheetIcon className="size-4" />
                {batchProcessing
                  ? "Memproses..."
                  : `Proses ${fixRows.filter((r) => r.valid).length} Siswa`}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function CalendarAlert() {
  return <SchoolIcon className="size-4" />
}

type StatCardProps = {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
}
function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-shadow hover:shadow-md",
        ringClass
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-100",
          accent
        )}
      />
      <CardHeader className="relative">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {label}
            </p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
              {value.toLocaleString("id-ID")}
            </p>
          </div>
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-sm bg-background/80 ring-1 ring-foreground/5 backdrop-blur",
              accent.split(" ").find((item) => item.startsWith("text-")) ?? ""
            )}
          >
            <Icon className="size-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative">
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}
