// Jenis data portal siswa — dipisah dari page.tsx (4073 baris → ~350)

export type StudentPortal = {
  student: {
    id: number
    name: string
    nis: string
    nisn: string | null
    pob: string | null
    dob: string | null
    gender: string | null
    agama: string | null
    address: string | null
    phone: string | null
    photo: string | null
    classroom_id: number | null
    classroom: string
    homeroom: string
    is_chief: boolean
    organization_role: "none" | "sekretaris" | "osis" | null
  }
  today: string
  attendance: Attendance | null
  summary: {
    hadir: number
    sakit: number
    izin: number
    alfa: number
  }
  settings: {
    latitude: string | null
    longitude: string | null
    radius: number | null
    is_gps_active: boolean | null
    start_time: string | null
    end_time: string | null
    deadline_time: string | null
    is_holiday_block_enabled: boolean | null
  } | null
  holiday: {
    isHoliday: boolean
    isWeekend: boolean
    name: string | null
    isSchoolEvent: boolean
  } | null
  attendance_control: {
    active: boolean
    reason: string | null
    source: "global" | "tanggal" | "libur" | "akhir_pekan" | null
    name: string | null
  } | null
}

export type Attendance = {
  id: number
  status: string | null
  date: string | null
  late_minutes: number | null
  latitude: number | null
  longitude: number | null
  distance: number | null
  attendance_time: string | null
  photo_url: string | null
  created_at: string | null
  updated_at: string | null
}

export type StudentHistoryEntry = {
  id: number
  status: string
  date: string
  late_minutes: number | null
  attendance_time: string | null
  photo_url?: string | null
  created_at: string | null
  updated_at: string | null
}

export type StudentHistoryResponse = {
  month: string
  summary: StudentPortal["summary"]
  history: StudentHistoryEntry[]
  holidays: { date: string; name: string }[]
}

export type StudentTab =
  | "home"
  | "attendance"
  | "history"
  | "points"
  | "profile"
  | "kegiatan"
  | "notifikasi"
  | "kelas"
  | "rekapguru"
  | "piket"
  | "captain"
  | "permission"

export type BannerProps = {
  message: string
  onDismiss: () => void
}

export type LocationState = "idle" | "checking" | "inside" | "outside" | "error"

export type StatTone = "present" | "sick" | "permission" | "absent" | "holiday"

export type HistoryFilter = "semua" | "hadir" | "sakit" | "izin" | "alfa"

export type PointEntry = {
  id: number
  name: string
  points: number
  date: string
}
export type PointsDetail = { violations: PointEntry[]; rewards: PointEntry[] }
export type PointFilter = "semua" | "pelanggaran" | "reward"

export type Classmate = {
  id: number
  name: string
  nis: string
  status: string | null
  attendance_time: string | null
  photo_url: string | null
}

export type CaptainStatus = "hadir" | "sakit" | "izin" | "alfa" | "belum"
export type CaptainFilter =
  | "all"
  | "hadir"
  | "sakit"
  | "izin"
  | "alfa"
  | "belum"

export type HistoryTone = {
  label: string
  tone: StatTone | null
  timeLabel: string
}
