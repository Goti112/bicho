const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes, uAnchor; uniform vec3 uCam; uniform float uT;
`;
export const VERT_FULL = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }`;

const NOISE = `
float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(hash(i),hash(i+1.),f); }
float noise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return .5*noise2(p)+.27*noise2(p*2.03+7.)+.14*noise2(p*4.1+3.)+.07*noise2(p*8.2); }
float ridge(float x){ return .55*noise(x)+.28*noise(x*2.1+5.)+.12*noise(x*4.7+9.)+.05*noise(x*11.); }
`;

export const FRAG_BACK = HEAD + `
uniform int uWorld; uniform bool uSolid; uniform highp sampler2D uTable; uniform bool uHilly;
uniform vec3 uTop, uMid, uDeep, uRim, uSoil, uLamp, uLampColor; // uLamp: x, altura sobre el suelo, intensidad
out vec4 o;
${NOISE}
float ground(float x){ if(!uHilly) return 0.; float u=clamp((x+30.)/.05,0.,3799.); int i=int(u);
  return mix(texelFetch(uTable,ivec2(i,0),0).r, texelFetch(uTable,ivec2(i+1,0),0).r, u-float(i)); }
void main(){
  vec2 px=vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y), uv=px/uRes, w=(px-uAnchor)/uCam.z+uCam.xy;
  float asp=uRes.x/uRes.y; vec2 q=vec2(uv.x*asp,uv.y);
  float unit=uCam.z/uRes.y;                         // metros → fracción de pantalla
  vec3 c=mix(uTop,uMid,smoothstep(0.,.55,uv.y)); c=mix(c,uDeep,smoothstep(.45,1.1,uv.y));
  float drift=uCam.x*unit;

  if(uWorld==3){                                    // luna: estrellas y la Tierra
    vec2 g=q*46.+vec2(drift*.6,0.), id=floor(g); float h=hash2(id);
    vec2 f=fract(g)-.5-.35*(vec2(hash2(id+3.),hash2(id+9.))*2.-1.);
    c+=step(.72,h)*smoothstep(.09*h,0.,length(f))*(.5+.5*sin(uT*(1.+h*2.)+h*40.))*vec3(.85,.9,1.);
    vec2 e=q-vec2(asp*.76-drift*.004,mix(.3,.24,min(1.,asp))); float R=.125*min(1.,asp*1.25), r=length(e);
    if(r<R){ vec3 n=vec3(e/R,sqrt(max(0.,1.-r*r/R/R))); float lit=smoothstep(-.15,.7,dot(n,normalize(vec3(-.7,-.45,.5))));
      float land=smoothstep(.5,.56,fbm(n.xy*2.6+vec2(uT*.012+4.,1.))), cl=smoothstep(.52,.75,fbm(n.xy*3.4+vec2(uT*.03,8.)));
      vec3 p=mix(vec3(.05,.24,.62),vec3(.16,.42,.24),land); p=mix(p,vec3(.95),cl*.85);
      c=mix(c,p*lit*1.15+vec3(.1,.3,.7)*pow(1.-n.z,3.)*lit*1.6,smoothstep(R,R-.003,r)); }
    c+=vec3(.12,.3,.75)*exp(-max(0.,r-R)*26.)*.45;
  } else {                                          // rayos desde la superficie
    float a=(q.x-.5*asp-(uWorld==1?.5:0.))/(q.y+.55), s=0.;
    s+=noise(a*7.+uT*.07+drift*.03)*noise(a*17.-uT*.11+drift*.05);
    c+=uRim*s*s*pow(max(0.,1.-uv.y*1.15),1.6)*(uWorld==2?.35:.75);
    if(uWorld==2) for(int i=0;i<3;i++){             // aurora
      float fi=float(i), y=.13+.075*fi+.07*sin(q.x*(1.7+fi*.6)+uT*.16+fi*2.+drift*.02)+.03*sin(q.x*5.-uT*.23+fi);
      float d=uv.y-y, v=d<0.?exp(d*11.):exp(-d*90.);
      c+=mix(vec3(.15,1.,.62),vec3(.6,.3,1.),clamp(-d*6.+fi*.22,0.,1.))*v*(.35+.65*noise(q.x*13.+uT*.35+fi*7.))*.34; }
  }

  // planos del fondo, de lejos a cerca
  if(uSolid) for(int i=0;i<4;i++){
    float z=float(i)/3., p=mix(.08,.5,z), x=(q.x+drift*p)*mix(1.5,2.6,z)+float(i)*17.;
    float gy=(uAnchor.y+(ground(uCam.x)-uCam.y)*uCam.z)/uRes.y, h;
    if(uWorld==1) h=.10+.42*(1.-abs(2.*ridge(x*1.1)-1.))*mix(1.,.45,z);
    else if(uWorld==2){ float t=x*1.2; h=.05+.52*(.5-abs(fract(t)-.5))*(.3+.7*hash(floor(t)))+.16*(.5-abs(fract(t*2.3+.3)-.5)); h*=mix(1.15,.6,z); }
    else h=.05+.3*ridge(x)*mix(1.,.5,z);
    float top=gy-h, k=smoothstep(-.0022,.0022,uv.y-top);
    vec3 l=mix(mix(uMid,uTop,.35),uDeep,mix(.12,.62,z)); l+=uRim*exp(-max(0.,uv.y-top)*mix(60.,34.,z))*mix(.10,.05,z);
    if(uWorld==3){ vec2 g=vec2(x*5.,uv.y*26.), id=floor(g); l*=.82+.3*fbm(vec2(x*8.,uv.y*30.)); }
    c=mix(c,l,k*mix(.75,.96,z));
    if(uWorld==0||uWorld==1){                       // algas mecidas
      float kx=x*mix(9.,7.,z), id=floor(kx), H=hash(id+float(i)*31.);
      if(H>.55){ float t=clamp((gy-.02-uv.y)/(.07+.17*H),0.,1.), sw=(.18+.2*t)*sin(uT*.7+id+t*3.)*t;
        float d=abs(fract(kx)-.5-sw)-.13*(1.-t)*(.65+.35*sin(t*26.+id)); c=mix(c,l*.7+uRim*.035,smoothstep(.05,-.05,d)*step(uv.y,gy)*step(.001,1.-t)); } }
  }

  // motas flotando
  for(int i=0;i<3;i++){ float z=.35+.3*float(i); vec2 g=(q+vec2(drift*z,0.))*mix(15.,7.,z);
    g.y+=uT*(uWorld==2?-.32:uWorld==3?0.:.1)*(1.+z); g.x+=.25*sin(uT*.3+g.y*.7); vec2 id=floor(g); float h=hash2(id+float(i)*13.);
    vec2 f=fract(g)-.5-.3*(vec2(hash2(id+1.),hash2(id+5.))*2.-1.);
    if(uWorld!=3) c+=step(.55,h)*smoothstep(.055*z,0.,length(f))*mix(uRim,vec3(1.),uWorld==2?.8:.25)*(.25+.3*sin(uT*1.3+h*50.))*z; }

  if(uSolid){
    float gy=ground(w.x), sl=(ground(w.x+.04)-ground(w.x-.04))/.08, d=(w.y-gy)/sqrt(1.+sl*sl), a=smoothstep(-.7/uCam.z,.7/uCam.z,d);
    if(d<0.) c+=uRim*exp(d*9.)*.055;
    d=max(d,0.); // por encima del suelo las exponenciales se irían a infinito
    vec3 s=mix(uSoil,uDeep*.55,1.-exp(-max(0.,d)*1.5));
    float tex=fbm(w*vec2(2.2,5.)+3.);
    if(uWorld==2){ float crack=smoothstep(.035,0.,abs(fbm(w*vec2(1.1,2.4))-.47)); s+=vec3(.5,.85,1.)*(crack*.35*exp(-d*1.6)+.16*pow(tex,2.)*exp(-d*2.)); }
    else if(uWorld==3){ s*=.72+.6*tex; float cx=floor(w.x/2.3), ch=hash(cx+4.); vec2 k=vec2(fract(w.x/2.3)*2.3-1.15,(d-.16-.16*ch)*3.2);
      float rr=length(k)-.22-.42*ch; if(ch>.35) s*=mix(1.,.6,smoothstep(.05,-.05,rr)); if(ch>.35) s+=vec3(.5)*smoothstep(.05,0.,abs(rr))*.16; }
    else { s*=.78+.5*tex; float ca=pow(1.-abs(2.*noise2(vec2(w.x*2.6+uT*.35,d*5.-uT*.2))-1.),6.)*pow(1.-abs(2.*noise2(vec2(w.x*3.7-uT*.3,d*6.+9.))-1.),2.);
      s+=uRim*ca*.5*exp(-d*2.4); }
    s+=uRim*(smoothstep(1.6/uCam.z,0.,abs(d-1./uCam.z))*.55+exp(-d*13.)*.16);
    float lx=w.x-uLamp.x, near=1./(1.+uLamp.y*2.2);
    s*=1.-uLamp.z*.6*near*exp(-lx*lx*5.)*exp(-d*9.);                         // sombra de contacto
    s+=uLampColor*uLamp.z*exp(-lx*lx*.75)*exp(-d*2.6)*(.12+.3*near)*(.7+.6*tex)*(uWorld==2?.35:1.); // y su propia luz
    c=mix(c,s,a);
  }
  o=vec4(max(c,0.),1.);
}`;

// Segmentos redondeados por lotes: clones, burbujas, trazos del dibujo.
export const VERT_CAP = HEAD + `
layout(location=0) in vec4 iSeg; layout(location=1) in vec2 iShape; layout(location=2) in vec4 iColor;
out vec2 vP; flat out vec4 vSeg; flat out vec2 vShape; flat out vec4 vColor;
void main(){
  vec2 k=vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1., a=iSeg.xy, b=iSeg.zw, d=b-a; float L=length(d), r=iShape.x+1.5/uCam.z;
  vec2 u=L>1e-5?d/L:vec2(1,0), p=(a+b)*.5+u*k.x*(L*.5+r)+vec2(-u.y,u.x)*k.y*r;
  vP=p; vSeg=iSeg; vShape=iShape; vColor=iColor; vec2 s=((p-uCam.xy)*uCam.z+uAnchor)/uRes*2.-1.; gl_Position=vec4(s.x,-s.y,0.,1.);
}`;
export const FRAG_CAP = HEAD + `
in vec2 vP; flat in vec4 vSeg; flat in vec2 vShape; flat in vec4 vColor; out vec4 o;
void main(){ vec2 a=vP-vSeg.xy, b=vSeg.zw-vSeg.xy; float d=length(a-b*clamp(dot(a,b)/max(dot(b,b),1e-8),0.,1.))-vShape.x, e=1./uCam.z;
  float hard=smoothstep(e,-e,d), soft=clamp(-d/vShape.x,0.,1.); o=vColor*vColor.a*mix(hard,soft*soft,vShape.y); o.a=0.; }`;

export const VERT_BODY = HEAD + `
uniform vec4 uBox; out vec2 vP;
void main(){ vec2 k=vec2(gl_VertexID&1, gl_VertexID>>1); vP=mix(uBox.xy,uBox.zw,k); vec2 s=((vP-uCam.xy)*uCam.z+uAnchor)/uRes*2.-1.; gl_Position=vec4(s.x,-s.y,0.,1.); }`;
export const MAX_CAPS = 40, MAX_POLY = 120, MAX_JOINTS = 16;
export const FRAG_BODY = HEAD + `
in vec2 vP; out vec4 o;
uniform vec4 uCap[${MAX_CAPS}]; uniform vec2 uCapR[${MAX_CAPS}]; uniform int uCaps;
uniform vec2 uPoly[${MAX_POLY}]; uniform ivec2 uLoop[3]; uniform int uLoops;
uniform vec3 uJoint[${MAX_JOINTS}]; uniform int uJoints;
uniform vec3 uHeart, uEye, uFace; uniform vec4 uLook;   // uHeart: x,y,tamaño  uEye: x,y,radio  uFace: parpadeo, pena, boca
uniform vec3 uFlesh, uEdge, uWarm; uniform float uAlpha, uSeed; uniform vec4 uTrunk; // uTrunk: centro y giro (cos, sen) del cuerpo
${NOISE}
vec3 blend(vec3 a, vec3 b, float k){ float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.); vec3 m=mix(b,a,h); m.x-=k*h*(1.-h); return m; }
vec3 cap(vec2 p, vec4 s, vec2 r){ vec2 a=p-s.xy, b=s.zw-s.xy; float h=clamp(dot(a,b)/max(dot(b,b),1e-8),0.,1.); vec2 v=a-b*h; float l=length(v);
  return vec3(l-mix(r.x,r.y,h), v/max(l,1e-5)); }
vec3 poly(vec2 p, ivec2 L){ float best=1e9, s=1.; vec2 bv=vec2(0,1e-6); float turn=0.; vec2 vj=uPoly[L.x+L.y-1];
  for(int i=0;i<L.y;i++){ vec2 vi=uPoly[L.x+i], e=vj-vi, w=p-vi, b=w-e*clamp(dot(w,e)/max(dot(e,e),1e-8),0.,1.); float d=dot(b,b), l=sqrt(d); best=min(best,d); bv+=vec2(-e.y,e.x)*exp(-l*16.); turn+=(vj.x-p.x)*(vi.y-p.y)-(vj.y-p.y)*(vi.x-p.x);
    bvec3 c=bvec3(p.y>=vi.y,p.y<vj.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; vj=vi; }
  float d=sqrt(best); return vec3(s*d-.045, sign(turn)*bv/max(length(bv),1e-9)); }
float oval(vec2 p, vec2 r){ float k=length(p/r); return k*(k-1.)/max(length(p/(r*r)),1e-4); }
void main(){
  float e=1./uCam.z; vec3 f=vec3(1e3,0,0); float body=1e3;
  for(int i=0;i<uLoops;i++) f=blend(f,poly(vP,uLoop[i]),.05);
  body=f.x;
  for(int i=0;i<uCaps;i++) f=blend(f,cap(vP,uCap[i],uCapR[i]),.04);
  float d=f.x, inA=smoothstep(e,-e,d);
  vec3 glow=uEdge*exp(-max(d,0.)*15.)*.28; 
  if(d>.45) discard;
  float t=clamp(-d/(.05+.13*smoothstep(-.01,-.09,body)),0.,1.), h=sqrt(max(0.,1.-(1.-t)*(1.-t))); vec3 n=normalize(vec3(f.yz*(1.-t)*1.05,h+.08));
  float fres=pow(1.-n.z,2.2), dif=.5+.5*dot(n,normalize(vec3(-.35,-.8,.5)));
  vec3 c=uFlesh*(.35+.95*dif*dif);
  if(uLoops>0){ vec2 v=vP-uTrunk.xy, k=vec2(v.x*uTrunk.z+v.y*uTrunk.w,-v.x*uTrunk.w+v.y*uTrunk.z);       // manchas pegadas a la piel
    vec2 g=k*7.+uSeed, id=floor(g); float sp=0.;
    for(int i=0;i<4;i++){ vec2 q=id+vec2(i&1,i>>1)*sign(fract(g)-.5); float z=hash2(q); sp=max(sp,step(.42,z)*smoothstep(.04,-.04,length((g-q-.5-.3*(vec2(hash2(q+3.),hash2(q+8.))-.5))*vec2(.85,1.1))-.16-.2*z)); }
    c*=1.-.38*sp*smoothstep(-.03,-.075,body)*smoothstep(.12,-.06,k.y); }
  c+=uEdge*(fres*.8+.05*t);                                                   // piel translúcida
  c+=uFlesh*uEdge*smoothstep(.2,1.,n.y)*.5;                                     // luz que rebota del suelo
  vec2 hv=vP-uHeart.xy; float beat=1.+.16*pow(.5+.5*sin(uT*5.2),6.);
  if(uHeart.z>0.) c+=uWarm*exp(-dot(hv,hv)/(uHeart.z*uHeart.z*beat*beat*.075))*.62;
  for(int i=0;i<uJoints;i++){ vec2 j=vP-uJoint[i].xy; c+=uWarm*exp(-dot(j,j)*900.)*(.12+.95*uJoint[i].z); } // músculos en marcha
  vec3 hv3=normalize(vec3(-.35,-.8,.5)+vec3(0,0,1)); c+=vec3(1.)*pow(max(dot(n,hv3),0.),60.)*.75;            // brillo húmedo
  if(uEye.z>0.){
    for(int s=-1;s<=1;s+=2){
      vec2 p=vP-uEye.xy-vec2(float(s)*uEye.z*.92,0.); vec2 R=vec2(uEye.z*.84,uEye.z*max(.13,uFace.x)); float w=oval(p,R);
      c*=mix(1.,.55,smoothstep(uEye.z*.3,0.,w)*step(0.,w)*.7);
      vec3 ey=mix(vec3(.80,.90,.95),vec3(1.12),smoothstep(-R.y,R.y*.2,-p.y+R.y*.3)); vec2 pu=p-uLook.xy*uEye.z*.34; float pr=length(pu)-uEye.z*.47;
      ey=mix(ey,vec3(.02,.04,.07),smoothstep(e,-e,pr)); ey+=vec3(1.2)*smoothstep(e,-e,length(pu-vec2(-.15,-.19)*uEye.z)-uEye.z*.13);
      float lid=p.y+uEye.z*(1.02-.85*uFace.y)-float(s)*p.x*.55*uFace.y; ey=mix(uFlesh*.9,ey,smoothstep(-e,e,lid));
      ey=mix(vec3(.03,.06,.08),ey,smoothstep(.1,.4,uFace.x)); c=mix(c,ey,smoothstep(e,-e,w)); }
    vec2 m=vP-uEye.xy-vec2(uEye.z*.18,uEye.z*1.42); float o1=uFace.z, bend=mix(1.,-1.,uFace.y); m.y+=bend*m.x*m.x*1.1/uEye.z;
    float md=oval(m,vec2(uEye.z*.52,uEye.z*(.09+.4*o1))); vec3 mc=mix(vec3(.10,.02,.05),vec3(.95,.35,.4),smoothstep(0.,uEye.z*.3,m.y)*o1);
    c=mix(c,mc,smoothstep(e,-e,md)*step(body,0.));
  }
  o=vec4(c*inA+glow*(1.-inA),inA)*uAlpha;
}`;

export const FRAG_DOWN = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy*uStep; vec2 h=uStep*.25; vec3 c=texture(uTex,u+h*vec2(-1,-1)).rgb+texture(uTex,u+h*vec2(1,-1)).rgb+texture(uTex,u+h*vec2(-1,1)).rgb+texture(uTex,u+h).rgb; c*=.25;
  float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(uCut,uCut+.5,l+1e-4),1.); }`;
export const FRAG_BLUR = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uStep, uDir; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy*uStep, d=uDir*uStep; vec3 c=texture(uTex,u).rgb*.227;
  c+=(texture(uTex,u+d*1.385).rgb+texture(uTex,u-d*1.385).rgb)*.316+(texture(uTex,u+d*3.231).rgb+texture(uTex,u-d*3.231).rgb)*.0703; o=vec4(c,1.); }`;
export const FRAG_OUT = `#version 300 es
precision highp float; uniform sampler2D uTex, uNear, uFar; uniform vec2 uRes; uniform float uT, uFade; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uRes, k=u-.5; vec3 c=texture(uTex,u).rgb+texture(uNear,u).rgb*.42+texture(uFar,u).rgb*.5;
  c*=1.-dot(k,k)*.75; c=c*(1.+c*.12)/(1.+c*.32); c=pow(c,vec3(.94)); c*=1.-uFade*smoothstep(-.35,.25,length(k*vec2(uRes.x/uRes.y,1.))-(1.-uFade)*1.1+.25);
  c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5)-.5)/170.; o=vec4(c,1.); }`;
export const FRAG_COPY = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uStep; out vec4 o;
void main(){ o=vec4(texture(uTex,gl_FragCoord.xy*uStep).rgb,0.); }`;
