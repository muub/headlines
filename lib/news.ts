export type Headline = {
  title: string
  link: string
  image: string | null
  publishedAt: string | null
}

export type SourceFeed = {
  id: string
  name: string
  homepage: string
  headlines: Headline[]
  ok: boolean
}

type SourceConfig = {
  id: string
  name: string
  homepage: string
  feedUrl: string
  // Google News appends " - Outlet" to every title; strip it for a clean headline.
  stripSuffix?: boolean
}

const googleNewsSite = (domain: string) =>
  `https://news.google.com/rss/search?q=when:1d+site:${domain}&hl=en-US&gl=US&ceid=US:en`

// AP and Reuters no longer publish official public RSS feeds, so their stories
// are pulled via Google News results restricted to each outlet's own domain.
const SOURCES: SourceConfig[] = [
  {
    id: 'ap',
    name: 'Associated Press',
    homepage: 'https://apnews.com',
    feedUrl: googleNewsSite('apnews.com'),
    stripSuffix: true,
  },
  {
    id: 'reuters',
    name: 'Reuters',
    homepage: 'https://www.reuters.com',
    feedUrl: googleNewsSite('reuters.com'),
    stripSuffix: true,
  },
  {
    id: 'npr',
    name: 'NPR',
    homepage: 'https://www.npr.org',
    feedUrl: 'https://feeds.npr.org/1001/rss.xml',
  },
  {
    id: 'bbc',
    name: 'BBC News',
    homepage: 'https://www.bbc.com/news',
    feedUrl: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  },
  {
    id: 'pbs',
    name: 'PBS NewsHour',
    homepage: 'https://www.pbs.org/newshour',
    feedUrl: 'https://www.pbs.org/newshour/feeds/rss/headlines',
  },
]

const HEADLINES_PER_SOURCE = 6
const REVALIDATE_SECONDS = 600

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

function decodeEntities(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const num = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(num) ? String.fromCodePoint(num) : match
    }
    return ENTITIES[code.toLowerCase()] ?? match
  })
}

function readTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'))
  if (!match) return null
  const raw = match[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  return decodeEntities(raw).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function isSafeLink(link: string) {
  try {
    const url = new URL(link)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function readImage(item: string): string | null {
  const candidates = [
    ...item.matchAll(/<media:(?:content|thumbnail)[^>]*\burl=["']([^"']+)["']/gi),
    ...item.matchAll(/<enclosure[^>]*\burl=["']([^"']+)["'][^>]*type=["']image/gi),
    ...decodeEntities(item).matchAll(/<img[^>]*\bsrc=["']([^"']+)["']/gi),
  ].map((m) => decodeEntities(m[1]))

  // NPR embeds a 1px tracking pixel alongside the real photo.
  const url = candidates.find((src) => isSafeLink(src) && !/tracking|pixel/i.test(src))
  if (!url) return null
  // BBC thumbnails default to 240px wide; request a sharper rendition.
  return url.replace(/(ichef\.bbci\.co\.uk\/ace\/standard\/)240\//, '$1480/')
}

function parseItems(xml: string, source: SourceConfig): Headline[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
  const seen = new Set<string>()
  const headlines: Headline[] = []

  for (const item of items) {
    let title = readTag(item, 'title')
    const link = readTag(item, 'link')
    if (!title || !link || !isSafeLink(link)) continue

    if (source.stripSuffix) {
      const outlet = readTag(item, 'source')
      const suffix = outlet ? ` - ${outlet}` : null
      if (suffix && title.endsWith(suffix)) title = title.slice(0, -suffix.length).trim()
    }

    const key = title.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const pubDate = readTag(item, 'pubDate')
    const parsed = pubDate ? new Date(pubDate) : null
    headlines.push({
      title,
      link,
      image: readImage(item),
      publishedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
    })
  }

  return headlines
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .slice(0, HEADLINES_PER_SOURCE)
}

async function fetchSource(source: SourceConfig): Promise<SourceFeed> {
  const base = { id: source.id, name: source.name, homepage: source.homepage }
  try {
    const res = await fetch(source.feedUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; HeadlinesReader/1.0)' },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return { ...base, headlines: [], ok: false }
    const headlines = parseItems(await res.text(), source)
    return { ...base, headlines, ok: headlines.length > 0 }
  } catch {
    return { ...base, headlines: [], ok: false }
  }
}

export async function getWire(): Promise<SourceFeed[]> {
  return Promise.all(SOURCES.map(fetchSource))
}
