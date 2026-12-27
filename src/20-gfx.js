// ───────────────────────── 渲染管线：G-Buffer → 水墨漫画合成 → 特效 → 宣纸后期 ─────────────────────────
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.info.autoReset = false;
const scene = new THREE.Scene(), fxScene = new THREE.Scene(), shScene = new THREE.Scene(), xrScene = new THREE.Scene();
for (const s of [scene, fxScene, shScene, xrScene]) s.matrixWorldAutoUpdate = true;
const camera = new THREE.PerspectiveCamera(CFG.fov, 1, .06, 420); camera.rotation.order = 'YXZ'; scene.add(camera);
const SUN = new V3(.52, .74, -.42).normalize(), MIST = [.935, .885, .815];
const tNoise = makeNoiseTex();

// 太阳光阴影：静态场景只烘一次，角色每帧单独一张小图
const shCam = new THREE.OrthographicCamera(-52, 52, 40, -40, 1, 170); shCam.position.copy(SUN).multiplyScalar(85); shCam.lookAt(0, 0, 0); shCam.updateMatrixWorld();
const mkShadow = s => { const t = new THREE.WebGLRenderTarget(s, s, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(s, s, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; return t; };
const shS = mkShadow(TOUCH ? 2048 : 4096), shD = mkShadow(TOUCH ? 1024 : 2048);
const shMat = new M4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(shCam.projectionMatrix).multiply(shCam.matrixWorldInverse);

const G = { // 全局 uniform
  uT: { value: 0 }, tNoise: { value: tNoise }, tShS: { value: shS.depthTexture }, tShD: { value: shD.depthTexture }, uShM: { value: shMat }, uSun: { value: SUN }, uWind: { value: 1 }, tSign: { value: null }
};

const GLSL_COMMON = `
precision highp float; precision highp int; precision highp sampler2D;
uniform float uT; uniform sampler2D tNoise;
vec4 N(vec2 p){return texture(tNoise,p);} 
`;
const G_VERT = `
in vec3 aC; in vec4 aM;
${GLSL_COMMON}
uniform float uWind;
#ifdef SKIN
in vec3 aB; uniform mat4 uB[32];
#endif
#ifdef VM
uniform mat4 uVP;
#endif
#ifdef GROW
uniform float uGrow;
#endif
out vec3 vW; out vec3 vNw; out vec3 vCol; out vec4 vM; out vec3 vO; flat out float vMt;
void main(){
  vec3 p=position,n=normal; vCol=aC; vM=aM; vMt=aM.x; vO=position;
  #ifdef SKIN
  mat4 b=uB[int(aB.x)]; if(aB.z>0.) b=b*(1.-aB.z)+uB[int(aB.y)]*aB.z;
  p=(b*vec4(p,1.)).xyz; n=mat3(b)*n;
  #endif
  #ifdef GROW
  p.y=p.y*uGrow-(1.-uGrow)*.6;
  #endif
  #ifdef CRANE
  float w=abs(p.x); float fl=sin(uT*7.+modelMatrix[3].x)*.75; p.y+=(w*w*.35+w*.55)*fl*step(.12,w); p.z+=w*.12*fl;
  #endif
  vec4 w4=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n);
  if(aM.x>5.5&&aM.x<6.5){ // 叶子随风
    float k=N(w4.xz*.03+uT*.045).r-.5, q=sin(uT*2.3+w4.x*1.7+w4.y*2.1)*.5+sin(uT*3.7+w4.z*2.3)*.3;
    w4.x+=(k*.9+q*.07)*aM.w*uWind; w4.z+=(k*.5+q*.05)*aM.w*uWind; w4.y+=q*.03*aM.w;
  }
  vW=w4.xyz; vNw=n;
  #ifdef VM
  gl_Position=uVP*vec4(p,1.); gl_Position.z=gl_Position.z*.25-.75*gl_Position.w;
  #else
  gl_Position=projectionMatrix*viewMatrix*w4;
  #endif
}`;
const G_FRAG = `
${GLSL_COMMON}
uniform sampler2D tShS,tShD,tSign; uniform mat4 uShM; uniform vec3 uSun;
in vec3 vW; in vec3 vNw; in vec3 vCol; in vec4 vM; in vec3 vO; flat in float vMt;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
#ifdef CHAR
uniform vec3 uTeam,uEye,uMo,uLip,uIris,uBrow,uFt; uniform float uFlash,uDis,uId,uShield,uGold;
#endif
#ifdef VM
uniform float uVS,uHide,uGold; uniform vec3 uTeam;
#endif
float shTap(sampler2D t,vec3 q,float b){return step(q.z-b,texture(t,q.xy).r);}
float shadow(vec3 w,vec3 n){
  vec2 wob=(N(w.xz*.21+w.y*.17).rg-.5)*.13;
  vec3 q=(uShM*vec4(w+n*.05+vec3(wob.x,0.,wob.y),1.)).xyz;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.;
  float s=0.; const float e=1./4096.;
  s+=shTap(tShS,q+vec3(-e,-e,0.)*.8,.0009)+shTap(tShS,q+vec3(e,-e,0.)*.8,.0009)+shTap(tShS,q+vec3(-e,e,0.)*.8,.0009)+shTap(tShS,q+vec3(e,e,0.)*.8,.0009);
  float d=0.; const float f=1./2048.;
  d+=shTap(tShD,q+vec3(-f,0.,0.)*.7,.0011)+shTap(tShD,q+vec3(f,0.,0.)*.7,.0011)+shTap(tShD,q+vec3(0.,f,0.)*.7,.0011)+shTap(tShD,q+vec3(0.,-f,0.)*.7,.0011);
  return min(s,d)*.25;
}
vec2 oct(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return n.xy*.5+.5;}
float line(float x,float w){float f=fwidth(x); return 1.-smoothstep(w,w+f*1.5,abs(x));}
void main(){
  vec3 n=normalize(vNw), c=vCol; vec3 V=normalize(cameraPosition-vW);
  #ifdef VM
  V=normalize(-vW);
  #endif
  int m=int(vMt+.5); float glow=0., id=vM.y, lk=1., add=0.; vec3 P=vW;
  #if defined(CHAR)||defined(VM)
  P=vO*2.6;
  #endif
  vec3 an=abs(n); vec2 q=an.y>.6?P.xz:(an.x>an.z?P.zy:P.xy);
  if(m==1){ // 白墙：水渍 + 墨染
    float st=N(q*vec2(.31,.045)).r, st2=N(q*vec2(.9,.06)+.3).g;
    float low=smoothstep(1.25,.0,P.y-st*1.1+.2);
    c=mix(c,vec3(.40,.44,.46),low*.62);
    c=mix(c,vec3(.52,.55,.55),smoothstep(.56,.82,st2)*.42);
    c*=.93+.12*N(q*.11).g; add=-.16*low;
    { vec2 g=q/vec2(1.05,.46); vec2 w=fwidth(g); float r=floor(g.y); g.x+=.5*mod(r,2.)+.31*sin(r*2.7); vec2 cl=floor(g),f=fract(g)-.5; float h=fract(sin(dot(cl,vec2(12.9,78.2)))*43758.5); float e=max(smoothstep(.5-.026-w.x*1.4,.5-.016,abs(f.x)),smoothstep(.5-.05-w.y*1.4,.5-.03,abs(f.y))); e*=smoothstep(.36,.62,N(q*.23+.4).r*.6+h*.45)*smoothstep(.6,.15,max(w.x,w.y)); c*=.93+.12*h; c=mix(c,vec3(.24,.27,.30),e*.72); }
    float ck=abs(N(q*.17+.7).a-.52); c*=1.-.35*smoothstep(.012,.002,ck)*step(.62,N(q*.05).r);
  } else if(m==2){ // 黛瓦
    vec3 dx=dFdx(vW),dy=dFdy(vW); vec2 ux=dFdx(vM.zw),uy=dFdy(vM.zw);
    float v=vM.w/.34, rw=floor(v), u=vM.z/.40+.5*mod(rw,2.); vec2 fw=vec2(fwidth(vM.z/.40),fwidth(v)); float k=smoothstep(.7,.2,max(fw.x,fw.y)); vec2 f=vec2(fract(u)-.5,fract(v)); float hh=fract(sin(floor(u)*17.3+rw*41.7)*4375.5);
    float sc=f.y-(.16+.62*f.x*f.x*2.); float e=smoothstep(.09+fw.y,.0,abs(sc)); c*=mix(1.,.80+.34*hh,k); c=mix(c,vec3(.09,.11,.14),e*.62*k); c*=.80+.40*N(vM.zw*.07).r;
  } else if(m==3){ float g=N(vec2(q.x*.9,q.y*.07)).r; if(an.y>.6) g=N(vec2(P.x*.07,P.z*.9)).r; c*=.78+.4*g; c=mix(c,c*.6,smoothstep(.02,.0,abs(g-.5))*.6); }
  else if(m==4||m==13){ // 石：皴法
    float s=m==13?.045:.33; vec2 sq=q*vec2(s,s*(m==13?.35:.55)); vec4 a=N(sq), b=N(sq*2.7+.37);
    c*=.80+.38*a.g; float cr=smoothstep(.055,.0,abs(a.r-.5))*.55+smoothstep(.04,.0,abs(b.a-.62))*.35;
    c=mix(c,c*.42,cr*(.35+.65*b.g)); n=normalize(n+(vec3(a.g,b.r,a.a)-.5)*(m==13?.9:.42)); if(m==13) c=mix(c,vec3(.27,.46,.42),smoothstep(.45,.8,n.y+a.r*.4)*.75);
  } else if(m==5){ // 青石板
    vec2 g=P.xz/vec2(1.5,.95); vec2 w=fwidth(g); float r=floor(g.y); g.x+=.5*mod(r,2.)+.23*sin(r*3.1); vec2 cl=floor(g), f=fract(g)-.5; float h=fract(sin(dot(cl,vec2(12.9,78.2)))*43758.5);
    float e=max(smoothstep(.5-.018-w.x*1.4,.5-.012,abs(f.x)),smoothstep(.5-.026-w.y*1.4,.5-.018,abs(f.y)));
    vec4 a=N(P.xz*.035), b=N(P.xz*.21); c*=.88+.17*h; c*=.90+.18*b.g;
    e*=smoothstep(.22,.5,b.r+.12)*smoothstep(.55,.15,max(w.x,w.y)); c=mix(c,vec3(.17,.19,.21),e*.72);
    float wash=smoothstep(.52,.74,a.r); c=mix(c,vec3(.55,.60,.61),wash*.55); c=mix(c,vec3(.42,.53,.42),smoothstep(.62,.8,a.g)*.35);
    c=mix(c,c*.6,smoothstep(.02,.0,abs(b.a-.55))*.35*step(.5,h)); lk=1.;
  } else if(m==6){ float h=N(vW.xz*.12+vW.y*.09).g; c*=.78+.62*h; n=normalize(mix(n,vec3(0.,1.,0.),.55)); id=.5; add=.10+(h-.5)*.5; if(vM.z>.44&&vM.z<.56) c*=.8; }
  else if(m==7){ // 水：墨池
    vec2 w=vW.xz; float a=N(w*.06+vec2(uT*.012,uT*.007)).r+N(w*.13-vec2(uT*.016,-uT*.01)).g*.5; float r=fract(a*4.2); float f=fwidth(a*4.2);
    float ln=smoothstep(.10+f,.05,abs(r-.5))*smoothstep(.3,.62,N(w*.045+uT*.01).a); float fr=pow(1.-max(dot(V,vec3(0,1,0)),0.),2.);
    c=mix(c*vec3(.75,.85,.9),vec3(.34,.66,.70),fr*.6); c=mix(c,vec3(.97,.97,.92),ln*.85); c*=.8+.25*a; glow=ln*.12; lk=.9;
  } else if(m==8) glow=1.;
  else if(m==9){ vec3 r=reflect(-V,n); float h=r.y*.5+.5+(N(q*.2).r-.5)*.12; c*=.62+.95*smoothstep(.55,.62,h)*.55+.55*smoothstep(.84,.88,h); add=.25*smoothstep(.84,.88,h)-.05; }
  else if(m==10){ float g=N(vec2(P.x+P.z,P.y*.35)*.14).r; add=(g-.5)*.32; c*=.92+.16*g; }
  else if(m==12){ vec4 a=N(P.xz*.05),b=N(P.xz*.31); c*=.8+.36*a.r; c=mix(c,vec3(.34,.44,.30),smoothstep(.45,.7,a.g)*.7); c*=.88+.24*b.b; }
  else if(m==14){
    #if defined(CHAR)||defined(VM)
    c=uTeam*(.74+.42*N(vec2(P.x+P.z,P.y*.3)*.2).r); add=(N(vec2(P.x*1.3,P.y*.12)*.4).g-.5)*.5;
    #endif
  } else if(m==16){ vec4 s=texture(tSign,vM.zw); if(s.a<.42) discard; c=s.rgb/max(s.a,.01); }
  #ifdef CHAR
  else if(m==11){ // 皮肤与五官：直接在绑定姿态坐标里“画”上去，近看也锐利
    float ax=abs(vO.x), dy=vO.y-uEye.y; bool fr0=vO.z<uEye.z+.034; float bl=smoothstep(.030,.004,length(vec2(ax-.043,(dy+.033)*1.2))); c=mix(c,c*vec3(1.05,.74,.70),bl*(uFt.z<.5||(uFt.z>3.5&&uFt.z<4.5)?.55:.32)); c*=.95+.09*N(vO.xy*3.+vO.z).g;
    c=mix(c,c*vec3(.80,.66,.62),smoothstep(.020,.006,length(vec2(ax-.031,dy*1.35)))*.38);
    if(fr0){ float px=max(fwidth(vO.x),fwidth(vO.y))*.8+.0001;
      float t=clamp((ax-.011)/.046,0.,1.); float by=.0215+.0062*sin(t*2.5)-uFt.y*.030*(1.-t)*.6+(uFt.z<.5||(uFt.z>3.5&&uFt.z<4.5)?.0015:0.); float bw=uFt.x*(1.-.65*t*t)*smoothstep(-.02,.06,t); float bd=abs(dy-by)-bw; float hr=N(vec2(vO.x*22.+dy*30.,dy*9.)).b; c=mix(c,uBrow,smoothstep(px,-px,bd+(hr-.5)*.0016)*step(.0095,ax)*step(ax,.0585)*.93);
      vec2 e=vec2((ax-uEye.x)/.0185,(dy-.001)/.0100); float el=abs(length(e)-1.)*.0095; c=mix(c,vec3(.10,.06,.07),smoothstep(.0021+px,.0006,el)*smoothstep(-.35,.25,e.y)*.9);
      float mx=vO.x/uMo.x, my=vO.y-uMo.y, q=max(0.,1.-mx*mx); float up=.0072*pow(q,.7)*(1.-.22*exp(-mx*mx*18.)), lo=-.0088*pow(q,.75); float inl=smoothstep(px,-px,max(my-up,lo-my)); c=mix(c,uLip*(my>.0?.86:1.08),inl*(uFt.z<.5||(uFt.z>3.5&&uFt.z<4.5)?.92:.55)); c=mix(c,vec3(.20,.08,.08),smoothstep(.0011+px,.0002,abs(my+.0006-.0012*mx*mx))*step(abs(mx),1.05)*.85);
      if(uFt.z<.5){ float tr=max(abs(vO.x-uEye.x)-.0022*(1.-clamp((-dy-.013)/.022,0.,1.)),max(-(-dy-.013),(-dy-.035))); c=mix(c,vec3(.45,.24,.72),smoothstep(px,-px,tr)); }
      if(uFt.z>4.5){ vec2 fp=vec2(vO.x,dy-.050); float l5=length(fp), fa=atan(fp.x,fp.y), ry=l5-.0095-.0040*step(.0,cos(fa*8.))*smoothstep(.2,.9,cos(fa*8.)); c=mix(c,vec3(.93,.60,.10),smoothstep(px,-px,min(l5-.0056,max(ry,.0076-l5)))*.95); float ck=abs(dy+.020+(ax-.040)*.35)-.0014; c=mix(c,vec3(.90,.54,.10),smoothstep(px,-px,max(ck,abs(ax-.046)-.012))*.9); }
      if(uFt.z>3.5&&uFt.z<4.5){ vec2 fp=vec2(vO.x,dy-.047); float fa=atan(fp.x,fp.y), fr5=length(fp)-.0088*(.62+.38*cos(fa*5.)); c=mix(c,vec3(.93,.20,.38),smoothstep(px,-px,fr5)*step(.0016,length(fp))*.95); float el=abs(dy-.004-(ax-.044)*.55)-.0013*clamp((.070-ax)/.02,0.,1.); c=mix(c,vec3(.86,.22,.40),smoothstep(px,-px,max(el,max(.044-ax,ax-.066)))*.9); }
      if(uFt.z>2.5&&uFt.z<3.5){ float s1=abs(dy+.026+(ax-.03)*.22)-.0016, s2=abs(dy+.0335+(ax-.03)*.22)-.0013; float m2=smoothstep(px,-px,max(min(s1,s2),abs(ax-.044)-.015)); c=mix(c,vec3(.36,.78,.26),m2*.92); float dt=smoothstep(px,-px,max(ax-.0022,abs(dy-.045)-.012)); c=mix(c,vec3(.36,.78,.26),dt*.92); }
      if(uFt.z>1.5&&uFt.z<2.5){ float sc=abs(vO.x+uEye.x+.004+dy*.28)-.0016; c=mix(c,vec3(.55,.20,.16),smoothstep(px,-px,max(sc,abs(dy-.002)-.036))*.9); }
    } }
  else if(m==17){ vec2 e=vec2(abs(vO.x)-uEye.x+.0004,vO.y-uEye.y); float d=length(e), px=fwidth(d)+.0001; c=vec3(.96,.94,.90)*(1.-.35*smoothstep(-.001,.008,e.y)); c=mix(c,uIris*(.55+.8*smoothstep(.0072,.002,d)-.25*smoothstep(.0,.005,e.y)),smoothstep(px,-px,d-.0074)); c=mix(c,uIris*.25,smoothstep(.0012+px,.0004,abs(d-.0072))); c=mix(c,vec3(.03),smoothstep(px,-px,d-.0032)); c=mix(c,vec3(1.),smoothstep(px,-px,length(vec2(vO.x-sign(vO.x)*uEye.x,e.y)-vec2(-.0022,.0028))-.0016)); if(vO.z>uEye.z-.004) c*=.7; add=.25; }
  #endif
  else if(m==15){ float g=N(vec2(P.x+P.z,P.y*.6)*.55).b; c*=.72+.5*g; add=(g-.5)*.5; }
  if(dot(n,V)<-.12&&m!=5&&m!=2) n=-n;
  float ndl=dot(n,uSun), sh;
  #ifdef VM
  sh=uVS; ndl=dot(n,normalize(vec3(-.45,.8,.55)))*.8+.2;
  #else
  sh=shadow(vW,normalize(vNw));
  #endif
  float lit=smoothstep(.02,.22,ndl)*sh*lk;
  float form=.5+.5*dot(n,normalize(vec3(-.3,.75,.45)));
  float L=mix(.10+.32*form,.56+.40*clamp(ndl,0.,1.),lit)+add*mix(.5,1.,lit);
  #ifdef CHAR
  if(m==11){ c*=mix(vec3(1.34,1.10,.98),vec3(1.),lit); L+=.13*(1.-lit); }
  #endif
  #ifdef CHAR
  float fr=pow(1.-clamp(dot(normalize(vNw),V),0.,1.),2.6); fr=smoothstep(.34,.6,fr)*(m==14||m==16||m==11||m==17||(m==8&&uGold>.01)?.0:.6);
  c=mix(c,uTeam*1.05,fr*.62); glow=max(glow,fr*.35); L=max(L,fr*.7);
  c=mix(c,vec3(1.,.97,.90),uFlash*.85); L=max(L,uFlash); glow=max(glow,uFlash*.5);
  if(uGold>.01&&m==8){ c=mix(c,vec3(1.,.95,.72),uGold*.55*step(.35,c.g)); glow=1.; }
  else if(uGold>.01){ // 咸池：通体鎏金，流光自下而上扫过，身上星芒明灭
    vec3 r=reflect(-V,n); float l=dot(c,vec3(.30,.59,.11)); vec3 g=mix(vec3(.93,.50,.03),vec3(1.,.68,.08),smoothstep(.02,.30,l)); float h=r.y*.5+.5+(N(vO.xy*1.6+vO.z).r-.5)*.16;
    g=mix(g,vec3(1.,.77,.16),smoothstep(.55,.61,h)); g=mix(g,vec3(1.,.95,.62),smoothstep(.84,.89,h));
    float w=fract(vO.y*.62+vO.x*.22-uT*.95), bd=smoothstep(.085,.02,abs(w-.5)); g=mix(g,vec3(1.,.95,.62),bd*.85);
    vec2 sq=vO.xy*17.+vO.z*5., sc=floor(sq), sf=fract(sq)-.5; float hs=fract(sin(dot(sc,vec2(12.9,78.2)))*43758.5), tw=step(.70,hs)*pow(max(0.,sin(uT*(5.+4.*hs)+hs*60.)),6.); float st=smoothstep(.05,.0,abs(sf.x*sf.y)*3.2+dot(sf,sf)*.10-.012*tw)*tw; g=mix(g,vec3(1.,1.,.94),st);
    float mz=smoothstep(-.50,-.60,vO.z); g=mix(g,vec3(.52,.02,.05)*(.75+.7*smoothstep(.55,.85,h)),mz); c=mix(c,g,uGold*.96); L=mix(L,max(L*.45+.46,max(bd*.92,st)),uGold); glow=max(glow,uGold*(.17+bd*.36+st*.9)); }
  c=mix(c,uTeam*1.3+.2,uShield*(.35+.35*sin(vW.y*22.-uT*9.))); id=uId+vM.y*.028;
  if(uDis>0.){ float d=N(vO.xy*.55+vO.z*.4).r*.75+vO.y*.12; float e=d-uDis*1.15; if(e<0.) discard; if(e<.09){c=vec3(.05);L=.3;glow=0.;} }
  #endif
  #ifdef VM
  if(uGold>.01&&m!=8){ // 自己的枪：象牙白瓷釉打底，金饰更亮，圣纹沿枪身缓缓亮起，一道光从枪托扫到枪口
    float l=dot(c,vec3(.30,.59,.11)), sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); vec3 iv=mix(vec3(.72,.74,.82),vec3(.97,.985,1.03),smoothstep(.10,.75,L)), gd=mix(vec3(.84,.50,.12),vec3(1.,.84,.38),smoothstep(.25,.80,L)); float gk=smoothstep(.46,.60,l)*step(.18,sat); vec3 h=mix(iv,gd,gk);
    vec2 e=vec2(vO.z*7.5,(vO.y+abs(vO.x))*15.), ce=floor(e), fe=fract(e)-.5; float hh=fract(sin(dot(ce,vec2(12.9,78.2)))*43758.5), rn=min(abs(length(fe)-.27),max(abs(abs(fe.x)-abs(fe.y))*.75,abs(length(fe)-.13)-.13)), rl=smoothstep(.060,.022,rn)*step(.42,hh)*(.45+.55*sin(uT*2.4+hh*40.)); rl=max(rl,0.)*(1.-gk);
    float w=smoothstep(.10,.0,abs(fract(vO.z*.72+uT*.62)-.5)-.015); h=mix(h,vec3(1.,.72,.18),rl*.85); h=mix(h,vec3(1.,1.,.93),w*.55);
    float mz=smoothstep(-.44,-.56,vO.z), hv=smoothstep(.035,.0,abs(N(vec2(vO.x*4.+vO.y*3.,vO.z*2.6-uT*.5)).r-.5)); h=mix(h,mix(vec3(.46,.015,.045)*(.75+.65*smoothstep(.35,.8,L)),vec3(1.,.30,.14),hv*.8),mz); rl=max(rl*(1.-mz),hv*mz*.8); w*=1.-mz*.6; // 枪口一段深红，里面透着火纹
    c=mix(c,h,uGold*.95); L=mix(L,max(L*.80+.13,max(rl,w*.8)),uGold); glow=max(glow,uGold*(rl*.55+w*.22)); }
  if(uHide>.01){ float d=N(vO.xz*2.6+vO.y*1.7).r*.6+N(vO.zy*5.+.3).g*.4; float e=d-uHide*.47; if(e<0.) discard; c=mix(c,vec3(1.,.70,.83),uHide*.42); if(e<.035){ c=vec3(.86,.16,.40); glow=max(glow,.35*uHide); } }
  #endif
  #ifdef GROW
  { float v=N(vec2(vO.x*.35,vO.y*.16-uT*.10)).r, w2=N(vec2(vO.x*.8+3.,vO.y*.5)).a; float vein=smoothstep(.030,.0,abs(v-.5))+smoothstep(.02,.0,abs(w2-.60))*.7; float foot=smoothstep(1.5,-.1,vO.y+(v-.5)*1.4); c=mix(c,vec3(.05,.20,.36),foot*.75); c=mix(c,uWc,clamp(vein,0.,1.)*.85); glow=max(glow,clamp(vein,0.,1.)*.55); float ed=smoothstep(.12,.0,abs(vO.y-uGrow*3.6+.1)); c=mix(c,uWc,ed); glow=max(glow,ed); }
  #endif
  #ifdef FALC
  { float v=N(vO.xz*.7).r; c=mix(vec3(.05,.13,.24),vec3(.30,.74,1.),smoothstep(.42,.62,v+abs(vO.x)*.16)); glow=.35; }
  #endif
  #ifdef DRAGON
  float fr=pow(1.-clamp(abs(dot(normalize(vNw),V)),0.,1.),2.); fr=smoothstep(.40,.72,fr)*(m==10||m==15?0.:1.); c=mix(c,uTeamD,fr*.9); glow=max(glow,fr*.55); { float em=N(vec2(vO.x*.5+vO.y*.4,vO.z*.22-uT*.35)).a; float cr=smoothstep(.70,.90,em)*(m==2?1.:.35); c=mix(c,vec3(1.,.55,.12),cr); glow=max(glow,cr*.9); }
  float dd=N(vO.xy*.4+vO.z*.13).r; if(dd<uDd*1.1) discard;
  #endif
  oC=vec4(c,clamp(L,0.,1.)); oN=vec4(oct(normalize(mat3(viewMatrix)*n)),id,clamp(glow,0.,1.));
}`.replace('void main(){', `
#ifdef DRAGON
uniform vec3 uTeamD; uniform float uDd;
#endif
#ifdef GROW
uniform vec3 uWc; uniform float uGrow;
#endif
void main(){`);
function gMat(defs = {}, u = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G_VERT, fragmentShader: G_FRAG, defines: defs, side: THREE.DoubleSide, uniforms: Object.assign({}, G, u) });
}
const DEPTH_FRAG = `precision highp float; layout(location=0) out vec4 o; void main(){o=vec4(1.);}`;
const dMat = (vs, defs, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: DEPTH_FRAG, defines: defs, side: THREE.DoubleSide, uniforms: Object.assign({}, G, u), colorWrite: false });

// ───── 天空：烘焙一张 4096×1024 的水墨群山长卷 ─────
const FSQ = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), null); FSQ.frustumCulled = false;
const fsScene = new THREE.Scene(); fsScene.add(FSQ); const fsCam = new THREE.Camera();
const FS_VERT = `out vec2 vUv; void main(){vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}`;
const fsMat = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
function pass(mat, target) { FSQ.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const SKY_FRAG = `
precision highp float; in vec2 vUv; layout(location=0) out vec4 o;
float h2(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h2(i),h2(i+vec3(1,0,0)),f.x),mix(h2(i+vec3(0,1,0)),h2(i+vec3(1,1,0)),f.x),f.y),mix(mix(h2(i+vec3(0,0,1)),h2(i+vec3(1,0,1)),f.x),mix(h2(i+vec3(0,1,1)),h2(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
  float az=vUv.x*6.2831853, el=mix(-.14,1.25,vUv.y); vec2 cs=vec2(cos(az),sin(az));
  vec3 top=vec3(.33,.64,.76), mid=vec3(.80,.87,.83), hor=vec3(.985,.80,.66);
  vec3 c=mix(hor,mid,smoothstep(0.,.35,el)); c=mix(c,top,smoothstep(.18,.95,el)*.92); c=mix(c,vec3(.97,.70,.66),smoothstep(.34,.10,abs(el-.17))*.30);
  // 大写意云：淡墨晕染
  vec3 cp=vec3(cs*2.2,el*5.5); float cl=fb(cp+fb(cp*1.7)*1.1); 
  c=mix(c,vec3(.985,.965,.91),smoothstep(.46,.62,cl)*.75); c=mix(c,vec3(.50,.60,.63),smoothstep(.10,.0,abs(cl-.47))*.22*smoothstep(.1,.4,el));
  c=mix(c,vec3(.24,.44,.56),smoothstep(.60,.78,fb(cp*vec3(.8,.8,1.5)+9.))*.35*smoothstep(.25,.8,el));
  // 朱砂大日
  vec2 sd=vec2((mod(az-5.60+3.14159,6.28318)-3.14159)*cos(el*.8),el-.40); float r=length(sd); float wob=(fb(vec3(sd*14.,2.))-.5)*.022;
  float sun=smoothstep(.172,.166,r+wob); float dry=smoothstep(.30,.52,fb(vec3(sd.x*9.+sd.y*4.,sd.y*42.,1.))+.24-r*.5);
  c=mix(c,vec3(.98,.70,.45),smoothstep(.62,.12,r)*.42); c=mix(c,vec3(.87,.215,.10),sun*(.80+.2*dry)); c=mix(c,vec3(.62,.10,.05),smoothstep(.012,.0,abs(r+wob-.166))*.6);
  c=mix(c,vec3(.97,.93,.84),smoothstep(.50,.66,fb(vec3(cs*3.,el*24.)+3.))*sun*.55*smoothstep(.45,.28,el));
  // 群山，由远及近
  for(int i=0;i<7;i++){ float f=float(i), k=f/6.; vec3 s=vec3(cs*(1.6+f*.55),f*13.7);
    float t=vn(s*vec3(2.1,2.1,1.)); float tower=pow(smoothstep(.36,.92,t),1.35);
    float h=mix(.05,.012,k)+ (.42-.20*k)*tower + .10*fb(s*3.1)*(.6+tower) + .018*fb(vec3(cs*(26.+f*9.),f)) ;
    h*=mix(1.,.80,k); h-=.02+.03*k;
    float d=h-el; if(d>0.){ 
      float st=fb(vec3(cs*(20.+8.*f),el*5.+f)); float st2=fb(vec3(cs*70.,el*11.+f*3.));
      float inkA=mix(.20,.78,k)*(.55+.55*st)+ .22*smoothstep(.52,.70,st2)*k;
      vec3 tint=mix(vec3(.50,.64,.68),vec3(.13,.20,.23),k); tint=mix(tint,vec3(.16,.42,.40),smoothstep(.45,.7,st)*.55*k); tint=mix(tint,vec3(.20,.36,.52),smoothstep(.55,.4,st)*.35*k);
      float edge=smoothstep(.012,.0,d)*.30; float mist=smoothstep(.0,mix(.30,.13,k),d); 
      float a=clamp(inkA*(1.-mist*.96)+edge*(.4+.6*k),0.,1.); c=mix(mix(c,vec3(.945,.905,.825),.92*mist+.25),tint,a); }
    float mb=fb(vec3(cs*(3.+f),el*7.+f*2.)); c=mix(c,vec3(.95,.92,.85),smoothstep(.42,.70,mb)*.40*smoothstep(.34,.02,abs(el-.05-.03*(6.-f))));
  }
  c=mix(c,vec3(${MIST}),smoothstep(.055,-.035,el)); o=vec4(c,1.);
}`;
const skyRT = new THREE.WebGLRenderTarget(4096, 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping });
function bakeSky() { pass(fsMat(SKY_FRAG, {}), skyRT); }

// ───── 合成：毛笔描边 / 分阶渲染 / 网点 / 墨色晕染 / 留白雾气 ─────
const COMP_FRAG = `
${GLSL_COMMON}
in vec2 vUv; layout(location=0) out vec4 o;
uniform sampler2D tC,tN,tD,tSky; uniform vec2 uRes,uTan; uniform float uPx,uNear,uFar,uHQ; uniform mat4 uCamW; uniform vec3 uTm0,uTm1,uMist; uniform float uMenu;
float lin(float z){ float n=z*2.-1.; if(z<.25) n=(n+.75)*4.; return 2.*uNear*uFar/(uFar+uNear-n*(uFar-uNear)); }
float D(vec2 u){ return lin(texture(tD,u).r); }
vec3 dec(vec2 e){ e=e*2.-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
void main(){
  vec2 px=1./uRes, uv=vUv; float z=texture(tD,uv).r; float d=lin(z); vec2 sc=(uv*2.-1.)*uTan; vec3 rd=normalize(mat3(uCamW)*vec3(sc,-1.));
  vec3 cam=uCamW[3].xyz; vec3 W=cam+mat3(uCamW)*(vec3(sc,-1.)*d); bool vm=z<.25, sky=z>.99999;
  vec2 fc=gl_FragCoord.xy/uPx; vec4 sn=N(fc*.0021+floor(uT*5.)*.37);           // 每秒 5 次“抖线”，手绘动画的呼吸感
  vec3 sk; { float az=atan(rd.z,rd.x); if(az<0.) az+=6.2831853; float el=asin(clamp(rd.y,-1.,1.)); sk=textureLod(tSky,vec2(az/6.2831853,(el+.14)/1.39),0.).rgb; }
  vec4 g=texture(tC,uv), nn=texture(tN,uv); vec3 n=dec(nn.xy); 
  vec3 wn=vm?vec3(fc*.004,0.):W; float bn=N(wn.xz*.31+wn.y*.23).r, bf=N(wn.xz*1.3+wn.y*.9).g;
  // 描边
  float thick=vm?1.75:mix(2.05,.85,smoothstep(3.,46.,d)); if(sky) thick=1.0; thick*=uPx*(.62+.8*sn.g)*(.7+.6*bn); vec2 w=px*max(thick,.75);
  vec2 k[4]; k[0]=vec2(1,0);k[1]=vec2(0,1);k[2]=vec2(.72,.72);k[3]=vec2(.72,-.72);
  float ic=1./d, eD=0.,eN=0.,eI=0.,team=0.,nd=d; 
  for(int i=0;i<4;i++){ vec2 a=uv+k[i]*w,b=uv-k[i]*w; float da=D(a),db=D(b); eD=max(eD,abs(1./da+1./db-2.*ic)/max(ic,min(1./da,1./db))); 
    vec4 na=texture(tN,a),nb=texture(tN,b); eN=max(eN,1.-min(dot(dec(na.xy),n),dot(dec(nb.xy),n))); float ia=na.z,ib=nb.z; eI=max(eI,max(abs(ia-nn.z),abs(ib-nn.z)));
    float t=max(max(ia,ib),nn.z); if(t>.865&&min(min(ia,ib),nn.z)<.865) team=max(team,t); nd=min(nd,min(da,db)); }
  float ln=max(smoothstep(.045,.13,eD),smoothstep(.30,.62,eN)*.82*(sky?0.:1.)); if(!sky) ln=max(ln,step(.0035,eI)*.78); 
  float dry=smoothstep(.10,.42,bn*.7+bf*.35); ln*=mix(.35,1.,dry); 
  { float r2=uPx*(vm?7.:9.)*(.5+bn); float e2=0.; for(int i=0;i<4;i++){ vec2 q=k[i]*px*r2; float da=D(uv+q),db=D(uv-q); e2=max(e2,abs(1./da+1./db-2.*ic)/max(ic,min(1./da,1./db))); } ln=max(ln,smoothstep(.10,.6,e2)*(.10+.26*bf)*(sky?.55:1.)); }  // 线外洇开的淡墨
  float fade=smoothstep(26.,120.,nd); ln*=1.-.80*fade; if(!sky&&abs(nn.z-.5)<.004) ln*=.42;
  vec3 c;
  if(sky) c=sk; else {
    // 接触处积墨（廉价 AO）
    float ao=0.; if(uHQ>.5&&!vm){ float r0=clamp(.55/d/uTan.y*.5,.004,.09); float ph=bf*6.28+sn.b*2.; for(int i=0;i<7;i++){ float a=ph+float(i)*2.4; float rr=r0*(float(i)+1.)/7.; vec2 q=uv+vec2(cos(a)*uTan.y/uTan.x,sin(a))*rr; float dq=D(q); vec3 vq=vec3((q*2.-1.)*uTan*dq,-dq)-vec3(sc*d,-d); float l=length(vq); ao+=max(0.,dot(vq/l,n)-.18)*smoothstep(1.1,.15,l); } ao=smoothstep(.04,.62,ao/7.*2.1); }
    float glow=nn.w; vec3 base=g.rgb; float L=g.a+(bn-.5)*.20+(bf-.5)*.07; L-=ao*.30;
    float s=smoothstep(.465,.515,L); 
    vec3 shade=base*vec3(.56,.585,.735)+vec3(.02,.02,.05); shade=mix(shade,vec3(.085,.115,.155),.10+.22*smoothstep(.30,.08,L)); 
    c=mix(shade,base*mix(.97,1.16,smoothstep(.55,.95,L)),s);
    c*=1.-.30*smoothstep(.085,.0,abs(L-.462))*(1.-s*.7);                       // 水彩边缘积色
    c=mix(c,vec3(.10,.115,.14),ao*.62);
    // 网点（Ben-Day）与排线
    float cell=vm?6.2:5.4; mat2 rt=mat2(.7071,-.7071,.7071,.7071); vec2 h=rt*(gl_FragCoord.xy/uPx)/cell; vec2 hc=fract(h)-.5; float rad=length(hc);
    float df=smoothstep(70.,14.,d); float tone=clamp((.80-L)/.30,0.,1.)*s; float dotm=smoothstep(.06,-.06,rad-.40*sqrt(tone))*step(.02,tone); c=mix(c,shade*1.10,dotm*.13*df);
    float tl=clamp((L-.22)/.22,0.,1.)*(1.-s); float dl=smoothstep(.06,-.06,rad-.30*tl); c=mix(c,mix(c,base,.62),dl*.16*df);
    float ht=smoothstep(.20,.08,L)*(1.-s); float hl=smoothstep(.30,.42,abs(fract((gl_FragCoord.x+gl_FragCoord.y)/uPx/7.+bn*1.2)-.5)); c*=1.-.20*ht*hl*df;
    float wa=N(wn.xz*.09+wn.y*.13+.2).r, wb=N(wn.xz*.043+wn.y*.05).g;                         // 大片湿墨
    float wash=smoothstep(.44,.70,wa); c=mix(c,c*vec3(.70,.755,.82),wash*.42*(vm?.4:1.)); c*=1.-.20*smoothstep(.035,.0,abs(wa-.46));  // 水痕边线
    c=mix(c,vec3(.965,.945,.885),smoothstep(.60,.80,wb)*s*.30);                                  // 留白
    float g0=dot(c,vec3(.30,.59,.11)); float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(c,vec3(g0)*vec3(.98,1.,1.03),.12*smoothstep(.34,.08,sat)); // 低饱和处归墨色，重彩保留
    c+=base*glow*1.25;
    // 留白雾
    float mn=N(W.xz*.011+uT*.004).r; float f=1.-exp(-max(0.,d-16.)*.0115*(1.+.7*mn)); f=max(f,smoothstep(.0,1.,(1.-exp(-max(0.,d-24.)*.03))*smoothstep(5.,-1.,W.y-mn*4.)*.55)); if(vm) f=0.; f*=1.-glow*.4;
    vec3 fogc=mix(uMist,sk,smoothstep(70.,190.,d)*.75); c=mix(c,fogc,clamp(f,0.,.97));
  }
  vec3 inkc=vec3(.045,.05,.065); if(team>.93) inkc=mix(inkc,uTm1,.72); else if(team>.865) inkc=mix(inkc,uTm0,.55);
  float fogl=1.-exp(-max(0.,nd-18.)*.018); c=mix(c,mix(inkc,uMist*.62,fogl*.8),clamp(ln,0.,1.)*(.95-.5*fogl));
  o=vec4(c,1.);
}`;
const FINAL_FRAG = `
${GLSL_COMMON}
in vec2 vUv; layout(location=0) out vec4 o;
uniform sampler2D tB,tG1,tPaper; uniform vec2 uRes; uniform float uPx,uAb,uSpd,uHurt,uDead,uImp,uInk,uHeal,uVeil,uGold,uGain,uWipe; uniform vec3 uTeam;
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 S(vec2 u){return texture(tB,u).rgb;}
void main(){
  vec2 px=1./uRes, uv=vUv, ce=uv-.5; float ar=uRes.x/uRes.y; vec2 cc=ce*vec2(ar,1.); float rr=length(cc);
  uv-=ce*uSpd*.035*rr; 
  // FXAA
  vec3 m=S(uv); float lM=lu(m),lNW=lu(S(uv+px*vec2(-1,-1))),lNE=lu(S(uv+px*vec2(1,-1))),lSW=lu(S(uv+px*vec2(-1,1))),lSE=lu(S(uv+px*vec2(1,1)));
  float mn=min(lM,min(min(lNW,lNE),min(lSW,lSE))),mx=max(lM,max(max(lNW,lNE),max(lSW,lSE)));
  vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE))); float rc=1./(min(abs(dir.x),abs(dir.y))+max((lNW+lNE+lSW+lSE)*.03125,.0078)); dir=clamp(dir*rc,-6.,6.)*px;
  vec3 A=.5*(S(uv+dir*(1./3.-.5))+S(uv+dir*(2./3.-.5))), B=A*.5+.25*(S(uv-dir*.5)+S(uv+dir*.5)); float lB=lu(B); vec3 c=(lB<mn||lB>mx)?A:B;
  // 套色错位：老漫画印刷
  float ab=(uAb+.55*smoothstep(.35,1.0,rr))*uPx*1.6; if(ab>.2){ vec2 q=normalize(ce+1e-5)*px*ab; c.r=mix(c.r,S(uv+q).r,.85); c.b=mix(c.b,S(uv-q).b,.85); }
  vec3 bl=texture(tG1,uv).rgb; c+=bl*.85*uGain;
  c=c/(1.+max(0.,lu(c)-1.)*.55); c=clamp(mix(c,vec3(lu(c)),clamp((max(c.r,max(c.g,c.b))-1.)*.45,0.,.6)),0.,1.);
  // 冲刺速度线
  if(uSpd>.01){ float a=atan(cc.y,cc.x); float s=N(vec2(a*2.1,floor(uT*16.)*.13)).b*N(vec2(a*5.3,.4+floor(uT*16.)*.21)).r; float l=smoothstep(.30,.42,s)*smoothstep(.30,.85,rr+uSpd*.12); c=mix(c,vec3(.05,.06,.08),l*uSpd*.85); }
  float e=N(uv*vec2(ar,1.)*.55).r, e2=N(uv*vec2(ar,1.)*1.7).g;
  // 受伤：朱砂从纸边渗入
  float edge=smoothstep(.30,1.02,rr+(e-.5)*.5); c=mix(c,vec3(.62,.07,.04)*(.7+.6*e2),edge*uHurt*.92); c=mix(c,vec3(.35,.85,.62),edge*uHeal*.35);
  if(uVeil>.01){ float l=dot(c,vec3(.30,.59,.11)); vec3 w=mix(vec3(l),c,.38)*vec3(1.06,.93,1.0)+vec3(.05,.015,.035); c=mix(c,w,uVeil*.80); float b=N(uv*vec2(ar,1.)*.36+uT*.012).r; float g=smoothstep(.46,1.16,rr+(b-.5)*.55); c=mix(c,vec3(.98,.60,.76)*(.80+.35*b),g*uVeil*.62); c=mix(c,vec3(.42,.06,.22),smoothstep(.035,.0,abs(g-.36))*uVeil*.40); }
  // 咸池：圣光从画面上方洒下，四周一圈白金色柔光，最外缘是缓缓转动的日冕刻纹，准星附近留空
  if(uGold>.01){ float k=min(uGold,1.), bo=max(uGold-1.,0.); c=mix(c,clamp(c*vec3(1.05,1.03,.98)+vec3(.022,.020,.012),0.,1.),k*.85);
    vec2 sp=vec2((uv.x-.5)*ar,1.32-uv.y); float sa=atan(sp.x,sp.y), sh=N(vec2(sa*.62+uT*.006,.31)).r*.62+N(vec2(sa*1.9-uT*.011,.73)).g*.38; float sf=smoothstep(.50,.60,sh)*smoothstep(.22,1.05,uv.y)*smoothstep(.10,.46,rr); c=mix(c,vec3(1.,.95,.74),sf*k*(.36+.14*bo));
    float g=rr+(N(uv*vec2(ar,1.)*.7+vec2(0.,-uT*.03)).r-.5)*.16+.05*bo; c=mix(c,vec3(1.,.80,.33),smoothstep(.66,1.00,g)*k*.46); c=mix(c,vec3(1.,.975,.86),smoothstep(.86,1.12,g)*k*.72);
    float an=atan(cc.y,cc.x)/6.2831853+uT*.006, t1=fract(an*48.)-.5, i1=mod(floor(an*48.),4.), ln=i1<.5?.115:.055, rs=(rr-.905)/ln, tk=step(0.,rs)*smoothstep(.03,.0,abs(t1)-.30*(1.-rs))*step(rs,1.); float ri=smoothstep(.0050,.0015,abs(rr-.892))+smoothstep(.0035,.0010,abs(rr-.876)); c=mix(c,vec3(.93,.62,.10),clamp(tk*.9+ri,0.,1.)*k*.62); }
  if(uInk>.01){ float b=N(uv*vec2(ar,1.)*.42+.31).r*.65+e2*.35; float t=smoothstep(1.-uInk*.62,1.-uInk*.62+.035,b+rr*.22); c=mix(c,vec3(.05,.055,.075),t*.96); }
  // 阵亡：褪成纯水墨
  if(uDead>.001){ float g=lu(c); g=mix(g,smoothstep(.18,.72,g+(e2-.5)*.2),.75); vec3 bw=mix(vec3(.07,.075,.09),vec3(.95,.915,.83),g); float red=smoothstep(.12,.30,c.r-max(c.g,c.b)); bw=mix(bw,vec3(.80,.15,.08),red*.9); c=mix(c,bw,uDead); }
  if(uImp>.001){ float g=smoothstep(.36,.44,lu(c)+(e2-.5)*.12); c=mix(c,mix(vec3(.06),uTeam*1.1+.05,1.-g)*(1.-g)+vec3(.97,.94,.86)*g,uImp); }
  // 宣纸
  vec3 pa=texture(tPaper,gl_FragCoord.xy/uPx/620.).rgb; c*=mix(vec3(1.),pa*1.12,.92); c=mix(c,c*c*(3.-2.*c),.30); c=max(mix(vec3(lu(c)),c,1.26),0.);
  c*=1.-.30*smoothstep(.55,1.15,rr+(e-.5)*.18);
  if(uWipe>.001){ float w=N(uv*vec2(ar*.8,.35)*.6).r*.55+uv.x*.45; float t=smoothstep(w-.03,w+.0,uWipe*1.12-.05); c=mix(c,vec3(.055,.06,.075),t); }
  o=vec4(c,1.);
}`;
const BLUR_FRAG = `precision highp float; in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D tB; uniform vec2 uD; uniform float uTh;
void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-4;i<=4;i++){ float g=exp(-float(i*i)*.11); vec3 c=min(texture(tB,vUv+uD*float(i)).rgb,vec3(4.)); if(uTh>0.) c=max(c-uTh,0.); s+=c*g; w+=g; } o=vec4(s/w,1.); }`;

function makePaper() { // 宣纸纤维
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.fillStyle = '#efe9dc'; x.fillRect(0, 0, S, S);
  const im = x.getImageData(0, 0, S, S); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - .5) * 13; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n * .9; } x.putImageData(im, 0, 0);
  for (let i = 0; i < 520; i++) { const a = rand(TAU), l = rand(8, 46), px = rand(S), py = rand(S), dark = Math.random() < .45; x.strokeStyle = dark ? `rgba(120,100,70,${rand(.04, .16)})` : `rgba(255,255,250,${rand(.12, .4)})`; x.lineWidth = rand(.4, 1.2); for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + Math.cos(a) * l * .5 + rand(-6, 6), py + oy + Math.sin(a) * l * .5, px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}

const P = {}; // 后期状态
P.u = { ab: 0, spd: 0, hurt: 0, dead: 0, imp: 0, ink: 0, heal: 0, wipe: 0, menu: 0 };
P.scale = 1; P.hq = 1;
let rtG, rtB, rtB1, rtB2;
const matComp = fsMat(COMP_FRAG, { ...G, tC: { value: null }, tN: { value: null }, tD: { value: null }, tSky: { value: skyRT.texture }, uRes: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uPx: { value: 1 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uHQ: { value: 1 }, uCamW: { value: new M4() }, uTm0: { value: TEAM[0].v }, uTm1: { value: TEAM[1].v }, uMist: { value: new V3(...MIST) }, uMenu: { value: 0 } });
const matFinal = fsMat(FINAL_FRAG, { ...G, tB: { value: null }, tG1: { value: null }, tPaper: { value: makePaper() }, uRes: { value: new THREE.Vector2() }, uPx: { value: 1 }, uAb: { value: 0 }, uSpd: { value: 0 }, uHurt: { value: 0 }, uDead: { value: 0 }, uImp: { value: 0 }, uInk: { value: 0 }, uHeal: { value: 0 }, uVeil: { value: 0 }, uGold: { value: 0 }, uGain: { value: 1 }, uWipe: { value: 0 }, uTeam: { value: new V3(.9, .2, .1) } });
const matBlur = fsMat(BLUR_FRAG, { tB: { value: null }, uD: { value: new THREE.Vector2() }, uTh: { value: 0 } });
const fxU = { tD: { value: null }, uRes: matComp.uniforms.uRes, uNear: matComp.uniforms.uNear, uFar: matComp.uniforms.uFar };

let vw = 0, vh = 0;
function resize(force) {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (!force && w === vw && h === vh) return; vw = w; vh = h; if (!w || !h) return;
  renderer.setPixelRatio(1); const cap = Math.min(1, Math.sqrt(2560 * 1440 / (w * h * dpr * dpr))); const W = Math.max(320, Math.round(w * dpr * cap * P.scale)), H = Math.max(200, Math.round(h * dpr * cap * P.scale));
  renderer.setSize(W, H, false); for (const t of [rtG, rtB, rtB1, rtB2]) t && t.dispose();
  rtG = new THREE.WebGLRenderTarget(W, H, { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rtG.textures[1].minFilter = rtG.textures[1].magFilter = THREE.NearestFilter; rtG.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  const hf = { type: THREE.HalfFloatType, depthBuffer: false }; rtB = new THREE.WebGLRenderTarget(W, H, hf); const bw = W >> 2, bh = H >> 2; rtB1 = new THREE.WebGLRenderTarget(bw, bh, hf); rtB2 = new THREE.WebGLRenderTarget(bw, bh, hf);
  const c = matComp.uniforms; c.tC.value = rtG.textures[0]; c.tN.value = rtG.textures[1]; c.tD.value = rtG.depthTexture; fxU.tD.value = rtG.depthTexture; c.uRes.value.set(W, H); c.uPx.value = H / 1000;
  const f = matFinal.uniforms; f.tB.value = rtB.texture; f.tG1.value = rtB1.texture; f.uRes.value.set(W, H); f.uPx.value = H / 1000;
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
function bakeStaticShadow() { renderer.setRenderTarget(shS); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(staticShadowScene, shCam); }
const staticShadowScene = new THREE.Scene();
function renderFrame() {
  if (window.TESTING === 2) return;
  camera.updateMatrixWorld();
  renderer.setRenderTarget(shD); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(shScene, shCam);
  renderer.setRenderTarget(rtG); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
  const c = matComp.uniforms, t = Math.tan(camera.fov * Math.PI / 360); c.uTan.value.set(t * camera.aspect, t); c.uCamW.value.copy(camera.matrixWorld); c.uHQ.value = P.hq;
  pass(matComp, rtB); renderer.render(xrScene, camera); renderer.render(fxScene, camera);
  const b = matBlur.uniforms; b.tB.value = rtB.texture; b.uTh.value = .98; b.uD.value.set(2 / rtB1.width * .7, 0); pass(matBlur, rtB2); b.uTh.value = 0; b.tB.value = rtB2.texture; b.uD.value.set(0, 1.3 / rtB1.height); pass(matBlur, rtB1); b.tB.value = rtB1.texture; b.uD.value.set(1.6 / rtB1.width, 0); pass(matBlur, rtB2); b.tB.value = rtB2.texture; b.uD.value.set(0, 2.4 / rtB1.height); pass(matBlur, rtB1);
  const f = matFinal.uniforms, u = P.u; f.uAb.value = u.ab; f.uSpd.value = u.spd; f.uHurt.value = u.hurt; f.uDead.value = u.dead; f.uImp.value = u.imp; f.uInk.value = u.ink; f.uHeal.value = u.heal; f.uVeil.value = u.veil || 0; f.uGold.value = u.gold || 0; f.uWipe.value = u.wipe;
  pass(matFinal, null); VEIL.draw();
}
