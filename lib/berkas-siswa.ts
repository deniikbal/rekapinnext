// Konstanta bersama (dipakai server & client) untuk berkas siswa.
// Aman diimpor dari komponen client: tidak ada dependensi Node/server.

export const BERKAS_KATEGORI = [
  { value: "kartu_keluarga", label: "Kartu Keluarga", accept: "pdf" },
  { value: "akta_lahir", label: "Akta Lahir", accept: "pdf" },
  { value: "ijazah", label: "Ijazah", accept: "pdf" },
  { value: "skhun", label: "SKHUN / SKL", accept: "pdf" },
  { value: "kip", label: "KIP / PIP", accept: "pdf" },
  { value: "kks", label: "KKS / PKH", accept: "pdf" },
  { value: "sktm", label: "SKTM", accept: "pdf" },
  { value: "kartu_pelajar", label: "Kartu Pelajar", accept: "image" },
  { value: "surat_mutasi", label: "Surat Mutasi", accept: "pdf" },
  { value: "lainnya", label: "Berkas Lainnya", accept: "any" },
] as const

export type BerkasKategori = (typeof BERKAS_KATEGORI)[number]["value"]

export const BERKAS_KATEGORI_VALUES: string[] = BERKAS_KATEGORI.map(
  (item) => item.value
)

/** Kategori yang hanya bisa muncul dari unggahan publik (bukan pilihan di form dashboard). */
export const BERKAS_KATEGORI_EKSTRA: Record<string, string> = {
  unggahan_siswa: "Unggahan Siswa",
}

export function berkasKategoriLabel(value: string): string {
  return (
    BERKAS_KATEGORI.find((item) => item.value === value)?.label ??
    BERKAS_KATEGORI_EKSTRA[value] ??
    "Berkas"
  )
}

export const BERKAS_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"

export const BERKAS_ALLOWED_MIME = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]

export const BERKAS_MAX_SIZE = 10 * 1024 * 1024 // 10 MB

// Unggahan publik: wajib PDF saja.
export const BERKAS_PUBLIK_MAX_SIZE = 2 * 1024 * 1024 // 2 MB

/** Label batas ukuran unggahan publik, dipakai di teks UI & pesan error. */
export const BERKAS_PUBLIK_MAX_LABEL = "2 MB"

export const BERKAS_PUBLIK_MIME = "application/pdf"

export function formatBerkasSize(bytes: number | string | null): string {
  const value = Number(bytes ?? 0)
  if (!value || Number.isNaN(value)) return "-"
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}
