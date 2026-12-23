// Draws the masks the paintings are made from, in a browser, and writes them to public/paint/.
//
//   npm install --no-save playwright-core
//   CHROME=/path/to/chrome node scripts/paint/peak.mjs 8
//   CHROME=/path/to/chrome node scripts/paint/falls.mjs 8
//   CHROME=/path/to/chrome node scripts/paint/trees.mjs
//
// They are masks, not pictures: red, green and blue each hold one thing (light, land, height) and the scenes in
// app/components/studio/scenes/ decide what to paint with them.
import { chromium } from 'playwright-core'
import sharp from 'sharp'
const args=['--use-angle=gl-egl','--ignore-gpu-blocklist','--force-color-profile=srgb']
export const launch=()=>chromium.launch({executablePath:process.env.CHROME,args})
export const save=(png,file)=>sharp(png).webp({quality:86}).toFile(file)
// run a chain of fragment shaders; each pass reads uPrev; returns PNG buffer of last
export async function passes(w,h,frags){
  const b=await launch(); const p=await b.newPage()
  p.on('console',m=>console.log('page:',m.text()))
  const url=await p.evaluate(async({w,h,frags})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h
    const g=c.getContext('webgl2',{preserveDrawingBuffer:true,premultipliedAlpha:false,alpha:true});g.getExtension('EXT_color_buffer_float');g.getExtension('OES_texture_float_linear')
    const vs='#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}'
    const mk=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o}
    const tex=()=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA16F,w,h,0,g.RGBA,g.HALF_FLOAT,null);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);return{t,f}}
    let prev=null
    for(let i=0;i<frags.length;i++){
      const pr=g.createProgram();g.attachShader(pr,mk(g.VERTEX_SHADER,vs));g.attachShader(pr,mk(g.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;precision highp int;uniform sampler2D uPrev;uniform vec2 uRes;out vec4 o;\n'+frags[i]));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(pr));g.useProgram(pr)
      const last=i===frags.length-1;const t=last?null:tex()
      g.bindFramebuffer(g.FRAMEBUFFER,last?null:t.f);if(prev){g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,prev.t)}
      g.uniform2f(g.getUniformLocation(pr,'uRes'),w,h);g.viewport(0,0,w,h)
      // tiles, so a heavy pass does not trip the watchdog
      g.enable(g.SCISSOR_TEST);const T=256;for(let y=0;y<h;y+=T)for(let x=0;x<w;x+=T){g.scissor(x,y,T,T);g.drawArrays(g.TRIANGLES,0,3);g.finish()}g.disable(g.SCISSOR_TEST)
      prev=t}
    return c.toDataURL('image/png')
  },{w,h,frags})
  await b.close(); return Buffer.from(url.split(',')[1],'base64')
}
