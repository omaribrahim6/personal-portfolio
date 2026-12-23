'use client'

import { ArrowUpRight, Play } from 'lucide-react'
import { awards, type Mode } from '../../content'
import styles from './Wins.module.css'

const PAINT: Record<Mode, string> = { built: 'yellow', broke: 'pink', named: 'mint' }
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen']
const plain = (text: string) => text.replace(' — ', ', ')
const count = (mode: Mode) => awards.filter(award => award.mode === mode).length

export default function Wins() {
  return (
    <section id="awards" data-wall className={styles.wins} aria-labelledby="awards-title">
      <i data-m="wins-top" className={styles.top} />
      <header className={styles.head}>
        <h2 id="awards-title" className="sign">Wins</h2>
        <div className={styles.counter} aria-hidden="true"><i data-m="counter" /></div>
        <div className={styles.about}>
          <p>{NUMBERS[awards.length] ?? awards.length} since February, tuned low to high. Every bar the ball hits is one of them.</p>
          <ul className={styles.legend}>
            {(Object.keys(PAINT) as Mode[]).map(mode => <li key={mode} data-paint={PAINT[mode]}>{count(mode)} {mode === 'named' ? 'I was named for' : mode === 'built' ? 'I built something for' : 'I broke into something for'}</li>)}
          </ul>
          <button type="button" className="machine-only key" onClick={() => document.dispatchEvent(new CustomEvent('machine:play'))}><Play size={16} fill="currentColor" />Play them</button>
        </div>
      </header>
      <i data-m="wins-lead" className={styles.lead} />

      <div className={styles.body}>
        <div data-m="tower" className={styles.tower} />
        <ol className={styles.list}>
          {awards.map(award => (
            <li key={award.event} data-m="win" data-paint={PAINT[award.mode]} className={styles.win}>
              <i data-lamp className={styles.lamp} />
              <div>
                <h3>{award.event}</h3>
                <p className={styles.event}><b>{plain(award.result)}</b>, {award.date}</p>
                <p className={styles.detail}>{plain(award.detail)}</p>
                {award.project && (
                  <a className="go" href={award.project.href} {...(award.project.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                    {award.project.label.split(' · ').reverse()[0]}{award.project.href.startsWith('#') ? ', up the page' : ', the code'}<ArrowUpRight size={15} />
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
