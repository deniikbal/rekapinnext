"use client"

import { useEffect, useRef, useState } from "react"
import {
  Loader2Icon,
  SearchIcon,
  UsersIcon,
  SchoolIcon,
  UserRoundIcon,
  HashIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

interface Student {
  id: number
  name: string
  nis: string | null
  nisn: string | null
  gender: string | null
  photo: string | null
  classroom_name: string
}

export default function SiswaPage() {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Student[]>([])
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [preview, setPreview] = useState<Student | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    const controller = new AbortController()

    const delay = setTimeout(
      async () => {
        if (!trimmed) {
          setResults([])
          setHasSearched(false)
          return
        }
        setLoading(true)
        setHasSearched(true)
        try {
          const res = await fetch(
            `/api/public/students?q=${encodeURIComponent(trimmed)}`,
            { signal: controller.signal }
          )
          if (res.ok) {
            setResults(await res.json())
          }
        } catch {
          if (!controller.signal.aborted) {
            setResults([])
          }
        } finally {
          if (!controller.signal.aborted) {
            setLoading(false)
          }
        }
      },
      trimmed ? 300 : 0
    )

    return () => {
      clearTimeout(delay)
      controller.abort()
    }
  }, [query])

  function clearSearch() {
    setQuery("")
    setResults([])
    setHasSearched(false)
    inputRef.current?.focus()
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col bg-background">
      <header className="sticky top-0 z-10 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <div className="flex size-8 items-center justify-center rounded-sm bg-primary/10">
            <UsersIcon className="size-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold tracking-tight text-foreground">
              Data Siswa
            </h1>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              SMAN 1 BANTARUJEG
            </p>
          </div>
        </div>
        <div className="px-4 pb-3">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              placeholder="Cari nama, NIS, atau NISN..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 rounded-sm border-border/70 bg-muted/40 pr-10 pl-10 text-sm placeholder:text-muted-foreground/70"
            />
            {query.trim() && (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute top-1/2 right-2.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="flex-1 px-4 py-4">
        {!hasSearched && !loading ? (
          <div className="flex flex-col items-center justify-center gap-4 pt-16 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted">
              <UsersIcon className="size-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Cari data siswa
              </p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Ketik nama, NIS, atau NISN siswa untuk melihat identitas dan
                kelasnya.
              </p>
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 pt-16 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" />
            Mencari...
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 pt-16 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted">
              <SearchIcon className="size-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Tidak ditemukan
              </p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Tidak ada siswa yang cocok dengan &quot;{query.trim()}&quot;.
                Coba ubah kata kunci pencarian.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground">
              {results.length} siswa ditemukan
            </p>
            <ul className="divide-y divide-border/50 rounded-sm border border-border/50">
              {results.map((student) => (
                <li
                  key={student.id}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"
                >
                  <button
                    type="button"
                    onClick={() => setPreview(student)}
                    aria-label={`Preview foto ${student.name}`}
                    className="shrink-0 cursor-zoom-in rounded-full transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {student.photo ? (
                      // ponytail: <img> biasa — foto siswa dihosting Drive/upload,
                      // next/image butuh remotePatterns; data pribadi tidak perlu optimasi.
                      <img
                        src={student.photo}
                        alt={student.name}
                        loading="lazy"
                        className="size-12 rounded-full border border-border/60 object-cover"
                      />
                    ) : (
                      <div className="flex size-12 items-center justify-center rounded-full border border-border/60 bg-primary/10 text-primary">
                        <span className="text-xs font-bold">
                          {getInitials(student.name)}
                        </span>
                      </div>
                    )}
                  </button>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {student.name}
                      </p>
                      {student.gender ? (
                        <Badge
                          variant="outline"
                          className="shrink-0 rounded-sm px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                        >
                          {student.gender === "L"
                            ? "Laki-laki"
                            : student.gender === "P"
                              ? "Perempuan"
                              : student.gender}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <div className="flex items-center gap-1">
                        <HashIcon className="size-3 text-muted-foreground" />
                        <span className="font-mono text-xs text-muted-foreground">
                          NIS {student.nis || "-"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <HashIcon className="size-3 text-muted-foreground" />
                        <span className="font-mono text-xs text-muted-foreground">
                          NISN {student.nisn || "-"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <SchoolIcon className="size-3 text-muted-foreground" />
                        <span className="text-xs font-medium text-muted-foreground">
                          {student.classroom_name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <UserRoundIcon className="size-4 shrink-0 text-muted-foreground/40" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <footer className="border-t border-border/50 px-4 py-3 text-center">
        <p className="text-[10px] text-muted-foreground">
          Khusus guru &amp; TU SMAN 1 Bantarujeg — jangan sebarkan tautan ini.
        </p>
      </footer>

      {/* Preview foto besar */}
      {preview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Foto ${preview.name}`}
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
        >
          <figure
            className="animate-fade-in flex max-w-xs flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            {preview.photo ? (
              <img
                src={preview.photo.replace("sz=w400", "sz=w1000")}
                alt={`Foto ${preview.name}`}
                className="max-h-[60vh] w-auto rounded-sm border-2 border-white/20 object-contain shadow-2xl"
              />
            ) : (
              <div className="grid size-40 place-items-center rounded-full bg-primary/10 text-primary">
                <span className="text-4xl font-bold">{getInitials(preview.name)}</span>
              </div>
            )}
            <figcaption className="text-center">
              <p className="text-sm font-semibold text-white">{preview.name}</p>
              <p className="text-xs text-white/70">
                {preview.classroom_name} • NIS {preview.nis || "-"}
              </p>
            </figcaption>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              aria-label="Tutup preview"
            >
              <XIcon className="size-4" />
            </button>
          </figure>
        </div>
      ) : null}
    </main>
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
