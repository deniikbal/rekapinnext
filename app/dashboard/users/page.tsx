"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  BookOpenIcon,
  CheckCircle2Icon,
  ClipboardListIcon,
  EyeIcon,
  EyeOffIcon,
  FilterIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UserCheckIcon,
  UserCogIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import { DashboardShell } from "@/components/dashboard-shell"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { cn } from "@/lib/utils"

interface User {
  id: string
  name: string
  email: string
  email_verified: boolean
  image: string | null
  role: string | null
  created_at: string
  updated_at: string
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState("ALL")
  const [verifiedFilter, setVerifiedFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] =
    useState<(typeof PAGE_SIZE_OPTIONS)[number]>(10)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingUser, setDeletingUser] = useState<User | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    role: "",
    password: "",
  })
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    role: "guru",
    password: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showEditPassword, setShowEditPassword] = useState(false)
  const [showCreatePassword, setShowCreatePassword] = useState(false)
  const [isGenerateOpen, setIsGenerateOpen] = useState(false)
  const [teacherCandidates, setTeacherCandidates] = useState<
    Array<{
      id: string
      name: string
      nip: string | null
      classroom_name: string | null
      has_user: boolean
    }>
  >([])
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>([])
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  useEffect(() => {
    const loadUsers = async () => {
      try {
        const response = await fetch("/api/users")
        if (response.ok) {
          const data = await response.json()
          setUsers(data)
        }
      } catch (error) {
        console.error("Error fetching users:", error)
        toast.error("Gagal memuat data pengguna")
      } finally {
        setLoading(false)
      }
    }

    loadUsers()
  }, [])

  const stats = useMemo(
    () => ({
      total: users.length,
      admin: users.filter((user) => user.role === "admin").length,
      guru: users.filter((user) => user.role === "guru").length,
      guru_bk: users.filter((user) => user.role === "guru_bk").length,
      kesiswaan: users.filter((user) => user.role === "kesiswaan").length,
      kurikulum: users.filter((user) => user.role === "kurikulum").length,
      walikelas: users.filter((user) => user.role === "walikelas").length,
      verified: users.filter((user) => user.email_verified).length,
    }),
    [users]
  )

  const filteredUsers = useMemo(() => {
    const keyword = searchTerm.toLowerCase().trim()

    return [...users]
      .sort((a, b) => a.name.localeCompare(b.name, "id"))
      .filter((user) => {
        const role = user.role || "guru"

        if (roleFilter !== "ALL" && role !== roleFilter) return false
        if (verifiedFilter === "verified" && !user.email_verified) return false
        if (verifiedFilter === "unverified" && user.email_verified) return false

        if (!keyword) return true

        return [user.name, user.email, role]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      })
  }, [users, searchTerm, roleFilter, verifiedFilter])

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageRange = buildPageRange(safeCurrentPage, totalPages)
  const paginatedUsers = filteredUsers.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  )
  const paginationFrom =
    filteredUsers.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const paginationTo = Math.min(
    safeCurrentPage * pageSize,
    filteredUsers.length
  )
  const hasActiveFilter =
    searchTerm.trim() !== "" || roleFilter !== "ALL" || verifiedFilter !== "ALL"

  function handleSearchChange(value: string) {
    setSearchTerm(value)
    setCurrentPage(1)
  }

  function handleRoleFilterChange(value: string | null) {
    setRoleFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handleVerifiedFilterChange(value: string | null) {
    setVerifiedFilter(value || "ALL")
    setCurrentPage(1)
  }

  function handlePageSizeChange(value: string | null) {
    if (!value) return
    setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
    setCurrentPage(1)
  }

  function resetFilters() {
    setSearchTerm("")
    setRoleFilter("ALL")
    setVerifiedFilter("ALL")
    setCurrentPage(1)
  }

  function openCreate() {
    setCreateForm({ name: "", email: "", role: "guru", password: "" })
    setShowCreatePassword(false)
    setIsCreateOpen(true)
  }

  async function openGenerate() {
    setIsGenerateOpen(true)
    setSelectedTeachers([])
    setLoadingCandidates(true)
    try {
      const response = await fetch("/api/users/generate-from-teachers")
      if (response.ok) {
        const data = await response.json()
        setTeacherCandidates(data)
      } else {
        toast.error("Gagal memuat daftar guru")
      }
    } catch {
      toast.error("Gagal memuat daftar guru")
    } finally {
      setLoadingCandidates(false)
    }
  }

  function toggleTeacher(id: string) {
    setSelectedTeachers((current) =>
      current.includes(id)
        ? current.filter((teacherId) => teacherId !== id)
        : [...current, id]
    )
  }

  async function handleGenerate() {
    if (selectedTeachers.length === 0) return
    setIsGenerating(true)
    try {
      const response = await fetch("/api/users/generate-from-teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacher_ids: selectedTeachers }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal generate user")

      toast.success(
        `${data.created.length} user walikelas berhasil dibuat${
          data.skipped.length ? `, ${data.skipped.length} dilewati` : ""
        }`
      )
      setIsGenerateOpen(false)

      const usersResponse = await fetch("/api/users")
      if (usersResponse.ok) setUsers(await usersResponse.json())
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Gagal generate user"
      )
    } finally {
      setIsGenerating(false)
    }
  }

  function openEdit(user: User) {
    setEditingUser(user)
    setEditForm({
      name: user.name,
      email: user.email,
      role: user.role || "guru",
      password: "",
    })
    setShowEditPassword(false)
  }

  async function handleEdit(event: FormEvent) {
    event.preventDefault()
    if (!editingUser) return
    setIsSubmitting(true)
    try {
      const response = await fetch("/api/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingUser.id, ...editForm }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal mengupdate user")

      setUsers((current) =>
        current.map((user) => (user.id === data.id ? data : user))
      )
      setEditingUser(null)
      toast.success("User berhasil diupdate")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengupdate")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal membuat user")

      setUsers((current) => [data, ...current])
      setCurrentPage(1)
      setIsCreateOpen(false)
      setCreateForm({ name: "", email: "", role: "guru", password: "" })
      toast.success("User berhasil dibuat")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuat user")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deletingUser) return
    setIsDeleting(true)
    try {
      const response = await fetch("/api/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deletingUser.id }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error || "Gagal menghapus user")

      setUsers((current) =>
        current.filter((user) => user.id !== deletingUser.id)
      )
      setDeletingUser(null)
      toast.success("User berhasil dihapus")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menghapus")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <DashboardShell>
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <section className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Data Pengguna
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola akun, role, dan status verifikasi pengguna sistem.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4 2xl:grid-cols-7">
          <StatCard
            label="Total User"
            value={stats.total}
            description="Akun terdaftar"
            icon={UsersIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Admin"
            value={stats.admin}
            description="Akses administrator"
            icon={ShieldCheckIcon}
            accent="from-indigo-500/10 to-indigo-500/0 text-indigo-600 dark:text-indigo-400"
            ringClass="ring-indigo-500/20"
          />
          <StatCard
            label="Guru"
            value={stats.guru}
            description="Akun role guru"
            icon={UserCheckIcon}
            accent="from-violet-500/10 to-violet-500/0 text-violet-600 dark:text-violet-400"
            ringClass="ring-violet-500/20"
          />
          <StatCard
            label="Walikelas"
            value={stats.walikelas}
            description="Akun wali kelas"
            icon={UserCheckIcon}
            accent="from-emerald-500/10 to-emerald-500/0 text-emerald-600 dark:text-emerald-400"
            ringClass="ring-emerald-500/20"
          />
          <StatCard
            label="Guru BK"
            value={stats.guru_bk}
            description="Akun role guru BK"
            icon={UserCogIcon}
            accent="from-teal-500/10 to-teal-500/0 text-teal-600 dark:text-teal-400"
            ringClass="ring-teal-500/20"
          />
          <StatCard
            label="Kesiswaan"
            value={stats.kesiswaan}
            description="Akun role kesiswaan"
            icon={ClipboardListIcon}
            accent="from-violet-500/10 to-violet-500/0 text-violet-600 dark:text-violet-400"
            ringClass="ring-violet-500/20"
          />
          <StatCard
            label="Kurikulum"
            value={stats.kurikulum}
            description="Laporan & rekap guru"
            icon={BookOpenIcon}
            accent="from-primary/10 to-primary/0 text-primary"
            ringClass="ring-primary/20"
          />
          <StatCard
            label="Terverifikasi"
            value={stats.verified}
            description="Email sudah valid"
            icon={CheckCircle2Icon}
            accent="from-cyan-500/10 to-cyan-500/0 text-cyan-600 dark:text-cyan-400"
            ringClass="ring-cyan-500/20"
          />
        </section>

        <Card>
          <CardHeader className="border-b">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <CardTitle>Daftar Pengguna</CardTitle>
                  <Badge variant="secondary" className="font-normal">
                    {filteredUsers.length} hasil
                  </Badge>
                </div>
                <CardDescription>
                  Cari dan filter pengguna berdasarkan role atau status
                  verifikasi.
                </CardDescription>
              </div>
              <Button className="gap-2" onClick={openCreate}>
                <PlusIcon className="size-4" />
                Tambah User
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={openGenerate}
              >
                <UsersIcon className="size-4" />
                Generate dari Guru
              </Button>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari nama, email, atau role..."
                  value={searchTerm}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="pl-8"
                />
              </div>
              <div className="md:col-span-3">
                <Select
                  value={roleFilter}
                  onValueChange={handleRoleFilterChange}
                >
                  <SelectTrigger className="w-full">
                    <div className="flex items-center gap-2 truncate">
                      <FilterIcon className="size-4 text-muted-foreground" />
                      <SelectValue placeholder="Semua Role" />
                    </div>
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua Role</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="guru">Guru</SelectItem>
                    <SelectItem value="walikelas">Walikelas</SelectItem>
                    <SelectItem value="guru_bk">Guru BK</SelectItem>
                    <SelectItem value="kesiswaan">Kesiswaan</SelectItem>
                    <SelectItem value="kurikulum">Kurikulum</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Select
                  value={verifiedFilter}
                  onValueChange={handleVerifiedFilterChange}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Verifikasi" />
                  </SelectTrigger>
                  <SelectContent align="start">
                    <SelectItem value="ALL">Semua Status</SelectItem>
                    <SelectItem value="verified">Terverifikasi</SelectItem>
                    <SelectItem value="unverified">Belum Verifikasi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Button
                  variant="outline"
                  className="w-full gap-2"
                  onClick={resetFilters}
                  disabled={!hasActiveFilter}
                >
                  <RotateCcwIcon className="size-4" />
                  Reset
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-sm border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-12 text-center">#</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Dibuat</TableHead>
                    <TableHead className="w-32 text-right">Aksi</TableHead>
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
                  ) : filteredUsers.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={6} className="h-48 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
                          <div className="rounded-full bg-muted p-4">
                            <UserCogIcon className="size-7" />
                          </div>
                          <div className="space-y-1">
                            <div className="font-medium text-foreground">
                              {hasActiveFilter
                                ? "Tidak ada hasil yang cocok"
                                : "Belum ada data pengguna"}
                            </div>
                            <p className="text-sm">
                              {hasActiveFilter
                                ? "Coba ubah kata kunci atau atur ulang filter."
                                : "Tambahkan pengguna untuk mulai."}
                            </p>
                          </div>
                          {hasActiveFilter ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={resetFilters}
                            >
                              <RotateCcwIcon className="size-4" />
                              Reset filter
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedUsers.map((user, index) => (
                      <TableRow
                        key={user.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                          {(safeCurrentPage - 1) * pageSize + index + 1}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar size="sm">
                              <AvatarImage
                                src={user.image || undefined}
                                alt={user.name}
                              />
                              <AvatarFallback className="bg-sky-500/15 text-xs font-medium text-sky-700 dark:text-sky-300">
                                {getInitials(user.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {user.name}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                ID {user.id.slice(0, 8)}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {user.email}
                        </TableCell>
                        <TableCell>{getRoleBadge(user.role)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(user.created_at)}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEdit(user)}
                            >
                              <PencilIcon className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeletingUser(user)}
                            >
                              <Trash2Icon className="size-4" />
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

            <PaginationFooter
              from={paginationFrom}
              to={paginationTo}
              total={filteredUsers.length}
              pageSize={pageSize}
              totalPages={totalPages}
              currentPage={safeCurrentPage}
              pageRange={pageRange}
              onPageSizeChange={handlePageSizeChange}
              onPageChange={setCurrentPage}
            />
          </CardContent>
        </Card>
      </main>

      <Dialog
        open={!!editingUser}
        onOpenChange={(open) => !open && setEditingUser(null)}
      >
        <DialogContent>
          <form onSubmit={handleEdit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Edit Pengguna</DialogTitle>
              <DialogDescription>
                Ubah identitas, role, atau password pengguna.
              </DialogDescription>
            </DialogHeader>
            <UserFormFields
              form={editForm}
              setForm={setEditForm}
              passwordLabel="Password Baru"
              passwordPlaceholder="Kosongkan jika tidak ingin mengubah"
              showPassword={showEditPassword}
              setShowPassword={setShowEditPassword}
              passwordRequired={false}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate User Walikelas</DialogTitle>
            <DialogDescription>
              Pilih guru dari tabel data guru untuk dibuatkan akun dengan role
              walikelas. Email dibuat otomatis, password awal = NIP.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[300px] space-y-1 overflow-y-auto rounded-sm border p-2">
            {loadingCandidates ? (
              <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
                <Loader2Icon className="size-4 animate-spin" />
                Memuat guru...
              </div>
            ) : teacherCandidates.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Tidak ada guru yang bisa digenerate.
              </p>
            ) : (
              teacherCandidates.map((teacher) => {
                const isSelected = selectedTeachers.includes(teacher.id)
                return (
                  <button
                    key={teacher.id}
                    type="button"
                    onClick={() => toggleTeacher(teacher.id)}
                    disabled={teacher.has_user}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      isSelected
                        ? "bg-primary/10 ring-1 ring-primary/20"
                        : "hover:bg-muted/40"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      readOnly
                      className="pointer-events-none"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{teacher.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {teacher.nip ? `NIP ${teacher.nip}` : "Tanpa NIP"}
                        {teacher.classroom_name
                          ? ` · Wali Kelas ${teacher.classroom_name}`
                          : ""}
                      </p>
                    </div>
                    {teacher.has_user ? (
                      <Badge
                        variant="secondary"
                        className="shrink-0 font-normal"
                      >
                        Sudah ada
                      </Badge>
                    ) : null}
                  </button>
                )
              })
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsGenerateOpen(false)}
              disabled={isGenerating}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleGenerate}
              disabled={selectedTeachers.length === 0 || isGenerating}
            >
              {isGenerating ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <UsersIcon className="size-4" />
              )}
              {isGenerating
                ? "Membuat..."
                : `Generate (${selectedTeachers.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Tambah Pengguna</DialogTitle>
              <DialogDescription>
                Buat akun baru (admin, guru, BK, kesiswaan, atau kurikulum).
              </DialogDescription>
            </DialogHeader>
            <UserFormFields
              form={createForm}
              setForm={setCreateForm}
              passwordLabel="Password"
              showPassword={showCreatePassword}
              setShowPassword={setShowCreatePassword}
              passwordRequired
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : null}
                {isSubmitting ? "Membuat..." : "Buat User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingUser}
        onOpenChange={(open) => !open && setDeletingUser(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2Icon className="size-5" />
            </AlertDialogMedia>
            <AlertDialogTitle>Hapus pengguna?</AlertDialogTitle>
            <AlertDialogDescription>
              Pengguna {deletingUser?.name ? `"${deletingUser.name}"` : "ini"}{" "}
              akan dihapus dari sistem. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive/10 text-destructive hover:bg-destructive/20"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : null}
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardShell>
  )
}

type UserForm = {
  name: string
  email: string
  role: string
  password: string
}

function UserFormFields({
  form,
  setForm,
  passwordLabel,
  passwordPlaceholder,
  showPassword,
  setShowPassword,
  passwordRequired,
}: {
  form: UserForm
  setForm: React.Dispatch<React.SetStateAction<UserForm>>
  passwordLabel: string
  passwordPlaceholder?: string
  showPassword: boolean
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>
  passwordRequired: boolean
}) {
  return (
    <div className="grid gap-4">
      <div className="space-y-2">
        <Label htmlFor={`${passwordLabel}-name`}>Nama</Label>
        <Input
          id={`${passwordLabel}-name`}
          value={form.name}
          onChange={(event) =>
            setForm((current) => ({ ...current, name: event.target.value }))
          }
          placeholder="Nama lengkap"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${passwordLabel}-email`}>Email</Label>
        <Input
          id={`${passwordLabel}-email`}
          type="email"
          value={form.email}
          onChange={(event) =>
            setForm((current) => ({ ...current, email: event.target.value }))
          }
          placeholder="nama@email.com"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${passwordLabel}-role`}>Role</Label>
        <Select
          value={form.role}
          onValueChange={(value) =>
            setForm((current) => ({ ...current, role: value || "guru" }))
          }
        >
          <SelectTrigger id={`${passwordLabel}-role`} className="w-full">
            <SelectValue placeholder="Pilih role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="guru">Guru</SelectItem>
            <SelectItem value="walikelas">Walikelas</SelectItem>
            <SelectItem value="guru_bk">Guru BK</SelectItem>
            <SelectItem value="kesiswaan">Kesiswaan</SelectItem>
            <SelectItem value="kurikulum">Kurikulum</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${passwordLabel}-password`}>{passwordLabel}</Label>
        <div className="relative">
          <Input
            id={`${passwordLabel}-password`}
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                password: event.target.value,
              }))
            }
            placeholder={passwordPlaceholder}
            required={passwordRequired}
            className="pr-10"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-1/2 right-1 size-8 -translate-y-1/2"
            onClick={() => setShowPassword((show) => !show)}
            tabIndex={-1}
          >
            {showPassword ? (
              <EyeOffIcon className="size-4" />
            ) : (
              <EyeIcon className="size-4" />
            )}
            <span className="sr-only">Tampilkan password</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

function PaginationFooter({
  from,
  to,
  total,
  pageSize,
  totalPages,
  currentPage,
  pageRange,
  onPageSizeChange,
  onPageChange,
}: {
  from: number
  to: number
  total: number
  pageSize: number
  totalPages: number
  currentPage: number
  pageRange: (number | "...")[]
  onPageSizeChange: (value: string | null) => void
  onPageChange: React.Dispatch<React.SetStateAction<number>>
}) {
  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 md:flex-row">
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <p className="text-sm text-muted-foreground">
          Menampilkan{" "}
          <span className="font-medium text-foreground">{from}</span>–
          <span className="font-medium text-foreground">{to}</span> dari{" "}
          <span className="font-medium text-foreground">{total}</span> entri
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Per halaman</span>
          <Select value={String(pageSize)} onValueChange={onPageSizeChange}>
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
                  currentPage === 1
                    ? "pointer-events-none opacity-50"
                    : undefined
                }
                onClick={(event) => {
                  event.preventDefault()
                  onPageChange((page) => Math.max(1, page - 1))
                }}
              />
            </PaginationItem>
            {pageRange.map((page, index) =>
              page === "..." ? (
                <PaginationItem key={`ellipsis-${index}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : (
                <PaginationItem key={page}>
                  <PaginationLink
                    href="#"
                    isActive={page === currentPage}
                    onClick={(event) => {
                      event.preventDefault()
                      onPageChange(page)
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
                  currentPage === totalPages
                    ? "pointer-events-none opacity-50"
                    : undefined
                }
                onClick={(event) => {
                  event.preventDefault()
                  onPageChange((page) => Math.min(totalPages, page + 1))
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}
    </div>
  )
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  accent,
  ringClass,
}: {
  label: string
  value: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
  ringClass: string
}) {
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
              accent
                .split(" ")
                .find((className) => className.startsWith("text-")) ?? ""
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

function getRoleBadge(role: string | null) {
  if (role === "admin") {
    return (
      <Badge
        variant="secondary"
        className="bg-sky-500/10 font-normal text-sky-700 dark:text-sky-300"
      >
        <ShieldCheckIcon className="size-3.5" />
        Admin
      </Badge>
    )
  }

  if (role === "guru_bk") {
    return (
      <Badge
        variant="secondary"
        className="bg-purple-500/10 font-normal text-purple-700 dark:text-purple-300"
      >
        <UserCogIcon className="size-3.5" />
        Guru BK
      </Badge>
    )
  }

  if (role === "walikelas") {
    return (
      <Badge
        variant="secondary"
        className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
      >
        <UserCheckIcon className="size-3.5" />
        Walikelas
      </Badge>
    )
  }

  if (role === "kesiswaan") {
    return (
      <Badge
        variant="secondary"
        className="bg-amber-500/10 font-normal text-amber-700 dark:text-amber-300"
      >
        <ClipboardListIcon className="size-3.5" />
        Kesiswaan
      </Badge>
    )
  }

  if (role === "kurikulum") {
    return (
      <Badge
        variant="secondary"
        className="bg-primary/10 font-normal text-primary"
      >
        <BookOpenIcon className="size-3.5" />
        Kurikulum
      </Badge>
    )
  }

  return (
    <Badge
      variant="secondary"
      className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
    >
      <UserCheckIcon className="size-3.5" />
      Guru
    </Badge>
  )
}

function getVerifiedBadge(verified: boolean) {
  return verified ? (
    <Badge
      variant="secondary"
      className="bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-300"
    >
      <CheckCircle2Icon className="size-3.5" />
      Terverifikasi
    </Badge>
  ) : (
    <Badge
      variant="secondary"
      className="bg-amber-500/10 font-normal text-amber-700 dark:text-amber-300"
    >
      <XCircleIcon className="size-3.5" />
      Belum
    </Badge>
  )
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

function formatDate(dateString: string | null) {
  if (!dateString) return "-"
  return new Date(dateString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function buildPageRange(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const range: (number | "...")[] = [1]
  const left = Math.max(2, current - 1)
  const right = Math.min(total - 1, current + 1)
  if (left > 2) range.push("...")
  for (let page = left; page <= right; page++) range.push(page)
  if (right < total - 1) range.push("...")
  range.push(total)
  return range
}
