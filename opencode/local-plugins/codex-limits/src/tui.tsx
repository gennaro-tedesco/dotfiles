import { createEffect, createRoot, createSignal, For, onCleanup, Show, untrack } from "solid-js"
import { Plugin } from "@opencode/plugin/tui"
import type { Context } from "@opencode/plugin/tui/context"
import { blend } from "./color.ts"
import { usedPercent } from "./format.ts"
import { CodexLimits } from "./rpc.ts"
import { createTracker, type ViewState } from "./tracker.ts"
import { asSnapshot, type QuotaWindow } from "./types.ts"

const POLL_MS = 90_000
const BAR_WIDTH = 12
const REMAINING_MIX = 0.3
const ICONS = { fiveHour: "", weekly: "" } as const
const LABELS = { fiveHour: "5-hour", weekly: "Weekly" } as const

type Entry = { key: keyof typeof ICONS; window: QuotaWindow }

function entries(view: ViewState): Entry[] {
  if (view.status !== "ready" && view.status !== "stale") return []
  const candidates: Array<{ key: keyof typeof ICONS; window: QuotaWindow | undefined }> = [
    { key: "fiveHour", window: view.windows.fiveHour },
    { key: "weekly", window: view.windows.weekly },
  ]
  return candidates.filter((entry): entry is Entry => entry.window !== undefined)
}

function message(view: ViewState): string {
  if (view.status === "loading") return "Loading…"
  return view.reason ?? "Unavailable"
}

function resetMessage(resetAt?: number): string {
  if (!resetAt) return "Reset time unavailable"

  const totalMinutes = Math.ceil((resetAt * 1000 - Date.now()) / 60_000)
  if (totalMinutes <= 0) return "Reset due now"

  const days = Math.floor(totalMinutes / 1_440)
  const hours = Math.floor((totalMinutes % 1_440) / 60)
  const minutes = totalMinutes % 60

  if (days > 0) return `Resets in ${days}d${hours > 0 ? ` and ${hours}h` : ""}`
  if (hours > 0) return `Resets in ${hours}h${minutes > 0 ? ` and ${minutes}m` : ""}`
  return `Resets in ${minutes}m`
}

function showReset(context: Context, entry: Entry): void {
  void context.ui.dialog.alert({
    title: `${LABELS[entry.key]} limit`,
    message: resetMessage(entry.window.resetAt),
  })
}

function Bar(props: { context: Context; remaining: number }) {
  const theme = () => props.context.theme
  const remainingColor = () => blend(theme().text.feedback.success.base, theme().background.base, REMAINING_MIX)
  return (
    <box width={BAR_WIDTH} flexShrink={1} minWidth={3} height={1} flexDirection="row">
      <box
        width={`${usedPercent(props.remaining)}%`}
        height={1}
        backgroundColor={theme().text.feedback.success.base}
      />
      <box flexGrow={1} height={1} backgroundColor={remainingColor()} />
    </box>
  )
}

function Footer(props: { context: Context; view: () => ViewState }) {
  const theme = () => props.context.theme
  return (
    <box flexDirection="row" gap={2} flexShrink={1}>
      <Show
        when={entries(props.view()).length > 0}
        fallback={<text fg={theme().text.muted}>{`${ICONS.fiveHour} ${message(props.view())}`}</text>}
      >
        <For each={entries(props.view())}>
          {(entry) => (
            <box flexDirection="row" gap={1} flexShrink={1} onMouseUp={() => showReset(props.context, entry)}>
              <text fg={theme().text.muted}>{ICONS[entry.key]}</text>
              <Bar context={props.context} remaining={entry.window.remainingPercent} />
              <text fg={theme().text.feedback.success.base}>{`${usedPercent(entry.window.remainingPercent)}%`}</text>
            </box>
          )}
        </For>
        <Show when={props.view().status === "stale"}>
          <text fg={theme().text.faint}>stale</text>
        </Show>
      </Show>
    </box>
  )
}

export default Plugin.define({
  id: "codex-limits.tui",
  setup(context) {
    const tracker = createTracker(async (force) => {
      const api = context.client.rpc(CodexLimits)
      const snapshot = asSnapshot(force ? await api.refresh({}) : await api.snapshot({}))
      if (!snapshot) throw new Error("Invalid quota snapshot")
      return snapshot
    })

    const [view, setView] = createSignal(tracker.state(), { equals: false })
    const stopTracker = tracker.subscribe(() => setView(tracker.state()))

    const eligible = () => context.ui.model.current()?.providerID === "openai"

    const onCredentialChange = (event: { data: { integrationID: string } }) => {
      if (event.data.integrationID !== "openai") return
      tracker.reset()
      if (eligible()) void tracker.request(true)
    }
    const stopSwitched = context.data.on("credential.switched", onCredentialChange)
    const stopUpdated = context.data.on("credential.updated", onCredentialChange)

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "codex-limits.refresh",
          title: "Refresh Codex limits",
          group: "Codex limits",
          palette: true,
          enabled: eligible,
          run: () => {
            void tracker.request(true)
          },
        },
      ],
    }))

    const stopEffects = createRoot((dispose) => {
      createEffect(() => {
        if (!eligible()) return
        void tracker.request()
        const poll = setInterval(() => void tracker.request(), POLL_MS)
        const stopSlot = untrack(() =>
          context.ui.slot({
            replace: "prompt.footer.status",
            render: () => <Footer context={context} view={view} />,
          }),
        )
        onCleanup(() => {
          clearInterval(poll)
          tracker.cancel()
          stopSlot()
        })
      })
      return dispose
    })

    return () => {
      stopEffects()
      stopSwitched()
      stopUpdated()
      stopTracker()
      tracker.dispose()
    }
  },
})
