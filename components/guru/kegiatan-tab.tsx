"use client"

// ─── Kegiatan tab portal guru ──────
import { useEffect, useMemo, useState } from "react"
import { ArrowLeftIcon, CalendarCheckIcon, CameraIcon, ClockIcon, Loader2Icon, UsersIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TeacherSession } from "@/components/guru/shared"

export function TeacherKegiatanTab({ session }: { session: TeacherSession }) {
  const [items, setItems] = useState<{ id: number; name: string; activity_date: string; is_all_classes: boolean; stats: { hadir: number; total: number; belum: number } }[]>([])
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [activeName, setActiveName] = useState("")
  const [detail, setDetail] = useState<{ id: number; name: string; nis: string | null; status: string | null; photo_url: string | null; latitude: number | null; longitude: number | null; attendance_time: string | null }[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [filter, setFilter] = useState<"all" | "hadir" | "belum">("all")
  const [imgPreview, setImgPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!session.classroom_id) { setLoading(false); return }
    fetch(`/api/guru-kegiatan?classroom_id=${session.classroom_id}`, { cache: "no-store" })
      .then((r) => r.json()).then((d) => setItems(d.activities || [])).catch(() => {}).finally(() => setLoading(false))
  }, [session.classroom_id])

  async function openDetail(aid: number, name: string) {
    setActiveId(aid)
    setActiveName(name)
    setDetailLoading(true)
    setFilter("all")
    try {
      const r = await fetch(`/api/guru-kegiatan-detail?activity_id=${aid}&classroom_id=${session.classroom_id}`, { cache: "no-store" })
      const d = await r.json()
      setDetail(d.students || [])
    } catch {} finally { setDetailLoading(false) }
  }

  function closeDetail() { setActiveId(null); setDetail([]); setFilter("all"); setImgPreview(null) }

  const filtered = useMemo(() => {
    if (filter === "hadir") return detail.filter((s) => s.status === "Hadir")
    if (filter === "belum") return detail.filter((s) => s.status !== "Hadir")
    return detail
  }, [detail, filter])

  const hadirCount = detail.filter((s) => s.status === "Hadir").length
  const belumCount = detail.length - hadirCount

  if (imgPreview) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-black" onClick={() => setImgPreview(null)}>
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => setImgPreview(null)} className="text-sm font-medium text-white">Tutup</button>
        </div>
        <div className="flex flex-1 items-center justify-center px-4">
          <img src={imgPreview} alt="Foto kehadiran" className="max-h-[80vh] max-w-full rounded-lg object-contain" />
        </div>
      </div>
    )
  }

  if (activeId) {
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
        <header className="flex items-center gap-3 pt-1">
          <button type="button" onClick={closeDetail} aria-label="Kembali" className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <ArrowLeftIcon className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="a-lbl">Detail Kegiatan</p>
            <p className="mt-0.5 truncate text-[15px] font-bold tracking-tight text-foreground">{activeName}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              {session.classroom_name}
              <span className="a-status text-attendance-present"><i />{hadirCount} hadir</span>
              <span className="a-status text-destructive"><i />{belumCount} belum</span>
            </p>
          </div>
        </header>

        <div className="a-seg grid-cols-3">
          {(["all", "hadir", "belum"] as const).map((f) => {
            const label = f === "all" ? "Semua" : f === "hadir" ? "Hadir" : "Belum"
            const count = f === "all" ? detail.length : f === "hadir" ? hadirCount : belumCount
            return (
              <button key={f} type="button" onClick={() => setFilter(f)} data-active={filter === f} className="a-seg-btn">
                <span>{label}</span>
                <span>{count}</span>
              </button>
            )
          })}
        </div>

        {detailLoading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Memuat data…</p>
          </div>
        ) : !filtered.length ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-11 text-center">
            <UsersIcon className="size-8 text-muted-foreground/50" />
            <p className="text-sm font-bold text-foreground">Tidak ada data</p>
          </div>
        ) : (
          <ul className="a-card divide-y divide-border/70 px-4">
            {filtered.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <button type="button" onClick={() => s.photo_url && setImgPreview(s.photo_url)} className="a-ico size-10 shrink-0 rounded-[12px] overflow-hidden !bg-secondary">
                  {s.photo_url
                    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.photo_url} alt="" className="size-full object-cover" />
                    : <span className="text-[11px] font-bold">{s.name.charAt(0)}</span>}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-foreground">{s.name}</p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    {s.status === "Hadir" ? (
                      <span className="text-attendance-present">✓ {s.attendance_time ? new Date(s.attendance_time).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "Hadir"}</span>
                    ) : s.status ? (
                      <span className="text-attendance-sick">{s.status}</span>
                    ) : (
                      <span className="text-destructive">Belum absen</span>
                    )}
                  </div>
                </div>
                {s.photo_url ? <CameraIcon className="size-4 shrink-0 text-primary" /> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  if (!session.classroom_id) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <CalendarCheckIcon className="size-10 text-muted-foreground/40" />
        <p className="text-sm font-bold text-foreground">Belum ada kelas wali</p>
      </div>
    )
  }
  if (loading) {
    return (
      <div className="flex flex-col items-center gap-2 py-16">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        <p className="text-xs text-muted-foreground">Memuat data…</p>
      </div>
    )
  }
  if (!items.length) {
    return (
      <div className="flex flex-col gap-3.5 px-4 pt-3 pb-6">
        <header className="pt-1 pb-1">
          <p className="a-lbl">Kegiatan Kelas</p>
        </header>
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-12 text-center">
          <CalendarCheckIcon className="size-9 text-muted-foreground/40" />
          <div>
            <p className="text-sm font-bold text-foreground">Belum ada kegiatan</p>
            <p className="mt-1 text-xs text-muted-foreground">Kegiatan untuk kelas {session.classroom_name} akan muncul di sini</p>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3.5 px-4 pt-4 pb-6">
      {/* Header informatif — banner biru + ringkasan statistik */}
      <header className="a-card overflow-hidden">
        <div className="flex items-center gap-4 px-5 pt-[15px] pb-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border-2 border-primary bg-secondary text-primary">
            <CalendarCheckIcon className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-primary/70">Kegiatan Kelas</p>
            <h1 className="truncate text-[19px] leading-tight font-bold tracking-tight text-foreground">
              {session.classroom_name}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <UsersIcon className="size-3" />
              Wali: {session.name}
            </p>
          </div>
        </div>
        <div className="a-perf" />
        {/* Ringkasan cepat */}
        {(() => {
          const totalKeg = items.length
          const avgPct =
            totalKeg > 0
              ? Math.round(
                  items.reduce(
                    (acc, a) =>
                      acc +
                      (a.stats.total
                        ? (a.stats.hadir / a.stats.total) * 100
                        : 0),
                    0
                  ) / totalKeg
                )
              : 0
          const latest = items[0]
          return (
            <div className="flex divide-x divide-border/70">
              <div className="flex-1 px-5 py-3">
                <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-foreground tabular-nums">
                  {totalKeg}
                </p>
                <p className="a-bar-key mt-1">Kegiatan</p>
              </div>
              <div className="flex-1 px-4 py-3">
                <p className="a-mono text-[17px] leading-none font-bold tracking-tight text-attendance-present tabular-nums">
                  {avgPct}%
                </p>
                <p className="a-bar-key mt-1">Rata-rata Hadir</p>
              </div>
              <div className="min-w-0 flex-1 px-4 py-3">
                <p className="truncate text-[11.5px] leading-none font-bold tracking-tight text-foreground">
                  {latest ? latest.name : "—"}
                </p>
                <p className="a-bar-key mt-1">Terakhir</p>
              </div>
            </div>
          )
        })()}
      </header>

      {items.map((a) => {
        const pct = a.stats.total ? Math.round((a.stats.hadir / a.stats.total) * 100) : 0
        return (
          <button key={a.id} type="button" onClick={() => openDetail(a.id, a.name)} className="a-card p-4 text-left transition active:scale-[0.99]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold tracking-tight text-foreground">{a.name}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
                  <ClockIcon className="size-3" />
                  {new Date(a.activity_date + "T00:00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                </p>
              </div>
              <span className="a-mono shrink-0 rounded-md border border-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
                {pct}%
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-attendance-present/20 bg-attendance-present/10 py-2">
                <p className="text-[17px] leading-none font-bold text-attendance-present tabular-nums">{a.stats.hadir}</p>
                <p className="mt-1 text-[10px] font-semibold text-attendance-present/80">Hadir</p>
              </div>
              <div className="rounded-lg border border-destructive/20 bg-destructive/10 py-2">
                <p className="text-[17px] leading-none font-bold text-destructive tabular-nums">{a.stats.belum}</p>
                <p className="mt-1 text-[10px] font-semibold text-destructive/80">Belum</p>
              </div>
              <div className="rounded-lg border border-primary/20 bg-primary/10 py-2">
                <p className="text-[17px] leading-none font-bold text-primary tabular-nums">{a.stats.total}</p>
                <p className="mt-1 text-[10px] font-semibold text-primary/80">Total</p>
              </div>
            </div>

            <div className="a-bar-track mt-3 block">
              <span className="block h-full rounded-full bg-attendance-present transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-right text-[10.5px] font-medium text-muted-foreground">Ketuk untuk detail →</p>
          </button>
        )
      })}
    </div>
  )
}