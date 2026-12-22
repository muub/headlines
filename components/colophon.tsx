export function Colophon() {
  return (
    <footer className="flex flex-col gap-8 pb-10 md:pb-14">
      <div className="flex flex-col gap-0.5">
        <div className="h-1 bg-foreground" />
        <div className="h-px bg-foreground" />
      </div>
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-xs uppercase tracking-widest">Read More</p>
        <a
          href="https://github.com/muub"
          className="bg-primary px-6 py-3 text-lg text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          See it on GitHub — github.com/muub
        </a>
      </div>
      <div className="flex flex-col items-center justify-between gap-2 border-t border-foreground pt-4 text-sm sm:flex-row">
        <p className="font-display text-2xl">Headlines</p>
        <p className="italic">Made by Matthew Boatman</p>
      </div>
    </footer>
  )
}
