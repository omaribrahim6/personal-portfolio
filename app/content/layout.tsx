import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { links } from '../content'
import styles from './content.module.css'

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.wall}>
      <main className={styles.page}>
        <nav className={styles.nav}>
          <Link href="/" className={styles.home}>Omar Ibrahim</Link>
          <a className="go" href={links.github} target="_blank" rel="noreferrer">My GitHub <ArrowUpRight size={17} /></a>
        </nav>
        {children}
      </main>
    </div>
  )
}
