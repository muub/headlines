import { vi } from 'vitest'

/** Stands in for Next's cache: remembers results by arguments and, like Next, never stores a rejection. */
export function fakeNextCache() {
  return {
    unstable_cache: <A extends unknown[], R>(fn: (...args: A) => Promise<R>) => {
      const store = new Map<string, R>()
      return async (...args: A): Promise<R> => {
        const key = JSON.stringify(args)
        if (!store.has(key)) store.set(key, await fn(...args))
        return store.get(key) as R
      }
    },
  }
}

export type Item = { title: string; link?: string; description?: string; minutesAgo?: number; extra?: string }

export function rss(items: Item[]) {
  const entries = items.map(({ title, link, description, minutesAgo = 60, extra = '' }) => {
    const url = link ?? `https://example.com/${encodeURIComponent(title)}`
    return `<item>
      <title><![CDATA[${title}]]></title>
      <link>${url}</link>
      ${description ? `<description><![CDATA[${description}]]></description>` : ''}
      <pubDate>${new Date(Date.now() - minutesAgo * 60_000).toUTCString()}</pubDate>
      ${extra}
    </item>`
  })
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>${entries.join('')}</channel></rss>`
}

export const photo = (url: string) => `<media:content url="${url}" medium="image" />`

export type SentStory = { id: number; title: string; summary: string | null }
export type ClaudeHandler = (stories: SentStory[], signal: AbortSignal | null | undefined) => Response | Promise<Response>

export function claudeReply(text: string | null, stopReason = 'end_turn') {
  return Response.json({
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'test',
    stop_reason: stopReason,
    content: text === null ? [] : [{ type: 'text', text }],
    usage: { input_tokens: 1, output_tokens: 1 },
  })
}

export const claudeHeadlines = (headlines: { id: number; headline: string }[]) =>
  claudeReply(JSON.stringify({ headlines }))

/** Replies with `rewrite(title)` for every story sent. */
export const rewriteWith =
  (rewrite: (title: string) => string): ClaudeHandler =>
  (stories) =>
    claudeHeadlines(stories.map(({ id, title }) => ({ id, headline: rewrite(title) })))

/**
 * Replaces the network. `pages` maps part of a URL to its body, or to an Error
 * to throw. Any other URL is a 404. Returns the batches sent to Claude.
 */
export function fakeNetwork({ pages = {}, claude }: { pages?: Record<string, string | Error>; claude?: ClaudeHandler }) {
  const batches: SentStory[][] = []
  vi.stubEnv('ANTHROPIC_API_KEY', 'test-key')
  vi.stubEnv('ANTHROPIC_BASE_URL', 'https://claude.test')
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.startsWith('https://claude.test')) {
      const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] }
      const stories = JSON.parse(body.messages[0].content) as SentStory[]
      batches.push(stories)
      return claude ? claude(stories, init?.signal) : rewriteWith((title) => title)(stories, init?.signal)
    }
    const match = Object.keys(pages).find((part) => url.includes(part))
    if (!match) return new Response('Not found', { status: 404 })
    const page = pages[match]
    if (page instanceof Error) throw page
    return new Response(page)
  })
  return batches
}
