import { ArrowUpRight } from 'lucide-react'
import { projects, type Project } from '../content'
import { wall, type Wall } from './walls'
import Title from './Title'
import styles from './Work.module.css'

const rooms: Record<string, { wall: Wall; tone: 'ink' | 'cream' }> = {
  Mamdani: { wall: 'mamdani', tone: 'ink' },
  Clascade: { wall: 'clascade', tone: 'cream' },
  Revenant: { wall: 'revenant', tone: 'ink' },
  QueryForge: { wall: 'queryforge', tone: 'cream' },
}

function Room({ project, index }: { project: Project; index: number }) {
  const room = rooms[project.title], [event, prize] = project.award.split(' — ')
  const out = [
    ...(project.demo ? [{ href: project.demo, label: project.demoLabel ?? 'Demo' }] : []),
    ...(project.github ? [{ href: project.github, label: 'Code' }] : []),
    ...(project.devpost ? [{ href: project.devpost, label: 'Devpost' }] : []),
  ]
  return (
    <article className={styles.room} data-tone={room.tone} data-side={index % 2 ? 'left' : 'right'} aria-labelledby={`project-${index}`} data-m={`room-${index}`} {...wall(room.wall)}>
      {index === 0 && (
        <div className={styles.head}>
          <Title id="projects-title" name="work" word="WORK">Four things I built against a clock. The ball will show you what each one does.</Title>
        </div>
      )}
      <div className={styles.inner}>
        <div className={styles.rig} data-m={`rig-${index}`} aria-hidden="true" />
        <div className={styles.copy}>
          <h3 id={`project-${index}`}>{project.title}</h3>
          <p className={styles.prize}>{prize ?? event}{prize && <span>{event}</span>}</p>
          <p>{project.description}</p>
          <p className={styles.tags} aria-label="Built with">{project.tags.join(', ')}</p>
          <div className={styles.links}>
            {out.map(link => <a key={link.href} className="go" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight size={16} /></a>)}
          </div>
        </div>
      </div>
    </article>
  )
}

export default function Work() {
  return (
    <section id="projects" aria-labelledby="projects-title">
      {projects.map((project, index) => <Room key={project.title} project={project} index={index} />)}
    </section>
  )
}
