const columns = [
  {
    kicker: 'The Rewrite',
    body: 'Clickbait titles restated as plain, informative headlines.',
  },
  {
    kicker: 'The Aggregate',
    body: 'One story, gathered from many outlets in one place.',
  },
  {
    kicker: 'Why It Matters',
    body: 'Less noise, more news, without the clutter of the feed.',
  },
]

export function Columns() {
  return (
    <section aria-label="About the project" className="grid grid-cols-1 border-b border-foreground md:grid-cols-3">
      {columns.map((col, i) => (
        <p
          key={col.kicker}
          className={`flex flex-col gap-1 py-3 text-sm leading-relaxed text-pretty md:px-5 ${
            i > 0 ? 'border-t border-border md:border-t-0 md:border-l md:border-foreground' : 'md:pl-0'
          } ${i === columns.length - 1 ? 'md:pr-0' : ''}`}
        >
          <span className="text-xs uppercase tracking-widest">{col.kicker}</span>
          <span className="text-muted-foreground">{col.body}</span>
        </p>
      ))}
    </section>
  )
}
