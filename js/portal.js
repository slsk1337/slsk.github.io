/* Portal: a raymarched tunnel in plain WebGL. No library, so there is no CDN that can fail. */
(function () {
  'use strict';
  var FRAG = `
precision highp float;
uniform float uT;
uniform float uAsp;
uniform float uSpd;
uniform float uScale;
uniform float uRim;
uniform float uEnter;
uniform float uQual;
uniform vec2  uPar;
varying vec2 vUv;
uniform float uLime;
const float PI=3.14159265;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n2(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),u.x),
             mix(h2(i+vec2(0,1)),h2(i+1.),u.x),u.y);
}
float fbm(vec2 p){
  float v=0.;float a=.5;
  for(int i=0;i<5;i++){v+=a*n2(p);p=p*2.2+vec2(1.7,2.3);a*=.5;}
  return v;
}
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){
  vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i+vec3(0,0,0)),h3(i+vec3(1,0,0)),u.x),
                 mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),u.x),u.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),u.x),
                 mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),u.x),u.y),u.z);
}
float fbm3(vec3 p){
  float v=0.;float a=.5;
  for(int i=0;i<3;i++){v+=a*n3(p);p=p*2.15+vec3(1.7,2.3,1.1);a*=.5;}
  return v;
}
void main(){
  vec2 p=vUv*2.-1.;
  p.x*=uAsp;
  float breathe=sin(uT*1.1)*.010+sin(uT*.43)*.006;
  float PR=(.40+breathe)*uScale;
  float r=length(p);
  float ang=atan(p.y,p.x);
  vec2 wq=vec2(
    fbm(vec2(p.x*7.0+uT*.70,p.y*7.0+2.3))-.5,
    fbm(vec2(p.x*7.0+9.1,p.y*7.0+uT*.62))-.5
  );
  vec2 wq2=vec2(
    fbm(vec2((p.x+wq.x*.08)*9.5+uT*.5,p.y*9.5+5.1))-.5,
    fbm(vec2(p.x*9.5+3.7,(p.y+wq.y*.08)*9.5-uT*.45))-.5
  );
  vec2 pW=p+(wq*.16+wq2*.06);
  float rW=length(pW);
  float inside=smoothstep(PR+.004,PR-.004,rW);
  float rimW=.12*uScale;
  float rimOut=PR+rimW;
  float rimM=(1.-inside)*smoothstep(rimOut+.006,rimOut,rW);
  float rimPos=clamp((rW-PR)/rimW,0.,1.);
  vec3 dp =vec3(.04,.005,.10);
  vec3 pur=vec3(.38,.10,.65);
  vec3 acc=vec3(.55,.22,.88);
  float depthMul=.30+uEnter*1.25;
  float pdep=1.-smoothstep(0.,PR*.98,r);
  vec2 pI=p+uPar*(.17*pdep*pdep);
  float rI=max(length(pI),.0006);
  float sa=-log(max(rI/PR,.0001)+.0001)*2.8-uT*.30;
  float csa=cos(sa),ssa=sin(sa);
  vec2 sp=vec2(pI.x*csa-pI.y*ssa,pI.x*ssa+pI.y*csa);
  float tv=depthMul/max(rI/uScale,.001);
  float tav=tv+uT*uSpd;
  float rfq=5.+fbm(sp*(3.5/PR)+vec2(tav*.055,0.))*5.;
  float ring=pow(abs(sin(tav*rfq)),9.)*1.4;
  float w1=fbm(sp*(5./PR)+vec2(uT*.28,-uT*.38));
  float w2=fbm(sp*(8./PR)+vec2(-uT*.20,uT*.18));
  float wisps=w1*w2*3.2;
  float ct=clamp(rI/PR,0.,1.);
  vec3 tc=mix(dp,pur*.9,wisps*(0.18+smoothstep(.7,.15,ct)*.75))*(ring*.8+wisps*.6+.008);
  float pulse=sin(uT*1.55)*.18+.82;
  tc+=pur*.30*smoothstep(.30,.0,rI/uScale)*pulse*(1.+uEnter*4.0);
  tc*=.025+smoothstep(0.,.5,rI/PR)*.975;
  float sv=fract(tv*.055);
  float stAng=fract((atan(sp.y,sp.x)+3.14159)/(6.28318));
  float sn=h2(vec2(floor(stAng*18.),floor(sv*22.)));
  tc+=pur*.25*step(.974,sn)*smoothstep(.42,.05,rI/PR);
  if(inside>.002){
    vec3 rd=normalize(vec3(p*.85+uPar*.22,-1.45));
    float tstep=.21;
    float tc0=.12;
    vec3 vol=vec3(0.);
    float trans=1.;
    for(int i=0;i<14;i++){
      if(float(i)>=uQual) break;
      vec3 q=rd*tc0;
      float dep=tc0;
      float tw=dep*1.45-uT*(.55+uSpd*.40)-uEnter*2.4;
      float cw=cos(tw),sw=sin(tw);
      vec2 qr=vec2(q.x*cw-q.y*sw,q.x*sw+q.y*cw);
      float rr=length(qr);
      float R=PR*(1.-dep*.17);
      float d=fbm3(vec3(qr*(6.0/PR),dep*.40-uT*(.42+uSpd*.30)));
      d=pow(max(d-.34,0.)*1.9,2.6);
      float shell=exp(-abs(rr-R*.66)*(7.0/PR));
      float dens=d*shell;
      vec3 vc=mix(pur,acc,clamp(d*.7,0.,1.));
      vc*=.30+.95/(1.+dep*dep*.9);
      vol+=vc*dens*trans*tstep*3.0;
      trans*=1.-clamp(dens*tstep*1.8,0.,1.);
      if(trans<.05) break;
      tc0+=tstep;
    }
    tc=tc*(.55+.45*trans)+vol*(.85+uEnter*1.4);
  }
  float rimTurb=fbm(pW*(4.2/PR)+vec2(uT*.85,rimPos*5.+uT*.3));
  float rimDetail=fbm(pW*(11./PR)+vec2(-uT*1.6,rimPos*8.));
  float innerEdge=smoothstep(.75,.0,rimPos)*.9;
  float flow1=pow(max(0.,sin(ang*3.+uT*.9+fbm(vec2(ang*.5,uT*.35))*3.5)),4.)*.7;
  float flow2=pow(max(0.,sin(ang*5.-uT*.65+fbm(vec2(ang*.7,uT*.4))*3.)),5.)*.5;
  float crk=pow(max(0.,sin(ang*18.+uT*3.8+fbm(vec2(ang*.8,uT*.45))*9.)),18.)*.25;
  float rimBright=(rimTurb*rimDetail*2.2+innerEdge+flow1+flow2)*.55;
  vec3 rc=mix(dp,pur,rimBright)*uRim;
  rc+=pur*crk*.8*uRim;
  float rimShape=smoothstep(0.,.10,rimPos)*smoothstep(1.,.22,rimPos);
  float rAlpha=rimM*((innerEdge*.45+rimTurb*.25*rimShape+flow1*.3+flow2*.22+crk*.2+.14)*uRim);
  float od=max(0.,rW-PR);
  float og=exp(-od*9.0)*.18;
  vec3 gc=pur*.45;
  float td=0.;
  for(int i=0;i<7;i++){
    float ta=float(i)*(2.*PI/7.)+uT*.13+h2(vec2(float(i),3.))*PI;
    float da=ang-ta;
    da=mod(da+PI,2.*PI)-PI;
    float tlen=PR+.07+h2(vec2(float(i),6.))*.14;
    float inR=step(PR*.96,rW)*step(rW,tlen);
    float tf=max(0.,1.-(rW-PR*.96)/(tlen-PR*.96));
    td+=exp(-da*da*130.)*inR*tf*.5;
  }
  // The far end of the tunnel already carries the next page's lime
  float core=smoothstep(.52,.0,rI/PR);
  tc+=vec3(.64,.90,.21)*uLime*core*core*(.35+wisps*.9);
  vec3 col=tc*inside;
  col+=rc*rimM;
  col+=gc*og*(1.-inside);
  col+=pur*.55*td;
  float alpha=inside;
  alpha=max(alpha,rAlpha);
  alpha=max(alpha,og*.52*(1.-inside));
  alpha=max(alpha,td*.7);
  gl_FragColor=vec4(col,clamp(alpha,0.,1.));
}
`;
  var VERT = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';

  document.addEventListener('DOMContentLoaded', function () {
    var sect = document.documentElement.classList.contains('cine') ? null : document.querySelector('.portal'); /* js/film.js draws its own */
    var link = sect && sect.querySelector('a');
    var canvas = sect && sect.querySelector('canvas');
    if (!canvas) return;
    var calm = SLSK.calm, small = innerWidth <= 760;
    var gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    var U = { uT: 0, uAsp: 1, uSpd: .65, uScale: 1, uRim: 1, uEnter: 0, uLime: .16, uQual: small ? 7 : 14 };
    var hover = 0, entering = false, px = 0, py = 0, tx = 0, ty = 0;

    if (gl && build()) sect.classList.add('gl'); else gl = null; /* the CSS ring stays as the fallback */

    var loc, scale, raf = 0, t0 = performance.now(), last = 0, slow = 0, seen = 0;
    function build() {
      function sh(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('Portal shader:', gl.getShaderInfoLog(s)); return null; }
        return s;
      }
      var v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG);
      if (!v || !f) return false;
      var prog = gl.createProgram();
      gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var a = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      loc = { uPar: gl.getUniformLocation(prog, 'uPar') };
      Object.keys(U).forEach(function (k) { loc[k] = gl.getUniformLocation(prog, k); });
      return true;
    }
    function size() {
      if (!gl) return;
      scale = scale || Math.min(devicePixelRatio || 1, small ? 1 : 1.25);
      canvas.width = Math.max(1, Math.round(sect.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(sect.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      U.uAsp = canvas.width / canvas.height;
    }
    function draw(now) {
      U.uT = (now - t0) / 1000;
      px += (tx - px) * .075; py += (ty - py) * .075;
      if (!entering) U.uLime += ((hover ? .85 : .16) - U.uLime) * .06;
      var drift = entering ? 0 : .34;
      Object.keys(U).forEach(function (k) { gl.uniform1f(loc[k], U[k]); });
      gl.uniform2f(loc.uPar, px + Math.cos(U.uT * .23) * drift, -py + Math.sin(U.uT * .19) * drift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function tick(now) {
      raf = requestAnimationFrame(tick);
      /* Weak GPU: trade pixels for smoothness, twice at most. */
      var dt = now - last; last = now;
      if (++seen > 12 && dt < 400) { slow += dt > 30 ? 1 : -.5; if (slow < 0) slow = 0; if (slow > 24 && scale > .45) { scale *= .66; slow = 0; seen = 0; size(); } }
      draw(now);
    }
    function start() { if (!raf && gl) { seen = 0; last = performance.now(); raf = requestAnimationFrame(tick); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    if (gl) {
      size();
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop(); sect.classList.remove('gl'); });
      canvas.addEventListener('webglcontextrestored', function () { if (build()) { sect.classList.add('gl'); size(); start(); } });
      new ResizeObserver(function () { size(); draw(performance.now()); }).observe(sect);
      if (!calm) new IntersectionObserver(function (e) { if (e[0].isIntersecting) start(); else stop(); }).observe(sect);
    }

    link.addEventListener('pointerenter', function () { hover = 1; });
    link.addEventListener('pointerleave', function () { hover = 0; if (!entering) tx = ty = 0; });
    link.addEventListener('pointermove', function (e) {
      if (entering || e.pointerType === 'touch') return;
      var r = sect.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = ((e.clientY - r.top) / r.height - .5) * 2;
    }, { passive: true });

    /* Step through: the tunnel swallows the screen, then the next page opens. */
    link.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      if (entering) return;
      if (!gl || calm || !window.gsap) return SLSK.leave(link.href);
      entering = true; tx = ty = 0;
      document.body.style.overflow = 'hidden';
      scrollTo({ top: sect.offsetTop, behavior: 'smooth' });
      gsap.timeline({ onComplete: function () { SLSK.leave(link.href, 380); } })
        .to(sect.querySelectorAll('h2, .lede'), { opacity: 0, duration: .25 }, 0)
        .to(U, { uEnter: 1, duration: .95, ease: 'power2.in' }, 0)
        .to(U, { uScale: 1.4, duration: .7, ease: 'power1.in' }, 0)
        .to(U, { uSpd: 13, duration: 1.05, ease: 'power3.in' }, .05)
        .to(U, { uLime: 2.6, duration: 1.1, ease: 'power2.in' }, .05)
        .to(U, { uScale: 5, duration: .45, ease: 'power3.in' }, .72);
    });
    addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      entering = false; U.uEnter = 0; U.uScale = 1; U.uSpd = .65; U.uLime = .16;
      if (window.gsap) gsap.set(sect.querySelectorAll('h2, .lede'), { opacity: 1 });
    });
  });
})();
