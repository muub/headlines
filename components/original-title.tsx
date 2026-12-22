// Outlets did not write the rewritten headlines, so their own wording is always shown alongside.
export function OriginalTitle({ title }: { title: string | null }) {
  if (!title) return null
  return (
    <p className="text-xs italic leading-snug text-pretty text-muted-foreground">
      Originally: {`“${title}”`}
    </p>
  )
}
