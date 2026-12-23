import { picture } from '../gl'
import { PINES, WALKER } from '../glsl'
import { letters } from '../letters'
import type { Scene } from '../painter'

// The top of the sheet. The name is masking fluid: white paper the sky was painted around. Scrolling melts it,
// and it runs down onto the mountain and is snow. Then the snowfield comes up and is the blank page of the next chapter.

const frag = PINES + WALKER + `
uniform sampler2D uPeak, uName;
uniform float uIntro, uPhone;

// The top of the snowfield.
float field(float x) { return mix(.262, .33, uPhone) + x * .055 + (noise(vec2(x * .3 + .2, .37)).r - .5) * .085; }

void main() {
  begin();
  float cam = ease(uP) * 1.0 + uP * .12;
  float intro = uIntro;

  // The name, and the drips it turns into. Strands let go at different moments and fall at different speeds.
  vec2 uv = gl_FragCoord.xy / uRes;
  float melt = ramp(.06, .62, uP);
  float strand = noise(vec2(Q.x * 1.25, .21)).b * .62 + noise(vec2(Q.x * 4.7, .47)).b * .38;
  float go = sat(melt * 1.7 - (1. - strand) * .75);
  float drop_ = go * go * (.35 + strand) * 1.15;
  vec2 wob = (nB.ba - .5) * (.004 + .03 * melt);
  float name = texture(uName, uv + wob * .55).r;
  float held = smoothstep(.40, .56, name - go * 1.3);
  float runs = 0.;
  if (melt > 0.) for (int i = 1; i <= 14; i++) {
    float k = float(i) / 14.;
    float m = texture(uName, uv + vec2(wob.x * 1.6, drop_ * k)).r;
    runs = max(runs, smoothstep(.38, .6, m) * smoothstep(1.02, .2, k * .9 + (1. - strand) * .4) );
  }
  float white = max(held, runs * smoothstep(0., .08, melt) * (1. - smoothstep(.8, 1., uP)));
  float around = textureLod(uName, uv, 4.).r * (1. - melt) ;
  float near = textureLod(uName, uv, 6.5).r * (1. - melt);

  // ---- the sky
  vec2 s = Q - vec2(0., cam * .34);
  vec2 big = s * vec2(.30, .52) + vec2(uTime * .0011, 0.);
  float puff = noise(big + vec2(.12, .30)).r * .62 + noise(big * 2.3 + vec2(.5, .1)).a * .38;
  float cloud = smoothstep(.50, .66, puff + (.62 - s.y) * .20) * (1. - .96 * smoothstep(.02, .3, near));
  float high = smoothstep(.18, 1.02, s.y);
  float ragged = (noise(vec2(Q.y * .30, .19 + sign(Q.x) * .2)).b - .5) * .09 + (noise(vec2(Q.x * .05, Q.y * 2.3)).b - .5) * .05;
  float border = min(asp * .5 - .026 + uPhone * .2 - abs(Q.x) + ragged, .903 - Q.y + (noise(vec2(Q.x * .22, .9)).b - .5) * .07 + (noise(vec2(Q.x * 1.3, Q.y * .1)).b - .5) * .022);
  float rows = 6.;
  float y = (1.02 - Q.y) * rows + (noise(vec2(Q.x * .3, .77)).b - .5) * 1.2, row = floor(y);
  float along = mod(row, 2.) < 1. ? uv.x : 1. - uv.x;
  float tau = (row + along * .95 + (noise(vec2(Q.x * .1, Q.y * 4.)).b - .5) * .6) / rows * .92 + .03;
  float sky = wash(min(border, front(tau, intro, 1.1)), .012, .42);
  sky *= mix(.55, 1., smoothstep(-.12, .30, border - (1. - tooth) * .10 + (nB.r - .5) * .1));
  sky *= .62 + .76 * noise(s * vec2(.34, .5) + .4).a;
  sky *= mix(1., .10, cloud * (.82 + .3 * nB.a));
  vec3 blue = mix(CERULEAN * .30 + ROSE * .07 + SIENNA * .05, PRUSSIAN * .86 + ULTRA * .34, high * (.72 + .56 * nA.a));
  blue += ROSE * .22 * smoothstep(.62, .3, s.y) * nA.a;
  vec3 air = blue * sky;
  air *= 1. + .55 * smoothstep(.02, .5, around) * (1. - white);   // pigment gathers against the masking fluid
  air *= 1. - white;

  // ---- far ranges, two washes
  float wake = ramp(.35, .95, intro);
  for (int i = 0; i < 2; i++) {
    float f = float(i), up = cam * (.40 + .12 * f);
    float crest = .30 + f * -.045 + (noise(vec2(Q.x * .42 + f * .31, .3 + f * .2)).r - .5) * .34 + (noise(vec2(Q.x * 2.1 + f, .6)).b - .5) * .07 + up;
    float d = min(crest - Q.y, front(noise(Q * .4 + f).a * .5 + abs(Q.x) * .3, wake, .7));
    float body = wash(d, .008, .5) * mix(1., .18, sat((crest - Q.y) * 3.4));
    air *= 1. - sat(smoothstep(-px, px, d)) * .82;
    D += mix(CERULEAN * .34 + ULTRA * .22, ULTRA * .42 + PRUSSIAN * .28, f) * body;
  }

  // ---- the peak: snow is the paper, only its shadows are painted
  float ih = mix(.80, .56, uPhone), ia = 2.25;
  vec2 at = vec2(mix(asp * .335, .10, uPhone), mix(.735, .60, uPhone) + cam * .66);
  vec2 pv = (Q - at) / vec2(ih * ia, ih) + vec2(.592, .858);
  pv += (nB.ba - .5) * .0035;
  vec4 rock = texture(uPeak, pv);
  float solid = smoothstep(.35, .65, rock.g) * step(0., pv.y) * smoothstep(.0, .12, pv.x);
  float low = sat((pv.y - .02) / .30);                 // it goes soft and disappears toward the valley
  float shade = 1. - rock.r;
  float dryUp = ramp(.45, 1., intro);
  float order = noise(Q * .8).r * .5 + .25 * (1. - pv.y);
  float l1 = wash((shade - .13) * .06, .010, .45) * smoothstep(0., .22, dryUp * 1.5 - order);
  float l2 = wash((shade - .42) * .05, .008, .55) * smoothstep(0., .2, dryUp * 1.5 - order - .22);
  float l3 = wash((shade - .74) * .05, .006, .5) * smoothstep(0., .2, dryUp * 1.5 - order - .42);
  float warm = smoothstep(.62, .30, rock.b + (nA.a - .5) * .4);
  vec3 stone = (CERULEAN * .20 + ULTRA * .20) * l1
             + mix(ULTRA * .24 + PRUSSIAN * .16 + ROSE * .07, PAYNES * .30 + SIENNA * .30, warm * .8) * l2
             + mix(ULTRA * .16 + PRUSSIAN * .20 + INDIGO * .20, INDIGO * .34 + UMBER * .24, warm) * l3;
  air *= 1. - solid; D *= 1. - solid * .97;
  stone += (ULTRA * .16 + CERULEAN * .14) * smoothstep(.05, .9, shade) * nA.a * dryUp;
  stone *= .70 + .62 * noise(Q * 1.1 + .3).r;
  // The dark side is not one colour: ribs run down it, some hold snow, and light comes back up into it from the valley.
  float face = smoothstep(.55, .85, shade);
  vec2 rib = turn(-1.05) * (Q - at) + (nB.ba - .5) * .012;
  float ribs = noise(rib * vec2(.35, 1.7) + .37).b, fine = noise(rib * vec2(.9, 5.) + .11).b;
  stone *= mix(1., .62 + .95 * smoothstep(.62, .36, ribs), face);
  stone *= 1. - .86 * face * smoothstep(.505, .525, ribs * .6 + fine * .4 + (nB.r - .5) * .06 + (.55 - pv.y) * .10) * smoothstep(.90, .70, pv.y);
  vec2 fall_ = turn(1.0) * (Q - at) + (nB.ba - .5) * .012;
  float hollow = noise(fall_ * vec2(.40, 2.1) + .6).b * .6 + noise(fall_ * vec2(1., 5.4) + .2).b * .4;
  stone += (CERULEAN * .15 + ULTRA * .12) * (1. - smoothstep(.1, .4, shade)) * smoothstep(.515, .535, hollow + (nB.r - .5) * .05) * smoothstep(.86, .62, pv.y) * smoothstep(.0, .3, dryUp);
  stone = mix(stone, stone * .55 + VIOLET * .16 + ROSE * .13, face * smoothstep(.62, .18, pv.y) * .75);
  D += air + stone * solid * low;

  // ---- the forest at its foot, coming out of the mist
  for (int i = 0; i < 3; i++) {
    float f = float(i), up = cam * (.86 + .10 * f);
    float tall = mix(mix(.085, .19, f * f * .25), mix(.06, .12, f * .5), uPhone);
    float foot = field(Q.x) - .004 + (.050 - f * .027) + (noise(vec2(Q.x * .5 + f * .4, .2)).r - .5) * .05 * (2. - f) + up;
    float planted = smoothstep(.36, .60, noise(vec2(Q.x * .32 + f * .37, .81)).r + f * .03 + smoothstep(.1, .8, Q.x) * .12);
    vec3 t = pines(vec2(Q.x + f * 3.7, Q.y - foot), tall, tall * .21, 11 + i, planted, ramp(.52 + f * .1, .88 + f * .06, intro));
    float h = (Q.y - foot) / tall;
    float mist = mix(1., .16, smoothstep(.42, -.02, h + (nA.a - .5) * .3) * (1. - f * .28));
    vec3 green = mix(VIRIDIAN * .24 + ULTRA * .28, HOOKER * .52 + INDIGO * .26, f * .5);
    D = mix(D, green * (.7 + .6 * nB.r) + mix(ULTRA * .22, INDIGO * .62, f * .5) * t.y, t.x * mist * (.72 + .14 * f));
  }

  // ---- the snowfield. It is the page.
  float ground = field(Q.x) + cam * 1.12;
  float under = ground - Q.y;
  float snow = smoothstep(-.8 * px, 1.2 * px, under + (nB.b - .5) * .004);
  D *= 1. - snow;
  float drift = noise(vec2(Q.x * .5 + .1, (Q.y - cam * 1.12) * 2.6 + Q.x * -.3)).r;
  float blueSnow = wash((drift - .60) * .10, .012, .25) * .8 * exp(-max(under, 0.) * 6.) + exp(-max(under, 0.) / .010) * .35;
  D += (CERULEAN * .16 + ULTRA * .14) * blueSnow * snow * ramp(.6, 1., intro) * (1. - ramp(.5, .9, uP));

  // ---- somebody is up there already
  float hx = mix(mix(asp * .06, -.12, uPhone), mix(asp * .36, .12, uPhone), uP) + (intro - 1.) * .05;
  float hy = field(hx) + cam * 1.12;
  walker(vec2(hx, hy - 1.5 * px), 30. * px, hx * 210., smoothstep(.9, 1., intro));
  // and the way he came
  float back = hx - Q.x;
  if (back > .006 && back < .62 && abs(under - .012) < .03) {
    float n = floor(Q.x * 78.), fx = (n + .5) / 78.;
    float fy = field(fx) + cam * 1.12 - 2.5 * px - mod(n, 2.) * 3.5 * px;
    vec2 k = (Q - vec2(fx, fy)) / vec2(3.1 * px, 1.5 * px);
    D += (ULTRA * .5 + CERULEAN * .3) * smoothstep(1.2, .7, length(k)) * smoothstep(.62, .1, back) * smoothstep(.9, 1., intro);
  }
  O = vec4(max(D, 0.), 1.);
}`

export default function summit(): Scene {
  let name: WebGLTexture | undefined
  let born = -1
  return {
    id: 'summit', frag, images: { uPeak: '/paint/peak.webp', uPines: '/paint/conifers.webp' },
    prepare(stage) {
      const words = [...stage.el.querySelectorAll<HTMLElement>('[data-mask]')]
      const pinned = stage.el.querySelector('[data-pin]')!.getBoundingClientRect()
      name = picture(stage.gl, letters(words, new DOMRect(pinned.left, pinned.top, stage.w, stage.h), stage.dpr), { mips: true }, name)
    },
    dress(program, stage, local, t) {
      if (born < 0) born = local.p > .05 || t.reduced ? t.time - 60 : t.time
      program.tex('uPeak', 2, stage.images.uPeak).tex('uName', 3, name!).tex('uPines', 4, stage.images.uPines)
        .f('uIntro', Math.min(1, (t.time - born) / 3.4)).f('uPhone', stage.phone ? 1 : 0)
    },
  }
}
