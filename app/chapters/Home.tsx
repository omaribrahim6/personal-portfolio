import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { links } from '../content'
import { wall } from './walls'
import styles from './Home.module.css'

export default function Home() {
  return (
    <section id="home" data-m="home" className={styles.home} aria-labelledby="name" {...wall('home')}>
      <h1 id="name" className={styles.name} data-m="name" data-m-word aria-label="Omar Ibrahim">
        <span aria-hidden="true">OMAR</span>
        <span aria-hidden="true"><b>IBRA</b><b>HIM</b></span>
      </h1>
      <div className={styles.run} data-m="run" aria-hidden="true"><i data-m="gate" /></div>
      <div className={styles.copy}>
        <p className={styles.lede}>Developer and security auditor. I build things, then try to break them.</p>
        <div className={styles.more}>
          <p>Software Engineering at Carleton University. Currently looking for internships in software development and security.</p>
          <div className={styles.links}>
            <a className="go" data-down href="#projects">See my work <ArrowDown size={16} /></a>
            <a className="go" href={links.resume} target="_blank" rel="noopener noreferrer">Résumé <ArrowUpRight size={16} /></a>
            <a className="go" href={links.github} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={16} /></a>
            <a className="go" href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRight size={16} /></a>
          </div>
        </div>
      </div>
    </section>
  )
}
