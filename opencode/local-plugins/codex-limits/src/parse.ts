import type { QuotaWindow, Windows } from "./types.ts"

const FIVE_HOURS_SECONDS = 18000
const WEEK_SECONDS = 604800

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined
}

function parseWindow(raw: unknown): { kind: keyof Windows; window: QuotaWindow } | undefined {
  const record = asRecord(raw)
  if (!record) return undefined
  const used = record.used_percent
  const seconds = record.limit_window_seconds
  if (!isFiniteNumber(used) || !isFiniteNumber(seconds)) return undefined
  const kind = seconds === FIVE_HOURS_SECONDS ? "fiveHour" : seconds === WEEK_SECONDS ? "weekly" : undefined
  if (!kind) return undefined
  const reset = record.reset_at
  const window: QuotaWindow = { remainingPercent: clamp(100 - used, 0, 100) }
  if (isFiniteNumber(reset) && reset > 0) window.resetAt = reset
  return { kind, window }
}

export function parseUsage(body: unknown): Windows | undefined {
  const limit = asRecord(asRecord(body)?.rate_limit)
  if (!limit) return undefined
  const windows: Windows = {}
  for (const raw of [limit.primary_window, limit.secondary_window]) {
    const parsed = parseWindow(raw)
    if (parsed && !windows[parsed.kind]) windows[parsed.kind] = parsed.window
  }
  return windows.fiveHour || windows.weekly ? windows : undefined
}
