import { execFile } from "node:child_process"
import { watch } from "node:fs"
import { promisify } from "node:util"
import { createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { Plugin, usePlugin } from "@opencode/plugin/tui"

type Change = { path: string; status: string }

const run = promisify(execFile)

async function changes(root: string): Promise<Change[] | undefined> {
  try {
    await run("git", ["rev-parse", "--is-inside-work-tree"], { cwd: root })
    const { stdout } = await run("git", ["status", "--porcelain=v1", "-z"], { cwd: root })
    const entries = stdout.split("\0")
    const result: Change[] = []
    for (let index = 0; index < entries.length - 1; index++) {
      const entry = entries[index]
      const status = entry.slice(0, 2)
      result.push({ status, path: entry.slice(3) })
      if (status.includes("R") || status.includes("C")) index++
    }
    return result
  } catch {
    return undefined
  }
}

function GitChanges(props: { root: string }) {
  const context = usePlugin()
  const [items, setItems] = createSignal<Change[] | undefined>()
  const [collapsed, setCollapsed] = createSignal(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const refresh = async () => setItems(await changes(props.root))

  onMount(() => {
    void refresh()
    const watcher = watch(props.root, { recursive: true }, () => {
      clearTimeout(timer)
      timer = setTimeout(() => void refresh(), 100)
    })
    onCleanup(() => {
      clearTimeout(timer)
      watcher.close()
    })
  })

  const openDiff = () => {
    context.ui.panel.open("diff", { presentation: "fullscreen" })
  }

  return (
    <Show when={items()}>
      <box flexDirection="column" marginTop={1}>
        <box onMouseDown={() => setCollapsed(!collapsed())}>
          <text fg={context.theme.text.base}>{collapsed() ? "▶" : "▼"} Changes</text>
        </box>
        <Show when={!collapsed()}>
          <Show when={items()!.length} fallback={<text fg={context.theme.text.muted}>No changes</text>}>
            <For each={items()}>
              {(change) => (
                <box flexDirection="row" onMouseDown={openDiff}>
                  <text>
                    <span style={{ fg: context.theme.syntax.keyword }}>{change.status} </span>
                    <span style={{ fg: context.theme.text.base }}>{change.path}</span>
                  </text>
                </box>
              )}
            </For>
          </Show>
        </Show>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: "git-changes",
  setup(context) {
    const root = context.location?.directory ?? context.data.location.default().directory
    const stopSidebar = context.ui.slot({
      append: "sidebar.content",
      render: () => <GitChanges root={root} />,
    })
    return () => stopSidebar()
  },
})
