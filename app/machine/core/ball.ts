import * as THREE from 'three'

/** The ball's paint: cream lacquer, one wide band, and a roundel with his initials on either side of it. */
export function ballTexture() {
  const w = 1024, h = 512, canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff6e6'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#1b1b1f'
  c.fillRect(0, h * .3, w, h * .4)
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-dela') || 'sans-serif'
  for (const x of [w * .25, w * .75]) {
    c.fillStyle = '#fff6e6'
    c.beginPath()
    c.arc(x, h / 2, h * .15, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#1b1b1f'
    c.font = `${h * .135}px ${family}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('OI', x, h * .505)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}
