export function LeadStory() {
  return (
    <section
      aria-labelledby="lead-heading"
      className="flex flex-col items-center gap-1 border-b border-foreground py-4 text-center md:flex-row md:items-baseline md:justify-center md:gap-3"
    >
      <p className="text-xs uppercase tracking-widest">What It Is</p>
      <h2 id="lead-heading" className="text-base font-bold leading-snug text-balance md:text-lg">
        A news reader that rewrites clickbait into plain, informative headlines
      </h2>
    </section>
  )
}
