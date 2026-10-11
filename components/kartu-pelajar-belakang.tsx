"use client"

// Sisi belakang kartu pelajar — Syarat & Ketentuan + QR Code besar.
// Ukuran & gaya mengikuti sisi depan: 404 × 634 px, portrait.

import { useEffect, useState } from "react"
import QRCode from "qrcode"

const GOLD = "#C9A227"
const NAVY = "#07365A"

const SCHOOL = {
  dinas: "PEMERINTAH DAERAH PROVINSI JAWA BARAT",
  cabang: "CABANG DINAS PENDIDIKAN WILAYAH IX",
  name: "SMA NEGERI 1 BANTARUJEG",
  address: "Jln. Siliwangi No. 119 Bantarujeg Majalengka 45464",
}

const SYARAT = [
  "Kartu Pelajar hanya dikeluarkan kepada siswa yang terdaftar secara resmi di institusi pendidikan yang berwenang.",
  "Kartu Pelajar bersifat pribadi dan tidak boleh digunakan oleh orang lain.",
  "Pemegang Kartu Pelajar bertanggung jawab untuk menjaga kebersihan dan keutuhan kartu.",
  "Kartu Pelajar berlaku selama masa studi aktif di sekolah yang terdaftar.",
  "Apabila menemukan kartu ini di tempat tertentu agar dikembalikan ke SMAN 1 Bantarujeg.",
]

// Isi QR: NIS siswa (konsisten dengan QR yang diunduh dari halaman siswa).
export function KartuPelajarBelakang({
  exportId,
  nis,
}: {
  exportId?: string
  nis?: string | null
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const isi = (nis || "").trim()
    if (!isi) {
      setQrDataUrl(null)
      return
    }
    QRCode.toDataURL(isi, {
      width: 460,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#FFFFFF" },
    })
      .then((url: string) => {
        if (!cancelled) setQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [nis])

  return (
    <div
      id={exportId}
      className="kartu-page relative shrink-0 overflow-hidden bg-white text-[#0b2f4a] shadow-md"
      style={{ width: "404px", height: "634px" }}
    >
      {/* Latar foto gedung sekolah (transparan) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage: "url('/background.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />

      {/* ── Tepi garis emas ganda */}
      <div
        className="pointer-events-none absolute inset-0 z-20 rounded-[6px]"
        style={{ border: `3px solid ${GOLD}` }}
      />
      <div
        className="pointer-events-none absolute inset-[7px] z-20 rounded-[4px]"
        style={{ border: `1px solid ${GOLD}`, opacity: 0.65 }}
      />

      <div className="relative z-10 flex h-full flex-col">
        {/* ── Header biru tua */}
        <header className="rounded-t-[4px] bg-[#07365A] px-3 pt-3 pb-2.5 text-white">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-jabar.png"
              alt="Logo Pemerintah Provinsi Jawa Barat"
              className="h-[52px] w-[52px] shrink-0 object-contain"
            />
            <div className="min-w-0 flex-1 text-center leading-tight">
              <p className="text-[6.5px] font-medium tracking-wide">
                {SCHOOL.dinas}
              </p>
              <p className="mt-[1px] text-[6.5px] font-medium tracking-wide">
                {SCHOOL.cabang}
              </p>
              <p className="mt-[3px] text-[12.5px] font-black tracking-tight">
                {SCHOOL.name}
              </p>
              <p className="mt-[3px] text-[6.5px] font-medium">
                {SCHOOL.address}
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-sma.png"
              alt="Logo SMA Negeri 1 Bantarujeg"
              className="h-[52px] w-[52px] shrink-0 object-contain"
            />
          </div>
          <div
            className="mt-2 h-[1.5px] w-full"
            style={{ backgroundColor: GOLD }}
          />
        </header>

        {/* ── Judul */}
        <div className="px-6 pt-3.5">
          <h2
            className="text-[14px] font-black tracking-tight"
            style={{ color: NAVY }}
          >
            SYARAT &amp; KETENTUAN:
          </h2>
        </div>

        {/* ── Butir syarat */}
        <ol className="mt-2 space-y-[6px] px-6">
          {SYARAT.map((item, index) => (
            <li key={index} className="flex gap-2">
              <span
                className="mt-[5px] size-[5px] shrink-0 rounded-full"
                style={{ backgroundColor: NAVY }}
              />
              <span className="text-[9px] leading-[13px] text-[#111827]">
                {item}
              </span>
            </li>
          ))}
        </ol>

        {/* ── QR Code besar di bawah syarat & ketentuan */}
        <div className="mt-auto flex flex-col items-center px-6 pb-6">
          <div
            className="flex items-center justify-center rounded-[10px] bg-white p-2"
            style={{ border: `2px solid ${NAVY}` }}
          >
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR Code ${nis || ""}`}
                width={168}
                height={168}
                style={{ width: 168, height: 168, display: "block" }}
              />
            ) : (
              <div
                className="flex items-center justify-center text-center text-[9px] font-semibold text-[#94a3b8]"
                style={{ width: 168, height: 168 }}
              >
                {nis ? "Menyiapkan QR…" : "NIS belum ada"}
              </div>
            )}
          </div>
          <p
            className="mt-2 text-[8px] font-bold tracking-[0.14em] uppercase"
            style={{ color: NAVY }}
          >
            Pindai untuk verifikasi
          </p>
        </div>
      </div>
    </div>
  )
}
