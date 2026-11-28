import { clamp } from "./parse.ts"

export function fillPercent(remaining: number): number {
  return clamp(Math.round(remaining), 0, 100)
}

export function usedPercent(remaining: number): number {
  return 100 - fillPercent(remaining)
}
