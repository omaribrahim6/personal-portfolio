import * as THREE from 'three'
import { BRASS, CREAM, INK, STEEL } from '../core/engine'
import { outline, place, roundRect, type Mesher, type Paint } from '../core/mesher'

// One small object for each place he has worked. Each is drawn in a 100-unit square, centred, back to the wall.

const c = (color: string, gloss = .6): Paint => ({ color, gloss })
const TOMATO = c('#f4512c'), COBALT = c('#2740d6'), MARIGOLD = c('#f9b72e'), LEAF = c('#17694c'), LILAC = c('#b9a4f4'), PLUM = c('#6d1743')

export function heart(size: number) {
  const s = new THREE.Shape(), k = size / 100
  s.moveTo(0, -44 * k)
  s.bezierCurveTo(-20 * k, -26 * k, -50 * k, -8 * k, -48 * k, 18 * k)
  s.bezierCurveTo(-46 * k, 46 * k, -10 * k, 50 * k, 0, 22 * k)
  s.bezierCurveTo(10 * k, 50 * k, 46 * k, 46 * k, 48 * k, 18 * k)
  s.bezierCurveTo(50 * k, -8 * k, 20 * k, -26 * k, 0, -44 * k)
  return s
}

export const emblems: Record<string, (m: Mesher) => void> = {
  // A mortarboard, tassel out.
  carleton(m) {
    m.lathe([[0, 0], [27, 0], [30, 26], [0, 26]], INK, place(0, -20, 34, -Math.PI / 2), 32)
    m.box(74, 7, 74, INK, place(0, 12, 38, .42, Math.PI / 4, 0), 2)
    m.ball(0, 17, 40, 5, TOMATO)
    m.tube([[0, 17, 40], [22, 13, 60], [34, 4, 66], [36, -18, 66]], 1.8, TOMATO, 7)
    m.rod([36, -16, 66], [36, -36, 66], 3.4, TOMATO, 12, 6)
  },
  // Two people talking, one of them a machine.
  journale(m) {
    const bubble = roundRect(84, 52, 16)
    m.slab(bubble, 26, TOMATO, place(-4, 14, 0), 4)
    m.slab(outline([[-26, 0], [-4, 0], [-28, -22]]), 26, TOMATO, place(0, -10, 0), 3)
    for (const x of [-26, -4, 18]) m.ball(x, 14, 27, 7, CREAM)
    m.slab(roundRect(48, 30, 11), 44, INK, place(24, -28, 0), 4)
    m.text('</>', 24, -34, 44, 18, 4, MARIGOLD, 'center')
  },
  // A library: four books and one leaning on them.
  uomsa(m) {
    const books: [number, number, Paint][] = [[-38, 74, COBALT], [-21, 62, MARIGOLD], [-3, 80, LEAF]]
    for (const [x, h, paint] of books) {
      m.box(15, h, 56, paint, place(x, h / 2 - 44, 30), 3)
      m.box(16, 4, 57, CREAM, place(x, h - 58, 30), 1)
    }
    m.box(14, 72, 54, TOMATO, place(24, -10, 30, 0, 0, .34), 3)
    m.box(110, 7, 62, INK, place(0, -47, 31), 3)
  },
  // Containers: one to a student.
  ieee(m) {
    const crate = (x: number, y: number, z: number, paint: Paint) => {
      m.box(46, 28, 34, paint, place(x, y, z), 2)
      for (let i = -3; i <= 3; i++) m.box(2.6, 23, 36, paint, place(x + i * 6, y, z), .8)
    }
    crate(-24, -32, 20, COBALT)
    crate(25, -32, 20, TOMATO)
    crate(-1, -2.5, 20, MARIGOLD)
    crate(4, 27, 20, LEAF)
  },
  // A padlock, picked.
  cuhacking(m) {
    m.slab(roundRect(66, 54, 11), 34, MARIGOLD, place(0, -20, 0), 5)
    const shackle: [number, number, number][] = []
    for (let i = 0; i <= 18; i++) { const a = Math.PI * i / 18; shackle.push([-6 + Math.cos(a) * 21, 28 + Math.sin(a) * 19, 17]) }
    m.tube([[15, 16, 17], ...shackle, [-27, -4, 17]], 6, STEEL, 12)
    m.disc(0, -15, 33, 8, 3, INK)
    m.box(6, 18, 3, INK, place(0, -26, 34.5), 1)
  },
  // A bear.
  bearhacks(m) {
    const fur = c('#7a4526')
    for (const x of [-29, 29]) { m.disc(x, 30, 0, 17, 26, fur); m.disc(x, 30, 25, 9, 3, c('#f7a9c9')) }
    m.lathe([[0, 0], [43, 0], [46, 12], [38, 32], [20, 42], [0, 45]], fur, place(0, -4, 0), 48, 1.2)
    m.lathe([[0, 0], [21, 0], [20, 10], [10, 17], [0, 18]], CREAM, place(0, -19, 34), 32, 1.2)
    m.ball(0, -11, 52, 7, INK)
    for (const x of [-17, 17]) m.ball(x, 7, 40, 5, INK)
  },
  // A site, live.
  freelance(m) {
    m.slab(roundRect(100, 74, 9), 20, CREAM, undefined, 3)
    m.slab(roundRect(100, 18, 8), 24, INK, place(0, 28, 0), 3)
    ;[TOMATO, MARIGOLD, LEAF].forEach((paint, i) => m.ball(-39 + i * 12, 28, 24, 3.8, paint))
    m.box(38, 34, 8, COBALT, place(-24, -9, 22), 2)
    for (const [y, w] of [[2, 38], [-9, 38], [-20, 24]]) m.box(w, 5, 6, INK, place(6 + w / 2, y, 21), 1.5)
  },
  // Hands full.
  'eof-lead'(m) {
    m.slab(heart(98), 34, TOMATO, undefined, 7, 20)
  },
  'eof-web'(m) {
    m.slab(heart(98), 24, CREAM, undefined, 5, 20)
    m.text('</>', 0, -8, 24, 36, 8, TOMATO, 'center')
  },
  // A rover, for surviving space in.
  redshifted(m) {
    m.box(66, 20, 42, CREAM, place(0, -10, 34), 5)
    m.box(40, 4, 46, COBALT, place(-10, 5, 34, 0, 0, .12), 1)
    for (const x of [-32, 0, 32]) {
      m.disc(x, -31, 48, 14, 12, INK)
      m.disc(x, -31, 59, 6, 3, STEEL)
    }
    m.rod([20, 0, 34], [20, 32, 34], 2.4, STEEL)
    m.box(22, 13, 14, TOMATO, place(23, 35, 36), 3)
    m.disc(28, 35, 42, 4.5, 4, INK)
    m.rod([-26, 4, 30], [-38, 38, 26], 1.4, STEEL)
    m.ball(-38, 38, 26, 4, TOMATO)
  },
  // A key.
  cumsa(m) {
    m.ring(-24, 16, 16, 21, 7.5, BRASS)
    m.rod([-9, 1, 16], [38, -44, 16], 6, BRASS, 16)
    m.rod([22, -29, 16], [36, -15, 16], 4.6, BRASS, 12)
    m.rod([32, -39, 16], [44, -27, 16], 4.6, BRASS, 12)
  },
}

export const palette = { TOMATO, COBALT, MARIGOLD, LEAF, LILAC, PLUM, PINK: c('#f7a9c9') }
