// Native read-only current-session cost explorer panel.
 // Commands and subscriptions exist only while the host mounts this panel.
import { Plugin, usePlugin } from "@opencode/plugin/tui"
import type { PanelInput } from "@opencode/plugin/tui/context"
import { RGBA, parseColor } from "@opentui/core"
import type { BoxRenderable, MouseEvent as TuiMouseEvent, Renderable, Selection } from "@opentui/core"
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js"
import { history } from "./src/data/session.js"
import { normalize } from "./src/data/normalize.js"
import { summary, visible, type Filters } from "./src/data/aggregate.js"
import type { PromptTurn, Invocation, ToolOperation } from "./src/data/types.js"
import { display, money, preview, count } from "./src/ui/format.js"
const PANEL = "cost-explorer.panel"
const INACTIVE_ALPHA = 0.35
type Row = { id: string; depth: number; label: string; cost: number | null; tokens: number; item: PromptTurn | Invocation | ToolOperation; kind: "prompt" | "invocation" | "tool"; parent?: string; requests?: number; share?: number | null }
type DetailBlock = { kind: "header" | "text" | "json" | "blank"; text: string; lead?: boolean } | { kind: "metric"; label: string; value: string; note: string; lead?: boolean }
function Explorer(props: { panel: PanelInput }) {
  const context = usePlugin()
  const inactive = () => {
    const color = RGBA.clone(parseColor(context.theme.text.base))
    color.a = INACTIVE_ALPHA
    return color
  }
  const [turns, setTurns] = createSignal<PromptTurn[]>([])
  const [error, setError] = createSignal("")
  const [loading, setLoading] = createSignal(true)
  const [filter, setFilter] = createSignal<Filters>({ cost: "paid" })
  const [sort, setSort] = createSignal<"cost" | "time" | "input" | "cacheRead" | "reasoning" | "output" | "count">("time")
  const [graph, setGraph] = createSignal<"cost" | "tokens">("cost")
  const [expanded, setExpanded] = createSignal<Set<string>>(new Set())
  const [selected, setSelected] = createSignal("")
  const [offset, setOffset] = createSignal(0)
  const [detailOffset, setDetailOffset] = createSignal(0)
  const [detailFocus, setDetailFocus] = createSignal(false)
  const [revision, setRevision] = createSignal(0)
  const sessionID = () => props.panel.sessionID
  let sequence = 0
  let initial = true
  let root: BoxRenderable | undefined
  const load = async (id: string) => {
    const token = ++sequence
    setLoading(true)
    setError("")
    try {
      const records = await history(context.client, id)
      if (sessionID() === id && token === sequence) {
        const next = normalize(id, records)
        if (initial) {
          const totals = summary(next.flatMap(turn => turn.invocations))
          setGraph(totals.cost === 0 && totals.tokens.input.value + totals.tokens.output.value > 0 ? "tokens" : "cost")
          initial = false
        }
        setTurns(next)
      }
    } catch (cause) {
      if (sessionID() === id && token === sequence) setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      if (sessionID() === id && token === sequence) setLoading(false)
    }
  }
  createEffect(() => {
    const id = sessionID()
    setTurns([])
    setSelected("")
    setOffset(0)
    setDetailOffset(0)
    setExpanded(new Set<string>())
    setFilter({ cost: "paid" })
    setGraph("cost")
    initial = true
    void load(id)
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = context.data.listen(({ details }) => {
      if (details.type.startsWith("session.") && "data" in details && details.data && typeof details.data === "object"
        && "sessionID" in details.data && details.data.sessionID === id) {
        clearTimeout(timer)
        timer = setTimeout(() => setRevision(value => value + 1), 200)
      }
    })
    onCleanup(() => { clearTimeout(timer); stop() })
  })
  createEffect(() => { if (revision()) void load(sessionID()) })
  // Token view must include unpriced usage (e.g. subscription models), so it ignores the cost filter.
  const filtered = createMemo(() => visible(turns(), graph() === "tokens" ? { ...filter(), cost: "all" } : filter()))
  const turnStats = createMemo(() => new Map(filtered().map(turn => [turn.id, summary(turn.invocations)] as const)))
  const ordered = createMemo(() => {
    const field = sort()
    const stats = turnStats()
    const metric = (turn: PromptTurn) => field === "count" ? turn.invocations.length
      : field === "time" ? turn.createdAt ?? 0
      : field === "cost" ? stats.get(turn.id)?.cost ?? 0
      : stats.get(turn.id)?.tokens[field].value ?? 0
    return [...filtered()].sort((a, b) => metric(b) - metric(a))
  })
  const rows = createMemo(() => {
    const result: Row[] = []
    const stats = turnStats()
    const value = (item: ReturnType<typeof summary>) => graph() === "tokens" ? item.tokens.input.value + item.tokens.output.value : item.cost
    const total = [...stats.values()].reduce((sum, item) => sum + value(item), 0)
    for (const turn of ordered()) {
      const stat = stats.get(turn.id)
      const cost = stat?.cost ?? 0
      const tokens = (stat?.tokens.input.value ?? 0) + (stat?.tokens.output.value ?? 0)
      result.push({ id: `p:${turn.id}`, kind: "prompt", depth: 0, label: turn.text, requests: turn.invocations.length, cost, tokens, share: stat && total > 0 ? value(stat) / total : null, item: turn })
      if (!expanded().has(`p:${turn.id}`)) continue
      for (const [index, invocation] of turn.invocations.entries()) {
        const id = `i:${invocation.id}`
        const usage = summary([invocation])
        result.push({ id, kind: "invocation", depth: 1, label: `Request #${String(index + 1).padStart(2, "0")} · ${invocation.providerId ?? "?"}/${invocation.modelId ?? "?"}`, cost: invocation.costUsd, tokens: usage.tokens.input.value + usage.tokens.output.value, item: invocation, parent: `p:${turn.id}` })
        if (!expanded().has(id)) continue
        for (const tool of invocation.tools) result.push({ id: `t:${invocation.id}:${tool.id}`, kind: "tool", depth: 2, label: `${tool.name} · ${preview(display(tool.input), 48)}`, cost: null, tokens: 0, item: tool, parent: id })
      }
    }
    return result
  })
  const paneHeight = () => Math.max(4, Math.floor(((context.renderer.height ?? 30) - 6) / 2))
  createEffect(() => {
    const list = rows()
    if (!list.some(row => row.id === selected())) setSelected(list[0]?.id ?? "")
    setOffset(current => Math.min(current, Math.max(0, list.length - paneHeight())))
  })
  const selection = createMemo(() => rows().find(row => row.id === selected()))
  createEffect(() => { selected(); setDetailOffset(0) })
  const move = (delta: number) => {
    const index = Math.max(0, Math.min(rows().length - 1, rows().findIndex(row => row.id === selected()) + delta))
    setSelected(rows()[index]?.id ?? "")
    setOffset(current => index < current ? index : index >= current + paneHeight() ? index - paneHeight() + 1 : current)
  }
  const scrollDetail = (delta: number) => { setDetailOffset(current => Math.max(0, Math.min(current + delta, Math.max(0, detailRows().length - paneHeight())))) }
  const navigate = (delta: number) => detailFocus() ? scrollDetail(delta) : move(delta)
  const wheel = (event: TuiMouseEvent, scroll: (delta: number) => void) => {
    const info = event.scroll
    if (!info || (info.direction !== "up" && info.direction !== "down")) return
    event.stopPropagation()
    scroll((info.direction === "up" ? -1 : 1) * Math.max(1, info.delta))
  }
  const within = (node: Renderable | null) => {
    for (let current = node; current; current = current.parent) if (current === root) return true
    return false
  }
  const copySelection = (selection: Selection) => {
    if (!selection.selectedRenderables.some(within)) return
    const text = selection.getSelectedText()
    if (!text) return
    if (!context.renderer.copyToClipboardOSC52(text)) context.ui.toast.show({ message: "This terminal does not support clipboard copy", variant: "warning" })
  }
  context.renderer.on("selection", copySelection)
  onCleanup(() => context.renderer.off("selection", copySelection))
  const toggle = (open?: boolean) => {
    const row = selection()
    if (!row || row.kind === "tool") return
    const next = new Set(expanded())
    if (open ?? !next.has(row.id)) next.add(row.id)
    else next.delete(row.id)
    setExpanded(next)
  }
  const open = () => toggle(true)
  const collapse = () => {
    const row = selection()
    if (!row) return
    if (row.kind !== "prompt" && !expanded().has(row.id)) setSelected(row.parent ?? "")
    else toggle(false)
  }
  const chooseFilter = async () => {
    const value = await context.ui.dialog.select({ title: "Cost filter", options: ["paid", "all", "zero", "unknown"].map(value => ({ title: value, value })) })
    if (value) setFilter(current => ({ ...current, cost: value as Filters["cost"] }))
  }
  const chooseProvider = async () => {
    const providers = [...new Set(turns().flatMap(turn => turn.invocations.map(item => item.providerId).filter((value): value is string => !!value)))]
    const value = await context.ui.dialog.select({ title: "Provider", options: [{ title: "All", value: "" }, ...providers.map(value => ({ title: value, value }))] })
    if (value !== undefined) setFilter(current => ({ ...current, provider: value || undefined }))
  }
  const chooseModel = async () => {
    const models = [...new Set(turns().flatMap(turn => turn.invocations.map(item => item.modelId).filter((value): value is string => !!value)))]
    const value = await context.ui.dialog.select({ title: "Model", options: [{ title: "All", value: "" }, ...models.map(value => ({ title: value, value }))] })
    if (value !== undefined) setFilter(current => ({ ...current, model: value || undefined }))
  }
  const chooseSort = async () => {
    const options = ["cost", "time", "input", "cacheRead", "reasoning", "output", "count"]
    const value = await context.ui.dialog.select({ title: "Sort prompts", options: options.map(value => ({ title: value, value })) })
    if (value) setSort(value as ReturnType<typeof sort>)
  }
  const toggleGraph = () => setGraph(current => current === "cost" ? "tokens" : "cost")
  const search = async () => {
    const value = await context.ui.dialog.prompt({ title: "Search prompt, model or tool arguments", placeholder: filter().search ?? "" })
    if (value !== undefined) setFilter(current => ({ ...current, search: value }))
  }
  context.keymap.layer(() => ({ commands: [
    { bind: "j", run: () => navigate(1) }, { bind: "down", run: () => navigate(1) },
    { bind: "k", run: () => navigate(-1) }, { bind: "up", run: () => navigate(-1) },
    { bind: "return", run: () => toggle() }, { bind: "l", run: open }, { bind: "right", run: open },
    { bind: "h", run: collapse }, { bind: "left", run: collapse },
    { bind: "tab", run: () => { setDetailFocus(value => !value) } },
    { bind: "pagedown", run: () => { if (detailFocus()) scrollDetail(paneHeight()); else move(paneHeight()) } },
    { bind: "pageup", run: () => { if (detailFocus()) scrollDetail(-paneHeight()); else move(-paneHeight()) } },
    { bind: "s", run: chooseSort }, { bind: "g", run: toggleGraph }, { bind: "f", run: chooseFilter }, { bind: "p", run: chooseProvider },
    { bind: "m", run: chooseModel }, { bind: "/", run: search },
    { bind: "r", run: () => load(sessionID()) }, { bind: "q", run: props.panel.close }, { bind: "escape", run: props.panel.close },
  ] }))
  const stats = createMemo(() => summary(filtered().flatMap(turn => turn.invocations)))
  const header = (text: string): DetailBlock => ({ kind: "header", text })
  const plain = (text: string): DetailBlock => ({ kind: "text", text })
  const blank = (): DetailBlock => ({ kind: "blank", text: "" })
  const metric = (label: string, value: string, note = ""): DetailBlock => ({ kind: "metric", label, value, note })
  const json = (value: unknown): DetailBlock => ({ kind: "json", text: display(value) })
  const textBlocks = (text: string): DetailBlock[] => {
    const result: DetailBlock[] = []
    let buffer: string[] = []
    let fence = ""
    const flush = () => {
      if (!buffer.length) return
      const content = buffer.join("\n")
      result.push(fence.startsWith("json") ? json(content) : plain(content))
      buffer = []
    }
    for (const line of text.split("\n")) {
      const match = /^\s*```\s*([A-Za-z0-9_-]*)\s*$/.exec(line)
      if (!match) { buffer.push(line); continue }
      if (fence) { flush(); fence = "" }
      else { flush(); fence = match[1].toLowerCase() || "text" }
    }
    flush()
    return result.length ? result : [plain(text)]
  }
  const tokenMetrics = (usage: ReturnType<typeof summary>["tokens"]): DetailBlock[] =>
    (["input", "cacheRead", "cacheWrite", "output", "reasoning"] as const)
      .map(field => metric(({ input: "Fresh input", cacheRead: "Cache reads", cacheWrite: "Cache writes", output: "Output", reasoning: "Reasoning" })[field],
        usage[field].coverage ? count(usage[field].value) : "—", `${usage[field].coverage} measured`))
  const timestamp = (value: number | null) => value === null ? "Unavailable" : new Date(value).toLocaleString()
  const percent = (value: number | null | undefined) => value == null ? "—" : `${(value * 100).toFixed(2)}%`
  const details = createMemo<DetailBlock[]>(() => {
    const row = selection()
    if (!row) return [plain("Select a record")]
    if (row.kind === "tool") {
      const tool = row.item as ToolOperation
      const parent = rows().find(item => item.id === row.parent)
      return [
        header(`TOOL  ${tool.name} · ${tool.status ?? "unknown"}`),
        metric("Parent request cost", money(parent?.cost ?? null), "not a tool charge"),
        metric("Started", timestamp(tool.startedAt)),
        metric("Finished", timestamp(tool.completedAt)),
        blank(),
        header("ARGUMENTS"),
        json(tool.input),
        blank(),
        header("RESULT"),
        json(tool.output),
        blank(),
        plain(`Tool ID: ${tool.id}`),
      ]
    }
    if (row.kind === "invocation") {
      const item = row.item as Invocation
      const usage = summary([item])
      return [
        header("MODEL INVOCATION (RECORDED)"),
        plain(`${item.providerId ?? "Unknown provider"} / ${item.modelId ?? "Unknown model"}`),
        blank(),
        metric("Recorded cost (USD)", money(item.costUsd)),
        metric("Tool invocations", count(item.tools.length)),
        ...tokenMetrics(usage.tokens),
        metric("Finish", item.finish ?? "pending"),
        metric("Started", timestamp(item.createdAt)),
        metric("Finished", timestamp(item.completedAt)),
        blank(),
        header("RECORDED TEXT"),
        ...textBlocks(item.text.length ? item.text.join("\n") : "Unavailable"),
        blank(),
        header("REASONING"),
        ...textBlocks(item.reasoning.length ? item.reasoning.join("\n") : "Unavailable"),
        blank(),
        plain(`Request ID: ${item.id}`),
      ]
    }
    const turn = row.item as PromptTurn
    const usage = summary(turn.invocations)
    return [
      header("PROMPT"),
      ...textBlocks(turn.text),
      blank(),
      metric("Recorded cost (USD)", money(usage.cost)),
      metric("Model invocations", count(turn.invocations.length), `${usage.tokens.input.coverage} measured`),
      metric("Tool invocations", count(usage.tools), "not separate charges"),
      ...tokenMetrics(usage.tokens),
      metric("Created", timestamp(turn.createdAt)),
    ]
  })
  const maxBar = createMemo(() => Math.max(0, ...ordered().map(turn => {
    const stats = turnStats().get(turn.id)
    return graph() === "tokens" ? (stats?.tokens.input.value ?? 0) + (stats?.tokens.output.value ?? 0) : stats?.cost ?? 0
  })))
  const bar = (value: number) => value > 0 && maxBar() > 0 ? "█".repeat(Math.max(1, Math.round(18 * value / maxBar()))) : "·"
  const rowLabel = (row: Row) => {
    const columnWidth = Math.max(16, Math.floor(props.panel.width * 0.48))
    const width = Math.max(8, columnWidth - row.depth * 2)
    const suffix = row.kind === "prompt" ? ` (${row.requests})` : ""
    return (preview(row.label, Math.max(0, width - suffix.length)) + suffix).slice(0, width).padEnd(width)
  }
  const amount = (row: Row) => row.kind === "tool" ? "—" : (graph() === "tokens" ? count(row.tokens) : money(row.cost)).padStart(12)
  const detailRows = createMemo(() => {
    const width = Math.max(24, props.panel.width - 6)
    const result: DetailBlock[] = []
    for (const block of details()) {
      if (block.kind === "metric") { result.push(block); continue }
      for (const line of block.text.split("\n")) {
        if (!line) { result.push(blank()); continue }
        for (let index = 0; index < line.length; index += width) result.push({ kind: block.kind, text: line.slice(index, index + width) })
      }
    }
    if (result[0]) result[0] = { ...result[0], lead: true }
    return result
  })
  const jsonParts = (line: string) => {
    const parts: { text: string; color: typeof context.theme.text.base }[] = []
    const token = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}\[\],:])/g
    let cursor = 0
    for (const match of line.matchAll(token)) {
      const index = match.index ?? 0
      if (index > cursor) parts.push({ text: line.slice(cursor, index), color: context.theme.text.base })
      if (match[1]) {
        parts.push({ text: match[1], color: match[2] ? context.theme.syntax.variable : context.theme.syntax.string })
        if (match[2]) parts.push({ text: match[2], color: context.theme.syntax.punctuation })
      } else if (match[3]) parts.push({ text: match[3], color: context.theme.syntax.number })
      else if (match[4]) parts.push({ text: match[4], color: context.theme.syntax.keyword })
      else if (match[5]) parts.push({ text: match[5], color: context.theme.syntax.punctuation })
      cursor = index + match[0].length
    }
    if (cursor < line.length) parts.push({ text: line.slice(cursor), color: context.theme.text.base })
    return parts
  }
  const detailView = (row: DetailBlock, focused: boolean) => {
    if (!focused) {
      const line = row.kind === "metric" ? `${row.label.padEnd(22)} ${row.value.padStart(13)}${row.note ? `   ${row.note}` : ""}` : row.text
      return <text fg={inactive()}>{line}</text>
    }
    if (row.kind === "metric") {
      const numeric = /^[$-]?[\d,.%]+$/.test(row.value.trim())
      return <text><span style={{ fg: context.theme.text.base }}>{row.label.padEnd(22)} </span><span style={{ fg: numeric ? context.theme.syntax.number : context.theme.syntax.string }}>{row.value.padStart(13)}</span>{row.note ? <span style={{ fg: context.theme.text.base }}>   {row.note}</span> : null}</text>
    }
    if (row.kind === "header") return <text fg={row.lead ? context.theme.syntax.keyword : context.theme.syntax.type}>{row.text}</text>
    if (row.kind === "json") return <text><For each={jsonParts(row.text)}>{part => <span style={{ fg: part.color }}>{part.text}</span>}</For></text>
    return <text fg={context.theme.text.base}>{row.text}</text>
  }
  return <Show when={loading() || !!error() || filtered().length > 0} fallback={<box flexGrow={1} justifyContent="center" alignItems="center"><text fg={context.theme.text.muted}>No recorded usage for {sessionID()}</text></box>}>
    <box ref={element => { root = element }} flexDirection="column" flexGrow={1} paddingLeft={1} paddingRight={1}>
      <box flexDirection="row" justifyContent="center"><text><span style={{ fg: context.theme.syntax.keyword }}>Cost Explorer</span><span style={{ fg: context.theme.syntax.number }}>  {graph() === "tokens" ? `${count(stats().tokens.input.value + stats().tokens.output.value)} tokens` : money(stats().cost)}</span></text></box>
      <text fg={context.theme.text.muted}>{`${stats().known} known-cost records · ${stats().tools} tool entries · Cache hit ${stats().cacheHit === null ? "—" : (stats().cacheHit! * 100).toFixed(2) + "%"}`}</text>
      <Show when={error()}><text fg={context.theme.text.base}>History error: {error()} · press r to retry; displayed records may be stale</text></Show>
      <Show when={loading()}><text fg={context.theme.text.muted}>Loading history…</text></Show>
      <box height={1} />
      <box flexDirection="row" height={paneHeight()} onMouseScroll={event => wheel(event, move)}>
        <box flexDirection="column">
          <For each={rows().slice(offset(), offset() + paneHeight())}>{row =>
            <box flexDirection="row">
              <text><span style={{ fg: row.id === selected() && !detailFocus() ? context.theme.text.selection : inactive() }}>{row.id === selected() && !detailFocus() ? "› " : "  "}{'  '.repeat(row.depth)}{row.kind === "tool" ? "•" : expanded().has(row.id) ? "▼" : "▶"} </span><span style={{ fg: detailFocus() ? inactive() : row.id === selected() ? context.theme.text.selection : context.theme.text.base }}>{rowLabel(row)}</span><span style={{ fg: detailFocus() ? inactive() : context.theme.syntax.number }}>  {amount(row)}</span></text>
              <Show when={row.kind === "prompt" && props.panel.width >= 105}><text fg={detailFocus() ? inactive() : context.theme.syntax.string}> {bar(graph() === "tokens" ? row.tokens : row.cost ?? 0).padEnd(18)}</text></Show>
              <Show when={row.kind === "prompt" && props.panel.width >= 72}><text fg={detailFocus() ? inactive() : context.theme.syntax.string}> {percent(row.share).padStart(7)}</text></Show>
            </box>}
          </For>
        </box>
      </box>
      <box height={1} />
      <box flexDirection="row" height={paneHeight()} overflow="hidden" onMouseScroll={event => wheel(event, scrollDetail)}>
        <Show when={selection()}><box flexDirection="column"><For each={detailRows().slice(detailOffset(), detailOffset() + paneHeight())}>{row => <Show when={detailFocus()} fallback={detailView(row, false)}>{detailView(row, true)}</Show>}</For></box></Show>
      </box>
      <box height={1} />
      <box flexDirection="row" justifyContent="flex-end"><text fg={context.theme.text.muted}>{props.panel.width < 40 ? "Tab · f · g · s · /" : props.panel.width < 72 ? "Tab · f filter · g graph · s sort · / search" : "Tab · f cost · g graph · p provider · m model · s sort · / search"}</text></box>
    </box>
  </Show>
}
export default Plugin.define({
  id: "cost-explorer.tui",
  setup(context) {
    const stopPanel = context.ui.slot({ append: "session.panel", render: panel => <Show when={panel.name === PANEL}><Explorer panel={panel} /></Show> })
    const stopApp = context.ui.slot({ append: "app", render: () => {
      context.keymap.layer(() => ({ mode: "global", commands: [{
        id: "cost-explorer.open", title: "Cost explorer", group: "Session", palette: true,
        slash: { name: "cost" }, enabled: () => context.ui.router.current().type === "session",
        run: () => { context.ui.panel.open(PANEL, { presentation: "fullscreen" }) },
      }] }))
      return null
    } })
    return () => { stopApp(); stopPanel() }
  },
})
