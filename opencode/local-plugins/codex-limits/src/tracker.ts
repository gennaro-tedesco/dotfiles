import type { Snapshot, SnapshotStatus, Windows } from "./types.ts"

export interface ViewState {
  status: SnapshotStatus | "loading"
  accountKey?: string
  windows: Windows
  fetchedAt?: number
  reason?: string
}

const LOADING: ViewState = { status: "loading", windows: {} }

export function createTracker(call: (force: boolean) => Promise<Snapshot>) {
  let state: ViewState = LOADING
  let generation = 0
  let pending = false
  let disposed = false
  const listeners = new Set<() => void>()

  const publish = (next: ViewState) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  const request = async (force = false) => {
    if (disposed || (pending && !force)) return
    const id = ++generation
    pending = true
    try {
      const snapshot = await call(force)
      if (disposed || id !== generation) return
      publish(snapshot)
    } catch {
      if (disposed || id !== generation) return
      if (state.status === "ready" || state.status === "stale") publish({ ...state, status: "stale" })
      else if (state.status === "loading") {
        publish({ status: "unavailable", windows: {}, reason: "Quota service unreachable" })
      }
    } finally {
      if (id === generation) pending = false
    }
  }

  const cancel = () => {
    generation++
    pending = false
  }

  const reset = () => {
    cancel()
    publish(LOADING)
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  const dispose = () => {
    disposed = true
    listeners.clear()
  }

  return { state: () => state, subscribe, request, cancel, reset, dispose }
}
