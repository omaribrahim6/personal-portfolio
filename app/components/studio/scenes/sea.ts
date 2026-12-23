import { picture } from '../gl'
import { letters } from '../letters'
import type { Scene } from '../painter'
import { span } from '../timeline'

// The bottom of the sheet, where all of it ends up. The sun goes into the water and runs. Night is painted around the
// words the way the sky was painted around the name, and then the water starts to go back up.

const frag = `
uniform sampler2D uPeak, uWords;
uniform float uPhone, uNight, uSun, uRise;

float LINE;

vec3 above(vec2 q, float soft) {
  float y = q.y - LINE;
  float g = noise(q * vec2(.24, .42) + vec2(.3 + uTime * .0010, .1)).r, h = noise(q * vec2(.5, .8) + .5).a;
  float warm = smoothstep(.46, .0, y + (g - .5) * .30);
  vec3 dusk = (SIENNA * .34 + ROSE * .42) * warm * (.6 + .7 * h) + (VIOLET * .34 + CERULEAN * .20) * smoothstep(.10, .62, y + (g - .5) * .34);
  vec3 c = dusk * smoothstep(-.1, .5, uIn);
  // night comes down in wet strokes from the top
  float tau = (1. - y / (1. - LINE)) * .52 + (noise(vec2(q.x * .35, q.y * .22)).b - .5) * .36 + (noise(vec2(q.x * 1.7, q.y * .3)).b - .5) * .12 + .12;
  float d = (uNight * 1.25 - tau) * .7;
  float cover = smoothstep(-.02, .16, d);
  vec3 dark = (INDIGO * .92 + PRUSSIAN * .52 + ULTRA * .16) * (.70 + .52 * g + .40 * noise(q * .7).g) * mix(1., .66, warm * .9);
  dark += VIOLET * .30 * smoothstep(.45, .7, h) * smoothstep(.5, .1, y);
  c = c * mix(1., .55, cover) + dark * cover + dark * .25 * exp(-abs(d) / .02) * step(.0, d);
  // the hills we came down from, and the one at the top of the page
  float hx = mix(asp * .5 * .56, -.05, uPhone), ih = .30;
  vec2 pv = (q - vec2(hx, LINE + ih * .60)) / vec2(ih * 2.25, ih) + vec2(.592, .858);
  float m = 0.;
  if (pv.x > .02 && pv.x < .99 && pv.y > .0 && pv.y < 1.) {
    vec4 r = textureLod(uPeak, pv, 1. + soft * 2.);
    m = smoothstep(.35, .65, r.g) * smoothstep(.02, .14, pv.x) * smoothstep(.99, .90, pv.x);
    float s = smoothstep(.25, .60, 1. - r.r);
    c = mix(c, (VIOLET * .22 + CERULEAN * .20) + (ULTRA * .40 + INDIGO * .20) * s + dark * cover * (.42 + .35 * s), m * .96);
  }
  for (int i = 0; i < 2; i++) {
    float f = float(i), top = .050 - .022 * f + (noise(vec2(q.x * .34 + f * .43, .85)).r - .5) * .15 + (noise(vec2(q.x * 2.1, .3 + f * .4)).b - .5) * .018 + .035 * abs(q.x) / asp;
    float k = smoothstep(-px, px * 2., top - y + (nB.b - .5) * .003);
    c = mix(c, mix(VIOLET * .34 + ULTRA * .26, INDIGO * .50 + HOOKER * .26, f) * (.8 + .5 * nB.r) + dark * cover * .6, k * .95);
    m = max(m, k);
  }
  // stars: masking fluid flicked off a toothbrush
  if (uNight > .2 && soft < .5) {
    for (int i = 0; i < 2; i++) {
      vec2 s = q * (17. + 23. * float(i)); vec3 r = hash(s + 80., 61 + i);
      float dot_ = smoothstep(.13 * r.z * r.z + .03, .02 * r.z, length(fract(s) - .25 - .5 * r.xy)) * step(.62, fract(r.x * 13.7));
      float twinkle = .75 + .25 * sin(uTime * (1. + 2. * r.y) + r.z * 40.) ;
      c *= 1. - .94 * dot_ * smoothstep(.10, .3, d) * (1. - m) * mix(twinkle, 1., uCalm);
    }
  }
  return c;
}

void main() {
  begin();
  LINE = mix(.455, .50, uPhone);
  float under = LINE - Q.y, word = 0.;
  vec2 sun = vec2(mix(asp * .035, .135, uPhone), LINE + mix(.24, -.085, uSun)); float R = mix(.070, .056, uPhone);
  float sunk = smoothstep(R, -R, sun.y - LINE);
  if (under <= 0.) {
    D = above(Q, 0.);
    float d = R - length(Q - sun) + (nB.b - .5) * .006;
    float disc = smoothstep(-px, px * 2., d);
    float halo = exp(-max(-d, 0.) / .10) * (1. - uNight * .75);
    D += (ROSE * .42 + SCARLET * .14) * halo * (.4 + .9 * nA.r);
    D = mix(D, SCARLET * (.72 + .30 * nB.r + .30 * exp(-max(d, 0.) / .006)), disc);
    // around the words
    vec2 uv = gl_FragCoord.xy / uRes;
    word = smoothstep(.40, .56, texture(uWords, uv + (nB.ba - .5) * .003).r);
    float near = textureLod(uWords, uv, 4.).r;
    D *= 1. + .45 * smoothstep(.02, .5, near) * uNight;
  } else {
    float n = sat(under / LINE);
    float w = (noise(vec2(Q.x * .5 / (n + .15), log(under + .02) * 1.5 + uTime * .014)).b - .5) * (.010 + .13 * n);
    D = above(vec2(Q.x + w, LINE + under * 1.0 + w * .4), 1.) * mix(1.0, .92, n);
    D += (PRUSSIAN * .22 + INDIGO * .20) * (.3 + uNight * .9) * (.6 + .6 * nA.r) * (.3 + n);
    // where the sun went in, it is still wet: it runs toward you
    float spread = .030 + .20 * n * (.5 + sunk) + sunk * .10;
    float column = exp(-pow((Q.x - sun.x + w * 1.8) / spread, 2.)) * smoothstep(1.05, .0, n) * smoothstep(-.35, .25, uSun);
    float broken = smoothstep(.30, .62, noise(vec2(Q.x * .8, log(under + .02) * 3.6 + uTime * .02)).b + column * .42);
    float bleed = column * mix(broken, 1., smoothstep(.10, .0, under)) * (1. - .55 * uNight);
    D = mix(D, SCARLET * (.60 + .3 * nB.r) + ROSE * .22 + INDIGO * .45 * uNight, sat(bleed) * .86);
    // long strokes and the light left between them
    float s = noise(vec2(Q.x * .32 / (n * .8 + .2), log(under + .03) * 3.4 - uTime * .008)).b;
    D += (INDIGO * .50 + PRUSSIAN * .30) * smoothstep(.58, .68, s) * (.25 + .7 * uNight) * (1. - bleed * .7);
    D *= 1. - .62 * smoothstep(.37, .31, s) * smoothstep(0., .03, under) * mix(1., .50, uNight * n);
    D += (INDIGO * .5) * exp(-under / .003);
  }

  // and back up it goes: warm air over the water, in tall slow ribbons
  float sway = (noise(vec2(Q.x * .22, Q.y * .35 - uTime * .008)).b - .5) * .34;
  float ribbon = noise(vec2((Q.x + sway * (.3 + Q.y)) * .62, Q.y * .10 - uTime * .006 - uRise * .12)).r;
  float height = LINE - .34 + uRise * 1.25 + (ribbon - .5) * .7;
  float vapour = smoothstep(.34, .72, ribbon) * smoothstep(height, height - .55, Q.y) * smoothstep(LINE - .42, LINE - .02, Q.y) * smoothstep(0., .35, uRise);
  D *= 1. - .80 * vapour;
  D += (ROSE * .10 + VIOLET * .05) * vapour;
  O = vec4(max(D, 0.) * (1. - word), 1.);
}`

export default function sea(): Scene {
  let words: WebGLTexture | undefined
  return {
    id: 'sea', frag, passage: 'brush', images: { uPeak: '/paint/peak.webp' },
    prepare(stage) {
      const pin = stage.el.querySelector('[data-pin]')!.getBoundingClientRect()
      words = picture(stage.gl, letters([...stage.el.querySelectorAll<HTMLElement>('[data-mask]')], new DOMRect(pin.left, pin.top, stage.w, stage.h), stage.dpr), { mips: true }, words)
    },
    dress(program, stage, local) {
      program.tex('uPeak', 2, stage.images.uPeak).tex('uWords', 3, words!).f('uPhone', stage.phone ? 1 : 0)
        .f('uSun', span(-.05, .52, local.p)).f('uNight', span(.22, .78, local.p)).f('uRise', span(.80, 1, local.p))
    },
  }
}
