'use client'

import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { links } from '../content'
import { ease, timeline } from './studio/timeline'
import styles from './Summit.module.css'

export default function Summit() {
  const foot = useRef<HTMLDivElement>(null)

  // The words are written on the snowfield, so they rise with it. The same curve as `cam` in scenes/summit.ts.
  useEffect(() => timeline.subscribe(t => {
    const p = t.at('summit')?.p ?? 0
    if (foot.current) foot.current.style.transform = `translate3d(0, ${(-(ease(p) + p * .12) * 112).toFixed(3)}vh, 0)`
  }), [])

  return (
    <section id="home" data-scene="summit" className={styles.summit} aria-labelledby="name">
      <div className={styles.pin} data-pin>
        <h1 id="name" className={styles.name} aria-label="Omar Ibrahim">
          <span data-mask aria-hidden="true">Omar</span>
          <span data-mask aria-hidden="true">Ibrahim</span>
        </h1>
      <div ref={foot} className={styles.foot}>
        <p className={styles.lede}>Developer and security auditor. I study software engineering at Carleton University, and I’m looking for internships in software development and security.</p>
        <div className={styles.links}>
          <a className="stroke" href="#projects">See my work <ArrowDown size={17} /></a>
          <a className="stroke" href={links.resume} target="_blank" rel="noopener noreferrer">Résumé <ArrowUpRight size={17} /></a>
          <a className="stroke" href={links.github} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={17} /></a>
          <a className="stroke" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRight size={17} /></a>
        </div>
      </div>
      </div>
    </section>
  )
}
