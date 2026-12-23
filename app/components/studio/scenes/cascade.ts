import { LEAF, PINES } from '../glsl'
import type { Scene } from '../painter'
import { span } from '../timeline'

// Clascade. Three pools, one above the other. The rock is there from the start; scrolling lets the water down it,
// a step at a time, and nobody gets ahead of it.

const frag = PINES + LEAF + `
uniform sampler2D uFalls;
uniform float uFlow, uPhone;
uniform vec2 uAt; uniform float uHigh;

void main() {
  begin();
  // the picture is 5 by 4 and moves up a little as the water goes down
  vec2 uv = (Q - uAt) / vec2(uHigh * 1.25, uHigh) + .5;
  vec2 bent = uv + (nB.ba - .5) * .006;
  vec4 r = texture(uFalls, clamp(bent, .002, .998));
  float down = 1. - uv.y;

  // where the painting stops: wide strokes let go toward the writing and off the top
  float hem = min(min(uv.x * 1.25, (.83 - uv.x) * 1.1) + (noise(vec2(Q.y * .4, .7)).b - .5) * .26 + (noise(vec2(Q.x * .08, Q.y * 2.6)).b - .5) * .10 - .02,
                  (1. - uv.y) * 1.2 + (noise(vec2(Q.x * .5, .2)).b - .5) * .16 - .03);
  float on = smoothstep(.0, .06, hem + (nB.r - .5) * .06);
  float laid = front(noise(Q * .5).b * .55 + abs(uv.x - .5) * .5, ramp(.15, .95, uIn), .9);

  float shade = 1. - r.r, water = smoothstep(.36, .62, r.g);
  float l1 = wash(min((shade - .12) * .06, laid), .010, .40);
  float l2 = wash(min((shade - .44) * .05, laid), .008, .50);
  float l3 = wash(min((shade - .84) * .05, laid), .006, .40);
  // Granite: cool greys with a warm wash let into them. Moss only where the light falls.
  float moss = smoothstep(.56, .70, noise(Q * vec2(.9, .7) + .2).r + (.5 - shade) * .12);
  float warm = noise(Q * .26 + .45).a;
  vec3 rock = mix(ULTRA * .15 + PAYNES * .15, SIENNA * .30 + ROSE * .05 + PAYNES * .06, smoothstep(.42, .62, warm)) * (l1 * .85 + .10 * on)
            + mix(PAYNES * .32 + ULTRA * .15, PAYNES * .26 + UMBER * .22, warm) * l2
            + (INDIGO * .26 + UMBER * .12 + ULTRA * .12) * l3;
  rock = mix(rock, rock * .62 + (HOOKER * .26 + SAP * .10) * (.5 + l1 * .5), moss * .62);
  rock *= .62 + .8 * noise(Q * .9 + .6).r;
  D += rock * on * (1. - water);

  // a stand of spruce on the ledges
  for (int i = 0; i < 3; i++) {
    float f = float(i), foot = uAt.y + uHigh * (.300 - .305 * f) + (noise(vec2(Q.x * .8 + f * .3, .4)).r - .5) * .05;
    float tall = .13 + .05 * f, middle = uAt.x + uHigh * 1.25 * (-.01 - .02 * f) + f * 1.9;
    GLADE = middle + vec2(-1., 1.) * uHigh * (.25 + .035 * f);
    vec3 t = pines(vec2(Q.x + f * 1.9, Q.y - foot), tall, tall * .24, 51 + i, .62, ramp(.4, 1., uIn));
    float keep = on;
    D = mix(D, mix(VIRIDIAN * .30 + PRUSSIAN * .26, HOOKER * .56 + INDIGO * .28, f * .5) * (.75 + .5 * nB.r) + INDIGO * .45 * t.y, t.x * keep * .93);
  }

  // The water. White is the paper: the falls are what was not painted. The channel is damp stone until it gets there.
  if (water > 0.) {
    float order = down * .92 + (noise(vec2(Q.x * 2.2, .3)).b - .5) * .07;
    float head = uFlow * 1.18 - order;                          // above zero, wet
    float wet = smoothstep(0., .012, head + (nB.b - .5) * .02);
    float drop_ = smoothstep(.80, .52, r.r);                     // falling, rather than lying in a pool
    vec3 bedrock = (PAYNES * .34 + UMBER * .22) * (.35 + l1 * .4 + l2 * .5) * on;
    float run = uTime * .55 * (1. - uCalm) + uP * 4.;
    vec2 s = vec2(uv.x * 6.5 + (nA.b - .5) * .3, uv.y * .75 + run * .42);
    float strand = noise(s).b * .55 + noise(vec2(uv.x * 17., uv.y * 1.3 + run * .8)).b * .45;
    vec3 veil = (CERULEAN * .36 + ULTRA * .22) * smoothstep(.50, .74, strand) + (PRUSSIAN * .42 + INDIGO * .16) * smoothstep(.64, .84, strand);
    vec2 w = vec2(uv.x * 3.1 + sin(uv.y * 40. + run) * .02, uv.y * 13. - run * .10);
    float ripple = noise(w).b;
    vec3 pool = (VIRIDIAN * .40 + PRUSSIAN * .34) * (.42 + .72 * smoothstep(.40, .68, ripple)) * (.7 + .5 * nA.r);
    pool += HOOKER * .30 * smoothstep(.55, .75, noise(w * vec2(.5, .3) + .4).r);
    // white where the falls come down into it
    float foam = textureLod(uFalls, clamp(bent + vec2(0., .030), .002, .998), 2.).r;
    foam = smoothstep(.85, .45, foam) * (1. - drop_);
    pool *= 1. - .92 * smoothstep(.25, .75, foam + (noise(vec2(uv.x * 7., uv.y * 9. - run * .2)).b - .5) * .7);
    vec3 river = mix(pool, veil, drop_);
    float bank = exp(-abs(r.g - .52) / .10) * .42;
    river += (PRUSSIAN * .30 + INDIGO * .20) * bank;
    // the leading edge, thrown forward
    float lead = exp(-abs(head) / .020) * drop_;
    D = mix(D, mix(bedrock, river, wet), water * max(on, .0));
    D *= 1. - water * lead * .8;
    vec2 g = Q * 46.; vec3 h = hash(g + floor(uP * 60.), 5);
    D *= 1. - .9 * smoothstep(.34, .2, length(fract(g) - .25 - .5 * h.xy)) * step(.86, h.z) * smoothstep(0., .5, h.x + .2) * exp(-abs(head + .02) / .030) * step(uFlow, .97);
  }

  // mist off the bottom of each fall
  float haze = noise(vec2(Q.x * .6 + uTime * .004, Q.y * .9 - uTime * .003)).r;
  for (int i = 0; i < 3; i++) {
    float y = uAt.y + uHigh * (.190 - .300 * float(i)) , far = length((Q - vec2(uAt.x - .02, y)) * vec2(.62, 1.5));
    float there = ramp(.0, .12, uFlow * 1.18 - (.30 + .30 * float(i)));
    D *= 1. - .72 * there * smoothstep(.17, .0, far + (haze - .5) * .22);
  }

  // one red leaf, and it takes the whole scroll to get to the bottom
  float t = ramp(.10, .97, uP);
  float ly = uv.y - (1. - t * .93), sway = sin(t * 21.) * .030 + sin(t * 9.) * .025;
  vec2 leaf = Q - (uAt + vec2(uHigh * 1.25 * (.497 - .5 + sway - .02 * t), uHigh * (.5 - t * .93)));
  leaf = turn(t * 17. + sin(t * 40.) * .8) * leaf / .026; leaf.x /= .45 + .55 * abs(cos(t * 23.));
  float in_ = leafOf(leaf), maple = smoothstep(-.03, .04, in_ + (nB.b - .5) * .06) * smoothstep(0., .05, t) * smoothstep(1., .96, t * step(t, .999));
  float veins = min(abs(leaf.x), min(sdSeg(vec2(abs(leaf.x), leaf.y), vec2(0., -.3), vec2(.74, .36)), sdSeg(vec2(abs(leaf.x), leaf.y), vec2(0., -.3), vec2(.6, -.18))));
  D = mix(D, SCARLET * (.74 + .5 * nB.r) + SCARLET * .35 * exp(-max(in_, 0.) / .05) + UMBER * .5 * smoothstep(.05, .015, veins), maple);
  O = vec4(max(D, 0.), 1.);
}`

export default function cascade(): Scene {
  return {
    id: 'cascade', frag, passage: 'bloom', images: { uFalls: '/paint/falls.webp', uPines: '/paint/conifers.webp' },
    dress(program, stage, local) {
      const asp = stage.w / stage.h, high = stage.phone ? .72 : 1.12
      program.tex('uFalls', 2, stage.images.uFalls).tex('uPines', 3, stage.images.uPines).f('uPhone', stage.phone ? 1 : 0)
        .f('uFlow', span(.06, .80, local.p)).f('uHigh', high)
        .f('uAt', stage.phone ? 0 : -asp * .5 + high * .53, (stage.phone ? .68 : .46) + (local.p - .5) * .10)
    },
  }
}
