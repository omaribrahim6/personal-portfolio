'use client'

import { useState } from 'react'
import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { interests, type Interest } from '../content'
import Album from './Album'
import styles from './Lake.module.css'

/** The ones that get hung, by the end of their file name. The rest are in the album. */
const hung: Record<string, string[]> = {
  outdoors: ['hike-peak', 'ski-chairs', 'via-ferrata', 'paddleboard'],
  competing: ['astralis', 'hack-the-hill', 'hackpsu-litmus'],
  security: ['log4shell-range', 'northstorm'],
  soccer: ['match', 'super-league'],
}

export default function Lake() {
  const [open, setOpen] = useState<{ interest: Interest; index: number } | null>(null)

  return (
    <section id="interests" data-scene="lake" className={styles.lake} aria-labelledby="interests-title">
      <header className={styles.head} data-dry=".86 70">
        <h2 id="interests-title">Off hours</h2>
        <p>What I do once the laptop is shut. Every photo goes down wet and dries as you get to it.</p>
      </header>
      {interests.map(interest => {
        const prints = (hung[interest.id] ?? []).map(name => interest.photos.findIndex(photo => photo.src.endsWith(`/${name}.webp`)))
        return (
          <article key={interest.id} className={styles.interest} data-interest={interest.id}>
            <div className={styles.words} data-dry=".93 64">
              <h3>{interest.title}</h3>
              <p className={styles.kicker}>{interest.kicker}</p>
              <p>{interest.body}</p>
              <div className={styles.links}>
                {interest.links?.map(link => (
                  <a key={link.label} className="stroke" href={link.href} {...(link.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{link.label}<ArrowUpRight size={16} /></a>
                ))}
                {interest.photos.length > prints.length && (
                  <button type="button" className="stroke" onClick={() => setOpen({ interest, index: 0 })}>All {interest.photos.length} photos</button>
                )}
              </div>
            </div>
            {prints.map(index => {
              const photo = interest.photos[index]
              return (
                <figure key={photo.src}>
                  <button type="button" data-print onClick={() => setOpen({ interest, index })} style={{ aspectRatio: photo.ratio }} aria-label={`Open the photo larger: ${photo.caption ?? interest.title}`}>
                    <Image src={photo.src} alt={photo.alt} fill sizes="720px" unoptimized />
                  </button>
                  {photo.caption && <figcaption data-dry=".72 22">{photo.caption}</figcaption>}
                </figure>
              )
            })}
          </article>
        )
      })}
      {open && <Album interest={open.interest} start={open.index} onClose={() => setOpen(null)} />}
    </section>
  )
}
