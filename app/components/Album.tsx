'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import type { Interest } from '../content'
import styles from './Album.module.css'

/** One interest's photos, one at a time and large. */
export default function Album({ interest, start, onClose }: { interest: Interest; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start)
  const dialog = useRef<HTMLDialogElement>(null)
  const { photos } = interest, photo = photos[index]
  const turn = (by: number) => setIndex(now => (now + by + photos.length) % photos.length)

  useEffect(() => {
    const el = dialog.current!
    if (!el.open) el.showModal()
    const before = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = before }
  }, [])

  return (
    <dialog
      ref={dialog} className={styles.album} aria-label={`${interest.title}, photos`} onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) dialog.current!.close() }}
      onKeyDown={event => { if (event.key === 'ArrowRight') turn(1); if (event.key === 'ArrowLeft') turn(-1) }}
    >
      <figure className={styles.photo} style={{ '--ratio': photo.ratio } as React.CSSProperties}>
        <Image key={photo.src} src={photo.src.replace('.webp', '.full.webp')} alt={photo.alt} fill sizes="100vw" unoptimized
          style={{ backgroundImage: `url(${photo.src})` }} />
      </figure>
      <div className={styles.foot}>
        <p aria-live="polite"><b>{photo.caption ?? interest.title}</b><span>{index + 1} of {photos.length}</span></p>
        <button type="button" onClick={() => turn(-1)} aria-label="Previous photo"><ArrowLeft size={22} /></button>
        <button type="button" onClick={() => turn(1)} aria-label="Next photo"><ArrowRight size={22} /></button>
        <button type="button" onClick={() => dialog.current!.close()} aria-label="Close"><X size={22} /></button>
      </div>
    </dialog>
  )
}
