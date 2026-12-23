import { roles, type Detail } from '../content'
import { wall } from './walls'
import Title from './Title'
import styles from './Story.module.css'

const kinds = { experience: 'Work', volunteer: 'Volunteering', education: 'Education' } as const

function Line({ detail }: { detail: Detail }) {
  if (typeof detail === 'string') return <li>{detail}</li>
  return <li>{detail.prefix}<a href={detail.href}>{detail.linkText}</a>{detail.suffix}</li>
}

// Two roles to a floor, and a run of rail above each floor that the ball takes from one to the next.
const floors = Array.from({ length: Math.ceil(roles.length / 2) }, (_, i) => roles.slice(i * 2, i * 2 + 2))

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** What the little sign over the rail says: when it started. */
const sign = (start?: string) => start ? `${months[Number(start.slice(5)) - 1]} ${start.slice(2, 4)}` : 'Web'

export default function Story() {
  return (
    <section id="about" data-m="about" aria-labelledby="about-title" className={styles.story} {...wall('about')}>
      <Title id="about-title" name="story" word="STORY">
        Studying software engineering, shipping sites people depend on, and getting paid to find the holes in them.
      </Title>
      {floors.map((floor, i) => (
        <div key={i} className={styles.floor} data-m="floor">
          <div className={styles.rail} data-m="ramp" aria-hidden="true" />
          {floor.map(role => (
            <article key={role.id} id={`story-${role.id}`} className={styles.role}>
              <div className={styles.emblem} data-m="emblem" data-role={role.id} data-sign={sign(role.start)} aria-hidden="true" />
              <div>
                <h3>{role.organization}</h3>
                <p className={styles.title}>{role.title}</p>
                <p className={styles.when}>{role.period ?? kinds[role.category]}{role.period && role.category !== 'experience' ? `, ${kinds[role.category].toLowerCase()}` : ''}</p>
                <ul>{role.details.map((detail, k) => <Line key={k} detail={detail} />)}</ul>
              </div>
            </article>
          ))}
        </div>
      ))}
      <div className={styles.exit} data-m="story-exit" aria-hidden="true" />
    </section>
  )
}
