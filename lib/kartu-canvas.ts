// Render kartu pelajar ke <canvas> secara manual (foto, QR, teks, ornamen).
// Tidak memakai SVG foreignObject / html-to-image sehingga aman di Chrome Android.

export type KartuCanvasData = {
  name: string
  nis: string | null
  nisn: string | null
  pob: string | null
  dob: string | null
  gender: string | null
  phone: string | null
  address: string | null
  agama: string | null
  classroom_name: string | null
  photo: string | null
  qrUrl: string
}

const W = 404
const H = 634

const NAVY = "#07365a"
const DEEP = "#06485a"
const STEEL = "#60839b"
const GOLD = "#f2d675"
const GOLD_DARK = "#c9a227"

function dash(value: string | null | undefined) {
  const v = (value ?? "").trim()
  return v || "—"
}

function formatTtl(dob: string | null, pob: string | null) {
  const tempat = (pob || "").trim().toUpperCase()
  if (!dob) return tempat || "—"
  const date = new Date(dob)
  if (Number.isNaN(date.getTime())) return tempat || "—"
  const tanggal = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
  return tempat ? `${tempat}, ${tanggal}` : tanggal
}

function genderLabel(gender: string | null) {
  if (gender === "L") return "Laki-laki"
  if (gender === "P") return "Perempuan"
  return "—"
}

function loadImage(src: string, timeoutMs = 15000) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    if (!src) return resolve(null)
    const img = new Image()
    img.crossOrigin = "anonymous"
    const done = (ok: boolean) => resolve(ok ? img : null)
    img.onload = () => done(true)
    img.onerror = () => done(false)
    window.setTimeout(() => done(img.complete && img.naturalWidth > 0), timeoutMs)
    img.src = src
  })
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// Potong gambar ala object-fit: cover + object-position: center top
function drawCoverTop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const scale = Math.max(dw / img.naturalWidth, dh / img.naturalHeight)
  const sw = dw / scale
  const sh = dh / scale
  const sx = (img.naturalWidth - sw) / 2
  const sy = 0
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
}

export async function renderKartuToPng(
  data: KartuCanvasData,
  scaleFactor = 3
): Promise<string> {
  const canvas = document.createElement("canvas")
  canvas.width = W * scaleFactor
  canvas.height = H * scaleFactor
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas tidak didukung browser ini")
  ctx.scale(scaleFactor, scaleFactor)

  // Ambil aset gambar (foto + QR + latar) — gagal pun lanjut
  const [bg, photo, qr] = await Promise.all([
    loadImage("/background.png"),
    data.photo ? loadImage(data.photo) : Promise.resolve(null),
    loadImage(data.qrUrl),
  ])

  // ── Latar dasar
  ctx.fillStyle = "#e8e7e4"
  ctx.fillRect(0, 0, W, H)

  // ── Header putih
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, W, 113)

  ctx.fillStyle = NAVY
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.font = "900 25px Arial, sans-serif"
  ctx.fillText("SMA NEGERI 1", W / 2 + 2, 42)
  ctx.fillText("BANTARUJEG", W / 2 + 2, 68)

  ctx.fillStyle = "#1f3a50"
  ctx.font = "500 9.5px Arial, sans-serif"
  ctx.fillText("Jln. Siliwangi No. 119 Bantarujeg Majalengka", W / 2 + 2, 87)
  ctx.fillText("45464", W / 2 + 2, 99)

  const logoKiri = await loadImage("/logo-jabar.png")
  if (logoKiri) ctx.drawImage(logoKiri, 17, 19, 57, 61)
  const logoKanan = await loadImage("/logo-sma.png")
  if (logoKanan) ctx.drawImage(logoKanan, W - 16 - 57, 19, 57, 61)

  // ── Ornamen zigzag emas + navy
  const zigzag = (y: number, h: number, color: string) => {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-20, y + h * 0.3)
    ctx.lineTo(W / 2, y)
    ctx.lineTo(W + 20, y + h * 0.48)
    ctx.lineTo(W + 20, y + h)
    ctx.lineTo(W / 2, y + h * 0.55)
    ctx.lineTo(-20, y + h * 0.8)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
  }
  zigzag(106, 18, GOLD)
  zigzag(107, 14, DEEP)

  // ── Latar kartu (foto background + lapisan putih)
  if (bg) {
    const bgH = H - 113
    const scalePct = 550 / 100
    const drawW = W * scalePct
    const drawH = bgH * scalePct
    const posX = (W - drawW) * (52 / 100)
    const posY = (bgH - drawH) * (44 / 100)
    ctx.drawImage(bg, posX, 113 + posY, drawW, drawH)
  }
  ctx.fillStyle = "#c6c5c1"
  ctx.globalAlpha = 0.35
  ctx.fillRect(0, 113, W, H - 113)
  ctx.globalAlpha = 1

  const whiteGrad = ctx.createLinearGradient(0, 113, 0, 113 + 260)
  whiteGrad.addColorStop(0, "rgba(255,255,255,0.72)")
  whiteGrad.addColorStop(0.35, "rgba(255,255,255,0.28)")
  whiteGrad.addColorStop(1, "rgba(255,255,255,0.25)")
  ctx.fillStyle = whiteGrad
  ctx.fillRect(0, 113, W, H - 113)

  // ── Judul
  ctx.save()
  ctx.translate(W / 2, 142)
  ctx.transform(1, 0, -0.0875, 1, 0, 0) // skew(-5deg)
  ctx.fillStyle = "#042f44"
  ctx.font = "italic 900 25px Arial, sans-serif"
  ctx.textAlign = "center"
  ctx.fillText("KARTU PELAJAR", 0, 0)
  ctx.restore()

  // ── Foto siswa (bingkai putih + latar merah)
  const photoX = W / 2 - 132 / 2
  const photoY = 168
  const photoW = 132
  const photoH = 198
  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.12)"
  ctx.shadowBlur = 5
  ctx.shadowOffsetY = 2
  ctx.fillStyle = "#ffffff"
  roundRect(ctx, photoX, photoY, photoW, photoH, 11)
  ctx.fill()
  ctx.restore()

  const innerX = photoX + 3
  const innerY = photoY + 3
  const innerW = photoW - 6
  const innerH = photoH - 6
  ctx.save()
  roundRect(ctx, innerX, innerY, innerW, innerH, 8)
  ctx.clip()
  ctx.fillStyle = "#b90020"
  ctx.fillRect(innerX, innerY, innerW, innerH)
  if (photo) {
    drawCoverTop(ctx, photo, innerX, innerY, innerW, innerH)
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.8)"
    ctx.font = "600 8px Arial, sans-serif"
    ctx.textAlign = "center"
    ctx.fillText("FOTO", innerX + innerW / 2, innerY + innerH / 2)
  }
  ctx.restore()

  // ── Panel informasi
  const panelTop = 374
  const panelBottom = 42
  const panelH = H - panelBottom - panelTop
  const panelGrad = ctx.createLinearGradient(0, panelTop, W, panelTop + panelH)
  panelGrad.addColorStop(0, NAVY)
  panelGrad.addColorStop(0.38, DEEP)
  panelGrad.addColorStop(1, STEEL)
  ctx.fillStyle = panelGrad
  ctx.fillRect(0, panelTop, W, panelH)

  const goldGrad = ctx.createLinearGradient(0, 0, W, 0)
  goldGrad.addColorStop(0, GOLD_DARK)
  goldGrad.addColorStop(0.5, GOLD)
  goldGrad.addColorStop(1, GOLD_DARK)
  ctx.fillStyle = goldGrad
  ctx.fillRect(0, panelTop, W, 3)

  const rows: [string, string][] = [
    ["NAMA", dash(data.name).toUpperCase()],
    ["NIS/NISN", `${dash(data.nis)}/${dash(data.nisn)}`],
    ["TTL", formatTtl(data.dob, data.pob).toUpperCase()],
    ["KELAS", dash(data.classroom_name).toUpperCase()],
    ["AGAMA", dash(data.agama).toUpperCase()],
    ["JENIS KELAMIN", genderLabel(data.gender).toUpperCase()],
    ["NO TELEPON", dash(data.phone).toUpperCase()],
    ["ALAMAT", dash(data.address).toUpperCase()],
  ]

  let y = panelTop + 18
  for (const [label, value] of rows) {
    ctx.textAlign = "left"
    ctx.fillStyle = "rgba(255,255,255,0.9)"
    ctx.font = "500 13.5px Arial, sans-serif"
    ctx.fillText(label, 20, y)

    ctx.fillStyle = "rgba(255,255,255,0.9)"
    ctx.fillText(":", 20 + 116, y)

    ctx.fillStyle = "#ffffff"
    ctx.font = `${label === "NAMA" ? "700" : "600"} 13.5px Arial, sans-serif`

    // Potong nilai agar tidak melewati tepi kanan
    const maxWidth = W - (20 + 126) - 20
    let text = value
    while (ctx.measureText(text).width > maxWidth && text.length > 3) {
      text = text.slice(0, -2)
    }
    if (text !== value) text = `${text.trimEnd()}…`
    ctx.fillText(text, 20 + 126, y)

    y += 20
  }

  // ── Ornamen bawah
  const bottomGrad = ctx.createLinearGradient(0, 0, W, 0)
  bottomGrad.addColorStop(0, DEEP)
  bottomGrad.addColorStop(1, NAVY)
  ctx.fillStyle = bottomGrad
  ctx.fillRect(0, H - panelBottom, W, panelBottom)
  ctx.fillStyle = goldGrad
  ctx.fillRect(0, H - panelBottom, W, 3)

  // ── QR code kiri bawah
  const qrX = 9
  const qrY = H - 10 - 108
  const qrW = 102
  const qrH = 108
  ctx.save()
  ctx.fillStyle = GOLD_DARK
  roundRect(ctx, qrX, qrY, qrW, qrH, 19)
  ctx.fill()
  ctx.fillStyle = "#ffffff"
  roundRect(ctx, qrX + 4, qrY + 4, qrW - 8, qrH - 8, 13)
  ctx.fill()
  ctx.restore()
  if (qr) {
    ctx.save()
    roundRect(ctx, qrX + 6, qrY + 6, qrW - 12, qrH - 12, 13)
    ctx.clip()
    ctx.drawImage(qr, qrX + 6, qrY + 6, qrW - 12, qrH - 12)
    ctx.restore()
  }

  return canvas.toDataURL("image/png")
}
