import type { Scene } from '../painter'
import { ease, span } from '../timeline'

// Revenant. A tree keeps every year it has had. The rings are laid down as you scroll, one of them is the decision,
// and when somebody asks, the rest of the wood goes pale and that one is still there.

const frag = `
uniform vec2 uAt; uniform float uSize, uGrow, uAsk, uZoom;
const float N = 30.;

void main() {
  begin();
  vec2 q = (Q - uAt) / uSize * uZoom;
  float a = atan(q.y, q.x) + .55, r = length(q);
  vec2 dir = q / max(r, 1e-4);
  // a trunk is never round, and leans on its windward side
  float bent = 1. + .055 * sin(a * 2. + .4) + .035 * sin(a * 3. + 1.9) + (noise(dir * .10 + .5).r - .5) * .22;
  float rr = r / bent + (noise(dir * .22 + vec2(r * .16, .2)).b - .5) * .050 * smoothstep(.0, .5, r);
  // wide years and narrow years
  float k = rr * N; k += .66 * sin(rr * 21.) + .20 * sin(rr * 53. + 1.);
  float id = floor(k), f = fract(k);
  vec3 h = hash(vec2(id + 9., 3.), 21);
  float grown = uGrow * (N + 3.5);
  float laid = (grown - k) / N * uSize / uZoom;
  float lace = (nB.b - .5) * .30 + (nA.b - .5) * .3;

  if (k < N + .2) {
    float body = wash(laid, .004, 1.1);
    float late = pow(sat(f + lace * .35), 3.2 + 2. * h.x);
    float line_ = smoothstep(.70, .97, f + lace * .22) * smoothstep(1.02, .985, f) * (.55 + .75 * h.y);
    float heart = smoothstep(.62, .20, rr + (nA.a - .5) * .22);
    vec3 early = SIENNA * (.26 + .16 * h.z) + ROSE * .05;
    vec3 wood = mix(early, SIENNA * .58 + UMBER * .24 + ROSE * .10, late) + (UMBER * .42 + SIENNA * .10) * line_;
    wood += (SIENNA * .20 + ROSE * .14 + UMBER * .08) * heart;
    float grain = noise(vec2(a * 5.2, r * .42)).b;
    wood *= .80 + .42 * smoothstep(.35, .7, grain);
    wood *= .50 + .98 * noise(q * .34 + .2).r;
    wood += (SIENNA * .16 + ROSE * .10) * smoothstep(.50, .72, noise(q * .5 + .7).a) + SIENNA * .30 * nA.g;
    wood += (UMBER * .30 + INDIGO * .10) * smoothstep(.045, .0, r);
    // where it dried and split, from the heart outward
    for (int i = 0; i < 5; i++) {
      float ca = float(i) * 1.29 + .35 + .5 * hash(vec2(float(i), 1.), 4).x;
      float off = abs(mod(a - ca + 3.14159, 6.28318) - 3.14159) * r - .011 * smoothstep(.2, 1., r) * hash(vec2(float(i), 6.), 4).x;
      off += (noise(vec2(r * .7, float(i) * .2)).b - .5) * .035;
      wood += (INDIGO * .55 + UMBER * .55) * smoothstep(.004, -.001, off) * smoothstep(.12, .45, r) * step(k, N);
    }
    bool kept = id == 11.;
    if (kept) wood = mix(wood, SCARLET * (.42 + .75 * late + .30 * line_), .86);
    else wood *= 1. - uAsk * .66;
    if (kept) wood *= 1. + uAsk * .30;
    D += wood * body;
  } else {
    // bark: put on last, thick, with moss on the side away from the sun
    float out_ = (k - N) / N * uSize / uZoom, thick = .034 + .020 * noise(vec2(a * .9, .3)).b;
    float d = min(thick - out_ + (nB.b - .5) * .020, laid);
    float plate = noise(vec2(a * 3.1, r * .9)).b;
    float moss = smoothstep(.46, .60, noise(vec2(a * .30, .61)).r);
    vec3 bark = mix(UMBER * .62 + INDIGO * .46, HOOKER * .42 + UMBER * .30 + INDIGO * .12, moss * .8) * (.62 + .8 * smoothstep(.36, .66, plate));
    D += bark * wash(d, .008, .6) * (1. - uAsk * .55);
    // a stain where it sits
    float far = out_ - thick;
    D += (SAP * .16 + SIENNA * .12) * smoothstep(.16, .0, far + (nA.b - .5) * .16) * step(0., far) * smoothstep(.85, 1., uGrow) * (.4 + nA.r) * (1. - uAsk * .5);
  }

  // the wet edge of whatever is being laid now, and drops flicked off the brush
  vec2 g = Q * 15.; vec3 s = hash(g + 40., 17);
  float dot_ = smoothstep(.17 * s.z, .10 * s.z, length(fract(g) - .3 - .4 * s.xy)) * step(.82, fract(s.x * 9.7));
  float away = (r - bent) ;
  D += (SIENNA * .55 + UMBER * .30) * dot_ * smoothstep(.0, .12, away) * smoothstep(.75, .15, away) * smoothstep(.55, .95, uGrow) * (1. - uAsk * .6);
  O = vec4(max(D, 0.), 1.);
}`

export default function rings(): Scene {
  return {
    id: 'rings', frag, passage: 'soak',
    dress(program, stage, local) {
      const asp = stage.w / stage.h, out = ease(span(0, .62, local.p))
      program.f('uAt', stage.phone ? .04 : asp * .215, stage.phone ? .72 : .49).f('uSize', stage.phone ? asp * .50 : Math.min(asp * .285, .435))
        .f('uGrow', span(-.10, .60, local.p) * .92 + .08 * span(.55, .66, local.p)).f('uZoom', .30 + .70 * out).f('uAsk', ease(span(.68, .84, local.p)))
    },
  }
}
