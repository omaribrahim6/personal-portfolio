'use client'

import { useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { skillGroups } from '../content'
import { wall } from './walls'
import Title from './Title'
import styles from './Toolkit.module.css'

const all = skillGroups.flatMap(group => group.skills)
const shown = all.filter(skill => skill.receipts?.length).length

export default function Toolkit() {
  const [open, setOpen] = useState<string | null>(null)
  const current = all.find(skill => skill.name === open)

  return (
    <section id="skills" data-m="skills" aria-labelledby="skills-title" className={styles.toolkit} {...wall('skills')}>
      <Title id="skills-title" name="tools" word="TOOLS">
        Press one to see where I used it. {shown} of the {all.length} point at something on this page you can check.
      </Title>

      {skillGroups.map((group, g) => (
        <div key={group.title} className={styles.group} data-m="group" data-back={g % 2 === 1}>
          <h3>{group.title}</h3>
          <ul style={{ '--n': group.skills.length } as React.CSSProperties}>
            {group.skills.map((skill, i) => (
              <li key={skill.name} style={{ '--i': g % 2 ? group.skills.length - 1 - i : i } as React.CSSProperties}>
                <i className={styles.bar} data-m="bar" data-group={g} data-has={!!skill.receipts?.length} aria-hidden="true" />
                <button type="button" aria-expanded={open === skill.name} aria-controls="receipt" onClick={() => setOpen(open === skill.name ? null : skill.name)}>{skill.name}</button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <p className={styles.note}>
        Most of what I know came from shipping under a deadline. Right now I’m going deeper on agentic AI systems and offensive security.
      </p>

      <div id="receipt" className={styles.slot} role="status">
        {current && (
          <div key={current.name} className={styles.receipt}>
            <button type="button" onClick={() => setOpen(null)} aria-label="Close"><X size={18} /></button>
            <h4>{current.name}</h4>
            {current.receipts?.length ? (
              <ul>
                {current.receipts.map(receipt => (
                  <li key={receipt.label}><a href={receipt.href} onClick={() => setOpen(null)}><b>{receipt.label}</b><span>{receipt.note}</span><ArrowUpRight size={15} /></a></li>
                ))}
              </ul>
            ) : <p>Nothing public to point at yet. Coursework and side work so far, so ask me about it.</p>}
          </div>
        )}
      </div>
    </section>
  )
}
