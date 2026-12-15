// Normalized cost explorer records.
 // Monetary values come only from recorded session telemetry.
export type Usage = { input: number | null; output: number | null; reasoning: number | null; cacheRead: number | null; cacheWrite: number | null }
export type ToolOperation = { id: string; name: string; status: string | null; input: unknown; output: unknown; startedAt: number | null; completedAt: number | null }
export type Invocation = { id: string; providerId: string | null; modelId: string | null; createdAt: number | null; completedAt: number | null; finish: string | null; costUsd: number | null; usage: Usage | null; tools: ToolOperation[]; text: string[]; reasoning: string[] }
export type PromptTurn = { id: string; text: string; createdAt: number | null; invocations: Invocation[] }