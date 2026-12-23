import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { links } from '../content'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-svh bg-yellow">
      <div className="mx-auto max-w-4xl px-6 pb-20">
        <nav className="mb-14 flex items-center justify-between py-6 sm:mb-20">
          <Link href="/" className="sign text-2xl">Omar Ibrahim</Link>
          <a className="go" href={links.github} target="_blank" rel="noreferrer">My GitHub <ArrowUpRight size={17} /></a>
        </nav>
        {children}
      </div>
    </main>
  )
}
