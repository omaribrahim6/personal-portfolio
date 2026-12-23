import type { ReactNode } from 'react'
import styles from './Title.module.css'

/** A chapter's name, set as wide as it can stand, with a line beside it. The machine puts 3D letters on top. */
export default function Title({ id, name, word, children }: { id: string; name: string; word: string; children: ReactNode }) {
  return (
    <header className={styles.title} data-long={word.length > 6}>
      <h2 id={id} data-m={`title-${name}`} data-m-word>{word}</h2>
      <p>{children}</p>
    </header>
  )
}
