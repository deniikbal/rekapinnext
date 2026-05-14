export async function logAuthActivity({
  action,
  description,
  metadata,
}: {
  action: "login" | "logout"
  description: string
  metadata?: unknown
}) {
  try {
    await fetch("/api/activity-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        entity: "auth",
        description,
        metadata,
      }),
    })
  } catch (error) {
    console.error("Error logging auth activity:", error)
  }
}

export async function logExportActivity({
  description,
  entity = "reports",
  entityId,
  metadata,
}: {
  description: string
  entity?: string
  entityId?: string | number | null
  metadata?: unknown
}) {
  try {
    await fetch("/api/activity-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "export",
        entity,
        entityId,
        description,
        metadata,
      }),
    })
  } catch (error) {
    console.error("Error logging export activity:", error)
  }
}
