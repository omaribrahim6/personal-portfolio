import { hex, sheetOf, type Ctx, type Fn, type Vec } from './core'

// The part of the painting kit that works per pixel. Land, sand, stone, leaves, water and far mountains are each a
// small shader that is run once, onto one shared canvas, and laid into the painting where a brush would have been.
// Because nothing here runs more than once, the shaders can afford to be slow: the mountains are really there and
// really lit, the leaves are single leaves. Without WebGL 2 every function returns false and the caller paints the
// simple version instead.

type Name = 'land' | 'sand' | 'blobs' | 'peaks' | 'sea' | 'isle'
type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null; checked: boolean }
type Studio = { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; programs: Map<Name, Program>; crest: WebGLTexture; quad: WebGLBuffer; instances: WebGLBuffer }
let studio: Studio | null | undefined

/* ------------------------------------------------------------------ shaders */

const common = `#version 300 es
precision highp float;
precision highp int;
in vec2 P;
out vec4 result;
uniform vec2 uSize;
uniform float uUnit;
uniform float uSeed;

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 40000);
  q = q * 1664525u + 1013904223u;
  q.x += q.y * 1664525u; q.y += q.x * 1664525u;
  q ^= q >> 16u;
  q.x += q.y * 1664525u; q.y += q.x * 1664525u;
  return float((q.x ^ (q.x >> 16u)) >> 8u) / 16777215.;
}
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + vec2(113., 57.))); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
const mat2 TURN = mat2(.8, .6, -.6, .8);
float fbm(vec2 p) {
  float s = 0., w = .5;
  for (int i = 0; i < 5; i++) { s += w * vnoise(p); p = TURN * p * 2.03 + 17.1; w *= .5; }
  return s;
}
/** Nearest and second nearest of a scatter of points: distance to each, and which cell the nearest is in. */
vec4 cells(vec2 p) {
  vec2 i = floor(p), f = fract(p), id = vec2(0);
  float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), o = g + .02 + .96 * hash2(i + g) - f;
    float d = dot(o, o);
    if (d < a) { b = a; a = d; id = i + g; } else if (d < b) b = d;
  }
  return vec4(sqrt(a), sqrt(b), id);
}
/** Pigment: the fine unevenness that keeps every surface looking painted. */
vec3 pigment(vec3 c, float amount) {
  float g = hash(P * 1.7 + 3.);
  amount *= 1. - .6 * smoothstep(.6, .95, c.g); // pale ground shows every speck
  return c * (1. + (g - .5) * .13 * amount) + step(.991, g) * .1 * amount;
}
`

const land = `${common}
uniform sampler2D uCrest;
uniform float uDepth, uRimSide, uRimK, uRows, uRowA, uScrub, uStone, uMist, uGrass;
uniform vec3 uTopC, uBottomC, uLitC, uDarkC, uRimC, uRowC, uMistC;

float crest(float x) {
  float f = clamp(x / uSize.x, 0., 1.) * 1023.;
  int i = int(f);
  return mix(texelFetch(uCrest, ivec2(i, 0), 0).r, texelFetch(uCrest, ivec2(min(i + 1, 1023), 0), 0).r, fract(f));
}
// The lie of the land: long gullies running downhill, smaller ones between them, and lumps.
float form(vec2 q) {
  vec2 w = q + .5 * vec2(fbm(q * 1.1 + uSeed), fbm(q * 1.1 + uSeed + 40.));
  float a = 1. - abs(2. * vnoise(vec2(w.x * 1.7, w.y * .5) + uSeed) - 1.);
  float b = 1. - abs(2. * vnoise(vec2(w.x * 4.1 + 3., w.y * 1.1) + uSeed) - 1.);
  return a * .62 + b * .26 + fbm(w * vec2(5., 4.)) * .3;
}

void main() {
  float u = uUnit;
  float top = crest(P.x);
  float d = P.y - top;
  // Grass standing along the skyline.
  float blade = vnoise(vec2(P.x / (.62 * u), 3. + uSeed)) * vnoise(vec2(P.x / (.29 * u), 9.));
  float tuft = uGrass * u * 5.5 * blade * smoothstep(.35, .8, vnoise(vec2(P.x / (13. * u), uSeed)));
  float cover = smoothstep(-.7, .5, d + tuft);
  if (cover <= 0.) discard;
  d = max(d, 0.);
  float t = clamp(d / uDepth, 0., 1.);
  // Nearer is larger: the same field, seen at a slant.
  float near = mix(.62, 1.5, clamp(d / (170. * u), 0., 1.));
  vec2 q = vec2((P.x - .5 * uSize.x) / u / (92. * near) + 50., pow(d / u + .2, .74) / 10.);
  float e = .025;
  float h = form(q), hx = form(q + vec2(e, 0)), hy = form(q + vec2(0, e));
  float slope = (crest(P.x + 14. * u) - crest(P.x - 14. * u)) / (28. * u);
  float deep = smoothstep(0., 34. * u, d);
  vec3 n = normalize(vec3(slope * 1.25 * exp(-d / (120. * u)) - (hx - h) / e * .24 * deep, .5 + (hy - h) / e * .11 * deep, .74));
  vec3 sun = normalize(vec3(uRimSide * .9, .46, .3));
  float k = clamp(dot(n, sun) * .62 + .36 + (h - .55) * .34 * deep, 0., 1.);

  vec3 base = mix(uTopC, uBottomC, smoothstep(0., 1., t));
  vec3 dim = mix(base, uDarkC, .7), bright = mix(base, uLitC, .5 * (1. - t * .55));
  vec3 c = mix(dim, base, smoothstep(.12, .5, k));
  c = mix(c, bright, smoothstep(.48, .92, k));
  c *= .92 + .16 * fbm(P / (9. * u) + uSeed);

  // Rows and contours are drawn on the ground, so they show every fold in it.
  if (uRows > .5) {
    float r = q.y * uRows * .3 + h * .95 * deep;
    float width = max(fwidth(r), .001);
    float line = 1. - smoothstep(.5, 1.5, abs(fract(r) - .5) / width);
    c = mix(c, uRowC, line * uRowA * (1. - t * .72) * (.35 + .9 * k) * clamp(.24 / width, 0., 1.));
  }

  // Grass, a stroke at a time: light where the slope is lit, dark in the folds.
  vec2 g = vec2(P.x / (.72 * u * near) + d * .05, d / (3.1 * u * near));
  float up = vnoise(g + uSeed), down = vnoise(g * vec2(1., .8) + 71.);
  c = mix(c, uLitC, smoothstep(.7, .96, up) * .5 * smoothstep(.25, .85, k) * (1. - t * .55) * uGrass);
  c = mix(c, uDarkC, smoothstep(.68, .96, down) * .42 * (1.15 - k) * uGrass);

  // Stone breaking through where the ground is steepest.
  if (uStone > .01) {
    // Ledges, following the fall of the ground: a lit lip, a face under it, and the shadow it throws on the next.
    float where = fbm(q * vec2(2.1, 3.4) + uSeed + 70.) + (h - .6) * .22;
    float layer = d / (7.5 * u * near) + fbm(vec2(P.x / (26. * u * near), d / (30. * u)) + uSeed) * 5.;
    float block = vnoise(vec2(P.x / (7. * u * near) + floor(layer) * 7.3, floor(layer) * 3.1 + uSeed));
    float show = smoothstep(.55, .63, where + (block - .5) * .16) * uStone * deep;
    if (show > .01) {
      float drop = fract(layer);
      float face = clamp(.62 - drop * .5 + (block - .5) * .5 + n.x * uRimSide * .35 + (fbm(P / vec2(3.2, 1.5) / u) - .47) * .5, 0., 1.);
      vec3 stone = mix(mix(uDarkC, base, .4), mix(uLitC, uRimC, .3), face * .85);
      stone = mix(stone, mix(uLitC, uRimC, .4), (1. - smoothstep(.04, .2, drop)) * .55 * smoothstep(.3, .7, k + block * .3));
      stone = mix(stone, uDarkC, smoothstep(.78, .98, drop) * .7);
      c = mix(c, stone, show);
    }
  }

  // Scrub: low round bushes with a lit side and a shadow lying away from the light.
  if (uScrub > .01) {
    vec2 size = vec2(15., 8.5) * u * near;
    vec2 cell = floor(vec2(P.x, d) / size);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 id = cell + vec2(x, y);
      float pick = hash(id + uSeed * 3.);
      if (pick > uScrub * smoothstep(.3, .7, fbm(id * .13 + uSeed)) * 2.) continue;
      vec2 at = (id + .2 + .6 * hash2(id + 9.)) * size;
      if (at.y < 5. * u) continue;
      float r = (1.7 + 2.6 * hash(id + 4.)) * u * near;
      vec2 o = (vec2(P.x, d) - at) / r;
      float shadow = length((o + vec2(uRimSide * .9, -.42)) * vec2(.62, 1.9));
      c = mix(c, uDarkC, (1. - smoothstep(.5, 1.2, shadow)) * .5);
      float edge = length(o * vec2(1., 1.15)) + (vnoise(P / (.7 * u)) - .5) * .5;
      float lit = clamp(.42 + dot(o, vec2(uRimSide, -.8)) * .5 + (vnoise(P / (.55 * u) + 5.) - .5) * .8, 0., 1.);
      c = mix(c, mix(mix(uDarkC, uBottomC, .3), mix(uTopC, uLitC, .5), lit * lit), 1. - smoothstep(.85, 1., edge));
    }
  }

  // The light along the crest, broken by the grass.
  float facing = clamp(slope * uRimSide * 2.2 + .42, 0., 1.) * uRimK;
  float frayed = .6 + .8 * vnoise(vec2(P.x / (1.1 * u), d / (1.4 * u)));
  c = mix(c, uRimC, clamp(facing * (.95 * exp(-d / (1.15 * u)) * frayed + .32 * exp(-d / (9. * u)) + .1 * exp(-d / (30. * u))), 0., 1.));
  // Mist lying in the low ground.
  c = mix(c, uMistC, uMist * smoothstep(.12, .95, t + (fbm(vec2(P.x / (70. * u), d / (22. * u)) + uSeed) - .5) * .5));
  result = vec4(pigment(c, 1.) * cover, cover);
}`

const sand = `${common}
uniform vec3 uTopC, uBottomC, uLitC;
uniform vec2 uPeak;
uniform float uBase, uShade, uRipple, uLean;

void main() {
  float u = uUnit;
  float t = clamp((P.y - uPeak.y) / max(uBase - uPeak.y, 1.), 0., 1.3);
  vec2 s = vec2((P.x - uPeak.x) / u, (P.y - uPeak.y) / u);
  vec3 c = mix(uTopC, uBottomC, smoothstep(0., 1., t));
  // Broad hollows and swells first, stretched along the wind.
  vec2 b = vec2(s.x / 120. + s.y * .004 * uLean, s.y / 46.) + uSeed;
  float swell = vnoise(b) * .7 + vnoise(b * 2.3 + 5.) * .3;
  float side = vnoise(b + vec2(.05, .03)) * .7 + vnoise((b + vec2(.05, .03)) * 2.3 + 5.) * .3 - swell;
  c *= .9 + .2 * swell;
  c = mix(c, uLitC, clamp(side * 5. * uLean + .08, 0., .32) * (1. - uShade * .8));
  // Ripples: long lines of sand lying across the wind. They bend round the swells, fork, and close up further away.
  float gap = mix(1.9, 5.4, clamp(t, 0., 1.));
  float phase = (s.y + s.x * .2 * uLean + 26. * vnoise(s / vec2(110., 64.) + uSeed) + 7. * vnoise(s / vec2(30., 17.) + uSeed + 9.)) / gap;
  phase += .55 * vnoise(vec2(s.x / 7., phase * .6));
  float wave = fract(phase);
  float width = fwidth(phase);
  float lip = smoothstep(0., .6, wave) * (1. - smoothstep(.74, 1., wave));
  float patch_ = mix(.35, 1., smoothstep(.3, .7, vnoise(s / vec2(64., 30.) + uSeed + 21.))) * clamp(.42 / max(width, .001) - .55, 0., 1.);
  c = mix(c, mix(uBottomC * .74, uLitC, lip), patch_ * uRipple * (.16 + .2 * t));
  // The slip face: sand running down it in tongues, and a little warmth thrown back up from the sand below.
  if (uShade > .01) {
    float run = vnoise(vec2(s.x / 3.4 + s.y * .1, s.y / 34.)) * .6 + vnoise(vec2(s.x / 9. + s.y * .1, s.y / 60.)) * .4;
    c *= 1. + (run - .5) * .34 * uShade;
    c = mix(c, uLitC, uShade * (.2 * smoothstep(.45, 1.05, t) + .1 * exp(-s.y / 16.)));
  }
  // Grains that catch the light.
  c = mix(c, uLitC * 1.15, step(.989, hash(P * 1.25 + 8.)) * mix(.45, .16, uShade));
  result = vec4(pigment(c, 1.), 1.);
}`

// Leaves, puffs and boulders: every one is a ball standing at its own depth, with a surface of its own.
const blobVertex = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aBall;  // x, y, radius, squash
layout(location = 2) in vec3 aMore;  // depth, lit, seed
uniform vec2 uSize;
out vec2 P;
out vec2 O;
flat out vec4 ball;
flat out vec3 more;
void main() {
  O = aCorner * 1.3;
  ball = aBall;
  more = aMore;
  P = aBall.xy + O * vec2(aBall.z, aBall.z * aBall.w);
  gl_Position = vec4(P.x / uSize.x * 2. - 1., 1. - P.y / uSize.y * 2., 0., 1.);
}`

const blobs = `${common}
in vec2 O;
flat in vec4 ball;
flat in vec3 more;
uniform vec3 uDeepC, uDarkC, uMidC, uLitC, uDabC, uLight;
uniform float uKind, uLeaf, uReach;

void main() {
  float r = ball.z, u = uUnit;
  float e = length(O);
  vec2 w = P / u;
  vec3 c;
  float k, cover = 1.;
  if (uKind < .5) {
    // Leaves. Each cell is one leaf, tilted its own way; toward the edge they thin out and the sky shows between them.
    float leaf = uLeaf;
    // Longer than they are wide, and hanging a different way in every cluster.
    float a = more.z * 2.4;
    vec2 hung = mat2(cos(a), sin(a), -sin(a), cos(a)) * w / leaf + .35 * vec2(vnoise(w / leaf * .7), vnoise(w / leaf * .7 + 20.));
    vec4 v = cells(hung * vec2(1.25, .74) + more.z);
    float own = hash(v.zw + 3.);
    e += (vnoise(w / (leaf * 2.4) + more.z) - .5) * .42 + (v.x - .42) * .16;
    if (e > 1. || (e > .8 && own < (e - .8) * 3.6)) discard;
    vec3 n = vec3(O.x, -O.y, sqrt(max(1. - min(e * e, 1.), 0.)));
    vec2 tilt = hash2(v.zw) - .5;
    n = normalize(n + vec3(tilt * 1.15, 0.));
    k = clamp(dot(n, uLight) * .58 + .3, 0., 1.) * mix(.34, 1.12, more.y) + (own - .5) * .16;
    k *= 1. - .5 * smoothstep(.2, 1., O.y);
    c = mix(uDeepC, uDarkC, smoothstep(.0, .2, k));
    c = mix(c, uMidC, smoothstep(.16, .42, k));
    c = mix(c, uLitC, smoothstep(.4, .74, k));
    c = mix(c, uDabC, smoothstep(.72, .98, k) * .85 + step(.9, own) * smoothstep(.45, .75, k) * .5);
    // A dark seam round each leaf, and a midrib of light on the ones that face you.
    c = mix(c, uDeepC, (1. - smoothstep(.0, .2, v.y - v.x)) * .38);
  } else if (uKind < 1.5) {
    // A puff of cloud.
    float soft = fbm(w / 7. + more.z);
    e += (soft - .47) * .5;
    if (e > 1.) discard;
    vec3 n = normalize(vec3(O.x, -O.y, sqrt(max(1. - e * e, 0.))) + vec3(fbm(w / 5.) - .47, fbm(w / 5. + 30.) - .47, 0.) * 1.1);
    k = clamp(dot(n, uLight) * .6 + .38, 0., 1.) * mix(.55, 1.1, more.y);
    c = mix(uDeepC, uDarkC, smoothstep(.05, .28, k));
    c = mix(c, uMidC, smoothstep(.22, .52, k));
    c = mix(c, uLitC, smoothstep(.48, .86, k));
    c = mix(c, uDabC, step(.985, hash(P * 1.3)) * k);
    cover = 1. - smoothstep(.93, 1., e);
  } else {
    // Stone, broken along flat faces.
    float jag = vnoise(O * 2.1 + more.z) - .5;
    e = max(e + jag * .5, max(abs(O.x) * .9 + abs(O.y) * .56, abs(O.y) * 1.02 + abs(O.x) * .2) + jag * .22);
    if (e > 1.) discard;
    vec3 n = vec3(O.x, -O.y, sqrt(max(1. - e * e, 0.)));
    vec4 v = cells(O * 1.55 + more.z + jag * .5);
    vec2 tilt = hash2(v.zw + more.z) - .5;
    n = normalize(n * .75 + vec3(tilt * 1.25, .3));
    k = clamp(dot(n, uLight) * .68 + .34, 0., 1.) * mix(.6, 1.1, more.y);
    k *= 1. - .55 * smoothstep(.15, 1., O.y);
    k += (fbm(w / 2.2) - .47) * .26;
    c = mix(uDeepC, uDarkC, smoothstep(.05, .3, k));
    c = mix(c, uMidC, smoothstep(.26, .52, k));
    c = mix(c, uLitC, smoothstep(.5, .8, k));
    c = mix(c, uDabC, smoothstep(.8, 1., k) * .7);
    c = mix(c, uDeepC, (1. - smoothstep(.015, .07, v.y - v.x)) * .6);
  }
  gl_FragDepth = clamp(.5 - (more.x + sqrt(max(1. - e * e, 0.)) * r) / uReach * .5, 0., 1.);
  result = vec4(pigment(c, .8) * cover, cover);
}`

// Mountains, marched through one ray at a time: worn ridges, snow where it can lie, shadows thrown across the faces.
const peaks = `${common}
// Always 0. The driver cannot know that, so it leaves the loops below as loops: unrolled, they take seconds to compile.
uniform int uZero;
uniform vec4 uPeaks[4]; // where across, how wide, how tall, how near
uniform float uFoot, uTall, uSnow, uHaze;
uniform vec3 uLitC, uShadeC, uSnowC, uHazeC, uLight;

float worn(vec2 p, int octaves) {
  float s = 0., w = .5, keep = 1.;
  p += uSeed;
  for (int i = uZero; i < octaves; i++) {
    float n = 1. - abs(2. * vnoise(p) - 1.);
    n *= n;
    s += n * w * keep;
    keep = clamp(n * 1.6, 0., 1.);
    p = TURN * p * 2.08 + 7.7;
    w *= .5;
  }
  return s;
}
float ground(vec2 p, int octaves) {
  float lift = 0.;
  for (int i = uZero; i < 4; i++) {
    vec4 k = uPeaks[i];
    vec2 o = vec2(p.x - k.x, (p.y - k.w) * .8) / k.y;
    lift = max(lift, k.z * exp(-dot(o, o)) );
  }
  lift += .05;
  return lift * (.42 + .92 * worn(p * 1.15, octaves)) - .03;
}

void main() {
  float aspect = uSize.x / uTall;
  // One unit is the height the tallest peak could have. The eye is a little above the foot of the range.
  vec3 ro = vec3(0., .16, -3.4);
  vec3 rd = normalize(vec3((P.x / uSize.x - .5) * aspect, (uFoot - P.y) / uTall - .1, 3.4));
  float t = 1.8, hit = -1.;
  for (int i = uZero; i < 150; i++) {
    vec3 p = ro + rd * t;
    float gap = p.y - ground(p.xz, 6);
    if (gap < .0012 * t) { hit = t; break; }
    t += max(gap * .42, .004);
    if (t > 8. || p.y > 1.5) break;
  }
  if (hit < 0.) discard;
  vec3 p = ro + rd * hit;
  float e = .006;
  vec3 at;
  for (int i = uZero; i < 3; i++) at[i] = ground(p.xz + e * vec2(i == 1, i == 2), 7);
  vec3 n = normalize(vec3(at.x - at.y, e, at.x - at.z));
  float shade = 1., s = .03;
  for (int i = uZero; i < 34; i++) {
    vec3 q = p + uLight * s;
    shade = min(shade, 9. * (q.y - ground(q.xz, 5)) / s + .25);
    s += .035;
    if (shade < 0.) break;
  }
  float k = max(dot(n, uLight), 0.) * clamp(shade, 0., 1.);
  k = clamp(k * 1.2 + .06 * n.y, 0., 1.);
  vec3 c = mix(uShadeC, uLitC, smoothstep(.04, .72, k));
  c *= .86 + .26 * vnoise(vec2(p.x * 9., p.y * 46. + fbm(p.xz * 6.) * 5.));
  float lies = smoothstep(.3, .52, p.y + (fbm(p.xz * 7.) - .5) * .28) * smoothstep(.34, .62, n.y + .12) * uSnow;
  c = mix(c, mix(mix(uShadeC, uSnowC, .3), uSnowC, smoothstep(.04, .62, k)), lies * .94);
  // Air between here and there, thickest in the valleys.
  float air = clamp(uHaze * (.32 + .3 * (hit - 2.) / 3.) + exp(-max(p.y, 0.) * 7.5) * .95, 0., 1.);
  c = mix(c, uHazeC, air);
  float cover = smoothstep(-.02, .05, p.y);
  result = vec4(pigment(c, .9) * cover, cover);
}`

const sea = `${common}
uniform float uHorizon, uFloor, uSunX, uSun;
uniform vec3 uFarC, uMidC, uNearC, uCrestC, uSunC;

float swell(vec2 p) {
  return fbm(p) * .7 + (1. - abs(2. * vnoise(p * vec2(1.4, 1.9) + 9.) - 1.)) * .3;
}
void main() {
  float u = uUnit, d = (P.y - uHorizon) / u;
  if (d < 0.) discard;
  float t = clamp((P.y - uHorizon) / (uFloor - uHorizon), 0., 1.);
  float z = 1. / (d + 5.);
  vec2 q = vec2((P.x - uSize.x * .5) / u * z * 2.3, z * 230.) + uSeed;
  vec2 far = fwidth(q);
  float fade = clamp(1.3 - max(far.x, far.y) * 1.5, 0., 1.);
  float h = swell(q), ahead = swell(q + vec2(0., .22)), beside = swell(q + vec2(.16, 0.));
  float face = (h - ahead) * 3.2 * fade, turn = (h - beside) * 2.6 * fade;
  vec3 c = mix(uFarC, uMidC, smoothstep(0., .3, t));
  c = mix(c, uNearC, smoothstep(.25, 1., t));
  // Backs of the waves take the sky, fronts look down into the water.
  c = mix(c, uNearC * .7, clamp(-face, 0., .85) * .8);
  c = mix(c, uFarC, clamp(face, 0., 1.) * .75);
  c = mix(c, uCrestC, smoothstep(.62, .84, h + face * .22) * fade * mix(.3, .62, t));
  float road = exp(-pow((P.x / u - uSunX / u) / mix(9., 86., pow(t, .8)), 2.)) * uSun;
  float glint = smoothstep(.02, .26, face + turn * .5 + (h - .5) * .4 + .1);
  c = mix(c, uSunC, clamp(road * (glint * .95 + .24 * (1. - t)), 0., 1.));
  c = mix(c, uCrestC, exp(-d / 1.1) * .55);
  result = vec4(pigment(c, .8), 1.);
}`

// A piece of land that came away: turf on top, hanging over the lip, and torn rock below it going down to a point.
const isle = `${common}
uniform vec4 uIsle; // centre x, centre y, half width, depth
uniform vec3 uLight, uGrassLitC, uGrassC, uGrassDarkC;
uniform vec3 uRock[5];

vec3 stone(float k) {
  k = clamp(k, 0., .999) * 4.;
  int i = int(k);
  return mix(uRock[i], uRock[min(i + 1, 4)], smoothstep(.15, .85, fract(k)));
}
float rough(vec2 p) {
  return (1. - abs(2. * vnoise(p * vec2(1.6, .7)) - 1.)) * .62 + (1. - abs(2. * vnoise(p * vec2(3.9, 1.7) + 11.) - 1.)) * .3 + fbm(p * vec2(5., 4.)) * .2;
}
void main() {
  float w = uIsle.z, u = w / 60.;
  vec2 o = P - uIsle.xy;
  float lip = w * .2;
  float x = o.x / w;
  float turf = length(vec2(x, o.y / lip));
  float shag = vnoise(vec2(P.x / (1.3 * u), uSeed)) * vnoise(vec2(P.x / (4.6 * u), uSeed + 4.));
  float hang = lip * sqrt(max(1. - x * x, 0.)) + u * (3. + 11. * shag);
  bool grass = turf < 1. + .02 * vnoise(P / u) || (abs(x) < .995 && o.y > 0. && o.y < hang);
  // How wide the rock still is, this far down. It breaks off in steps.
  float down = (o.y - lip * .4 * sqrt(max(1. - x * x, 0.))) / uIsle.w;
  float ledge = floor(down * 6. + vnoise(vec2(x * 3.5, uSeed)) * 1.6) / 6.;
  float girth = pow(max(1. - mix(down, ledge, .5), 0.), .82) * (.96 + .3 * (fbm(vec2(down * 5., sign(x) * 3. + uSeed)) - .5));
  float spike = (vnoise(vec2(x * 8., uSeed + 2.)) - .4) * .34;
  if (!grass && (abs(x) > girth || o.y < 0. || down > .82 + spike + .3 * (1. - abs(x) * 2.5))) discard;
  vec3 c;
  if (grass) {
    float g = vnoise(vec2(P.x / (.8 * u), P.y / (1.9 * u)));
    float side = clamp(.5 + x * sign(uLight.x) * .42 - max(o.y - lip * .5, 0.) / lip * .2 + (fbm(P / (9. * u)) - .47) * .7, 0., 1.);
    c = mix(uGrassDarkC, uGrassC, smoothstep(.1, .5, side));
    c = mix(c, uGrassLitC, smoothstep(.45, .95, side));
    c = mix(c, uGrassLitC, smoothstep(.72, .95, g) * .5);
    c = mix(c, uGrassDarkC, smoothstep(.7, .95, vnoise(vec2(P.x / (.9 * u) + 40., P.y / (2.3 * u)))) * .5);
    float over = max(o.y - lip * sqrt(max(1. - x * x, 0.)), 0.) / (12. * u);
    c = mix(c, uGrassDarkC * .7, clamp(over, 0., .75));
  } else {
    float across = x / max(girth, .05);
    // Buttresses running down to the point, split by clefts, with beds of harder stone standing out across them.
    float side = sign(uLight.x);
    vec2 at = vec2(across * 2.6 + down * 1.1 * across, down * 1.5) + .5 * fbm(o / (22. * u)) + uSeed;
    float here = rough(at), there = rough(at + vec2(.09 * side, -.05));
    float bed = down * 13. + fbm(o / (13. * u) + uSeed) * 3.2;
    float k = .4 + across * side * .3 + (here - there) * 2.1;
    k += (smoothstep(.0, .25, fract(bed)) - smoothstep(.6, 1., fract(bed)) - .45) * .2;
    k += (fbm(P / vec2(3.4, 1.8) / u) - .47) * .34;
    k -= (1. - smoothstep(.1, .38, here)) * .22;
    k -= smoothstep(.16, .0, down) * .32; // under the overhang
    k -= smoothstep(.45, 1., down) * .12;
    c = stone(k);
  }
  result = vec4(pigment(c, .8), 1.);
}`

const fullVertex = `#version 300 es
layout(location = 0) in vec2 aCorner;
uniform vec2 uSize;
out vec2 P;
void main() { P = vec2(aCorner.x * .5 + .5, .5 - aCorner.y * .5) * uSize; gl_Position = vec4(aCorner, 0., 1.); }`

const sources: Record<Name, [string, string]> = {
  land: [fullVertex, land], sand: [fullVertex, sand], peaks: [fullVertex, peaks], sea: [fullVertex, sea], isle: [fullVertex, isle], blobs: [blobVertex, blobs],
}

/* ------------------------------------------------------------------ running them */

function open(): Studio | null {
  if (studio !== undefined) return studio
  studio = null
  try {
    const canvas = sheetOf(1, 1)
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true, premultipliedAlpha: true, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null
    if (!gl) return null
    const quad = gl.createBuffer()!, instances = gl.createBuffer()!, crest = gl.createTexture()!
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.bindTexture(gl.TEXTURE_2D, crest)
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value)
    studio = { gl, canvas, programs: new Map(), crest, quad, instances }
    // What the first plate is made of. The rest follow once something has been painted.
    for (const name of ['land', 'blobs', 'peaks'] as const) studio.programs.set(name, begin(gl, name))
  } catch { /* no WebGL 2 here: the simple painters take over */ }
  return studio
}

/** Hand a shader to the driver without waiting for it, so that all of them are compiled side by side. */
function begin(gl: WebGL2RenderingContext, name: Name): Program {
  const program = gl.createProgram()!
  sources[name].forEach((source, index) => {
    const shader = gl.createShader(index ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  })
  gl.linkProgram(program)
  const found = new Map<string, WebGLUniformLocation | null>()
  const at = (key: string) => {
    if (!found.has(key)) found.set(key, gl.getUniformLocation(program, key))
    return found.get(key)!
  }
  return { program, at, checked: false }
}

function programOf({ gl, programs }: Studio, name: Name): Program {
  const made = programs.get(name) ?? begin(gl, name)
  programs.set(name, made)
  if (!made.checked && !gl.getProgramParameter(made.program, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(made.program) ?? []).map(shader => gl.getShaderInfoLog(shader))
    throw new Error(`${name}: ${[gl.getProgramInfoLog(made.program), ...logs].join(' ')}`)
  }
  made.checked = true
  return made
}

/** How long the graphics card may be kept busy in one go, in milliseconds. The page draws its frames in between. */
const TURN = 6
/** Pixels timed at once while finding out how fast a shader runs on this machine, and how many times. */
const TRIAL = 60_000, TRIALS = 4
/** What each shader has shown it can do, in pixels per millisecond: its best, since the rest of a time is spent queueing behind the page. */
const pace = new Map<Name, { best: number; trials: number }>()
const pixel = new Uint8Array(4)

type Value = number | number[] | string | string[]
const color = (c: string) => hex(c).map(v => v / 255)

/** Run one shader over part of the painting and lay the result into it. `box` is left, top, right, bottom. */
function run(ctx: Ctx, name: Name, unit: number, seed: number, box: [number, number, number, number], values: Record<string, Value>, balls?: Float32Array): boolean {
  const s = open()
  if (!s || s.gl.isContextLost()) return false
  const { gl, canvas } = s
  const { a, b } = ctx.getTransform()
  const ratio = Math.hypot(a, b), cw = ctx.canvas.width, ch = ctx.canvas.height
  const W = cw / ratio, H = ch / ratio
  const x0 = Math.max(0, Math.floor(box[0] * ratio)), y0 = Math.max(0, Math.floor(box[1] * ratio))
  const x1 = Math.min(cw, Math.ceil(box[2] * ratio)), y1 = Math.min(ch, Math.ceil(box[3] * ratio))
  if (x1 <= x0 || y1 <= y0) return true
  try {
    const { program, at } = programOf(s, name)
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
    gl.viewport(0, 0, cw, ch)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(x0, ch - y1, x1 - x0, y1 - y0)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(program)
    gl.uniform2f(at('uSize'), W, H)
    gl.uniform1f(at('uUnit'), unit)
    gl.uniform1f(at('uSeed'), seed % 97)
    for (const [key, value] of Object.entries(values)) {
      const where = at(key)
      if (typeof value === 'number') gl.uniform1f(where, value)
      else if (typeof value === 'string') gl.uniform3fv(where, color(value))
      else if (typeof value[0] === 'string') gl.uniform3fv(where, (value as string[]).flatMap(color))
      else if (value.length === 2) gl.uniform2fv(where, value as number[])
      else if (value.length === 3) gl.uniform3fv(where, value as number[])
      else gl.uniform4fv(where, value as number[])
    }
    // A band at a time, each finished before the next is asked for. Reading a pixel back is what waits for it:
    // browsers treat finish() as a flush.
    const settle = (y: number) => gl.readPixels(x0, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    const inBands = (draw: () => void) => {
      const wide = x1 - x0, known = pace.get(name) ?? { best: 4_000, trials: 0 }
      pace.set(name, known)
      for (let y = y0; y < y1;) {
        const trial = known.trials < TRIALS
        const deep = Math.min(Math.max(4, Math.round((trial ? TRIAL : known.best * TURN) / wide)), y1 - y)
        const foot = ch - y - deep
        gl.scissor(x0, foot, wide, deep)
        // The trip to the graphics card and back takes a while by itself, so that is timed first and taken off.
        if (trial) settle(foot)
        const before = performance.now()
        if (trial) settle(foot)
        const from = performance.now()
        draw()
        settle(foot)
        if (trial) {
          known.best = Math.max(known.best, wide * deep / Math.max(.5, performance.now() - from - (from - before)))
          known.trials++
        }
        y += deep
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, s.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    if (balls) {
      gl.enable(gl.DEPTH_TEST)
      gl.bindBuffer(gl.ARRAY_BUFFER, s.instances)
      gl.bufferData(gl.ARRAY_BUFFER, balls, gl.STREAM_DRAW)
      for (const [index, size, offset] of [[1, 4, 0], [2, 3, 16]]) {
        gl.enableVertexAttribArray(index)
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, 28, offset)
        gl.vertexAttribDivisor(index, 1)
      }
      inBands(() => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, balls.length / 7))
      gl.disableVertexAttribArray(1)
      gl.disableVertexAttribArray(2)
    } else {
      gl.disable(gl.DEPTH_TEST)
      inBands(() => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4))
    }
  } catch (error) {
    console.warn(`Painting the simple way instead. ${error instanceof Error ? error.message : ''}`)
    studio = null
    return false
  }
  for (const rest of Object.keys(sources) as Name[]) if (!s.programs.has(rest)) s.programs.set(rest, begin(gl, rest))
  ctx.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, x0 / ratio, y0 / ratio, (x1 - x0) / ratio, (y1 - y0) / ratio)
  return true
}

/* ------------------------------------------------------------------ what a painting can ask for */

export type Land = {
  top: string; bottom: string; depth: number; light: string; dark: string
  rim: string; rimSide: number; rimStrength: number
  rows: string; rowCount: number; rowAlpha: number
  scrub: number; stone: number; grass: number; mist: string; mistAmount: number; seed: number
}

export function landform(ctx: Ctx, W: number, H: number, unit: number, y: Fn, o: Land) {
  const s = open()
  if (!s) return false
  const heights = new Float32Array(1024)
  let top = H
  for (let i = 0; i < 1024; i++) { heights[i] = y(i / 1023 * W); top = Math.min(top, heights[i]) }
  s.gl.bindTexture(s.gl.TEXTURE_2D, s.crest)
  s.gl.texImage2D(s.gl.TEXTURE_2D, 0, s.gl.R32F, 1024, 1, 0, s.gl.RED, s.gl.FLOAT, heights)
  return run(ctx, 'land', unit, o.seed, [0, top - unit * 7, W, H + 2], {
    uDepth: o.depth, uRimSide: o.rimSide, uRimK: o.rimStrength, uRows: o.rowCount, uRowA: o.rowAlpha, uScrub: o.scrub, uStone: o.stone, uGrass: o.grass, uMist: o.mistAmount,
    uTopC: o.top, uBottomC: o.bottom, uLitC: o.light, uDarkC: o.dark, uRimC: o.rim, uRowC: o.rows, uMistC: o.mist,
  })
}

/** Fill the current clip with sand. `shade` is 1 on the side the light does not reach. */
export const sandface = (ctx: Ctx, unit: number, box: [number, number, number, number], peak: Vec, base: number, colors: [string, string, string], shade: number, lean: number, seed: number) =>
  run(ctx, 'sand', unit, seed, box, { uTopC: colors[0], uBottomC: colors[1], uLitC: colors[2], uPeak: peak, uBase: base, uShade: shade, uRipple: shade ? .55 : 1, uLean: lean })

export type Ball = { x: number; y: number; r: number; lit: number; z?: number; squash?: number }
export type Stuff = 'leaf' | 'cloud' | 'stone'
export type Tones = { deep: string; dark: string; mid: string; lit: string; dab: string }

export function pile(ctx: Ctx, unit: number, balls: Ball[], tones: Tones, light: Vec, stuff: Stuff, seed: number, leaf = 1.5) {
  if (!balls.length) return true
  const data = new Float32Array(balls.length * 7)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, reach = 1
  balls.forEach((ball, i) => {
    const squash = ball.squash ?? 1, z = ball.z ?? i / balls.length * ball.r
    data.set([ball.x, ball.y, ball.r, squash, z, ball.lit, (seed * 7.31 + i * 3.17) % 61], i * 7)
    x0 = Math.min(x0, ball.x - ball.r * 1.3); x1 = Math.max(x1, ball.x + ball.r * 1.3)
    y0 = Math.min(y0, ball.y - ball.r * 1.3); y1 = Math.max(y1, ball.y + ball.r * 1.3)
    reach = Math.max(reach, Math.abs(z) + ball.r)
  })
  const l = [light[0], -light[1], .55], size = Math.hypot(...l)
  return run(ctx, 'blobs', unit, seed, [x0, y0, x1, y1], {
    uDeepC: tones.deep, uDarkC: tones.dark, uMidC: tones.mid, uLitC: tones.lit, uDabC: tones.dab,
    uLight: l.map(v => v / size), uKind: { leaf: 0, cloud: 1, stone: 2 }[stuff], uLeaf: leaf, uReach: reach,
  }, data)
}

export type Range = {
  /** Each peak: where across (0 is the middle, 1 is one full height to the right), how wide, how tall (up to 1), how far back. */
  peaks: [number, number, number, number][]
  /** Where the range stands, and how tall a peak of 1 is, in pixels. */
  foot: number; tall: number
  lit: string; shade: string; snow: string; haze: string
  snowAmount: number; hazeAmount: number; light: [number, number, number]; seed: number
}

export function mountains(ctx: Ctx, W: number, o: Range) {
  const size = Math.hypot(...o.light)
  const four = [...o.peaks, ...Array.from({ length: 4 }, () => [0, .1, 0, 0])].slice(0, 4)
  return run(ctx, 'peaks', o.tall / 400, o.seed, [0, o.foot - o.tall * 1.5, W, o.foot + 2], {
    uPeaks: four.flat(), uFoot: o.foot, uTall: o.tall, uSnow: o.snowAmount, uHaze: o.hazeAmount,
    uLitC: o.lit, uShadeC: o.shade, uSnowC: o.snow, uHazeC: o.haze, uLight: o.light.map(v => v / size),
  })
}

export const water = (ctx: Ctx, W: number, unit: number, horizon: number, floor: number, colors: { far: string; mid: string; near: string; crest: string }, sun: { x: number; amount: number; color: string }, seed: number) =>
  run(ctx, 'sea', unit, seed, [0, horizon, W, floor + 2], {
    uHorizon: horizon, uFloor: floor, uSunX: sun.x, uSun: sun.amount, uFarC: colors.far, uMidC: colors.mid, uNearC: colors.near, uCrestC: colors.crest, uSunC: sun.color,
  })

export const isleOf = (ctx: Ctx, cx: number, cy: number, w: number, depth: number, light: Vec, rock: string[], turf: [string, string, string], seed: number) =>
  run(ctx, 'isle', w / 60, seed, [cx - w * 1.1, cy - w * .3, cx + w * 1.1, cy + depth * 1.3], {
    uIsle: [cx, cy, w, depth], uLight: [light[0], light[1], .5], uRock: rock, uGrassLitC: turf[0], uGrassC: turf[1], uGrassDarkC: turf[2],
  })
