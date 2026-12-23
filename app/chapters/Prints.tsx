'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import type { Photo } from '../content'
import styles from './Prints.module.css'

/** Both sizes of every photo are already made by scripts/photos.mjs, so they are served as they are. */
const size = (photo: Photo, height: number) => ({ width: Math.round(height * photo.ratio), height, unoptimized: true })
const full = (photo: Photo) => photo.src.replace('.webp', '.full.webp')

/** A few photos pinned to the wall (the machine adds the pins), and all of them behind a click. */
export default function Prints({ title, photos }: { title: string; photos: Photo[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState<number | null>(null)
  const pinned = photos.slice(0, 4), more = photos.length - pinned.length, photo = at === null ? null : photos[at]

  const open = (index: number) => { setAt(index); dialog.current?.showModal() }
  const step = (by: number) => setAt(index => index === null ? null : (index + by + photos.length) % photos.length)

  return (
    <>
      <ul className={styles.prints} data-count={pinned.length}>
        {pinned.map((item, i) => (
          <li key={item.src} data-m="print" style={{ '--ratio': item.ratio } as React.CSSProperties}>
            <button type="button" onClick={() => open(i)} aria-label={`Open the photo: ${item.alt}`}>
              <Image src={item.src} alt={item.alt} {...size(item, 640)} />
            </button>
          </li>
        ))}
      </ul>
      {more > 0 && <button type="button" className={`go ${styles.more}`} onClick={() => open(pinned.length)}>{more} more {more === 1 ? 'photo' : 'photos'}</button>}

      <dialog ref={dialog} className={styles.viewer} aria-label={`${title}, photos`} onClose={() => setAt(null)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}
        onKeyDown={event => { if (event.key === 'ArrowRight') step(1); if (event.key === 'ArrowLeft') step(-1) }}>
        {photo && (
          <figure>
            <Image key={photo.src} src={full(photo)} alt={photo.alt} {...size(photo, 1600)} loading="eager" />
            <figcaption>
              <span>{photo.caption ?? title}</span>
              <button type="button" onClick={() => step(-1)} aria-label="Previous photo"><ArrowLeft size={20} /></button>
              <button type="button" onClick={() => step(1)} aria-label="Next photo"><ArrowRight size={20} /></button>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="Close"><X size={20} /></button>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  )
}
