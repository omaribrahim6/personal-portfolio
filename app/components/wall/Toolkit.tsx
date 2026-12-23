'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { skillGroups } from '../../content'
import styles from './Toolkit.module.css'

const PAINTS = ['cobalt', 'tomato', 'yellow', 'green', 'ink']
const skills = skillGroups.flatMap((group, g) => group.skills.map(skill => ({ ...skill, group: group.title, paint: PAINTS[g] })))
const proven = skills.filter(skill => skill.receipts?.length).length

/** Pegs go up in rows of five and four, or three and two on a phone, so that every gap has a peg below it. */
function rows(wide: number) {
  const out: (typeof skills)[] = []
  for (let i = 0; i < skills.length;) { const n = out.length % 2 ? wide - 1 : wide; out.push(skills.slice(i, i + n)); i += n }
  return out
}

function Pegs({ wide, chosen, onChoose, className }: { wide: number; chosen: string; onChoose: (name: string) => void; className: string }) {
  return (
    <div className={`${styles.pegs} ${className}`} style={{ '--wide': wide } as React.CSSProperties}>
      {rows(wide).map((row, r) => (
        <ul key={r} className={styles.row} data-odd={r % 2 === 1}>
          {row.map(skill => (
            <li key={skill.name}>
              <button type="button" aria-pressed={chosen === skill.name} aria-controls="receipt"
                onClick={event => { onChoose(skill.name); event.currentTarget.querySelector('i')!.dispatchEvent(new CustomEvent('machine:press', { bubbles: true })) }}>
                <i data-m={`peg`} data-row={r} data-paint={skill.paint} data-name={skill.name} />
                <span>{skill.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

export default function Toolkit() {
  const [name, setName] = useState('Python')
  const [wide, setWide] = useState(5)
  const field = useRef<HTMLDivElement>(null)
  const chosen = skills.find(skill => skill.name === name)!

  useEffect(() => {
    const query = window.matchMedia('(max-width: 899px)'), fit = () => setWide(query.matches ? 3 : 5)
    fit()
    query.addEventListener('change', fit)
    return () => query.removeEventListener('change', fit)
  }, [])

  // Until somebody presses one, the receipt follows the ball.
  const [held, setHeld] = useState(false)
  useEffect(() => {
    const el = field.current!
    const onPeg = (event: Event) => { if (!held) setName((event.target as HTMLElement).dataset.name!) }
    el.addEventListener('machine:peg', onPeg)
    return () => el.removeEventListener('machine:peg', onPeg)
  }, [held])

  return (
    <section id="skills" data-wall className={styles.toolkit} aria-labelledby="skills-title">
      <i data-m="toolkit-top" className={styles.top} />
      <header className={styles.head}>
        <h2 id="skills-title" className="sign">Toolkit</h2>
        <div>
          <p>{skills.length} tools, {skills.length} pegs. Press one and I’ll show you where I used it; {proven} of them have a receipt.</p>
          <button type="button" className={`machine-only key ${styles.drop}`} onClick={() => document.dispatchEvent(new CustomEvent('machine:drop'))}><ArrowDown size={17} />Drop forty more balls</button>
        </div>
      </header>

      <div className={styles.body}>
        <div ref={field}>
          <div data-m="pegs">
            <Pegs key={wide} wide={wide} chosen={name} onChoose={next => { setHeld(true); setName(next) }} className="" />
          </div>
          <ul className={styles.legend}>
            {skillGroups.map((group, g) => <li key={group.title} data-paint={PAINTS[g]}>{group.title}</li>)}
          </ul>
        </div>

        <aside id="receipt" className={styles.receipt} aria-live={held ? 'polite' : 'off'}>
          <p className={styles.group}>{chosen.group}</p>
          <h3>{chosen.name}</h3>
          {chosen.receipts?.length ? (
            <ul>
              {chosen.receipts.map(receipt => (
                <li key={receipt.label}>
                  <a href={receipt.href}><b>{receipt.label}<ArrowUpRight size={15} /></b><span>{receipt.note}</span></a>
                </li>
              ))}
            </ul>
          ) : <p className={styles.none}>No receipt for this one. I use it, but nothing on this page shows it.</p>}
        </aside>
      </div>
    </section>
  )
}
