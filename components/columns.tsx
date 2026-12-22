const columns = [
  {
    kicker: 'The Rewrite',
    title: 'Clickbait, Restated as Fact',
    body: 'Headlines takes sensational, curiosity-baiting titles and rewrites them as informative old-school broadsheet headlines, so the point of a story is clear before you read it.',
  },
  {
    kicker: 'The Aggregate',
    title: 'One Story, Many Outlets',
    body: 'Rather than relying on a single source, Headlines aggregates coverage of the same news across multiple outlets and brings it together for the reader.',
  },
  {
    kicker: 'Why It Matters',
    title: 'Less Noise, More News',
    body: 'It cuts through the noise to deliver straight-to-the-point news, presented with historic broadsheet aesthetics in place of the clutter of the modern feed.',
  },
]

export function Columns() {
  return (
    <section aria-label="About the project" className="grid grid-cols-1 md:grid-cols-3">
      {columns.map((col, i) => (
        <article
          key={col.title}
          className={`flex flex-col gap-3 border-b border-foreground py-8 md:border-b-0 md:px-6 md:py-10 ${
            i > 0 ? 'md:border-l' : 'md:pl-0'
          } ${i === columns.length - 1 ? 'md:pr-0' : ''}`}
        >
          <p className="text-xs uppercase tracking-widest">{col.kicker}</p>
          <h3 className="text-2xl font-bold leading-snug text-balance">{col.title}</h3>
          <div className="h-px w-12 bg-foreground" />
          <p className={`leading-relaxed text-pretty ${i === 0 ? 'drop-cap' : ''}`}>{col.body}</p>
        </article>
      ))}
    </section>
  )
}
