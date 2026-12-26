import{D as e,O as t,k as n}from"./regras-zd5qcQSf.js";var r=`#version 300 es
in vec2 p;
uniform float R[56];
uniform vec4 pos;
uniform vec2 tela;
uniform float H,gomo,giro,ang,disco,torto;
out vec3 n,w;
out vec2 uv;
out float dentro;
float raio(float y){
  float f=clamp(y,0.,1.)*55.;
  int i=int(min(f,54.));
  return mix(R[i],R[i+1],f-float(i));
}
vec3 ponto(float a,float s){
  float r,y;
  float e=min(.022,raio(0.)*.45);
  if(s<1.){
    y=1.-s;
    r=raio(y);
    r*=1.+gomo*(abs(cos(a*8.))-.62)*smoothstep(.02,.24,y)*smoothstep(1.,.86,y);
    y=H*(1.-y);
  }
  else if(s<1.08){
    float k=(s-1.)/.08*3.14159;
    r=raio(0.)-e+cos(k)*e;
    y=H+sin(k)*e;
  }
  else{
    float q=(s-1.08)/.92*.93;
    r=raio(0.)<.07?0.:max(.0,raio(q)-2.*e);
    y=H*(1.-q);
    if(raio(0.)<.07)y=min(y,H*.9);
  }
  r*=1.+torto*sin(a+y*3.)*.05;
  return vec3(r*sin(a),y,r*cos(a));
}
void main(){
  float cp=cos(ang),sp=sin(ang);
  vec3 q,m;
  if(disco>0.){
    q=vec3((p.x-.5)*2.*disco,0.,(p.y-.5)*2.*disco);
    m=vec3(0,1,0);
    uv=(p-.5)*2.*disco;
    dentro=0.;
  }
  else{
    float a=p.x*6.28318,s=p.y*2.;
    q=ponto(a,s);
    vec3 da=ponto(a+.01,s)-ponto(a-.01,s),ds=ponto(a,min(2.,s+.006))-ponto(a,max(0.,s-.006));
    m=normalize(cross(da,ds)+vec3(0.,1e-7,0.));
    if(raio(1.-min(s,1.))<.004&&s<1.05)m=vec3(0,1,0);
    uv=vec2(p.x,s<1.?1.-s:s<1.08?.004:(s-1.08)/.92);
    dentro=smoothstep(1.03,1.12,s);
  }
  w=q;
  n=vec3(m.x,m.y*cp-m.z*sp,m.y*sp+m.z*cp);
  vec3 v=vec3(q.x,q.y*cp-q.z*sp,q.y*sp+q.z*cp);
  float k=5./(5.-v.z);
  vec2 t=(pos.xy+vec2(v.x,-v.y)*pos.z*k)/tela*2.-1.;
  gl_Position=vec4(t.x,-t.y,-v.z*.2,1.);
}`,i=`#version 300 es
precision highp float;
in vec3 n,w;
in vec2 uv;
in float dentro;
uniform sampler2D tx;
uniform float giro,H,disco,brilho,seco,fogo,esm,base,umido,t;
uniform vec3 amb;
out vec4 c;
float ru(vec2 p){
  return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);
}
float rs(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(ru(i),ru(i+vec2(1,0)),f.x),mix(ru(i+vec2(0,1)),ru(i+vec2(1,1)),f.x),f.y);
}
void main(){
  vec3 L=normalize(vec3(-.62,.62,.62));
  if(disco>0.){
    float r=length(uv),a=atan(uv.x,uv.y);
    if(disco<base*2.9&&umido<0.){
      float s=smoothstep(2.7*base,base*.75,length(uv-vec2(.1,-.04)*base*2.));
      c=vec4(vec3(.1,.02,.03),1.)*s*s*.42;
      return;
    }
    float R0=disco*.98;
    float al=smoothstep(R0,R0-.012,r);
    float an=.5+.5*sin(r*150.)*.5+.2*sin(r*41.);
    vec3 k=mix(vec3(.33,.25,.25),vec3(.62,.51,.49),an*.55+.2);
    float b=pow(abs(cos(a-.7)),14.)*.45+pow(abs(cos(a+.95)),30.)*.25;
    k+=b;
    k*=.82+.18*rs(vec2(a*3.-giro*3.,r*20.));
    float lama=smoothstep(.55,.75,rs(vec2((a-giro)*2.2,r*9.)))*smoothstep(R0,base,r);
    k=mix(k,vec3(.55,.4,.35),lama*.7);
    k*=1.-.62*smoothstep(base*1.75,base*.9,length(uv-vec2(.06,-.02)));
    k=mix(k,k*vec3(.55,.2,.12)+vec3(.55,.13,.02)*smoothstep(base*2.6,base,r),fogo);
    k*=mix(.8,1.,smoothstep(R0,R0-.05,r));
    c=vec4(k,1.)*al;
    return;
  }
  vec3 m=normalize(n);
  float a=uv.x-giro/6.28318,y=uv.y;
  vec3 tex=pow(texture(tx,vec2(a*3.,clamp(y,.004,.985))).rgb,vec3(2.2));
  float cru=1.-smoothstep(-.015,.015,esm-y-.03*(rs(vec2(a*14.,1.))-.5));
  float an=sin(w.y*120.+a*6.28)+.6*sin(w.y*61.-a*6.28);
  vec3 liso=m;
  m.y+=an*.06*cru*(1.-.45*seco)*(1.-dentro);
  m=normalize(m);
  float g=rs(vec2(a*260.,y*170.))*.5+rs(vec2(a*70.,y*50.))*.5;
  vec3 barro=mix(vec3(.27,.155,.115),vec3(.66,.38,.27),seco)*(.86+.28*g);
  vec3 al=mix(tex,barro,cru);
  float d=dot(m,L),dif=smoothstep(-.35,1.,d);
  float ceu=.5+.5*m.y;
  vec3 luz=vec3(1.12,1.06,1.)*dif*1.12+amb*(.30+.2*ceu)+vec3(.9,.95,1.)*pow(max(0.,m.x),3.)*.13;
  luz*=mix(.55,1.,smoothstep(0.,.2,w.y/max(H,.1)));
  vec3 k=al*luz;
  vec3 v=vec3(0,0,1),r=reflect(-v,normalize(mix(m,liso,.8)));
  float gl=mix(brilho,mix(.5,.05,seco),cru);
  vec2 q=(r.xy-vec2(-.62,.42));
  float jan=smoothstep(.17,.13,abs(q.x))*smoothstep(.27,.22,abs(q.y))*(1.-.75*smoothstep(.022,.012,abs(q.x)))*(1.-.75*smoothstep(.022,.012,abs(q.y+.03)));
  float largo=exp(-dot(q,q)*5.);
  float fr=pow(1.-max(0.,m.z),3.5);
  k+=(jan*.85*gl*gl*(1.-cru)+largo*.16*(gl+.15)+fr*.2*gl)*(1.-dentro)*mix(vec3(1),amb*1.5,.3*fr);
  k*=mix(1.,.34*(1.-.7*smoothstep(0.,.5,y)),dentro);
  if(fogo>0.){
    float ca=fogo*(.42+.3*rs(vec2(sin(a*6.2832)*2.+3.,cos(a*6.2832)*2.+y*4.-t*.7))+.3*pow(max(0.,m.z),1.5)-.16*smoothstep(.5,0.,w.y/max(H,.1)));
    vec3 br=mix(vec3(.5,.02,0.),vec3(1.,.34,.05),smoothstep(.2,.75,ca));
    br=mix(br,vec3(1.,.82,.42),smoothstep(.72,1.05,ca));
    k=mix(k,br*(.6+.42*m.z),smoothstep(0.,.75,fogo));
  }
  c=vec4(pow(clamp(k,0.,1.),vec3(1./2.2)),1.);
}`,a=class{c;modo;e={x:0,y:0,s:1,R:e(()=>.3),H:1,giro:0,gomo:0,seco:1,fogo:0,esm:1.1,brilho:.5,roda:1,disco:.92,ang:.2,torto:0,tex:``,amb:[1,.86,.78]};W=0;A=0;g;d=null;pontos=0;ve=!0;rodando=!1;fim=!1;t0=0;r=1;tintas=new Map;lugar=new Map;programa;olhos=[];constructor(e,t,n={}){this.c=e,this.modo=t,Object.assign(this.e,n),this.g=e.getContext(`webgl2`,{premultipliedAlpha:!0,antialias:!0,alpha:!0}),this.g?this.prepara(this.g):this.d=e.getContext(`2d`);let r=new ResizeObserver(()=>this.mede());r.observe(e);let i=new IntersectionObserver(([e])=>{this.ve=e.isIntersecting,this.acorda()});i.observe(e),this.olhos=[r,i],this.mede()}prepara(e){let t=this.programa=e.createProgram();for(let[n,a]of[[e.VERTEX_SHADER,r],[e.FRAGMENT_SHADER,i]]){let r=e.createShader(n);e.shaderSource(r,a),e.compileShader(r),e.getShaderParameter(r,e.COMPILE_STATUS)||console.error(e.getShaderInfoLog(r)),e.attachShader(t,r)}e.bindAttribLocation(t,0,`p`),e.linkProgram(t),e.useProgram(t);let[n,a]=[112,110],o=[];for(let e=0;e<a;e++)for(let t=0;t<n;t++){let[r,i,s,c]=[t/n,e/a,(t+1)/n,(e+1)/a];o.push(r,i,s,i,r,c,s,i,s,c,r,c)}this.pontos=o.length/2,e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array(o),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA)}usa(e,t){let n=this.g;if(n&&!this.fim&&!this.tintas.has(e)){let r=n.createTexture();n.bindTexture(n.TEXTURE_2D,r),n.texImage2D(n.TEXTURE_2D,0,n.RGBA,n.RGBA,n.UNSIGNED_BYTE,t),n.generateMipmap(n.TEXTURE_2D),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,n.LINEAR_MIPMAP_LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE),this.tintas.set(e,r)}this.acorda()}mede(){let[e,t]=[this.c.clientWidth,this.c.clientHeight];e&&!this.fim&&(this.r=Math.min(devicePixelRatio||1,1.75),[this.W,this.A]=[e,t],[this.c.width,this.c.height]=[e*this.r,t*this.r],this.modo.coube(e,t,this),this.acorda())}acorda(){this.rodando||this.fim||!this.W||(this.rodando=!0,this.t0=0,requestAnimationFrame(e=>this.quadro(e)))}quadro(e){if(this.fim)return;let t=Math.min(.05,this.t0?(e-this.t0)/1e3:.016);this.t0=e;let n=this.modo.anda(t,this);this.pinta(e/1e3%1e3),n&&this.ve?requestAnimationFrame(e=>this.quadro(e)):this.rodando=!1}pinta(e){let{g:t,e:n}=this;if(!t)return this.contorno();let r=(e,...n)=>{this.lugar.has(e)||this.lugar.set(e,t.getUniformLocation(this.programa,e));let r=this.lugar.get(e);n.length===1?t.uniform1f(r,n[0]):n.length===2?t.uniform2f(r,n[0],n[1]):n.length===3?t.uniform3f(r,n[0],n[1],n[2]):t.uniform4f(r,n[0],n[1],n[2],n[3])},i=()=>t.drawArrays(t.TRIANGLES,0,this.pontos);t.viewport(0,0,this.c.width,this.c.height),t.clearColor(0,0,0,0),t.disable(t.DEPTH_TEST),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT),this.lugar.has(`R`)||this.lugar.set(`R`,t.getUniformLocation(this.programa,`R[0]`)),t.uniform1fv(this.lugar.get(`R`),n.R),r(`tela`,this.W,this.A),r(`pos`,n.x,n.y,n.s,0);for(let e of[`H`,`gomo`,`giro`,`ang`,`seco`,`fogo`,`esm`,`brilho`,`torto`])r(e,n[e]);r(`t`,e),r(`amb`,...n.amb);let a=Math.max(n.R[55],n.R[50]);r(`base`,a),r(`umido`,n.roda?1:-1),r(`disco`,n.roda?n.disco:a*2.8),i();let o=this.tintas.get(n.tex);!o&&n.esm>0&&n.fogo<.5||(r(`disco`,0),r(`umido`,0),o&&t.bindTexture(t.TEXTURE_2D,o),t.enable(t.DEPTH_TEST),i())}contorno(){let{d:e,e:t,r:n}=this;if(!e)return;e.setTransform(n,0,0,n,0,0),e.clearRect(0,0,this.W,this.A),e.fillStyle=`#c98a70`,e.beginPath();let r=e=>t.y-t.H*(1-e/55)*t.s;for(let n=0;n<56;n++)e.lineTo(t.x+t.R[n]*t.s,r(n));for(let n=56;n--;)e.lineTo(t.x-t.R[n]*t.s,r(n));e.fill()}get tem3d(){return!!this.g}some(){this.fim=!0;for(let e of this.olhos)e.disconnect();this.g?.getExtension(`WEBGL_lose_context`)?.loseContext()}},o=e=>[1,.86-.36*e,.78-.43*e],s=new Map;function c(e){return s.has(e)||s.set(e,fetch(e).then(e=>e.blob()).then(e=>createImageBitmap(e)).catch(()=>new Promise((t,n)=>{let r=new Image;r.onload=()=>t(r),r.onerror=n,r.src=e}))),s.get(e)}var l=new Map;function u(e,t=!1){return l.has(e)||l.set(e,c(e).then(e=>p(e,t)).catch(()=>null)),l.get(e)}function d(e,t){return e.map((n,r)=>{let[i,a]=[0,0];for(let n=Math.max(0,r-t);n<=Math.min(e.length-1,r+t);n++)i+=e[n],a++;return i/a})}function f(e,t,n,r,i){let a=(e,t,n,r,i,a)=>{let o=new Float32Array(e.length);for(let s=0;s<t;s++)for(let t=0;t<3;t++){let c=a=>e[s*r+Math.min(n-1,Math.max(0,a))*i+t],l=0;for(let e=-a;e<=a;e++)l+=c(e);for(let e=0;e<n;e++)o[s*r+e*i+t]=l/(2*a+1),l+=c(e+a+1)-c(e-a)}return o},o=e;for(let e=0;e<2;e++)o=a(a(o,n,t,t*3,3,r),t,n,3,t*3,i);return o}function p(e,r){let i=Math.min(1,900/e.height),[a,o]=[Math.round(e.width*i),Math.round(e.height*i)],s=document.createElement(`canvas`);[s.width,s.height]=[a,o];let c=s.getContext(`2d`,{willReadFrequently:!0});c.drawImage(e,0,0,a,o);let l=c.getImageData(0,0,a,o).data,u=[];for(let e=0;e<o;e++){let[t,n,r]=[-1,-1,0];for(let i=0;i<a;i++)l[(e*a+i)*4+3]>128&&(t<0&&(t=i),n=i,r++);t>=0&&u.push({l:t,r:n,cheio:r,y:e})}let p=u.length;if(p<60||u.filter(e=>e.cheio<(e.r-e.l)*.93).length>p*.04)return null;let m=u.slice(Math.round(p*.04)).map(e=>(e.l+e.r)/2),h=m.reduce((e,t)=>e+t,0)/m.length;if(Math.sqrt(m.reduce((e,t)=>e+(t-h)**2,0)/m.length)>p*.03)return null;let g=d(Float32Array.from(u,e=>(e.r-e.l)/2),2),_=(e,t,n)=>{let r=Math.max(2,Math.round(p*.006)),i=0;for(;i<p*n&&(g[e+t*(i+r)]-g[e+t*i])/r>2.2;)i++;return i+Math.round(p*.004)},[v,y]=[_(0,1,.12),p-1-Math.max(_(p-1,-1,.05),Math.round(p*.012))],b=y-v,[x,S]=innerWidth<760?[256,320]:[448,512],C=new Float32Array(S),w=new Float32Array(S);for(let e=0;e<S;e++){let t=u[v+Math.round(e/(S-1)*b)];C[e]=(t.r-t.l)/2,w[e]=(t.l+t.r)/2}let[T,E]=[d(C,4),d(w,6)],D=Math.round(x*134/120),O=new Float32Array(D*S*3),k=new Float32Array(S*3);for(let e=0;e<S;e++){let n=u[v+Math.round(e/(S-1)*b)].y,r=new Float32Array(D);for(let i=0;i<D;i++){let o=E[e]+T[e]*Math.sin((i/(D-1)-.5)*134*Math.PI/180),[s,c]=[Math.floor(o),o-Math.floor(o)];for(let o=0;o<3;o++){let u=l[(n*a+t(s,0,a-1))*4+o]*(1-c)+l[(n*a+t(s+1,0,a-1))*4+o]*c;O[(e*D+i)*3+o]=u,r[i]+=u/3}}let i=[...r.subarray(Math.round(D*.2),Math.round(D*.8))].sort((e,t)=>e-t),o=i[i.length>>1],s=0;for(let t=Math.round(D*.2);t<D*.8;t++)if(Math.abs(r[t]-o)<=o*.25+10){for(let n=0;n<3;n++)k[e*3+n]+=O[(e*D+t)*3+n];s++}for(let t=0;t<3;t++)k[e*3+t]/=s||1;for(let t=0;t<D;t++)if(r[t]>o*1.28+14)for(let n=0;n<3;n++)O[(e*D+t)*3+n]=k[e*3+n]}if(r)for(let e=0;e<3;e++){let t=0;for(let n=0;n<S;n++)t+=k[n*3+e]/S;for(let n=0;n<S;n++)k[n*3+e]=k[n*3+e]*.4+t*.6}let A=f(O,D,S,Math.round(D*.045),Math.round(S*.01)),j=r?.25:1.15,M=new ImageData(x,S),N=D-x,P=[0,0,0];for(let e=0;e<S;e++)for(let r=0;r<x;r++){let i=r<N?n(r/N):1;for(let n=0;n<3;n++){let a=r=>k[e*3+n]+j*t(O[(e*D+r)*3+n]-A[(e*D+r)*3+n],-140,22),o=i<1?a(r)*i+a(r+x)*(1-i):a(r);M.data[(e*x+r)*4+n]=o,P[n]+=o/(x*S)}M.data[(e*x+r)*4+3]=255}let F=document.createElement(`canvas`);[F.width,F.height]=[x,S],F.getContext(`2d`).putImageData(M,0,0);let I=Float32Array.from({length:56},(e,t)=>T[Math.round(t/55*(S-1))]/b);return{R:I,prop:2*Math.max(...I),tinta:F,cor:`rgb(${P.map(Math.round).join(`,`)})`}}export{o as i,c as n,a as r,u as t};