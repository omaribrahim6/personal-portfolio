import { HEAD, HASH } from './glsl'

/** How one painting gives way to the next. Each is something water really does to paint on paper. */
export const PASSAGES = { run: 1, bloom: 2, brush: 3, salt: 4, soak: 5, tide: 6 } as const
export type Passage = keyof typeof PASSAGES

export const MAX_DRY = 10

/** The water on the sheet: where it is (z), and which way it is being pushed (xy). Small, and it dries. */
export const WATER = HEAD + `
uniform sampler2D uPrev;
uniform vec2 uRes, uFrom, uTo, uPush;
uniform float uAsp, uSize, uDrop, uDry;
out vec4 O;
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0., 1.)); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, e = 1. / uRes;
  vec4 here = texture(uPrev, uv);
  vec4 c = texture(uPrev, uv - here.xy * vec2(1. / uAsp, 1.) * .35);
  vec4 around = (texture(uPrev, uv + vec2(e.x, 0.)) + texture(uPrev, uv - vec2(e.x, 0.)) + texture(uPrev, uv + vec2(0., e.y)) + texture(uPrev, uv - vec2(0., e.y))) * .25;
  c = mix(c, around, .16);
  c.xy *= .955; c.z = max(0., c.z * uDry - .0008);
  vec2 q = vec2((uv.x - .5) * uAsp, uv.y);
  float d = seg(q, uFrom, uTo);
  float b = exp(-d * d / (uSize * uSize)) * uDrop;
  c.xy += uPush * b;
  c.z = min(1.2, c.z + b * .22);
  O = c;
}`

export const COMPOSE = HEAD + HASH + `
uniform sampler2D uA, uB, uWater, uPaper, uWash;
uniform vec2 uRes, uWaterPx, uSoaked;
uniform float uDpr, uTime, uMix, uWet, uFlow, uSeed;
uniform int uKind, uDryN;
uniform vec4 uDry[${MAX_DRY}];   // centre and half size of each piece of writing, in window heights
uniform vec4 uDryK[${MAX_DRY}];  // how clean to leave it, how soft its edge, its corner, and how much to darken instead
out vec4 O;
#define sat(x) clamp(x, 0., 1.)
vec4 noise(vec2 p) { return texture(uWash, p); }

void main() {
  float px = uDpr / uRes.y, asp = uRes.x / uRes.y;
  vec2 uv = gl_FragCoord.xy / uRes, q = vec2((uv.x - .5) * asp, uv.y);
  vec3 paper = texture(uPaper, gl_FragCoord.xy / (uDpr * 720.)).rgb;
  vec4 a = noise(q * .55 + vec2(.31, .17)), b = noise(q * 2.9 + vec2(.07, .63));

  // Water under the pointer lifts the paint and carries it a little way.
  vec4 w = texture(uWater, uv);
  vec2 slope = vec2(texture(uWater, uv + vec2(uWaterPx.x, 0.)).z - texture(uWater, uv - vec2(uWaterPx.x, 0.)).z,
                    texture(uWater, uv + vec2(0., uWaterPx.y)).z - texture(uWater, uv - vec2(0., uWaterPx.y)).z);
  float pool = smoothstep(.10, .34, w.z + (b.b - .5) * .34);
  float shore = pool * (1. - pool) * 4.;
  vec2 off = -w.xy * (.7 + b.r) + slope * .010 * pool + (b.ra - .5) * .016 * pool;

  // Moving quickly wets the whole sheet: colour loosens and starts to run the way you are going.
  float strand = noise(vec2(q.x * .8, .37)).r * .7 + noise(vec2(q.x * 3.3, .61)).b * .3;
  float pull = uFlow * smoothstep(.25, .8, strand) * .050;
  off += (b.ba - .5) * uWet * .008;
  float lod = max(uWet * 2.1, pool * 2.2);

  vec2 at = uv + off * vec2(1. / asp, 1.);
  vec3 A, B = vec3(0.), P;
  A = textureLod(uA, at, lod).rgb;
  if (abs(pull) > .0008) {
    // Still wet, so it is dragged out rather than moved: each spot is a mix of what it slid over.
    for (int i = 1; i < 6; i++) A += textureLod(uA, at + vec2(0., pull * float(i) / 5.), lod).rgb;
    A /= 6.;
  }
  P = A;

  A *= uSoaked.x;
  P = A;

  if (uKind > 0) {
    float t = uMix, inside = 0., edge = 0., d = 0.;
    if (uKind == 1) {
      // The paint lets go of the paper and runs off the bottom, in strands.
      float s = noise(vec2(q.x * .9, .11 + uSeed)).b * .75 + noise(vec2(q.x * 4.3, .71)).b * .45;
      float fall = pow(t, 1.35) * (.35 + 2.3 * s * s) * 1.25;
      vec3 sum = vec3(0.);
      for (int i = 0; i < 6; i++) {
        float y = at.y + fall * (.45 + .55 * float(i) / 5.);
        sum += textureLod(uA, vec2(at.x, y), min(4., t * 7.)).rgb * step(y, 1.);
      }
      A = sum / 6. * uSoaked.x * (1. - smoothstep(.72, 1., t));
      float gone = at.y + fall * .72 - 1.;
      d = gone + (b.b - .5) * .05 + t * t * .35 - .06;
      inside = smoothstep(-.02, .10, d); edge = 0.;
      B = textureLod(uB, at, (1. - inside) * 3.).rgb * inside * uSoaked.y;
      P = A + B;
    } else {
      float tau;
      if (uKind == 2) {
        // Clean drops land in it, and what comes up inside them is the next painting.
        tau = 9.;
        for (int i = 0; i < 6; i++) {
          vec3 r = hash(vec2(float(i) + 3., uSeed * 10.), 5);
          vec2 c = vec2((r.x - .5) * asp * 1.05, .1 + .85 * r.y);
          tau = min(tau, length(q - c) / (.62 + .3 * r.z) + float(i) * .075);
        }
        tau = tau * .72 + (a.b - .5) * .22 + (b.b - .5) * .09;
      } else if (uKind == 3) {
        // A wide flat brush, back and forth.
        float rows = 5., y = (1. - uv.y) * rows + (noise(vec2(q.x * .35, .5)).b - .5) * .7, row = floor(y);
        float x = mod(row, 2.) < 1. ? uv.x : 1. - uv.x;
        float hair = noise(vec2(q.x * .12, q.y * 5.5)).b;
        tau = (row + x * .92 + (hair - .5) * .5 + (b.b - .5) * .05) / rows * .96;
      } else if (uKind == 4) {
        // Salt: every grain drinks the water around it and leaves a star.
        vec2 g = q * 5.2; float best = 9., grain = 0.;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 id = floor(g) + vec2(i, j); vec3 r = hash(id + 60., 9);
          float l = length(g - id - r.xy) * (1. + .35 * (b.b - .5) * 4.);
          if (l < best) { best = l; grain = r.z; }
        }
        tau = best * .62 + grain * .34 + (1. - uv.y) * .12;
      } else if (uKind == 5) {
        // The sheet stands in water, and the paper drinks it upward.
        float finger = noise(vec2(q.x * .8, .23)).b * .5 + noise(vec2(q.x * 3.1, .83)).b * .35;
        tau = uv.y * .72 + finger * .42 - .12 + (b.b - .5) * .07;
      } else {
        // A wave comes in and leaves the next painting behind it.
        float lip = noise(vec2(q.x * .45, .4 + uTime * .004)).b * .34 + noise(vec2(q.x * 1.6, .6)).b * .1;
        tau = uv.y * .84 + lip - .12 + (b.b - .5) * .03;
      }
      d = t * 1.12 - .03 - tau;
      d = mix(d, .5, smoothstep(.90, 1., t));
      inside = smoothstep(0., uKind == 3 ? .004 : .012, d);
      // The wet side pushes the old colour ahead of it and leaves a pale fringe behind.
      float ahead = exp(-max(-d, 0.) / .022) * (1. - inside), behind = exp(-max(d, 0.) / .05) * inside;
      vec2 shove = vec2(dFdx(d), dFdy(d)) * uRes.y * .012;
      A = textureLod(uA, at + shove * ahead, lod + ahead * 3.).rgb * uSoaked.x;
      B = textureLod(uB, at, max(lod, behind * 3.5)).rgb * uSoaked.y;
      if (uKind == 3) {
        float bristle = noise(vec2(q.x * .10, q.y * 7.)).b;
        B *= .82 + .5 * bristle * behind;
        P = mix(A, B, inside);
      } else if (uKind == 6) {
        P = mix(A * (1. + .5 * ahead), B * (1. - .8 * behind), inside);
        P += vec3(.55, .22, .10) * exp(-abs(d + .012) / .006) * .5;
      } else {
        vec3 heap = textureLod(uA, at, 4.5).rgb;
        P = mix(A * (1. + .35 * ahead) + heap * ahead * .55, B * (1. - .55 * behind), inside);
        P += heap * exp(-abs(d) / .0035) * .6 * smoothstep(0., .05, t) * smoothstep(1., .9, t);
      }
    }
  }

  // Around the pointer's water: thinner in the middle, a tide line where it stops.
  P *= 1. - .42 * pool;
  P *= 1. + shore * .30;

  // The paint keeps clear of the writing, as it would of masking fluid.
  float clear = 0., halo = 0., deep = 0.;
  for (int i = 0; i < ${MAX_DRY}; i++) {
    if (i >= uDryN) break;
    vec4 r = uDry[i], k = uDryK[i];
    vec2 e = abs(q - r.xy) - r.zw + k.z;
    float s = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - k.z;
    s += (a.b - .5) * k.y * 1.5 + (b.b - .5) * k.y * .5;
    float inside = 1. - smoothstep(-k.y * .35, k.y * .35, s);
    clear = max(clear, inside * k.x);
    halo += exp(-pow(max(s - k.y * .3, 0.) / (k.y * .30), 1.)) * (1. - inside) * k.x;
    deep = max(deep, (1. - smoothstep(-k.y, k.y, s)) * k.w);
  }
  P *= (1. - clear) * (1. + min(halo, 1.) * .30);
  P += vec3(1.55, 1.18, .74) * deep * .55;

  // Granulation: heavy pigment settles in the pits of the paper.
  float load = dot(P, vec3(.333));
  P *= 1. + (.5 - paper.r) * .30 * smoothstep(0., .5, load) + (paper.g - .5) * .20;

  // The sheet, lit from the upper left.
  vec2 pe = vec2(1.) / 1024.;
  vec2 pc = gl_FragCoord.xy / (uDpr * 720.);
  float relief = texture(uPaper, pc + vec2(-pe.x, pe.y)).r - texture(uPaper, pc + vec2(pe.x, -pe.y)).r;
  vec3 sheet = vec3(.972, .970, .955) * (1. - relief * .11) * (1. - (paper.b - .5) * .025);
  sheet *= 1. - pool * .035;

  vec3 colour = sheet * exp(-max(P, 0.));
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  O = vec4(colour + (g - .5) / 255., 1.);
}`
