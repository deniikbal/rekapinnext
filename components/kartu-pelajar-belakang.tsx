"use client"

// Sisi belakang kartu pelajar — Syarat & Ketentuan + QR Code besar.
// Gaya mengikuti sisi depan: 404 × 634 px, portrait,
// ornamen ombak EMAS di bagian bawah + tanda air logo sekolah.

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
        className="pointer-events-none absolute inset-0 opacity-[0.13]"
        style={{
          backgroundImage: "url('/background.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />

      {/* ── Ornamen ombak navy (spt header) dgn tepi garis EMAS */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[132px]">
        <svg
          viewBox="0 0 404 132"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          {/* ombak lapis belakang (biru abu-abu, senada ujung gradasi) */}
          <path
            d="M0,58 C52,26 104,84 156,68 C208,52 260,12 312,30 C352,43 380,70 404,58 L404,132 L0,132 Z"
            fill="#60839b"
            opacity="0.5"
          />
          {/* ombak utama — navy (tanpa stroke keliling) */}
          <path
            d="M0,84 C58,54 112,110 170,92 C228,74 282,38 340,58 C364,66 386,88 404,80 L404,132 L0,132 Z"
            fill="#07365a"
          />
          {/* garis EMAS hanya di tepi atas ombak (kiri/kanan/bawah tanpa border) */}
          <path
            d="M0,84 C58,54 112,110 170,92 C228,74 282,38 340,58 C364,66 386,88 404,80"
            fill="none"
            stroke="#F2D675"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* ombak dalam (teal, senada tengah gradasi) */}
          <path
            d="M0,104 C62,80 118,124 178,110 C238,96 292,66 348,84 C370,91 390,106 404,100 L404,132 L0,132 Z"
            fill="#06485a"
            opacity="0.9"
          />
        </svg>
      </div>

      <div className="relative z-10 flex h-full flex-col">
        {/* ── Header biru tua (lebih tinggi + font lebih besar) */}
        <header
          className="px-3.5 pt-[18px] pb-3.5 text-white"
          style={{
            background:
              "linear-gradient(135deg, #07365a 0%, #06485a 38%, #60839b 100%)",
          }}
        >
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-jabar.png"
              alt="Logo Pemerintah Provinsi Jawa Barat"
              className="h-[68px] w-[68px] shrink-0 object-contain"
            />
            <div className="min-w-0 flex-1 text-center leading-tight">
              <p className="text-[8px] font-semibold tracking-wide">
                {SCHOOL.dinas}
              </p>
              <p className="mt-[1.5px] text-[8px] font-semibold tracking-wide">
                {SCHOOL.cabang}
              </p>
              <p className="mt-[5px] text-[16px] leading-[18px] font-black tracking-tight">
                {SCHOOL.name}
              </p>
              <p className="mt-[5px] text-[8px] font-medium">
                {SCHOOL.address}
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-sma.png"
              alt="Logo SMA Negeri 1 Bantarujeg"
              className="h-[68px] w-[68px] shrink-0 object-contain"
            />
          </div>
        </header>

        {/* Garis emas pemisah header */}
        <div
          className="relative z-10 h-[3px] w-full shrink-0"
          style={{
            background:
              "linear-gradient(90deg, #C9A227 0%, #F2D675 50%, #C9A227 100%)",
          }}
        />

        {/* ── Judul */}
        <div className="px-6 pt-3">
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
            <li key={index} className="flex items-start gap-2">
              <span
                className="mt-[5px] size-[5px] shrink-0 rounded-full"
                style={{ backgroundColor: GOLD }}
              />
              <span className="min-w-0 flex-1 text-[9px] leading-[13px] text-[#111827]">
                {item}
              </span>
            </li>
          ))}
        </ol>

        {/* ── QR Code besar — di tengah antara syarat terakhir & ornamen gelombang */}
        <div className="relative z-10 mt-[40px] flex flex-col items-center px-6 pb-[120px]">
          <div
            className="flex items-center justify-center rounded-[12px] bg-white p-[6px] shadow-[0_3px_10px_rgba(7,54,90,0.18)]"
            style={{ border: `2px solid ${NAVY}` }}
          >
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR Code ${nis || ""}`}
                width={150}
                height={150}
                style={{ width: 150, height: 150, display: "block" }}
              />
            ) : (
              <div
                className="flex items-center justify-center text-center text-[9px] font-semibold text-[#94a3b8]"
                style={{ width: 150, height: 150 }}
              >
                {nis ? "Menyiapkan QR…" : "NIS belum ada"}
              </div>
            )}
          </div>
          <p
            className="mt-1.5 shrink-0 text-center text-[7.5px] font-bold whitespace-nowrap uppercase"
            style={{ color: NAVY, letterSpacing: "0.14em" }}
          >
            Pindai untuk verifikasi
          </p>
        </div>
      </div>
    </div>
  )
}
