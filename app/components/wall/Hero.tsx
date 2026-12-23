import { ArrowUpRight } from 'lucide-react'
import { links } from '../../content'
import styles from './Hero.module.css'

const Word = ({ children, line }: { children: string; line: 'first' | 'last' }) => (
  <span className={styles[line]}>{[...children].map((letter, i) => <span key={i} data-m="letter" data-line={line}>{letter}</span>)}</span>
)

export default function Hero() {
  return (
    <section id="home" data-wall className={styles.hero}>
      <i data-m="start" className={styles.start} />
      <h1 aria-label="Omar Ibrahim" className={styles.name}>
        <span aria-hidden="true">
          <Word line="first">OMAR</Word>
          <i data-m="underline" className={styles.underline} />
          <Word line="last">IBRAHIM</Word>
        </span>
      </h1>

      <div className={styles.intro}>
        <p className={styles.lede}>Developer and security auditor. I build things, then I try to break them before anyone else does.</p>
        <p>Software Engineering at Carleton University. Looking for internships in software development and security.</p>
        <p className={styles.links}>
          <a className="go" href={links.resume} target="_blank" rel="noopener noreferrer">Résumé<ArrowUpRight size={16} /></a>
          <a className="go" href={links.github} target="_blank" rel="noopener noreferrer">GitHub<ArrowUpRight size={16} /></a>
          <a className="go" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<ArrowUpRight size={16} /></a>
        </p>
      </div>

      <p className={`machine-only ${styles.motor}`}>
        <strong>This page is a machine for saying hello.</strong> You are the motor. Scroll to run it.
      </p>
      <i data-m="home-end" className={styles.end} />
    </section>
  )
}
