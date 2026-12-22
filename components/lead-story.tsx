export function LeadStory() {
  return (
    <section aria-labelledby="lead-heading" className="flex flex-col gap-5 border-b border-foreground py-10 md:py-14">
      <p className="text-center text-xs uppercase tracking-widest">What It Is</p>
      <h2
        id="lead-heading"
        className="mx-auto max-w-4xl text-center text-3xl font-bold leading-tight text-balance sm:text-4xl md:text-5xl"
      >
        A News Reader That Rewrites Clickbait Into Plain, Informative Headlines
      </h2>
      <p className="mx-auto max-w-2xl text-center text-lg italic leading-relaxed text-muted-foreground text-pretty">
        Coverage from multiple outlets, gathered in one place and presented with the restraint of a
        historic broadsheet.
      </p>
    </section>
  )
}
