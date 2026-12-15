// Pure filtering and aggregation for the visible session tree.
import type { Invocation, PromptTurn, Usage } from "./types.js"
export type Filters = { cost: "paid" | "all" | "zero" | "unknown"; provider?: string; model?: string; search?: string }
export function visible(turns: PromptTurn[], filter: Filters): PromptTurn[] {
  return turns.map(turn => ({
    ...turn, invocations: turn.invocations.filter(invocation => {
      if (filter.cost === "paid" && !(invocation.costUsd !== null && invocation.costUsd > 0)) return false
      if (filter.cost === "zero" && invocation.costUsd !== 0) return false
      if (filter.cost === "unknown" && invocation.costUsd !== null) return false
      if (filter.provider && invocation.providerId !== filter.provider) return false
      if (filter.model && invocation.modelId !== filter.model) return false
      const query = filter.search?.toLowerCase()
      return !query || turn.text.toLowerCase().includes(query) || invocation.modelId?.toLowerCase().includes(query)
        || invocation.tools.some(tool => tool.name.toLowerCase().includes(query) || JSON.stringify(tool.input).slice(0, 4096).toLowerCase().includes(query))
    }),
  })).filter(turn => turn.invocations.length)
}
export function summary(invocations: Invocation[]) {
  const fields: (keyof Usage)[] = ["input", "output", "reasoning", "cacheRead", "cacheWrite"]
  const tokens = Object.fromEntries(fields.map(field => [field, {
    value: invocations.reduce((sum, item) => sum + (item.usage?.[field] ?? 0), 0),
    coverage: invocations.filter(item => item.usage?.[field] !== null && item.usage?.[field] !== undefined).length,
  }])) as Record<keyof Usage, { value: number; coverage: number }>
  const cost = invocations.reduce((sum, item) => sum + (item.costUsd ?? 0), 0)
  const known = invocations.filter(item => item.costUsd !== null).length
  const covered = ["input", "cacheRead", "cacheWrite"].every(field => tokens[field as keyof Usage].coverage === invocations.length)
  const denominator = tokens.input.value + tokens.cacheRead.value + tokens.cacheWrite.value
  return { cost, known, tools: invocations.reduce((sum, item) => sum + item.tools.length, 0), tokens,
    cacheHit: covered && denominator > 0 ? tokens.cacheRead.value / denominator : null }
}