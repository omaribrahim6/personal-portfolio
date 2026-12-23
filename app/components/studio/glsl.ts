// What every painting shares: the paper, the noise, the pigments, and how a wash behaves on paper.
//
// A scene does not output colour. It outputs how much light the paint absorbs (red, green and blue), so a wash
// laid over another one adds up the way transparent paint does. The last pass (`compose.ts`) turns that into light.
//
// Units: the window is 1 high, x is 0 in the middle, y counts up from the bottom. `px` is one CSS pixel.

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`

export const HASH = `
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash(vec2 p, int s) { return vec3(pcg(uvec3(ivec3(ivec2(floor(p)), s)))) / 4294967295.; }
`

/** Two tiles made once when the page loads: the tooth of the paper, and the noise washes are made of. */
export const TILE = HEAD + HASH + `
uniform vec2 uRes;
uniform int uKind;
out vec4 O;
vec2 wrap(vec2 p, float n) { return mod(p, n); }
float grad(vec2 x, float n, int s) {
  vec2 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  vec4 g;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(k & 1, k >> 1);
    float a = hash(wrap(i + o, n), s).x * 6.2831853;
    g[k] = dot(vec2(cos(a), sin(a)), f - o);
  }
  return mix(mix(g.x, g.y, u.x), mix(g.z, g.w, u.x), u.y) * 1.4;
}
float fbm(vec2 uv, float n, int oct, int s) {
  float v = 0., a = .5;
  for (int i = 0; i < oct; i++) { v += a * grad(uv * n, n, s + i); n *= 2.; a *= .5; }
  return v;
}
float cell(vec2 x, float n, int s) {
  vec2 i = floor(x), f = fract(x); float d = 9.;
  for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) {
    vec2 o = vec2(a, b), r = o + hash(wrap(i + o, n), s).xy - f;
    d = min(d, dot(r, r));
  }
  return sqrt(d);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  if (uKind == 0) {
    // Cold pressed: a felt-stamped field of soft pits, never a weave.
    vec2 w = uv + .006 * vec2(fbm(uv, 18., 3, 90), fbm(uv, 18., 3, 95));
    float pits = cell(w * 96., 96., 60) * .62 + cell(w * 170., 170., 61) * .38;
    float soft = fbm(w, 44., 4, 70);
    float fibre = fbm(vec2(w.x + .02 * fbm(uv, 9., 2, 77), w.y), 200., 2, 80);
    float h = clamp(.12 + pits * .82 + soft * .42 + fibre * .12, 0., 1.);
    O = vec4(h, clamp(.5 + fbm(uv, 240., 2, 31) * .9, 0., 1.), clamp(.5 + fbm(uv, 7., 4, 21) * .9, 0., 1.), 1.);
    return;
  }
  // r: slow variation. g: tide lines, the crinkled fronts where water pushed pigment and stopped.
  // b: the wander of an edge. a: a second slow variation, unrelated to the first.
  vec2 bend = vec2(fbm(uv, 3., 5, 1), fbm(uv, 3., 5, 11));
  vec2 bend2 = vec2(fbm(uv + bend * .16, 5., 5, 5), fbm(uv + bend * .16, 5., 5, 15));
  float field = fbm(uv + bend * .10 + bend2 * .05, 3., 6, 23);
  float bands = abs(fract(field * 5.) - .5) * 2.;
  float tide = pow(1. - bands, 7.) * smoothstep(-.12, .22, fbm(uv, 4., 3, 47));
  O = clamp(vec4(.5 + field * .95, tide, .5 + fbm(uv, 12., 6, 33) * .95, .5 + fbm(uv + bend2 * .08, 4., 5, 41) * .95), 0., 1.);
}`

export const STUDIO = HEAD + HASH + `
uniform vec2 uRes;       // the canvas, in its own pixels
uniform float uDpr;      // canvas pixels to a CSS pixel
uniform float uTime;
uniform float uP;        // how far through this chapter the page is scrolled, 0 to 1
uniform float uIn;       // how far this chapter has come up the window, 0 to 1
uniform float uOut;      // how far the next one has
uniform float uCalm;     // 1 when the visitor asked for less motion
uniform sampler2D uPaper, uWash;
out vec4 O;

float px, asp, tooth;
vec2 Q;                  // this pixel, in window heights
vec4 nA, nB;             // slow and fine wash noise here
vec3 D;                  // the paint so far, as absorbance

#define sat(x) clamp(x, 0., 1.)

/* Pigments, as what one full stroke of each absorbs. */
const vec3 PRUSSIAN = vec3(1.62, .74, .36);
const vec3 CERULEAN = vec3(1.18, .38, .16);
const vec3 ULTRA    = vec3(1.12, .86, .30);
const vec3 INDIGO   = vec3(1.55, 1.18, .74);
const vec3 PAYNES   = vec3(1.12, .92, .72);
const vec3 VIRIDIAN = vec3(1.46, .50, .80);
const vec3 SAP      = vec3(.86, .46, 1.36);
const vec3 HOOKER   = vec3(1.50, .72, 1.18);
const vec3 SIENNA   = vec3(.16, .44, 1.05);
const vec3 UMBER    = vec3(.62, .98, 1.40);
const vec3 ROSE     = vec3(.16, .78, .46);
const vec3 VIOLET   = vec3(.80, 1.06, .42);
const vec3 SCARLET  = vec3(.10, 1.72, 1.92);

void begin() {
  px = uDpr / uRes.y; asp = uRes.x / uRes.y;
  Q = vec2((gl_FragCoord.x - .5 * uRes.x) / uRes.y, gl_FragCoord.y / uRes.y);
  tooth = texture(uPaper, gl_FragCoord.xy / (uDpr * 720.)).r;
  nA = texture(uWash, Q * .55 + vec2(.31, .17));
  nB = texture(uWash, Q * 2.9 + vec2(.07, .63));
  D = vec3(0.);
}

vec4 noise(vec2 p) { return texture(uWash, p); }
float line(float d, float w) { return 1. - smoothstep(w - px * .6, w + px * .6, abs(d)); }
float ease(float t) { t = sat(t); return t * t * (3. - 2. * t); }
float ramp(float a, float b, float x) { return sat((x - a) / (b - a)); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

/* A wash. \`d\` is the distance inside its edge, in window heights.
   The edge wanders and catches on the paper's tooth; pigment gathers along it as it dries. */
float wash(float d, float wander, float pool) {
  d += ((nB.b - .5) + (nA.b - .5) * 1.5) * wander + (tooth - .5) * 2.2 * px;
  float inside = smoothstep(-.7 * px, 1.1 * px, d);
  float rim = exp(-max(d, 0.) / (2.6 * px)) + .45 * exp(-max(d, 0.) / (11. * px));
  return inside * (.72 + .5 * nA.r + .22 * (nB.r - .5) + nA.g * .28 + rim * pool);
}

/* The same wash dragged on a brush running out of water: it only touches the top of the tooth. */
float dry(float d, float wander, float load) {
  d += ((nB.b - .5) + (nA.b - .5) * 1.5) * wander;
  float touch = smoothstep(load - .12, load + .12, 1. - tooth + (nB.r - .5) * .5);
  return smoothstep(-px, px * 2., d) * touch;
}

/* Paint still arriving. \`tau\` is when it reaches this pixel (0 to 1), \`p\` is now, \`reach\` how far it travels in all. */
float front(float tau, float p, float reach) { return (p * 1.16 - tau - .02) * reach; }

float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * sat(dot(pa, ba) / dot(ba, ba))); }

`

/** For scenes with a forest in the distance. Needs \`uPines\`, the four spruces in public/paint/conifers.webp. */
export const PINES = `
uniform sampler2D uPines;
vec2 GLADE = vec2(0.);     // no tree stands between these two, measured along the row
/* A row of spruces standing on y = 0 of \`p\`, about \`s\` high. x: foliage, y: the darker second wash, z: trunk.
   \`fill\` is how much of the row is planted, \`grow\` how far up the paint has got. */
vec3 pines(vec2 p, float s, float gap, int seed, float fill, float grow) {
  vec3 best = vec3(0.);
  if (p.y > s * 1.35 || p.y < -.02 * s) return best;
  float id = floor(p.x / gap);
  for (float k = -2.; k <= 2.; k++) {
    vec3 r = hash(vec2(id + k + 400., 7.), seed);
    if (fract(r.x * 7.13 + r.z) > fill) continue;
    float stem = (id + k + .15 + .7 * r.y) * gap;
    if (stem > GLADE.x && stem < GLADE.y) continue;
    float h = s * (.42 + .62 * r.x * r.x + .28 * r.z);
    vec2 uv = vec2((p.x - stem) / (h * .5), p.y / h);
    if (abs(uv.x) > .5 || uv.y < 0. || uv.y > 1.) continue;
    uv.x = (r.z > .5 ? uv.x : -uv.x) + .5;
    vec4 t = textureLod(uPines, vec2((uv.x + floor(r.y * 3.999)) * .25, uv.y), max(0., log2(1024. / (h * uRes.y)) - .35));
    float c = smoothstep(.16, .34, t.r) * smoothstep(-.02, .05, grow * 1.1 - uv.y + (nB.r - .5) * .1);
    if (c > best.x) best = vec3(c, t.g, 0.);
    best.z = max(best.z, smoothstep(.3, .6, t.b) * step(uv.y, .12));
  }
  return best;
}
`

/** A sugar maple's leaf, tip up, about 1 from middle to tip. Above zero inside it. */
export const LEAF = `
float leafOf(vec2 p) {
  p.x = abs(p.x);
  if (dot(p, p) > 1.7) return -1.;
  const vec2 v[14] = vec2[14](vec2(0., 1.), vec2(.15, .70), vec2(.33, .78), vec2(.25, .30), vec2(.47, .53), vec2(.54, .40), vec2(.88, .46), vec2(.77, .19), vec2(.87, .10),
    vec2(.42, -.25), vec2(.47, -.42), vec2(.035, -.36), vec2(.035, -.95), vec2(0., -.95));
  float d = 9., s = 1.; vec2 a = v[13];
  for (int i = 0; i < 14; i++) {
    vec2 b = v[i], e = a - b, w = p - b, r = w - e * sat(dot(w, e) / dot(e, e));
    if (i > 0) d = min(d, dot(r, r));
    bvec3 c = bvec3(p.y >= b.y, p.y < a.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
    a = b;
  }
  return -s * sqrt(d);
}
`

/** The one with the red coat. He is in several of the paintings. */
export const WALKER = `
void walker(vec2 at, float size, float stride, float there) {
  vec2 m = (Q - at) / size;
  if (abs(m.x) > 1.2 || m.y < -.3 || m.y > 1.4 || there <= 0.) return;
  m += (nB.ba - .5) * .09;
  float a = sin(stride) * .20, e = 1.2 * px / size;
  vec2 hip = vec2(0., .42 + .02 * abs(cos(stride)));
  float legs = min(sdSeg(m, hip, vec2(a, .0)), sdSeg(m, hip, vec2(-a, .0))) - .055;
  float coat = sdSeg(m, hip + vec2(.01, .02), vec2(.05, .74)) - .125 + (m.y - .5) * .06;
  float pack = sdSeg(m, vec2(-.13, .52), vec2(-.10, .74)) - .095;
  float head = length(m - vec2(.075, .955)) - .085, hat = max(length(m - vec2(.07, .985)) - .095, .97 - m.y);
  float pole = sdSeg(m, vec2(.12, .60), vec2(.30 + a * .5, .0)) - .012;
  float in1 = smoothstep(e, -e, legs), in2 = smoothstep(e, -e, coat), in3 = smoothstep(e, -e, pack);
  float in4 = smoothstep(e, -e, head), in5 = smoothstep(e, -e, hat), in6 = smoothstep(e, -e, pole);
  vec3 him = INDIGO * 1.3 * max(in1, in6 * .8);
  him = mix(him, INDIGO * .7 + UMBER * .6, in3);
  him = mix(him, SCARLET * 1.05 * (.8 + .5 * nB.r), in2);
  him = mix(him, SIENNA * .5 + ROSE * .25, in4);
  him = mix(him, SCARLET * 1.2, in5);
  D = mix(D, him, sat(in1 + in2 + in3 + in4 + in5 + in6) * there);
}
`
