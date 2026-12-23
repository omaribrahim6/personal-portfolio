import { PINES, WALKER } from '../glsl'
import { table } from '../gl'
import { COLUMNS, range, ridges, stand } from '../range'
import type { Scene } from '../painter'
import { ease, span } from '../timeline'

// The story. Every role is one more glaze: laid over the ones before it, from the month it began to the month it ended,
// while everything older moves off and pales into the distance.

const N = ridges.length
const KINDS = { experience: 0, volunteer: 1, education: 2 } as const

const frag = PINES + WALKER + `
uniform sampler2D uCrest;
uniform float uAt, uFog, uShift;
uniform vec4 uRidge[${N}];   // base, distance, scale, how much of it has been laid down
uniform vec4 uSpan[${N}];    // first month, last month, pigment
uniform vec3 uHim;           // where he is standing, and whether he is there

float crest(float x, int row) { return texture(uCrest, vec2(x, (float(row) + .5) / ${N}.)).r; }

void main() {
  begin();
  float x = Q.x / asp + .5;

  // The sky is only damp paper with a little colour let into it.
  float glow = noise(Q * vec2(.25, .5) + vec2(.1, uAt * .012)).r;
  float sky = smoothstep(.52, .95, Q.y + (glow - .5) * .4) * sat(uAt * .6 + .1);
  D += (CERULEAN * .22 + ULTRA * .10) * sky * (.5 + nA.r) + (ROSE * .12 + SIENNA * .13) * smoothstep(.80, .55, Q.y) * smoothstep(.45, .6, glow) * sat(uAt * .4);

  for (int i = 0; i < ${N}; i++) {
    vec4 r = uRidge[i]; vec4 s = uSpan[i];
    if (r.w <= 0.) continue;
    float far = r.y;
    float top = r.x + crest(x, i) * r.z * 1.35;
    float d = top - Q.y;
    if (d < -.12) continue;
    // Laid on from its first month to its last, then washed out to both sides.
    float tau = x < s.x ? .10 + (s.x - x) * 1.6 : x > s.y ? .55 + (x - s.y) * 1.5 : mix(.0, .55, (x - s.x) / max(.16, s.y - s.x));
    tau += (noise(vec2(x * .7 + float(i) * .13, Q.y * .8)).b - .5) * .30 + d * .55;
    float laid = front(tau * .62, r.w, .9);
    float warm = noise(vec2(x * .8 + float(i) * .21, Q.y * .6)).a;                       // no two strokes come out of the pan alike
    vec3 pigment = s.z < .5 ? mix(PRUSSIAN * .44 + INDIGO * .34, ULTRA * .20 + CERULEAN * .22, far)
                 : s.z < 1.5 ? mix(HOOKER * .44 + INDIGO * .26, VIRIDIAN * .16 + CERULEAN * .16 + ULTRA * .08, far)
                             : mix(VIOLET * .30 + ULTRA * .22 + INDIGO * .22, VIOLET * .16 + ULTRA * .16 + ROSE * .04, far);
    pigment = mix(pigment, pigment * .78 + mix(SIENNA * .22 + HOOKER * .10, ROSE * .10 + SIENNA * .05, far), smoothstep(.50, .72, warm) * .75);

    // Trees along the nearest crests, too far off to see on the others.
    float tall = .060 * (1. - far * 1.35);
    if (tall > .012 && d < .02) {
      vec3 t = pines(vec2(Q.x + float(i) * 2.3, Q.y - top + .006), tall, tall * .26, 31 + i, .74, sat(r.w * 2. - tau * .62));
      D = mix(D, pigment * 1.25 + INDIGO * (.10 + .34 * t.y), t.x * .92 * (1. - far));
    }

    float body = wash(min(d, laid), .005 + .004 * far, .40);
    if (body <= 0.) continue;
    float down = sat(d / mix(.34, .15, far));
    float graded = mix(1.12, mix(.30, .10, far), pow(down, .72));                         // a graded wash: strongest along the top
    float gully = smoothstep(.10, -.12, crest(x + .010, i) - crest(x - .006, i)) ;        // the side turned from the light
    float facet = smoothstep(.02, .0, abs(d - .016 - .05 * nB.a) - .022 * gully) * gully * (1. - far);
    float cover = smoothstep(0., .010, min(d, laid)) * mix(.93, .80, down);
    D = mix(D, vec3(0.), cover * mix(1., .72, far));
    D += pigment * (graded * body + facet * .34) * mix(1., .56, far);
  }

  // The role without dates is the weather: it comes in low and takes the paint off as it goes.
  if (uFog > 0.) {
    float f = noise(vec2(Q.x * .22 + uTime * .0016, Q.y * .85)).r * .6 + noise(vec2(Q.x * .6 - uTime * .002, Q.y * 1.7 + .3)).a * .4;
    float bank = smoothstep(.70 - .36 * uFog, .86 - .30 * uFog, f + smoothstep(.62, .1, Q.y) * .16);
    D *= 1. - bank * .90 * uFog;
    D += (CERULEAN * .10 + ULTRA * .05) * bank * (1. - bank) * 4. * uFog;
  }

  walker(vec2(uHim.x, uHim.y), 27. * px, uHim.x * 260., uHim.z);
  O = vec4(max(D, 0.), 1.);
}`

/** Which entry is being read, as a number with a fraction. Shared with the labels in Range.tsx. */
export const reading = { at: 0, centres: [] as number[] }

export default function rangeScene(): Scene {
  let crest: WebGLTexture | undefined
  const data = range()
  const spans = new Float32Array(data.ridges.flatMap((ridge, i) => [ridge.from, ridge.to, KINDS[ridges[i].category], 0]))
  const now = new Float32Array(N * 4)
  return {
    id: 'range', frag, passage: 'soak', images: { uPines: '/paint/conifers.webp' },
    prepare(stage) { crest = table(stage.gl, COLUMNS, N, data.table, crest) },
    dress(program, stage, _local, t) {
      const at = reading.at
      for (let i = 0; i < N; i++) {
        const { base, far, scale } = stand(i, at)
        now.set([base, far, scale, t.reduced ? Number(at > i - .9) : span(i - .92, i + .12, at)], i * 4)
      }
      // He walks the ridge being painted, from its first month to its last, and is on the next one by the time it is dry.
      const row = Math.min(N - 1, Math.max(0, Math.round(at))), ridge = data.ridges[row], along = span(row - .42, row + .46, at)
      const x = ridge.from + (Math.min(ridge.to, .95) - ridge.from) * along, column = Math.round(x * (COLUMNS - 1))
      const place = stand(row, at), y = place.base + data.table[(row * COLUMNS + column) * 4] * place.scale * 1.35
      const there = ease(span(row - .46, row - .34, at) * span(row + .5, row + .40, at))
      program.tex('uCrest', 2, crest!).tex('uPines', 3, stage.images.uPines).list('uRidge', now, 4).list('uSpan', spans, 4)
        .f('uAt', at).f('uFog', span(N - .8, N + .1, at)).f('uHim', (x - .5) * t.w / t.h, y - 1 / t.h, t.reduced ? 1 : there)
    },
  }
}
