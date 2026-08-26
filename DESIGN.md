# DESIGN.md — Rekapin

> Arah desain untuk aplikasi Rekapin (portal siswa + portal guru).
> File ini dibaca oleh AI assistant sebagai "design direction".
> Aturan filter: lihat `antislop.md` di skill core (Hermes global).

## Identitas

- **Produk**: Rekapin (sistem absensi + catatan poin pelanggaran & reward siswa)
- **Sekolah**: SMAN 1 Bantarujeg
- **Pengguna**: 1.500 siswa (mobile-first), ~63 guru (web dashboard), 7 admin
- **Sudah live**: https://rekapin.sman1bantarujeg.sch.id

## Personality

- **Tegas, langsung, tanpa basa-basi**: sesuai gaya komunikasi Pak Deni (bahasa Indonesia, pilihan kata singkat, no fluff)
- **Terstruktur, tidak ramai**: data banyak, tapi UI tenang
- **Bersahaja**: ini aplikasi internal sekolah, bukan startup B2B. Tidak perlu terlihat "wah"
- **Ramah untuk guru yang gaptek**: setiap aksi punya label jelas, tidak ada jargon teknis

## Palette

| Token | Light | Dark | Penggunaan |
|---|---|---|---|
| `--primary` | `#1e3a8a` (biru dongker) | `#7ea6f0` | Tombol utama, link, brand |
| `--attendance-present` | `#10b981` (teal) | sama | Status Hadir |
| `--attendance-sick` | `#f59e0b` (amber) | sama | Status Sakit |
| `--attendance-permission` | `#3b82f6` (biru) | sama | Status Izin |
| `--attendance-absent` | `#ef4444` (merah) | sama | Status Alfa |
| `--background` | putih | gelap | Halaman |
| `--card` | putih | abu gelap | Kartu |
| `--muted` | abu sangat muda | abu gelap | Strip info sekunder |

**Aturan palet (R-29)**: 2-3 core colors (`primary` + `background` + `muted`) + 1 set warna status (4 tone di atas adalah fungsional, bukan dekoratif).

**Yang DILARANG** (sesuai preferensi Pak Deni):
- Gradien (linear-gradient, bg-gradient-*) — hanya boleh sebagai "1 deliberate accent" jika ada hierarchy reason
- Violet, ungu, pink — di luar status
- Glow pada button/card/badge bersamaan
- Glassmorphism pada >1 elemen

## Typography

- **Sans-serif utama**: Inter (default Next.js, readable, tidak kontroversial)
- **Mono utility**: JetBrains Mono — dipakai untuk: NIS, NIP, tanggal, waktu, ID teknis, statistik numerik
- **Ukuran tipografi**:
  - Display: 19px / 700 (nama, judul utama)
  - Title: 15-17px / 600-700
  - Body: 13-14px / 500
  - Caption: 11-11.5px / 500-600
  - Mono caption: 11px / 600

**Aturan tipografi (R-06)**: tidak ada uppercase tracking-lebar (`HOW IT WORKS` style), tidak ada monospace besar untuk estetika "terminal". Mono hanya untuk **data numerik/identitas** (NIS, NIP, waktu).

## Spacing

| Token | px | Penggunaan |
|---|---|---|
| `gap-1.5` | 6 | Antar item kompak (chip, list) |
| `gap-2.5` | 10 | Section dalam kartu |
| `gap-3.5` | 14 | Antar section kartu |
| `p-2.5` | 10 | Padding kartu kompak |
| `p-3.5` | 14 | Padding kartu utama |

**Aturan spacing (R-05)**: BUKAN uniform — variasikan sesuai hierarki. Header lebih lapang, list lebih rapat. RHYTHM: 2 (balanced).

## Border & Radius

- **Border**: 1px solid `--border` (default). Primary action pakai `border-primary`.
- **Radius**:
  - `rounded-md` (6px): button, input, badge
  - `rounded-lg` (8px): kartu standar
  - `rounded-xl` (12px): kartu utama, modal
  - `rounded-full`: avatar, status pill, dot

**Aturan radius (R-11)**: tidak semua pill. Avatar + pill OK. Tombol, input, kartu: rounded-md/lg. Bukan pill-shape.

## Shadow

- **Kecil**: `shadow-sm` untuk kartu standar
- **Sedang**: `shadow-md` untuk kartu utama (modal, dialog, sheet)
- **Tidak ada**: untuk tombol, badge, chip, link

**Aturan shadow (R-12)**: shadow sebagai elevation marker, bukan dekorasi. Kartu yang "di atas" halaman boleh shadow. Elemen yang inline (button, chip) tidak perlu shadow.

## Iconography

- **Library**: Lucide React (sudah dipakai di Rekapin)
- **Ukuran default**: `size-4` (16px) untuk inline, `size-5` (20px) untuk header
- **Penggunaan**: Ikon harus relevan dengan konten (R-04). Pak Deni TIDAK SUKA emoji.

**Icon yang sesuai konteks Rekapin** (boleh, ada reason):
- `CameraIcon` — upload foto
- `CalendarDaysIcon` — pilih tanggal
- `CheckCircle2Icon` — status hadir, save success
- `AlertTriangleIcon` — status sakit
- `FileSignatureIcon` — tanda tangan / perjanjian
- `UsersIcon` — kelas / siswa
- `LogOutIcon` — keluar akun
- `AwardIcon` — reward
- `ShieldAlertIcon` — pelanggaran

**Icon yang DILARANG untuk konten (R-04)**:
- Sparkle, Star, Magic, Lightning, Diamond, Cube, Robot, Orb — tidak ada di Rekapin, harusnya tidak pernah muncul

## CTA & Tombol

- **Primary**: `<button class="a-btn">` — solid bg primary, text putih, label aksi spesifik
- **Secondary**: outline, label aksi
- **Tertiary / link**: text primary, underline-on-hover
- **Destructive**: bg destructive/10, text destructive, border destructive/30

**Aturan CTA (R-15)**: BUKAN "Get Started" / "Learn More" / "Explore". Harus spesifik:
- "Simpan Absen"
- "Tandai Hadir"
- "Kirim ke Orang Tua"
- "Buka Riwayat"

## Komponen standar

- **Kartu**: `a-card` (border 1px, radius xl, padding 2.5-3.5, bg card)
- **Tombol utama**: `a-btn` (bg primary, text putih, rounded-md, font-bold)
- **Chip / filter pill**: `a-chip` (rounded-full, border, hover bg-muted)
- **Status pill**: rounded-full, border tinted 35%, bg tinted 8%, dot di awal, uppercase tracking-wider
- **Section label**: `a-lbl` (text-[11px] font-semibold uppercase tracking-wider text-muted-foreground)
- **Empty state**: ilustrasi inline (Lucide) + judul + deskripsi + CTA (kalau ada)
- **Loading**: skeleton baris, bukan spinner full-page
- **Error**: card destructive border + icon + judul + aksi

## Toast

- **Library**: Sonner (sudah ter-install)
- **Style**: top-center, bukan bottom
- **Warna**: default + destructive (merah)
- **Copy**: singkat, spesifik. "Absen tersimpan" bukan "Absen telah berhasil disimpan!"

## Mobile

- **Breakpoint**: max-width 430px (mobile-first), md: untuk tablet+
- **Tap target**: minimum 44px tinggi untuk semua button
- **Bottom nav**: 5 tab, fixed, di atas safe-area inset
- **Scroll**: native, no horizontal scroll pada konten utama
- **Input**: type="tel" untuk NIS, type="number" untuk angka

## Yang TIDAK dipakai (slop dihindari)

- ❌ Background gradient full-page
- ❌ Glow effect di button + card + badge bersamaan
- ❌ Glassmorphism di navbar
- ❌ Pill-shape untuk SEMUA elemen
- ❌ Uppercase tracking-lebar untuk label
- ❌ "Trusted by", "10K+ Users", "99.9% Uptime"
- ❌ Emoji 🚀💡✅ di heading/CTA
- ❌ Template "How It Works" 3-step dengan icon bulat
- ❌ Capsule badge "AI Powered" / "Beta" / "New"

## Dials

- **ENERGY**: 1 (Calm) — Gaya Linear/GOV.UK, tidak agresif
- **RHYTHM**: 2 (Balanced) — section bervariasi, tidak monoton
- **MOTION**: 1 (Hover only) — animasi minimal, transisi 150-200ms pada hover

## Copywriting

- **Bahasa**: Indonesia, singkat, jelas
- **Nada**: Ajakan langsung, no basa-basi
- **Hindari**: "Silakan", "Mohon", "Terima kasih telah...", "Jangan ragu untuk..."
- **Pakai**: "Buka", "Kirim", "Simpan", "Tandai", "Lihat"
- **Tidak pakai em dash** (R-02). Pakai koma, titik dua, atau kurung.
