import { PINES } from '../glsl'
import type { Scene } from '../painter'
import { span } from '../timeline'

// Mamdani. A pothole full of rain, from above. One drop lands in it: one report. Then the neighbours' drops,
// ring over ring, until it is all the same ripple.

const frag = PINES + `
uniform vec2 uAt;                  // the middle of the puddle
uniform float uSize, uRain;

const vec2 SPOTS[6] = vec2[6](vec2(.02, .01), vec2(-.52, .30), vec2(.50, .34), vec2(-.34, -.42), vec2(.46, -.36), vec2(.02, .56));

/* Rings from a drop that landed when p was \`born\`. x and y: which way the water leans. z: ink for the ring itself. */
vec3 ring(vec2 q, vec2 c, float born, float reach) {
  float age = (uP - born) * 2.6; if (age <= 0.) return vec3(0.);
  vec2 d = q - c; float r = length(d) + 1e-4, R = age * reach;
  float fade = exp(-age * 1.05) * smoothstep(0., .04, age);
  float w = (r - R) * 46., pack = exp(-w * w * .020) * step(-14., w);
  float inner = exp(-r * r / (R * R * .30 + 1e-4)) * .30;
  float s = sin(w * 1.0) * pack + sin(r * 88. - age * 12.) * inner;
  float inked = smoothstep(.35, .95, s);
  return vec3(d / r * cos(w) * pack * fade, inked * fade);
}

void main() {
  begin();
  vec2 q = (Q - uAt) / uSize;                       // the puddle is about 1 across, on its side
  q.y *= 1.22;
  float a = atan(q.y, q.x);
  float shape = .74 + .15 * sin(a * 2. + .7) + .07 * sin(a * 3. + 2.1) + (noise(vec2(a * .16 + .5, .3)).r - .5) * .34;
  float fill = mix(.30, 1., ease(uRain));           // it fills as it rains
  float bank = (shape - length(q)) * uSize;         // the hole
  float edge = (shape * fill - length(q)) * uSize;  // the water in it

  // the road: a few loose grey washes round the hole, let go of long before they reach the writing
  vec2 away = (Q - uAt - vec2(.03, -.01)) / uSize * vec2(.80, 1.02);
  float stretch = 1.22 - length(away) + (noise(Q * vec2(.34, .22) + .3).r - .5) * 1.15 + (noise(vec2(Q.x * .10, Q.y * 1.9)).b - .5) * .34;
  float road = wash(stretch * .16, .016, .50);
  float second = wash((stretch - .34 + (noise(Q * vec2(.5, .3) + .7).a - .5) * .9) * .12, .014, .45);
  vec3 tar = PAYNES * .20 + ULTRA * .13 + UMBER * .05;
  D += tar * road * (.55 + .9 * nA.a) + (PAYNES * .22 + UMBER * .12 + ULTRA * .06) * second;
  D += (SIENNA * .20 + ROSE * .05) * road * smoothstep(.52, .72, noise(Q * .42 + .15).a);
  // grit, flicked off a stiff brush
  vec2 g = Q * 30.; vec3 hs = hash(g, 8); float speck = smoothstep(.30 * hs.z, .12 * hs.z, length(fract(g) - .3 - .4 * hs.xy)) * step(.84, hs.x);
  D += (INDIGO * .50 + UMBER * .30) * speck * smoothstep(-.10, .4, stretch);
  float wet = exp(-max(-edge, 0.) / .022);
  D += (INDIGO * .26 + UMBER * .08) * wet * step(edge, 0.);
  // the broken lip of the hole, and the crack that started it
  float lip = smoothstep(-.010, .002, bank) * smoothstep(.030, .0, bank + (nB.b - .5) * .05) * smoothstep(.30, .62, noise(vec2(a * .7, .8)).b + .12);
  D += (INDIGO * .55 + UMBER * .34) * lip;
  float crack = abs(q.y + .10 - q.x * .18 - (noise(vec2(q.x * .55, .3)).b - .5) * .42 - (noise(vec2(q.x * 3., .7)).b - .5) * .07);
  D += INDIGO * 1.05 * smoothstep(.013, .004, crack) * smoothstep(.0, .10, abs(q.x) - .82) * smoothstep(1.62, 1.0, abs(q.x));

  // everything that has landed so far
  vec3 one = ring(q, SPOTS[0], .20, .95), many = vec3(0.);
  for (int i = 1; i < 6; i++) many += ring(q, SPOTS[i], .36 + float(i) * .035, .85);
  vec3 all = ring(q, vec2(0.), .66, 1.25) + ring(q, vec2(0.), .74, 1.25) * .8;
  vec3 small = vec3(0.);                            // and the rain, all the time
  vec2 rg = q * 3.4; vec2 cell = floor(rg);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = cell + vec2(i, j); vec3 h = hash(id + 90., 4);
    float t = fract(uTime * .42 + h.z), r = length(rg - id - h.xy); 
    vec3 again = hash(id + 90. + floor(uTime * .42 + h.z) * 7., 6);
    float w = (r - t * .55) * 26.;
    small.xy += normalize(rg - id - h.xy + 1e-4) * cos(w) * exp(-w * w * .3) * (1. - t) * step(.45, again.x);
    small.z += exp(-w * w * .55) * (1. - t) * step(.45, again.x) * smoothstep(0., .1, t);
  }
  small *= (1. - uCalm) * .8 * smoothstep(1., .8, uP);

  // the water, and what is upside down in it
  if (edge > -.03) {
    vec2 lean = one.xy + many.xy * .8 + all.xy * 1.1 + small.xy * .30;
    vec2 m = q + lean * .058 + (nB.ba - .5) * .015;
    float inside = wash(edge, .006, .95);
    float cloud = smoothstep(.46, .66, noise(m * vec2(.20, .28) + vec2(.35 + uTime * .0012, .1)).r + .08 * m.y);
    vec3 sky = mix(PRUSSIAN * .62 + ULTRA * .20, CERULEAN * .12 + ROSE * .03, cloud);
    sky = mix(sky, sky * .6 + ROSE * .16 + SIENNA * .10, smoothstep(.1, -.75, m.y));
    vec2 hang = vec2(m.x * 1.0 + 3.1, .92 - m.y * .98 - .10 * sin(m.x * 1.7));
    vec3 t1 = pines(hang * vec2(1., 1.), .60, .15, 71, .80, 1.);
    vec3 t2 = pines(hang * vec2(1., 1.) + vec2(1.7, .02), .88, .30, 72, .62, 1.);
    sky = mix(sky, VIRIDIAN * .34 + PRUSSIAN * .34, t1.x * .85);
    sky = mix(sky, HOOKER * .62 + INDIGO * .48 + INDIGO * .35 * t2.y, t2.x * .95);
    float deep = smoothstep(0., .16, edge);
    vec3 pool = sky * mix(.62, 1., deep);
    // each crest is paper showing through, each trough a line of paint
    float crest = lean.x * -.62 + lean.y * .78;
    pool *= 1. - .80 * smoothstep(.10, .62, crest);
    pool += (PRUSSIAN * .34 + INDIGO * .20) * smoothstep(.08, .6, -crest);
    float c = smoothstep(-px, px * 2., edge);
    D = mix(D, vec3(0.), c); D += pool * inside;
    D += (INDIGO * .55) * exp(-abs(edge - .006) / .004) * .55;
    D += SCARLET * one.z * c * .95;
    D += (ULTRA * .55 + PRUSSIAN * .40) * min(many.z, 1.2) * c * .95;
  }

  // the drops on their way down
  for (int i = 0; i < 6; i++) {
    float born = i == 0 ? .20 : .36 + float(i) * .035, t = (uP - born + .13) / .13;
    if (t <= 0. || t >= 1.) continue;
    vec2 land = uAt + SPOTS[i] * vec2(1., 1. / 1.22) * uSize, at = land + vec2(.10, 1.05) * (1. - t * t);
    float size = mix(.030, .010, t);
    vec2 k = (Q - at) / size; k.y *= k.y > 0. ? .42 : 1.; k.x -= .10 * max(k.y, 0.);
    float drop_ = smoothstep(1.1, .86, length(k)), shine = smoothstep(.34, .20, length(k - vec2(-.3, .25)));
    vec3 paint = i == 0 ? SCARLET * .98 : PRUSSIAN * .85 + ULTRA * .3;
    D = mix(D, paint * (.75 + .5 * smoothstep(.2, 1., length(k))) * (1. - shine * .85), drop_);
  }

  // rain, as a wax crayon would leave it: lines the paint will not take to
  vec2 fall = Q * mat2(.995, -.10, .10, .995);
  for (int i = 0; i < 2; i++) {
    float s = 1. + float(i) * .8, col = floor(fall.x * 26. * s); vec3 h = hash(vec2(col + 300., 2.), 12 + i);
    float y = fract(fall.y * .55 * s + uTime * (.9 + .5 * h.y) * (1. - uCalm) + uP * 3. + h.x);
    float streak = smoothstep(.10, .0, abs(fract(fall.x * 26. * s) - .2 - .6 * h.z)) * smoothstep(.0, .10, y) * smoothstep(.16, .10, y) * step(.45, h.y);
    float storm = smoothstep(.0, .15, uIn) * smoothstep(1., .72, uP);
    D *= 1. - .55 * streak * storm;
    D += (CERULEAN * .16 + ULTRA * .16) * streak * storm * step(dot(D, vec3(1.)), .30);
  }
  O = vec4(max(D, 0.), 1.);
}`

export default function puddle(): Scene {
  return {
    id: 'puddle', frag, passage: 'run', images: { uPines: '/paint/conifers.webp' },
    dress(program, stage, local) {
      const asp = stage.w / stage.h
      program.tex('uPines', 2, stage.images.uPines).f('uRain', .25 + .75 * span(-.2, .5, local.p))
        .f('uAt', stage.phone ? .02 : Math.min(asp * .215, .42), stage.phone ? .70 : .47).f('uSize', stage.phone ? asp * .52 : Math.min(asp * .30, .52))
    },
  }
}
