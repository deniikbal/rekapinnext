// Helper format tanggal tanpa bergantung zona waktu.
//
// PENTING: kolom `dob` di database bertipe DATE (tanpa jam). Kalau nilainya
// diubah jadi objek Date lalu diformat dengan zona lokal, tanggal bisa bergeser
// satu hari (mis. 2009-05-23 00:00 WIB -> 2009-05-22T17:00Z). Karena itu
// tanggal SELALU diperlakukan sebagai string "YYYY-MM-DD".

const BULAN_ID = [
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

// Ambil bagian tanggal (10 karakter pertama) dari nilai apa pun.
export function toDateValue(value: string | null | undefined) {
  if (!value) return ""
  return String(value).slice(0, 10)
}

// "2009-05-23" -> "23 Mei 2009"
export function formatTanggalLahirId(value: string | null | undefined) {
  const dateStr = toDateValue(value)
  if (!dateStr) return ""
  const [y, m, d] = dateStr.split("-").map(Number)
  const namaBulan = m ? BULAN_ID[m - 1] : undefined
  if (!y || !namaBulan || !d) return dateStr
  return `${d} ${namaBulan} ${y}`
}
