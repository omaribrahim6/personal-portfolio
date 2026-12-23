import type { CSSProperties } from 'react'
import { roles, type Category, type Role } from '../../content'
import styles from './Story.module.css'

// The years the ramps are measured against.
const FIRST = [2024, 9], LAST = [2026, 12]
const month = (value: string) => { const [y, m] = value.split('-').map(Number); return (y - FIRST[0]) * 12 + m - FIRST[1] }
const MONTHS = month(LAST.join('-')) + 1

const PAINT: Record<Category, string> = { education: 'sky', experience: 'yellow', volunteer: 'pink' }
const plain = (text: string) => text.replace(/ — /g, ' to ')

function span({ start, end }: Role) {
  if (!start) return [-1, -2]
  return [month(start), end && end !== 'present' ? Math.min(MONTHS - 1, month(end)) : MONTHS - 1]
}

export default function Story() {
  return (
    <section id="about" data-wall className={styles.story} aria-labelledby="about-title">
      <header className={styles.head}>
        <h2 id="about-title" className="sign">The story so far</h2>
        <p>
          Eleven roles, one ramp each. Every sleeper under a ramp is a month, from September 2024 to December 2026, and the tall ones are the months I was there.
        </p>
        <ul className={styles.legend}>
          <li data-paint="yellow">Work</li><li data-paint="pink">Volunteering</li><li data-paint="sky">University</li>
        </ul>
      </header>
      <i data-m="story-lead" className={styles.lead} />

      <ol className={styles.roles}>
        {roles.map((role, index) => {
          const [from, to] = span(role)
          return (
            <li key={role.id} id={`story-${role.id}`} className={styles.role} style={{ '--row': index + 1 } as CSSProperties} data-side={index % 2 ? 'right' : 'left'}>
              <i data-m="ramp" className={styles.ramp} data-from={from} data-to={to} data-months={MONTHS} data-paint={PAINT[role.category]} />
              <article data-plate className={styles.plate} data-paint={PAINT[role.category]}>
                <h3>{role.organization}</h3>
                <p className={styles.title}>{role.title}</p>
                {role.period && <p className={styles.period}>{plain(role.period)}</p>}
                <ul>
                  {role.details.map((detail, i) => (
                    <li key={i}>{typeof detail === 'string' ? detail : <>{detail.prefix}<a href={detail.href}>{detail.linkText}</a>{detail.suffix}</>}</li>
                  ))}
                </ul>
              </article>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
