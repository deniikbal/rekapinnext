"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import {
  SearchIcon,
  Loader2Icon,
  UsersIcon,
  SchoolIcon,
  UserRoundIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

interface Student {
  id: number
  name: string
  nis: string | null
  classroom_name: string
  homeroom_teacher_name: string
}

export default function CariSiswaPage() {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Student[]>([])
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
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
            {
              signal: controller.signal,
            }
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
            <Image
              src="/logo.png"
              alt=""
              width={20}
              height={20}
              className="size-5 object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-bold tracking-tight text-foreground">
              Cari Siswa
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
              placeholder="Cari nama atau NIS..."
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
                Ketik nama atau NIS siswa untuk mencari informasi kelas dan wali
                kelas.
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
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <span className="text-xs font-bold">
                      {getInitials(student.name)}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {student.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <div className="flex items-center gap-1">
                        <SchoolIcon className="size-3 text-muted-foreground" />
                        <span className="text-xs font-medium text-muted-foreground">
                          {student.classroom_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <UserRoundIcon className="size-3 text-muted-foreground" />
                        <span className="text-xs font-medium text-muted-foreground">
                          {student.homeroom_teacher_name}
                        </span>
                      </div>
                    </div>
                  </div>
                  {student.nis && (
                    <Badge
                      variant="secondary"
                      className="shrink-0 rounded-sm px-2 py-0.5 font-mono text-[10px] font-medium"
                    >
                      {student.nis}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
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
