// Converts exported or SDK session records to a stable tree.
 // Unknown telemetry stays unknown; duplicate assistant updates replace prior versions.
import type { Invocation, PromptTurn, ToolOperation, Usage } from "./types.js"
type RecordData = Record<string, any>
const object = (value: unknown): RecordData => value && typeof value === "object" ? value as RecordData : {}
const number = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) ? value : null
const text = (value: unknown): string | null => typeof value === "string" ? value : null
const time = (value: unknown): number | null => number(value) ?? number(object(value).created)
export function normalize(sessionId: string, records: unknown[]): PromptTurn[] {
  const turns: PromptTurn[] = []
  const seen = new Map<string, { turn: PromptTurn; index: number }>()
  let current: PromptTurn | undefined
  for (const [position, entry] of records.entries()) {
    const source = object(entry)
    const info = object(source.info)
    const kind = info.type ?? source.type
    const id = text(info.id) ?? text(source.id) ?? `missing-${position}`
    const content = Array.isArray(source.content) ? source.content : Array.isArray(source.parts) ? source.parts : []
    if (kind === "user") {
      const parts = content.filter((part: unknown) => object(part).type === "text").map((part: unknown) => text(object(part).text) ?? "")
      current = { id, text: text(source.text) ?? parts.join("\n"), createdAt: time(info.time ?? source.time), invocations: [] }
      turns.push(current)
      continue
    }
    if (kind !== "assistant") continue
    if (!current) {
      current = { id: "unattributed", text: "Unattributed", createdAt: null, invocations: [] }
      turns.push(current)
    }
    const model = object(info.model ?? source.model)
    const rawTokens = info.tokens ?? source.tokens
    const tokens = object(rawTokens)
    const cache = object(tokens.cache)
    const usage: Usage | null = rawTokens == null ? null : {
      input: number(tokens.input), output: number(tokens.output), reasoning: number(tokens.reasoning),
      cacheRead: number(cache.read ?? tokens.cacheRead), cacheWrite: number(cache.write ?? tokens.cacheWrite),
    }
    const tools: ToolOperation[] = []
    const toolIndex = new Map<string, number>()
    for (const [partIndex, value] of content.entries()) {
      const part = object(value)
      if (part.type !== "tool") continue
      const state = object(part.state)
      const partTime = object(part.time)
      const tool: ToolOperation = {
        id: text(part.id) ?? `missing-${partIndex}`, name: text(part.name ?? part.tool) ?? "unknown",
        status: text(state.status), input: state.input ?? null,
        output: state.content ?? state.output ?? text(object(state.error).message) ?? text(state.error) ?? null,
        startedAt: time(partTime.ran ?? partTime.created), completedAt: time(partTime.completed),
      }
      const previous = toolIndex.get(tool.id)
      if (previous === undefined) { toolIndex.set(tool.id, tools.length); tools.push(tool) }
      else tools[previous] = tool
    }
    const invocation: Invocation = {
      id, providerId: text(model.providerID ?? info.providerID ?? source.providerID),
      modelId: text(model.id ?? info.modelID ?? source.modelID),
      createdAt: time(info.time ?? source.time), completedAt: number(object(info.time ?? source.time).completed),
      finish: text(info.finish ?? source.finish), costUsd: number(info.cost ?? source.cost), usage, tools,
      text: content.filter((part: unknown) => object(part).type === "text").map((part: unknown) => text(object(part).text) ?? ""),
      reasoning: content.filter((part: unknown) => object(part).type === "reasoning").map((part: unknown) => text(object(part).text) ?? ""),
    }
    const previous = seen.get(id)
    if (previous) previous.turn.invocations[previous.index] = invocation
    else { seen.set(id, { turn: current, index: current.invocations.length }); current.invocations.push(invocation) }
  }
  return turns
}