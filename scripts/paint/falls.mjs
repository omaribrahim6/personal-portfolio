import { passes, save } from './bake.mjs'
const N=`
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
float h2(vec2 p,int s){uvec3 u=pcg(uvec3(ivec3(ivec2(p),s)));return float(u.x)/4294967295.;}
vec3 nd(vec2 x,int s){vec2 p=floor(x),w=fract(x);vec2 u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.);
 float a=h2(p,s),b=h2(p+vec2(1,0),s),c=h2(p+vec2(0,1),s),d=h2(p+vec2(1,1),s);float k1=b-a,k2=c-a,k4=a-b-c+d;
 return vec3(-1.+2.*(a+k1*u.x+k2*u.y+k4*u.x*u.y),2.*du*vec2(k1+k4*u.y,k2+k4*u.x));}
float ridged(vec2 p,int oct){float s=0.,a=.5,w=1.;vec2 d=vec2(0);for(int i=0;i<oct;i++){vec3 n=nd(p,i+SEED);float r=1.-abs(n.x);r*=r;s+=a*r*w;w=clamp(r*1.6,0.,1.);a*=.5;p=mat2(.8,-.6,.6,.8)*p*2.03+vec2(3.1,1.7);}return s;}
float cone(vec2 p,vec2 c,float h,float s){vec2 d=p-c;d.y*=.8;return h-length(d)*s;}
float smax(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}

float bed(float z){return .10*sin(z*2.1+.6)+.05*sin(z*5.3);}               // where the stream runs
float wide(float z){float k=fract((z-.35)/.92);float pool=smoothstep(.10,.22,k)*smoothstep(1.02,.62,k);return .25-.03*z+.24*pool+.025*sin(z*9.);}
float stair(float z){float y=0.,k=0.;for(int i=0;i<4;i++){float e=.35+float(i)*.92;y+=.62*smoothstep(e-.035,e+.035,z);}return y+.05*z;}
float H(vec2 p,int oct){
 float n=ridged(p*vec2(1.7,1.5)+4.,oct)-.55;float side=abs(p.x-bed(p.y))-wide(p.y);
 float w=smoothstep(-.02,.22,side);
 float zz=p.y+(nd(p*1.7,60).x*.22+nd(p*4.3,61).x*.07)*(.25+w);
 float y=stair(zz);
 y+=w*(.10+.62*n+.30*smoothstep(.1,1.4,side));
 y+=(1.-w)*(nd(p*vec2(9.,5.),70).x*.012);
 return y;}
`
const SEED=process.argv[2]||'8'
const march=`#define SEED ${SEED}\n`+N+`
void main(){vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;
 vec3 rd=normalize(vec3(0,-.62,1.));vec3 up=normalize(vec3(0,1.,.62));
 vec3 ro=vec3(0,1.35,1.75)-rd*4.+vec3((uv.x-.5)*asp*3.05,0,0)+up*(uv.y-.5)*3.05;
 float t=0.,hit=-1.;for(int i=0;i<900;i++){vec3 p=ro+rd*t;float d=p.y-H(p.xz,8);if(d<.0008){hit=t;break;}t+=max(d*.28,.0012);if(t>9.)break;}
 if(hit<0.){o=vec4(1,0,1,1);return;}
 vec3 p=ro+rd*hit;float e=.004;float h=H(p.xz,8);
 vec3 n=normalize(vec3(h-H(p.xz+vec2(e,0),8),e,h-H(p.xz+vec2(0,e),8)));
 float e2=.03;float hb=H(p.xz,5);vec3 n2=normalize(vec3(hb-H(p.xz+vec2(e2,0),5),e2,hb-H(p.xz+vec2(0,e2),5)));
 vec3 L=normalize(vec3(-.6,.75,-.35));
 float sh=1.;float tt=.02;for(int i=0;i<60;i++){vec3 q=p+L*tt;float d=q.y-H(q.xz,5);sh=min(sh,14.*d/tt);tt+=clamp(d*.6,.012,.12);if(sh<.0||tt>2.)break;}
 float lam=dot(normalize(mix(n,n2,.4)),L);
 float lit=clamp(lam*1.1+.05,0.,1.)*mix(.4,1.,clamp(sh,0.,1.));
 float side=abs(p.x-bed(p.z))-wide(p.z)+nd(p.xz*vec2(14.,6.),80).x*.02;
 float water=smoothstep(.03,-.03,side);
 o=vec4(lit,water,clamp(p.y/3.,0.,1.),1.-n2.y);}
`
// generalised Kuwahara: turns shading into brushed facets
const kuwa=R=>`void main(){vec2 px=1./uRes,uv=gl_FragCoord.xy*px;vec4 best=vec4(0);float mv=1e9;
 for(int s=0;s<8;s++){float a0=float(s)*.7853981;vec4 m=vec4(0);float m2=0.,w=0.;
  for(int r=1;r<=${R};r+=1)for(int k=-1;k<=1;k++){float a=a0+float(k)*.27;vec4 c=texture(uPrev,uv+vec2(cos(a),sin(a))*float(r)*px*1.4);m+=c;m2+=c.r*c.r;w+=1.;}
  m/=w;float v=abs(m2/w-m.r*m.r);if(v<mv){mv=v;best=m;}}
 o=best;}`
const show=`void main(){vec4 c=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0);o=vec4(c.rgb,1.);}`
const png=await passes(1500,1200,[march,kuwa(7),kuwa(5),show])
await save(png,'public/paint/falls.webp')
