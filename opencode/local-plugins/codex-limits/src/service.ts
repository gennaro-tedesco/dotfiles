import { parseUsage } from "./parse.ts"
import type { Snapshot } from "./types.ts"

export interface ReadyCredential {
  kind: "ready"
  accountKey: string
  token: string
  accountId: string
}

export type CredentialState = ReadyCredential | { kind: "unsupported"; reason: string }

export type UsageResult = { kind: "ok"; body: unknown } | { kind: "unauthorized" } | { kind: "error" }

export interface ServiceDeps {
  credential: () => Promise<CredentialState>
  fetchUsage: (credential: ReadyCredential, signal: AbortSignal) => Promise<UsageResult>
  now: () => number
  ttlMs: number
  retryMs: number
  manualIntervalMs: number
}

const SUPERSEDED: Snapshot = { status: "unavailable", windows: {}, reason: "Request superseded" }

export function createQuotaService(deps: ServiceDeps) {
  const controller = new AbortController()
  let disposed = false
  let accountKey: string | undefined
  let latest: { snapshot: Snapshot; at: number; ok: boolean } | undefined
  let lastGood: Snapshot | undefined
  let lastForced = 0
  let inflight: { key: string; promise: Promise<Snapshot> } | undefined

  const reset = (key: string | undefined) => {
    accountKey = key
    latest = undefined
    lastGood = undefined
    lastForced = 0
  }

  const fetchFor = async (credential: ReadyCredential): Promise<Snapshot> => {
    let result: UsageResult
    try {
      result = await deps.fetchUsage(credential, controller.signal)
    } catch {
      result = { kind: "error" }
    }
    if (disposed || accountKey !== credential.accountKey) return SUPERSEDED
    const at = deps.now()
    if (result.kind === "ok") {
      const windows = parseUsage(result.body)
      if (windows) {
        const snapshot: Snapshot = { status: "ready", accountKey: credential.accountKey, windows, fetchedAt: at }
        lastGood = snapshot
        latest = { snapshot, at, ok: true }
        return snapshot
      }
    }
    let snapshot: Snapshot
    if (result.kind === "unauthorized") {
      lastGood = undefined
      snapshot = {
        status: "unsupported_auth",
        accountKey: credential.accountKey,
        windows: {},
        reason: "ChatGPT rejected the credentials",
      }
    } else if (lastGood) {
      snapshot = { ...lastGood, status: "stale" }
    } else {
      snapshot = {
        status: "unavailable",
        accountKey: credential.accountKey,
        windows: {},
        reason: result.kind === "ok" ? "Unrecognised usage response" : "Usage request failed",
      }
    }
    latest = { snapshot, at, ok: false }
    return snapshot
  }

  const get = async (force: boolean): Promise<Snapshot> => {
    const credential = await deps.credential()
    if (disposed) return SUPERSEDED
    if (credential.kind !== "ready") {
      reset(undefined)
      return { status: "unsupported_auth", windows: {}, reason: credential.reason }
    }
    if (accountKey !== credential.accountKey) reset(credential.accountKey)
    const now = deps.now()
    if (latest) {
      if (force) {
        if (now - lastForced < deps.manualIntervalMs) return latest.snapshot
      } else if (now - latest.at < (latest.ok ? deps.ttlMs : deps.retryMs)) {
        return latest.snapshot
      }
    }
    if (inflight?.key === credential.accountKey) return inflight.promise
    if (force) lastForced = now
    const promise: Promise<Snapshot> = fetchFor(credential).finally(() => {
      if (inflight?.promise === promise) inflight = undefined
    })
    inflight = { key: credential.accountKey, promise }
    return promise
  }

  const dispose = () => {
    disposed = true
    controller.abort()
  }

  return { get, dispose }
}
