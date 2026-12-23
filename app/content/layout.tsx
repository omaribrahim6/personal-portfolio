import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { links } from '../content'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-6 pb-16">
      <nav className="mb-14 flex items-center justify-between py-6 sm:mb-24">
        <Link href="/" className="font-display text-2xl font-extrabold">Omar Ibrahim</Link>
        <a className="flex items-center gap-1 font-bold hover:text-scarlet" href={links.github} target="_blank" rel="noreferrer">
          My GitHub <ArrowUpRight size={17} />
        </a>
      </nav>
      {children}
    </main>
  )
}
