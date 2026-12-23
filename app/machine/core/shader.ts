// All of the light on the page. One sun, high on the left, throws every object's shadow down the wall;
// the wall throws its own colour back at the objects; and a studio nobody sees is reflected in anything shiny.
//
// Shadows are cast along the sun onto the plane of the wall, so the shadow map lives in wall coordinates
// and stores how far from the wall the blocker is. That distance is all it takes to make a shadow sharp
// where a thing touches the wall and soft where it stands away from it.

export const BANDS = 14
export const RINGS = 6

export const common = /* glsl */`
precision highp float;
uniform vec2 uShear;
uniform vec2 uShadowMin, uShadowSize;
uniform sampler2D uShadow;
uniform float uTexel;
uniform vec2 uContactMin, uContactSize;
uniform sampler2D uContact;
uniform vec3 uSun;
uniform float uBandY[${BANDS}];
uniform vec3 uBandWall[${BANDS}];
uniform vec3 uBandShade[${BANDS}];
uniform float uTaps;

float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void band(float y, out vec3 wall, out vec3 shade) {
  wall = uBandWall[0]; shade = uBandShade[0];
  for (int i = 1; i < ${BANDS}; i++) if (y < uBandY[i]) { wall = uBandWall[i]; shade = uBandShade[i]; }
}

float heightAt(vec2 q) { return texture2D(uShadow, (q - uShadowMin) / uShadowSize).r; }

// How much of the sun reaches p. The slope lets a tilted surface not shade itself.
float sunlight(vec3 p, vec3 n) {
  vec2 q = p.xy + p.z * uShear;
  vec2 uv = (q - uShadowMin) / uShadowSize;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 1.;
  float facing = n.z - dot(n.xy, uShear);
  vec2 slope = clamp(-n.xy / max(facing, .12), -4., 4.);
  float turn = grain(gl_FragCoord.xy) * 6.2831853;
  float gap = 0., hits = 0.;
  for (int i = 0; i < 6; i++) {
    float a = turn + float(i) * 2.39996, r = sqrt((float(i) + .5) / 6.) * 15.;
    vec2 o = vec2(cos(a), sin(a)) * r;
    float h = heightAt(q + o) - p.z - dot(slope, o);
    if (h > 2.5) { gap += h; hits += 1.; }
  }
  if (hits < .5) return 1.;
  float spread = clamp(gap / hits * .065, 1.1 * uTexel, 13.);
  float shade = 0., count = 0.;
  for (int i = 0; i < 18; i++) {
    if (float(i) >= uTaps) break;
    float a = turn + float(i) * 2.39996, r = sqrt((float(i) + .5) / uTaps) * spread;
    vec2 o = vec2(cos(a), sin(a)) * r;
    shade += step(1.6 + abs(slope.x) + abs(slope.y), heightAt(q + o) - p.z - dot(slope, o));
    count += 1.;
  }
  return 1. - shade / count;
}

float contact(vec2 p) { return texture2D(uContact, (p - uContactMin) / uContactSize).r; }
`

export const wallVertex = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

// The wall itself is the page's own background, under the text. What is drawn here is only what the light
// does to it: premultiplied, so alpha darkens the page and colour lifts it, text and all.
export const wallFragment = /* glsl */`
${common}
varying vec3 vWorld;
uniform vec4 uRing[${RINGS}];
uniform vec2 uView; // centre of the window, in the world
uniform vec2 uHalf;
void main() {
  vec3 wall, shade;
  band(vWorld.y, wall, shade);
  float sun = sunlight(vec3(vWorld.xy, 0.), vec3(0., 0., 1.));
  float touch = contact(vWorld.xy + vec2(-4., 7.));
  float lit = sun * (1. - .55 * touch) - .32 * touch;
  // Roller texture, and the sun falling off toward the far corner.
  float tooth = (noise(vWorld.xy * .55) - .5) * .016 + (noise(vWorld.xy * vec2(.012, .02)) - .5) * .03;
  vec2 away = (vWorld.xy - uView) / uHalf;
  float fall = .1 * smoothstep(.2, 1.5, length(away - vec2(-.35, .4)));
  lit = clamp(lit - fall + tooth, 0., 1.06);
  float dark = 1. - lit;
  // Full shadow lands on the wall's own shade colour, not on grey.
  vec3 lift = max(vec3(0.), shade - wall * .5) * clamp(dark, 0., 1.);
  float alpha = clamp(dark * .5, 0., .9);
  vec3 color = lift + max(0., lit - 1.) * vec3(.5);
  for (int i = 0; i < ${RINGS}; i++) {
    if (uRing[i].w <= 0.) continue;
    float d = length(vWorld.xy - uRing[i].xy), r = uRing[i].z;
    float w = 5. + r * .05;
    float line = smoothstep(w, 0., abs(d - r)) + .55 * smoothstep(w, 0., abs(d - r * .72)) + .3 * smoothstep(w, 0., abs(d - r * .46));
    color += line * uRing[i].w * mix(vec3(1.), wall, .35) * .42;
  }
  color += (grain(gl_FragCoord.xy) - .5) / 255.;
  gl_FragColor = vec4(max(color, 0.), alpha);
}`

export const solidVertex = /* glsl */`
#ifdef FIGURE
varying vec2 vUv;
#else
attribute vec3 paint;
attribute vec3 mat;
varying vec3 vPaint;
varying vec3 vMat;
#endif
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  vLocal = position;
  vNormal = mat3(modelMatrix) * normal;
  #ifndef FIGURE
  // Scaled parts: a normal goes the other way to the stretch.
  vec3 s = vec3(dot(modelMatrix[0].xyz, modelMatrix[0].xyz), dot(modelMatrix[1].xyz, modelMatrix[1].xyz), dot(modelMatrix[2].xyz, modelMatrix[2].xyz));
  vNormal = mat3(modelMatrix) * (normal / max(s, vec3(1e-6)));
  vPaint = paint; vMat = mat;
  #else
  vUv = uv;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`

export const solidFragment = /* glsl */`
${common}
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocal;
uniform vec3 uEye;
uniform vec2 uView, uHalf;
#ifdef FIGURE
varying vec2 vUv;
uniform sampler2D uMap;
#else
varying vec3 vPaint;
varying vec3 vMat;
#endif
#ifdef BALL
uniform sampler2D uMap;
#endif
#ifdef GLASS
uniform float uOpacity;
#endif

vec3 linear(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
vec3 display(vec3 c) { c = max(c, vec3(0.)); return max(1.055 * pow(c, vec3(.416666667)) - .055, vec3(0.)); }

// What a shiny thing sees: a big soft window up on the left, a strip on the right, and the wall behind.
vec3 studio(vec3 r, vec3 wall, float gloss) {
  float soft = mix(.5, .05, gloss);
  vec3 room = mix(wall * .55, vec3(.86, .9, 1.) * .62, smoothstep(-.6, .9, r.y + r.z * .25));
  vec3 behind = wall * mix(.5, .95, smoothstep(-1., .6, r.y));
  vec3 c = mix(behind, room, smoothstep(-.25, .25, r.z));
  vec2 p = r.xy / max(r.z + .35, .12);
  vec2 q = p - vec2(-.75, .95);
  float box = smoothstep(soft, -soft, abs(q.x) - .52) * smoothstep(soft, -soft, abs(q.y) - .42);
  float bar = 1. - .75 * gloss * smoothstep(.03, .0, abs(q.x) - .012) - .75 * gloss * smoothstep(.03, .0, abs(q.y) - .012);
  c += box * bar * vec3(2.9, 2.75, 2.5) * step(-.3, r.z);
  float strip = smoothstep(soft, -soft, abs(p.x - 1.55) - .14) * smoothstep(soft * 2., -soft, abs(p.y) - 1.3);
  c += strip * vec3(.75, .85, 1.) * step(-.2, r.z);
  return c;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(uEye - vWorld);
  if (dot(n, eye) < 0. && !gl_FrontFacing) n = -n;
  vec3 wallS, shadeS;
  band(vWorld.y, wallS, shadeS);
  vec3 wall = linear(wallS);
  #ifdef FIGURE
  // The model's texture is decoded on the way in.
  vec3 albedo = texture2D(uMap, vUv).rgb;
  float gloss = .22, metal = 0., glow = 0.;
  #else
  vec3 albedo = linear(vPaint);
  float gloss = vMat.x, metal = vMat.y, glow = vMat.z;
  #endif
  #ifdef BALL
  vec3 l = normalize(vLocal);
  albedo = linear(texture2D(uMap, vec2(atan(l.z, l.x) / 6.2831853 + .5, asin(clamp(l.y, -1., 1.)) / 3.14159265 + .5)).rgb);
  gloss = .96;
  #endif
  float ndl = max(dot(n, uSun), 0.);
  float sun = ndl > .001 ? sunlight(vWorld + n * 1.2, n) : 0.;
  // Close to the wall there is less sky to see, and more of the wall.
  float open = mix(.42, 1., smoothstep(-4., 62., vWorld.z)) * (1. - .35 * contact(vWorld.xy) * (1. - smoothstep(10., 90., vWorld.z)));
  float up = n.z * .5 + .5;
  vec3 ambient = mix(wall * .62, vec3(.40, .43, .50) + wall * .16, up) + vec3(.10, .11, .13) * max(n.y, 0.);
  vec3 bounce = wall * .30 * max(-n.y, 0.) + wall * .12 * max(n.x, 0.);
  vec3 diffuse = albedo * (vec3(1.02, .96, .86) * 1.12 * ndl * sun + (ambient + bounce) * open);
  vec3 r = reflect(-eye, n);
  float fres = pow(1. - max(dot(n, eye), 0.), 5.);
  vec3 f0 = mix(vec3(.045), albedo, metal);
  vec3 f = f0 + (max(vec3(gloss), f0) - f0) * fres;
  // Flat metal would reflect one flat colour; the room is close enough that it changes across a face.
  r = normalize(r + vec3((vWorld.xy - uView) / uHalf * vec2(-.55, .7), 0.) * metal * vec3(1., 1., 0.));
  vec3 env = studio(r, wall, gloss) * mix(.55, 1., open);
  // Steel lives on what it reflects: brighter, with a dark line where the floor meets the room.
  env = mix(env, env * 1.7 * (1. - .55 * smoothstep(.22, 0., abs(r.y + .28))) + .05, metal);
  vec3 h = normalize(uSun + eye);
  float rough = mix(.62, .09, gloss), a2 = rough * rough * rough * rough;
  float ndh = max(dot(n, h), 0.), d = ndh * ndh * (a2 - 1.) + 1.;
  float spec = a2 / (3.14159 * d * d) * .25;
  vec3 color = diffuse * (1. - metal) * (1. - f * gloss) + env * f * mix(gloss * gloss, 1., metal) + min(spec, 6.) * f * ndl * sun * 2.2;
  color = mix(color, albedo * 1.15, glow);
  // A soft shoulder, so lacquer blows out gently.
  color = color / (1. + max(color - .62, 0.) * .62);
  #ifdef GLASS
  float rim = pow(1. - abs(dot(n, eye)), 2.2);
  vec3 sheen = env * (.05 + fres * .8) + min(spec, 5.) * .3 * sun;
  float a = uOpacity * (.10 + .6 * rim);
  gl_FragColor = vec4(display(albedo * (.5 + .5 * sun)) * a + display(sheen) * .55, a);
  #else
  gl_FragColor = vec4(display(color) + (grain(gl_FragCoord.xy) - .5) / 255., 1.);
  #endif
}`

export const castVertex = /* glsl */`
uniform vec2 uShear, uShadowMin, uShadowSize;
varying float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vZ = w.z;
  gl_Position = vec4(((w.xy + w.z * uShear) - uShadowMin) / uShadowSize * 2. - 1., 1. - 2. * clamp((w.z + 40.) / 640., 0., 1.), 1.);
}`
export const castFragment = /* glsl */`
precision highp float;
varying float vZ;
void main() { gl_FragColor = vec4(vZ, 0., 0., 1.); }`

// Seen from behind the wall: how close the nearest thing comes to touching it.
export const touchVertex = /* glsl */`
uniform vec2 uContactMin, uContactSize;
varying float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vZ = w.z;
  gl_Position = vec4((w.xy - uContactMin) / uContactSize * 2. - 1., clamp((w.z + 40.) / 640., 0., 1.) * 2. - 1., 1.);
}`
export const touchFragment = /* glsl */`
precision highp float;
varying float vZ;
void main() { gl_FragColor = vec4(exp(-max(vZ, 0.) / 34.), 0., 0., 1.); }`

export const screenVertex = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`
export const blurFragment = /* glsl */`
precision highp float;
uniform sampler2D uSource;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  float sum = texture2D(uSource, vUv).r * .1964;
  sum += (texture2D(uSource, vUv + uStep * 1.41).r + texture2D(uSource, vUv - uStep * 1.41).r) * .2969;
  sum += (texture2D(uSource, vUv + uStep * 3.29).r + texture2D(uSource, vUv - uStep * 3.29).r) * .0945;
  sum += (texture2D(uSource, vUv + uStep * 5.18).r + texture2D(uSource, vUv - uStep * 5.18).r) * .0104;
  gl_FragColor = vec4(sum, 0., 0., 1.);
}`
