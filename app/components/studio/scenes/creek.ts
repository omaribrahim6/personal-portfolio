import { STUDIO } from '../glsl'
import { Program, release, row, target, type Target } from '../gl'
import { behind, mineral, picked, shoreline } from '../creek'
import type { Scene } from '../painter'
import { span } from '../timeline'

// The toolkit, from above. Dry stones on dry sand; then the creek comes across them and they get their colours.

const WATERLINE = `
uniform float uFlood;
float edgeOf(vec2 q) {
  vec2 s = vec2(q.x / asp + .5, 1. - q.y);
  float lap = sin(uTime * .55 + q.y * 5.) * .010 * (1. - uCalm);
  return (uFlood * 1.16 - (s.x * .62 + s.y * .30) + lap + (noise(vec2(q.y * .42, .3)).r - .5) * .34 + (noise(q * .8).b - .5) * .06) * .9;
}
/* Light through moving water: a net of bright lines. */
float net(vec2 q) {
  float t = uTime * .010 * (1. - uCalm);
  vec2 bend = (noise(q * .45 + t).ra - .5) * .34;
  float a = noise(q * .62 + bend + vec2(t, 0.)).b, b = noise(q * .62 - bend.yx + vec2(.4, -t * .8)).r;
  return smoothstep(.085, .0, abs(a - b)) * smoothstep(.30, .62, noise(q * .33 + .6).a);
}
`

/** Everything under the water. It never moves, so it is painted once and looked at through the ripples. */
const BED = STUDIO + `
/* Round pebbles, none two the same size. x: distance inside the nearest one, then its three dice. */
vec4 pebbles(vec2 g, int s) {
  vec2 id = floor(g); float best = -9.; vec3 pick = vec3(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = id + vec2(i, j); vec3 h = hash(c + 300., s);
    vec2 d = turn(h.z * 6.3) * (g - c - .2 - .6 * h.xy); d.y *= 1.2 + .6 * h.x;
    float l = .16 + .40 * fract(h.x * 5.7) - length(d) * (1. + .12 * sin(atan(d.y, d.x) * 3. + h.y * 6.));
    if (l > best) { best = l; pick = h; }
  }
  return vec4(best, pick);
}
void main() {
  begin();
  vec2 q = Q;
  vec3 sand = (SIENNA * .17 + PAYNES * .055 + ROSE * .02) * (.45 + 1. * noise(Q * .4 + .2).r);
  vec4 big = pebbles(q * 9.5, 3), mid = pebbles(q * 19., 6), small = pebbles(q * 44., 5);
  vec3 bed = sand;
  float s1 = smoothstep(.0, .10, small.x) * step(.35, small.y);
  bed += mix(PAYNES * .17, SIENNA * .24, step(.5, small.z)) * s1 * (.4 + .6 * small.w);
  float m1 = smoothstep(.0, .05, mid.x + (nB.b - .5) * .06) * step(.45, mid.y);
  bed = mix(bed, mix(PAYNES * .20 + ULTRA * .05, SIENNA * .24 + ROSE * .04, step(.55, mid.z)) * (.5 + .7 * mid.w + .5 * exp(-mid.x / .05)), m1 * .85);
  float b1 = smoothstep(.0, .03, big.x + (nB.b - .5) * .05) * step(.62, big.y);
  bed += (INDIGO * .16 + UMBER * .10) * smoothstep(-.07, .02, big.x) * (1. - b1) * step(.62, big.y);
  bed = mix(bed, mix(PAYNES * .22, VIRIDIAN * .12 + SIENNA * .16, step(.5, big.z)) * (.55 + .7 * noise(q * 2.2).b + .6 * exp(-big.x / .035)), b1 * .9);
  O = vec4(bed, 1.);
}`

const frag = WATERLINE + `
uniform sampler2D uBed;
void main() {
  begin();
  float d = edgeOf(Q), wet = smoothstep(0., .012, d);
  vec2 q = Q + wet * (noise(Q * .9 + uTime * .006).ba - .5) * .012;
  // sand, in one loose wash that stops short of the sides
  float hem = min(asp * .5 - abs(Q.x), min(Q.y, 1. - Q.y) + .10) + (noise(vec2(Q.x * .5, Q.y * .7)).b - .5) * .22 - .01;
  float laid = wash(min(hem, front(noise(Q * .4).r + .1, uIn, .8)), .012, .30);
  vec3 bed = texture(uBed, vec2(q.x / asp + .5, q.y)).rgb;
  D = bed * laid * mix(.80, 1.30, wet);

  // the creek
  float deep = smoothstep(0., .55, d);
  vec3 stream = mix(CERULEAN * .08 + VIRIDIAN * .06, VIRIDIAN * .15 + CERULEAN * .19, deep) * (.55 + .8 * nA.r);
  D += stream * wet * laid;
  D *= 1. - .52 * net(Q) * wet * smoothstep(0., .1, d);
  // its edge: a white lip, and the wet sand it has just let go of
  D *= 1. - .92 * smoothstep(.022, .008, abs(d - .014 - .012 * nB.r));
  D += (PRUSSIAN * .45 + VIRIDIAN * .15) * exp(-abs(d - .036) / .0045) * .8 * laid;
  D += (UMBER * .16 + SIENNA * .16) * smoothstep(-.07, .0, d) * (1. - wet) * laid;

  // a trout, or the shadow of one
  float t = uTime * .020 * (1. - uCalm) + uP * 1.6;
  vec2 fish = vec2(sin(t * 2.3) * asp * .40, .50 + .34 * sin(t * 3.7 + .6)), to = normalize(vec2(cos(t * 2.3) * asp * .92, 1.26 * cos(t * 3.7 + .6)) + 1e-4);
  vec2 f = vec2(dot(Q - fish, to), dot(Q - fish, vec2(-to.y, to.x))) / .062;
  f.y += sin(f.x * 2.2 + uTime * 4.) * .10 * smoothstep(.6, -1.4, f.x);
  float body = .235 * sqrt(sat(1. - f.x * f.x)) * mix(.55, 1., smoothstep(-1., .3, f.x)) - abs(f.y) - step(1., abs(f.x));
  float tail = min(min(f.x + 1.42, -.84 - f.x), .05 + (-.84 - f.x) * .50 - abs(f.y));
  float shape = smoothstep(-.06, .05, max(body, tail));
  D += (INDIGO * .50 + UMBER * .30) * shape * wet * smoothstep(.05, .2, d) * (.8 + .5 * nB.r);
  O = vec4(max(D, 0.), 1.);
}`

const VERTEX = `#version 300 es
uniform vec4 uBox;
uniform vec2 uRes;
out vec2 vAt;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vAt = p * (uBox.zw + .035);
  vec2 at = uBox.xy + vAt;
  gl_Position = vec4(at.x / (uRes.x / uRes.y) * 2., at.y * 2. - 1., 0., 1.);
}`

const STONE = STUDIO + WATERLINE + `
uniform vec4 uBox;       // centre and half size
uniform vec3 uMineral;
uniform float uSeed, uPicked;
in vec2 vAt;
void main() {
  begin();
  float d = edgeOf(Q), wet = smoothstep(-.012, .02, edgeOf(uBox.xy + vAt * .6) );
  vec2 p = turn((fract(uSeed * .37) - .5) * .10) * vAt;
  float a = atan(p.y / uBox.w, p.x / uBox.z);
  float wob = (noise(vec2(cos(a), sin(a)) * .09 + uSeed * .137).r - .5) * .30 + (noise(vec2(cos(a), sin(a)) * .24 + uSeed * .31).b - .5) * .07;
  vec2 n = abs(p) / (uBox.zw * (1. + wob));
  float k = pow(pow(n.x, 2.35) + pow(n.y, 2.35), 1. / 2.35);
  float in_ = (1. - k) * min(uBox.z, uBox.w);
  // its shadow on the bed, lower right
  vec2 s = abs(p - vec2(.006, -.009)) / (uBox.zw * (1. + wob));
  float shade = smoothstep(-.012, .010, (1. - pow(pow(s.x, 2.35) + pow(s.y, 2.35), 1. / 2.35)) * min(uBox.z, uBox.w)) * .55;

  float body = wash(in_, .003, .60);
  vec2 g = vAt * 1.5 + uSeed * .27;
  float band = noise(turn(uSeed * 1.7) * vAt * vec2(1.1, 6.) + uSeed * .4).b;
  float vein = smoothstep(.030, .0, abs(noise(g * .8).b - .5 - .06 * sin(uSeed * 5.))) * step(.45, fract(uSeed * .618));
  float spots = step(.60, fract(uSeed * .383)) * smoothstep(.60, .70, noise(vAt * 7. + uSeed).b);
  vec3 rock = uMineral * (.66 + .34 * noise(g * .6).r + .26 * smoothstep(.4, .7, band));
  rock = mix(rock, rock.gbr * .55 + SIENNA * .25, smoothstep(.55, .75, noise(g * .9 + .5).a) * .45);
  rock += INDIGO * .30 * spots;
  rock *= 1. - .55 * vein;
  rock = mix(rock, SCARLET * (.86 + .30 * noise(g * .6).r) + INDIGO * .10, uPicked);
  // lower edge falls away from the light
  float round_ = smoothstep(.55, 1.05, k + dot(p / uBox.zw, vec2(.25, -.42)));
  rock += (INDIGO * .42) * round_;
  vec3 dull = (PAYNES * .17 + SIENNA * .06 + uMineral * .07) * (.7 + .6 * nA.r) + PAYNES * .20 * round_;
  dull = mix(dull, SCARLET * .34, uPicked * .8);
  vec3 paint = mix(dull, rock * (1.02 + .14 * nB.r), wet);
  float gleam = smoothstep(.34, .10, length((p / uBox.zw - vec2(-.52, .56)) * vec2(1., 1.5)) + (nB.b - .5) * .3) * wet;
  paint *= 1. - .55 * gleam;
  paint *= 1. - .30 * net(Q) * wet * smoothstep(0., .1, d) * smoothstep(.45, .95, k);
  float cover = smoothstep(-px, px * 1.5, in_ + (nB.b - .5) * .003);
  float drop_ = shade * (1. - cover);
  O = vec4(max(paint * max(body, .4) * cover + (INDIGO * .42 + UMBER * .14) * mix(.55, 1., wet) * drop_, 0.), cover);
  O *= smoothstep(0., .4, uIn * 1.8 - .7 - fract(uSeed * .71) * .4);
}`

export default function creek(): Scene {
  let stone: Program, sand: Program, wander: ReturnType<typeof row>, bed: Target | null = null
  let beds: HTMLElement[] = []
  return {
    id: 'creek', frag, passage: 'bloom',
    extra(gl, noise) {
      wander = row(gl, noise, 1024, .3)
      return [stone = new Program(gl, STONE, VERTEX), sand = new Program(gl, BED)]
    },
    prepare(stage) {
      const { gl, dpr } = stage, w = Math.round(stage.w * dpr), h = Math.round(stage.h * dpr)
      if (!shoreline.row.length) shoreline.row = wander()
      release(gl, bed)
      bed = target(gl, w, h)
      gl.viewport(0, 0, w, h)
      sand.use().f('uRes', w, h).f('uDpr', dpr).tex('uPaper', 0, stage.paper).tex('uWash', 1, stage.noise)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      beds = [...stage.el.querySelectorAll<HTMLElement>('[data-stone]')]
    },
    dress(program, _stage, local) { program.tex('uBed', 2, bed!.tex).f('uFlood', flood(local.enter, local.p)) },
    stamp(stage, local, t, frame) {
      const { gl } = stage
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      frame(stone)
      stone.f('uFlood', flood(local.enter, local.p))
      beds.forEach((bed, i) => {
        const box = bed.getBoundingClientRect()
        const wanted = i === (picked.over < 0 ? picked.index : picked.over) ? 1 : 0
        picked.glow[i] += (wanted - picked.glow[i]) * (1 - Math.exp(-t.dt * 9))
        if (box.bottom < -40 || box.top > stage.h + 40) return
        const [r, g, b] = mineral(i)
        stone.f('uBox', (box.left + box.width / 2 - stage.w / 2) / stage.h, 1 - (box.top + box.height / 2) / stage.h, box.width / 2 / stage.h * 1.07, box.height / 2 / stage.h * 1.12)
          .f('uMineral', r, g, b).f('uSeed', i + 1).f('uPicked', picked.glow[i])
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      })
      gl.disable(gl.BLEND)
    },
  }
}

/** How far across the creek has come. It has started before the chapter settles, and is over everything well before it ends. */
export const flood = (enter: number, p: number) => span(.75, 1, enter) * .10 + span(0, .52, p) * .90
export const wetted = (x: number, y: number, amount: number) => behind(x, y, amount) > .01
