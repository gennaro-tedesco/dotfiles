import { Rpc } from "@opencode/plugin/rpc"

const windowSchema = {
  type: "object",
  properties: {
    remainingPercent: { type: "number" },
    resetAt: { type: "number" },
  },
  required: ["remainingPercent"],
  additionalProperties: false,
} as const

const snapshotSchema = {
  type: "object",
  properties: {
    status: { type: "string", enum: ["ready", "stale", "unavailable", "unsupported_auth"] },
    accountKey: { type: "string" },
    windows: {
      type: "object",
      properties: { fiveHour: windowSchema, weekly: windowSchema },
      additionalProperties: false,
    },
    fetchedAt: { type: "number" },
    reason: { type: "string" },
  },
  required: ["status", "windows"],
  additionalProperties: false,
} as const

const emptyInput = {
  type: "object",
  properties: {},
  additionalProperties: false,
} as const

export const CodexLimits = Rpc.define({
  id: "codex-limits",
  methods: {
    snapshot: { input: emptyInput, output: snapshotSchema },
    refresh: { input: emptyInput, output: snapshotSchema },
  },
  events: {},
})
