'use client'

import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { awards, type Mode } from '../content'
import { looking, trail, trees, walked } from './studio/forest'
import { timeline } from './studio/timeline'
import styles from './Forest.module.css'

const kinds: [Mode, string, string][] = [['built', 'spruce', 'something I built'], ['broke', 'birch', 'something I broke into'], ['named', 'red maple', 'one I was given']]

export default function Forest() {
  const [find, setFind] = useState<Mode | 'all'>('all')
  const track = useRef<HTMLOListElement>(null)
  const head = useRef<HTMLElement>(null)

  useEffect(() => { looking.mode = find }, [find])

  useEffect(() => {
    let layout = -1
    return timeline.subscribe(t => {
      const local = t.at('forest'), list = track.current
      if (!local || !list || local.enter <= 0 || local.leave >= 1) return
      looking.weight.forEach((weight, i) => {
        const wanted = looking.mode === 'all' || trees[i].mode === looking.mode ? 1 : .12
        looking.weight[i] = weight + (wanted - weight) * (1 - Math.exp(-t.dt * 5))
      })
      if (t.reduced) return
      const { first, gap, phone } = trail(t), walk = walked(t)
      if (layout !== t.layout) {
        layout = t.layout
        ;[...list.children].forEach((item, i) => { (item as HTMLElement).style.left = `${((first + gap * i) * t.h).toFixed(1)}px` })
      }
      list.style.transform = `translate3d(${(-walk * t.h).toFixed(2)}px, 0, 0)`
      if (head.current) head.current.style.transform = phone ? `translate3d(${(-walk * t.h).toFixed(2)}px, 0, 0)` : `translate3d(${(-walk * t.h).toFixed(2)}px, 0, 0)`
      ;[...list.children].forEach((item, i) => {
        const x = first + gap * i - walk, wide = t.w / t.h
        const shown = Math.min(1, Math.max(0, (wide * .97 - x) / (phone ? wide * .5 : .34)))
        ;(item.firstElementChild as HTMLElement).style.setProperty('--shown', (shown * (.35 + .65 * looking.weight[i])).toFixed(3))
      })
    })
  }, [])

  // The path is moved by scrolling the page, so a link reached with the keyboard brings its own tree into view.
  function follow(event: FocusEvent<HTMLLIElement>, i: number) {
    if (timeline.reduced || !event.target.matches(':focus-visible')) return
    const local = timeline.at('forest')
    if (!local) return
    const { first, gap, end, phone } = trail(timeline), wide = timeline.w / timeline.h
    const walk = Math.min(1, Math.max(0, (first + gap * i - (phone ? wide * .5 : wide * .35)) / end))
    window.scrollTo({ top: local.top + (local.height - timeline.h) * (walk * .92 + .03) })
  }

  return (
    <section id="awards" data-scene="forest" className={styles.forest} aria-labelledby="awards-title">
      <div className={styles.pin}>
        <header ref={head} className={styles.head} data-dry=".9 70">
          <h2 id="awards-title">Wins</h2>
          <p>Twelve of them, walking back through the year. Each tree stands in the season its win came in.</p>
          <div className={styles.kinds} role="group" aria-label="Pick out one kind of win">
            {kinds.map(([mode, tree, meaning]) => (
              <button key={mode} type="button" aria-pressed={find === mode} onClick={() => setFind(find === mode ? 'all' : mode)}>
                <b>{tree}</b> {meaning}
              </button>
            ))}
          </div>
        </header>
        <ol ref={track} className={styles.track}>
          {awards.map((award, i) => (
            <li key={`${award.event}-${award.result}`} onFocus={event => follow(event, i)}>
              <div className={styles.win} data-dry=".9 54" data-long={award.result.length > 30}>
                <p className={styles.date}>{award.date}</p>
                <h3>{award.result}</h3>
                <p className={styles.event}>{award.event}</p>
                <p className={styles.detail}>{award.detail}</p>
                {award.project && (
                  <a className="stroke" href={award.project.href} {...(award.project.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                    {award.project.label.split(' · ')[1]}<ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
