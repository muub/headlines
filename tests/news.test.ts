import { beforeEach, describe, expect, it, vi } from 'vitest'
import { claudeReply, fakeNetwork, fakeNextCache, photo, rewriteWith, rss } from './helpers'

vi.mock('next/cache', () => fakeNextCache())

const NPR = 'feeds.npr.org'
const BBC = 'feeds.bbci.co.uk'
const NYT = 'rss.nytimes.com'
const AP = 'site:apnews.com'

async function load() {
  vi.resetModules()
  const { getWire } = await import('@/lib/news')
  const wire = await getWire()
  return { ...wire, source: (id: string) => wire.sources.find((s) => s.id === id)! }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('reading feeds', () => {
  it('cleans up titles and summaries', async () => {
    fakeNetwork({
      pages: {
        [NPR]: rss([
          {
            title: 'Fish &amp; chips: Britain&#8217;s   favourite',
            description: '<p>Sales of fish &amp; chips rose <b>sharply</b> across Britain.</p>',
          },
        ]),
      },
    })
    const [headline] = (await load()).source('npr').headlines
    expect(headline.title).toBe('Fish & chips: Britain’s favourite')
    expect(headline.summary).toBe('Sales of fish & chips rose sharply across Britain.')
  })

  it('shortens long summaries at a word and drops ones that repeat the title', async () => {
    fakeNetwork({
      pages: {
        [NPR]: rss([
          { title: 'Long one', description: 'word '.repeat(100), minutesAgo: 1 },
          { title: 'A title that is repeated', description: 'A title that is repeated in the description', minutesAgo: 2 },
        ]),
      },
    })
    const [long, repeated] = (await load()).source('npr').headlines
    expect(long.summary).toMatch(/word…$/)
    expect(long.summary!.length).toBeLessThanOrEqual(241)
    expect(repeated.summary).toBeNull()
  })

  it('drops duplicates and unsafe links, and keeps the five newest', async () => {
    const items = Array.from({ length: 7 }, (_, i) => ({ title: `Item ${i}`, minutesAgo: 70 - i * 10 }))
    fakeNetwork({
      pages: {
        [NPR]: rss([
          ...items,
          { title: 'ITEM 6', link: 'https://example.com/copy', minutesAgo: 1 },
          { title: 'Bad link', link: 'javascript:alert(1)', minutesAgo: 0 },
        ]),
      },
    })
    const titles = (await load()).source('npr').headlines.map((h) => h.title)
    expect(titles).toEqual(['Item 6', 'Item 5', 'Item 4', 'Item 3', 'Item 2'])
  })

  it('removes the outlet name and ignores the description in Google News results', async () => {
    fakeNetwork({
      pages: {
        [AP]: rss([
          {
            title: 'Senate passes budget - AP News',
            description: 'A long description that only repeats what the title says',
            extra: '<source url="https://apnews.com">AP News</source>',
          },
        ]),
      },
    })
    expect((await load()).source('ap').headlines[0]).toMatchObject({ title: 'Senate passes budget', summary: null })
  })

  it('skips tracking pixels when choosing a photo', async () => {
    fakeNetwork({
      pages: {
        [NPR]: rss([
          { title: 'Lead with photo', minutesAgo: 1, extra: photo('https://img.test/lead.jpg') },
          {
            title: 'Second entry',
            minutesAgo: 90,
            extra: photo('https://img.test/tracking.gif') + photo('https://img.test/real.jpg'),
          },
        ]),
      },
    })
    expect((await load()).source('npr').headlines[0].image).toBe('https://img.test/real.jpg')
  })

  it('marks a failed feed as unavailable and still shows the others', async () => {
    fakeNetwork({ pages: { [NPR]: new TypeError('fetch failed'), [BBC]: rss([{ title: 'Still here' }]) } })
    const wire = await load()
    expect(wire.sources).toHaveLength(10)
    expect(wire.source('npr')).toMatchObject({ ok: false, headlines: [] })
    expect(wire.source('bbc').ok).toBe(true)
    expect(wire.source('bbc').headlines[0].title).toBe('Still here')
  })

  it('survives every feed being down', async () => {
    fakeNetwork({})
    const wire = await load()
    expect(wire.frontPage).toBeNull()
    expect(wire.sources.every((s) => !s.ok)).toBe(true)
  })
})

describe('front page', () => {
  const quake = {
    [NPR]: rss([
      { title: 'Earthquake strikes northern Chile coast', link: 'https://npr.test/quake', minutesAgo: 120 },
      { title: 'Bakery wins pastry award', minutesAgo: 1, extra: photo('https://img.test/cake.jpg') },
    ]),
    [BBC]: rss([
      {
        title: 'Chile earthquake: coast evacuated',
        link: 'https://bbc.test/quake',
        description: 'Thousands left the coast after the earthquake struck.',
        minutesAgo: 120,
        extra: photo('https://img.test/quake.jpg'),
      },
    ]),
    [NYT]: rss([{ title: 'Powerful earthquake hits Chile', link: 'https://nyt.test/quake', minutesAgo: 120 }]),
  }

  it('leads with the story most outlets carry, using a version that has a photo', async () => {
    fakeNetwork({ pages: quake })
    const { frontPage, source } = await load()
    expect(frontPage).toMatchObject({
      sourceId: 'bbc',
      outletCount: 3,
      headline: { link: 'https://bbc.test/quake', image: 'https://img.test/quake.jpg' },
    })
    expect(frontPage!.alsoCovering.map((a) => a.link).sort()).toEqual(['https://npr.test/quake', 'https://nyt.test/quake'])
    // The lead is not repeated in its outlet's column.
    expect(source('bbc').headlines).toEqual([])
  })

  it('uses the article page’s preview image when no feed has a photo', async () => {
    fakeNetwork({
      pages: {
        [NPR]: rss([{ title: 'Ferry service resumes', link: 'https://npr.test/ferry' }]),
        'npr.test/ferry': '<html><head><meta property="og:image" content="https://img.test/ferry.jpg"></head></html>',
      },
    })
    expect((await load()).frontPage!.headline.image).toBe('https://img.test/ferry.jpg')
  })

  it('rewrites every headline shown and keeps the outlets’ wording', async () => {
    fakeNetwork({ pages: quake, claude: rewriteWith((title) => `Plain: ${title}`) })
    const { frontPage, source } = await load()
    const shown = [frontPage!.headline, ...frontPage!.alsoCovering, ...source('npr').headlines, ...source('nyt').headlines]
    expect(shown).toHaveLength(6)
    for (const h of shown) expect(h.title).toBe(`Plain: ${h.originalTitle}`)
  })

  it('leaves originalTitle empty when the title did not change', async () => {
    fakeNetwork({ pages: quake })
    expect((await load()).frontPage!.headline.originalTitle).toBeNull()
  })

  it('rewrites from the outlet’s own entry, not a summary borrowed from another', async () => {
    const pages = {
      ...quake,
      [NPR]: rss([
        {
          title: 'Earthquake strikes northern Chile coast',
          link: 'https://npr.test/quake',
          minutesAgo: 1,
          extra: photo('https://img.test/npr.jpg'),
        },
      ]),
    }
    const batches = fakeNetwork({ pages })
    const { frontPage } = await load()
    expect(frontPage).toMatchObject({ sourceId: 'npr', headline: { summary: expect.stringContaining('Thousands left') } })
    const sent = batches.flat().find((s) => s.title === 'Earthquake strikes northern Chile coast')
    expect(sent!.summary).toBeNull()
  })

  it('shows every original headline when the rewrite API is down', async () => {
    fakeNetwork({ pages: quake, claude: () => claudeReply(null, 'refusal') })
    const { frontPage, source } = await load()
    expect(frontPage!.headline).toMatchObject({ title: 'Chile earthquake: coast evacuated', originalTitle: null })
    expect(source('npr').headlines.map((h) => h.title)).toEqual([
      'Bakery wins pastry award',
      'Earthquake strikes northern Chile coast',
    ])
  })
})
