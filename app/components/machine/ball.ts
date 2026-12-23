import * as THREE from 'three'

export const MAX_WALLS = 14

/**
 * The ball is polished steel, and what makes steel look like steel is what it reflects. Rather than
 * render the room again six times a frame, the shader works out where each reflected ray lands: on
 * the painted wall behind it (whichever colour that is at that height), or on the studio in front.
 */
export function ballMaterial() {
  const uniforms = {
    uWallTop: { value: new Float32Array(MAX_WALLS) },
    uWallColour: { value: Array.from({ length: MAX_WALLS }, () => new THREE.Color()) },
    uRadius: { value: 18 },
    uTilt: { value: new THREE.Vector2() },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 world = modelMatrix * vec4(position, 1.);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */`
      uniform float uWallTop[${MAX_WALLS}]; uniform vec3 uWallColour[${MAX_WALLS}]; uniform float uRadius; uniform vec2 uTilt;
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vLocal;
      vec3 wall(float y) {
        vec3 c = uWallColour[0];
        for (int i = 1; i < ${MAX_WALLS}; i++) c = mix(c, uWallColour[i], smoothstep(-1.5, 1.5, uWallTop[i] - y));
        return c;
      }
      float panel(vec2 p, vec2 centre, vec2 size, float soft) {
        vec2 d = abs(p - centre) - size;
        return 1. - smoothstep(-soft, soft, max(d.x, d.y));
      }
      void main() {
        vec3 n = normalize(vNormal), eye = normalize(vWorld - cameraPosition), r = reflect(eye, n);
        vec3 paint = wall(vWorld.y), colour;
        // The studio: a pale ceiling, a dark floor, one big window up and to the left and a strip on the right.
        vec2 p = r.xy / max(.18, 1. + r.z) + uTilt * .12;
        float up = r.y * .5 + .5;
        vec3 studio = mix(vec3(.1, .09, .1), vec3(.86, .88, .93), smoothstep(.12, .8, up));
        studio = mix(studio, vec3(.03), smoothstep(.075, .0, abs(p.y + .16)) * .8);
        studio += panel(p, vec2(-.42, .52), vec2(.2, .26), .02) * vec3(1.5);
        studio *= 1. - .85 * panel(p, vec2(-.42, .52), vec2(.012, .3), .004) - .85 * panel(p, vec2(-.42, .5), vec2(.24, .012), .004);
        studio += panel(p, vec2(.66, .1), vec2(.035, .5), .02) * vec3(.9);
        colour = studio;
        if (r.z < 0.) {
          // Rays that only just miss the front of the room travel a long way before they meet the wall,
          // and it is dark out there. Steeper ones land close by, where the wall is lit.
          float away = length(r.xy) * vWorld.z / max(.02, -r.z);
          vec3 seen = wall(vWorld.y + r.y * vWorld.z / max(.02, -r.z));
          float lit = smoothstep(uRadius * 13., uRadius * 2.2, away);
          seen = mix(seen * seen * .16, seen * .82, lit) * mix(1., .55, smoothstep(.1, -.8, r.y));
          colour = mix(studio, seen, smoothstep(0., .12, -r.z));
        }
        // A hair of shade right at the edge, so that it never melts into a wall of its own colour.
        float rim = 1. - max(0., dot(-eye, n));
        colour = mix(colour * vec3(.95, .97, 1.), paint * paint * .2, smoothstep(.8, 1., rim) * .7);
        // An enamel band, so you can see it roll.
        float band = abs(vLocal.x), line = 1. - smoothstep(.075, .1, band);
        vec3 ink = vec3(.012, .009, .009) + studio * .12 + pow(max(0., dot(r, normalize(vec3(-.45, .6, .8)))), 40.) * .8;
        colour = mix(colour, ink, line);
        gl_FragColor = vec4(colour, 1.);
        #include <colorspace_fragment>
      }`,
  })
  return { material, uniforms }
}
