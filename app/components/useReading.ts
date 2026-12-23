import { useEffect, useState } from 'react'

/** True while somebody is reading their way down the page, false at the top and as soon as they turn round. */
export function useReading() {
  const [reading, setReading] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    function onScroll() {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setReading(y > last && y > window.innerHeight * .25)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return reading
}
