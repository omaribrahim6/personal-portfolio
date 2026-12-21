import { clamp, mix, rgba, smooth, type Ctx } from './core'
import type { GROUND } from './scenes'

// The one person in every painting. He is a small rig rather than a drawing: two-boned legs whose feet stay where
// they were put down, arms that answer them, and a coat and a scarf that are cloth. Distances are in his own height.
// He decides for himself how fast to go: given a place to be, he sets off, walks or jogs, slows down and settles.

type Point = { x: number; y: number }
type Knot = Point & { px: number; py: number }

/** Where the light is on each plate, and how much wind there is. */
export type Weather = {
  /** Which way his shadow falls, in degrees clockwise from pointing right, and how long it is. */
  cast: number; reach: number
  /** The side the light is on, and its colour along his edge. */
  side: 1 | -1; rim: string
  /** Heights per second squared, blowing to the right. */
  wind: number
  /** What his feet kick up, where the ground is loose. */
  dust?: string
}
export const WEATHER: Record<keyof typeof GROUND, Weather> = {
  ridge: { cast: 162, reach: 1.7, side: 1, rim: '#ff9ca0', wind: -5 },
  dunes: { cast: 20, reach: 1.5, side: -1, rim: '#ffc4a8', wind: 7, dust: '#ffb498' },
  arch: { cast: 38, reach: 1.1, side: -1, rim: '#dfe2ff', wind: 4, dust: '#f4f4ff' },
  summit: { cast: 166, reach: 1.7, side: 1, rim: '#d2d8ff', wind: -6 },
  field: { cast: 16, reach: 1.6, side: -1, rim: '#e4e7ff', wind: 5 },
  islands: { cast: 162, reach: 1.5, side: 1, rim: '#ffd0b4', wind: -6 },
  shore: { cast: 150, reach: 1.3, side: 1, rim: '#ffe6c8', wind: -4 },
}

const THIGH = .262, SHIN = .256, ANKLE = .035, FOOT = .1
const UPPER = .155, FORE = .145
const INK = '#0a0b26', FAR = '#15174a', COAT = '#0e1034', SCARF = '#ec4a30', UNDER = '#a3202c'
/** As fast as he ever goes, in heights a second. Past about 1.5 he is jogging. */
const TOP = 3.3

const knots = (count: number, at: Point): Knot[] => Array.from({ length: count }, () => ({ ...at, px: at.x, py: at.y }))

/** Two bones from `a` toward `b`. Returns the joint, bent toward `bend`, and where the end really reaches. */
function reach(a: Point, b: Point, first: number, second: number, bend: number): [Point, Point] {
  const dx = b.x - a.x, dy = b.y - a.y
  const d = clamp(Math.hypot(dx, dy), .02, (first + second) * .999)
  const heading = Math.atan2(dy, dx)
  const open = Math.acos(clamp((first * first + d * d - second * second) / (2 * first * d), -1, 1))
  const at = heading + open * bend
  return [{ x: a.x + Math.cos(at) * first, y: a.y + Math.sin(at) * first }, { x: a.x + Math.cos(heading) * d, y: a.y + Math.sin(heading) * d }]
}

export type Walker = ReturnType<typeof walker>

export function walker(start: number, weather: Weather) {
  let x = start, v = 0, dv = 0, going = false
  let turn = 1, facing = 1
  let phase = 0, moving = 0, run = 0, lean = 0, gaze = 0, wave = 0, clock = 0, spare = 0
  const planted = [true, true]
  const scarf = knots(9, { x: start, y: .8 }), tail = knots(6, { x: start, y: .8 })
  const back = knots(4, { x: start, y: .5 }), front = knots(4, { x: start, y: .5 })
  let puffs: { x: number; y: number; vx: number; vy: number; age: number; size: number }[] = []
  let pose = stand(() => 0)

  /** Where every joint is, for the state he is in. y is up, x is along the ground, both from where he stands. */
  function stand(ground: (x: number) => number) {
    const duty = mix(.62, .38, run), cycle = mix(.8, 1.7, run), span = cycle * duty
    const hop = Math.cos(4 * Math.PI * (phase - duty / 2)) * mix(.011, -.03, run) * moving
    const breath = Math.sin(clock * 1.7) * (1 - moving)
    const hip: Point = { x: 0, y: mix(.545, mix(.518, .49, run), moving) + hop }
    const legs = [0, 1].map(i => {
      const p = (phase + i * .5) % 1
      const stance = p < duty
      const s = stance ? p / duty : (p - duty) / (1 - duty)
      const sweep = stance ? .5 - s : -.5 + (s * s * (3 - 2 * s))
      let fx = sweep * span + run * .03
      let lift = stance ? 0 : Math.sin(Math.PI * Math.pow(s, .8)) * mix(.05, .17, run)
      // Toes up to land, flat to stand, heel up to push off; positive is toes up.
      let pitch = stance ? smooth(.16, 0, s) * .38 - smooth(.62, 1, s) * .85 : mix(-.95, .4, smooth(.1, .85, s))
      // At rest he stands with his weight on one leg.
      const rest = i ? .062 : -.05
      fx = mix(rest, fx, moving)
      lift *= moving
      pitch *= moving
      const under = ground(x + fx * turn)
      const ankle = { x: fx - Math.max(0, -pitch) * .02, y: under + lift + ANKLE + Math.max(0, -Math.sin(pitch)) * FOOT * .8 }
      const [knee, end] = reach(hip, ankle, THIGH, SHIN, 1)
      return { knee, end, pitch, stance, slope: (ground(x + (fx + .05) * turn) - ground(x + (fx - .05) * turn)) / .1 * turn }
    })
    const tilt = lean + breath * .004
    const up = (along: number, forward = 0): Point => ({ x: hip.x + Math.sin(tilt) * along + Math.cos(tilt) * forward, y: hip.y + Math.cos(tilt) * along - Math.sin(tilt) * forward })
    const shoulder = up(.315 + breath * .003, .004)
    const arms = [0, 1].map(i => {
      // Each arm goes with the opposite leg.
      const swing = Math.cos(2 * Math.PI * (phase + i * .5) + .35) * mix(.46, .95, run) * moving
      const hang = -Math.PI / 2 - swing + tilt * .5 + (1 - moving) * (i ? .1 : -.06)
      const bend = mix(.24, mix(.32 + Math.max(0, -swing) * .5, 1.5, run), moving)
      const raised = i ? wave : 0
      const a = mix(hang, .62, raised), b = mix(hang + bend, 1.55 + Math.sin(clock * 11) * .42, raised)
      const elbow = { x: shoulder.x + Math.cos(a) * UPPER, y: shoulder.y + Math.sin(a) * UPPER }
      return { elbow, hand: { x: elbow.x + Math.cos(b) * FORE, y: elbow.y + Math.sin(b) * FORE } }
    })
    const neck = up(.35)
    const nod = tilt * .35 + gaze * (1 - moving * .6)
    const head = { x: neck.x + Math.sin(nod) * .072 + .008, y: neck.y + Math.cos(nod) * .072 }
    return { hip, legs, arms, shoulder, neck, head, nod, up }
  }

  const world = (p: Point): Point => ({ x: x + p.x * turn, y: p.y })
  /** Things as wide as they are deep keep their width while he turns: only which side is the front changes. */
  const broad = () => (turn < 0 ? -1 : 1) * mix(.86, 1, Math.abs(turn))
  const worn = (p: Point): Point => ({ x: x + p.x * broad(), y: p.y })

  /** One small step of the cloth: every knot is carried by the wind, then pulled back to its distance from the last. */
  function cloth(chain: Knot[], from: Point, length: number, dt: number, weight: number, air: number, first?: Point) {
    const gap = length / (chain.length - 1)
    for (let i = 1; i < chain.length; i++) {
      const k = chain[i]
      const flutter = Math.sin(clock * 10.5 - i * 1.25 + from.y * 9) * (2.4 + Math.abs(air) * 1.15) * (i / chain.length + .35)
      const vx = (k.x - k.px) * .965, vy = (k.y - k.py) * .965
      k.px = k.x
      k.py = k.y
      k.x += vx + air * dt * dt
      k.y += vy + (flutter - weight) * dt * dt
    }
    Object.assign(chain[0], from)
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1], b = chain[i]
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, off = (d - gap) / d
      const share = i === 1 ? 1 : .5
      b.x -= dx * off * share
      b.y -= dy * off * share
      if (i > 1) { a.x += dx * off * .5; a.y += dy * off * .5 }
    }
    if (first) { chain[1].x = mix(chain[1].x, first.x, .5); chain[1].y = mix(chain[1].y, first.y, .5) }
  }

  function step(dt: number, target: number, ground: (x: number) => number) {
    clock += dt
    const away = target - x
    // He does not shuffle after every pixel: he waits until it is worth setting off, then goes all the way.
    if (!going && Math.abs(away) > .3) going = true
    if (going && Math.abs(away) < .015 && Math.abs(v) < .08) going = false
    const slope = (ground(x + .1) - ground(x - .1)) / .2
    const wanted = going ? clamp(away * 2.6, -TOP, TOP) * (1 - clamp(slope * Math.sign(away), -.1, .3)) : 0
    // Turn round first, then go.
    if (going && Math.abs(away) > .06) facing = Math.sign(away)
    const was = turn
    turn += clamp(facing - turn, -dt * 5.5, dt * 5.5)
    // Halfway round, the front of the coat becomes the back of it.
    if (was * turn < 0) back.forEach((k, i) => { const other = { ...front[i] }; Object.assign(front[i], k); Object.assign(k, other) })
    const ready = clamp(turn * facing * 1.4)
    const pull = clamp((wanted * ready - v) * 9, -8, 8)
    dv += (pull - dv) * Math.min(1, dt * 14)
    v += dv * dt
    if (!going && Math.abs(v) < .02) v = 0
    x += v * dt

    const speed = Math.abs(v)
    run += (smooth(1.25, 2.5, speed) - run) * Math.min(1, dt * 7)
    moving += (smooth(.04, .5, speed) - moving) * Math.min(1, dt * 10)
    phase = (phase + speed * dt / mix(.8, 1.7, run)) % 1
    lean += (clamp(.035 * moving + run * .17 + dv * Math.sign(turn) * .022 + slope * turn * .16, -.2, .4) - lean) * Math.min(1, dt * 8)

    pose = stand(ground)
    pose.legs.forEach((leg, i) => {
      if (leg.stance && !planted[i] && moving > .5 && weather.dust) for (let k = 0; k < 2 + run * 5; k++) {
        const at = world(leg.end)
        puffs.push({ x: at.x + (Math.random() - .5) * .05, y: at.y - ANKLE, vx: -v * .1 + (Math.random() - .5) * .3, vy: .1 + Math.random() * .3 * (1 + run), age: 0, size: .008 + Math.random() * .014 })
      }
      planted[i] = leg.stance
    })
    puffs = puffs.filter(p => (p.age += dt * 1.6) < 1)
    for (const p of puffs) { p.x += (p.vx + weather.wind * .03) * dt; p.y += p.vy * dt; p.vy -= dt * .9 }

    // Gusts, and the wind of his own going.
    const gust = weather.wind * (.55 + .45 * Math.sin(clock * .7) * Math.sin(clock * 1.9 + 1) + .3 * Math.sin(clock * 3.7))
    const nape = world({ x: pose.neck.x - .025, y: pose.neck.y - .012 })
    cloth(scarf, nape, .44, dt, 6, gust * 1.5 - v * 5)
    cloth(tail, { x: nape.x, y: nape.y - .012 }, .22, dt, 9, gust * 1.3 - v * 5)
    const hem = (side: number) => worn(pose.up(-.03, side * .062))
    cloth(back, worn(pose.up(.06, -.06)), .235, dt, 15, gust * .45 - v * 3.4, hem(-1))
    cloth(front, worn(pose.up(.06, .052)), .225, dt, 17, gust * .35 - v * 2.6, hem(1))
    // The coat is worn: his legs push it out in front and behind.
    for (const [chain, side] of [[back, -1], [front, 1]] as const) for (const k of chain.slice(1)) {
      let limit = -Infinity
      for (const { knee, end } of pose.legs) {
        const [a, b] = k.y > knee.y ? [pose.hip, knee] : [knee, end]
        const at = clamp((a.y - k.y) / Math.max(.01, a.y - b.y))
        limit = Math.max(limit, mix(a.x, b.x, at) * side * Math.abs(turn))
      }
      const out = (k.x - x) * Math.sign(broad()) * side
      if (out < limit + .035) k.x = x + (limit + .035) * side * Math.sign(broad())
    }
  }

  return {
    get x() { return x },
    get speed() { return Math.abs(v) },
    /** Put him somewhere, with everything he wears hanging still. */
    place(at: number, ground: (x: number) => number) {
      const by = at - x
      x = at
      v = dv = 0
      for (const chain of [scarf, tail, back, front]) for (const k of chain) { k.x += by; k.px += by }
      pose = stand(ground)
    },
    /** `look` is how far up he is looking, -1 to 1; `greet` whether somebody is close enough to wave to. */
    update(dt: number, target: number, ground: (x: number) => number, look = 0, greet = false) {
      const glance = look || Math.max(0, Math.sin(clock * .37) - .72) * 1.6
      gaze += (-glance * .42 - gaze) * Math.min(1, dt * 3.5)
      wave += ((greet && moving < .2 ? 1 : 0) - wave) * Math.min(1, dt * 7)
      // The cloth needs small even steps, whatever the screen is doing.
      spare = Math.min(.1, spare + dt)
      while (spare >= 1 / 120) { step(1 / 120, target, ground); spare -= 1 / 120 }
    },
    /** Draw him with his feet's origin at 0, 0, `h` pixels tall. `ink` paints all of him one colour, for his shadow. */
    draw(ctx: Ctx, h: number, ink?: string) {
      // Seen from in front, his legs and arms are side by side rather than one behind the other.
      const apart = Math.sqrt(Math.max(0, 1 - turn * turn))
      let aside = 0
      const X = (p: Point) => (p.x * turn + aside * apart) * h, B = (p: Point) => p.x * broad() * h, Y = (p: Point) => -p.y * h
      const wx = (p: Point) => (p.x - x) * h
      const bone = (a: Point, b: Point, ra: number, rb: number, at = X) => {
        const ax = at(a), ay = Y(a), bx = at(b), by = Y(b), d = Math.hypot(bx - ax, by - ay) || 1
        const nx = -(by - ay) / d, ny = (bx - ax) / d
        ctx.beginPath()
        ctx.moveTo(ax + nx * ra * h, ay + ny * ra * h)
        ctx.lineTo(bx + nx * rb * h, by + ny * rb * h)
        ctx.arc(bx, by, rb * h, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true)
        ctx.lineTo(ax - nx * ra * h, ay - ny * ra * h)
        ctx.arc(ax, ay, ra * h, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true)
        ctx.fill()
      }
      const leg = ({ knee, end, pitch, slope }: typeof pose.legs[number], color: string) => {
        ctx.fillStyle = ink ?? color
        bone(pose.hip, knee, .052, .036)
        bone(knee, end, .036, .024)
        // The boot: heel, sole and toe, turned to the ground when it is on it.
        const angle = pitch + Math.atan(slope) * (pitch === 0 ? 1 : .6), c = Math.cos(angle), s = Math.sin(angle)
        const at = (fx: number, fy: number): Point => ({ x: end.x + fx * c - fy * s, y: end.y + fx * s + fy * c })
        const sole = [at(-.034, .045), at(-.036, -ANKLE), at(.082, -ANKLE), at(.084, -.014), at(.03, .02), at(.026, .05)]
        ctx.beginPath()
        sole.forEach(p => ctx.lineTo(X(p), Y(p)))
        ctx.closePath()
        ctx.fill()
      }
      const arm = ({ elbow, hand }: typeof pose.arms[number], color: string) => {
        ctx.fillStyle = ink ?? color
        bone(pose.shoulder, elbow, .036, .029)
        bone(elbow, hand, .029, .02)
        ctx.beginPath()
        ctx.arc(X(hand), Y(hand), .021 * h, 0, 6.2832)
        ctx.fill()
      }
      const ribbon = (chain: Knot[], wide: number, color: string) => {
        const left: Point[] = [], right: Point[] = []
        chain.forEach((k, i) => {
          const a = chain[Math.max(0, i - 1)], b = chain[Math.min(chain.length - 1, i + 1)]
          const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, t = i / (chain.length - 1)
          const w = wide * mix(.8, 1.15, t) * (.8 + .2 * Math.sin(clock * 7 - i))
          const nx = -(b.y - a.y) / d * w, ny = (b.x - a.x) / d * w
          left.push({ x: (k.x - x + nx) * h, y: -(k.y + ny) * h })
          right.push({ x: (k.x - x - nx) * h, y: -(k.y - ny) * h })
        })
        ctx.fillStyle = ink ?? color
        soft(ctx, [...left, ...right.reverse()])
        ctx.fill()
      }

      const [near, far] = [1, 0]
      aside = -.085
      arm(pose.arms[far], FAR)
      aside = -.036
      leg(pose.legs[far], FAR)
      if (!ink) ribbon(tail, .02, UNDER)
      ribbon(scarf, .026, SCARF)
      aside = .036
      leg(pose.legs[near], INK)
      aside = 0

      // The coat, from the collar round the back hem to the front.
      const seam = (along: number, forward: number): Point => { const p = pose.up(along, forward); return { x: B(p), y: Y(p) } }
      const hung = (k: Knot): Point => ({ x: wx(k), y: -k.y * h })
      const outline = [seam(.345, .03), seam(.345, -.036), seam(.31, -.074), seam(.18, -.064), ...back.map(hung), ...front.map(hung).reverse(), seam(.18, .06), seam(.3, .068)]
      ctx.fillStyle = ink ?? COAT
      soft(ctx, outline)
      ctx.fill()

      // Head: jaw and nose in profile, and a crop of curls.
      const c = Math.cos(pose.nod), s = Math.sin(pose.nod)
      const on = (fx: number, fy: number): Point => ({ x: pose.head.x + (fx * c + fy * s) * 1.12, y: pose.head.y + (fy * c - fx * s) * 1.12 })
      ctx.fillStyle = ink ?? INK
      bone(pose.neck, pose.head, .032, .038, B)
      soft(ctx, ([[-.05, .03], [-.046, -.03], [-.01, -.056], [.036, -.062], [.05, -.034], [.05, -.014], [.066, -.006], [.053, .016], [.05, .05], [0, .066]] as const).map(([fx, fy]) => { const p = on(fx, fy); return { x: B(p), y: Y(p) } }))
      ctx.fill()
      for (const [fx, fy, r] of [[-.048, .022, .026], [-.046, .05, .028], [-.02, .072, .03], [.014, .076, .029], [.042, .062, .023], [-.03, .046, .034], [.01, .056, .034]]) {
        const p = on(fx, fy)
        ctx.beginPath()
        ctx.arc(B(p), Y(p), r * h, 0, 6.2832)
        ctx.fill()
      }

      // The scarf wound round his neck, over the collar.
      ctx.fillStyle = ink ?? SCARF
      const wrap = pose.up(.352, .002)
      ctx.beginPath()
      ctx.ellipse(X(wrap), Y(wrap), .054 * h, .03 * h, -lean * turn * .6, 0, 6.2832)
      ctx.fill()
      if (!ink) {
        ctx.strokeStyle = UNDER
        ctx.lineWidth = Math.max(.5, .011 * h)
        ctx.beginPath()
        ctx.ellipse(X(wrap), Y(wrap) - .004 * h, .05 * h, .016 * h, -lean * turn * .6, .3, 2.7)
        ctx.stroke()
      }
      aside = .085
      arm(pose.arms[near], INK)
      if (ink || !weather.dust) return
      for (const p of puffs) {
        ctx.fillStyle = rgba(weather.dust, .7 * (1 - p.age))
        ctx.beginPath()
        ctx.arc(wx(p), -p.y * h, p.size * h * (1 + p.age), 0, 6.2832)
        ctx.fill()
      }
    },
  }
}

/** A closed shape through the midpoints of its corners, so none of them is sharp. */
function soft(ctx: Ctx, points: Point[]) {
  const mid = (a: Point, b: Point) => [(a.x + b.x) / 2, (a.y + b.y) / 2] as const
  ctx.beginPath()
  ctx.moveTo(...mid(points[points.length - 1], points[0]))
  points.forEach((p, i) => ctx.quadraticCurveTo(p.x, p.y, ...mid(p, points[(i + 1) % points.length])))
  ctx.closePath()
}
