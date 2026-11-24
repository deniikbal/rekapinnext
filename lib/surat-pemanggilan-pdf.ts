const KOP_TOP = 12
const CONTENT_W = 170
const IMG_LEFT = 20

export type SuratPemanggilanData = {
  tanggalSurat: string
  nomor: string
  nama: string
  kelas: string
  hariTanggal: string
  waktu: string
  tempat: string
  wakasek: string
  nipWakasek: string
  guruBk?: string
  nipGuruBk?: string
}

export async function loadKopImage(src: string) {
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

    const whiteThreshold = 248
    let top = height
    let left = width
    let rightVal = -1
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
          if (x > rightVal) rightVal = x
          if (y < top) top = y
          if (y > bottom) bottom = y
        }
      }
    }

    if (rightVal < left || bottom < top) {
      return {
        dataUrl: sourceCanvas.toDataURL("image/png"),
        width,
        height,
      }
    }

    const pad = 2
    left = Math.max(0, left - pad)
    top = Math.max(0, top - pad)
    rightVal = Math.min(width - 1, rightVal + pad)
    bottom = Math.min(height - 1, bottom + pad)

    const cropW = rightVal - left + 1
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

export async function generateSuratPemanggilan(
  data: SuratPemanggilanData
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

  doc.text(`Bantarujeg, ${data.tanggalSurat}`, right, y, { align: "right" })

  y += 10

  const leftX = 20
  const colon = 50
  const value = 55

  function field(label: string, isi: string) {
    doc.text(label, leftX, y)
    doc.text(":", colon, y)
    doc.text(isi, value, y)
    y += lineHeight
  }

  field("Nomor", data.nomor)
  field("Lampiran", "-")
  field("Perihal", "Panggilan Orang Tua dan Siswa")

  y += 4

  doc.text("Kepada", leftX, y)
  y += lineHeight

  doc.text("Yth.", leftX, y)
  doc.text(":", colon, y)

  const alamat = [
    "Orangtua/Wali dan Siswa",
    data.nama,
    `Kelas ${data.kelas}`,
    "di",
    "Tempat",
  ]

  alamat.forEach((item) => {
    doc.text(item, value, y)
    y += lineHeight
  })

  y += 8

  const isi =
    "Sehubungan ada permasalahan yang perlu dibicarakan mengenai anak Bapak/Ibu maka kami mohon untuk hadir ke sekolah menemui Wali Kelas/Guru BK/Wakasek. Kesiswaan dengan ketentuan sebagai berikut:"

  const split = doc.splitTextToSize(isi, 170)
  split.forEach((line: string) => {
    doc.text(line, margin, y)
    y += lineHeight
  })

  y += 4

  field("Hari/Tanggal", data.hariTanggal)
  field("Waktu", data.waktu)
  field("Tempat", data.tempat)

  y += 4

  const penutup1 = doc.splitTextToSize(
    "Demikian surat ini kami buat dan mohon hadir tepat pada waktunya.",
    170
  )
  penutup1.forEach((line: string) => {
    doc.text(line, margin, y)
    y += lineHeight
  })

  const penutup2 = doc.splitTextToSize(
    "Atas perhatiannya kami ucapkan terima kasih.",
    170
  )
  penutup2.forEach((line: string) => {
    doc.text(line, margin, y)
    y += lineHeight
  })

  y += 10

  doc.text(`Bantarujeg, ${data.tanggalSurat}`, 125, y)

  y += lineHeight

  doc.text("Mengetahui,", 35, y)

  y += lineHeight

  doc.text("Wakasek. Kesiswaan,", 35, y)
  doc.text("Guru BK,", 125, y)

  y += 40

  doc.setFont("times", "bold")

  doc.text(data.wakasek, 35, y)
  doc.text(data.guruBk || "................................", 125, y)

  doc.setFont("times", "normal")

  y += lineHeight

  doc.text(`NIP ${data.nipWakasek}`, 35, y)
  doc.text(data.nipGuruBk ? `NIP ${data.nipGuruBk}` : "NIP", 125, y)

  return doc.output("arraybuffer")
}
