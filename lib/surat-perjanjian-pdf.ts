export type SuratPerjanjianData = {
  nama: string
  nis: string
  nisn: string
  kelas: string
  tempatLahir: string
  tanggalLahir: string
  hari: string
  tanggal: string
  bulan: string
  tahun: string
  poinSaatIni: number
  batasPoin: number
  masaBerlakuBulan: number
  tanggalMulai: string
  tanggalSelesai: string
  tanggalPembuatan: string
  kepalaSekolah: string
  nipKepalaSekolah: string
  orangTua: string
  waliKelas: string
  nipWaliKelas: string
  wakasek: string
  nipWakasek: string
  tempatTanggal: string
}

export type SuratPerjanjianBatchStudent = {
  nama: string
  nis: string
  nisn: string
  kelas: string
  tempatLahir: string
  tanggalLahir: string
  poinSaatIni: number
  waliKelas: string
  nipWaliKelas: string
}

function terbilang(n: number): string {
  const angka = [
    "",
    "satu",
    "dua",
    "tiga",
    "empat",
    "lima",
    "enam",
    "tujuh",
    "delapan",
    "sembilan",
    "sepuluh",
  ]
  if (n <= 10) return angka[n]
  return String(n)
}

const MARGIN_TOP = 25
const MARGIN_LEFT = 25
const MARGIN_RIGHT = 25
const MARGIN_BOTTOM = 25
const KOP_TOP = 12
const PAGE_W = 210
const PAGE_H = 297
const CONTENT_W = PAGE_W - MARGIN_LEFT - MARGIN_RIGHT
const LINE_H = 5

/** Muat gambar kop dan potong padding putih/transparan di tepi supaya lebar visual = lebar teks. */
async function loadKopImage(src: string) {
  const response = await fetch(src)
  if (!response.ok) throw new Error(`Gagal memuat ${src}`)

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error("Gagal memuat gambar kop"))
      image.src = objectUrl
    })

    const sourceCanvas = document.createElement("canvas")
    sourceCanvas.width = img.naturalWidth
    sourceCanvas.height = img.naturalHeight
    const sourceCtx = sourceCanvas.getContext("2d")
    if (!sourceCtx) throw new Error("Canvas tidak didukung")

    sourceCtx.drawImage(img, 0, 0)
    const { data, width, height } = sourceCtx.getImageData(
      0,
      0,
      sourceCanvas.width,
      sourceCanvas.height
    )

    // Deteksi batas konten (abaikan putih & transparan)
    const whiteThreshold = 248
    let top = height
    let left = width
    let right = -1
    let bottom = -1

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const a = data[i + 3]
        const isEmpty =
          a < 12 ||
          (r >= whiteThreshold && g >= whiteThreshold && b >= whiteThreshold)
        if (!isEmpty) {
          if (x < left) left = x
          if (x > right) right = x
          if (y < top) top = y
          if (y > bottom) bottom = y
        }
      }
    }

    // Fallback: pakai gambar utuh jika deteksi gagal
    if (right < left || bottom < top) {
      return {
        dataUrl: sourceCanvas.toDataURL("image/png"),
        width,
        height,
      }
    }

    // Sedikit padding agar anti-alias logo tidak terpotong
    const pad = 2
    left = Math.max(0, left - pad)
    top = Math.max(0, top - pad)
    right = Math.min(width - 1, right + pad)
    bottom = Math.min(height - 1, bottom + pad)

    const cropW = right - left + 1
    const cropH = bottom - top + 1
    const cropCanvas = document.createElement("canvas")
    cropCanvas.width = cropW
    cropCanvas.height = cropH
    const cropCtx = cropCanvas.getContext("2d")
    if (!cropCtx) throw new Error("Canvas tidak didukung")

    cropCtx.drawImage(sourceCanvas, left, top, cropW, cropH, 0, 0, cropW, cropH)

    return {
      dataUrl: cropCanvas.toDataURL("image/png"),
      width: cropW,
      height: cropH,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

type MixedSegment = { text: string; bold?: boolean }

function justifyText(
  doc: import("jspdf").default,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const lines = doc.splitTextToSize(text, maxWidth) as string[]

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (i === lines.length - 1 || doc.getTextWidth(line) >= maxWidth - 1) {
      doc.text(line, x, y)
    } else {
      const words = line.split(" ")
      if (words.length <= 1) {
        doc.text(line, x, y)
      } else {
        const spaceW = doc.getTextWidth(" ")
        const totalWordW = doc.getTextWidth(line) - spaceW * (words.length - 1)
        const gap = (maxWidth - totalWordW) / (words.length - 1)
        let cx = x
        for (const word of words) {
          doc.text(word, cx, y)
          cx += doc.getTextWidth(word) + gap
        }
      }
    }
    y += lineHeight
  }
  return y
}

function renderMixed(
  doc: import("jspdf").default,
  segments: MixedSegment[],
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words: Array<{ w: string; bold: boolean }> = []
  for (const seg of segments) {
    const parts = seg.text.split(/(\s+)/)
    for (const p of parts) {
      if (p) words.push({ w: p, bold: !!seg.bold })
    }
  }

  const lines: Array<Array<{ w: string; bold: boolean }>> = []
  let cur: Array<{ w: string; bold: boolean }> = []
  let cw = 0
  for (const item of words) {
    const ww = doc.getTextWidth(item.w)
    if (cw + ww > maxWidth && cur.length > 0) {
      lines.push(cur)
      cur = [item]
      cw = ww
    } else {
      cur.push(item)
      cw += ww
    }
  }
  if (cur.length > 0) lines.push(cur)

  for (const line of lines) {
    let total = 0
    for (const item of line) total += doc.getTextWidth(item.w)
    const isLast = line === lines[lines.length - 1] || line.length <= 1

    if (isLast || total >= maxWidth - 1) {
      let cx = x
      for (const item of line) {
        doc.setFont("times", item.bold ? "bold" : "normal")
        doc.text(item.w, cx, y)
        cx += doc.getTextWidth(item.w)
      }
    } else {
      const nonSpace = line.filter((i) => i.w.trim()).length
      const gap = nonSpace > 1 ? (maxWidth - total) / nonSpace : 0
      let cx = x
      for (const item of line) {
        doc.setFont("times", item.bold ? "bold" : "normal")
        doc.text(item.w, cx, y)
        cx += doc.getTextWidth(item.w)
        if (item.w.trim()) cx += gap
      }
    }
    y += lineHeight
  }
  return y
}

export async function generateSuratPerjanjian(data: SuratPerjanjianData) {
  const { default: JsPDF } = await import("jspdf")
  const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" })

  // Kop dipotong padding-nya lalu di-stretch ke lebar teks (CONTENT_W)
  let imageBottom = MARGIN_TOP
  try {
    const kop = await loadKopImage("/kopsurat.png")
    const imgW = CONTENT_W
    const imgH = (kop.height / kop.width) * imgW
    doc.addImage(kop.dataUrl, "PNG", MARGIN_LEFT, KOP_TOP, imgW, imgH)
    imageBottom = KOP_TOP + imgH + 6
  } catch {
    // kopsurat.png tidak ada
  }

  doc.setFont("times", "normal")
  doc.setFontSize(12)

  let y = Math.max(imageBottom, MARGIN_TOP) + 2

  doc.setFont("times", "bold")
  doc.setFontSize(14)
  doc.text("SURAT PERJANJIAN KESISWAAN", PAGE_W / 2, y, { align: "center" })
  y += 10

  doc.setFont("times", "normal")
  doc.setFontSize(12)
  y = justifyText(
    doc,
    `Pada hari ini ${data.hari} tanggal ${data.tanggal} bulan ${data.bulan} tahun ${data.tahun}, yang bertanda tangan di bawah ini :`,
    MARGIN_LEFT,
    y,
    CONTENT_W,
    LINE_H
  )
  y += 3

  const labelX = MARGIN_LEFT + 15
  const colonX = labelX + 48
  const valueX = labelX + 53

  const biodata: Array<[string, string]> = [
    ["Nama", data.nama],
    ["NISN / NIS", `${data.nisn} / ${data.nis}`],
    ["Kelas", data.kelas],
    ["Tempat, Tanggal Lahir", `${data.tempatLahir}, ${data.tanggalLahir}`],
  ]

  biodata.forEach(([label, value]) => {
    doc.setFont("times", "normal")
    doc.text(label, labelX, y)
    doc.text(":", colonX, y)
    doc.setFont("times", "bold")
    doc.text(value, valueX, y)
    y += LINE_H + 1
  })
  y += 3

  doc.setFont("times", "normal")
  y = justifyText(
    doc,
    "Selanjutnya disebut sebagai PIHAK PERTAMA, dengan disaksikan oleh orang tua/wali dan didampingi oleh guru wali kelas serta wakasek kesiswaan SMAN 1 Bantarujeg, menyatakan dengan sungguh-sungguh dan atas kesadaran sendiri, tanpa paksaan dari pihak manapun, untuk membuat perjanjian sebagai berikut:",
    MARGIN_LEFT,
    y,
    CONTENT_W,
    LINE_H
  )
  y += 5

  doc.setFont("times", "bold")
  doc.text("ISI PERJANJIAN", MARGIN_LEFT, y)
  y += LINE_H + 3

  doc.setFont("times", "normal")

  const isi: Array<MixedSegment[]> = [
    [
      {
        text: "Saya berjanji tidak akan lagi melakukan pelanggaran terhadap tata tertib sekolah dalam bentuk apa pun, baik pelanggaran yang pernah saya lakukan sebelumnya maupun jenis pelanggaran lainnya.",
      },
    ],
    [
      {
        text: "Saya menyadari bahwa akumulasi poin pelanggaran tata tertib sekolah yang saya miliki saat ini adalah sebesar ",
      },
      { text: String(data.poinSaatIni), bold: true },
      {
        text: " poin, dan saya berjanji tidak akan menambah poin pelanggaran melebihi batas maksimal ",
      },
      { text: `${data.batasPoin} (${terbilang(data.batasPoin)})`, bold: true },
      { text: " poin selama masa berlaku perjanjian ini." },
    ],
    [
      {
        text: `Perjanjian ini berlaku selama ${data.masaBerlakuBulan} (${terbilang(data.masaBerlakuBulan)}) bulan terhitung sejak tanggal ditandatanganinya surat ini, yaitu dari tanggal `,
      },
      { text: data.tanggalMulai, bold: true },
      { text: " sampai dengan tanggal " },
      { text: data.tanggalSelesai, bold: true },
      { text: "." },
    ],
    [
      {
        text: `Apabila dalam kurun waktu tersebut saya menaati seluruh ketentuan tata tertib sekolah dan tidak melebihi batas maksimal poin pelanggaran yang ditentukan, maka perjanjian ini akan diperbaharui secara otomatis untuk periode ${data.masaBerlakuBulan} (${terbilang(data.masaBerlakuBulan)}) bulan berikutnya, dan seterusnya secara berkelanjutan.`,
      },
    ],
    [
      {
        text: `Apabila dalam kurun waktu tersebut saya melanggar tata tertib sekolah sehingga akumulasi poin pelanggaran melebihi batas maksimal ${data.batasPoin} (${terbilang(data.batasPoin)}) poin, maka saya bersedia menerima sanksi sesuai dengan ketentuan tata tertib sekolah yang berlaku, termasuk namun tidak terbatas pada pemanggilan orang tua/wali, skorsing, hingga sanksi yang lebih berat sesuai kebijakan pihak sekolah.`,
      },
    ],
    [
      {
        text: "Saya bersedia mengikuti pembinaan, bimbingan konseling, dan/atau kegiatan lain yang ditetapkan oleh guru BK, wali kelas, kesiswaan sebagai bagian dari pembinaan atas pelanggaran yang pernah saya lakukan.",
      },
    ],
  ]

  isi.forEach((segments, index) => {
    if (y > PAGE_H - MARGIN_BOTTOM - 20) {
      doc.addPage()
      y = MARGIN_TOP
    }
    doc.text(`${index + 1}.`, MARGIN_LEFT + 2, y)
    y = renderMixed(doc, segments, MARGIN_LEFT + 10, y, CONTENT_W - 12, LINE_H)
    y += 2
  })

  doc.addPage()
  y = MARGIN_TOP

  doc.setFont("times", "normal")
  doc.text("7.", MARGIN_LEFT + 2, y)
  y = justifyText(
    doc,
    "Surat perjanjian ini dibuat dengan penuh kesadaran dan tanggung jawab, serta diketahui dan disetujui oleh orang tua/wali murid.",
    MARGIN_LEFT + 10,
    y,
    CONTENT_W - 12,
    LINE_H
  )
  y += 5

  y = justifyText(
    doc,
    "Demikian surat perjanjian ini saya buat dengan sebenar-benarnya, tanpa ada paksaan dari pihak mana pun, untuk dapat dipergunakan sebagaimana mestinya.",
    MARGIN_LEFT,
    y,
    CONTENT_W,
    LINE_H
  )
  y += 10

  doc.text(`${data.tempatTanggal}, ${data.tanggalPembuatan}`, 145, y, {
    align: "center",
  })
  y += 12

  if (y > PAGE_H - MARGIN_BOTTOM - 80) {
    doc.addPage()
    y = MARGIN_TOP
  }

  const col1 = 50
  const col2 = 145

  doc.setFont("times", "normal")
  doc.text("Yang Membuat Pernyataan,", col1, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Siswa", col1, y + LINE_H, { align: "center" })

  doc.setFont("times", "normal")
  doc.text("Menyetujui,", col2, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Orang Tua/Wali Murid", col2, y + LINE_H, { align: "center" })

  y += 42

  doc.setFont("times", "bold")
  doc.text(data.nama, col1, y, { align: "center" })
  doc.setFont("times", "normal")
  doc.text(".............................................", col2, y, {
    align: "center",
  })

  y += 18

  doc.setFont("times", "normal")
  doc.text("Mengetahui,", col1, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Wali Kelas", col1, y + LINE_H, { align: "center" })

  doc.setFont("times", "normal")
  doc.text("Menyaksikan,", col2, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Wakasek Kesiswaan", col2, y + LINE_H, { align: "center" })

  y += 42

  doc.setFont("times", "bold")
  doc.text(data.waliKelas, col1, y, { align: "center" })
  doc.text(data.wakasek, col2, y, { align: "center" })

  doc.setFont("times", "normal")
  doc.text(`NIP. ${data.nipWaliKelas}`, col1, y + LINE_H, { align: "center" })
  doc.text(`NIP. ${data.nipWakasek}`, col2, y + LINE_H, { align: "center" })

  y += 28

  doc.text("Mengetahui,", PAGE_W / 2, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Kepala SMA Negeri 1 Bantarujeg", PAGE_W / 2, y + LINE_H, {
    align: "center",
  })

  y += 50

  doc.setFont("times", "bold")
  doc.text(data.kepalaSekolah, PAGE_W / 2, y, { align: "center" })
  doc.setFont("times", "normal")
  doc.text(`NIP. ${data.nipKepalaSekolah}`, PAGE_W / 2, y + LINE_H, {
    align: "center",
  })

  doc.save(`Surat_Perjanjian_Kesiswaan_${data.nama.replace(/\s/g, "_")}.pdf`)
}

const BATCH_KOP = {
  dataUrl: "",
  width: 0,
  height: 0,
  loaded: false,
}

async function ensureKopLoaded() {
  if (BATCH_KOP.loaded) return
  const kop = await loadKopImage("/kopsurat.png")
  BATCH_KOP.dataUrl = kop.dataUrl
  BATCH_KOP.width = kop.width
  BATCH_KOP.height = kop.height
  BATCH_KOP.loaded = true
}

function renderStudentPages(
  doc: import("jspdf").default,
  data: Pick<
    SuratPerjanjianData,
    | "nama"
    | "nis"
    | "nisn"
    | "kelas"
    | "tempatLahir"
    | "tanggalLahir"
    | "hari"
    | "tanggal"
    | "bulan"
    | "tahun"
    | "poinSaatIni"
    | "batasPoin"
    | "masaBerlakuBulan"
    | "tanggalMulai"
    | "tanggalSelesai"
    | "tanggalPembuatan"
    | "kepalaSekolah"
    | "nipKepalaSekolah"
    | "orangTua"
    | "waliKelas"
    | "nipWaliKelas"
    | "wakasek"
    | "nipWakasek"
    | "tempatTanggal"
  >,
  pageIndex: number
) {
  if (pageIndex > 0) doc.addPage()

  let imageBottom = MARGIN_TOP
  if (BATCH_KOP.loaded && BATCH_KOP.dataUrl) {
    const imgW = CONTENT_W
    const imgH = (BATCH_KOP.height / BATCH_KOP.width) * imgW
    doc.addImage(BATCH_KOP.dataUrl, "PNG", MARGIN_LEFT, KOP_TOP, imgW, imgH)
    imageBottom = KOP_TOP + imgH + 6
  }

  doc.setFont("times", "normal")
  doc.setFontSize(12)

  let y = Math.max(imageBottom, MARGIN_TOP) + 2

  doc.setFont("times", "bold")
  doc.setFontSize(14)
  doc.text("SURAT PERJANJIAN KESISWAAN", PAGE_W / 2, y, { align: "center" })
  y += 10

  doc.setFont("times", "normal")
  doc.setFontSize(12)
  y = justifyText(
    doc,
    `Pada hari ini ${data.hari} tanggal ${data.tanggal} bulan ${data.bulan} tahun ${data.tahun}, yang bertanda tangan di bawah ini :`,
    MARGIN_LEFT,
    y,
    CONTENT_W,
    LINE_H
  )
  y += 3

  const labelX = MARGIN_LEFT + 15
  const colonX = labelX + 48
  const valueX = labelX + 53

  const biodata: Array<[string, string]> = [
    ["Nama", data.nama],
    ["NISN / NIS", `${data.nisn} / ${data.nis}`],
    ["Kelas", data.kelas],
    ["Tempat, Tanggal Lahir", `${data.tempatLahir}, ${data.tanggalLahir}`],
  ]

  biodata.forEach(([label, value]) => {
    doc.setFont("times", "normal")
    doc.text(label, labelX, y)
    doc.text(":", colonX, y)
    doc.setFont("times", "bold")
    doc.text(value, valueX, y)
    y += LINE_H + 1
  })
  y += 3

  doc.setFont("times", "normal")
  y = justifyText(
    doc,
    "Selanjutnya disebut sebagai PIHAK PERTAMA, dengan disaksikan oleh orang tua/wali dan didampingi oleh guru wali kelas serta wakasek kesiswaan SMAN 1 Bantarujeg, menyatakan dengan sungguh-sungguh dan atas kesadaran sendiri, tanpa paksaan dari pihak manapun, untuk membuat perjanjian sebagai berikut:",
    MARGIN_LEFT,
    y,
    CONTENT_W,
    LINE_H
  )
  y += 5

  doc.setFont("times", "bold")
  doc.text("ISI PERJANJIAN", MARGIN_LEFT, y)
  y += LINE_H + 3

  doc.setFont("times", "normal")

  const isi: Array<MixedSegment[]> = [
    [
      {
        text: "Saya berjanji tidak akan lagi melakukan pelanggaran terhadap tata tertib sekolah dalam bentuk apa pun, baik pelanggaran yang pernah saya lakukan sebelumnya maupun jenis pelanggaran lainnya.",
      },
    ],
    [
      {
        text: "Saya menyadari bahwa akumulasi poin pelanggaran tata tertib sekolah yang saya miliki saat ini adalah sebesar ",
      },
      { text: String(data.poinSaatIni), bold: true },
      {
        text: " poin, dan saya berjanji tidak akan menambah poin pelanggaran melebihi batas maksimal ",
      },
      { text: `${data.batasPoin} (${terbilang(data.batasPoin)})`, bold: true },
      { text: " poin selama masa berlaku perjanjian ini." },
    ],
    [
      {
        text: `Perjanjian ini berlaku selama ${data.masaBerlakuBulan} (${terbilang(data.masaBerlakuBulan)}) bulan terhitung sejak tanggal ditandatanganinya surat ini, yaitu dari tanggal `,
      },
      { text: data.tanggalMulai, bold: true },
      { text: " sampai dengan tanggal " },
      { text: data.tanggalSelesai, bold: true },
      { text: "." },
    ],
    [
      {
        text: `Apabila dalam kurun waktu tersebut saya menaati seluruh ketentuan tata tertib sekolah dan tidak melebihi batas maksimal poin pelanggaran yang ditentukan, maka perjanjian ini akan diperbaharui secara otomatis untuk periode ${data.masaBerlakuBulan} (${terbilang(data.masaBerlakuBulan)}) bulan berikutnya, dan seterusnya secara berkelanjutan.`,
      },
    ],
    [
      {
        text: `Apabila dalam kurun waktu tersebut saya melanggar tata tertib sekolah sehingga akumulasi poin pelanggaran melebihi batas maksimal ${data.batasPoin} (${terbilang(data.batasPoin)}) poin, maka saya bersedia menerima sanksi sesuai dengan ketentuan tata tertib sekolah yang berlaku, termasuk namun tidak terbatas pada pemanggilan orang tua/wali, skorsing, hingga sanksi yang lebih berat sesuai kebijakan pihak sekolah.`,
      },
    ],
    [
      {
        text: "Saya bersedia mengikuti pembinaan, bimbingan konseling, dan/atau kegiatan lain yang ditetapkan oleh guru BK, wali kelas, kesiswaan sebagai bagian dari pembinaan atas pelanggaran yang pernah saya lakukan.",
      },
    ],
  ]

  isi.forEach((segments, index) => {
    if (y > PAGE_H - MARGIN_BOTTOM - 20) {
      doc.addPage()
      y = MARGIN_TOP
    }
    doc.text(`${index + 1}.`, MARGIN_LEFT + 2, y)
    y = renderMixed(doc, segments, MARGIN_LEFT + 10, y, CONTENT_W - 12, LINE_H)
    y += 2
  })

  doc.addPage()
  y = MARGIN_TOP

  doc.setFont("times", "normal")
  doc.text("7.", MARGIN_LEFT + 2, y)
  y = justifyText(
    doc,
    "Surat perjanjian ini dibuat dengan penuh kesadaran dan tanggung jawab, serta diketahui dan disetujui oleh orang tua/wali murid.",
    MARGIN_LEFT + 10,
    y,
    CONTENT_W - 12,
    LINE_H
  )
  y += 5

  y = justifyText(
    doc,
    "Demikian surat perjanjian ini saya buat dengan sebenar-benarnya, tanpa ada paksaan dari pihak mana pun, untuk dapat dipergunakan sebagaimana mestinya.",
    MARGIN_LEFT,
    y,
    CONTENT_W,
    LINE_H
  )
  y += 10

  doc.text(`${data.tempatTanggal}, ${data.tanggalPembuatan}`, 145, y, {
    align: "center",
  })
  y += 12

  if (y > PAGE_H - MARGIN_BOTTOM - 80) {
    doc.addPage()
    y = MARGIN_TOP
  }

  const col1 = 50
  const col2 = 145

  doc.setFont("times", "normal")
  doc.text("Yang Membuat Pernyataan,", col1, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Siswa", col1, y + LINE_H, { align: "center" })

  doc.setFont("times", "normal")
  doc.text("Menyetujui,", col2, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Orang Tua/Wali Murid", col2, y + LINE_H, { align: "center" })

  y += 42

  doc.setFont("times", "bold")
  doc.text(data.nama, col1, y, { align: "center" })
  doc.setFont("times", "normal")
  doc.text(".............................................", col2, y, {
    align: "center",
  })

  y += 18

  doc.setFont("times", "normal")
  doc.text("Mengetahui,", col1, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Wali Kelas", col1, y + LINE_H, { align: "center" })

  doc.setFont("times", "normal")
  doc.text("Menyaksikan,", col2, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Wakasek Kesiswaan", col2, y + LINE_H, { align: "center" })

  y += 42

  doc.setFont("times", "bold")
  doc.text(data.waliKelas, col1, y, { align: "center" })
  doc.text(data.wakasek, col2, y, { align: "center" })

  doc.setFont("times", "normal")
  doc.text(`NIP. ${data.nipWaliKelas}`, col1, y + LINE_H, { align: "center" })
  doc.text(`NIP. ${data.nipWakasek}`, col2, y + LINE_H, { align: "center" })

  y += 28

  doc.text("Mengetahui,", PAGE_W / 2, y, { align: "center" })
  doc.setFont("times", "italic")
  doc.text("Kepala SMA Negeri 1 Bantarujeg", PAGE_W / 2, y + LINE_H, {
    align: "center",
  })

  y += 50

  doc.setFont("times", "bold")
  doc.text(data.kepalaSekolah, PAGE_W / 2, y, { align: "center" })
  doc.setFont("times", "normal")
  doc.text(`NIP. ${data.nipKepalaSekolah}`, PAGE_W / 2, y + LINE_H, {
    align: "center",
  })
}

export async function generateSuratPerjanjianBatch(
  students: SuratPerjanjianBatchStudent[],
  shared: Pick<
    SuratPerjanjianData,
    | "hari"
    | "tanggal"
    | "bulan"
    | "tahun"
    | "batasPoin"
    | "masaBerlakuBulan"
    | "tanggalMulai"
    | "tanggalSelesai"
    | "tanggalPembuatan"
    | "kepalaSekolah"
    | "nipKepalaSekolah"
    | "orangTua"
    | "wakasek"
    | "nipWakasek"
    | "tempatTanggal"
  >
) {
  const { default: JsPDF } = await import("jspdf")
  const doc = new JsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  })

  await ensureKopLoaded()

  students.forEach((student, index) => {
    renderStudentPages(doc, { ...shared, ...student }, index)
  })

  doc.save(`Surat_Perjanjian_Kesiswaan_Batch_${students.length}_Siswa.pdf`)
}
