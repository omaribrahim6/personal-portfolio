import { STUDIO, PINES } from '../glsl'
import { Program, table } from '../gl'
import { looking, trail, trees, walked } from '../forest'
import type { Scene } from '../painter'

// The wins. The background is one shader; the trees are stamped over it one at a time, each with its own season.

const COLUMNS = 96

const ALONG = `
uniform sampler2D uYear;       // the seasons, laid out along the path
uniform float uWalk, uEnd, uFoot;
vec4 year(float x, float row) { return texture(uYear, vec2((x + 1.) / (uEnd + 4.), (row + .5) / 4.)); }
float floor_(float x) { return uFoot + (noise(vec2(x * .16, .33)).r - .5) * .11; }
`

const frag = PINES + ALONG + `
void main() {
  begin();
  float x = Q.x + asp * .5, X = x + uWalk;
  vec4 land = year(X, 0.), leaf = year(X, 1.), air = year(X, 2.);

  // the light between the trees
  vec2 far = vec2(X * .30, Q.y);
  float glow = noise(far * vec2(.30, .42) + .1).r;
  D += air.rgb * smoothstep(.18, 1.05, Q.y + (glow - .5) * .7) * (.55 + .8 * nA.a);
  D += leaf.rgb * .16 * smoothstep(.42, .66, noise(vec2(X * .5 * .30, Q.y * .5 + .3)).a) * smoothstep(uFoot, uFoot + .3, Q.y) * leaf.a;

  // three depths of forest, each moving a little faster than the one behind it
  for (int i = 0; i < 3; i++) {
    float f = float(i), pace = .26 + .20 * f, wx = x + uWalk * pace + f * 5.3;
    float tall = .30 + .13 * f, foot = uFoot + .115 - .036 * f + (noise(vec2(wx * .3 + f * .2, .8)).r - .5) * .05;
    vec3 t = pines(vec2(wx, Q.y - foot), tall, tall * (.20 + .03 * f), 131 + i, .60 - .06 * f, ramp(.15, 1., uIn));
    // softened crowns of everything that is not a spruce
    float puff = noise(vec2(wx * .55 + f * .3, (Q.y - foot) * .9 + .1 * f)).r + (noise(vec2(wx * 2.4, Q.y * 2.6)).b - .5) * .25;
    float crown = smoothstep(.53, .66, puff) * smoothstep(.02, .14, Q.y - foot) * smoothstep(tall * 1.1, tall * .55, Q.y - foot) * leaf.a;
    float stems = smoothstep(.10, .02, abs(fract(wx * (9. - 2. * f) + noise(vec2(wx * .9, .4)).b * 1.5) - .5) - .012 * f) * step(.4, noise(vec2(floor(wx * (9. - 2. * f)) * .13, .2)).a)
                * step(0., Q.y - foot) * smoothstep(tall * 1.05, tall * .6, Q.y - foot);
    float depth = mix(.34, .70, f * .5);
    vec3 green = mix(VIRIDIAN * .26 + ULTRA * .26, HOOKER * .56 + INDIGO * .20, f * .5);
    D = mix(D, (PAYNES * .40 + VIOLET * .12) * (.6 + .5 * nB.r), stems * depth * .42);
    D = mix(D, leaf.rgb * (.34 + .26 * f) * (.6 + .8 * nA.r), crown * depth * .80);
    D = mix(D, green * (.72 + .5 * nB.r) + INDIGO * .25 * t.y, max(t.x, t.z) * depth * (1. - land.a * .25));
    // the ground each row stands on, and the mist that lies in it
    float under = foot - Q.y, cover = smoothstep(-px, px * 2., under + (nB.b - .5) * .01);
    D = mix(D, land.rgb * (.40 + .2 * f) * (.6 + .7 * nA.r), cover);
    float mist = smoothstep(.17, .0, abs(Q.y - foot - .03) + (noise(vec2(wx * .35 + uTime * .002, Q.y * 1.4)).r - .5) * .22);
    D *= 1. - mist * air.a * (1. - .22 * f);
  }

  // the path itself
  float top = floor_(X), under = top - Q.y;
  float cover = smoothstep(-px, px * 1.5, under + (nB.b - .5) * .006);
  float near = sat(under / max(.06, uFoot));
  vec3 soil = land.rgb * (.50 + .62 * near) * wash(under + .001, .004, .35);
  float tuft = noise(vec2(X * 1.9, under * 1.1 + .2)).b;
  soil += (land.rgb * .5 + HOOKER * .10) * smoothstep(.56, .72, tuft) * (1. - land.a);
  float track = smoothstep(.05, .0, abs(under - uFoot * .52 - (noise(vec2(X * .3, .6)).r - .5) * .10) - .018 - .05 * near);
  soil = mix(soil, soil * .30 + SIENNA * .10, track * (1. - land.a) * .85);
  float drift = noise(vec2(X * .42, under * 2.4 + .4)).r;
  vec3 snow = (CERULEAN * .20 + ULTRA * .18) * (smoothstep(.52, .60, drift) * .9 + .10 + .5 * exp(-under / .02));
  soil = mix(soil, snow, smoothstep(.95, .45, (1. - land.a) + (noise(vec2(X * .8, under * 3.)).b - .5) * .7));
  D = mix(D, soil, cover);
  // blades and twigs along its edge
  float clump = smoothstep(.48, .66, noise(vec2(X * .9, .15)).r);
  float blade = (noise(vec2(X * 3.4, .5)).b - .40) * .075 * clump;
  D = mix(D, (land.rgb * 1.05 + HOOKER * .12) * (.6 + .7 * nB.r), smoothstep(0., .005, blade + under) * smoothstep(.02, -.01, under) * (1. - land.a) * .6);

  // leaves coming down, or snow
  for (int i = 0; i < 2; i++) {
    float f = float(i), s = 3.4 + 2.6 * f;
    vec2 g = vec2(X * (1. + .3 * f) + sin(uTime * .5 + Q.y * 7.) * .025, Q.y + uTime * (.045 + .02 * f) * (1. - uCalm)) * s;
    vec3 h = hash(g + 70., 41 + i); vec2 c = fract(g) - .22 - .56 * h.xy;
    vec2 lf = turn(h.z * 6. + uTime * .8 * (h.x - .5) + Q.y * 9.) * c; lf.y *= 2.1 + sin(uTime * (1. + h.y) + h.x * 6.);
    float dead = smoothstep(.085, .060, length(lf)) * step(h.z, year(X, 3.).r * .62);
    float flake = smoothstep(.060 + .05 * h.x, .02, length(c)) * step(h.z, land.a * .85) * step(.55, land.a);
    D = mix(D, leaf.rgb * (.85 + .4 * h.x), dead * step(0., -under));
    D *= 1. - .85 * flake;
  }
  O = vec4(max(D, 0.), 1.);
}`

/** One tree, or one piece of the foreground. Drawn on a quad, over whatever is there. */
const VERTEX = `#version 300 es
uniform vec4 uBox;             // centre, foot, width, height, in window heights
uniform vec2 uRes;
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vUv = p;
  vec2 at = vec2(uBox.x + (p.x - .5) * uBox.z, uBox.y + p.y * uBox.w);
  gl_Position = vec4(at.x / (uRes.x / uRes.y) * 2., at.y * 2. - 1., 0., 1.);
}`

const TREE = STUDIO + `
uniform sampler2D uSprite;
uniform vec4 uBox, uLeaf;      // colour, and how much of the crown is out
uniform float uCell, uFlip, uGrow, uFade, uKind, uSnow, uSeed, uSoft;
in vec2 vUv;
void main() {
  begin();
  vec2 uv = vUv + (nB.ba - .5) * vec2(.012, .006);
  float gust = sin(uTime * .7 + uSeed * 9. + uv.y * 2.) * .006 * uv.y * uv.y * (1. - uCalm);
  uv.x += gust; if (uFlip > .5) uv.x = 1. - uv.x;
  uv = clamp(uv, .003, .997);
  float lod = max(0., log2(1024. / (uBox.w * uRes.y)) - .4) + uSoft;
  vec4 t = textureLod(uSprite, vec2((uv.x + uCell) * .25, uv.y), lod);
  // painted from the ground up
  float up = smoothstep(-.03, .05, uGrow * 1.12 - uv.y + (nB.r - .5) * .16 + (nA.b - .5) * .10);
  vec3 paint; float cover;
  if (uKind < .5) {                                                      // a spruce
    cover = smoothstep(.16, .34, t.r); float trunk = smoothstep(.3, .6, t.b) * step(uv.y, .13);
    paint = (HOOKER * .64 + INDIGO * .22) * (.62 + .75 * nA.r) + (SAP * .22 + SIENNA * .10) * smoothstep(.5, .7, nA.a) + INDIGO * .62 * smoothstep(.2, .7, t.g);
    float laden = smoothstep(.62, .80, noise(vec2(vUv.x * 1.2 + uSeed, vUv.y * 2.6)).b + (1. - t.g) * .22) * uSnow;
    paint *= 1. - .88 * laden;
    paint = mix(paint, UMBER * .8 + INDIGO * .4, trunk * (1. - cover));
    cover = max(cover, trunk) * .96;
  } else {
    float th = 1. - uLeaf.a * .93;
    float leaves = smoothstep(th - .07, th + .07, t.r) * step(.02, uLeaf.a);
    float wood = smoothstep(.12, .30, t.b), dark = smoothstep(.62, .86, t.b);
    vec3 bark = uKind < 1.5 ? mix((PAYNES * .10 + SIENNA * .05) + (ULTRA * .26 + PAYNES * .16) * smoothstep(.3, .6, t.g), INDIGO * .85 + UMBER * .55, dark)
                            : (UMBER * .52 + INDIGO * .46) * (.6 + .7 * nB.r);
    float edge = smoothstep(.12, .20, t.b) * (1. - smoothstep(.20, .40, t.b));
    bark += (INDIGO * .5 + UMBER * .2) * edge * step(uKind, 1.5);
    vec3 green = uLeaf.rgb * (.34 + .72 * nA.r + .34 * nB.r + .5 * nA.g) + uLeaf.rgb * .55 * smoothstep(.2, .7, t.g);
    green = mix(green, green * .66 + SIENNA * .12, smoothstep(.55, .75, nA.a) * .6);
    paint = mix(bark, green, leaves * .95);
    cover = max(wood, leaves * .93);
  }
  cover *= up * smoothstep(.016, .034, uv.y - .016 * noise(vec2(vUv.x * 3. + uSeed, .4)).b * 1.6);
  float wet = exp(-abs(uGrow * 1.12 - uv.y) / .035) * step(uGrow, .99);   // still wet where the brush is
  paint *= (1. + .45 * wet) * mix(.20, 1., uFade);
  cover *= mix(.55, 1., uFade);
  O = vec4(max(paint, 0.) * cover, cover);
}`

const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }

export default function forest(): Scene {
  let year: WebGLTexture | undefined, stampTree: Program
  const kinds = { built: 0, broke: 1, named: 2 }
  return {
    id: 'forest', frag, passage: 'salt', images: { uPines: '/paint/conifers.webp', uBroad: '/paint/broadleaf.webp' },
    extra(gl) { return [stampTree = new Program(gl, TREE, VERTEX)] },
    prepare(stage) {
      const { gap, first, end } = trail(stage), data = new Float32Array(COLUMNS * 4 * 4)
      for (let c = 0; c < COLUMNS; c++) {
        const x = (c + .5) / COLUMNS * (end + 4) - 1, at = Math.min(trees.length - 1, Math.max(0, (x - first - gap * .2) / gap))
        const i = Math.min(trees.length - 2, Math.floor(at)), k = ease(at - i), a = trees[i].season, b = trees[i + 1].season
        const mix = (p: number, q: number) => p + (q - p) * k
        const rows = [[...a.ground.map((v, n) => mix(v, b.ground[n])), mix(a.snow, b.snow)], [...a.leaf.map((v, n) => mix(v, b.leaf[n])), mix(a.full, b.full)], [...a.sky.map((v, n) => mix(v, b.sky[n])), mix(a.mist, b.mist)], [Math.max(0, mix(a.falling, b.falling)), 0, 0, 0]]
        rows.forEach((row, r) => data.set(row, (r * COLUMNS + c) * 4))
      }
      year = table(stage.gl, COLUMNS, 4, data, year)
    },
    dress(program, stage, _local, t) {
      const { end, foot } = trail(stage)
      program.tex('uPines', 2, stage.images.uPines).tex('uYear', 3, year!).f('uWalk', walked(t)).f('uEnd', end).f('uFoot', foot)
    },
    stamp(stage, local, t, frame) {
      const { gl } = stage, { gap, first, foot, phone } = trail(stage), walk = walked(t), wide = stage.w / stage.h
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      frame(stampTree)
      const put = (x: number, y: number, tall: number, sprite: number, kind: number, leaf: number[], full: number, grow: number, fade: number, snow: number, seed: number, soft = 0) => {
        const at = x - wide / 2
        if (Math.abs(at) > wide / 2 + tall * .3) return
        stampTree.tex('uSprite', 2, sprite > 3 ? stage.images.uBroad : stage.images.uPines).f('uCell', sprite % 4)
          .f('uBox', at, y, tall * .5, tall).f('uLeaf', leaf[0], leaf[1], leaf[2], full).f('uKind', kind).f('uGrow', grow).f('uFade', fade)
          .f('uFlip', Math.round(seed) % 2).f('uSnow', snow).f('uSeed', seed).f('uSoft', soft)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      trees.forEach((tree, i) => {
        const x = first + gap * i - walk, scale = phone ? .60 : 1
        const lift = phone ? 0 : Math.sin(i * 2.4) * .012
        // Each one is painted as it comes in from the right.
        const grow = t.reduced ? 1 : ease((wide * 1.02 - x) / (phone ? wide * .7 : .52)) * ease(local.enter * 1.6 - .5)
        const red = tree.mode === 'named'
        put(x, foot - .028 + lift, tree.tall * scale, tree.sprite, kinds[tree.mode], red ? [.12, 1.42, 1.50] : tree.season.leaf, red ? .80 : tree.season.full, grow, looking.weight[i], tree.season.snow, i + 1)
      })
      // And a few so close that they are only a shape going past.
      if (!t.reduced) for (let i = 0; i < 6; i++) {
        const x = 2.5 + i * 2.85 - walk * 1.7 + (phone ? .2 : 0), season = trees[Math.min(11, Math.max(0, Math.round((x + walk - first) / gap)))].season
        put(x, -.42, 2.0, [3, 1, 0, 2][i % 4], 0, season.leaf, season.full, ease(local.enter * 2 - 1), 1, season.snow * .6, i + 20, 2.6)
      }
      gl.disable(gl.BLEND)
    },
  }
}
