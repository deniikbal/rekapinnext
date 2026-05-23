# Dokumentasi API Portal Guru - Rekapin

Dokumen ini berisi spesifikasi lengkap API yang digunakan pada aplikasi portal guru (`http://localhost:3000/guru`) mulai dari halaman Login, Menu Beranda (Absensi Kelas), Menu Rekap Absensi, Menu Poin (Pelanggaran & Reward), hingga Menu Profile.

Semua API dikembangkan menggunakan Next.js Route Handlers (`app/api/`) dengan basis data PostgreSQL.

---

## Daftar Isi
1. [Autentikasi & Inisialisasi](#1-autentikasi--inisialisasi)
   - [POST /api/guru-login](#post-apiguru-login)
2. [Menu Beranda (Absensi Kelas)](#2-menu-beranda-absensi-kelas)
   - [GET /api/guru-attendance](#get-apiguru-attendance)
   - [POST /api/guru-attendance](#post-apiguru-attendance)
3. [Menu Rekap Absensi](#3-menu-rekap-absensi)
   - [GET /api/guru-rekap](#get-apiguru-rekap)
4. [Menu Rekap Poin (Pelanggaran & Reward)](#4-menu-rekap-poin-pelanggaran--reward)
   - [GET /api/reports/points](#get-apireportspoints)
   - [GET /api/reports/student-detail](#get-apireportsstudent-detail)
5. [Menu Profile (Profil Guru)](#5-menu-profile-profil-guru)

---

## 1. Autentikasi & Inisialisasi

### `POST /api/guru-login`
Digunakan untuk melakukan autentikasi guru menggunakan NIP (Nomor Induk Pegawai). API ini juga mengembalikan data profil guru beserta informasi kelas yang diampu (wali kelas).

* **URL:** `/api/guru-login`
* **Method:** `POST`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "nip": "198706152010011002"
  }
  ```

* **Response (200 OK):**
  ```json
  {
    "id": 1,
    "name": "Budi Santoso, S.Pd.",
    "nip": "198706152010011002",
    "classroom_id": 2,
    "classroom_name": "XI RPL 1"
  }
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "NIP wajib diisi"
  }
  ```

* **Response (404 Not Found):**
  ```json
  {
    "error": "NIP tidak ditemukan"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Gagal login"
  }
  ```

---

## 2. Menu Beranda (Absensi Kelas)

Menu beranda menampilkan ringkasan kehadiran hari ini dan daftar siswa di kelas yang diampu oleh guru tersebut. Guru dapat memantau status absensi dan mengubah status absensi siswa secara langsung.

### `GET /api/guru-attendance`
Digunakan untuk mengambil daftar seluruh siswa di kelas yang diampu beserta status absensi harian mereka pada tanggal tertentu.

* **URL:** `/api/guru-attendance`
* **Method:** `GET`
* **Query Parameters:**
  - `classroom_id` (Wajib): ID kelas yang diampu (dari data login).
  - `date` (Opsional): Tanggal absensi dengan format `YYYY-MM-DD`. Jika kosong, otomatis mendeteksi tanggal hari ini di zona waktu Jakarta.

* **Contoh Request:** `/api/guru-attendance?classroom_id=2&date=2026-05-23`

* **Response (200 OK):**
  ```json
  [
    {
      "id": 15,
      "name": "Aditya Pratama",
      "nis": "1234567891",
      "status": "Hadir", // Berisi "Hadir", "Sakit", "Izin", "Alfa", atau null jika belum absen
      "attendance_time": "06:55" // Format "HH:MM" di zona waktu Jakarta, atau null jika belum absen
    },
    {
      "id": 22,
      "name": "Citra Lestari",
      "nis": "1234567892",
      "status": null,
      "attendance_time": null
    }
  ]
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "classroom_id wajib"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Gagal memuat data"
  }
  ```

---

### `POST /api/guru-attendance`
Digunakan oleh guru untuk mengisi, mengubah, atau memperbarui status absensi siswa tertentu pada tanggal tertentu.

* **URL:** `/api/guru-attendance`
* **Method:** `POST`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "student_id": 15,
    "status": "Sakit", // Pilihan status: "Hadir", "Sakit", "Izin", "Alfa"
    "date": "2026-05-23" // Opsional, format YYYY-MM-DD. Default tanggal hari ini (Jakarta).
  }
  ```

* **Logika Backend:**
  1. Memeriksa keberadaan entri absensi siswa pada tanggal tersebut.
  2. Jika sudah ada, backend akan melakukan `UPDATE` pada kolom `status` dan memperbarui `updated_at`.
  3. Jika belum ada, backend akan melakukan `INSERT` data absensi baru dengan timestamp UTC.

* **Response (200 OK):**
  ```json
  {
    "success": true
  }
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "Data tidak lengkap"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Gagal menyimpan"
  }
  ```

---

## 3. Menu Rekap Absensi

Menu Rekap digunakan untuk melihat akumulasi jumlah kehadiran siswa (Hadir, Sakit, Izin, Alfa) dalam rentang tanggal tertentu atau bulan tertentu.

### `GET /api/guru-rekap`
Digunakan untuk menarik data akumulasi absensi seluruh siswa di kelas tersebut.

* **URL:** `/api/guru-rekap`
* **Method:** `GET`
* **Query Parameters:**
  - `classroom_id` (Wajib): ID kelas yang diampu.
  - **Kombinasi Tanggal (Pilih Salah Satu):**
    - `start_date` dan `end_date`: Format `YYYY-MM-DD` (contoh: `start_date=2026-05-01&end_date=2026-05-31`).
    - `month`: Format `YYYY-MM` (contoh: `month=2026-05`, backend otomatis melacak dari tanggal 01 sampai 31).

* **Contoh Request:** `/api/guru-rekap?classroom_id=2&start_date=2026-05-01&end_date=2026-05-23`

* **Response (200 OK):**
  ```json
  [
    {
      "id": 15,
      "name": "Aditya Pratama",
      "nis": "1234567891",
      "hadir": 18,
      "sakit": 1,
      "izin": 0,
      "alfa": 0
    },
    {
      "id": 22,
      "name": "Citra Lestari",
      "nis": "1234567892",
      "hadir": 15,
      "sakit": 0,
      "izin": 2,
      "alfa": 1
    }
  ]
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "classroom_id wajib"
  }
  ```
  atau:
  ```json
  {
    "error": "Range tanggal wajib"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Gagal memuat rekap"
  }
  ```

---

## 4. Menu Rekap Poin (Pelanggaran & Reward)

Menu Poin menampilkan rangkuman poin dari setiap siswa di kelas tersebut. Guru dapat memantau akumulasi poin pelanggaran (poin negatif) dan poin reward (poin positif), serta melihat detail kasus per siswa.

### `GET /api/reports/points`
Digunakan untuk mengambil rangkuman total poin pelanggaran, poin reward, dan saldo poin bersih dari seluruh siswa di kelas.

* **URL:** `/api/reports/points`
* **Method:** `GET`
* **Query Parameters:**
  - `classroom_id` (Wajib): ID kelas yang diampu (atau "all" jika ingin menarik semua kelas).

* **Contoh Request:** `/api/reports/points?classroom_id=2`

* **Response (200 OK):**
  ```json
  [
    {
      "id": 15,
      "name": "Aditya Pratama",
      "nis": "1234567891",
      "classroom_id": 2,
      "classroom": "XI RPL 1",
      "violation_points": 15, // Total poin dari seluruh pelanggaran
      "reward_points": 5,    // Total poin dari seluruh penghargaan
      "total_points": 10      // Selisih (violation_points - reward_points)
    },
    {
      "id": 22,
      "name": "Citra Lestari",
      "nis": "1234567892",
      "classroom_id": 2,
      "classroom": "XI RPL 1",
      "violation_points": 0,
      "reward_points": 20,
      "total_points": -20
    }
  ]
  ```

* **Logika Poin Client-side:**
  - Jika `total_points > 0`: Siswa memiliki akumulasi pelanggaran yang lebih besar. Tampilan berlabel merah ("Perlu diperbaiki").
  - Jika `total_points <= 0`: Siswa berprestasi atau bersih. Tampilan berlabel hijau ("Kerja bagus!").

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Failed to fetch point reports"
  }
  ```

---

### `GET /api/reports/student-detail`
Digunakan untuk mengambil riwayat detail pelanggaran dan penghargaan (reward) yang pernah didapatkan oleh seorang siswa secara spesifik.

* **URL:** `/api/reports/student-detail`
* **Method:** `GET`
* **Query Parameters:**
  - `student_id` (Wajib): ID siswa.

* **Contoh Request:** `/api/reports/student-detail?student_id=15`

* **Response (200 OK):**
  ```json
  {
    "student": {
      "id": 15,
      "name": "Aditya Pratama",
      "nis": "1234567891",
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
        "points": 5,
        "date": "2026-05-22T17:00:00.000Z"
      }
    ]
  }
  ```

* **Response (400 Bad Request):**
  ```json
  {
    "error": "ID siswa tidak valid"
  }
  ```

* **Response (404 Not Found):**
  ```json
  {
    "error": "Siswa tidak ditemukan"
  }
  ```

* **Response (500 Internal Server Error):**
  ```json
  {
    "error": "Failed to fetch student report detail"
  }
  ```

---

## 5. Menu Profile (Profil Guru)

Menu profil menampilkan informasi detail guru yang saat ini sedang login.

* **Panggilan API:**
  Menu ini **tidak memanggil endpoint API tambahan**. Seluruh data profil yang ditampilkan (Nama, NIP, Kelas yang Diampu) dibaca langsung dari data session yang disimpan di memory (`localStorage` dengan key `"rekapin-teacher"` atau sejenisnya) setelah proses login pertama kali melalui API `POST /api/guru-login`.

* **Fitur Keluar (Logout):**
  Saat guru mengklik tombol "Keluar", aplikasi akan:
  1. Menghapus informasi session dari penyimpanan lokal (`localStorage`).
  2. Mengarahkan kembali pengguna ke halaman Login Guru.
