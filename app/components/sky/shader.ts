/** How many random values the noise image is across before it repeats. */
export const NOISE = 256

export const vertex = `
attribute vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0., 1.); }
`

const header = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`

// One full-screen painting, every frame: a graded sky, stars, a moon that becomes the morning sun, and two
// clouds. The clouds' shapes are not worked out here. They arrive as small images (see clouds.ts) holding a
// surface normal, a contact shadow and a coverage value per texel; this shader lights them (from the sky, from
// the moon at the pointer, and now and then from inside), lets them drift, and adds grain and specks last. Keeping the hundred-odd spheres out of the shader matters twice over: it
// is cheap to run, and it compiles instantly. Written out in GLSL they took Direct3D seconds to compile.
export const fragment = `${header}
uniform vec2 uRes;
uniform float uPx;
uniform float uTime;
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyLow;
uniform vec3 uGlow;
uniform vec2 uGlowAt;
uniform float uStars;
uniform vec4 uOrb;
uniform vec3 uOrbCol;
uniform float uHalo;
uniform sampler2D uShapeA;
uniform sampler2D uShapeB;
uniform sampler2D uNoise;
const float NOISE = ${NOISE}.;
uniform vec4 uBoxA;
uniform vec4 uBoxB;
uniform vec4 uA;
uniform vec4 uB;
uniform vec3 uALit;
uniform vec3 uAShade;
uniform vec3 uADeep;
uniform vec3 uATop;
uniform vec3 uBLit;
uniform vec3 uBShade;
uniform vec3 uBDeep;
uniform vec3 uBTop;
uniform vec3 uLightA;
uniform vec3 uLightB;
uniform vec3 uHaloCol;
uniform float uMilky;
uniform float uCirrus;
uniform vec3 uCirrusCol;
uniform float uRays;
uniform float uSun;
uniform vec3 uLamp;
uniform vec3 uFlash;
uniform vec4 uMeteor;
uniform float uMeteorAmount;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Two unrelated sheets of smooth noise in one lookup. The random values wait in a small tiling image, and the
// texture unit does the blending between them.
vec2 vnoise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return texture2D(uNoise, (i + f * f * (3. - 2. * f) + .5) / NOISE).rg;
}
float vnoise(vec2 p) { return vnoise2(p).x; }

// Octaves turned against each other, so the noise never shows the grid it is made on.
const mat2 TURN = mat2(.8, .6, -.6, .8);
vec2 fbm2(vec2 p) {
  vec2 sum = vec2(0.);
  float weight = .54;
  for (int i = 0; i < 3; i++) {
    sum += weight * vnoise2(p);
    p = TURN * p * 2.07 + 11.3;
    weight *= .5;
  }
  return sum;
}
float fbm(vec2 p) { return fbm2(p).x; }

vec3 shade(vec4 shape, vec2 p, vec2 q, vec3 lit, vec3 shadow, vec3 deep, vec3 top, vec3 light, float speck) {
  vec3 n = vec3(shape.rg * 2. - 1., 0.);
  n.z = sqrt(max(1. - dot(n.xy, n.xy), 0.));
  // Small-scale cauliflower: nudge the normal with noise so no surface is perfectly smooth.
  vec3 m = normalize(n + vec3(fbm2(TURN * q * 12.) - .47, 0.) * .84);
  float facing = dot(m, light);
  float k = smoothstep(-.3, .68, facing);
  vec3 c = mix(shadow, lit, k);
  // Faces turned up to the sky pick up its colour; faces square to the light burn hotter.
  c = mix(c, top, smoothstep(.2, .9, m.y) * .45 * (1. - k));
  c += lit * .16 * smoothstep(.72, 1., facing);
  // Each lobe darkens toward its own edge, and into the gaps where a nearer lobe overhangs it.
  float limb = pow(1. - n.z, 2.2);
  vec3 dark = mix(shadow * .62, deep, k * .75 + .1);
  c = mix(c, dark, clamp(limb * .42 + shape.b * .62, 0., .85));
  // Pigment: a soft mottle, then bright specks where the light lands.
  c *= .94 + .12 * vnoise(TURN * q * 37.);
  c += speck * (.07 + .3 * k);
  // The moon you are holding lights whatever it is near, and only the sides that face it.
  vec2 reach = uLamp.xy - p;
  float touch = uLamp.z * exp(-dot(reach, reach) / .024) * max(dot(m, normalize(vec3(reach, .11))), 0.);
  c = mix(c, vec3(1., .87, .66), touch * .74);
  return c;
}

// Clouds never hold still: the lookup drifts a little, so the whole mass slowly boils.
vec4 shapeAt(sampler2D shape, vec4 box, vec2 q, float t) {
  vec2 off = abs(q - box.xy - box.zw * .5) - box.zw * .5;
  if (max(off.x, off.y) > .06) return vec4(.5, .5, 0., 0.);
  q += .05 * (vnoise2(q * 3.2 + vec2(t, t * .4)) - .5);
  // Smaller curls along every edge, so a lobe is a billow and not a ball.
  q += .034 * (fbm2(TURN * q * 8. + vec2(t * 1.6, 3. - t * .7)) - .47);
  vec2 st = (q - box.xy) / box.zw;
  if (st.x < 0. || st.x > 1. || st.y < 0. || st.y > 1.) return vec4(.5, .5, 0., 0.);
  return texture2D(shape, st);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - .5) * aspect, uv.y);
  float g = hash(floor(gl_FragCoord.xy / uPx));

  vec3 col = mix(uSkyLow, uSkyMid, smoothstep(.1, .52, uv.y));
  col = mix(col, uSkyTop, smoothstep(.42, 1., uv.y));
  col += (vnoise(p * 2.6 + 4.) - .5) * .035;

  float band = exp(-pow((uv.y - uGlowAt.x) / .17, 2.));
  col = mix(col, uGlow, band * uGlowAt.y);

  // High thin cloud, combed out by the wind. Only in the daytime skies.
  if (uCirrus > .01) {
    vec2 w = vec2(p.x * 1.15 + p.y * .5 - uTime * .006, p.y * 4.6 - p.x * .5);
    float wisp = fbm(w * 1.5 + fbm(w * .8 + 5.) * 1.5);
    wisp = smoothstep(.44, .86, wisp) * smoothstep(.2, .55, uv.y);
    col = mix(col, uCirrusCol, wisp * uCirrus);
  }

  // The galaxy, crossing the deepest part of the night.
  float river = 0.;
  if (uMilky > .01) {
    vec2 m = mat2(.79, -.61, .61, .79) * (p - vec2(.2, .72));
    float width = .13 + .05 * vnoise(vec2(m.x * 2.4, 2.));
    float cloudy = fbm(m * vec2(3.4, 7.) + 3.);
    river = exp(-pow(m.y / width, 2.)) * smoothstep(.12, .5, uv.y) * uMilky;
    float dust = exp(-pow((m.y + .02 - .05 * (cloudy - .5)) / .035, 2.)) * smoothstep(.36, .62, fbm(m * vec2(5., 11.) + 9.));
    col += river * (.1 + .5 * cloudy * cloudy) * mix(vec3(.42, .4, .86), vec3(.95, .55, .62), cloudy) * (1. - .75 * dust) * .72;
  }

  if (uStars > .01) {
    float s = 0.;
    for (int i = 0; i < 2; i++) {
      float scale = i == 0 ? 46. : 90.;
      vec2 gp = p * scale + float(i) * 17.3;
      vec2 id = floor(gp);
      float h = hash(id);
      if (h > .83) {
        vec2 o = (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .7;
        float d = length(fract(gp) - .5 - o);
        float twinkle = .62 + .38 * sin(uTime * (.5 + h * 1.7) + h * 40.);
        float size = (i == 0 ? .05 : .075) + .07 * fract(h * 13.);
        s += smoothstep(size, 0., d) * twinkle * (.45 + .55 * fract(h * 7.));
        // The brightest few flare into a small cross.
        if (i == 0 && h > .985) {
          vec2 a = abs(fract(gp) - .5 - o);
          s += (smoothstep(.026, 0., a.x) * smoothstep(.34, 0., a.y) + smoothstep(.026, 0., a.y) * smoothstep(.34, 0., a.x)) * twinkle * .75;
        }
      }
    }
    // Star dust, only where the galaxy is.
    if (river > .02) {
      vec2 gp = p * 210.;
      vec2 id = floor(gp);
      float h = hash(id + 5.);
      vec2 o = (vec2(hash(id + 1.7), hash(id + 9.2)) - .5) * .6;
      s += step(.72, h) * smoothstep(.3, 0., length(fract(gp) - .5 - o)) * river * (.25 + .6 * fract(h * 31.));
    }
    col += s * uStars * smoothstep(.18, .6, uv.y) * vec3(1., .93, .86);
  }

  // A falling star: bright at the head, gone by the tail.
  if (uMeteorAmount > .01) {
    vec2 along = p - uMeteor.xy;
    float h = clamp(dot(along, uMeteor.zw) / dot(uMeteor.zw, uMeteor.zw), 0., 1.);
    float d = length(along - uMeteor.zw * h);
    float fade = (1. - h) * (1. - h);
    col += (smoothstep(.0024 * (1. - h) + .0007, 0., d) + .3 * exp(-d * 190.)) * fade * uMeteorAmount * vec3(1., .92, .82);
  }

  vec2 o = p - vec2((uOrb.x - .5) * aspect, uOrb.y);
  float od = length(o);
  col += uHaloCol * (exp(-od / (uOrb.z * 3.2)) + .3 * exp(-od / (uOrb.z * 9.))) * uHalo * uOrb.w;
  // Dawn: shafts of light fanning out from the sun, turning very slowly.
  if (uRays > .01) {
    vec2 way = o / max(od, .001);
    float shaft = smoothstep(.3, .95, vnoise(way * 4.2 + uTime * .02)) * (.45 + .55 * vnoise(way * 11. - uTime * .03));
    col += uHaloCol * shaft * uRays * exp(-od * 1.9) * smoothstep(uOrb.z * .9, uOrb.z * 3., od);
  }
  float disc = smoothstep(uOrb.z, uOrb.z - 1.5 / uRes.y, od) * uOrb.w;
  vec2 face = o / uOrb.z;
  // The moon keeps its seas and darkens at its edge; the sun burns both away.
  float moonly = 1. - uSun;
  float seas = (smoothstep(.42, .7, fbm(face * 1.5 + 3.2)) * .2 + .1 * vnoise(face * 7.)) * moonly;
  vec3 orb = uOrbCol * (1.04 - seas) * (1. - .2 * pow(min(length(face), 1.), 4.) * moonly);
  col = mix(col, max(orb, col * uSun), disc);

  // The moon you are holding: a breath of light on the air around it.
  vec2 held = p - uLamp.xy;
  col += vec3(1., .84, .62) * exp(-dot(held, held) / .012) * uLamp.z * .07;

  float speck = step(.986, g);

  if (uB.w > .01) {
    vec2 q = (p - vec2((uB.x - .5) * aspect, uB.y)) / uB.z;
    vec4 shape = shapeAt(uShapeB, uBoxB, q, uTime * .03);
    if (shape.a > .004) col = mix(col, shade(shape, p, q, uBLit, uBShade, uBDeep, uBTop, uLightB, speck), shape.a * smoothstep(-.06, .3, q.y) * uB.w);
  }

  if (uA.w > .01) {
    vec2 q = (p - vec2((uA.x - .5) * aspect, uA.y)) / uA.z;
    vec4 shape = shapeAt(uShapeA, uBoxA, q, uTime * .034);
    if (shape.a > .004) {
      vec3 c = shade(shape, p, q, uALit, uAShade, uADeep, uATop, uLightA, speck);
      // Lightning is inside the cloud: it comes out through the gaps between the billows first.
      vec2 from = p - uFlash.xy;
      float bolt = uFlash.z * exp(-dot(from, from) / .045);
      c += (vec3(1., .74, .7) * (.18 + 1.15 * shape.b) + vec3(.55, .5, .9) * .22) * bolt + c * uFlash.z * .16;
      col = mix(col, c, shape.a * smoothstep(-.06, .26, q.y) * uA.w);
    }
  }

  col += (g - .5) * .05;
  gl_FragColor = vec4(col, 1.);
}
`
