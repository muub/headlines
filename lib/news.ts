import { rewriteTitle } from '@/lib/rewrite'

export type Headline = {
  title: string
  // The outlet's own wording, set only when the title has been rewritten.
  originalTitle: string | null
  link: string
  summary: string | null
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
  // Its descriptions only repeat the title as a link, so they are not used as snippets.
  viaGoogleNews?: boolean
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
    viaGoogleNews: true,
  },
  {
    id: 'reuters',
    name: 'Reuters',
    homepage: 'https://www.reuters.com',
    feedUrl: googleNewsSite('reuters.com'),
    viaGoogleNews: true,
  },
  {
    id: 'nyt',
    name: 'The New York Times',
    homepage: 'https://www.nytimes.com',
    feedUrl: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml',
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
  {
    id: 'abc',
    name: 'ABC News',
    homepage: 'https://abcnews.go.com',
    feedUrl: 'https://abcnews.go.com/abcnews/topstories',
  },
  {
    id: 'cbs',
    name: 'CBS News',
    homepage: 'https://www.cbsnews.com',
    feedUrl: 'https://www.cbsnews.com/latest/rss/main',
  },
  {
    id: 'nbc',
    name: 'NBC News',
    homepage: 'https://www.nbcnews.com',
    feedUrl: 'https://feeds.nbcnews.com/nbcnews/public/news',
  },
  {
    id: 'aljazeera',
    name: 'Al Jazeera',
    homepage: 'https://www.aljazeera.com',
    feedUrl: 'https://www.aljazeera.com/xml/rss/all.xml',
  },
]

const HEADLINES_PER_SOURCE = 5
const SUMMARY_MAX_CHARS = 240
const MAX_ALSO_COVERING = 6
const RANKING_POOL_PER_SOURCE = 25
const REVALIDATE_SECONDS = 600
const USER_AGENT = 'Mozilla/5.0 (compatible; HeadlinesReader/1.0)'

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

function readSummary(item: string, title: string): string | null {
  const text = readTag(item, 'description')
  if (!text || text.length < 30) return null
  if (text.toLowerCase().startsWith(title.toLowerCase())) return null
  if (text.length <= SUMMARY_MAX_CHARS) return text
  const cut = text.slice(0, SUMMARY_MAX_CHARS)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.-]+$/, '')}…`
}

function parseItems(xml: string, source: SourceConfig): Headline[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
  const seen = new Set<string>()
  const headlines: Headline[] = []

  for (const item of items) {
    let title = readTag(item, 'title')
    const link = readTag(item, 'link')
    if (!title || !link || !isSafeLink(link)) continue

    if (source.viaGoogleNews) {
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
      originalTitle: null,
      link,
      summary: source.viaGoogleNews ? null : readSummary(item, title),
      image: readImage(item),
      publishedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null,
    })
  }

  return headlines
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    .slice(0, RANKING_POOL_PER_SOURCE)
}

type FetchedSource = Omit<SourceFeed, 'headlines'> & { pool: Headline[] }

async function fetchSource(source: SourceConfig): Promise<FetchedSource> {
  const base = { id: source.id, name: source.name, homepage: source.homepage }
  try {
    const res = await fetch(source.feedUrl, {
      headers: { 'User-Agent': USER_AGENT },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return { ...base, pool: [], ok: false }
    const pool = parseItems(await res.text(), source)
    return { ...base, pool, ok: pool.length > 0 }
  } catch {
    return { ...base, pool: [], ok: false }
  }
}

const STOPWORDS = new Set(
  `the a an and or but of in on at to for from by with as is are was were be been has have had it its this that
  these those into over after before amid about against than more most new says say said will would could can may
  what who why how when where which their they them his her he she you your our we not no up out off just still
  first last year years day days week news live update updates report reports latest top video watch here`.split(/\s+/),
)

function keywords(title: string) {
  return new Set(
    title
      .toLowerCase()
      .replace(/['’]s\b/g, '')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
      .map((w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w)),
  )
}

function sameStory(a: Set<string>, b: Set<string>) {
  let shared = 0
  for (const w of a) if (b.has(w)) shared++
  const union = a.size + b.size - shared
  return shared >= 2 && shared / union >= 0.18
}

type Candidate = Headline & { sourceId: string; sourceName: string; terms: Set<string> }

export type FrontPage = {
  headline: Headline & { image: string }
  outletCount: number
  sourceId: string
  sourceName: string
  alsoCovering: (Pick<Headline, 'title' | 'originalTitle' | 'link'> & { sourceName: string })[]
}

async function fetchArticleImage(link: string): Promise<string | null> {
  try {
    const res = await fetch(link, {
      headers: { 'User-Agent': USER_AGENT },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(5_000),
    })
    if (!res.ok) return null
    const html = (await res.text()).slice(0, 200_000)
    const match =
      html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i)
    const url = match ? decodeEntities(match[1]) : null
    return url && isSafeLink(url) ? url : null
  } catch {
    return null
  }
}

// The front-page story is the one the most outlets are carrying right now,
// with a small boost for freshness. It must have a photograph: if no version
// in the feeds carries one, the article page's og:image is used, and failing
// that the next-ranked story is tried.
async function pickFrontPage(sources: FetchedSource[]): Promise<FrontPage | null> {
  const candidates: Candidate[] = sources.flatMap((s) =>
    s.pool.map((h) => ({ ...h, sourceId: s.id, sourceName: s.name, terms: keywords(h.title) })),
  )
  const now = Date.now()

  const ranked = candidates
    .map((c) => {
      const coverage = candidates.filter((o) => o !== c && sameStory(c.terms, o.terms))
      const outlets = new Set([c.sourceId, ...coverage.map((o) => o.sourceId)])
      const hoursOld = c.publishedAt ? (now - new Date(c.publishedAt).getTime()) / 3_600_000 : 24
      const score = outlets.size * 10 + coverage.length + Math.max(0, 6 - hoursOld) / 2
      return { lead: c, coverage, score }
    })
    .sort((a, b) => b.score - a.score)

  const triedStories: Set<string>[] = []
  for (const { lead, coverage } of ranked) {
    if (triedStories.some((terms) => sameStory(terms, lead.terms))) continue
    triedStories.push(lead.terms)
    if (triedStories.length > 4) break

    const versions = [lead, ...coverage]
    let chosen = versions.find((v) => v.image) ?? null
    let image = chosen?.image ?? null
    for (const v of chosen ? [] : versions) {
      image = await fetchArticleImage(v.link)
      if (image) {
        chosen = v
        break
      }
    }
    if (chosen && image) return toFrontPage(chosen, image, versions)
  }

  const fallback = candidates.find((c) => c.image)
  return fallback?.image ? toFrontPage(fallback, fallback.image, [fallback]) : null
}

function toFrontPage(chosen: Candidate, image: string, versions: Candidate[]): FrontPage {
  const seenOutlets = new Set([chosen.sourceId])
  const alsoCovering = versions
    .filter((v) => {
      if (seenOutlets.has(v.sourceId)) return false
      seenOutlets.add(v.sourceId)
      return true
    })
    .slice(0, MAX_ALSO_COVERING)
  // Borrow a snippet from another outlet's version when the chosen one has none.
  const summary = chosen.summary ?? versions.find((v) => v.summary)?.summary ?? null
  return {
    headline: {
      title: chosen.title,
      originalTitle: null,
      link: chosen.link,
      summary,
      image,
      publishedAt: chosen.publishedAt,
    },
    outletCount: seenOutlets.size,
    sourceId: chosen.sourceId,
    sourceName: chosen.sourceName,
    alsoCovering: alsoCovering.map((v) => ({
      sourceName: v.sourceName,
      title: v.title,
      originalTitle: null,
      link: v.link,
    })),
  }
}

// Runs after ranking, which compares the outlets' own words, and covers only the
// headlines on the page. Each is rewritten from its own feed entry, because the
// front page may show a summary borrowed from another outlet.
async function rewriteShown(fetched: FetchedSource[], sources: SourceFeed[], frontPage: FrontPage | null) {
  const entries = new Map(fetched.flatMap((s) => s.pool.map((h) => [h.link, h] as const)))
  const shown = new Set([
    ...sources.flatMap((s) => s.headlines.map((h) => h.link)),
    ...(frontPage ? [frontPage.headline.link, ...frontPage.alsoCovering.map((h) => h.link)] : []),
  ])
  const rewrites = new Map(
    await Promise.all(
      [...shown].map(async (link) => {
        const entry = entries.get(link)
        return [link, entry ? await rewriteTitle(entry) : null] as const
      }),
    ),
  )
  const apply = <T extends Pick<Headline, 'title' | 'originalTitle' | 'link'>>(item: T): T => {
    const title = rewrites.get(item.link)
    return title && title !== item.title ? { ...item, title, originalTitle: item.title } : item
  }
  return {
    sources: sources.map((s) => ({ ...s, headlines: s.headlines.map(apply) })),
    frontPage: frontPage && {
      ...frontPage,
      headline: apply(frontPage.headline),
      alsoCovering: frontPage.alsoCovering.map(apply),
    },
  }
}

export async function getWire(): Promise<{ sources: SourceFeed[]; frontPage: FrontPage | null }> {
  const fetched = await Promise.all(SOURCES.map(fetchSource))
  const frontPage = await pickFrontPage(fetched)

  const sources = fetched.map(({ pool, ...source }) => ({
    ...source,
    headlines: pool.filter((h) => h.link !== frontPage?.headline.link).slice(0, HEADLINES_PER_SOURCE),
  }))
  return rewriteShown(fetched, sources, frontPage)
}
