'use client'

import { motion } from 'framer-motion'
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { awardFilters, awards, modes, type Mode } from '../content'
import Plate, { Ground } from './Plate'
import Painting from './Painting'
import Rail from './Rail'
import styles from './Wins.module.css'

// One mark per kind of win, left on the hill. A flag gets raised for something broken into,
// stones get stacked for something built, and the moon fills for the one that was given.
function Mark({ mode }: { mode: Mode }) {
  if (mode === 'broke') return (
    <svg viewBox="0 0 30 44" className={styles.mark} aria-hidden="true">
      <ellipse className={styles.cast} cx="11" cy="41.4" rx="8" ry="1.1" />
      <path fill="url(#mark-pole)" d="M7.3 3.2h1.5l.35 38.2H6.9Z" />
      <circle fill="#ffd9a8" cx="8.05" cy="2.7" r="1.15" />
      <g className={styles.flag}>
        <path fill="url(#mark-flag)" d="M8.9 4.4c4.4-2 7.2 1.9 11.4.5 2.4-.8 4.6-.8 7.2.5-2 1.7-3.4 3.2-4 4.8 1.7 1.2 3 2.7 3.9 4.7-3.2-1-5.4-1-7.8-.2-4 1.3-6.6-1.9-10.7-.1Z" />
        <path fill="rgba(90,8,34,.32)" d="M13.2 3.75c1.5 3.2 1.4 7.3.2 10.3 1.2.2 2.3.7 3.5.9 1.3-3.2 1.4-7.2-.3-10.7-1.1-.2-2.2-.6-3.4-.5Z" />
        <path fill="none" stroke="rgba(255,214,180,.8)" strokeWidth=".35" d="M8.9 4.4c4.4-2 7.2 1.9 11.4.5 2.4-.8 4.6-.8 7.2.5" />
      </g>
      <path fill="url(#mark-stone)" d="M3.6 41.5c.3-1.9 1.9-2.7 3.5-2.5 1.3-.9 3.5-.5 4.1.9 1.2 0 1.9.7 2 1.7Z" />
    </svg>
  )
  if (mode === 'built') return (
    <svg viewBox="0 0 30 44" className={styles.mark} aria-hidden="true">
      <ellipse className={styles.cast} cx="17" cy="40.6" rx="13" ry="1.5" />
      {STONES.map(([shape, crack], index) => (
        <g key={index} className={styles.stone} data-stone={index}>
          <path fill={index === 3 ? 'url(#mark-coral)' : 'url(#mark-stone)'} d={shape} />
          <path fill="none" stroke="rgba(6,8,44,.5)" strokeWidth=".4" strokeLinecap="round" d={crack} />
        </g>
      ))}
    </svg>
  )
  return (
    <svg viewBox="0 0 30 44" className={styles.mark} aria-hidden="true">
      <circle className={styles.halo} cx="15" cy="21" r="12.5" />
      <circle fill="url(#mark-moon)" cx="15" cy="21" r="8" />
      <g fill="rgba(170,96,30,.26)">
        <ellipse cx="12.3" cy="18.6" rx="2.3" ry="1.8" /><ellipse cx="16.8" cy="23.3" rx="2.7" ry="2.1" /><circle cx="17.6" cy="17.2" r="1.2" /><circle cx="11.8" cy="24.2" r="1" /><circle cx="14.7" cy="26.8" r=".7" />
      </g>
      <g clipPath="url(#mark-disc)"><circle className={styles.bite} cx="19.5" cy="18.5" r="7" /></g>
    </svg>
  )
}

/** River stones, the widest at the bottom: the shape of each, and a crack across it. */
const STONES = [
  ['M4.7 37.3c-.5-3 2.7-5.1 6.8-5.5 4.6-.5 10.3-.3 12.8 2.5 1.7 2 .9 4.7-1.9 5.7-4.1 1.4-11.3 1.3-14.8.1-1.7-.6-2.7-1.5-2.9-2.8Z', 'M8.2 34.9c2 .8 3.3.4 4.9 1.6'],
  ['M7.5 28.7c-.2-2.6 2.7-4.3 6.3-4.7 4-.4 7.9.5 8.9 2.9.9 2.2-.5 4-3 4.7-3.3.9-7.6.9-10.1-.1-1.3-.5-2-1.5-2.1-2.8Z', 'M17.4 25.7c.8 1 .4 1.9 1.7 2.9'],
  ['M10.1 21.3c-.1-2.2 2.1-3.7 4.9-3.8 3-.1 5.3 1 5.6 3 .2 1.7-1.2 2.9-3.1 3.3-2.2.4-4.4.3-5.9-.4-.9-.4-1.4-1.1-1.5-2.1Z', 'M12.3 19.9c.9.3 1.3.1 2 .7'],
  ['M12 15.3c0-1.6 1.5-2.7 3.3-2.7 1.9 0 3.1.9 3.1 2.3 0 1.5-1.2 2.4-2.9 2.5-2 .2-3.5-.7-3.5-2.1Z', 'M14.3 14.2c.4.3.7.2 1.1.5'],
] as const

/** The colours the marks are painted with, defined once for all of them. */
const Pigments = () => (
  <svg className={styles.pigments} aria-hidden="true">
    <radialGradient id="mark-stone" cx=".34" cy=".08" r="1.05"><stop offset="0" stopColor="#dfe4ff" /><stop offset=".26" stopColor="#8b95e6" /><stop offset=".62" stopColor="#3b429f" /><stop offset="1" stopColor="#14164f" /></radialGradient>
    <radialGradient id="mark-coral" cx=".34" cy=".08" r="1.05"><stop offset="0" stopColor="#ffe3cc" /><stop offset=".3" stopColor="#ff9270" /><stop offset=".7" stopColor="#d2475a" /><stop offset="1" stopColor="#6d2450" /></radialGradient>
    <linearGradient id="mark-flag" x1="0" x2="1" y1="0" y2=".35"><stop offset="0" stopColor="#c92c30" /><stop offset=".45" stopColor="#ff6a45" /><stop offset="1" stopColor="#e23c33" /></linearGradient>
    <linearGradient id="mark-pole"><stop offset="0" stopColor="#120d36" /><stop offset=".55" stopColor="#3a2a72" /><stop offset="1" stopColor="#ffb39c" /></linearGradient>
    <clipPath id="mark-disc"><circle cx="15" cy="21" r="8.1" /></clipPath>
    <radialGradient id="mark-moon" cx=".36" cy=".3" r=".8"><stop offset="0" stopColor="#fff1cc" /><stop offset=".5" stopColor="#f6bd62" /><stop offset="1" stopColor="#c97a3c" /></radialGradient>
  </svg>
)

const places = { broke: 'flagged', built: 'stacked', named: 'given' } as const

export default function Wins() {
  const [filter, setFilter] = useState<Mode | 'all'>('all')
  const shown = awards.filter(award => filter === 'all' || award.mode === filter)

  return (
    <section id="awards" aria-labelledby="awards-title">
      <Plate index={3} scene="summit" after="arch" tone="light" kicker="scoreboard" title="Wins" titleId="awards-title">
        Hackathons, CTFs, and one award I didn’t see coming. Every win was either something I built or something I broke.
      </Plate>

      <Ground scene="summit" className={styles.ground}>
        <Pigments />
        <div className="measure">
          <div className={`label filters ${styles.filters}`} role="group" aria-label="Filter the wins">
            {awardFilters.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}<small>{key === 'all' ? awards.length : awards.filter(award => award.mode === key).length}</small>
              </button>
            ))}
          </div>

          <Rail label="Wins, one card per award" reset={filter}>
              {shown.map(award => (
                <motion.li key={`${award.event}-${award.result}`} className={styles.row} data-mode={award.mode} data-lit={filter !== 'all'}
                  initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }}>
                  <div className={styles.place}>
                    <Painting scene={places[award.mode]} variant={awards.indexOf(award)} className={styles.painting} />
                    <Mark mode={award.mode} />
                  </div>
                  <div className={styles.what}>
                    <p className={`label ${styles.when}`}><span>{award.date}</span><span>{modes[award.mode]}</span></p>
                    <h3>{award.result}</h3>
                    <p className={styles.event}>{award.event}</p>
                    <p className={styles.detail}>{award.detail}</p>
                    {award.project && (
                      <a className={`go ${styles.build}`} href={award.project.href} {...(award.project.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                        {award.project.label}<ArrowUpRight size={13} />
                      </a>
                    )}
                  </div>
                </motion.li>
              ))}
          </Rail>
          <p className={`label ${styles.count}`}>{shown.length} of {awards.length} · Feb – Nov 2026</p>
        </div>
      </Ground>
    </section>
  )
}
