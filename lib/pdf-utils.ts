import type jsPDF from "jspdf"

export type PaperSize = "a4" | "f4"

type PDFOptions = {
  paperSize?: PaperSize
  returnData?: boolean
}

type PDFPointEntry = {
  name: string
  points: number | string | null
  date: string | Date
}

type ViolationPDFData = {
  student: {
    name: string
    nis?: string | null
    className?: string | null
  }
  violations?: PDFPointEntry[]
  rewards?: PDFPointEntry[]
}

const PDF_CONSTANTS = {
  MARGINS: { LEFT: 20, RIGHT: 20, TOP: 20, BOTTOM: 20 },
  SIGNATURE: { X: 130 },
  TABLE: {
    COL_WIDTHS: [20, 80, 25, 45],
    HEADER_HEIGHT: 7,
    BASE_ROW_HEIGHT: 5,
    TOTAL_WIDTH: 170,
  },
  PAPER_SIZES: {
    a4: { width: 210, height: 297 },
    f4: { width: 215.9, height: 330 },
  },
  STUDENT_INFO: { LABEL_X: 20, COLON_X: 55, VALUE_X: 60 },
  KOP_SURAT: {
    X: 15,
    Y: 10,
    WIDTH: 180,
    HEIGHT: 35,
    PATH: "/img/kop_surat.png",
  },
}

function formatDate(value: string | Date) {
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function renderTable(
  doc: jsPDF,
  config: {
    columns: string[]
    rows: Array<Array<string | number>>
    startY: number
    paperSize: PaperSize
  }
) {
  const { columns, rows, startY, paperSize } = config
  const { COL_WIDTHS, HEADER_HEIGHT, BASE_ROW_HEIGHT, TOTAL_WIDTH } =
    PDF_CONSTANTS.TABLE
  const pageHeight = PDF_CONSTANTS.PAPER_SIZES[paperSize].height
  const maxTableHeight = pageHeight - PDF_CONSTANTS.MARGINS.BOTTOM
  let currentY = startY

  const drawHeader = (y: number) => {
    doc.setFillColor(240, 240, 240)
    doc.rect(PDF_CONSTANTS.MARGINS.LEFT, y, TOTAL_WIDTH, HEADER_HEIGHT, "F")
    doc.setFontSize(11)
    doc.setFont("times", "bold")

    let currentX = PDF_CONSTANTS.MARGINS.LEFT
    columns.forEach((header, index) => {
      doc.text(header, currentX + COL_WIDTHS[index] / 2, y + 5, {
        align: "center",
      })
      currentX += COL_WIDTHS[index]
    })

    doc.setDrawColor(0)
    doc.rect(PDF_CONSTANTS.MARGINS.LEFT, y, TOTAL_WIDTH, HEADER_HEIGHT)
    currentX = PDF_CONSTANTS.MARGINS.LEFT
    for (let i = 1; i < COL_WIDTHS.length; i++) {
      currentX += COL_WIDTHS[i - 1]
      doc.line(currentX, y, currentX, y + HEADER_HEIGHT)
    }

    return y + HEADER_HEIGHT
  }

  currentY = drawHeader(currentY)
  doc.setFontSize(10)
  doc.setFont("times", "normal")

  rows.forEach((row) => {
    const lines = doc.splitTextToSize(String(row[1]), COL_WIDTHS[1] - 4)
    const rowHeight = Math.max(BASE_ROW_HEIGHT, lines.length * 4 + 1.5)

    if (currentY + rowHeight > maxTableHeight) {
      doc.addPage()
      currentY = drawHeader(PDF_CONSTANTS.MARGINS.TOP)
      doc.setFontSize(10)
      doc.setFont("times", "normal")
    }

    let currentX = PDF_CONSTANTS.MARGINS.LEFT
    row.forEach((cell, index) => {
      if (index === 1) {
        doc.text(lines, currentX + 2, currentY + 4)
      } else {
        doc.text(
          String(cell),
          currentX + COL_WIDTHS[index] / 2,
          currentY + rowHeight / 2 + 1.5,
          { align: "center" }
        )
      }
      currentX += COL_WIDTHS[index]
    })

    doc.rect(PDF_CONSTANTS.MARGINS.LEFT, currentY, TOTAL_WIDTH, rowHeight)
    currentX = PDF_CONSTANTS.MARGINS.LEFT
    for (let i = 1; i < COL_WIDTHS.length; i++) {
      currentX += COL_WIDTHS[i - 1]
      doc.line(currentX, currentY, currentX, currentY + rowHeight)
    }

    currentY += rowHeight
  })

  return currentY
}

export async function generateViolationPDF(
  data: ViolationPDFData,
  options: PDFOptions = { paperSize: "a4" }
) {
  const { default: JsPDF } = await import("jspdf")
  const { paperSize = "a4", returnData = false } = options
  const { student, violations = [], rewards = [] } = data
  const size = PDF_CONSTANTS.PAPER_SIZES[paperSize]
  const doc = new JsPDF({
    unit: "mm",
    format: paperSize === "f4" ? [size.width, size.height] : paperSize,
  })

  let y = 55

  try {
    doc.addImage(
      PDF_CONSTANTS.KOP_SURAT.PATH,
      "PNG",
      PDF_CONSTANTS.KOP_SURAT.X,
      PDF_CONSTANTS.KOP_SURAT.Y,
      PDF_CONSTANTS.KOP_SURAT.WIDTH,
      PDF_CONSTANTS.KOP_SURAT.HEIGHT
    )
  } catch {
    y = 25
    doc.setFontSize(18)
    doc.setFont("times", "bold")
    doc.text("LAPORAN PELANGGARAN SISWA", size.width / 2, y, {
      align: "center",
    })
    y += 10
  }

  doc.setFontSize(14)
  doc.setFont("times", "bold")
  if (y > 30)
    doc.text("REKAP PELANGGARAN DAN PENGHARGAAN SISWA", size.width / 2, y, {
      align: "center",
    })
  y += 13

  doc.setFontSize(12)
  doc.setFont("times", "normal")
  doc.text(
    "Berikut adalah data pelanggaran dan penghargaan atas nama :",
    PDF_CONSTANTS.MARGINS.LEFT,
    y
  )
  y += 7

  const drawInfo = (label: string, value: string) => {
    doc.setFont("times", "normal")
    doc.text(label, PDF_CONSTANTS.STUDENT_INFO.LABEL_X, y)
    doc.text(":", PDF_CONSTANTS.STUDENT_INFO.COLON_X, y)
    doc.setFont("times", "bold")
    doc.text(value, PDF_CONSTANTS.STUDENT_INFO.VALUE_X, y)
    y += 6
  }

  drawInfo("Nama Lengkap", student.name)
  drawInfo("NIS", student.nis || "-")
  drawInfo("Kelas", student.className || "-")
  y += 3

  doc.setFontSize(12)
  doc.setFont("times", "bold")
  doc.text("A. DATA PELANGGARAN", PDF_CONSTANTS.MARGINS.LEFT, y)
  y += 5

  if (violations.length > 0) {
    y = renderTable(doc, {
      columns: ["No.", "Jenis Pelanggaran", "Point", "Tanggal"],
      rows: violations.map((violation, index) => [
        index + 1,
        violation.name,
        Number(violation.points || 0),
        formatDate(violation.date),
      ]),
      startY: y,
      paperSize,
    })
  } else {
    doc.setFont("times", "normal")
    doc.text("Tidak ada data pelanggaran", PDF_CONSTANTS.MARGINS.LEFT, y + 5)
    y += 15
  }

  y += 10
  doc.setFont("times", "bold")
  doc.text("B. DATA PENGHARGAAN", PDF_CONSTANTS.MARGINS.LEFT, y)
  y += 5

  if (rewards.length > 0) {
    y = renderTable(doc, {
      columns: ["No.", "Jenis Penghargaan", "Point", "Tanggal"],
      rows: rewards.map((reward, index) => [
        index + 1,
        reward.name,
        Number(reward.points || 0),
        formatDate(reward.date),
      ]),
      startY: y,
      paperSize,
    })
  } else {
    doc.setFont("times", "normal")
    doc.text("Tidak ada data penghargaan", PDF_CONSTANTS.MARGINS.LEFT, y + 5)
    y += 15
  }

  const signatureBlockHeight = 55
  const pageHeight = PDF_CONSTANTS.PAPER_SIZES[paperSize].height
  const remainingSpace = pageHeight - y - PDF_CONSTANTS.MARGINS.BOTTOM

  if (remainingSpace < signatureBlockHeight) {
    doc.addPage()
    y = PDF_CONSTANTS.MARGINS.TOP
  } else {
    y += 10
  }

  const violationTotal = violations.reduce(
    (total, violation) => total + Number(violation.points || 0),
    0
  )
  const rewardTotal = rewards.reduce(
    (total, reward) => total + Number(reward.points || 0),
    0
  )
  const rawTotal = rewardTotal - violationTotal
  const sign = rawTotal >= 0 ? "+" : ""
  const totalLabel = `${sign}${rawTotal}`

  doc.setFont("times", "bold")
  doc.text("RINGKASAN POIN", PDF_CONSTANTS.MARGINS.LEFT, y)
  y += 5
  doc.setFont("times", "normal")
  doc.setFontSize(11)
  doc.text(
    `Pelanggaran: ${violationTotal} poin  |  Penghargaan: ${rewardTotal} poin  |  Total: ${totalLabel} poin`,
    PDF_CONSTANTS.MARGINS.LEFT,
    y
  )
  y += 7

  const fullText = `Berdasarkan rekap pelanggaran dan penghargaan total poin akhir siswa ${student.name} adalah : ${totalLabel}`
  doc.text(
    doc.splitTextToSize(fullText, size.width - 40),
    PDF_CONSTANTS.MARGINS.LEFT,
    y
  )
  y += 10

  const sigX = PDF_CONSTANTS.SIGNATURE.X
  doc.text(`Bantarujeg, ${formatDate(new Date())}`, sigX, y)
  y += 5
  doc.text("Wakasek Kesiswaan", sigX, y)
  y += 25
  doc.setFont("times", "bold")
  doc.text("Drs. M. Cucu Ansorulloh, M.Pd", sigX, y)
  doc.line(
    sigX,
    y + 1,
    sigX + doc.getTextWidth("Drs. M. Cucu Ansorulloh, M.Pd"),
    y + 1
  )
  y += 5
  doc.setFont("times", "normal")
  doc.text("NIP : 197008152014101001", sigX, y)

  if (returnData) return doc.output("arraybuffer")

  doc.save(`Laporan_Pelanggaran_${student.name.replace(/\s/g, "_")}.pdf`)
}
