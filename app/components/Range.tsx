'use client'

import { useEffect, useRef, useState } from 'react'
import { reading } from './studio/scenes/range'
import { range, ridges, stand, story, type Range as Peaks } from './studio/range'
import { span, timeline } from './studio/timeline'
import styles from './Range.module.css'

export default function Range() {
  const section = useRef<HTMLElement>(null)
  const map = useRef<HTMLDivElement>(null)
  // Today is only known in the browser, and the whole range is measured from it.
  const [peaks, setPeaks] = useState<Peaks | null>(null)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setPeaks(range()))
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    let layout = -1
    const entries = [...section.current!.querySelectorAll<HTMLElement>('[data-entry]')]
    return timeline.subscribe(t => {
      const local = t.at('range')
      if (!local) return
      if (layout !== t.layout) {
        layout = t.layout
        reading.centres = entries.map(entry => { const box = entry.getBoundingClientRect(); return box.top + window.scrollY + Math.min(box.height, t.h * .7) / 2 })
      }
      if (local.enter <= 0 || local.leave >= 1) return
      // Between two entries the number runs from one to the next.
      const eye = t.scroll + t.h * .56, centres = reading.centres
      const next = centres.findIndex(centre => centre > eye)
      const from = next < 0 ? centres.length - 1 : next - 1
      const a = from < 0 ? centres[0] - t.h * .8 : centres[from], b = next < 0 ? a + t.h : centres[next]
      reading.at = from + span(a, b, eye)

      const names = map.current
      if (!peaks || !names) return
      names.style.opacity = String(span(.6, 1, local.enter) * span(.35, 0, local.leave))
      // Nearest first. A name that would sit on top of a nearer one fades out.
      const taken: [number, number][] = []
      const texts = entries.map(entry => entry.firstElementChild!.getBoundingClientRect()).filter(box => box.bottom > 0 && box.top < t.h)
      for (let row = peaks.ridges.length - 1; row >= 0; row--) {
        const ridge = peaks.ridges[row], { base, scale, far } = stand(row, reading.at), name = names.children[row] as HTMLElement
        const x = ridge.peak * t.w, y = (1 - base - ridge.height * scale * 1.35) * t.h
        const here = span(row - .35, row + .05, reading.at)
        const room = here > 0 ? taken.reduce((least, [tx, ty]) => Math.abs(tx - x) > 112 ? least : Math.min(least, span(13, 21, Math.abs(ty - y))), 1) : 0
        if (here > 0) taken.push([x, y])
        const clear = texts.some(box => x < box.right && x + 110 > box.left && y - 34 < box.bottom && y > box.top - 10) ? 0 : 1
        const shown = here * room * clear * (1 - far * .35) * span(ridges.length + .2, ridges.length - .4, reading.at)
        name.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
        name.style.opacity = shown.toFixed(3)
        name.style.visibility = shown > .05 ? 'visible' : 'hidden'
      }
    })
  }, [peaks])

  return (
    <section ref={section} id="about" data-scene="range" className={styles.range} aria-labelledby="about-title">
      <header className={styles.head} data-dry=".9 60">
        <h2 id="about-title">The story so far</h2>
        <p>Every role is a ridge, as wide as the months it lasted. The older ones are further away.</p>
      </header>

      <div className={styles.sticky} aria-hidden={!peaks}>
        <div ref={map} className={styles.map}>
          {peaks && ridges.map(role => (
            <a key={role.id} href={`#story-${role.id}`} data-kind={role.category} aria-label={`${role.title} at ${role.organization}, ${role.period}. Go to this entry.`}>
              <i aria-hidden="true" />{role.label}
            </a>
          ))}
        </div>
      </div>

      <ol className={styles.entries}>
        {story.map(role => (
          <li key={role.id} id={`story-${role.id}`} data-entry className={styles.entry}>
            <article data-dry=".93 70">
              <p className={styles.when} data-kind={role.category}>{role.period ?? 'Undated'}<span>{role.category}</span></p>
              <h3>{role.title}</h3>
              <p className={styles.where}>{role.organization}</p>
              <ul>
                {role.details.map((item, index) => (
                  <li key={index}>{typeof item === 'string' ? item : <>{item.prefix}<a href={item.href}>{item.linkText}</a>{item.suffix}</>}</li>
                ))}
              </ul>
            </article>
          </li>
        ))}
      </ol>
    </section>
  )
}
