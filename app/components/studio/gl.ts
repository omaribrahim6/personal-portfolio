// The few pieces of WebGL 2 the painting needs. No library.

export type GL = WebGL2RenderingContext
export type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`

/** A program that is allowed to finish compiling in the background. Nothing may be drawn with it until `ready()`. */
export class Program {
  readonly handle: WebGLProgram
  private locations = new Map<string, WebGLUniformLocation | null>()
  private linked = false
  private shaders: WebGLShader[]

  constructor(private gl: GL, fragment: string, vertex = VERTEX) {
    this.handle = gl.createProgram()!
    this.shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(this.handle, shader)
      return shader
    })
    gl.linkProgram(this.handle)
  }

  ready(parallel: { COMPLETION_STATUS_KHR: number } | null) {
    if (this.linked) return true
    if (parallel && !this.gl.getProgramParameter(this.handle, parallel.COMPLETION_STATUS_KHR)) return false
    this.finish()
    return true
  }

  private finish() {
    const { gl } = this
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = this.shaders.map(shader => gl.getShaderInfoLog(shader)).filter(Boolean).join('\n')
      throw new Error(`Shader failed: ${log || gl.getProgramInfoLog(this.handle)}`)
    }
    this.shaders.forEach(shader => gl.deleteShader(shader))
    this.linked = true
  }

  use() {
    if (!this.linked) this.finish()
    this.gl.useProgram(this.handle)
    return this
  }

  at(name: string) {
    let location = this.locations.get(name)
    if (location === undefined) this.locations.set(name, location = this.gl.getUniformLocation(this.handle, name))
    return location
  }

  f(name: string, ...v: number[]) {
    const { gl } = this, at = this.at(name)
    if (at === null) return this
    if (v.length === 1) gl.uniform1f(at, v[0])
    else if (v.length === 2) gl.uniform2f(at, v[0], v[1])
    else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2])
    else gl.uniform4f(at, v[0], v[1], v[2], v[3])
    return this
  }

  i(name: string, v: number) {
    const at = this.at(name)
    if (at !== null) this.gl.uniform1i(at, v)
    return this
  }

  list(name: string, v: Float32Array, size: 1 | 2 | 4) {
    const at = this.at(name)
    if (at === null) return this
    if (size === 1) this.gl.uniform1fv(at, v)
    else if (size === 2) this.gl.uniform2fv(at, v)
    else this.gl.uniform4fv(at, v)
    return this
  }

  tex(name: string, unit: number, texture: WebGLTexture | null) {
    const at = this.at(name)
    if (at === null) return this
    this.gl.activeTexture(this.gl.TEXTURE0 + unit)
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture)
    this.gl.uniform1i(at, unit)
    return this
  }
}

type Sampling = { wrap?: 'repeat' | 'clamp'; mips?: boolean }

function sampling(gl: GL, { wrap = 'clamp', mips = false }: Sampling) {
  const mode = wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mode)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mode)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
}

export function target(gl: GL, w: number, h: number, { half = true, ...options }: Sampling & { half?: boolean } = {}): Target {
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  sampling(gl, options)
  const fbo = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  return { tex, fbo, w, h }
}

export function release(gl: GL, t: Target | null) {
  if (!t) return
  gl.deleteFramebuffer(t.fbo)
  gl.deleteTexture(t.tex)
}

/** A picture or a drawn canvas as a texture, its rows the right way up for shaders that count from the bottom. */
export function picture(gl: GL, source: TexImageSource, options: Sampling = {}, into?: WebGLTexture) {
  const tex = into ?? gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  sampling(gl, options)
  if (options.mips) gl.generateMipmap(gl.TEXTURE_2D)
  return tex
}

/** A row or a small table of numbers a shader can look up. */
export function table(gl: GL, w: number, h: number, data: Float32Array, into?: WebGLTexture) {
  const tex = into ?? gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data)
  sampling(gl, {})
  return tex
}

/** One row of a texture, for the page to know what the shader knows. Asked for now, and read when it is needed. */
export function row(gl: GL, tex: WebGLTexture, size: number, v: number) {
  const fbo = gl.createFramebuffer(), buffer = gl.createBuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
  gl.bufferData(gl.PIXEL_PACK_BUFFER, size * 4, gl.STREAM_READ)
  gl.readPixels(0, Math.floor(v * size), size, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
  gl.deleteFramebuffer(fbo)
  return () => {
    const out = new Uint8Array(size * 4)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.deleteBuffer(buffer)
    return out
  }
}
