import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { links } from '../content'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-6 pb-16">
      <nav className="mb-14 flex items-center justify-between py-6 sm:mb-24">
        <Link href="/" className="font-display text-xl">Omar Ibrahim</Link>
        <a className="flex items-center gap-1 text-lilac hover:text-gold" href={links.github} target="_blank" rel="noreferrer">
          My GitHub <ArrowUpRight size={17} />
        </a>
      </nav>
      {children}
    </main>
  )
}
