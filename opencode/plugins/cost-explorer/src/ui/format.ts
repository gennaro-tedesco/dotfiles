// Terminal-safe presentation helpers for recorded text and structured data.
 // File and image content remains structured until the detail view is requested.
export function safe(value: string): string {
  return value.replace(/[\x00-\x1f\x7f-\x9f]/g, character => character === "\n" ? "\n" : character === "\t" ? "  " : "�")
}
export function display(value: unknown): string {
  if (typeof value === "string") return safe(value.replace(/data:([^;,]+);base64,[A-Za-z0-9+/=]+/g, (_, mime: string) => `[embedded ${mime} data]`))
  if (value === undefined || value === null) return "Unavailable"
  return safe(JSON.stringify(value, (key, item) => key === "uri" && typeof item === "string" && item.startsWith("data:") ? `[embedded data: ${item.length} characters]` : item, 2))
}
export const money = (value: number | null, digits = 6) => value === null ? "—" : `$${value.toFixed(digits)}`
export const count = (value: number | null) => value === null ? "—" : value.toLocaleString()
export const preview = (value: string, limit = 64) => safe(value).replace(/\s+/g, " ").slice(0, limit)