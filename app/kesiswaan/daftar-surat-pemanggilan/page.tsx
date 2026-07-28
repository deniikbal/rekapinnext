"use client"

import { useEffect, useMemo, useState } from "react"
import {
  DownloadIcon,
  FileSearchIcon,
  Loader2Icon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type SuratPemanggilanRecord = {
  id: number
  student_name: string
  student_class: string
  surat_date: string
  surat_number: string
  drive_file_id: string
  drive_file_name: string
  created_by_name: string | null
  created_at: string
}

type ListResponse = {
  data: SuratPemanggilanRecord[]
  total: number
  page: number
  limit: number
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function DaftarSuratPemanggilanPage() {
  const [records, setRecords] = useState<SuratPemanggilanRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [totalItems, setTotalItems] = useState(0)
  const [deleting, setDeleting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<SuratPemanggilanRecord | null>(null)

  async function loadData(
    page = currentPage,
    nextPageSize = pageSize,
    nextSearch = search
  ) {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: String(nextPageSize),
        page: String(page),
      })
      if (nextSearch.trim()) params.set("q", nextSearch.trim())

      const res = await fetch(
        `/api/surat-pemanggilan?${params.toString()}`
      )
      if (!res.ok) throw new Error("Gagal memuat data")
      const result = (await res.json()) as ListResponse
      setRecords(result.data)
      setTotalItems(result.total)
      setCurrentPage(result.page)
    } catch {
      setRecords([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(1), 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSearchChange = (value: string) => {
    setSearch(value)
    setCurrentPage(1)
  }

  const handlePageSizeChange = (value: string | null) => {
    if (!value) return
    const nextSize = Number(value) as (typeof PAGE_SIZE_OPTIONS)[number]
    setPageSize(nextSize)
    setCurrentPage(1)
    void loadData(1, nextSize)
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const startItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems)
  const hasActiveFilter = search.trim() !== ""

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(
        `/api/surat-pemanggilan?id=${deleteTarget.id}`,
        { method: "DELETE" }
      )
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menghapus")
      }
      toast.success("Surat berhasil dihapus")
      setDeleteTarget(null)
      void loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus surat")
    } finally {
      setDeleting(false)
    }
  }

  const summary = useMemo(
    () => ({
      total: totalItems,
      shown: records.length,
    }),
    [totalItems, records.length]
  )

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Daftar Surat Pemanggilan
        </h1>
        <p className="text-sm text-muted-foreground">
          Riwayat surat pemanggilan orang tua yang telah dibuat dan diupload ke
          Google Drive.
        </p>
      </section>

      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <CardTitle>Riwayat Surat</CardTitle>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {totalItems} surat
                </span>
              </div>
              <CardDescription>
                Data diurutkan berdasarkan tanggal pembuatan terbaru.
              </CardDescription>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void loadData(1)
                }}
                placeholder="Cari nama siswa..."
                className="pl-8"
              />
            </div>
            <div className="md:col-span-2">
              <Button
                className="w-full"
                onClick={() => void loadData(1)}
              >
                Cari
              </Button>
            </div>
            <div className="md:col-span-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setSearch("")
                  setCurrentPage(1)
                  void loadData(1, pageSize, "")
                }}
                disabled={!hasActiveFilter}
              >
                Reset
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-sm border">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead className="w-44">Nama</TableHead>
                  <TableHead className="w-20">Kelas</TableHead>
                  <TableHead className="w-36">Tanggal Surat</TableHead>
                  <TableHead>Nomor Surat</TableHead>
                  <TableHead className="w-24 text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center">
                      <div className="flex items-center justify-center gap-2 text-muted-foreground">
                        <Loader2Icon className="size-4 animate-spin" />
                        Memuat data...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : records.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="h-48 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                        <div className="rounded-full bg-muted p-4">
                          <FileSearchIcon className="size-7" />
                        </div>
                        <div className="space-y-1">
                          <div className="font-medium text-foreground">
                            {hasActiveFilter
                              ? "Tidak ada hasil yang cocok"
                              : "Belum ada surat pemanggilan"}
                          </div>
                          <p className="text-sm">
                            {hasActiveFilter
                              ? "Coba ubah kata kunci."
                              : "Buat surat pemanggilan terlebih dahulu."}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  records.map((record, index) => (
                    <TableRow
                      key={record.id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                        {(safeCurrentPage - 1) * pageSize + index + 1}
                      </TableCell>
                      <TableCell className="truncate font-medium">
                        {record.student_name}
                      </TableCell>
                      <TableCell className="text-sm">
                        {record.student_class}
                      </TableCell>
                      <TableCell className="text-sm">
                        {record.surat_date}
                      </TableCell>
                      <TableCell className="break-words text-sm">
                        {record.surat_number}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <a
                            href={`https://drive.google.com/uc?export=download&id=${record.drive_file_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button variant="ghost" size="icon-sm">
                              <DownloadIcon className="size-4" />
                              <span className="sr-only">Download</span>
                            </Button>
                          </a>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(record)}
                          >
                            <Trash2Icon className="size-4 text-destructive" />
                            <span className="sr-only">Hapus</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-col items-center justify-between gap-3 md:flex-row">
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <p className="text-sm text-muted-foreground">
                Menampilkan{" "}
                <span className="font-medium text-foreground">
                  {startItem}
                </span>
                –
                <span className="font-medium text-foreground">
                  {endItem}
                </span>{" "}
                dari{" "}
                <span className="font-medium text-foreground">
                  {totalItems}
                </span>{" "}
                entri
              </p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Per halaman
                </span>
                <Select
                  value={String(pageSize)}
                  onValueChange={handlePageSizeChange}
                >
                  <SelectTrigger className="h-8 w-[80px]">
                    <span>{pageSize}</span>
                  </SelectTrigger>
                  <SelectContent align="end">
                    {PAGE_SIZE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {totalPages > 1 ? (
              <Pagination className="mx-0 w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      text="Sebelumnya"
                      className={
                        safeCurrentPage === 1
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault()
                        void loadData(Math.max(1, safeCurrentPage - 1))
                      }}
                    />
                  </PaginationItem>
                  {pageRange.map((page, idx) =>
                    page === "..." ? (
                      <PaginationItem key={`ellipsis-${idx}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={page}>
                        <PaginationLink
                          href="#"
                          isActive={page === safeCurrentPage}
                          onClick={(event) => {
                            event.preventDefault()
                            void loadData(page)
                          }}
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  )}
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      text="Berikutnya"
                      className={
                        safeCurrentPage === totalPages
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault()
                        void loadData(
                          Math.min(totalPages, safeCurrentPage + 1)
                        )
                      }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Surat Pemanggilan</AlertDialogTitle>
            <AlertDialogDescription>
              Yakin ingin menghapus surat pemanggilan atas nama{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.student_name}
              </span>
              ? Data akan dihapus dari database dan file PDF akan dihapus dari
              Google Drive. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault()
                void handleDelete()
              }}
            >
              {deleting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                "Hapus"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}

function buildPageRange(
  current: number,
  total: number
): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const range: (number | "...")[] = [1]
  const left = Math.max(2, current - 1)
  const right = Math.min(total - 1, current + 1)
  if (left > 2) range.push("...")
  for (let page = left; page <= right; page++) range.push(page)
  if (right < total - 1) range.push("...")
  range.push(total)
  return range
}
