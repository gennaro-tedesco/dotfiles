// Reads complete current-session history using the public paginated client.
 // Repeated cursors are treated as an incomplete response, not an empty session.
import type { OpenCodeClient, SessionMessageInfo } from "@opencode/client"
export async function history(client: OpenCodeClient, sessionID: string): Promise<SessionMessageInfo[]> {
  const messages: SessionMessageInfo[] = []
  const cursors = new Set<string>()
  let cursor: string | undefined
  do {
    const page = await client.message.list(cursor ? { sessionID, cursor, limit: 200 } : { sessionID, order: "asc", limit: 200 })
    messages.push(...page.data)
    cursor = page.cursor.next ?? undefined
    if (cursor && cursors.has(cursor)) throw new Error(`Incomplete history: repeated cursor after ${messages.length} records`)
    if (cursor) cursors.add(cursor)
  } while (cursor)
  return messages
}