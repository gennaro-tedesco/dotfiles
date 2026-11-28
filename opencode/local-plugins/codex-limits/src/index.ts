import { createHash } from "node:crypto"
import { Plugin } from "@opencode/plugin"
import { CodexLimits } from "./rpc.ts"
import { createQuotaService, type CredentialState } from "./service.ts"

const ENDPOINT = "https://chatgpt.com/backend-api/wham/usage"
const TIMEOUT_MS = 10_000

const unsupported = (reason: string): CredentialState => ({ kind: "unsupported", reason })

export default Plugin.define({
  id: "codex-limits",
  async setup(ctx) {
    const service = createQuotaService({
      now: Date.now,
      ttlMs: 60_000,
      retryMs: 15_000,
      manualIntervalMs: 10_000,
      credential: async () => {
        const connection = await ctx.integration.connection.active("openai")
        if (!connection) return unsupported("No OpenAI connection")
        if (connection.type !== "credential" || connection.method !== "oauth") {
          return unsupported("Sign in to OpenAI with ChatGPT to see Codex limits")
        }
        if (connection.status) return unsupported("OpenAI sign-in needs to be renewed")
        const credential = await ctx.integration.connection.resolve(connection)
        if (!credential || credential.type !== "oauth") {
          return unsupported("Sign in to OpenAI with ChatGPT to see Codex limits")
        }
        const accountId = credential.metadata?.accountID
        if (typeof accountId !== "string" || accountId.length === 0) {
          return unsupported("ChatGPT account is unavailable for this login")
        }
        const accountKey = createHash("sha256").update(`${connection.id}:${accountId}`).digest("hex").slice(0, 12)
        return { kind: "ready", accountKey, token: credential.access, accountId }
      },
      fetchUsage: async (credential, signal) => {
        const response = await fetch(ENDPOINT, {
          headers: {
            Authorization: `Bearer ${credential.token}`,
            "ChatGPT-Account-Id": credential.accountId,
            Accept: "application/json",
          },
          signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
        })
        if (response.status === 401 || response.status === 403) return { kind: "unauthorized" }
        if (!response.ok) return { kind: "error" }
        return { kind: "ok", body: await response.json() }
      },
    })

    const registration = await ctx.rpc.register(CodexLimits, {
      snapshot: async () => service.get(false),
      refresh: async () => service.get(true),
    })

    return () => {
      service.dispose()
      void registration.dispose()
    }
  },
})
