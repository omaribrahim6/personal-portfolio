import { ArrowUpRight } from 'lucide-react'
import { awards, competitions } from '../content'
import { wall } from './walls'
import Title from './Title'
import styles from './Wins.module.css'

/** What is stamped on the gong: a place if there was one. */
const stamp = (result: string) => /^1st/.test(result) ? '1ST' : /^2nd/.test(result) ? '2ND' : /^Best Use/.test(result) ? 'x2' : /^Most/.test(result) ? 'TOP' : /^Engineer/.test(result) ? 'No.1' : 'WIN'

export default function Wins() {
  return (
    <section id="awards" data-m="awards" aria-labelledby="awards-title" className={styles.wins} {...wall('awards')}>
      <Title id="awards-title" name="wins" word="WINS">
        {competitions.length} hackathons and CTFs entered, {competitions.length} placed. Plus one award I didn’t see coming.
      </Title>
      <ol className={styles.list}>
        {awards.map(award => (
          <li key={award.event + award.result} className={styles.win} data-m="win">
            <div className={styles.gong} data-m="gong" data-stamp={stamp(award.result)} aria-hidden="true" />
            <div className={styles.what}>
              <h3>{award.result}</h3>
              <p className={styles.event}>{award.event}, {award.date}</p>
              <p>{award.detail}</p>
              {award.project && (
                <a className="go" href={award.project.href} {...(award.project.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                  {award.project.label.replace(/^see the (code|build) · /, '')}<ArrowUpRight size={16} />
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className={styles.exit} data-m="wins-exit" aria-hidden="true" />
    </section>
  )
}
