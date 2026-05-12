"use client"

import { useEffect, useMemo, useState } from "react"
import { RotateCcwIcon, SearchIcon, UserXIcon } from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import { MasterDataSkeleton } from "@/components/master-data-skeleton"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface MutationStudent {
  id: number
  name: string
  nis: string | null
  gender: string | null
  status: string
  mutation_reason: string | null
  mutation_date: string | null
  classroom_name: string | null
}

export default function MutationsPage() {
  const [students, setStudents] = useState<MutationStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [restoringId, setRestoringId] = useState<number | null>(null)
  const pageSize = 10

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const response = await fetch("/api/mutations")
        if (response.ok) {
          const data = await response.json()
          setStudents(data)
        }
      } catch (error) {
        console.error("Error fetching mutation students:", error)
      } finally {
        setLoading(false)
      }
    }

    loadStudents()
  }, [])

  const filteredStudents = useMemo(
    () =>
      [...students].filter(
        (student) =>
          student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          student.nis?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          student.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
          student.classroom_name
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase()) ||
          student.mutation_reason
            ?.toLowerCase()
            .includes(searchTerm.toLowerCase())
      ),
    [students, searchTerm]
  )

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const visiblePages = getVisiblePages(safeCurrentPage, totalPages)
  const paginatedStudents = filteredStudents.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )

  const handleRestoreStudent = async (student: MutationStudent) => {
    setRestoringId(student.id)

    try {
      const response = await fetch("/api/mutations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast.error(data.error || "Gagal mengaktifkan siswa")
        return
      }

      setStudents((currentStudents) =>
        currentStudents.filter((item) => item.id !== student.id)
      )
      toast.success(`${student.name} berhasil dikembalikan menjadi siswa aktif`)
    } catch (error) {
      console.error("Error restoring student:", error)
      toast.error("Terjadi kesalahan saat mengaktifkan siswa")
    } finally {
      setRestoringId(null)
    }
  }

  if (loading) {
    return <MasterDataSkeleton columns={7} />
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Badge variant="secondary" className="w-fit">
              <UserXIcon className="size-3.5" />
              Mutasi & Keluar
            </Badge>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Mutasi & Siswa Keluar
              </h1>
              <p className="text-muted-foreground">
                Menampilkan siswa yang statusnya bukan aktif dan bukan lulus.
              </p>
            </div>
          </div>
        </section>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Daftar Mutasi & Keluar</CardTitle>
              <CardDescription>
                Data diambil dari tabel students dan relasi nama kelas dari
                classrooms.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-4">
              <div className="relative max-w-sm flex-1">
                <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari siswa, kelas, status, atau alasan..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value)
                    setCurrentPage(1)
                  }}
                  className="pl-10"
                />
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead>Jenis Kelamin</TableHead>
                  <TableHead>Kelas Terakhir</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Alasan</TableHead>
                  <TableHead className="w-12">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Tidak ada data mutasi atau siswa keluar.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedStudents.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">
                        {student.name}
                      </TableCell>
                      <TableCell>{student.nis || "-"}</TableCell>
                      <TableCell>{getGenderLabel(student.gender)}</TableCell>
                      <TableCell>{student.classroom_name || "-"}</TableCell>
                      <TableCell>{getStatusBadge(student.status)}</TableCell>
                      <TableCell>{formatDate(student.mutation_date)}</TableCell>
                      <TableCell className="max-w-[280px] truncate">
                        {student.mutation_reason || "-"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRestoreStudent(student)}
                          disabled={restoringId === student.id}
                        >
                          <RotateCcwIcon className="size-4" />
                          {restoringId === student.id
                            ? "Memproses..."
                            : "Aktifkan"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>

            <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-muted-foreground">
                Menampilkan {paginatedStudents.length} dari{" "}
                {filteredStudents.length} data
              </p>
              <Pagination className="md:mx-0 md:w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      text="Sebelumnya"
                      aria-disabled={safeCurrentPage === 1}
                      className={
                        safeCurrentPage === 1
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault()
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }}
                    />
                  </PaginationItem>
                  {visiblePages.map((page, index) =>
                    page === "ellipsis" ? (
                      <PaginationItem key={`ellipsis-${index}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    ) : (
                      <PaginationItem key={page}>
                        <PaginationLink
                          href="#"
                          isActive={page === safeCurrentPage}
                          onClick={(event) => {
                            event.preventDefault()
                            setCurrentPage(page)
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
                      aria-disabled={safeCurrentPage === totalPages}
                      className={
                        safeCurrentPage === totalPages
                          ? "pointer-events-none opacity-50"
                          : undefined
                      }
                      onClick={(event) => {
                        event.preventDefault()
                        setCurrentPage((page) => Math.min(totalPages, page + 1))
                      }}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </CardContent>
        </Card>
      </main>
    </DashboardShell>
  )
}

function getGenderLabel(gender: string | null) {
  if (!gender) return "-"
  return gender === "L" ? "Laki-laki" : "Perempuan"
}

function getStatusBadge(status: string) {
  switch (status) {
    case "mutasi":
      return <Badge variant="secondary">Mutasi</Badge>
    case "keluar":
      return <Badge variant="destructive">Keluar</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

function formatDate(dateString: string | null) {
  if (!dateString) return "-"

  return new Date(dateString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function getVisiblePages(currentPage: number, totalPages: number) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, "ellipsis", totalPages] as const
  }

  if (currentPage >= totalPages - 2) {
    return [
      1,
      "ellipsis",
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ] as const
  }

  return [
    1,
    "ellipsis",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis",
    totalPages,
  ] as const
}
