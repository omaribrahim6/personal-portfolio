'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { skillGroups } from '../content'
import { picked, stones } from './studio/creek'
import { flood, wetted } from './studio/scenes/creek'
import { timeline } from './studio/timeline'
import styles from './Creek.module.css'

export default function Creek() {
  const [chosen, setChosen] = useState(picked.index)
  const [over, setOver] = useState(-1)
  const section = useRef<HTMLElement>(null)
  const stone = stones[over < 0 ? chosen : over]

  useEffect(() => { picked.index = chosen; picked.over = over }, [chosen, over])

  // The names turn light as the water reaches them, because the stones turn dark.
  useEffect(() => {
    const names = [...section.current!.querySelectorAll<HTMLElement>('[data-stone]')]
    return timeline.subscribe(t => {
      const local = t.at('creek')
      if (!local || local.enter <= 0 || local.leave >= 1) return
      const amount = flood(local.enter, local.p)
      const boxes = names.map(name => name.getBoundingClientRect())
      names.forEach((name, i) => { name.dataset.wet = String(wetted((boxes[i].left + boxes[i].width / 2) / t.w, (boxes[i].top + boxes[i].height / 2) / t.h, amount)) })
    })
  }, [])

  return (
    <section ref={section} id="skills" data-scene="creek" className={styles.creek} aria-labelledby="skills-title">
      <div className={styles.pin}>
        <header className={styles.head} data-dry=".82 60">
          <h2 id="skills-title">Toolkit</h2>
          <p>River stones only show their colour once they’re wet. Turn one over to see where I used it.</p>
        </header>

        <div className={styles.bed} onPointerLeave={() => setOver(-1)}>
          {skillGroups.map(group => (
            <div key={group.title} className={styles.group}>
              <h3>{group.title}</h3>
              <ul>
                {group.skills.map(skill => {
                  const i = stones.findIndex(other => other.name === skill.name)
                  return (
                    <li key={skill.name}>
                      <button type="button" data-stone aria-pressed={chosen === i} onClick={() => setChosen(i)} onPointerEnter={event => event.pointerType !== 'touch' && setOver(i)}>{skill.name}</button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        <aside className={styles.under} aria-live="polite" data-dry=".94 56">
          <h3>{stone.name}</h3>
          {stone.receipts?.length ? (
            <ul>
              {stone.receipts.map(receipt => (
                <li key={receipt.href + receipt.label}><a href={receipt.href}><b>{receipt.label}<ArrowUpRight size={15} /></b><span>{receipt.note}</span></a></li>
              ))}
            </ul>
          ) : <p>Coursework and side projects so far, so nothing public to point at. Ask me about it.</p>}
        </aside>
      </div>
    </section>
  )
}
