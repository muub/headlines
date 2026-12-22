import { Colophon } from '@/components/colophon'
import { Columns } from '@/components/columns'
import { LeadStory } from '@/components/lead-story'
import { Masthead } from '@/components/masthead'

export default function Page() {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 md:px-10">
      <Masthead />
      <main className="flex flex-1 flex-col">
        <LeadStory />
        <Columns />
      </main>
      <Colophon />
    </div>
  )
}
