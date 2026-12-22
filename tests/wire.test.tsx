import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import { claudeReply, type ClaudeHandler, fakeNetwork, fakeNextCache, photo, rewriteWith, rss } from './helpers'

vi.mock('next/cache', () => fakeNextCache())

const pages = {
  'feeds.npr.org': rss([
    { title: 'Lead teaser', minutesAgo: 1, extra: photo('https://img.test/lead.jpg') },
    { title: 'Column teaser', minutesAgo: 90 },
  ]),
}

async function render(claude: ClaudeHandler) {
  fakeNetwork({ pages, claude })
  vi.resetModules()
  const { Wire } = await import('@/components/wire')
  return renderToStaticMarkup(await Wire())
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

it('shows rewritten headlines with the original wording underneath', async () => {
  const html = await render(rewriteWith((title) => `Plain ${title}`))
  for (const title of ['Lead teaser', 'Column teaser']) {
    expect(html).toContain(`>Plain ${title}</a>`)
    expect(html).toContain(`Originally: “${title}”`)
  }
})

it('shows the original headlines on the page when the rewrite API is down', async () => {
  const html = await render(() => claudeReply(null, 'refusal'))
  expect(html).toContain('>Lead teaser</a>')
  expect(html).toContain('>Column teaser</a>')
  expect(html).not.toContain('Originally:')
})

it('shows a notice for outlets whose feed is down', async () => {
  const html = await render(rewriteWith((title) => title))
  expect(html.match(/Dispatches from this desk are unavailable/g)).toHaveLength(9)
})
