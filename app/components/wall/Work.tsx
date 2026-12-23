import type { CSSProperties } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { projects, type Project } from '../../content'
import styles from './Work.module.css'

/** Each project's wall, what hangs on it, and how wide its name is in ems (so the name can fill the wall). */
const walls = [
  { m: 'mamdani', ems: 5.62, idea: 'Every house on the street reports the same hole. The city gets one work order.' },
  { m: 'clascade', ems: 6, idea: 'The deck they already have, unfolding into something the class can walk down.' },
  { m: 'revenant', ems: 5.98, idea: 'Somewhere in here is the reason. Follow the drawers.' },
  { m: 'queryforge', ems: 7.27, idea: 'A question goes in along the top. The answer comes back along the bottom.' },
]
const short = (title: string) => title.replace(' — ', ', ').replace(/ — /g, ', ')

function Links({ project }: { project: Project }) {
  const links = [
    project.demo && [project.demoLabel ?? 'Live demo', project.demo], project.github && ['Code', project.github], project.devpost && ['Devpost', project.devpost],
  ].filter(Boolean) as [string, string][]
  return (
    <p className={styles.links}>
      {links.map(([label, href]) => <a key={href} className="key" href={href} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight size={16} /></a>)}
    </p>
  )
}

export default function Work() {
  return (
    <div id="projects" role="region" aria-labelledby="projects-title">
      {projects.map((project, index) => {
        const wall = walls[index]
        return (
          <section key={project.title} id={`project-${index}`} data-wall className={styles.project} data-look={wall.m} aria-labelledby={`${wall.m}-title`} style={{ '--ems': wall.ems } as CSSProperties}>
            <i data-m={`${wall.m}-top`} className={styles.top} />
            {index === 0 && <h2 id="projects-title" className={styles.heading}>Selected work: four things I built, three of them at hackathons</h2>}
            <h3 id={`${wall.m}-title`} className={`sign ${styles.name}`}>{project.title}</h3>
            <div className={styles.copy}>
              <p className={styles.award}>{short(project.award)}</p>
              <p>{short(project.description)}</p>
              <p className={styles.tags}>Built with {project.tags.slice(0, -1).join(', ')} and {project.tags[project.tags.length - 1]}</p>
              <Links project={project} />
            </div>
            <div className={styles.stage}>
              <p className={`machine-only ${styles.idea}`}>{wall.idea}</p>
              <div data-m={wall.m} className={`machine-only ${styles.slot}`} />
            </div>
            <i data-m={`${wall.m}-lead`} className={styles.lead} />
          </section>
        )
      })}
    </div>
  )
}
