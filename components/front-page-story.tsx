import { OriginalTitle } from '@/components/original-title'
import type { FrontPage } from '@/lib/news'

const timeFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/New_York',
  timeZoneName: 'short',
})

export function FrontPageStory({ story }: { story: FrontPage }) {
  const { headline, sourceName, alsoCovering, outletCount } = story

  return (
    <article aria-labelledby="front-page-headline" className="grid grid-cols-1 gap-6 border-b-4 border-double border-foreground py-8 lg:grid-cols-5 lg:gap-8">
      <a
        href={headline.link}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
        aria-hidden="true"
        className="block self-start border border-foreground lg:col-span-3"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- remote images come from many outlet CDNs */}
        <img
          src={headline.image}
          alt=""
          referrerPolicy="no-referrer"
          fetchPriority="high"
          className="aspect-[3/2] w-full object-cover grayscale contrast-125"
        />
      </a>

      <div className="flex flex-col gap-4 lg:col-span-2">
        <p className="text-xs uppercase tracking-widest">
          Front Page{outletCount > 1 ? ` · Carried by ${outletCount} outlets` : ''}
        </p>
        <h3 id="front-page-headline" className="text-3xl font-bold leading-tight text-balance md:text-4xl">
          <a href={headline.link} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
            {headline.title}
          </a>
        </h3>
        <OriginalTitle title={headline.originalTitle} />
        {headline.summary && <p className="text-lg leading-relaxed text-pretty">{headline.summary}</p>}
        <p className="text-sm italic text-muted-foreground">
          {sourceName}
          {headline.publishedAt && (
            <>
              {' · '}
              <time dateTime={headline.publishedAt}>{timeFormat.format(new Date(headline.publishedAt))}</time>
            </>
          )}
        </p>

        {alsoCovering.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-foreground pt-4">
            <p className="text-xs uppercase tracking-widest">As reported elsewhere</p>
            <ul className="flex flex-col">
              {alsoCovering.map((item) => (
                <li key={item.link} className="flex flex-col gap-0.5 border-t border-foreground/20 py-2 first:border-t-0 first:pt-0">
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">{item.sourceName}</span>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="leading-snug text-pretty underline-offset-4 hover:underline"
                  >
                    {item.title}
                  </a>
                  <OriginalTitle title={item.originalTitle} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  )
}
