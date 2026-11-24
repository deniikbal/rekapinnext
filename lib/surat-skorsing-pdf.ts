import { loadKopImage } from "./surat-pemanggilan-pdf"

const KOP_TOP = 12
const CONTENT_W = 170
const IMG_LEFT = 20

export type SuratSkorsingData = {
  tanggalSurat: string
  nomor: string
  nama: string
  kelas: string
  nis: string
  jenisKelamin: string
  lamaHari: string
  mulaiHariTanggal: string
  selesaiHariTanggal: string
  wakasek: string
  nipWakasek: string
  guruPembimbing?: string
  nipGuruPembimbing?: string
}

export async function generateSuratSkorsing(
  data: SuratSkorsingData
): Promise<ArrayBuffer> {
  const { default: jsPDF } = await import("jspdf")

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  })

  const margin = 20
  const right = 190
  const lineHeight = 6.5

  let imageBottom = 12
  try {
    const kop = await loadKopImage("/kopsurat.png")
    const imgW = CONTENT_W
    const imgH = (kop.height / kop.width) * imgW
    doc.addImage(kop.dataUrl, "PNG", IMG_LEFT, KOP_TOP, imgW, imgH)
    imageBottom = KOP_TOP + imgH + 6
  } catch {
    // kopsurat.png tidak ada
  }

  doc.setFont("times", "normal")
  doc.setFontSize(12)

  let y = Math.max(imageBottom, 18)

  doc.setFont("times", "bold")
  doc.setFontSize(13)
  doc.text("SURAT KETERANGAN", 105, y, { align: "center" })
  y += 7
  doc.setFontSize(12)
  doc.text(`Nomor ${data.nomor}`, 105, y, { align: "center" })

  y += 10
  doc.setFont("times", "normal")
  doc.setFontSize(12)

  doc.text("Yang bertanda tangan di bawah ini menerangkan bahwa :", margin, y)
  y += lineHeight + 3

  const labelX = 30
  const colon = 88
  const value = 92

  function field(label: string, isi: string) {
    doc.text(label, labelX, y)
    doc.text(":", colon, y)
    doc.text(isi || "-", value, y)
    y += lineHeight
  }

  field("Nama Peserta Didik", data.nama)
  field("Kelas", data.kelas)
  field("NIS", data.nis)
  field("Jenis Kelamin", data.jenisKelamin)

  y += 3

  const isi = `Nama tersebut merupakan peserta didik SMA Negeri 1 Bantarujeg yang sedang menjalani skorsing selama ${data.lamaHari} hari, dari mulai hari ${data.mulaiHariTanggal} sampai dengan hari ${data.selesaiHariTanggal}.`
  const split = doc.splitTextToSize(isi, CONTENT_W)
  split.forEach((line: string) => {
    doc.text(line, margin, y)
    y += lineHeight
  })

  y += 3

  const penutup = doc.splitTextToSize(
    "Demikian surat ini kami buat untuk dipergunakan sebagaimana mestinya.",
    CONTENT_W
  )
  penutup.forEach((line: string) => {
    doc.text(line, margin, y)
    y += lineHeight
  })

  const pageH = doc.internal.pageSize.getHeight()

  // jarak rapat dari paragraf penutup; tetap dibatasi agar tidak melewati bawah kertas
  y = Math.min(y + 20, pageH - 100)

  doc.text(`Bantarujeg, ${data.tanggalSurat}`, 125, y)

  y += lineHeight

  doc.text("Wakasek Kesiswaan,", 25, y)
  doc.text("Guru Pembimbing,", 125, y)

  y += 32

  doc.setFont("times", "bold")
  doc.text(data.wakasek || "................................", 25, y)
  doc.text(data.guruPembimbing || "................................", 125, y)
  doc.setFont("times", "normal")

  y += lineHeight
  doc.text(
    data.nipWakasek ? `NIP ${data.nipWakasek}` : "NIP ................................",
    25,
    y
  )
  doc.text(
    data.nipGuruPembimbing
      ? `NIP ${data.nipGuruPembimbing}`
      : "NIP ................................",
    125,
    y
  )

  y += 14

  doc.text("Mengetahui :", 105, y, { align: "center" })
  y += lineHeight
  doc.text("Orang Tua Peserta Didik", 105, y, { align: "center" })

  y += 26
  doc.text(".........................................", 105, y, { align: "center" })

  return doc.output("arraybuffer")
}
