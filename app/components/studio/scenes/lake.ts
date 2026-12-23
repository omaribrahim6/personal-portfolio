import { PINES, STUDIO, HEAD } from '../glsl'
import { Program, release, target, type GL, type Target } from '../gl'
import type { Scene } from '../painter'
import { ease, span } from '../timeline'

// Off hours. A lake in the evening, and a red canoe that leaves the far shore when the chapter starts and is
// right in front of you when it ends. The photographs arrive as paintings of themselves and dry into photographs.

const frag = PINES + `
uniform vec4 uBoat;      // where it is, how big, which way it faces
uniform float uStroke;
const float LINE = .815;

vec3 shore(vec2 q) {
  vec3 c = vec3(0.); float y = q.y - LINE;
  float g = noise(q * vec2(.2, .6) + vec2(.2 + uTime * .0008, .5)).r;
  c += (SIENNA * .30 + ROSE * .20) * smoothstep(.26, .0, y + (g - .5) * .16) + (CERULEAN * .34 + ROSE * .10) * smoothstep(.0, .26, y + (g - .5) * .22);
  for (int i = 0; i < 2; i++) {
    float f = float(i), top = .085 - .038 * f + (noise(vec2(q.x * .30 + f * .37, .65)).r - .5) * .18 + (noise(vec2(q.x * 1.8, .2 + f)).b - .5) * .02;
    float d = top - y; float in_ = smoothstep(-px, px * 2., d + (nB.b - .5) * .004);
    c = mix(c, mix(VIOLET * .20 + CERULEAN * .16, VIRIDIAN * .20 + ULTRA * .26, f) * (mix(1., .5, sat(d * 9.)) + .4 * exp(-max(d, 0.) / .005)), in_ * .93);
  }
  vec3 t = pines(vec2(q.x + 4.4, y + .002), .062, .017, 151, .86, 1.);
  c = mix(c, HOOKER * .46 + INDIGO * .34, max(t.x, t.z) * .93);
  return c;
}

void main() {
  begin();
  float under = LINE - Q.y;
  if (under <= 0.) D = shore(Q);
  else {
    float near = sat(under / LINE);
    float w = (noise(vec2(Q.x * .5 / (near + .16), log(under + .02) * 1.3 + uTime * .010)).b - .5) * (.012 + .10 * near);
    vec3 sky = shore(vec2(Q.x + w, LINE + under * .92 + w * .5)) * smoothstep(.42, .06, under);
    float broad = noise(vec2(Q.x * .20 + w, under * .9 + .3)).r;
    vec3 water = (CERULEAN * .20 + ULTRA * .08) * (.35 + broad) + (SIENNA * .10 + ROSE * .07) * smoothstep(.45, .7, noise(vec2(Q.x * .3, under * .8)).a);
    D = sky + water * smoothstep(.0, .18, under) * mix(1., .55, near);
    // long flat strokes, further apart the closer they are
    float s = noise(vec2(Q.x * .35 / (near * .8 + .2), log(under + .03) * 3.1 + uTime * .006)).b;
    D += (CERULEAN * .26 + PRUSSIAN * .16) * smoothstep(.60, .68, s) * (.35 + .5 * near) * smoothstep(0., .03, under);
    D *= 1. - .75 * smoothstep(.36, .30, s) * smoothstep(0., .04, under);
    D += (PRUSSIAN * .30 + HOOKER * .20) * exp(-under / .004);
  }

  // the canoe, its wake, and the one paddling
  vec2 b = uBoat.xy; float s = uBoat.z, face = uBoat.w;
  vec2 p = (Q - b) / s; p.x *= face;
  float bob = sin(uStroke * 3.14159) * .012; p.y -= bob;
  // the wake opens behind it, and lies flat on the water
  float back = -.86 - p.x, spread = abs((p.y + .10) * 5.2);
  float arm = back * .52;
  if (back > 0.) {
    float line_ = exp(-pow((spread - arm) / (.10 + back * .06), 2.)) * exp(-back * .42);
    float inner = smoothstep(arm, arm - .3, spread) * exp(-back * .5) * smoothstep(.45, .65, noise(vec2(p.x * .7, p.y * 4.)).b);
    D *= 1. - .85 * sat(line_ + inner * .5);
    D += (PRUSSIAN * .30 + CERULEAN * .15) * exp(-pow((spread - arm - .16) / .09, 2.)) * exp(-back * .5);
  }
  float e = p.x * p.x, up = e * e * e, end = 1. - abs(p.x);
  float ae = px * 1.2 / s;
  float rim_ = .19 * up + .02 * e + .10, keel = -.12 + .10 * up * e;
  float hull = min(min(end * 1.6, rim_ - p.y), p.y - keel);
  // reflection first
  vec2 r = p; r.y = -.24 - p.y; r.x += sin(p.y * 26. + uTime) * .035;
  float re = r.x * r.x, ru = re * re * re;
  float mirror = min(min((1. - abs(r.x)) * 1.6, .19 * ru + .02 * re + .10 - r.y), r.y - (-.12 + .10 * ru * re));
  D = mix(D, SCARLET * .46 + PRUSSIAN * .12, smoothstep(-ae, .05, mirror) * .72 * step(p.y, -.05));
  if (abs(p.x) < 1.2 && p.y > -.3 && p.y < 1.) {
    p += (nB.ba - .5) * .020;
    float dip = sin(uStroke * 3.14159);
    vec2 hip = vec2(-.36, .10), neck = vec2(-.27 + .05 * dip, .47), skull = neck + vec2(.03, .10);
    float torso = sdSeg(p, hip, neck) - .078 + (p.y - .3) * .06, head = length(p - skull) - .062;
    float cap = max(length(p - skull - vec2(-.004, .018)) - .070, skull.y + .012 - p.y);
    vec2 h1 = vec2(-.02 + .10 * dip, .40), h2 = vec2(.06 + .04 * dip, .14);
    float arms = min(sdSeg(p, neck - vec2(0., .06), h1), sdSeg(p, neck - vec2(0., .10), h2)) - .028;
    float shaft = sdSeg(p, h1 + vec2(-.03, .07), h2 + vec2(.10 - .10 * dip, -.30)) - .011;
    vec2 blade = p - (h2 + vec2(.105 - .10 * dip, -.30)); float paddle = length(blade * vec2(2.1, .85)) - .085;
    float wood = max(smoothstep(ae, -ae, shaft), smoothstep(ae, -ae, paddle) * step(-.20, p.y));
    D = mix(D, UMBER * .62 + SIENNA * .30, wood * .95);
    D = mix(D, INDIGO * .92 + ULTRA * .25, smoothstep(ae, -ae, min(torso, arms)));
    D = mix(D, SIENNA * .5 + ROSE * .25, smoothstep(ae, -ae, head));
    D = mix(D, INDIGO * 1.25, smoothstep(ae, -ae, cap));
    float in_ = smoothstep(-ae, ae, hull);
    vec3 red = SCARLET * (.78 + .36 * nB.r) + (UMBER * .32 + INDIGO * .20) * smoothstep(.02, -.13, p.y) + SCARLET * .3 * exp(-max(hull, 0.) / .02);
    red *= 1. - .85 * smoothstep(.016, .006, abs(rim_ - .022 - p.y));
    D = mix(D, red, in_);
  }
  O = vec4(max(D, 0.), 1.);
}`

const VERTEX = `#version 300 es
uniform vec4 uBox;
uniform vec2 uRes;
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 1.16 - .08;
  vUv = p;
  vec2 at = uBox.xy + (p * 2. - 1.) * uBox.zw;
  gl_Position = vec4(at.x / (uRes.x / uRes.y) * 2., at.y * 2. - 1., 0., 1.);
}`

/** A print. Painted first, then the photograph comes through it from the middle. */
const PRINT = STUDIO + `
uniform sampler2D uPhoto, uPainted;
uniform vec4 uBox;
uniform float uDry, uSeed, uOver;
in vec2 vUv;
void main() {
  begin();
  vec2 at = (vUv - .5) * 2. * uBox.zw;
  vec2 n = noise(Q * .9 + uSeed * .3).ba - .5;
  float in_ = min(uBox.z - abs(at.x), uBox.w - abs(at.y));
  float ragged = in_ + (noise(at * vec2(1.6, 1.1) + uSeed).b - .5) * .030 + (noise(at * 6. + uSeed).b - .5) * .010;
  float round_ = length(at / uBox.zw) * .62 + (noise(at * 1.1 + uSeed * .7).r - .5) * .5 + (noise(at * 3.4 + uSeed).b - .5) * .14;
  float come = (uDry * 1.42 - round_ - .12) * .3;                 // the photograph, spreading
  float dryer = smoothstep(0., .035, come);
  vec2 uv = clamp(vUv + n * .010 * (1. - dryer), .001, .999);
  vec3 real = texture(uPhoto, uv).rgb, wet = texture(uPainted, uv).rgb;
  // Fewer tones, and a drier edge round each: what a brush would have done with it.
  float l = dot(wet, vec3(.3, .59, .11)), steps = 5.;
  float q = l * steps + (tooth - .5) * .25, tone = (floor(q) + smoothstep(.35, .65, fract(q))) / steps;
  wet *= mix(1., (tone + .04) / (l + .04), .7);
  wet = mix(vec3(dot(wet, vec3(.333))), wet, 1.25);
  vec3 painted = -log(clamp(wet, .035, 1.)) * (.66 + .52 * nA.r) * smoothstep(-.01, .05, ragged + (nB.r - .5) * .03 + .012);
  vec3 photo = -log(clamp(real, .02, 1.)) * .96;
  float cover = mix(smoothstep(-px, px * 2., ragged), smoothstep(-px, px, in_ + (nB.b - .5) * .003), dryer);
  vec3 c = mix(painted, photo, dryer);
  float tide = exp(-abs(come) / .006) * smoothstep(.0, .1, uDry) * smoothstep(1., .85, uDry);
  c += c * tide * .5 + (PRUSSIAN * .2) * tide;
  c += painted * .35 * exp(-max(ragged, 0.) / .005) * (1. - dryer);
  cover *= smoothstep(0., .25, uOver);
  O = vec4(max(c, 0.) * cover, cover);
}`

/** Flattens a photograph into patches of one colour each, the way the mountain was made. Runs once per photograph. */
const FLATTEN = HEAD + `
uniform sampler2D uPhoto;
uniform vec2 uRes;
out vec4 O;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, e = 1. / uRes; float least = 1e9; vec3 best = vec3(0.);
  for (int s = 0; s < 8; s++) {
    vec3 m = vec3(0.), m2 = vec3(0.); float n = 0.;
    for (int r = 1; r <= 6; r++) for (int k = -1; k <= 1; k++) {
      float a = float(s) * .7853981 + float(k) * .28;
      vec3 c = texture(uPhoto, uv + vec2(cos(a), sin(a)) * float(r) * e).rgb; m += c; m2 += c * c; n += 1.;
    }
    m /= n; vec3 v = abs(m2 / n - m * m); float t = v.r + v.g + v.b;
    if (t < least) { least = t; best = m; }
  }
  O = vec4(best, 1.);
}`

type Print = { el: HTMLElement; img: HTMLImageElement; sheet?: ImageBitmap; asked?: boolean; photo?: WebGLTexture; painted?: Target; born: number }

export default function lake(): Scene {
  let print: Program, flatten: Program
  let prints: Print[] = []

  function develop(gl: GL, item: Print) {
    const { width: w, height: h } = item.sheet!
    item.photo = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, item.photo)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, item.sheet!)
    item.sheet!.close()
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const size = 300 / Math.max(w, h), pw = Math.round(w * size), ph = Math.round(h * size)
    let from = item.photo
    for (let i = 0; i < 2; i++) {
      const to = target(gl, pw, ph, { half: false })
      gl.viewport(0, 0, pw, ph)
      flatten.use().tex('uPhoto', 2, from).f('uRes', pw, ph)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (item.painted) release(gl, item.painted)
      item.painted = to
      from = to.tex
    }
  }

  return {
    id: 'lake', frag, passage: 'tide', images: { uPines: '/paint/conifers.webp' },
    extra(gl) { return [print = new Program(gl, PRINT, VERTEX), flatten = new Program(gl, FLATTEN)] },
    prepare(stage) {
      if (!prints.length) prints = [...stage.el.querySelectorAll<HTMLElement>('[data-print]')].map(el => ({ el, img: el.querySelector('img')!, born: 0 }))
    },
    dress(program, stage, local, t) {
      const wide = stage.w / stage.h, p = local.p
      // Side to side across the lake, and toward you. It is small for a long time and then it is not.
      const s = .018 + .20 * Math.pow(p, 2.1), y = .800 - .700 * Math.pow(p, 1.25)
      const angle = p * Math.PI * 4.4 + .5, reach = wide * (.30 + .12 * p) * (stage.phone ? .8 : 1)
      program.tex('uPines', 2, stage.images.uPines).f('uBoat', Math.sin(angle) * reach, y, s * (stage.phone ? .72 : 1), Math.cos(angle) >= 0 ? 1 : -1)
        .f('uStroke', p * 46 + (t.reduced ? 0 : t.time * .22))
    },
    stamp(stage, _local, t, frame) {
      const { gl } = stage
      const into = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer
      const seen = prints.map(item => ({ item, box: item.el.getBoundingClientRect() })).filter(({ box }) => box.bottom > -stage.h * .5 && box.top < stage.h * 1.6 && box.width)
      for (const { item } of seen) if (!item.asked && item.img.complete && item.img.naturalWidth) {
        item.asked = true
        createImageBitmap(item.img, { imageOrientation: 'flipY' }).then(sheet => { item.sheet = sheet })
      }
      const waiting = seen.find(({ item }) => item.sheet && !item.photo)
      if (waiting) {
        develop(gl, waiting.item)
        gl.bindFramebuffer(gl.FRAMEBUFFER, into)
        gl.viewport(0, 0, Math.round(stage.w * stage.dpr), Math.round(stage.h * stage.dpr))
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      frame(print)
      seen.forEach(({ item, box }) => {
        if (!item.photo || box.bottom < -40 || box.top > stage.h + 40) return
        item.born = Math.min(1, item.born + t.dt * 1.5)
        const middle = (box.top + box.height / 2) / stage.h
        const dry = t.reduced ? 1 : Math.max(ease(span(.86, .44, middle)), item.el.matches(':hover, :focus-visible') ? 1 : 0)
        const now = Number(item.el.dataset.dryness ?? 0), next = now + (dry - now) * (1 - Math.exp(-t.dt * 6))
        item.el.dataset.dryness = next.toFixed(3)
        print.tex('uPhoto', 2, item.photo).tex('uPainted', 3, item.painted!.tex)
          .f('uBox', (box.left + box.width / 2 - stage.w / 2) / stage.h, 1 - middle, box.width / 2 / stage.h, box.height / 2 / stage.h)
          .f('uDry', next).f('uSeed', prints.indexOf(item) + 1).f('uOver', item.born)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      })
      gl.disable(gl.BLEND)
    },
  }
}
