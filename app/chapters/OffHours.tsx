import { ArrowUpRight } from 'lucide-react'
import { interests, type Interest, type Photo } from '../content'
import { wall } from './walls'
import Prints from './Prints'
import Title from './Title'
import styles from './OffHours.module.css'

type Row = { model: string; title: string; body: string; figure?: string; links?: Interest['links']; photos: Photo[] }

const outside: Record<string, string> = {
  hike: 'When the laptop closes I go outside. Mostly up.',
  ski: 'In winter, the same hills in the other direction.',
  paddle: 'And in summer, out on the water, on a board or in a kayak.',
}
const models: Record<string, string> = { competing: 'podium', content: 'creator', security: 'security', soccer: 'soccer' }

/** One figure to a row. The outdoors has three, because he dresses for each. */
const rows: Row[] = interests.flatMap((interest): Row[] => interest.outfits
  ? interest.outfits.map(({ id, label }) => ({ model: id, title: label, body: outside[id], photos: interest.photos.filter(photo => photo.with === id) }))
  : [{ model: models[interest.id], title: interest.title, body: interest.body, figure: interest.figure, links: interest.links, photos: interest.photos }])

export default function OffHours() {
  return (
    <section id="interests" data-m="interests" aria-labelledby="interests-title" className={styles.off} {...wall('interests')}>
      <Title id="interests-title" name="off" word="OFF HOURS">What I do when nothing is due. I checked: every one of these also involves keeping score.</Title>
      {rows.map((row, i) => (
        <article key={row.model} className={styles.row} data-m="hobby" data-flip={i % 2 === 1}>
          <div className={styles.stand} data-m="stand" data-model={row.model} aria-hidden="true" />
          <div className={styles.copy}>
            <h3>{row.title}</h3>
            <p>{row.body}</p>
            {row.links && (
              <p className={styles.links}>
                {row.links.map(link => <a key={link.href} className="go" href={link.href} {...(link.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{link.label}<ArrowUpRight size={16} /></a>)}
              </p>
            )}
            {row.photos.length > 0 && <Prints title={row.title} photos={row.photos} />}
          </div>
        </article>
      ))}
      <div className={styles.exit} data-m="off-exit" aria-hidden="true" />
    </section>
  )
}
