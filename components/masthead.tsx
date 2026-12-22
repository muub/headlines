export function Masthead() {
  return (
    <header className="flex flex-col gap-3 pt-6 md:pt-10">
      <div className="flex items-center justify-between border-y border-foreground py-1.5 text-xs uppercase tracking-widest">
        <span>A Project Explained</span>
        <span className="hidden sm:inline">By Matthew Boatman</span>
        <a href="https://github.com/muub" className="underline-offset-4 hover:underline">
          github.com/muub
        </a>
      </div>
      <h1 className="py-2 text-center font-display text-7xl leading-none sm:text-8xl md:text-9xl">
        Headlines
      </h1>
      <div className="flex flex-col gap-0.5">
        <div className="h-px bg-foreground" />
        <p className="py-1.5 text-center text-sm italic text-pretty">
          {'“Straight-to-the-point news, set in the manner of the old broadsheets.”'}
        </p>
        <div className="h-1 bg-foreground" />
      </div>
    </header>
  )
}
