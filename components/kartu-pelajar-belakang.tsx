// Sisi belakang kartu pelajar — Syarat & Ketentuan + blok tanda tangan.
// Ukuran & gaya mengikuti sisi depan: 404 × 634 px, portrait.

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

const KEPSEK = {
  jabatan: "Kepala Sekolah,",
  nama: "Ading Rochengy, S.Pd., M.Pd.",
  nip: "NIP 19710929 199512 1 002",
}

const WAKASEK = {
  jabatan: "Wakasek Kesiswaan,",
  nama: "Drs. M. Cucu Ansorulloh, M.Pd.",
  nip: "NIP 19700815 201410 1 001",
}

export function KartuPelajarBelakang({ exportId }: { exportId?: string }) {
  return (
    <div
      id={exportId}
      className="kartu-page relative shrink-0 overflow-hidden bg-white text-[#0b2f4a] shadow-md"
      style={{ width: "404px", height: "634px" }}
    >
      {/* Latar foto gedung sekolah (transparan) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: "url('/background.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />

      {/* Ornamen lengkung navy bawah */}
      <div className="pointer-events-none absolute -bottom-28 -left-16 h-56 w-[560px] rounded-[50%] bg-[#07365A]" />
      <div className="pointer-events-none absolute -bottom-20 -right-16 h-44 w-[420px] rounded-[50%] bg-[#06485a] opacity-80" />

      <div className="relative flex h-full flex-col">
        {/* ── Header biru tua */}
        <header className="bg-[#07365A] px-3 pt-3 pb-2.5 text-white">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-jabar.png"
              alt="Logo Pemerintah Provinsi Jawa Barat"
              className="h-[54px] w-[54px] shrink-0 object-contain"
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
              className="h-[54px] w-[54px] shrink-0 object-contain"
            />
          </div>
          <div className="mt-2 h-px w-full bg-white/70" />
        </header>

        {/* ── Judul */}
        <div className="px-5 pt-4">
          <h2 className="text-[15px] font-black tracking-tight text-[#07365A]">
            SYARAT &amp; KETENTUAN:
          </h2>
        </div>

        {/* ── Butir syarat */}
        <ol className="mt-2.5 space-y-[7px] px-5">
          {SYARAT.map((item, index) => (
            <li key={index} className="flex gap-2">
              <span className="mt-[5px] size-[5px] shrink-0 rounded-full bg-[#07365A]" />
              <span className="text-[9.5px] leading-[13.5px] text-[#111827]">
                {item}
              </span>
            </li>
          ))}
        </ol>

        {/* ── Blok tanda tangan */}
        <div className="mt-auto px-5 pb-6">
          <div className="grid grid-cols-2 gap-3">
            <TandaTangan data={KEPSEK} />
            <TandaTangan data={WAKASEK} />
          </div>
        </div>
      </div>
    </div>
  )
}

function TandaTangan({
  data,
}: {
  data: { jabatan: string; nama: string; nip: string }
}) {
  return (
    <div className="text-center">
      <p className="text-[9px] font-medium text-[#111827]">{data.jabatan}</p>
      {/* Ruang tanda tangan + stempel */}
      <div className="h-[58px]" />
      <p className="text-[9px] font-bold text-[#07365A] underline decoration-[0.5px] underline-offset-2">
        {data.nama}
      </p>
      <p className="mt-[2px] text-[7.5px] font-medium text-[#374151]">
        {data.nip}
      </p>
    </div>
  )
}
