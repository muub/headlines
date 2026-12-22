import { FrontPageStory } from '@/components/front-page-story'
import { OriginalTitle } from '@/components/original-title'
import { getWire, type SourceFeed } from '@/lib/news'

const timeFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/New_York',
  timeZoneName: 'short',
})

const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'America/New_York',
})

const LG_COLUMNS = 5

// Rules between columns follow the grid position: two columns on tablets, five on desktop.
function columnRuleClasses(index: number) {
  const md = index % 2 === 0 ? 'md:border-l-0 md:pl-0 md:pr-5' : 'md:border-l md:pl-5 md:pr-0'
  const lgColumn = index % LG_COLUMNS
  const lgLeft = lgColumn === 0 ? 'lg:border-l-0 lg:pl-0' : 'lg:border-l lg:pl-5'
  const lgRight = lgColumn === LG_COLUMNS - 1 ? 'lg:pr-0' : 'lg:pr-5'
  return `${md} ${lgLeft} ${lgRight}`
}

function SourceColumn({ source, index }: { source: SourceFeed; index: number }) {
  return (
    <section
      aria-labelledby={`wire-${source.id}`}
      className={`flex flex-col gap-4 border-b border-foreground py-6 ${columnRuleClasses(index)}`}
    >
      <h3 id={`wire-${source.id}`} className="border-b border-foreground pb-2 text-xs uppercase tracking-widest">
        <a href={source.homepage} target="_blank" rel="noopener noreferrer" className="hover:underline">
          {source.name}
        </a>
      </h3>

      {source.ok ? (
        <ol className="flex flex-col">
          {source.headlines.map((item, i) => (
            <li key={item.link} className={`flex flex-col gap-1 py-3 ${i > 0 ? 'border-t border-foreground/20' : 'pt-0'}`}>
              {i === 0 && item.image && (
                <a href={item.link} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true" className="mb-2 block border border-foreground">
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote images come from many outlet CDNs */}
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-[3/2] w-full object-cover grayscale contrast-125"
                  />
                </a>
              )}
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className={`leading-snug text-pretty underline-offset-4 hover:underline ${
                  i === 0 ? 'text-lg font-bold' : 'text-base'
                }`}
              >
                {item.title}
              </a>
              <OriginalTitle title={item.originalTitle} />
              {item.summary && (
                <p className={`text-sm leading-relaxed text-pretty text-muted-foreground ${i === 0 ? 'line-clamp-5' : 'line-clamp-3'}`}>
                  {item.summary}
                </p>
              )}
              {item.publishedAt && (
                <time dateTime={item.publishedAt} className="text-xs italic text-muted-foreground">
                  {timeFormat.format(new Date(item.publishedAt))}
                </time>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm italic text-muted-foreground">Dispatches from this desk are unavailable at present.</p>
      )}
    </section>
  )
}

export async function Wire() {
  const { sources, frontPage } = await getWire()

  return (
    <section aria-labelledby="wire-heading" className="flex flex-col border-t-4 border-double border-foreground pt-8">
      <div className="flex flex-col items-center gap-2 border-b border-foreground pb-6 text-center">
        <p className="text-xs uppercase tracking-widest">From the Wires</p>
        <h2 id="wire-heading" className="text-3xl font-bold text-balance md:text-4xl">
          {"Today's Headlines"}
        </h2>
        <p className="text-sm italic text-muted-foreground">
          {dateFormat.format(new Date())} &middot; Drawn from public feeds, refreshed every ten minutes
        </p>
      </div>

      {frontPage && <FrontPageStory story={frontPage} />}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5">
        {sources.map((source, i) => (
          <SourceColumn key={source.id} source={source} index={i} />
        ))}
      </div>
    </section>
  )
}

export function WireSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading headlines" className="flex flex-col items-center gap-2 border-t-4 border-double border-foreground py-16 text-center">
      <p className="text-xs uppercase tracking-widest">From the Wires</p>
      <p className="italic text-muted-foreground">Setting the type&hellip;</p>
    </section>
  )
}
