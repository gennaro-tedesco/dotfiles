export interface QuotaWindow {
  remainingPercent: number
  resetAt?: number
}

export interface Windows {
  fiveHour?: QuotaWindow
  weekly?: QuotaWindow
}

export type SnapshotStatus = "ready" | "stale" | "unavailable" | "unsupported_auth"

export interface Snapshot {
  status: SnapshotStatus
  accountKey?: string
  windows: Windows
  fetchedAt?: number
  reason?: string
}

const STATUSES: readonly string[] = ["ready", "stale", "unavailable", "unsupported_auth"]

export function asSnapshot(value: unknown): Snapshot | undefined {
  if (typeof value !== "object" || value === null) return undefined
  const candidate = value as Record<string, unknown>
  if (typeof candidate.status !== "string" || !STATUSES.includes(candidate.status)) return undefined
  if (typeof candidate.windows !== "object" || candidate.windows === null) return undefined
  return candidate as unknown as Snapshot
}
