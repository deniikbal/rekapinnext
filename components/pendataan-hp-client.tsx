"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  Loader2Icon,
  BadgeCheckIcon,
  MessageCircleIcon,
  PencilIcon,
  RefreshCwIcon,
  SearchIcon,
  SendIcon,
  XIcon,
  CheckIcon,
} from "lucide-react"

import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

type Row = {
  id: number
  name: string
  nis: string | null
  classroom_name: string | null
  phone: string | null
  address: string | null
  has_phone: boolean
  has_address: boolean
  lengkap: boolean
  verified: boolean
  verified_at: string | null
  verified_by: string | null
}

type SummaryItem = {
  classroom_name: string
  total: number
  ada_hp: number
  ada_alamat: number
  lengkap: number
  verified: number
}

type Payload = {
  summary: SummaryItem[]
  totals: {
    total: number
    ada_hp: number
    ada_alamat: number
    lengkap: number
    belum_lengkap: number
    persen_lengkap: number
    verified: number
    belum_diperiksa: number
    persen_diperiksa: number
  }
  list: Row[]
  counts: {
    all: number
    lengkap: number
    belum: number
    belum_hp: number
    belum_alamat: number
    verified: number
    unverified: number
  }
}

type FilterKey =
  | "belum"
  | "sudah"
  | "all"
  | "belum-hp"
  | "belum-alamat"
  | "belum-diperiksa"
  | "sudah-diperiksa"

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "belum", label: "Belum Lengkap" },
  { key: "belum-hp", label: "Belum Isi No. HP" },
  { key: "belum-alamat", label: "Belum Isi Alamat" },
  { key: "belum-diperiksa", label: "Belum Diperiksa" },
  { key: "sudah-diperiksa", label: "Sudah Diperiksa" },
  { key: "sudah", label: "Sudah Lengkap" },
  { key: "all", label: "Semua" },
]

export function PendataanHpClient() {
  const [data, setData] = useState<Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<FilterKey>("belum")
  const [waOpen, setWaOpen] = useState(false)
  const [waLoading, setWaLoading] = useState(false)
  const [waSending, setWaSending] = useState(false)
  const [waSekretaris, setWaSekretaris] = useState<
    { id: number; name: string; classroom_name: string | null; wa_ok: boolean }[]
  >([])
  const [waSelected, setWaSelected] = useState<number[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editPhone, setEditPhone] = useState("")
  const [editAddress, setEditAddress] = useState("")
  const [editSaving, setEditSaving] = useState(false)
  const [waResult, setWaResult] = useState<{
    sent: { name: string; kelas: string | null }[]
    failed: { name: string; error: string }[]
    skipped: { name: string; reason: string }[]
  } | null>(null)
  const [q, setQ] = useState("")
  const [classFilter, setClassFilter] = useState("ALL")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams({ kelas: "X", status: filter })
      if (q.trim()) params.set("q", q.trim())
      const res = await fetch(`/api/pendataan-hp?${params.toString()}`, {
        cache: "no-store",
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal memuat data")
      setData(json)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data")
    } finally {
      setLoading(false)
    }
  }, [filter, q])

  useEffect(() => {
    load()
  }, [load])

  async function toggleVerify(row: Row) {
    const next = !row.verified
    try {
      const res = await fetch("/api/pendataan-hp/verify", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_id: row.id, verified: next }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan")
      setData((prev) =>
        prev
          ? {
              ...prev,
              list: prev.list.map((item) =>
                item.id === row.id
                  ? {
                      ...item,
                      verified: next,
                      verified_at: next ? "baru" : null,
                      verified_by: next ? "Admin" : null,
                    }
                  : item
              ),
            }
          : prev
      )
      toast.success(
        next ? `Ditandai sudah diperiksa: ${row.name}` : `Tanda diperiksa dibatalkan: ${row.name}`
      )
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan")
    }
  }

  function startEdit(row: Row) {
    setEditingId(row.id)
    setEditPhone(row.phone || "")
    setEditAddress(row.address || "")
  }

  function cancelEdit() {
    setEditingId(null)
    setEditPhone("")
    setEditAddress("")
  }

  async function simpanEdit(row: Row) {
    if (editPhone.trim()) {
      const digits = editPhone.replace(/[^\d]/g, "")
      if (digits.length < 8 || digits.length > 15) {
        toast.error("Nomor HP harus 8-15 digit angka")
        return
      }
    }
    setEditSaving(true)
    try {
      const res = await fetch("/api/pendataan-hp/update", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: row.id,
          phone: editPhone,
          address: editAddress,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan")

      // perbarui baris di state tanpa memuat ulang seluruh halaman
      setData((prev) =>
        prev
          ? {
              ...prev,
              list: prev.list.map((item) =>
                item.id === row.id
                  ? {
                      ...item,
                      phone: json.phone || null,
                      address: json.address || null,
                      has_phone: json.has_phone,
                      has_address: json.has_address,
                      lengkap: json.has_phone && json.has_address,
                    }
                  : item
              ),
            }
          : prev
      )
      toast.success(`Data ${row.name} tersimpan`)
      cancelEdit()
      // segarkan ringkasan supaya angka per kelas ikut terbarui
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan")
    } finally {
      setEditSaving(false)
    }
  }

  const openWaDialog = useCallback(async () => {
    setWaOpen(true)
    setWaResult(null)
    setWaLoading(true)
    try {
      const res = await fetch("/api/pendataan-hp/kirim-wa", {
        cache: "no-store",
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal memuat sekretaris")
      setWaSekretaris(json.sekretaris ?? [])
      setWaSelected((json.sekretaris ?? []).map((s: { id: number }) => s.id))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memuat data")
      setWaSekretaris([])
    } finally {
      setWaLoading(false)
    }
  }, [])

  async function kirimWa() {
    setWaSending(true)
    setWaResult(null)
    try {
      const res = await fetch("/api/pendataan-hp/kirim-wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sekretaris_id: waSelected }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal mengirim")
      setWaResult(json)
      if (json.sent?.length) {
        toast.success(`Terkirim ke ${json.sent.length} sekretaris`)
      } else {
        toast.error("Tidak ada pesan yang berhasil terkirim")
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengirim WhatsApp")
    } finally {
      setWaSending(false)
    }
  }

  const list = useMemo(() => {
    if (!data) return []
    if (classFilter === "ALL") return data.list
    return data.list.filter((row) => row.classroom_name === classFilter)
  }, [data, classFilter])

  const summary = data?.summary ?? []
  const totals = data?.totals
  const counts = data?.counts

  const progress =
    totals && totals.total > 0
      ? Math.round((totals.lengkap / totals.total) * 100)
      : 0

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 md:px-6 lg:px-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">
            Pendataan No. HP &amp; Alamat — Kelas X
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau siswa kelas X yang sudah dan belum melengkapi nomor HP serta
            alamat.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            className="gap-2"
            onClick={load}
            disabled={loading}
          >
            {loading ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <RefreshCwIcon className="size-4" />
            )}
            Muat ulang
          </Button>
          <Button className="gap-2" onClick={openWaDialog}>
            <MessageCircleIcon className="size-4" />
            Kirim WA ke Sekretaris
          </Button>
        </div>
      </header>

      {/* Kartu ringkasan */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Siswa Kelas X"
          value={totals?.total ?? "—"}
          hint={`${summary.length} kelas`}
        />
        <StatCard
          title="Sudah Lengkap"
          value={totals?.lengkap ?? "—"}
          hint={`${progress}% dari total`}
          tone="emerald"
        />
        <StatCard
          title="Belum Lengkap"
          value={totals?.belum_lengkap ?? "—"}
          hint="No. HP atau alamat masih kosong"
          tone="amber"
        />
        <StatCard
          title="Sudah Diperiksa"
          value={totals?.verified ?? "—"}
          hint={`${totals?.persen_diperiksa ?? 0}% · belum diperiksa ${
            totals?.belum_diperiksa ?? "—"
          }`}
          tone="sky"
        />
      </div>

      {/* Progres */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">Progres Pengisian</CardTitle>
            {(() => {
              const selesai = summary.filter(
                (s) => s.total > 0 && s.lengkap === s.total
              ).length
              if (!summary.length) return null
              return selesai > 0 ? (
                <Badge className="gap-1 bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2Icon className="size-3" />
                  {selesai} kelas sudah lengkap
                </Badge>
              ) : (
                <Badge variant="outline" className="font-normal">
                  Belum ada kelas 100%
                </Badge>
              )
            })()}
          </div>
          <CardDescription>
            {totals
              ? `${totals.lengkap} dari ${totals.total} siswa kelas X sudah melengkapi No. HP dan alamat.`
              : "Memuat..."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="overflow-x-auto rounded-sm border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Kelas</TableHead>
                  <TableHead className="text-center">Siswa</TableHead>
                  <TableHead className="text-center">Ada No. HP</TableHead>
                  <TableHead className="text-center">Ada Alamat</TableHead>
                  <TableHead className="text-center">Lengkap</TableHead>
                  <TableHead className="text-center">Diperiksa</TableHead>
                  <TableHead className="text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.length ? (
                  summary.map((item) => (
                    <TableRow key={item.classroom_name}>
                      <TableCell className="font-medium">
                        {item.classroom_name}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {item.total}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {item.ada_hp}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {item.ada_alamat}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.lengkap === item.total && item.total > 0 ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <Badge className="gap-1 bg-emerald-500/10 font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                              <CheckCircle2Icon className="size-3" />
                              {item.lengkap}/{item.total}
                            </Badge>
                            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              Lengkap
                            </span>
                          </div>
                        ) : (
                          <Badge
                            variant="outline"
                            className="font-normal tabular-nums"
                          >
                            {item.lengkap}/{item.total}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.verified === item.total && item.total > 0 ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <Badge className="gap-1 bg-sky-500/10 font-semibold text-sky-700 tabular-nums dark:text-sky-400">
                              <BadgeCheckIcon className="size-3" />
                              {item.verified}/{item.total}
                            </Badge>
                            <span className="text-[11px] font-medium text-sky-700 dark:text-sky-400">
                              Diperiksa
                            </span>
                          </div>
                        ) : (
                          <Badge
                            variant="outline"
                            className="font-normal tabular-nums"
                          >
                            {item.verified}/{item.total}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setClassFilter(
                              classFilter === item.classroom_name
                                ? "ALL"
                                : item.classroom_name
                            )
                          }
                        >
                          {classFilter === item.classroom_name
                            ? "Tampilkan semua"
                            : "Lihat siswa"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {loading ? "Memuat data..." : "Belum ada data kelas X."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Daftar siswa */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">Daftar Siswa</CardTitle>
              <Badge variant="secondary" className="font-normal">
                {list.length} siswa
              </Badge>
              {classFilter !== "ALL" ? (
                <Badge variant="outline" className="font-normal">
                  Kelas {classFilter}
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-wrap gap-1.5">
                {FILTERS.map((item) => {
                  const isActive = filter === item.key
                  const count = counts
                    ? item.key === "all"
                      ? counts.all
                      : item.key === "sudah"
                        ? counts.lengkap
                        : item.key === "belum"
                          ? counts.belum
                          : item.key === "belum-hp"
                            ? counts.belum_hp
                            : item.key === "belum-alamat"
                              ? counts.belum_alamat
                              : item.key === "sudah-diperiksa"
                                ? counts.verified
                                : counts.unverified
                    : null
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setFilter(item.key)}
                      className={
                        isActive
                          ? "inline-flex items-center gap-1.5 rounded-sm bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary ring-1 ring-primary/30 ring-inset"
                          : "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      }
                    >
                      {item.label}
                      {count !== null ? (
                        <span className="tabular-nums opacity-70">
                          ({count})
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>

              <div className="relative sm:ml-auto sm:w-64">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder="Cari nama atau NIS..."
                  className="h-9 pl-9"
                />
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          {error ? (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              <AlertCircleIcon className="size-4 shrink-0" />
              {error}
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-sm border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>No. HP</TableHead>
                  <TableHead>Alamat</TableHead>
                  <TableHead className="text-center">Status Data</TableHead>
                  <TableHead className="text-center">Pemeriksaan</TableHead>
                  <TableHead className="w-32 text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && !data ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center">
                      <div className="flex items-center justify-center gap-2 text-muted-foreground">
                        <Loader2Icon className="size-4 animate-spin" />
                        Memuat data...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : list.length ? (
                  list.map((row, index) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-center text-sm text-muted-foreground tabular-nums">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{row.name}</div>
                        <div className="text-xs text-muted-foreground">
                          NIS {row.nis || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-normal">
                          {row.classroom_name || "-"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {editingId === row.id ? (
                          <Input
                            value={editPhone}
                            onChange={(event) => setEditPhone(event.target.value)}
                            placeholder="08xxxxxxxxxx"
                            inputMode="numeric"
                            className="h-9 w-[150px] font-mono"
                          />
                        ) : row.phone ? (
                          <span className="font-mono">{row.phone}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <ClockIcon className="size-3.5" />
                            Belum diisi
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[280px] text-sm">
                        {editingId === row.id ? (
                          <Textarea
                            value={editAddress}
                            onChange={(
                              event: React.ChangeEvent<HTMLTextAreaElement>
                            ) => setEditAddress(event.target.value)}
                            placeholder="Desa/Kelurahan, Kecamatan, Kabupaten"
                            rows={2}
                            className="min-w-[220px] text-sm"
                          />
                        ) : row.address ? (
                          <span className="block [overflow-wrap:anywhere] whitespace-normal">
                            {row.address}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <ClockIcon className="size-3.5" />
                            Belum diisi
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {row.lengkap ? (
                          <Badge className="gap-1 bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2Icon className="size-3" />
                            Lengkap
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 font-medium text-amber-700 dark:text-amber-500"
                          >
                            <ClockIcon className="size-3" />
                            {!row.has_phone && !row.has_address
                              ? "Belum isi keduanya"
                              : !row.has_phone
                                ? "No. HP kosong"
                                : "Alamat kosong"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {row.verified ? (
                          <Badge className="gap-1 bg-sky-500/10 font-medium text-sky-700 dark:text-sky-400">
                            <BadgeCheckIcon className="size-3" />
                            Sudah diperiksa
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 font-medium">
                            <ClockIcon className="size-3" />
                            Belum diperiksa
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {editingId === row.id ? (
                            <>
                              <Button
                                size="icon-sm"
                                variant="default"
                                onClick={() => simpanEdit(row)}
                                disabled={editSaving}
                                title="Simpan"
                              >
                                {editSaving ? (
                                  <Loader2Icon className="size-4 animate-spin" />
                                ) : (
                                  <CheckIcon className="size-4" />
                                )}
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={cancelEdit}
                                disabled={editSaving}
                                title="Batal"
                              >
                                <XIcon className="size-4" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => toggleVerify(row)}
                                title={
                                  row.verified
                                    ? "Batalkan tanda diperiksa"
                                    : "Tandai sudah diperiksa"
                                }
                              >
                                <BadgeCheckIcon
                                  className={
                                    row.verified
                                      ? "size-4 text-sky-600 dark:text-sky-400"
                                      : "size-4"
                                  }
                                />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => startEdit(row)}
                                title="Edit No. HP & Alamat"
                              >
                                <PencilIcon className="size-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={8}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Tidak ada siswa pada filter ini.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Diperbarui otomatis saat filter berubah. Siswa mengisi data melalui
        link publik <span className="font-mono">/ktp</span>.
      </p>

      {/* Dialog kirim WA */}
      <Dialog open={waOpen} onOpenChange={setWaOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Kirim Rekap ke Sekretaris Kelas X</DialogTitle>
            <DialogDescription>
              Tiap sekretaris menerima rekap siswa kelasnya sendiri yang belum
              melengkapi No. HP dan alamat.
            </DialogDescription>
          </DialogHeader>

          {waLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              Memuat daftar sekretaris...
            </div>
          ) : waSekretaris.length ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">
                  {waSelected.length} dari {waSekretaris.length} sekretaris
                  dipilih
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setWaSelected(waSekretaris.map((s) => s.id))
                    }
                  >
                    Pilih semua
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setWaSelected([])}
                  >
                    Kosongkan
                  </Button>
                </div>
              </div>

              <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border p-2">
                {waSekretaris.map((s) => (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-center gap-3 rounded-sm px-2 py-1.5 text-sm transition-colors hover:bg-muted"
                  >
                    <Checkbox
                      checked={waSelected.includes(s.id)}
                      onCheckedChange={(checked) =>
                        setWaSelected((prev) =>
                          checked
                            ? [...prev, s.id]
                            : prev.filter((id) => id !== s.id)
                        )
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{s.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {s.classroom_name || "-"}
                        {s.wa_ok ? "" : " · nomor HP belum ada"}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Tidak ada sekretaris kelas X yang terdaftar.
            </p>
          )}

          {waResult ? (
            <div className="space-y-2 rounded-md border p-3 text-sm">
              {waResult.sent.length ? (
                <p className="flex items-center gap-2 font-medium text-emerald-600 dark:text-emerald-500">
                  <CheckCircle2Icon className="size-4" />
                  Terkirim ke {waResult.sent.length} sekretaris
                </p>
              ) : null}
              {waResult.skipped.length ? (
                <p className="text-amber-600 dark:text-amber-500">
                  Dilewati {waResult.skipped.length}:{" "}
                  {waResult.skipped.map((s) => s.name).join(", ")}
                </p>
              ) : null}
              {waResult.failed.length ? (
                <p className="text-destructive">
                  Gagal {waResult.failed.length}:{" "}
                  {waResult.failed.map((f) => f.name).join(", ")}
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setWaOpen(false)}>
              Tutup
            </Button>
            <Button
              className="gap-2"
              onClick={kirimWa}
              disabled={waSending || !waSelected.length || waLoading}
            >
              {waSending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SendIcon className="size-4" />
              )}
              {waSending ? "Mengirim..." : "Kirim WA"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}

function StatCard({
  title,
  value,
  hint,
  tone,
}: {
  title: string
  value: number | string
  hint?: string
  tone?: "emerald" | "amber" | "sky"
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-600 dark:text-emerald-500"
      : tone === "amber"
        ? "text-amber-600 dark:text-amber-500"
        : tone === "sky"
          ? "text-sky-600 dark:text-sky-500"
          : ""
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {title}
        </p>
        <p className={`mt-1.5 text-2xl font-bold tabular-nums ${toneClass}`}>
          {value}
        </p>
        {hint ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
