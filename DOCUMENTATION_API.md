# Dokumentasi API Portal Siswa - Rekapin

Dokumen ini berisi spesifikasi API yang digunakan pada aplikasi portal siswa (`http://localhost:3000/`) mulai dari halaman Login, Menu Beranda, Menu Riwayat, Menu Point, Menu Profile, hingga Menu Kelas (khusus Ketua Kelas).

Semua API dikembangkan menggunakan Next.js Route Handlers (`app/api/`) dengan basis data PostgreSQL.

---

## Daftar Isi
1. [Autentikasi & Inisialisasi](#1-autentikasi--inisialisasi)
   - [POST /api/student-login](#post-apistudent-login)
2. [Menu Beranda (Home)](#2-menu-beranda-home)
   - [POST /api/student-attendance](#post-apistudent-attendance)
3. [Menu Riwayat (History)](#3-menu-riwayat-history)
   - [GET /api/student-history](#get-apistudent-history)
4. [Menu Point (Poin)](#4-menu-point-poin)
   - [GET /api/reports/student-detail](#get-apireportsstudent-detail)
5. [Menu Profile (Profil)](#5-menu-profile-profil)
6. [Menu Kelas (Khusus Ketua Kelas)](#6-menu-kelas-khusus-ketua-kelas)
   - [GET /api/student-captain](#get-apistudent-captain)
   - [POST /api/student-captain-attendance](#post-apistudent-captain-attendance)

---

## 1. Autentikasi & Inisialisasi

### `POST /api/student-login`
Digunakan untuk melakukan autentikasi siswa menggunakan NISN (Nomor Induk Siswa Nasional). API ini juga mengembalikan seluruh data awal yang dibutuhkan untuk inisialisasi aplikasi (data profil, absensi hari ini, ringkasan bulanan, pengaturan GPS/waktu, dan informasi hari libur).

* **URL:** `/api/student-login`
* **Method:** `POST`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "nis": "1234567890"
  }
  ```

* **Response (200 OK):**
  ```json
  {
    "student": {
      "id": 12,
      "name": "Deni Ikbal",
      "nis": "1234567890",
      "photo": "https://example.com/photo.jpg", // atau null jika belum diunggah
      "classroom_id": 2,
      "is_chief": false,
      "classroom": "XI RPL 1",
      "homeroom": "Budi Santoso, S.Pd."
    },
    "today": "2026-05-23",
    "attendance": {
      "id": 450,
      "status": "Hadir",
      "date": "2026-05-23T07:15:00.000Z",
      "late_minutes": 0,
      "latitude": "-6.812345",
      "longitude": "108.123456",
      "attendance_time": "07:15",
      "created_at": "2026-05-23T00:15:00.000Z",
      "updated_at": "2026-05-23T00:15:00.000Z"
    }, // atau null jika belum melakukan absensi hari ini
    "summary": {
      "hadir": 18,
      "sakit": 1,
      "izin": 0,
      "alfa": 0
    },
    "settings": {
      "id": 1,
      "latitude": "-6.812400",
      "longitude": "108.123500",
      "radius": 100, // dalam satuan meter
      "is_gps_active": true,
      "start_time": "06:30:00",
      "end_time": "15:00:00",
      "deadline_time": "07:15:00",
      "is_holiday_block_enabled": true
    }, // atau null jika pengaturan belum diatur
    "holiday": {
      "isHoliday": false,
      "isWeekend": false,
      "name": null,
      "date": "2026-05-23"
    }
  }
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "NIS wajib diisi"
  }
  ```

* **Response (404 Not Found):**
  ```json
  {
    "error": "NIS tidak ditemukan atau siswa tidak aktif"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Gagal memuat data siswa"
  }
  ```

---

## 2. Menu Beranda (Home)

Menu beranda menampilkan ringkasan informasi harian dan status absensi siswa. Siswa dapat melakukan absensi mandiri melalui menu ini.

### `POST /api/student-attendance`
Digunakan oleh siswa untuk melakukan absensi (Check-in) mandiri dengan melampirkan data koordinat GPS saat ini.

* **URL:** `/api/student-attendance`
* **Method:** `POST`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "student_id": 12,
    "latitude": -6.812345,
    "longitude": 108.123456
  }
  ```

* **Logika Validasi Back-end:**
  1. **Status Siswa:** Memeriksa apakah siswa aktif dan terdaftar.
  2. **Hari Libur:** Memeriksa apakah hari ini libur/akhir pekan (jika fitur `is_holiday_block_enabled` aktif di pengaturan).
  3. **Verifikasi GPS:** Jika pengaturan sekolah mengaktifkan verifikasi lokasi (`is_gps_active` bernilai `true`), jarak antara lokasi siswa dan koordinat sekolah akan dihitung menggunakan rumus *Haversine*. Jika jarak melebihi `radius` (misal 100 meter), permintaan ditolak.
  4. **Keterlambatan (`late_minutes`):** Menghitung selisih waktu saat ini di Jakarta dengan batas waktu absen (`deadline_time`). Jika lewat, keterlambatan dihitung dalam satuan menit.
  5. **Pencatatan database:** Jika siswa sudah pernah absen hari ini, status dan datanya akan di-update. Jika belum, data absensi baru dimasukkan ke database dengan status `'hadir'`.

* **Response (200 OK):**
  ```json
  {
    "attendance": {
      "id": 450,
      "status": "hadir",
      "date": "2026-05-23T00:15:00.000Z",
      "late_minutes": 0,
      "latitude": "-6.812345",
      "longitude": "108.123456",
      "created_at": "2026-05-23T00:15:00.000Z",
      "updated_at": "2026-05-23T00:15:00.000Z",
      "attendance_time": "07:15"
    },
    "distance": 8, // jarak dalam meter dari koordinat sekolah
    "today": "2026-05-23"
  }
  ```

* **Response (400 Bad Request):**
  * *Jika GPS tidak aktif/diberikan:*
    ```json
    { "error": "Lokasi GPS wajib diizinkan sebelum absen" }
    ```
  * *Jika hari libur dan blokade libur aktif:*
    ```json
    {
      "error": "Nikmati Hari Libur: Hari Raya Waisak. Absensi hari ini dinonaktifkan.",
      "holiday": { "isHoliday": true, "isWeekend": false, "name": "Hari Raya Waisak", "date": "2026-05-23" }
    }
    ```
  * *Jika berada di luar radius sekolah:*
    ```json
    { "error": "Lokasi Anda di luar radius sekolah (150 m dari titik sekolah)" }
    ```

* **Response (404 Not Found):**
  ```json
  {
    "error": "Siswa tidak ditemukan atau tidak aktif"
  }
  ```

---

## 3. Menu Riwayat (History)

Menampilkan seluruh log absensi siswa pada bulan tertentu secara historis.

### `GET /api/student-history`
Digunakan untuk memuat riwayat kehadiran siswa pada bulan tertentu.

* **URL:** `/api/student-history`
* **Method:** `GET`
* **Query Parameters:**
  * `student_id` (Wajib): ID unik dari siswa.
  * `month` (Opsional): Bulan dalam format `YYYY-MM`. Jika kosong, sistem otomatis menggunakan bulan berjalan saat ini di zona waktu Jakarta.

* **Contoh Request:** `/api/student-history?student_id=12&month=2026-05`

* **Response (200 OK):**
  ```json
  {
    "month": "2026-05",
    "summary": {
      "hadir": 18,
      "sakit": 1,
      "izin": 0,
      "alfa": 0
    },
    "history": [
      {
        "id": 450,
        "status": "Hadir",
        "date": "2026-05-23",
        "late_minutes": 0,
        "attendance_time": "07:15",
        "created_at": "2026-05-23T00:15:00.000Z",
        "updated_at": "2026-05-23T00:15:00.000Z"
      },
      {
        "id": 412,
        "status": "Sakit",
        "date": "2026-05-22",
        "late_minutes": null,
        "attendance_time": "00:00", // Default jika absensi diinput manual oleh guru
        "created_at": "2026-05-22T02:00:00.000Z",
        "updated_at": "2026-05-22T02:00:00.000Z"
      }
    ]
  }
  ```

* **Response (400 Bad Request):**
  ```json
  { "error": "ID siswa tidak valid" }
  ```
  atau:
  ```json
  { "error": "Format bulan tidak valid" }
  ```

---

## 4. Menu Point (Poin)

Menampilkan detail data pelanggaran (poin negatif) dan reward/penghargaan (poin positif) yang didapatkan oleh siswa.

### `GET /api/reports/student-detail`
Mengambil rekapitulasi poin pelanggaran dan reward dari siswa bersangkutan.

* **URL:** `/api/reports/student-detail`
* **Method:** `GET`
* **Query Parameters:**
  * `student_id` (Wajib): ID unik dari siswa.

* **Contoh Request:** `/api/reports/student-detail?student_id=12`

* **Response (200 OK):**
  ```json
  {
    "student": {
      "id": 12,
      "name": "Deni Ikbal",
      "nis": "1234567890",
      "className": "XI RPL 1"
    },
    "violations": [
      {
        "id": 8,
        "name": "Terlambat masuk sekolah",
        "points": 5,
        "date": "2026-05-18T17:00:00.000Z"
      },
      {
        "id": 15,
        "name": "Rambut gondrong / tidak rapi",
        "points": 10,
        "date": "2026-05-20T17:00:00.000Z"
      }
    ],
    "rewards": [
      {
        "id": 3,
        "name": "Memenangkan juara 1 lomba kebersihan",
        "points": 15,
        "date": "2026-05-22T17:00:00.000Z"
      }
    ]
  }
  ```

* **Kalkulasi di Sisi Client (Frontend):**
  * **Total Poin:** `Total Poin Pelanggaran - Total Poin Reward`
    * Contoh di atas: `(5 + 10) - 15 = 0` (Seimbang).
    * Jika poin total > 0, status siswa dilabeli "Perlu diperbaiki" (berwarna merah).
    * Jika poin total < 0, status siswa dilabeli "Kerja bagus!" (berwarna hijau).

* **Response (400 Bad Request):**
  ```json
  { "error": "ID siswa tidak valid" }
  ```

* **Response (404 Not Found):**
  ```json
  { "error": "Siswa tidak ditemukan" }
  ```

---

## 5. Menu Profile (Profil)

Menu profil menampilkan kartu identitas digital siswa dan akumulasi data kehadiran.

* **Koneksi API:**
  Menu ini **tidak memanggil endpoint API baru** saat dibuka. Sebagai gantinya, ia menggunakan objek state `portal` yang didapatkan dari pemanggilan awal API `POST /api/student-login`.
  
* **Data yang Ditampilkan:**
  * **Profil Siswa:** Nama Lengkap, NISN, Foto (jika ada), Kelas, dan Status Organisasi (misal: "Ketua Kelas" jika `student.is_chief` bernilai `true`).
  * **Statistik Kehadiran:**
    * Persentase Kehadiran bulanan: Diambil dari kalkulasi:
      $$\text{Rate} = \left( \frac{\text{Hadir}}{\text{Hadir} + \text{Sakit} + \text{Izin} + \text{Alfa}} \right) \times 100\%$$
    * Total Hari Hadir: `portal.summary.hadir`
    * Total Hari Alfa: `portal.summary.alfa`
  * **Data Diri Lengkap:** Menampilkan tabel/detail yang bersumber dari objek `student` dan `homeroom` (Wali kelas).

* **Fitur Logout:**
  Ketika siswa menekan tombol "Keluar", client-side script akan menghapus *item* NISN dari `localStorage` dengan kunci `"rekapin-student-nis"` dan mengembalikan seluruh state di memori ke nilai awal (kembali ke halaman login).

---

## 6. Menu Kelas (Khusus Ketua Kelas)

Menu ini hanya ditampilkan di navigasi bawah apabila atribut `is_chief` milik siswa bernilai `true`. Menu ini memungkinkan ketua kelas memantau dan merekap kehadiran teman sekelasnya.

### `GET /api/student-captain`
Mengambil daftar seluruh siswa di kelas yang dipimpin beserta status absensi harian mereka pada tanggal tertentu.

* **URL:** `/api/student-captain`
* **Method:** `GET`
* **Query Parameters:**
  * `student_id` (Wajib): ID unik dari ketua kelas.
  * `date` (Opsional): Tanggal rekap dalam format `YYYY-MM-DD`. Default menggunakan tanggal hari ini (Jakarta).

* **Contoh Request:** `/api/student-captain?student_id=12&date=2026-05-23`

* **Response (200 OK):**
  ```json
  {
    "classmates": [
      {
        "id": 15,
        "name": "Aditya Pratama",
        "nis": "1234567891",
        "attendance_status": "Hadir",
        "attendance_time": "06:55"
      },
      {
        "id": 22,
        "name": "Citra Lestari",
        "nis": "1234567892",
        "attendance_status": null, // Belum melakukan absensi
        "attendance_time": null
      }
    ],
    "date": "2026-05-23"
  }
  ```

---

### `POST /api/student-captain-attendance`
Digunakan oleh ketua kelas untuk mengisi atau memperbarui kehadiran teman sekelasnya secara massal (batch upload).

* **URL:** `/api/student-captain-attendance`
* **Method:** `POST`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "captain_id": 12,
    "date": "2026-05-23",
    "entries": [
      {
        "student_id": 22,
        "status": "sakit" // Pilihan status: "hadir", "sakit", "izin", "alfa"
      },
      {
        "student_id": 15,
        "status": "hadir"
      }
    ]
  }
  ```

* **Response (200 OK):**
  ```json
  {
    "success": true,
    "count": 2 // Jumlah data kehadiran yang berhasil disimpan/diperbarui
  }
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "captain_id dan entries wajib diisi"
  }
  ```

* **Response (403 Forbidden):**
  ```json
  {
    "error": "Anda bukan ketua kelas"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Gagal menyimpan absensi"
  }
  ```
