# 🕒 Panduan Setting Cronjob Laporan Harian WhatsApp

Dokumen ini menjelaskan cara mengatur **pengiriman otomatis laporan absensi harian** ke WhatsApp setiap wali kelas menggunakan **cron-job.org** (gratis).

---

## 📌 Apa Itu Cronjob?

Cronjob adalah penjadwal tugas otomatis. Dengan ini, laporan absensi harian akan **otomatis terkirim** ke WhatsApp setiap wali kelas pada jam yang ditentukan — tanpa perlu klik tombol manual setiap hari.

---

## 🧩 Prasyarat

Sebelum setting cronjob, pastikan hal-hal berikut sudah siap:

### 1. Aplikasi sudah di-deploy ✅
Cronjob membutuhkan URL publik. Aplikasi harus sudah live di server atau hosting Anda.

### 2. Nomor WA Wali Kelas sudah terisi ✅
Buka halaman **Data Master → Kelas**, pastikan setiap kelas punya **WhatsApp Wali Kelas** yang terisi.

> **Contoh:** `6281234567890` (bukan ID grup `xxx@g.us`)

### 3. WhatsApp Gateway sudah terkonfigurasi ✅
Buka **WhatsApp Configuration** → tab **API Connection**, pastikan:
- Endpoint URL terisi
- Device ID terisi
- Username & Password terisi

### 4. Otomasi diaktifkan ✅
Buka **WhatsApp Configuration** → tab **Automation**:
- Toggle **Status Otomasi** → **AKTIF** (posisi ON/hijau)
- Set **Waktu Kirim** sesuai jam yang diinginkan (misal `06:00`)

---

## 🛠️ Langkah-Langkah di cron-job.org

### Langkah 1: Daftar Akun

1. Buka https://cron-job.org
2. Klik **Sign Up** (daftar gratis)
3. Masukkan email dan password
4. Verifikasi email (cek inbox/spam)

### Langkah 2: Buat Cronjob Baru

1. Login ke cron-job.org
2. Klik tombol **+ Create Cronjob** (atau **New Cronjob**)

### Langkah 3: Isi Konfigurasi

| Field | Isi |
|-------|-----|
| **Title** | `Laporan Absensi Harian` (atau terserah) |
| **URL** | `https://nama-domain.com/api/cron/daily-report?key=rahasia123` |
| **Execution schedule** | Pilih **Every day at** lalu set jam |
| **Time zone** | Pilih **Asia/Jakarta (UTC+7)** |

> **⚠️ PENTING:** Ganti `rahasia123` dengan key yang sama persis seperti di file `.env` (`CRON_SECRET_KEY`).
>
> Untuk tahu URL persisnya, buka halaman **WhatsApp Configuration** → tab **Automation** → lihat bagian **Cron Job URL**.

### Langkah 4: Atur Jam Pengiriman

Saran waktu kirim:

| Jam | Keterangan |
|-----|------------|
| `06:00` | Pagi sebelum jam sekolah dimulai |
| `07:00` | Setelah bel masuk |
| `16:00` | Sore setelah jam sekolah selesai |

☝️ **Gunakan WIB (Asia/Jakarta)** karena data absensi menggunakan zona waktu Indonesia.

### Langkah 5: Simpan

Klik **Create / Save**. Cronjob siap berjalan!

---

## 🔍 Cara Test (Sebelum Cron Aktif)

Pengin test dulu tanpa nunggu jam jadwal? Bisa panggil manual:

**Via browser:**
```
https://nama-domain.com/api/cron/daily-report?key=rahasia123
```

**Via terminal (curl):**
```bash
curl "https://nama-domain.com/api/cron/daily-report?key=rahasia123"
```

### Response sukses (contoh):
```json
{
  "success": true,
  "date": "2026-07-06",
  "total_classrooms": 25,
  "is_automation_active": true,
  "sent": [
    { "classroom": "X 1", "count": 32 },
    { "classroom": "X 2", "count": 30 }
  ],
  "skipped": []
}
```

### Response otomasi mati:
```json
{
  "success": false,
  "error": "Otomasi laporan harian sedang nonaktif"
}
```

---

## ❌ Troubleshooting

| Masalah | Solusi |
|---------|--------|
| **Response 401** | `CRON_SECRET_KEY` di `.env` tidak cocok dengan `?key=` di URL |
| **Tidak ada laporan terkirim** | Cek apakah **Status Otomasi** sudah ON, dan nomor WA wali kelas sudah terisi |
| **Gagal kirim WA** | Cek konfigurasi gateway di tab **API Connection** dan klik **Test Sekarang** |
| **Cron tidak jalan** | Pastikan cron-job.org statusnya **Active** (bukan Paused) |

---

## 🔐 Keamanan

- **CRON_SECRET_KEY** di `.env` berfungsi sebagai pengaman — jangan bagikan URL cron ke sembarang orang
- Ganti `rahasia123` dengan kata sandi yang lebih kuat (contoh: `L4p0r4nH4r14n!2026`)
- Cron-job.org menggunakan HTTPS, jadi data terenkripsi

---

## 📁 File Terkait di Project

| File | Fungsi |
|------|--------|
| `app/api/cron/daily-report/route.ts` | Endpoint cron yang dipanggil penjadwal |
| `app/api/attendance/daily-report/route.ts` | Endpoint untuk kirim manual (dari tombol di halaman) |
| `app/dashboard/whatsapp-settings/page.tsx` | Halaman konfigurasi WhatsApp & Automation |
| `lib/server/whatsapp.ts` | Library pengiriman pesan WhatsApp |

---

---

## ⏰ Cronjob Pengingat Kelas Belum Absen

Selain laporan harian, ada cronjob **pengingat otomatis** yang berjalan setiap jam untuk mengecek kelas yang belum menginput presensi.

### Endpoint

| Item | Detail |
|------|--------|
| **Title** | `Pengingat Absensi (Setiap Jam)` |
| **URL** | `https://nama-domain.com/api/cron/remind-missing?key=rahasia123` |
| **Execution schedule** | **Every hour** at minute `0` |
| **Time zone** | **Asia/Jakarta (UTC+7)** |

### Cara Kerja

1. Cronjob dipanggil **setiap jam**
2. Sistem mengecek kelas mana yang **belum lengkap** presensinya untuk hari ini
3. Jika ada kelas yang belum absen → kirim pengingat ke grup WhatsApp tujuan
4. Jika **semua kelas sudah absen** → tidak ada pesan dikirim (otomatis berhenti)

### Target Pengiriman

Pesan dikirim ke (prioritas):
1. **Environment variable** `CRON_REMIND_GROUP` (jika diisi)
2. **Nomor Target Test** dari pengaturan WhatsApp
3. Grup bawaan aplikasi

### Test Manual

Via browser:
```
https://nama-domain.com/api/cron/remind-missing?key=rahasia123
```

Via curl:
```bash
curl "https://nama-domain.com/api/cron/remind-missing?key=rahasia123"
```

### Response jika ada kelas belum absen:
```json
{
  "success": true,
  "date": "2026-07-06",
  "total_missing_classes": 3,
  "total_missing_students": 15
}
```

### Response jika semua sudah absen:
```json
{
  "success": true,
  "date": "2026-07-06",
  "total_missing_classes": 0,
  "total_missing_students": 0,
  "message": "Semua kelas sudah absen, tidak ada pengingat dikirim"
}
```

---

> **Catatan:** Dokumen ini dibuat pada 6 Juli 2026. Setting cronjob bisa dilakukan kapan saja setelah liburan selesai dan aplikasi sudah di-deploy. 😊
