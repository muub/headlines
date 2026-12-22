import { Suspense } from 'react'
import { Colophon } from '@/components/colophon'
import { Columns } from '@/components/columns'
import { LeadStory } from '@/components/lead-story'
import { Masthead } from '@/components/masthead'
import { Wire, WireSkeleton } from '@/components/wire'

export const revalidate = 600

export default function Page() {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-5 md:px-10">
      <Masthead />
      <main className="flex flex-1 flex-col">
        <LeadStory />
        <Columns />
        <Suspense fallback={<WireSkeleton />}>
          <Wire />
        </Suspense>
      </main>
      <Colophon />
    </div>
  )
}
