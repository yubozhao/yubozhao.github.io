// Race3D: a fleet of J/105s racing a windward-leeward on a breezy Bay. WebGL2.
// World units are meters. x right, y up, z upwind (the wind blows from +z).
// The camera rides a chase boat that follows the fleet; the water streams past it.
window.Race3D = function (canvas, opt) {
  opt = opt || {};
  var gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return null;
  var D2R = Math.PI / 180;

  var COMMON = `#version 300 es
precision highp float;
uniform float uT; uniform vec2 uOff; uniform float uWind;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
const vec2 WD=vec2(-.12,.9928);
float sea(vec2 p,int n){
  p+=uOff; float h=0.,a=.4,k=.2; vec2 d=WD;
  for(int i=0;i<8;i++){ if(i>=n) break;
    float x=dot(p,d)*k+uT*sqrt(9.81*k)+vn(p*k*.5+float(i)*3.1)*1.8;
    h+=a*(pow(sin(x)*.5+.5,2.4+(i>1?uWind*.9:0.))-.28)*(i>2?1.+.5*uWind:1.);
    d=mat2(.8,-.6,.6,.8)*d; k*=1.85; a*=.45; }
  return h;
}
`;

  var SEA_FS = COMMON + `
uniform vec2 uR; uniform vec3 uCam,uCR,uCU,uCF;
uniform vec3 uZen,uHor,uSunC,uCloud,uDeep,uSun;
uniform sampler2D uRefl; uniform vec4 uBp[8]; uniform float uDbg; uniform float uFoc;
out vec4 o;
#define PI 3.14159265
vec3 skyc(vec3 rd){
  float y=max(rd.y,0.); vec3 c=mix(uHor,uZen,pow(y,.55));
  float sd=max(dot(rd,uSun),0.);
  c+=uSunC*(pow(sd,1600.)*7.+pow(sd,60.)*.12+pow(sd,4.)*.08);
  if(rd.y>0.){ vec2 uv=rd.xz/(rd.y+.09)+uOff*.0004;
    float cv=fbm(uv*.32+vec2(uT*.004,uT*.0015)); cv=smoothstep(.46,.9,cv)*smoothstep(0.,.18,rd.y);
    c=mix(c,uCloud*(.8+.45*pow(sd,5.)),cv*.7); }
  return c;
}
float chop(vec2 q){ float h=0.,a=1.,k=.75; vec2 d=WD; mat2 r1=mat2(.94,-.34,.34,.94), r2=mat2(.77,.64,-.64,.77);
  for(int i=0;i<3;i++){ float x=dot(q,d)*k+uT*sqrt(9.81*k)+vn(q*k*.4+float(i)*4.)*2.4; h+=a*pow(sin(x)*.5+.5,9.); d=i==0?r1*d:r2*d; k*=1.6; a*=.6; }
  return h/1.96; }
float caps(vec2 w,float ts,out float resid){
  vec2 q=w+uOff, pe=vec2(WD.y,-WD.x);
  float big=smoothstep(-.1,.3,sea(w,3));
  float k=.75, ph=dot(q,WD)*k+uT*sqrt(9.81*k)+vn(q*.25)*2.6;
  float cyc=ph/6.2832+.25, ci=floor(cyc), fc=fract(cyc);
  float s=dot(q,pe)/(4.+2.*h21(vec2(ci,1.)))+ci*.37, si=floor(s), fs=fract(s);
  float r=h21(vec2(ci,si)), r2=h21(vec2(si,ci)+7.);
  float life=fract(uT/7.5+r2);
  float on=step(.84-.12*big,r);
  float env=smoothstep(0.,.06,life)*smoothstep(.42,.16,life), env2=smoothstep(0.,.1,life)*smoothstep(.95,.35,life);
  float near=1.-smoothstep(30.,110.,ts);
  float lace=fbm(q*2.3+uT*vec2(.2,-.12))*.65+mix(.5,fbm(q*7.+uT*vec2(-.25,.2)),near)*.35;
  float seg=smoothstep(0.,.22+.1*lace,fs)*smoothstep(1.,.78-.1*lace,fs);
  float lam=6.2832/k, dc=abs(fc-.5)*lam, bh=(fc-.5)*lam;
  float core=on*env*seg*smoothstep(.75,.15,dc+(lace-.5)*1.4);
  float trail=on*env2*seg*smoothstep(-.2,.3,bh)*smoothstep(3.5,0.,bh+(lace-.5)*2.5)*smoothstep(.45,.6,lace);
  float row=1.-abs(vn(vec2(dot(q,pe)*.55,dot(q,WD)*.035)+3.)*2.-1.);
  resid=(trail*.55+smoothstep(.92,.995,row)*smoothstep(.52,.66,lace)*.16)*(1.-smoothstep(80.,260.,ts))*uWind;
  return core*uWind;
}
float fleck(vec2 w,float ts){
  vec2 q=w+uOff; vec2 g=q/vec2(max(1.2,ts*.0075),max(.45,ts*ts*.0011)); vec2 id=floor(g), f=fract(g)-.5;
  float ph=h21(id+3.7), cyc=fract(uT*.2+ph), life=smoothstep(0.,.12,cyc)*smoothstep(.55,.2,cyc);
  float on=step(.83-.08*smoothstep(.45,.75,vn(q*.06)),h21(id+floor(uT*.2+ph)*1.3));
  vec2 o=(vec2(h21(id+1.1),h21(id+2.3))-.5)*.5;
  return on*life*smoothstep(.2,.07,length((f-o)*vec2(1.,1.7)))*uWind;
}
float hbeam(float z){ return z>-.4?1.67*pow(max(0.,1.-pow((z+.4)/5.65,2.)),.62):1.67-.45*pow((-.4-z)/4.75,2.); }
float wake(vec2 w,vec4 B){
  if(B.w<=0.) return 0.;
  vec2 F=vec2(sin(B.z),cos(B.z)), R=vec2(F.y,-F.x), d=w-B.xy;
  float lz=dot(d,F), lx=dot(d,R);
  if(lz>7.||lz<-70.||abs(lx)>30.) return 0.;
  vec2 q=w+uOff; float s=clamp(B.w/4.,0.,1.3);
  float tex=smoothstep(.32,.66,fbm(q*1.7+vec2(uT*.25,-uT*.18))), tex2=fbm(q*5.+uT*.6);
  float hb=(lz<5.25&&lz>-5.15)?hbeam(lz):0., ou=abs(lx)-hb;
  float bow=step(-5.15,lz)*step(lz,5.7)*step(-.04,ou)*smoothstep(.12+.55*smoothstep(-2.,5.,lz),0.,ou)*(.3+.7*smoothstep(0.,5.,lz));
  float a=-lz-5.1;
  float core=smoothstep(-1.,1.5,a)*smoothstep(1.1+a*.035,.2,abs(lx))*exp(-a/13.)*.75;
  float arms=smoothstep(-1.,2.,a)*smoothstep(.45+a*.015,0.,abs(abs(lx)-a*.34))*exp(-a/16.)*.3;
  return clamp((bow*1.15+core*(.35+.65*tex)+arms*tex)*s*mix(.65,1.,tex2),0.,1.);
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uR)/uR.y;
  vec3 ro=uCam, rd=normalize(uv.x*uCR+uv.y*uCU+uFoc*uCF);
  vec3 col=skyc(rd);
  if(rd.y<0.){
    float ts=-1., tm=0., tx=3000.; vec3 q=ro+rd*tx; float hx=q.y-sea(q.xz,3), hm=ro.y-sea(ro.xz,3);
    if(hx<0.){ for(int i=0;i<12;i++){ ts=mix(tm,tx,hm/(hm-hx)); q=ro+rd*ts; float hh=q.y-sea(q.xz,3); if(hh<0.){tx=ts;hx=hh;}else{tm=ts;hm=hh;} } } else ts=tx;
    vec3 p=ro+rd*ts; float e=max(.008,ts*.0018);
    vec3 n=normalize(vec3(sea(p.xz-vec2(e,0.),7)-sea(p.xz+vec2(e,0.),7),2.*e,sea(p.xz-vec2(0.,e),7)-sea(p.xz+vec2(0.,e),7)));
    vec2 qq=p.xz+uOff; float rough=smoothstep(.35,.75,vn(qq*.022-WD*uT*.05))*uWind;
    n.xz+=((vec2(vn(qq*2.7+uT*1.3),vn(qq*2.7-uT*1.1+7.))-.5)*(.1+.18*rough)+(vec2(vn(qq*7.+uT*2.1),vn(qq*7.-uT*1.8+3.))-.5)*(.08+.06*rough))*smoothstep(220.,8.,ts);
    n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(80.,1400.,ts)*.75));
    vec3 r=reflect(rd,n); r.y=abs(r.y);
    float fr=.02+.98*pow(1.-max(dot(n,-rd),0.),5.);
    vec3 rc=skyc(r);
    vec2 suv=gl_FragCoord.xy/uR+vec2(n.x*.14,n.z*.05+(vn(qq*vec2(.9,3.5)+uT*.8)-.5)*.02);
    vec4 rf=texture(uRefl,suv); float brk=smoothstep(.3,.62,vn(vec2(qq.x*.7+n.x*4.,qq.y*3.2)+uT*vec2(.3,1.1)));
    rc=mix(rc,rf.rgb,rf.a*brk*(1.-.45*uWind));
    vec3 body=uDeep+vec3(.03,.11,.12)*pow(clamp(p.y*.9+.45,0.,1.),2.)*(.35+.65*max(-uSun.z*.5+.5,0.));
    col=mix(body,rc,clamp(fr,0.,1.))*(1.-.12*rough);
    col+=uSunC*pow(max(dot(r,uSun),0.),300.)*2.6;
    float res; float cp=caps(p.xz,ts,res);
    float fo=cp*smoothstep(700.,90.,ts)+fleck(p.xz,ts)*smoothstep(35.,90.,ts)*smoothstep(1100.,320.,ts)*.85;
    for(int b=0;b<8;b++) fo+=wake(p.xz,uBp[b]);
    fo=clamp(fo,0.,1.);
    vec3 fc=mix(vec3(.95,.965,.975),uSunC,.15)*(.66+.34*max(uSun.y*2.,0.))*(.8+.2*n.y)*(.88+.12*max(dot(n,uSun),0.));
    col+=vec3(.02,.07,.07)*smoothstep(0.,.35,fo+res);
    col=mix(col,fc*.92,res);
    col=mix(col,fc,fo*.95);
    if(uDbg>.5) col=vec3(cp,res,fo);
    float fg=1.-exp(-ts*.0024);
    col=mix(col,uHor+uSunC*.06*pow(max(dot(rd,uSun),0.),4.),pow(fg,1.35));
  }
  vec2 q2=gl_FragCoord.xy/uR;
  col*=.74+.26*pow(16.*q2.x*q2.y*(1.-q2.x)*(1.-q2.y),.2);
  col+=(h21(gl_FragCoord.xy+fract(uT*7.)*91.)-.5)*.025;
  o=vec4(pow(clamp(col,0.,1.),vec3(.95)),1.);
}`;

  var BOAT_VS = COMMON + `
in vec3 aP; in vec3 aN; in vec3 aL; in vec3 aA;
uniform vec2 uR; uniform vec3 uCam,uCR,uCU,uCF;
uniform vec4 uBp, uS, uK; uniform float uMir; uniform float uFoc;
out vec3 vW; out vec3 vN; out vec3 vL; flat out float vPart; out vec2 vUV;
vec3 rotY(vec3 p,float a,vec3 c){ vec3 r=p-c; return c+vec3(r.x*cos(a)-r.z*sin(a),r.y,r.z*cos(a)+r.x*sin(a)); }
void main(){
  float part=aA.x; vec3 p=aP, n=aN; vL=aP; vUV=aA.yz;
  if(part==4.){ float th=uS.y+sign(uS.y+1e-5)*aA.z*(.1+.1*uK.y); p.x*=uS.z; n.x*=uS.z; p=rotY(p,th,vec3(0.,0.,1.0)); n=rotY(n,th,vec3(0.)); }
  else if(part==12.){ p=rotY(p,uS.y,vec3(0.,0.,1.0)); n=rotY(n,uS.y,vec3(0.)); }
  else if(part==5.){ p=mix(aL,p,uK.x); p.x*=uS.z; n.x*=uS.z; float th=uS.z*.14; p=rotY(p,th,vec3(0.,0.,4.95)); n=rotY(n,th,vec3(0.)); }
  else if(part==6.||part==11.){ p=mix(aL,p,uK.y); p.x*=uS.w; n.x*=uS.w; }
  else if(part==7.){ if(uK.y>.5) p=vec3(0.,-60.,0.); p.x*=uK.w; n.x*=uK.w; }
  else if(part==8.){ if(uK.y<=.5) p=vec3(0.,-60.,0.); p.x*=uK.w; n.x*=uK.w; }
  else if(part==9.){ p.z-=(1.-uK.z)*2.3; }
  vec2 F=vec2(sin(uBp.z),cos(uBp.z)), R=vec2(F.y,-F.x);
  float hb=sea(uBp.xy+F*4.2,4), hs=sea(uBp.xy-F*4.2,4), hp=sea(uBp.xy-R*1.6,4), hst=sea(uBp.xy+R*1.6,4);
  float heave=(hb+hs+hp+hst)*.25, pitch=atan((hb-hs)/8.4)*.75, rl=uS.x+atan((hp-hst)/3.2)*.35;
  p=vec3(p.x*cos(rl)+p.y*sin(rl),-p.x*sin(rl)+p.y*cos(rl),p.z); n=vec3(n.x*cos(rl)+n.y*sin(rl),-n.x*sin(rl)+n.y*cos(rl),n.z);
  p=vec3(p.x,p.y*cos(pitch)+p.z*sin(pitch),-p.y*sin(pitch)+p.z*cos(pitch)); n=vec3(n.x,n.y*cos(pitch)+n.z*sin(pitch),-n.y*sin(pitch)+n.z*cos(pitch));
  vec3 w=vec3(uBp.x,heave-.04,uBp.y)+vec3(R.x,0.,R.y)*p.x+vec3(0.,p.y,0.)+vec3(F.x,0.,F.y)*p.z;
  vN=vec3(R.x,0.,R.y)*n.x+vec3(0.,n.y,0.)+vec3(F.x,0.,F.y)*n.z; vW=w; vPart=part;
  if(uMir>.5) w.y=2.*heave-w.y;
  vec3 v=w-uCam; float z=dot(v,uCF);
  vec2 s=vec2(dot(v,uCR),dot(v,uCU))*uFoc;
  gl_Position=vec4(s.x/(.5*uR.x/uR.y),s.y/.5,z*1.00012-.60007,z);
}`;

  var BOAT_FS = COMMON + `
in vec3 vW; in vec3 vN; in vec3 vL; flat in float vPart; in vec2 vUV;
uniform vec2 uR; uniform vec3 uCam; uniform vec3 uZen,uHor,uSunC,uDeep,uSun;
uniform vec3 uHullC,uSailC,uKiteC,uStripe; uniform float uMir;
uniform vec3 uKite2,uWordC,uKP; uniform sampler2D uWord;
out vec4 o;
void main(){
  if(vW.y<sea(vW.xz,4)) discard;
  float part=vPart; vec3 V=normalize(uCam-vW), N=normalize(vN);
  if(part==10.||part==11.){ vec3 lc=mix(vec3(.1,.1,.11),uHor,.25); float fgl=1.-exp(-length(uCam-vW)*.0024); o=vec4(pow(mix(lc,uHor,pow(fgl,1.35)*.9),vec3(.95)),1.); return; }
  if(dot(N,V)<0.) N=-N;
  vec3 L=uSun, base=vec3(.8); float gloss=0., trans=0.;
  if(part==0.){ base=uHullC; gloss=.65; if(vL.y<.19&&vL.y>.06) base=uStripe; if(vL.y<=.06){ base=vec3(.05,.06,.09); gloss=.2; } }
  else if(part==1.){ base=vec3(.74,.74,.71); if(vL.z<-1.95&&vL.z>-4.75&&abs(vL.x)<.78) base=vec3(.5,.5,.48); gloss=.1; }
  else if(part==2.){ base=vec3(.84,.84,.82); gloss=.4; if(abs(N.y)<.7&&vL.y>.98&&vL.y<1.12&&vL.z>-1.45&&vL.z<.95) { base=vec3(.025,.03,.04); gloss=.9; } }
  else if(part==3.||part==12.||part==9.){ base=vec3(.08,.085,.09); gloss=.35; }
  else if(part==4.||part==5.){ base=uSailC; trans=.55; if(part==4.&&abs(fract(vUV.y*5.2)-.5)>.485) base*=.88; }
  else if(part==13.){ base=vec3(1.,.36,.06); if(vL.y>1.55&&vL.y<1.72) base=vec3(.9); gloss=.45; }
  else if(part==14.){ base=vec3(.9,.9,.88); if(vL.y<.32&&vL.y>.12) base=vec3(.05,.1,.22); gloss=.4; }
  else if(part==15.){ base=vec3(.86,.87,.88); if(vL.y>1.72&&vL.y<2.14) base=vec3(.05,.07,.1); gloss=.5; }
  else if(part==16.){ base=vec3(.6,.62,.64); }
  else if(part==17.){ base=vec3(.04,.16,.62); }
  else if(part==18.){ base=vec3(1.,.42,.06); }
  else if(part==6.){ vec2 k=vUV; base=uKiteC;
    if(uKP.x<.5){ if(k.y>.62&&k.y<.8) base=uKite2; }
    else if(uKP.x<1.5){ if(k.y>.7) base=uKite2; }
    else if(uKP.x<2.5){ if(k.x+k.y*.85>1.22) base=uKite2; }
    else if(uKP.x<3.5){ if(k.x<.2) base=uKite2; }
    else { if(abs(k.y-.5-(k.x-.5)*.5)<.07) base=uKite2; }
    if(uKP.y>-.5){ vec2 tq=vec2((k.x-.21)/.5,(k.y-.38)/.145); if(tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.){ if(uKP.z<0.) tq.x=1.-tq.x; float a=texture(uWord,vec2(tq.x,(uKP.y+tq.y)*.25)).r; base=mix(base,uWordC,a); } }
    trans=.9; }
  else if(part==7.||part==8.){ float id=floor(vL.z*1.1+7.); float hh=h21(vec2(id,3.));
    base=hh<.35?vec3(.04,.06,.13):hh<.6?vec3(.42,.05,.04):hh<.85?vec3(.11,.11,.12):vec3(.62,.63,.62);
    if(fract(vUV.x)>.5) base=vec3(.55,.42,.34)*.8; }
  float dif=max(dot(N,L),0.);
  vec3 amb=mix(uDeep*2.+vec3(.02,.04,.05),uZen*.75+uHor*.25,N.y*.5+.5)*.9;
  vec3 col=base*(amb+uSunC*dif*1.05);
  if(trans>0.) col+=base*uSunC*max(dot(-N,L),0.)*trans*.6*(.6+.4*max(dot(-V,L),0.));
  vec3 H=normalize(L+V);
  float f=.04+.96*pow(1.-max(dot(N,V),0.),5.);
  vec3 r=reflect(-V,N); vec3 env=mix(uHor,uZen,pow(max(r.y,0.),.55));
  if(r.y<0.) env=uDeep*3.+uHor*.15;
  col=mix(col,env,f*gloss*.6)+uSunC*pow(max(dot(N,H),0.),90.)*gloss*1.4;
  float fg=1.-exp(-length(uCam-vW)*.0024);
  col=mix(col,uHor+uSunC*.06*pow(max(dot(-V,L),0.),4.),pow(fg,1.35));
  if(uMir<.5){ vec2 q2=gl_FragCoord.xy/uR; col*=.74+.26*pow(16.*q2.x*q2.y*(1.-q2.x)*(1.-q2.y),.2); col+=(h21(gl_FragCoord.xy+fract(uT*7.)*91.)-.5)*.025; }
  float ra=1.; if(uMir>.5){ float hh=max(0.,vW.y-sea(vW.xz,4)); ra=exp(-hh/2.6)*.85; }
  o=vec4(pow(clamp(col,0.,1.),vec3(.95)),ra);
}`;

  var VS_Q = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('race3d shader: ' + gl.getShaderInfoLog(s)); return s; }
  function prog(vs, fs) { var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('race3d link: ' + gl.getProgramInfoLog(p)); return p; }
  var PS = prog(VS_Q, SEA_FS), PB = prog(BOAT_VS, BOAT_FS);
  function U(p) { var o = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); o[nm] = gl.getUniformLocation(p, nm); } return o; }
  var US = U(PS), UB = U(PB);
  // spinnaker wordmarks: one row each in a 4-row atlas (row 0 at the bottom)
  var WORDS = opt.words || ['ISOFORM', 'BENTOML', 'AXIOM'], WT = gl.createTexture();
  (function () {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 1024; var x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    WORDS.slice(0, 4).forEach(function (w, i) {
      var fs = 190; x.font = '800 ' + fs + 'px "Helvetica Neue", Helvetica, Arial, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '6px';
      var m = x.measureText(w).width; if (m > 940) { fs = Math.floor(fs * 940 / m); x.font = '800 ' + fs + 'px "Helvetica Neue", Helvetica, Arial, sans-serif'; }
      x.fillText(w, 512, (3 - i) * 256 + 134);
    });
    gl.bindTexture(gl.TEXTURE_2D, WT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  })();

  // ---------- geometry (meters, leeward camber built to +x) ----------
  var GP = [], GN = [], GL = [], GA = [], LP = [], LN = [], LL = [], LA = [];
  function v3(a, b, c) { return [a, b, c]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function nrm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function add(a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
  function vert(p, n, l, part, u, v) { GP.push(p[0], p[1], p[2]); GN.push(n[0], n[1], n[2]); GL.push(l[0], l[1], l[2]); GA.push(part, u, v); }
  function grid(f, nu, nv, part, anc) {
    var e = 1e-3;
    function N(u, v) { return nrm(crs(sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))))); }
    for (var i = 0; i < nu; i++) for (var j = 0; j < nv; j++) {
      var q = [[i / nu, j / nv], [(i + 1) / nu, j / nv], [(i + 1) / nu, (j + 1) / nv], [i / nu, (j + 1) / nv]];
      [0, 1, 2, 0, 2, 3].forEach(function (k) { var u = q[k][0], v = q[k][1]; vert(f(u, v), N(u, v), anc ? anc(u, v) : [0, 0, 0], part, u, v); });
    }
  }
  function box(c, s, part, rx) {
    rx = rx || 0; var cs = Math.cos(rx), sn = Math.sin(rx);
    function T(p) { var y = p[1] * cs - p[0] * sn, x = p[0] * cs + p[1] * sn; return [c[0] + x, c[1] + y, c[2] + p[2]]; }
    function TN(p) { return [p[0] * cs + p[1] * sn, p[1] * cs - p[0] * sn, p[2]]; }
    var F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    F.forEach(function (f) {
      var n = f[0], a = f[1], b = f[2];
      function P(i, j) { return T([s[0] * (n[0] + a[0] * i + b[0] * j), s[1] * (n[1] + a[1] * i + b[1] * j), s[2] * (n[2] + a[2] * i + b[2] * j)]); }
      var q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      [0, 1, 2, 0, 2, 3].forEach(function (k) { vert(P(q[k][0], q[k][1]), TN(n), [0, 0, 0], part, 0, 0); });
    });
  }
  function line(pts, part, anc) { for (var i = 0; i < pts.length - 1; i++) [pts[i], pts[i + 1]].forEach(function (p) { LP.push(p[0], p[1], p[2]); LN.push(0, 1, 0); var a = anc || [0, 0, 0]; LL.push(a[0], a[1], a[2]); LA.push(part, 0, 0); }); }

  function hb(z) { return z > -.4 ? 1.67 * Math.pow(Math.max(0, 1 - Math.pow((z + .4) / 5.65, 2)), .62) : 1.67 - .45 * Math.pow((-.4 - z) / 4.75, 2); }
  function ys(z) { return .8 + (z > 0 ? .24 * Math.pow(z / 5.25, 2) : .09 * Math.pow(-z / 5.15, 2)); }
  function yk(z) { return z > 0 ? -.5 + .62 * Math.pow(z / 5.25, 2.2) : -.5 + .56 * Math.pow(-z / 5.15, 1.8); }
  function hullPt(z, v, s) { var ph = v * Math.PI / 2, b = hb(z); return [s * b * Math.pow(Math.cos(ph), .7), ys(z) + (yk(z) - ys(z)) * Math.pow(Math.sin(ph), 1.5), z]; }
  [1, -1].forEach(function (s) { grid(function (u, v) { return hullPt(-5.15 + 10.4 * u, v, s); }, 40, 8, 0); });
  grid(function (u, v) { var p = hullPt(-5.15, v, 1); return [p[0] * (u * 2 - 1), p[1], -5.15 - (p[1] - .3) * .12]; }, 4, 6, 0);
  grid(function (u, v) { var z = -5.15 + 10.4 * u, x = (v * 2 - 1) * hb(z); return [x, ys(z) + .05 * (1 - Math.pow(v * 2 - 1, 2)), z]; }, 40, 6, 1);
  // cabin
  function cabSide(u, v, s) { var zb = -1.9 + 3.45 * u, zt = -1.9 + 3.15 * u, wb = 1.02 - .4 * u, wt = wb - .14; var yb = ys(zb) + .02, yt = .8 + .45; return lerp([s * wb, yb, zb], [s * wt, yt, zt], v); }
  [1, -1].forEach(function (s) { grid(function (u, v) { return cabSide(u, v, s); }, 10, 3, 2); });
  grid(function (u, v) { var a = cabSide(u, 1, -1), b = cabSide(u, 1, 1); var p = lerp(a, b, v); p[1] += .035 * (1 - Math.pow(v * 2 - 1, 2)); return p; }, 10, 4, 2);
  grid(function (u, v) { return lerp(cabSide(1, v, -1), cabSide(1, v, 1), u); }, 4, 2, 2);
  grid(function (u, v) { return lerp(cabSide(0, v, -1), cabSide(0, v, 1), u); }, 4, 2, 2);
  // mast (raked, tapered) and boom
  function mz(y) { return 1.05 - .25 * y / 15; }
  grid(function (u, v) { var y = .85 + 14.25 * v, a = u * Math.PI * 2, t = 1 - .45 * v; return [Math.sin(a) * .055 * t, y, mz(y) + Math.cos(a) * .09 * t]; }, 8, 12, 3);
  box([0, 1.95, -1.3], [.06, .08, 2.3], 12);
  box([0, .98, 6.15], [.045, .045, 1.15], 9);
  // mainsail
  function mainPt(u, v) { var y = 2.02 + 12.85 * v, zl = mz(y) - .08, c = 4.55 * (1 - v) + .22 + .55 * Math.sin(Math.PI * v) * (1 - .3 * v); var cam = .1 * c * Math.sin(Math.PI * Math.pow(u, .75)) * (1 - .25 * v); return [cam, y, zl - c * u]; }
  grid(mainPt, 10, 22, 4, function (u, v) { return mainPt(0, v); });
  // jib (non-overlapping), luff on the forestay
  var TK = [0, 1.06, 4.95], HD = [0, 11.85, 1.12], CL = [0, 1.5, 1.35];
  function jibPt(u, v) { var a = lerp(TK, HD, v), b = lerp(CL, HD, Math.pow(v, .95)), p = lerp(a, b, u), ch = Math.hypot(b[1] - a[1], b[2] - a[2]); p[0] += .12 * ch * Math.sin(Math.PI * Math.pow(u, .8)); return p; }
  grid(jibPt, 8, 16, 5, function (u, v) { return lerp(TK, HD, v); });
  // asymmetric spinnaker, tacked at the sprit
  var KT = [0, 1.25, 7.4], KH = [0, 13.0, 1.7], KC = [4.1, 2.9, -1.3];
  function kluff(v) { return add(lerp(KT, KH, v), [1.1, 0, 2.6], Math.sin(Math.PI * v)); }
  function kleech(v) { return add(lerp(KC, KH, Math.pow(v, .85)), [1.5, 0, .5], Math.sin(Math.PI * v)); }
  function kitePt(u, v) { var p = lerp(kluff(v), kleech(v), u); p = add(p, [2.5, 0, .9], Math.sin(Math.PI * u) * Math.pow(Math.sin(Math.PI * (.12 + .88 * v)), .8)); p[1] -= .6 * Math.sin(Math.PI * u) * Math.pow(1 - v, 4); return p; }
  grid(kitePt, 14, 18, 6, function (u, v) { return kluff(v); });
  // crew: upwind on the rail (part 7), downwind spread out (part 8); built on the +x side
  [[-4.5, 1.3, .1], [-3.4, 1.62, .45], [-2.5, 1.66, .45], [-1.6, 1.68, .45], [-.7, 1.66, .4]].forEach(function (c) { var y = ys(c[0]) + .42; box([c[1], y, c[0]], [.18, .31, .2], 7, -c[2]); box([c[1] + .3 * Math.sin(c[2]), y + .42, c[0]], [.11, .12, .11], 7, -c[2]); });
  [[-4.4, .95, .1], [-2.6, -1.05, .2], [-3.2, 1.3, .3], [-1.8, 1.25, .3], [1.7, .55, 0]].forEach(function (c) { var y = (c[0] > 1 ? 1.25 : ys(c[0])) + .38; box([c[1], y, c[0]], [.18, .3, .2], 8, -c[2]); box([c[1] + .3 * Math.sin(c[2]), y + .41, c[0]], [.11, .12, .11], 8, -c[2]); });
  // mark head shading in UV.x for heads: reuse u channel
  for (var i = 0; i < GA.length; i += 3) if (GA[i] === 7 || GA[i] === 8) { var yy = GP[i + 1]; GA[i + 1] = 0; }
  (function () { var n = GA.length / 3, cnt = 0; for (var i = 0; i < n; i++) { var p = GA[i * 3]; if (p === 7 || p === 8) { var k = Math.floor(cnt / 36); if (k % 2 === 1) GA[i * 3 + 1] = .75; cnt++; } } })();
  // rigging
  line([[0, 15.05, mz(15.05)], [0, .92, -5.08]], 10);
  line([TK, [0, 12.3, mz(12.3)]], 10);
  [1, -1].forEach(function (s) {
    line([[s * 1.45, .95, .7], [s * .82, 5.6, mz(5.6) - .05], [s * .5, 10, mz(10) - .03], [0, 12.3, mz(12.3)]], 10);
    line([[s * 1.45, .95, .7], [0, 5.6, mz(5.6)]], 10);
    var ll = []; for (var z = -4.9; z <= 4.3; z += .5) ll.push([s * (hb(z) - .06), ys(z) + .6, z]); line(ll, 10);
  });
  line([KC, [1.55, 1.05, -4.9]], 11, KT);
  var MG = [GP.length, GN.length, GL.length, GA.length];
  grid(function (u, v) { var a = u * Math.PI * 2, y = -.6 + 2.8 * v, r = .95 * (v > .85 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - .85) / .15, 2))) : 1); return [Math.sin(a) * r, y, Math.cos(a) * r]; }, 16, 10, 13);
  var MP = GP.splice(MG[0]), MN = GN.splice(MG[1]), ML = GL.splice(MG[2]), MA = GA.splice(MG[3]);
  // race committee boat for the finish line: an 8 m launch at anchor, blue flag flying (on station at the finish)
  function chb(z) { return z > .2 ? 1.3 * Math.pow(Math.max(0, 1 - Math.pow((z - .2) / 3.9, 2.3)), .6) + .05 : 1.3; }
  function cgy(z) { return .95 + .3 * Math.pow(Math.max(0, (z + 1) / 5.1), 2); }
  grid(function (u, v) { var z = -3.9 + 8 * u, a = (v - .5) * Math.PI, c = Math.cos(a); return [chb(z) * Math.sin(a) * (.55 + .45 * (1 - c)), cgy(z) - (cgy(z) + .4) * Math.pow(c, .8), z]; }, 18, 12, 14);
  grid(function (u, v) { var z = -3.9 + 8 * u; return [(1 - 2 * v) * chb(z) * .97, cgy(z) - .04, z]; }, 18, 2, 14);
  box([0, .5, -3.9], [1.27, .5, .03], 14);
  box([0, 1.62, -.2], [.92, .68, 1.25], 15); box([0, 2.34, -.2], [1.0, .04, 1.4], 14);
  box([0, 3.3, -1.3], [.035, .95, .035], 16); box([0, 3.95, -1.78], [.015, .28, .45], 17); box([0, 3.3, -1.7], [.015, .24, .38], 18);
  var CP = GP.splice(MG[0]), CN = GN.splice(MG[1]), CL = GL.splice(MG[2]), CA = GA.splice(MG[3]);
  function vao(P, N, L, A) {
    var o = gl.createVertexArray(); gl.bindVertexArray(o);
    [[P, 'aP'], [N, 'aN'], [L, 'aL'], [A, 'aA']].forEach(function (d) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d[0]), gl.STATIC_DRAW); var l = gl.getAttribLocation(PB, d[1]); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); } });
    gl.bindVertexArray(null); return o;
  }
  var VB = vao(GP, GN, GL, GA), VL = vao(LP, LN, LL, LA), VM = vao(MP, MN, ML, MA), VC = vao(CP, CN, CL, CA), NC = CP.length / 3, NB = GP.length / 3, NL = LP.length / 3, NM = MP.length / 3;
  var VQ = gl.createVertexArray(); gl.bindVertexArray(VQ); var qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var ql = gl.getAttribLocation(PS, 'p'); gl.enableVertexAttribArray(ql); gl.vertexAttribPointer(ql, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

  // ---------- the race ----------
  var WDA = Math.atan2(-.12, .9928), MARK = [0, 640], FIN = -24, WV = [Math.sin(WDA), Math.cos(WDA)], RV = [Math.cos(WDA), -Math.sin(WDA)], HS = WDA - 42 * D2R, PIN = [-RV[0] * 38, FIN - RV[1] * 38], RCB = [RV[0] * 46, FIN + RV[1] * 46], AP = [MARK[0] + Math.cos(HS) * 5, MARK[1] - Math.sin(HS) * 5];
  var FLEET = [
    { x: -30, z: 0, spd: 1, wu: 70, wd: 85, hull: [.86, .87, .88], stripe: [.06, .1, .25], sail: [.9, .89, .86], kite: [.62, .07, .06] },
    { x: 8, z: -5, spd: .988, wu: 115, wd: 50, hull: [.035, .055, .12], stripe: [.85, .86, .86], sail: [.42, .43, .45], kite: [.08, .17, .42] },
    { x: 42, z: -9, spd: .975, wu: 45, wd: 120, hull: [.88, .88, .87], stripe: [.55, .08, .06], sail: [.9, .9, .88], kite: [.86, .66, .14] }
  ];
  if ((opt.fleet || 3) > 3) {
    var HULLS = [[.86, .87, .88], [.035, .055, .12], [.88, .88, .87], [.12, .13, .14], [.86, .86, .84], [.42, .05, .05], [.9, .9, .9], [.05, .2, .18]];
    var STRIPES = [[.06, .1, .25], [.85, .86, .86], [.55, .08, .06], [.85, .7, .2], [.05, .3, .2], [.9, .9, .9], [.1, .1, .1], [.9, .9, .9]];
    var SAILS = [[.9, .89, .86], [.42, .43, .45], [.9, .9, .88], [.2, .2, .22], [.9, .89, .86], [.88, .88, .86], [.4, .41, .43], [.9, .9, .88]];
    // spinnakers: [main color, second color, pattern (0 band, 1 head, 2 diagonal, 3 luff panel, 4 slash), wordmark row or -1, wordmark color]
    var KITES = [
      [[.03, .035, .05], [.92, .92, .9], 3, 0, [.95, .95, .93]],
      [[.95, .42, .07], [.06, .1, .3], 1, -1],
      [[.06, .16, .48], [.92, .92, .9], 1, 1, [.96, .96, .94]],
      [[.92, .92, .9], [.7, .06, .07], 2, -1],
      [[.72, .06, .07], [.95, .95, .93], 3, 2, [.97, .97, .95]],
      [[.95, .76, .1], [.04, .05, .07], 0, -1],
      [[.05, .42, .36], [.95, .95, .93], 4, -1],
      [[.42, .15, .55], [.95, .75, .15], 2, -1]];
    FLEET = [];
    for (var fi = 0; fi < opt.fleet; fi++) {
      var r1 = Math.sin(fi * 12.9898) * 43758.5453; r1 -= Math.floor(r1); var K = KITES[fi % 8];
      var sp = 24;
      FLEET.push({ x: -sp * (opt.fleet - 1) / 2 + fi * sp + (r1 - .5) * 6, z: -fi * 1.5 - r1 * 4, spd: 1 - fi * .011 - r1 * .006, wu: [70, 115, 45, 95, 60, 130, 80, 40][fi % 8], wd: opt.fleet > 5 ? [62, 50, 72, 56, 78, 60, 68, 54][fi % 8] : [85, 50, 120, 70, 100, 60, 110, 90][fi % 8], hull: HULLS[fi % 8], stripe: STRIPES[fi % 8], sail: SAILS[fi % 8], kite: K[0], kite2: K[1], kp: K[2], word: K[3], wordC: K[4] || [1, 1, 1] });
    }
  }
  var NF = FLEET.length;
  var DT = .2, SIM = [], NS = 0;
  function sgn(x) { return x < 0 ? -1 : 1; }
  function clearTo(st, i, newTwa) {
    var s = st[i], h = WDA - newTwa * D2R;
    for (var j = 0; j < st.length; j++) { if (j === i) continue; var o = st[j], hj = WDA - o.twa * D2R;
      var rx = o.x - s.x, rz = o.z - s.z; if (Math.hypot(rx, rz) > 80) continue;
      var vx = Math.sin(hj) * o.v - Math.sin(h) * s.v * .8, vz = Math.cos(hj) * o.v - Math.cos(h) * s.v * .8, vv = vx * vx + vz * vz;
      var tc = vv > 1e-6 ? Math.max(0, Math.min(14, -(rx * vx + rz * vz) / vv)) : 0;
      if (Math.hypot(rx + vx * tc, rz + vz * tc) < 22) return false; }
    return true;
  }
  (function simulate() {
    var st = FLEET.map(function (b) { return { x: b.x, z: b.z, twa: 42, tgt: 42, v: 3.2, heel: -.33, boom: -.07, ks: -1, jib: 1, kite: 0, sprit: 0, mode: 'up', last: -99, cs: 1, done: 0 }; });
    var tanU = Math.tan(42 * D2R), tanD = Math.tan(35 * D2R);
    for (var k = 0; k < 4200; k++) {
      var t = k * DT, row = [];
      st.forEach(function (s, i) {
        var B = FLEET[i], lat = s.x - MARK[0];
        if (s.mode === 'up') {
          var dx = s.x - AP[0], dz = s.z - AP[1], along = -(dx * WV[0] + dz * WV[1]), wl = dx * RV[0] + dz * RV[1];
          var lay = Math.max(0, along) * tanU, settled = Math.abs(s.tgt - s.twa) < 1 && t - s.last > 12;
          if (settled && t > 25 && s.twa > 30 && wl < -Math.min(B.wu, Math.max(0, along - 45) * tanU * .9) && along > 8) { s.tgt = -42; s.last = t; }
          else if (Math.abs(s.tgt - s.twa) < 1 && t - s.last > 6 && s.twa < -30 && wl > Math.min(B.wu, lay * 1.04) - (along < 90 ? 4 : 0) && (clearTo(st, i, 42) || wl > lay * 1.25 + 8)) { s.tgt = 42; s.last = t; }
          else if (s.twa > 30 && t - s.last > 10 && along < 25 && wl < -12) { s.tgt = -42; s.last = t; }
          else if (s.twa > 30 && t - s.last > 8 && along < 120) {
            var tx = along < 0 ? MARK[0] - RV[0] * 4.5 + WV[0] * 2 : AP[0], tz = along < 0 ? MARK[1] - RV[1] * 4.5 + WV[1] * 2 : AP[1], hp = Math.atan2(tx - s.x, tz - s.z), want = ((WDA - hp) / D2R + 540) % 360 - 180;
            if (along < 0 && want < 0) want = 175; s.tgt = Math.max(42, Math.min(along < 0 ? 175 : 80, want));
          }
          var hb = WDA - s.twa * D2R, mx = MARK[0] - s.x, mzv = MARK[1] - s.z, ahead = mx * Math.sin(hb) + mzv * Math.cos(hb), side = mx * Math.cos(hb) - mzv * Math.sin(hb);
          if ((s.twa > 30 && ahead < .5 && side < 0 && side > -16 && Math.hypot(mx, mzv) < 18) || along < -60) { s.mode = 'down'; s.tgt = 150; s.last = t; s.round = t; }
        } else if (s.mode === 'down') {
          var al = (s.x - 0) * WV[0] + (s.z - FIN) * WV[1], layd = al * tanD * .92, cd = Math.min(B.wd, layd); lat = s.x * RV[0] + (s.z - FIN) * RV[1];
          if (t - s.last > 22 && t - s.round > 30) {
            if (s.twa > 120 && s.twa < 170 && lat < -cd) { s.tgt = 215; s.last = t; }
            else if (s.twa < -120 && s.twa > -170 && lat > cd) { s.tgt = -215; s.last = t; }
          }
          if (al < 0) { s.mode = 'fin'; s.tgt = s.twa > 0 ? 114 : -114; s.fin = t; }
        }
        {
          for (var j = 0; j < st.length; j++) { if (j === i) continue; var o = st[j];
            var hi = WDA - s.twa * D2R, hj = WDA - o.twa * D2R, rx = o.x - s.x, rz = o.z - s.z, vx = Math.sin(hj) * o.v - Math.sin(hi) * s.v, vz = Math.cos(hj) * o.v - Math.cos(hi) * s.v;
            var vv = vx * vx + vz * vz, tc = vv > 1e-6 ? Math.max(0, Math.min(10, -(rx * vx + rz * vz) / vv)) : 0, dx2 = rx + vx * tc, dz2 = rz + vz * tc;
            if (Math.hypot(rx, rz) < 70 && Math.hypot(dx2, dz2) < 15) {
              var giveway = s.mode === 'up' && o.mode === 'up' ? (s.twa < 0 && o.twa > 0) || ((s.twa > 0) === (o.twa > 0) && (s.x - o.x) * Math.sign(s.twa) < 0)
                : s.mode !== o.mode ? s.mode === 'down' : (s.x * Math.cos(WDA) - s.z * Math.sin(WDA)) * Math.sign(s.twa) > (o.x * Math.cos(WDA) - o.z * Math.sin(WDA)) * Math.sign(s.twa) || (s.z > o.z && s.mode === 'down');
              if (giveway) { s.duck = t + .6; s.duckK = Math.min(1, (15 - Math.hypot(dx2, dz2)) / 10 + .4); break; }
            }
          }
        }
        var tg = s.tgt; if (s.duck > t) { tg = s.tgt + (Math.abs(s.tgt) < 90 ? 34 : -30) * (s.duckK || 1) * Math.sign(s.tgt || 1); s.v *= .985; }
        var rate = (s.round != null && t - s.round < 7 ? 24 : s.mode === 'up' && s.tgt > 55 && s.twa > 30 ? 18 : Math.abs(s.tgt) > 100 && Math.abs(s.twa) > 100 ? 14 : 9) * DT;
        if (Math.abs(tg - s.twa) <= rate) { s.twa = tg; if (s.twa > 180) { s.twa -= 360; s.tgt = s.twa; } if (s.twa < -180) { s.twa += 360; s.tgt = s.twa; } }
        else s.twa += sgn(tg - s.twa) * rate;
        var a = Math.abs(((s.twa + 540) % 360) - 180), side = -sgn(Math.sin(s.twa * D2R));
        if (Math.abs(Math.sin(s.twa * D2R)) < .02) side = sgn(s.boom);
        var vt = a < 25 ? 1.3 : a < 60 ? 3.45 : a < 120 ? 4.1 : s.kite > .5 ? 4.75 : 3.5;
        if (s.mode === 'fin') vt = 2.2;
        s.v += (vt * B.spd - s.v) * DT / 6;
        var h = WDA - s.twa * D2R; s.x += Math.sin(h) * s.v * DT; s.z += Math.cos(h) * s.v * DT;
        var gust = .5 + .5 * Math.sin(t * .23 + i * 2.1) * Math.sin(t * .07 + i);
        var hm = a < 28 ? 2 : a < 60 ? 18 + 7 * gust : a < 120 ? 12 : 5 + 3 * gust;
        s.heel += (side * hm * D2R - s.heel) * Math.min(1, DT / 1.6);
        var bm = (a < 60 ? 4 : a < 120 ? 32 : 58) * D2R * side, db = bm - s.boom, lim = (Math.abs(db) > 1 ? 110 : 25) * D2R * DT;
        s.boom += Math.max(-lim, Math.min(lim, db));
        s.ks += Math.max(-1.6 * DT, Math.min(1.6 * DT, side - s.ks));
        s.cs = Math.abs(Math.sin(s.twa * D2R)) > .05 ? sgn(Math.sin(s.twa * D2R)) : s.cs;
        var wantK = s.mode === 'down' && a > 100 ? 1 : 0;
        s.sprit += Math.max(-DT / 4, Math.min(DT / 4, (s.mode === 'down' && a > 80 ? 1 : wantK) - s.sprit));
        if (s.sprit > .95 || !wantK) s.kite += Math.max(-DT / 5, Math.min(DT / 7, wantK - s.kite));
        s.jib += Math.max(-DT / 4, Math.min(DT / 4, (s.kite > .85 ? 0 : 1) - s.jib));
        row.push([s.x, s.z, h, s.v, s.heel, s.boom, sgn(s.boom), s.ks, s.jib, s.kite, s.sprit, s.cs]);
        if (s.mode === 'fin' && t - s.fin > 12) s.done = 1;
      });
      for (var a = 0; a < st.length; a++) for (var b = a + 1; b < st.length; b++) {
        var A = st[a], Bq = st[b], ex = Bq.x - A.x, ez = Bq.z - A.z, dd = Math.hypot(ex, ez);
        if (dd < 16 && dd > 1e-3) {
          var gwB = (A.mode === 'up' && Bq.mode === 'up') ? (Bq.twa < 0 && A.twa > 0 ? 1 : A.twa < 0 && Bq.twa > 0 ? 0 : (Bq.z < A.z ? 1 : 0)) : (Bq.z > A.z ? (Bq.mode === 'down' ? 1 : 0) : (A.mode === 'down' ? 0 : 1));
          var push = Math.min(1.1, (16 - dd) * .45), ux = ex / dd, uz = ez / dd, pb = gwB ? .75 : .25;
          var nearM = Math.hypot(A.x - MARK[0], A.z - MARK[1]) < 35 || Math.hypot(Bq.x - MARK[0], Bq.z - MARK[1]) < 35;
          if (nearM) { var dA = Math.hypot(A.x - MARK[0], A.z - MARK[1]), dB = Math.hypot(Bq.x - MARK[0], Bq.z - MARK[1]), Tq = dB > dA ? Bq : A, ti = dB > dA ? b : a, hq = WDA - Tq.twa * D2R;
            var rxm = Tq.x - MARK[0], rzm = Tq.z - MARK[1], rm = Math.hypot(rxm, rzm) || 1, sep2 = Math.max(push, (16 - dd) * .6); Tq.x += rxm / rm * sep2 * .7 + (Tq === Bq ? ux : -ux) * sep2 * .3; Tq.z += rzm / rm * sep2 * .7 + (Tq === Bq ? uz : -uz) * sep2 * .3; Tq.v *= .985; row[ti][0] = Tq.x; row[ti][1] = Tq.z; continue; }
          Bq.x += ux * push * pb; Bq.z += uz * push * pb; A.x -= ux * push * (1 - pb); A.z -= uz * push * (1 - pb); row[b][0] = Bq.x; row[b][1] = Bq.z; row[a][0] = A.x; row[a][1] = A.z;
        }
      }
      for (var m2 = 0; m2 < st.length; m2++) { var M2 = st[m2], mxv = M2.x - MARK[0], mzv2 = M2.z - MARK[1], md = Math.hypot(mxv, mzv2);
        if (md < 5.5 && md > 1e-3) { var mp = Math.min(1.2, (5.5 - md) * .6); M2.x += mxv / md * mp; M2.z += mzv2 / md * mp; row[m2][0] = M2.x; row[m2][1] = M2.z; } }
      SIM.push(row); NS++;
      if (st.every(function (s) { return s.done; })) break;
    }
    FLEET.forEach(function (b, i) { b.round = st[i].round; b.fin = st[i].fin; });
  })();
  var TEND = (NS - 1) * DT, TR = Math.min.apply(null, FLEET.map(function (b) { return b.round; })), TF = Math.max.apply(null, FLEET.map(function (b) { return b.fin; }));
  // chase boat: follows upwind at the fleet's speed, then backs downwind ahead of the fleet
  // mid-run the chase boat closes on the leader so the kites fill the frame
  function hero(t) { var u = (t - (TR + (TF - TR) * .67)) / 24; return Math.exp(-u * u); }
  var CAM = [], cz = 0, cx = 0;
  (function () {
    var c0 = SIM[0].reduce(function (s, r) { return s + r[1]; }, 0) / NF; cz = c0 - 105;
    for (var k = 0; k < NS; k++) {
      // frame the whole fleet upwind; once boats round, frame the leading pack so the kites read
      var t = k * DT, mx = 0, mzz = 0, mn = 1e9, xa = 1e9, xb = -1e9;
      var ord = SIM[k].map(function (r, i) { return [t > FLEET[i].round ? 1280 - r[1] : r[1], i]; }).sort(function (p, q) { return q[0] - p[0]; });
      // at the finish the camera waits to leeward of the line and watches boats arrive, not the ones already home
      if (NF > 3) { ord = ord.filter(function (o) { return t < FLEET[o[1]].fin + 2.5; }); if (!ord.length) ord = [[0, -1]]; }
      var KN = t < TR - 50 ? NF : Math.min(NF, 3), lead = ord.slice(0, KN).map(function (o) { return o[1] < 0 ? [0, FIN + 30] : SIM[k][o[1]]; });
      var KL = lead.length, wsum = 0; lead.forEach(function (r, j) { var w = KN < NF ? [1, .8 - .5 * hero(t), .6 - .45 * hero(t), .45][j] : 1; wsum += w; mx += r[0] * w; mzz += r[1] * w; mn = Math.min(mn, r[1]); xa = Math.min(xa, r[0]); xb = Math.max(xb, r[0]); }); mx /= wsum; mzz /= wsum;
      var fit = NF > 3 ? Math.max(KN < NF ? 58 : 80, Math.min(KN < NF ? 120 : 200, (xb - xa) * (KN < NF ? 1.25 : 1.2) + (KN < NF ? 34 : 45))) : Math.max(95, Math.min(300, (xb - xa) * 2.1 + 40));
      var down = Math.min(1, Math.max(0, (t - TR - 4) / 26)); down = down * down * (3 - 2 * down);
      var near = Math.max(0, 1 - Math.abs(t - TR) / 45), want = (mzz - fit + 20 * near) * (1 - down) + (mn - (NF > 3 ? Math.max(60, fit * .9) * (1 - .36 * hero(t)) : Math.max(90, fit * .9)) + 15 * near) * down, pz = cz; if (NF > 3 && down < .5) want = Math.max(want, FIN + 14); if (NF > 3 && down > .5) { want = Math.max(want, FIN - 92); var lowz = 1e9; SIM[k].forEach(function (r) { lowz = Math.min(lowz, r[1]); }); want = Math.min(want, lowz - 48); }  // never let a boat, finished or not, sail through the camera
      cz += (want - cz) * DT / 7; cx += (mx * .8 - cx) * DT / 10; CAM.push([cx, cz, (cz - pz) / DT, mx, mzz]);
    }
  })();

  function sample(T) {
    T = Math.max(0, Math.min(TEND, T)); var f = T / DT, i = Math.min(NS - 2, Math.floor(f)), a = f - i;
    var b = SIM[i].map(function (r, j) { var s = SIM[i + 1][j]; return r.map(function (v, m) { if (m === 2) { var d = s[2] - v; d = Math.atan2(Math.sin(d), Math.cos(d)); return v + d * a; } return m === 6 || m === 11 ? (a < .5 ? v : s[m]) : v + (s[m] - v) * a; }); });
    var c = CAM[i], c2 = CAM[i + 1]; return { boats: b, cam: [c[0] + (c2[0] - c[0]) * a, c[1] + (c2[1] - c[1]) * a, c[2], c[3] + (c2[3] - c[3]) * a, c[4] + (c2[4] - c[4]) * a] };
  }

  // ---------- frame ----------
  var FOC = 1.25, DBG = /dbg/.test(location.search) ? 1 : 0, scale = opt.scale || .72, WIN = [.03, .6], BASE = scale, ADAPT = opt.adaptive !== false && (!navigator.webdriver || /adapt/.test(location.search)), qLast = 0, qEma = 12, qRun = 0, qGood = 0, qUps = 0, qTry = null, qLock = false, RT = null, RW = 0, RH = 0, Tset = 10, t0 = performance.now(), paused = false, hold = false;
  if (innerWidth < 700) scale = Math.min(scale, .55);
  function resize() {
    var d = Math.min(2, window.devicePixelRatio || 1) * scale; canvas.width = Math.round((canvas.clientWidth || innerWidth) * d); canvas.height = Math.round((canvas.clientHeight || innerHeight) * d);
    RW = Math.max(2, canvas.width >> 1); RH = Math.max(2, canvas.height >> 1);
    if (!RT) { RT = { tex: gl.createTexture(), fb: gl.createFramebuffer(), db: gl.createRenderbuffer() }; }
    gl.bindTexture(gl.TEXTURE_2D, RT.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RW, RH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, RT.db); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, RW, RH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, RT.db);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  resize(); addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { paused = !en[0].isIntersecting; }).observe(canvas);
  var mouse = [.5, .5], sm = [.5, .5], yawS = null, lastNow = 0, backS = 0, FOBJ = null, FK = 1, FC = null;
  addEventListener('pointermove', function (e) { mouse = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; });
  var PAL = { zen: [.17, .4, .71], hor: [.78, .84, .89], sunC: [1, .93, .8], cloud: [.99, .98, .95], deep: [.015, .072, .125] };
  var SUN = (function () { var v = [-.5, .4, .77], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();
  function rot(v, ax, a) { var c = Math.cos(a), s = Math.sin(a), x = v[0], y = v[1], z = v[2]; if (ax === 0) return [x, y * c - z * s, y * s + z * c]; if (ax === 1) return [x * c + z * s, y, -x * s + z * c]; return [x * c - y * s, x * s + y * c, z]; }
  function frame(now) {
    requestAnimationFrame(frame);
    if (paused || hold) return;
    // hold the frame rate on slower machines: drop the render resolution a step when frames run long,
    // and try one step back up after a long smooth stretch
    if (ADAPT) { var fdtq = now - (qLast || now); qLast = now;
      if (fdtq > 0 && fdtq < 1000) { qEma += (Math.min(fdtq, 300) - qEma) * (fdtq > 60 ? .25 : .05); qRun += fdtq; }
      if (qRun > 1600) {
        // a step down that does not buy frame time means the browser is capping the rate (energy saver, a 30 Hz
        // display), not that the scene is slow: put the resolution back and stop trying
        if (qTry) { if (qEma > qTry.ema * .93) { scale = qTry.scale; qLock = true; resize(); } qTry = null; qRun = -400; qGood = 0; }
        else if (!qLock && qEma > 24 && scale > BASE * .5) { qTry = { ema: qEma, scale: scale }; scale = Math.max(BASE * .5, scale * .72); qUps = Math.max(qUps, 0); resize(); qRun = -400; qGood = 0; }
        else if (qEma < 17.6 && scale < BASE && qUps < 2) { qGood += qRun; if (qGood > 9000) { scale = Math.min(BASE, scale / .84); qUps++; resize(); qGood = 0; } qRun = 0; }
        else { qRun = 0; qGood = 0; } } }
    var t = (now - t0) / 1000 + 30, S = sample(Tset), C = S.cam;
    sm[0] += (mouse[0] - sm[0]) * .03; sm[1] += (mouse[1] - sm[1]) * .03;
    var mx = C[3], mzz = C[4];
    var portrait = canvas.clientHeight > canvas.clientWidth, shift = portrait ? 0 : .2; FOC = portrait ? (opt.pf || .8) : 1.25;
    var aim = Math.atan2(mx - C[0], mzz - C[1]) - shift;
    // larger fleets: fit the boats into the open water between the text panel and the rail (desktop),
    // or across the whole frame (phone); upwind frame everyone, downwind the leading four
    if (NF > 3) {
      var k = .5 * canvas.clientWidth / canvas.clientHeight / FOC, wl = portrait ? Math.atan(-.8 * k) : Math.atan(WIN[0] * k), wr = portrait ? Math.atan(.8 * k) : Math.atan(WIN[1] * k);
      var ord = S.boats.map(function (r, i) { return [Tset > FLEET[i].fin + 2.5 ? -1e6 : Tset > FLEET[i].round ? 1280 - r[1] : r[1], r]; }).sort(function (p, q) { return q[0] - p[0]; }).filter(function (o, j) { return j === 0 || o[0] > -1e5; });
      if (ord[0][0] < -1e5) ord = [[0, [mx, mzz]]];
      var set = Tset < TR - 50 ? ord : ord.slice(0, 3), bl = 1e9, br = -1e9, b0 = Math.atan2(mx - C[0], mzz - C[1]);
      // when the boats spread wider than the window, the chase boat drops back until they fit
      function brg(o, c) { var d = Math.atan2(o[1][0] - c[0], o[1][1] - c[1]) - b0; return Math.atan2(Math.sin(d), Math.cos(d)); }
      function span(st, c) { var lo = 1e9, hi = -1e9; st.forEach(function (o) { var d = brg(o, c); lo = Math.min(lo, d); hi = Math.max(hi, d); }); return [lo, hi]; }
      // when the fleet splits across the course it cannot all fit: frame the biggest group that does
      // (the leader's group on a tie) and let the rest sail behind the glass, instead of zooming out
      set = set.slice(); var sp0 = span(set, C), W0 = (wr - wl) * .95, leadIn = true;
      if (sp0[1] - sp0[0] > W0 && set.length > 3) {
        var bb = set.map(function (o, j) { return [brg(o, C), j]; }).sort(function (p, q) { return p[0] - q[0]; }), best = null, bs = -1;
        for (var i0 = 0; i0 < bb.length; i0++) { var j0 = i0, rk = 0, hasL = false; while (j0 < bb.length && bb[j0][0] - bb[i0][0] <= W0) { rk += bb[j0][1]; if (bb[j0][1] === 0) hasL = true; j0++; }
          var cnt = j0 - i0, sc = cnt + (hasL ? .6 : 0) - rk / cnt * .04; if (sc > bs) { bs = sc; best = bb.slice(i0, j0); leadIn = hasL; } }
        var keep = {}; best.forEach(function (x) { keep[x[1]] = 1; }); set = set.filter(function (o, j) { return keep[j]; });
      }
      var sx = 0, sz = 0, pl = 1e9, pr = -1e9; set.forEach(function (o) { sx += o[1][0] / set.length; sz += o[1][1] / set.length; var d = brg(o, C); pl = Math.min(pl, d); pr = Math.max(pr, d); });
      var D = Math.hypot(sx - C[0], sz - C[1]) || 1, win = (wr - wl) * .95, back = pr - pl > win ? Math.min(Tset > TR + 20 ? 70 * (1 - hero(Tset)) : 50, D * ((pr - pl) / win - 1)) : 0, fd = Math.min(.25, (now - (lastNow || now)) / 1000);
      backS += (back - backS) * Math.min(1, fd * .7);
      C = [C[0] - (sx - C[0]) / D * backS, C[1] - (sz - C[1]) / D * backS, C[2], C[3], C[4]]; b0 = Math.atan2(mx - C[0], mzz - C[1]);
      set.forEach(function (o) { var d = Math.atan2(o[1][0] - C[0], o[1][1] - C[1]) - b0; d = Math.atan2(Math.sin(d), Math.cos(d)); bl = Math.min(bl, d); br = Math.max(br, d); });
      // centre the set in the window; if it is wider than the window, keep the leader in view
      aim = br - bl <= wr - wl ? b0 + (bl + br) / 2 - (wl + wr) / 2 : b0 + br - wr;
      var dl = Math.atan2(ord[0][1][0] - C[0], ord[0][1][1] - C[1]) - aim; dl = Math.atan2(Math.sin(dl), Math.cos(dl));
      if (leadIn) { if (dl < wl) aim -= wl - dl; else if (dl > wr) aim += dl - wr; }
      // desktop: the text is on the left, so nothing in the race may sit there. If everything fits in the open
      // water it is centred; if not, the leftmost boat or mark is held at the window's left edge and the
      // overflow runs off the right side of the screen, never behind the text.
      if (!portrait) {
        var objs = S.boats.slice(); if (Tset < TR + 45) objs.push(MARK); if (Tset > TR + 60) { objs.push(PIN); objs.push(RCB); }
        var lo = 1e9, hi = -1e9; objs.forEach(function (o) { var dd = Math.hypot(o[0] - C[0], o[1] - C[1]), d = Math.atan2(o[0] - C[0], o[1] - C[1]) - b0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (dd > 420 || Math.abs(d) > 1.25) return; lo = Math.min(lo, d); hi = Math.max(hi, d); });
        if (lo < 1e8) aim = hi - lo <= wr - wl ? b0 + (lo + hi) / 2 - (wl + wr) / 2 : b0 + lo - wl;
        FOBJ = objs; FK = k; FC = C;
      }
    }
    var fdt = Math.min(.5, (now - (lastNow || now)) / 1000); lastNow = now; yawS = yawS == null ? aim : yawS + (aim - yawS) * Math.min(1, fdt * (NF > 3 ? 2 : 1.3));
    var yaw = yawS + (sm[0] - .5) * .1, pitch = .045 + (portrait ? (opt.pp == null ? .3 : opt.pp) : 0) + (sm[1] - .5) * .03 + Math.sin(t * .83) * .012, roll = Math.sin(t * .61) * .018 + Math.sin(t * 1.37) * .006;
    var F = rot(rot([0, 0, 1], 0, pitch), 1, yaw), R = rot(rot(rot([1, 0, 0], 2, roll), 0, pitch), 1, yaw), Up = rot(rot(rot([0, 1, 0], 2, roll), 0, pitch), 1, yaw);
    var cam = [0, 2.8 + .22 * Math.sin(t * .9) + .08 * Math.sin(t * 1.9), 0];
    var off = [C[0], C[1] + C[2] * 0];
    var bps = S.boats.map(function (r) { return [r[0] - off[0], r[1] - off[1], r[2], r[3]]; });
    // reflection pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb); gl.viewport(0, 0, RW, RH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); drawBoats(S, bps, t, off, cam, F, R, Up, 1, RW, RH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(PS); gl.bindVertexArray(VQ);
    gl.uniform2f(US.uR, canvas.width, canvas.height); gl.uniform1f(US.uT, t); gl.uniform2f(US.uOff, off[0], off[1]); gl.uniform1f(US.uWind, 1); gl.uniform1f(US.uDbg, DBG); gl.uniform1f(US.uFoc, FOC);
    gl.uniform3fv(US.uCam, cam); gl.uniform3fv(US.uCR, R); gl.uniform3fv(US.uCU, Up); gl.uniform3fv(US.uCF, F);
    gl.uniform3fv(US.uZen, PAL.zen); gl.uniform3fv(US.uHor, PAL.hor); gl.uniform3fv(US.uSunC, PAL.sunC); gl.uniform3fv(US.uCloud, PAL.cloud); gl.uniform3fv(US.uDeep, PAL.deep); gl.uniform3fv(US.uSun, SUN);
    var pad = [].concat.apply([], bps); while (pad.length < 32) pad.push(0, 0, 0, 0); gl.uniform4fv(US.uBp, new Float32Array(pad.slice(0, 32)));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.tex); gl.uniform1i(US.uRefl, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    drawBoats(S, bps, t, off, cam, F, R, Up, 0, canvas.width, canvas.height);
  }
  function drawBoats(S, bps, t, off, cam, F, R, Up, mir, w, h) {
    gl.useProgram(PB);
    gl.uniform2f(UB.uR, w, h); gl.uniform1f(UB.uT, t); gl.uniform2f(UB.uOff, off[0], off[1]); gl.uniform1f(UB.uWind, 1); gl.uniform1f(UB.uMir, mir); gl.uniform1f(UB.uFoc, FOC);
    gl.uniform3fv(UB.uCam, cam); gl.uniform3fv(UB.uCR, R); gl.uniform3fv(UB.uCU, Up); gl.uniform3fv(UB.uCF, F);
    gl.uniform3fv(UB.uZen, PAL.zen); gl.uniform3fv(UB.uHor, PAL.hor); gl.uniform3fv(UB.uSunC, PAL.sunC); gl.uniform3fv(UB.uDeep, PAL.deep); gl.uniform3fv(UB.uSun, SUN);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, WT); gl.uniform1i(UB.uWord, 1); gl.activeTexture(gl.TEXTURE0);
    S.boats.forEach(function (r, i) {
      var B = FLEET[i];
      gl.uniform4f(UB.uBp, bps[i][0], bps[i][1], r[2], r[3]);
      gl.uniform4f(UB.uS, r[4], r[5], r[6], r[7]); gl.uniform4f(UB.uK, r[8], r[9], r[10], r[11]);
      gl.uniform3fv(UB.uHullC, B.hull); gl.uniform3fv(UB.uStripe, B.stripe); gl.uniform3fv(UB.uSailC, B.sail); gl.uniform3fv(UB.uKiteC, B.kite);
      // which way the kite's luff-to-leech chord runs on screen, so a wordmark always reads left to right
      var h = r[2], cxl = 2.4 * r[7], czl = -6.7, wx = cxl * Math.cos(h) + czl * Math.sin(h), wz = -cxl * Math.sin(h) + czl * Math.cos(h);
      gl.uniform3fv(UB.uKite2, B.kite2 || [.92, .92, .9]); gl.uniform3fv(UB.uWordC, B.wordC || [1, 1, 1]);
      gl.uniform3f(UB.uKP, B.kp == null ? 0 : B.kp, B.word == null ? -1 : B.word, wx * R[0] + wz * R[2] < 0 ? -1 : 1);
      gl.bindVertexArray(VB); gl.drawArrays(gl.TRIANGLES, 0, NB);
      gl.bindVertexArray(VL); gl.drawArrays(gl.LINES, 0, NL);
    });
    gl.uniform4f(UB.uBp, MARK[0] - off[0], MARK[1] - off[1], 0, 0); gl.uniform4f(UB.uS, 0, 0, 1, 1); gl.uniform4f(UB.uK, 0, 0, 0, 1);
    gl.bindVertexArray(VM); gl.drawArrays(gl.TRIANGLES, 0, NM);
    gl.uniform4f(UB.uBp, PIN[0] - off[0], PIN[1] - off[1], 0, 0); gl.drawArrays(gl.TRIANGLES, 0, NM);
    gl.uniform4f(UB.uBp, RCB[0] - off[0], RCB[1] - off[1], WDA + .12 * Math.sin(t * .21), 0); gl.bindVertexArray(VC); gl.drawArrays(gl.TRIANGLES, 0, NC);
    gl.bindVertexArray(null);
  }
  requestAnimationFrame(frame);
  return {
    setT: function (v) { Tset = v; }, dur: TEND, round: TR, finish: TF,
    setPaused: function (v) { hold = v; },
    // race time at each chapter: the mark rounding sits on the fourth chapter, and the legs either side are split evenly
    // so the page covers the same amount of racing per chapter (it used to cover three times as much downwind)
    keys: function () { return [TR * .2, TR * .47, TR * .74, TR + 4, TR + (TF - TR) * .34, TR + (TF - TR) * .67, TF - 6]; },
    phase: function (T) { if (T < TR - 25) return innerWidth < 700 ? 'Upwind leg · J/105s' : (NF > 3 ? 'Upwind leg · ' + ['', '', '', 'three', 'four', 'five', 'six', 'seven', 'eight'][NF] + ' J/105s on San Francisco Bay' : 'Upwind leg · three J/105s on San Francisco Bay'); if (T < TR + 12) return 'Rounding the windward mark'; if (T < TF - 25) return 'Downwind · spinnakers up'; return 'Finishing'; },
    // the page tells the camera which part of the frame is open water (screen x from -1 to 1), so boats stay clear of the panels
    setWindow: function (l, r) { if (r - l > .25) WIN = [l, r]; },
    marks: { windward: MARK, pin: PIN, committee: RCB },
    // for the course map: each boat's number, spinnaker colours and wordmark, and the wind direction
    fleet: function () { return FLEET.map(function (b, i) { return { n: i + 1, color: b.kite, color2: b.kite2 || b.kite, word: b.word >= 0 && b.word != null ? WORDS[b.word] : null }; }); }, wind: WDA, frameStats: function () { if (!FOBJ) return null; var left = 0, vis = 0, near = 1e9; FOBJ.forEach(function (o) { var d = Math.atan2(o[0] - FC[0], o[1] - FC[1]) - yawS; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 1.3) return; var x = Math.tan(d) / FK; if (x > -1.05 && x < WIN[0] - .06) left++; else if (x >= WIN[0] - .06 && x < 1.02) vis++; near = Math.min(near, Math.hypot(o[0] - FC[0], o[1] - FC[1])); }); return { left: left, visible: vis, nearest: Math.round(near), pull: Math.round(backS) }; },
    quality: function () { return { scale: +scale.toFixed(3), base: BASE, frameMs: +qEma.toFixed(1), capped: qLock, pixels: canvas.width + 'x' + canvas.height }; },
    sample: sample, minSep: function () { var m = 1e9, at = 0; for (var k = 0; k < NS; k++) { var r = SIM[k]; for (var a = 0; a < r.length; a++) for (var b = a + 1; b < r.length; b++) { var d = Math.hypot(r[a][0] - r[b][0], r[a][1] - r[b][1]); if (d < m) { m = d; at = k * DT; } } } var K = Math.round(at / DT), w = []; var r0 = SIM[K]; for (var a2 = 0; a2 < r0.length; a2++) for (var b2 = a2 + 1; b2 < r0.length; b2++) if (Math.hypot(r0[a2][0] - r0[b2][0], r0[a2][1] - r0[b2][1]) < 10) w.push([a2, b2, r0[a2].slice(0, 3).map(function (v, q) { return q === 2 ? Math.round(v / D2R) : Math.round(v); }), r0[b2].slice(0, 3).map(function (v, q) { return q === 2 ? Math.round(v / D2R) : Math.round(v); })]); return { min: m, at: at, n: NF, pairs: w }; }, rounds: function () { return FLEET.map(function (b) { return [b.round, b.fin]; }); }, debug: function () { return { NS: NS, TR: TR, TF: TF, cam: CAM[CAM.length - 1], end: SIM[NS - 1] }; }
  };
};
