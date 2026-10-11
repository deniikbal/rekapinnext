import { Suspense } from "react"

import { DashboardShell } from "@/components/dashboard-shell"
import { KartuPelajarClient } from "@/components/kartu-pelajar-client"
import {
  fetchClassroomsForKartu,
  fetchKartuStudents,
} from "@/lib/server/kartu-pelajar"

export const dynamic = "force-dynamic"

export default async function KartuPelajarPage() {
  const [students, classrooms] = await Promise.all([
    fetchKartuStudents("ALL"),
    fetchClassroomsForKartu(),
  ])

  return (
    <DashboardShell>
      <Suspense fallback={null}>
        <KartuPelajarClient
          students={students.map((student) => ({
            ...student,
            dob: student.dob ? student.dob.toISOString() : null,
          }))}
          classrooms={classrooms}
        />
      </Suspense>
    </DashboardShell>
  )
}
