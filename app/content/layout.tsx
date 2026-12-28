import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { links } from '../content'

const socials = [
  { label: 'Instagram', handle: '@techguy.omar', href: links.instagram },
  { label: 'TikTok', handle: '@techguy.omar', href: links.tiktok },
  { label: 'X', handle: '@ibronkey', href: links.x },
]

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
      <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-peri/30 pt-6 text-sm text-lilac">
        <span>Follow along</span>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {socials.map(social => (
            <a
              key={social.label}
              className="inline-flex items-center gap-1 hover:text-gold"
              href={social.href}
              target="_blank"
              rel="noreferrer"
            >
              <span className="text-cream">{social.label}</span>
              <span>{social.handle}</span>
              <ArrowUpRight size={15} />
            </a>
          ))}
        </div>
      </footer>
    </main>
  )
}
