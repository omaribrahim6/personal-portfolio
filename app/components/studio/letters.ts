/**
 * Draws the words of `els` where the page has them, white on black, on a canvas the size of `frame`.
 * The shaders read it as masking fluid. The words themselves stay on the page, for reading and selecting.
 */
export function letters(els: HTMLElement[], frame: DOMRect, scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(frame.width * scale))
  canvas.height = Math.max(1, Math.round(frame.height * scale))
  const ink = canvas.getContext('2d')!
  ink.fillStyle = '#000'
  ink.fillRect(0, 0, canvas.width, canvas.height)
  ink.fillStyle = '#fff'
  ink.scale(scale, scale)
  for (const el of els) {
    const box = el.getBoundingClientRect(), style = getComputedStyle(el), text = el.textContent ?? ''
    ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ink.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    ink.wordSpacing = style.wordSpacing
    const metrics = ink.measureText(text)
    const ascent = metrics.fontBoundingBoxAscent, descent = metrics.fontBoundingBoxDescent
    ink.fillText(text, box.left - frame.left, box.top - frame.top + (box.height - ascent - descent) / 2 + ascent)
  }
  return canvas
}
