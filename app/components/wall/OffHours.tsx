'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react'
import { interests, type Interest, type Photo } from '../../content'
import styles from './OffHours.module.css'

const PRINTS = 4

function Prints({ interest, showing, onOpen }: { interest: Interest; showing?: string; onOpen: (photos: Photo[], index: number) => void }) {
  const { photos } = interest
  if (!photos.length) return null
  const pool = showing ? photos.filter(photo => photo.with === showing) : photos, shown = pool.slice(0, PRINTS)
  return (
    <div className={styles.prints}>
      {shown.map((photo, i) => (
        <button key={photo.src} type="button" className={styles.print} data-i={i} onClick={() => onOpen(photos, photos.indexOf(photo))} aria-label={`Open the photo: ${photo.alt}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- small webp files made for this size by scripts/photos.mjs */}
          <img src={photo.src} alt="" loading="lazy" style={{ aspectRatio: photo.ratio }} />
          {photo.caption && <span>{photo.caption}</span>}
        </button>
      ))}
      {photos.length > shown.length && <button type="button" className={`go ${styles.more}`} onClick={() => onOpen(photos, 0)}>All {photos.length} photos</button>}
    </div>
  )
}

export default function OffHours() {
  const [showing, setShowing] = useState(0)
  const [sheet, setSheet] = useState<{ photos: Photo[]; index: number } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  // The turntable says who is facing front, whether the ball or a button turned it.
  useEffect(() => {
    const onShowing = (event: Event) => setShowing((event as CustomEvent<number>).detail)
    document.addEventListener('machine:showing', onShowing)
    return () => document.removeEventListener('machine:showing', onShowing)
  }, [])

  const open = (photos: Photo[], index: number) => { setSheet({ photos, index }); dialog.current?.showModal() }
  const step = (by: number) => setSheet(now => now && { ...now, index: (now.index + by + now.photos.length) % now.photos.length })
  const photo = sheet?.photos[sheet.index]

  return (
    <section id="interests" data-wall className={styles.off} aria-labelledby="interests-title">
      <i data-m="offhours-top" className={styles.top} />
      <header className={styles.head}>
        <h2 id="interests-title" className="sign">Off hours</h2>
        <p>What I do when I’m not shipping something.<span className="machine-only"> The ball runs these too.</span></p>
      </header>

      {interests.map((interest, index) => (
        <article key={interest.id} className={styles.interest} data-side={index % 2 ? 'right' : 'left'} data-id={interest.id}>
          <div data-m={`fig-${interest.id}`} className={`machine-only ${styles.figure}`} />
          <div className={styles.copy}>
            <h3>{interest.title}</h3>
            <p>{interest.body}</p>
            {interest.outfits && (
              <div className={styles.outfits} role="group" aria-label="Turn the table to">
                {interest.outfits.map((outfit, i) => (
                  <button key={outfit.id} type="button" className="key" aria-pressed={showing === i} onClick={() => { setShowing(i); document.dispatchEvent(new CustomEvent('machine:outfit', { detail: i })) }}>{outfit.label}</button>
                ))}
              </div>
            )}
            {!!interest.links?.length && (
              <p className={styles.links}>
                {interest.links.map(link => <a key={link.href} className="go" href={link.href} {...(link.href.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{link.label}<ArrowUpRight size={15} /></a>)}
              </p>
            )}
            <Prints interest={interest} showing={interest.outfits?.[showing].id} onOpen={open} />
          </div>
          {interest.id === 'soccer' && <div className={`machine-only ${styles.pitch}`}><div data-m="goal" className={styles.goal} /></div>}
          {interest.id !== 'soccer' && <i data-m={`run-${interest.id}`} className={styles.run} />}
        </article>
      ))}

      <dialog ref={dialog} className={styles.sheet} aria-label="Photos" onClose={() => setSheet(null)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}
        onKeyDown={event => { if (event.key === 'ArrowRight') step(1); if (event.key === 'ArrowLeft') step(-1) }}>
        {photo && sheet && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={photo.src} src={photo.src.replace(/\.webp$/, '.full.webp')} alt={photo.alt} />
            <figcaption>
              <span>{photo.caption ?? photo.alt}</span>
              <span className={styles.sheetNav}>
                {sheet.photos.length > 1 && <>
                  <button type="button" onClick={() => step(-1)} aria-label="Previous photo"><ArrowLeft size={18} /></button>
                  {sheet.index + 1} of {sheet.photos.length}
                  <button type="button" onClick={() => step(1)} aria-label="Next photo"><ArrowRight size={18} /></button>
                </>}
                <button type="button" onClick={() => dialog.current?.close()} aria-label="Close"><X size={19} /></button>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </section>
  )
}
