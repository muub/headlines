import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  claudeHeadlines,
  claudeReply,
  type ClaudeHandler,
  fakeNetwork,
  fakeNextCache,
  rewriteWith,
} from './helpers'

vi.mock('next/cache', () => fakeNextCache())

const story = { title: 'You won’t believe what the council did', summary: 'The council voted 7 to 2 to close the library.' }
const plain = 'Council votes 7 to 2 to close library'

// A fresh module per test gives each one an empty cache and queue.
async function load() {
  vi.resetModules()
  return (await import('@/lib/rewrite')).rewriteTitle
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('rewriting', () => {
  it('returns the rewritten headline', async () => {
    fakeNetwork({ claude: rewriteWith(() => plain) })
    expect(await (await load())(story)).toBe(plain)
  })

  it('sends headlines in batches of at most 20 and matches replies by id', async () => {
    const batches = fakeNetwork({
      claude: (stories) =>
        claudeHeadlines(stories.map(({ id, title }) => ({ id, headline: `Plain ${title}` })).reverse()),
    })
    const rewriteTitle = await load()
    const titles = Array.from({ length: 45 }, (_, i) => `Story ${i}`)
    const results = await Promise.all(titles.map((title) => rewriteTitle({ title, summary: null })))
    expect(results).toEqual(titles.map((title) => `Plain ${title}`))
    expect(batches.map((b) => b.length)).toEqual([20, 20, 5])
  })

  it('does not ask again for a headline it has already rewritten', async () => {
    const batches = fakeNetwork({ claude: rewriteWith(() => plain) })
    const rewriteTitle = await load()
    await rewriteTitle(story)
    expect(await rewriteTitle(story)).toBe(plain)
    expect(batches).toHaveLength(1)
  })
})

describe('rejected rewrites', () => {
  it.each([
    ['contains a number missing from the source', 'Council votes 8 to 2 to close library'],
    ['is blank', '   '],
    ['is far too long', 'Council closes library '.repeat(20)],
  ])('keeps the original title when the rewrite %s', async (_, headline) => {
    fakeNetwork({ claude: rewriteWith(() => headline) })
    expect(await (await load())(story)).toBe(story.title)
  })
})

describe('when the API is unavailable', () => {
  const untilAborted: ClaudeHandler = (_, signal) =>
    new Promise((_, reject) => {
      const abort = () => reject(new DOMException('Aborted', 'AbortError'))
      if (signal?.aborted) abort()
      signal?.addEventListener('abort', abort)
    })

  it.each<[string, ClaudeHandler]>([
    ['the connection fails', () => Promise.reject(new TypeError('fetch failed'))],
    ['the server errors', () => Response.json({ type: 'error', error: { type: 'api_error', message: 'down' } }, { status: 500 })],
    ['the key is rejected', () => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'no' } }, { status: 401 })],
    ['the request is declined', () => claudeReply(null, 'refusal')],
    ['the output does not match the schema', () => claudeReply('{"headlines":[]}', 'schema_enforcement_failed')],
    ['the reply is broken JSON', () => claudeReply('{"headlines": [{"id":0,')],
    ['the headline is missing from the reply', () => claudeHeadlines([])],
  ])('returns the original title when %s', async (_, claude) => {
    const batches = fakeNetwork({ claude })
    expect(await (await load())(story)).toBe(story.title)
    expect(batches.length).toBeGreaterThan(0)
  })

  it('returns the original title when there are no credentials', async () => {
    fakeNetwork({ claude: () => Response.json({}, { status: 401 }) })
    vi.stubEnv('ANTHROPIC_API_KEY', undefined)
    expect(await (await load())(story)).toBe(story.title)
  })

  it('gives up on a request that never finishes', async () => {
    const realTimeout = AbortSignal.timeout.bind(AbortSignal)
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => realTimeout(20))
    fakeNetwork({ claude: untilAborted })
    expect(await (await load())(story)).toBe(story.title)
    // Next.js abandons a static page after 60 seconds, so the real deadline must be well inside that.
    expect(timeout.mock.calls[0][0]).toBeLessThanOrEqual(30_000)
  })

  it('tries again after a failure', async () => {
    let up = false
    fakeNetwork({ claude: (s, signal) => (up ? rewriteWith(() => plain)(s, signal) : claudeReply(null, 'refusal')) })
    const rewriteTitle = await load()
    expect(await rewriteTitle(story)).toBe(story.title)
    up = true
    expect(await rewriteTitle(story)).toBe(plain)
  })

  it('loses only the batch that failed', async () => {
    fakeNetwork({
      claude: (s, signal) =>
        s.some(({ title }) => title === 'Story 0') ? claudeReply(null, 'refusal') : rewriteWith((t) => `Plain ${t}`)(s, signal),
    })
    const rewriteTitle = await load()
    const titles = Array.from({ length: 21 }, (_, i) => `Story ${i}`)
    const results = await Promise.all(titles.map((title) => rewriteTitle({ title, summary: null })))
    expect(results.slice(0, 20)).toEqual(titles.slice(0, 20))
    expect(results[20]).toBe('Plain Story 20')
  })
})
