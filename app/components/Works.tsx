'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { projects, type Project } from '../content'
import { span, timeline } from './studio/timeline'
import styles from './Works.module.css'

// Four paintings, each of something water does that is also what the project does. The page stands still for each one
// and the scroll moves the water. The words set over a painting (`Note`) come and go with it.

type Moment = [from: number, to: number, until?: number]

/** A few words written on the painting itself, shown while the scroll is between two points. */
function Note({ at, className, children }: { at: Moment; className: string; children: ReactNode }) {
  return <p data-note={at.join(' ')} data-dry=".8 44" className={`${styles.note} ${className}`}>{children}</p>
}

const paintings = {
  signal: {
    scene: 'puddle', side: 'left',
    notes: <>
      <Note at={[.24, .30, .60]} className={styles.report}>one report</Note>
      <Note at={[.52, .60, .92]} className={styles.street}>five neighbours: me too</Note>
    </>,
  },
  cascade: {
    scene: 'cascade', side: 'right',
    notes: <>
      <Note at={[.16, .22]} className={styles.first}>the slides you have</Note>
      <Note at={[.40, .46]} className={styles.second}>a lesson in 3D</Note>
      <Note at={[.64, .70]} className={styles.third}>the whole class, together</Note>
    </>,
  },
  trail: {
    scene: 'rings', side: 'left',
    notes: <>
      <Note at={[.72, .80]} className={styles.asked}>“Why did we pick Postgres?”</Note>
    </>,
  },
  reflection: {
    scene: 'pool', side: 'low',
    notes: (
      <div className={styles.words}>
        <p className={styles.ask} aria-label="How many ideas have we shipped?"><span data-ask aria-hidden="true">“How many ideas</span><span data-ask aria-hidden="true">have we shipped?”</span></p>
        <p className={styles.answer} aria-label="SELECT COUNT(*) FROM ideas WHERE shipped = true;"><span data-answer aria-hidden="true">SELECT COUNT(*)</span><span data-answer aria-hidden="true">FROM ideas</span><span data-answer aria-hidden="true">WHERE shipped = true;</span></p>
      </div>
    ),
  },
} as const

function Work({ project, index }: { project: Project; index: number }) {
  const { scene, side, notes } = paintings[project.window.scene]
  const pin = useRef<HTMLDivElement>(null)
  const links = [
    ...(project.demo ? [{ href: project.demo, label: project.demoLabel ?? 'Demo' }] : []),
    ...(project.github ? [{ href: project.github, label: 'Code' }] : []),
    ...(project.devpost ? [{ href: project.devpost, label: 'Devpost' }] : []),
  ]

  useEffect(() => {
    const written = [...pin.current!.querySelectorAll<HTMLElement>('[data-note]')].map(el => ({ el, at: el.dataset.note!.split(' ').map(Number) }))
    return timeline.subscribe(t => {
      const local = t.at(scene)
      if (!local || local.enter <= 0 || local.leave >= 1) return
      for (const { el, at: [from, to, until] } of written) el.style.setProperty('--shown', (span(from, to, local.p) * (until ? span(until + .06, until, local.p) : 1)).toFixed(3))
    })
  }, [scene])

  return (
    <section data-scene={scene} id={`project-${index}`} aria-labelledby={`project-title-${index}`} className={styles.work} data-side={side}>
      {index === 0 && (
        <header className={styles.head}>
          <h2 id="projects" data-dry=".9 60">Selected work</h2>
        </header>
      )}
      <div ref={pin} className={styles.pin} data-pin>
        <article className={styles.copy} data-dry=".95 76">
          <p className={styles.award}>{project.award}</p>
          <h3 id={`project-title-${index}`}>{project.title}</h3>
          <p>{project.description}</p>
          <p className={styles.tags}>{project.tags.join(', ')}</p>
          <p className={styles.links}>
            {links.map(link => <a key={link.href} className="stroke" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight size={17} /></a>)}
          </p>
        </article>
        {notes}
      </div>
    </section>
  )
}

export default function Works() {
  return <>{projects.map((project, index) => <Work key={project.title} project={project} index={index} />)}</>
}
