import { PINES } from '../glsl'
import { picture } from '../gl'
import { letters } from '../letters'
import type { Scene } from '../painter'
import { ease, span } from '../timeline'

// QueryForge. A question said out loud over still water. Something touches the surface, the reflection breaks up,
// and when it settles what is written in the water is the query.

const frag = PINES + `
uniform sampler2D uAsk, uAnswer;
uniform float uLine, uStir, uTurn, uPhone;

vec3 scape(vec2 q, float wet) {
  vec3 c = vec3(0.);
  float y = q.y - uLine;
  float g = noise(q * vec2(.22, .5) + vec2(.6 + uTime * .0008, .2)).r;
  c += (CERULEAN * .50 + ULTRA * .22) * smoothstep(.06, .56, y + (g - .5) * .34) * (.6 + .7 * noise(q * .5).a);
  c += (ROSE * .22 + SIENNA * .20) * smoothstep(.40, .0, abs(y - .09) + (g - .5) * .20);
  float sun = length((q - vec2(.30 * asp * .5, uLine + .115)));
  c *= 1. - .92 * smoothstep(.052, .040, sun + (nB.b - .5) * .012);
  // hills
  for (int i = 0; i < 2; i++) {
    float f = float(i), top = .115 - .045 * f + (noise(vec2(q.x * .33 + f * .4, .15 + f * .3)).r - .5) * .26 + (noise(vec2(q.x * 1.9 + f, .4)).b - .5) * .03;
    float d = top - y; float cover = smoothstep(-px, 2. * px, d + (nB.b - .5) * .004);
    float rim = exp(-max(d, 0.) / .006) * .35;
    vec3 hue = mix(CERULEAN * .24 + ULTRA * .20, VIRIDIAN * .20 + PRUSSIAN * .30, f);
    c = mix(c, hue * (mix(1.1, .45, sat(d * 6.)) + rim), cover * .92);
  }
  // the far shore, then the trees we are standing among
  for (int i = 0; i < 3; i++) {
    float f = float(i), tall = mix(.10, .50, f * f * .25) * mix(1., .72, uPhone), along = f * 2.1 + .37;
    GLADE = vec2(-1., 1.) * asp * .5 * mix(.0, mix(.66, .74, uPhone), f * .5) + along + vec2(0., .10 * f * asp * .5);
    vec3 t = pines(vec2(q.x + along, y + .004), tall, tall * .235, 91 + i, mix(.95, .88, f * .5), 1.);
    vec3 hue = mix(VIRIDIAN * .26 + PRUSSIAN * .32, HOOKER * .62 + INDIGO * .52, f * .5);
    c = mix(c, hue * (.78 + .5 * nB.r) + INDIGO * .40 * t.y * (1. - wet * .5), max(t.x, t.z) * .95);
  }
  return c;
}

/* A red canoe pulled up on the far side. */
float hull(vec2 p, float s) { p /= s; float e = p.x * p.x, up = e * e * e; return min(min(1. - abs(p.x), .24 * up + .03 * e + .10 - p.y), p.y + .15 - .16 * up * e) * s; }

void main() {
  begin();
  float under = uLine - Q.y;
  vec2 q = Q; float lean = 0.;
  vec2 uv = gl_FragCoord.xy / uRes;
  if (under > 0.) {
    // Ripples crowd together toward the far shore.
    float deep = under + .012, near = smoothstep(0., .5, under);
    float calm = .0016 + .010 * near;
    float w1 = noise(vec2(Q.x * .55 / (deep + .22), log(deep) * 1.15 + uTime * .012)).b - .5;
    float w2 = noise(vec2(Q.x * 1.6 / (deep + .3), log(deep) * 2.6 - uTime * .02)).b - .5;
    lean = (w1 * .7 + w2 * .5) * (calm + uStir * (.012 + .16 * near));
    // where it was touched
    vec2 c = vec2(-.02, uLine - .20); float r = length((Q - c) * vec2(1., 2.7)), age = ramp(.26, .78, uP);
    float w = (r - age * 1.35) * 34.;
    float ringed = sin(w) * exp(-w * w * .016) * exp(-age * 1.6) * smoothstep(0., .04, age);
    q = vec2(Q.x + lean + ringed * .040, uLine + under * 1.02 + lean * .8 + ringed * .055);
    lean += ringed * .10;
  }
  D = scape(q, step(0., under));

  if (under > 0.) {
    D = D * 1.06 + (PRUSSIAN * .20 + VIRIDIAN * .08) * (.4 + nA.r) * smoothstep(0., .5, under) + CERULEAN * .06;
    float glint = noise(vec2(Q.x * .8, log(under + .012) * 3.2 + uTime * .008)).b;
    D *= 1. - .60 * smoothstep(.62, .74, glint + lean * 2.) * (1. - .5 * smoothstep(.1, .5, under));
    D += (PRUSSIAN * .34 + INDIGO * .16) * exp(-abs(under - .002) / .0035) * .9;
  }

  vec2 boat = vec2(mix(asp * .5 * .46, .16, uPhone), uLine + .010);
  float h1 = hull(Q - boat, .044), h2 = hull(vec2(q.x, uLine + under + lean * .4) - boat, .044);
  D = mix(D, SCARLET * (.85 + .5 * nB.r) + UMBER * .25 * smoothstep(.0, -.010, Q.y - boat.y), smoothstep(-px, px, h1));
  if (under > 0.) D = mix(D, SCARLET * .62 + PRUSSIAN * .2, smoothstep(-px, px * 2., h2) * .7);

  // the words. Over the water, then in it.
  float said = smoothstep(.34, .62, texture(uAsk, uv + (nB.ba - .5) * .0016).r);
  float ink = said * (.85 + .4 * nB.r);
  if (under > 0.) {
    vec2 shake = vec2(lean * 1.5 / asp, lean * 1.1);
    float mirrored = smoothstep(.32, .66, texture(uAsk, vec2(uv.x, (uLine + under)) + shake).r) * (1. - uTurn);
    float query = smoothstep(.34, .62, texture(uAnswer, uv + shake * .8 * (1. - smoothstep(.7, .92, uP)) + (nB.ba - .5) * .0014).r) * smoothstep(.35, .75, uTurn + (noise(Q * vec2(.6, 2.)).b - .5) * .5);
    ink = mirrored * .62 + query * 1.05;
  }
  D = mix(D, (INDIGO * 1.25 + PRUSSIAN * .25), sat(ink) * .96);
  O = vec4(max(D, 0.), 1.);
}`

export default function pool(): Scene {
  let ask: WebGLTexture | undefined, answer: WebGLTexture | undefined
  let line = .5
  return {
    id: 'pool', frag, passage: 'tide', images: { uPines: '/paint/conifers.webp' },
    prepare(stage) {
      const pin = stage.el.querySelector('[data-pin]')!.getBoundingClientRect(), frame = new DOMRect(pin.left, pin.top, stage.w, stage.h)
      const words = (kind: string) => letters([...stage.el.querySelectorAll<HTMLElement>(`[data-${kind}]`)], frame, stage.dpr)
      ask = picture(stage.gl, words('ask'), { mips: true }, ask)
      answer = picture(stage.gl, words('answer'), { mips: true }, answer)
      // The water starts halfway between the question and the answer.
      const above = [...stage.el.querySelectorAll('[data-ask]')].at(-1)!.getBoundingClientRect().bottom, below = stage.el.querySelector('[data-answer]')!.getBoundingClientRect().top
      line = 1 - ((above + below) / 2 - frame.top) / stage.h
    },
    dress(program, stage, local) {
      const stir = span(.28, .44, local.p) * (1 - ease(span(.50, .82, local.p)))
      program.tex('uPines', 2, stage.images.uPines).tex('uAsk', 3, ask!).tex('uAnswer', 4, answer!)
        .f('uLine', line).f('uStir', stir).f('uTurn', span(.40, .74, local.p)).f('uPhone', stage.phone ? 1 : 0)
    },
  }
}
