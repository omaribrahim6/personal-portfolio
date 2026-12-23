import { launch, save } from './bake.mjs'
// red: foliage, as the order the dabs were laid in. green: how dark the second wash is. blue: wood.
const b=await launch(); const p=await b.newPage(); p.on('console',m=>console.log(m.text())); p.on('pageerror',e=>console.log(e))
const out=await p.evaluate(()=>{
  const W=512,H=1024
  const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  const canvas=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#000';x.fillRect(0,0,W,H);x.lineCap='round';x.lineJoin='round';return x}
  const g=v=>{const k=Math.round(255*Math.max(0,Math.min(1,v)));return `rgb(${k},${k},${k})`}
  // one press of a round brush: fat where it lands, thin where it leaves
  function dab(x,ax,ay,bx,by,w,v,bend=0){const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,mx=(ax+bx)/2+nx*bend,my=(ay+by)/2+ny*bend
    x.fillStyle=g(v);x.beginPath();x.moveTo(ax-nx*w*.35,ay-ny*w*.35);x.quadraticCurveTo(mx-nx*w,my-ny*w,bx,by);x.quadraticCurveTo(mx+nx*w,my+ny*w,ax+nx*w*.35,ay+ny*w*.35);x.closePath();x.fill()}
  function branch(x,ax,ay,bx,by,w0,w1,v,bend=0){const n=18;let px=ax,py=ay;x.strokeStyle=g(v);const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy)||1
    for(let i=1;i<=n;i++){const t=i/n,k=Math.sin(t*Math.PI)*bend,qx=ax+dx*t-dy/l*k,qy=ay+dy*t+dx/l*k;x.lineWidth=w0+(w1-w0)*t;x.beginPath();x.moveTo(px,py);x.lineTo(qx,qy);x.stroke();px=qx;py=qy}}
  function spruce(seed,{fat=.40,gap=.2,lean=0,top=26}){const r=rng(seed),L=canvas(),T=canvas(),B=canvas(),cx=W/2,base=H-34
    branch(B,cx,base+6,cx+lean,top+30,15,2,.95)
    const rows=46
    for(let i=0;i<rows;i++){const t=(i+r()*.6)/rows,y=top+8+Math.pow(t,1.08)*(base-top-90),x0=cx+lean*(1-t)
      const reach=W*fat*Math.pow(t,.82)*(.72+.42*r())*(i%4===0?1.16:.92)+5
      for(const s of[-1,1]){ if(t>.12&&r()<gap*.42)continue
        const n=2+Math.floor(t*7)
        for(let k=0;k<n;k++){const a=k/n,ax=x0+s*reach*a*.82,ay=y+reach*(.20*a+.10*a*a)+(r()-.5)*10,len=(reach/n)*(1.35+r()*.9)+7
          const bx=ax+s*len,by=ay+len*(.20+r()*.42)+4,w=(7+9*t)*(1-a*.45)*(.7+r()*.7)
          const v=1-(.12+.55*t+.2*r())*.75
          dab(L,ax,ay,bx,by,w,v,s*(4+r()*8))
          if(r()<.60-.2*a+(s>0?.16:-.12))dab(T,ax,ay+w*.55,bx-s*len*.28,by+w*.4,w*.62,.55+.45*r(),s*4)}}
      dab(L,x0-6-10*t,y,x0+8+10*t,y+12,7+9*t,1-.6*t,0)
      if(t>.08)dab(T,x0-3-9*t,y+6,x0+6+12*t,y+16,5+9*t,.8,0)}
    dab(L,cx+lean,top-16,cx+lean+1,top+34,4,1,0)
    return[L,T,B]}
  function crown(L,T,r,cx,cy,rx,ry,n,size,v0=0){for(let i=0;i<n;i++){const a=r()*6.283,q=Math.sqrt(r()),x=cx+Math.cos(a)*rx*q,y=cy+Math.sin(a)*ry*q,w=size*(.5+r()*.9),an=r()*6.283,l=w*(1+r()*1.3)
      dab(L,x-Math.cos(an)*l/2,y-Math.sin(an)*l/2,x+Math.cos(an)*l/2,y+Math.sin(an)*l/2,w*.62,.12+.86*r()+v0,(r()-.5)*w*.4)
      if(r()<.40*(.6+.8*(Math.cos(a)*.4+Math.sin(a)*.6)*q+.25))dab(T,x+3,y+w*.2,x+Math.cos(an)*l*.45,y+w*.35+Math.sin(an)*l*.3,w*.42,.5+.5*r(),0)}}
  function birch(seed,trunks){const r=rng(seed),L=canvas(),T=canvas(),B=canvas(),base=H-26
    for(const[x0,lean,w,top]of trunks){
      // wood 0.5 is bark left white, 1 is dark
      branch(B,x0,base,x0+lean,top,w,w*.16,.5,lean*.12)
      const at=t=>{const dx=lean,dy=top-base,l=Math.hypot(dx,dy),k=Math.sin(t*Math.PI)*lean*.12;return[x0+dx*t-dy/l*k,base+dy*t+dx/l*k,w+(w*.16-w)*t]}
      for(let i=0;i<13;i++){const t=.30+.66*i/13+r()*.02,[x,y,ww]=at(t),s=i%2?1:-1,len=(120+80*r())*(1.12-t)
        const bx=x+s*len*.8,by=y-len*(.62+.4*r());branch(B,x,y,bx,by,ww*.42,1.2,.98,s*10)
        for(let k=0;k<3;k++){const q=.45+.5*r();branch(B,x+(bx-x)*q,y+(by-y)*q,x+(bx-x)*q+s*(18+30*r()),y+(by-y)*q+(-20+44*r()),2.4,.8,.95,s*6)}
        crown(L,T,r,bx-s*len*.12,by+len*.10,len*.50+16,len*.42+18,34,13)}
      for(let i=0;i<34;i++){const t=.01+.93*r(),[x,y,ww]=at(t),s=r()<.6?1:-1,l=ww*(.25+.5*r());dab(B,x+s*ww*.48,y,x+s*(ww*.48-l),y+(r()-.5)*3,(1.6+3.6*r())*(1.2-t),1,0)}
      // the shaded side of the trunk
      for(let i=0;i<30;i++){const[x,y,ww]=at(i/30);T.fillStyle=g(.62);T.fillRect(x+ww*.14,y-34,ww*.36,38)}}
    return[L,T,B]}
  function maple(seed){const r=rng(seed),L=canvas(),T=canvas(),B=canvas(),base=H-26,cx=W/2
    branch(B,cx-4,base,cx,560,30,19,1,-6)
    const limbs=[[-1,150,300],[1,160,270],[-1,96,170],[1,92,190],[-1,30,90],[1,36,110],[-1,180,430],[1,186,420]]
    for(const[s,dx,y]of limbs){const y0=600-Math.max(0,(430-y))*.32,ex=cx+s*dx,ey=y+60;branch(B,cx,y0,ex,ey,12,2.4,1,s*-26)
      for(let k=0;k<6;k++){const q=.35+.6*r(),x=cx+(ex-cx)*q,yy=y0+(ey-y0)*q;branch(B,x,yy,x+(r()-.35)*s*90,yy-30-70*r(),3.4,.9,.98,s*8)}
      crown(L,T,r,ex*.92+cx*.08,ey-26,86,72,120,17)}
    crown(L,T,r,cx,330,150,150,230,18);crown(L,T,r,cx,200,110,90,110,16)
    return[L,T,B]}
  function bare(seed){const r=rng(seed),L=canvas(),T=canvas(),B=canvas(),base=H-26
    const grow=(x,y,a,l,w,d)=>{const bx=x+Math.cos(a)*l,by=y+Math.sin(a)*l;branch(B,x,y,bx,by,w,w*.62,1,(r()-.5)*l*.22);if(d>0){const n=d>3?2:2+(r()<.45?1:0);for(let i=0;i<n;i++)grow(bx,by,a+(i-(n-1)/2)*(.50+.26*r())+(r()-.5)*.3-(a+1.5708)*.22,l*(.70+.16*r()),w*.60,d-1)}else crown(L,T,r,bx,by,30,26,9,12)}
    grow(W/2-6,base,-1.60,196,22,6);return[L,T,B]}
  const pack=(list,cols)=>{const c=document.createElement('canvas');c.width=W*cols;c.height=H*Math.ceil(list.length/cols);const x=c.getContext('2d')
    list.forEach((ch,i)=>{const d=ch.map(q=>{const t=document.createElement('canvas');t.width=W;t.height=H;const z=t.getContext('2d',{willReadFrequently:true});z.filter='blur(1.1px)';z.drawImage(q.canvas,0,0);return z.getImageData(0,0,W,H).data}),im=x.createImageData(W,H)
      for(let k=0;k<W*H;k++){im.data[k*4]=d[0][k*4];im.data[k*4+1]=d[1][k*4];im.data[k*4+2]=d[2][k*4];im.data[k*4+3]=255}x.putImageData(im,(i%cols)*W,Math.floor(i/cols)*H)});return c.toDataURL()}
  return{conifers:pack([spruce(5,{fat:.40}),spruce(19,{fat:.31,lean:10,top:18}),spruce(33,{fat:.46,gap:.32,top:44}),spruce(47,{fat:.27,gap:.38,lean:-12,top:22})],4),
    broadleaf:pack([birch(8,[[222,-30,30,70],[318,54,22,190]]),birch(21,[[256,22,34,54]]),maple(4),bare(12)],4)}})
for(const[k,v]of Object.entries(out))await save(Buffer.from(v.split(',')[1],'base64'),`public/paint/${k}.webp`)
await b.close()
