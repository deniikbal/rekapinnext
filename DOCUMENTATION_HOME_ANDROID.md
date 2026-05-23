# Panduan Integrasi & Dokumentasi API Halaman Beranda (Absensi) - Android

Dokumen ini ditujukan untuk mempermudah pembuatan aplikasi Android. Dokumen ini menjelaskan alur kerja (workflow) halaman Beranda, validasi di sisi aplikasi Android (Client-side), dan API yang harus diakses beserta parameter dan responsnya.

---

## Alur Kerja (Workflow) Halaman Beranda di Android

```mermaid
graph TD
    A[Aplikasi Dibuka / Splash Screen] --> B{Apakah NISN Tersimpan?}
    B -- Tidak --> C[Arahkan ke Layar Login]
    B -- Ya --> D[Panggil POST /api/student-login dengan NISN]
    D --> E{Apakah Respons Sukses?}
    E -- Tidak --> C
    E -- Ya --> F[Simpan Data Profil & Pengaturan di Memory]
    F --> G{Periksa Hari Libur & Konfigurasi}
    G -- "Libur & Blokir Aktif (isHoliday && is_holiday_block_enabled)" --> H[Tampilkan Layar Libur / Akhir Pekan]
    G -- "Hari Biasa atau Blokir Libur Mati" --> I[Tampilkan Halaman Beranda Absensi]
    I --> J{Apakah Sudah Absen Hari Ini? (attendance != null)}
    J -- Ya --> K[Tampilkan Status: 'Sudah Absen' + Detail Jam Absen]
    J -- Tidak --> L[Tampilkan Tombol 'Absen Hadir']
    L --> M[Siswa Klik 'Absen Hadir']
    M --> N[Ambil Koordinat GPS Perangkat Android]
    N --> O{Bandingkan Jarak dengan Radius Sekolah}
    O -- Melebihi Radius (Jika GPS Wajib) --> P[Tampilkan Pesan: Di luar jangkauan sekolah]
    O -- Dalam Radius / GPS Mati --> Q[Panggil POST /api/student-attendance]
    Q --> R{Respons Sukses?}
    R -- Tidak --> S[Tampilkan Error dari Server]
    R -- Ya --> T[Perbarui State Absen & Tampilkan Pesan Sukses]
```

---

## Detail API yang Diperlukan

### 1. Inisialisasi Sesi & Data Beranda (Login/Status Check)
API ini dipanggil setiap kali halaman Beranda dibuka atau saat proses login pertama kali. Data ini digunakan untuk menentukan layout halaman (apakah menampilkan halaman libur atau tombol absen).

* **Endpoint:** `POST /api/student-login`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "nis": "1234567890" // Diambil dari data NISN yang disimpan lokal di Android (SharedPreferences)
  }
  ```

* **Data Penting untuk Halaman Beranda Android:**
  * **Status Libur (`holiday`):** 
    - `holiday.isHoliday`: Jika `true`, tandanya hari ini libur/akhir pekan.
    - `settings.is_holiday_block_enabled`: Jika `true` dan `holiday.isHoliday` juga `true`, aplikasi Android **harus memblokir absensi** dan menampilkan pesan liburan (dari `holiday.name`).
  * **Status Absensi Hari Ini (`attendance`):**
    - Jika `attendance === null`, siswa belum absen (tampilkan tombol **Absen Hadir**).
    - Jika `attendance !== null`, siswa sudah absen. Tampilkan waktu absensi (`attendance.attendance_time`) dan keterlambatan (`attendance.late_minutes`).
  * **Pengaturan Lokasi GPS & Batas Waktu (`settings`):**
    - `settings.latitude` & `settings.longitude`: Koordinat pusat sekolah untuk perhitungan jarak di Android.
    - `settings.radius`: Radius maksimal (dalam meter) siswa boleh melakukan absensi dari koordinat pusat sekolah.
    - `settings.is_gps_active`: Jika `true`, aplikasi Android **wajib** mengaktifkan sensor GPS dan melakukan verifikasi lokasi.
    - `settings.start_time`: Waktu mulai absen (format `HH:mm:ss`, contoh: `06:30:00`).
    - `settings.deadline_time`: Batas waktu masuk tanpa terlambat (contoh: `07:15:00`).
    - `settings.end_time`: Batas akhir melakukan absen hari ini (contoh: `15:00:00`).

---

### 2. Submit Absensi Hadir (Check-In)
Dipanggil ketika siswa menekan tombol "Absen Hadir" setelah lolos validasi lokal di Android (opsional).

* **Endpoint:** `POST /api/student-attendance`
* **Method:** `POST`
* **Headers:** `Content-Type: application/json`
* **Body:**
  ```json
  {
    "student_id": 12, // Diambil dari student.id pada respons API Login
    "latitude": -6.812345, // Koordinat real-time dari GPS Android
    "longitude": 108.123456
  }
  ```

* **Respons Sukses (200 OK):**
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
    "distance": 8, // Jarak terhitung oleh server ke sekolah (meter)
    "today": "2026-05-23"
  }
  ```

* **Respons Gagal (400 Bad Request):**
  * *Jika di luar radius:*
    ```json
    { "error": "Lokasi Anda di luar radius sekolah (150 m dari titik sekolah)" }
    ```
  * *Jika GPS tidak aktif di perangkat:*
    ```json
    { "error": "Lokasi GPS wajib diizinkan sebelum absen" }
    ```
  * *Jika di luar jam absen:*
    ```json
    { "error": "Absensi belum dibuka atau sudah ditutup" }
    ```

---

### 3. Sinkronisasi Riwayat Bulan Berjalan (Sinkronisasi Data UI)
Seringkali frontend web memanggil API riwayat bulan berjalan untuk memperbarui ringkasan kehadiran (jumlah Hadir, Sakit, Izin, Alfa) dan mencocokkan waktu absensi siswa hari ini.

* **Endpoint:** `GET /api/student-history`
* **Method:** `GET`
* **Query Parameters:**
  - `student_id`: ID unik siswa.
  - `month`: Format `YYYY-MM` (contoh: `2026-05`).
* **Contoh Request:** `/api/student-history?student_id=12&month=2026-05`
* **Respons (200 OK):**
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
      }
    ]
  }
  ```

---

## Logika & Validasi Tambahan yang Wajib Ditangani di Android

1. **Perhitungan Jarak Haversine (Android Client-Side Fencing):**
   Sebelum melakukan POST request, sebaiknya aplikasi Android melakukan pra-kalkulasi jarak menggunakan koordinat GPS perangkat siswa dengan koordinat sekolah yang dikembalikan dari `settings` (`latitude` & `longitude`).
   
   *Rumus Haversine di Kotlin/Java:*
   ```kotlin
   fun getDistance(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
       val theta = lon1 - lon2
       var dist = Math.sin(Math.toRadians(lat1)) * Math.sin(Math.toRadians(lat2)) +
                  Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) *
                  Math.cos(Math.toRadians(theta))
       dist = Math.acos(dist)
       dist = Math.toDegrees(dist)
       dist = dist * 60 * 1.1515 * 1.609344 * 1000 // Mengubah ke meter
       return dist
   }
   ```
   Jika `settings.is_gps_active == true` dan `dist > settings.radius`, Anda dapat menampilkan peringatan visual secara instan tanpa perlu menembak API terlebih dahulu.

2. **Deteksi Jam Operasional:**
   Pastikan jam perangkat Android dicocokkan dengan jam server (gunakan data `today` dari server sebagai jangkar tanggal untuk menghindari manipulasi waktu lokal oleh siswa). Jika waktu saat ini di luar rentang `start_time` s.d `end_time`, nonaktifkan tombol absen.

3. **Status Absen Non-Hadir:**
   Siswa tidak dapat mengubah status dirinya menjadi "Sakit", "Izin", atau "Alfa" secara mandiri di halaman beranda. Status tersebut hanya diinput oleh **Guru / Wali Kelas** melalui panel dashboard mereka. Oleh karena itu, di halaman beranda Android, tombol absensi hanya ada satu yaitu **"Absen Hadir"**.
