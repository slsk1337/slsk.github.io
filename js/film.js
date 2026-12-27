/* The homepage film: one WebGL take driven by scroll.
   1. Hero      Goku stands in front of the SLSK lettering, live-keyed out of the video.
   2. Impact    A manga impact frame, then the picture breaks into shards.
   3. Reel      The camera is inside a coil of film and whip-pans from edit to edit.
   4. Funnel    It tips over and looks down the coil, which pours into the phone.
   5. js/acts.js holds the second half: layers, portal, finale.
   Without WebGL, or with reduced motion, <html> gets .nofilm and CSS shows a still version. */
import * as T from '../vendor/three.module.min.js';
import { acts, clamp, mix, ramp, smooth, VERT, POST, star } from './acts.js';

const $ = s => document.querySelector(s), root = document.documentElement, canvas = $('#film');
const whip = t => t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2;

/* Width / height of each loop in assets/loop. The first five cells the camera stops at. */
const CLIPS = [['rengoku', 1120 / 624], ['bluelock', 640 / 960], ['heartbeat', 720 / 900], ['hashira', 720 / 892], ['edit1', 1120 / 630]];

let dead = false;
function still() {
  dead = true; root.classList.remove('film', 'cine'); root.classList.add('nofilm'); if (canvas) canvas.remove();
  document.querySelectorAll('.cap').forEach(el => { el.inert = false; });
  document.querySelectorAll('.open-in, .compare header, .wipe, .peel, .portal .words, .community .in').forEach(el => { el.style.opacity = el.style.visibility = ''; });
  const l = $('.compare .lede'); if (l) l.textContent = 'Raw footage in, cinematic edit out. Drag the line to see what changes.';
  if (window.ScrollTrigger) window.ScrollTrigger.refresh();
}
let gl = null;
if (!window.SLSK.calm) {
  try { gl = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (_) { /* no WebGL */ }
}
if (gl) film(gl); else still();

function film(gl) {
  root.classList.add('cine');
  T.ColorManagement.enabled = false;
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.autoClear = false;
  const small = Math.min(innerWidth, innerHeight) < 700;
  let W = 1, H = 1, A = 1, ratio = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75); const low = Math.max(.75, ratio * .7);
  const INK = new T.Color(0x07070c);

  /* ---------- Video sources: a still first, the video once it has a frame ---------- */
  const loader = new T.TextureLoader();
  function source(poster, src, uniform) {
    const v = document.createElement('video');
    v.muted = v.loop = v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'none';
    const o = { v, on: false, loaded: false };
    o.still = loader.load(poster, t => { t.minFilter = T.LinearFilter; t.generateMipmaps = false; if (!o.live) uniform.value = t; o.loaded = true; o.onstill && o.onstill(); });
    o.play = want => {
      if (want === o.on || window.SLSK.frugal) return;
      o.on = want;
      if (want) { if (!v.src) v.src = src; const p = v.play(); if (p) p.catch(() => { o.on = false; }); } else v.pause();
    };
    /* Start the decoder and hand over one frame ahead of time, so the first real play does not hitch. */
    o.prime = () => { if (o.primed || o.on || window.SLSK.frugal) return; o.primed = true; if (!v.src) v.src = src; const p = v.play(); if (p) p.catch(() => {}); };
    v.addEventListener('playing', () => {
      if (o.live) return;
      const go = () => { if (o.live) return; o.live = new T.VideoTexture(v); o.live.minFilter = T.LinearFilter; o.live.generateMipmaps = false; uniform.value = o.live; gl.initTexture(o.live); if (!o.on) v.pause(); };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(go); else setTimeout(go, 80);
    });
    return o;
  }

  /* ================= Hero ================= */
  const uHero = {
    tVid: { value: null }, tMatte: { value: null }, tInk: { value: null },
    uA: { value: 1 }, uTall: { value: 0 }, uPen: { value: 0 }, uTime: { value: 0 }, uZoom: { value: 1 }, uMouse: { value: new T.Vector2() },
    uManga: { value: 0 }, uFlash: { value: 0 }, uSpread: { value: 0 }, uHit: { value: new T.Vector2(0, .15) }, uBurst: { value: 0 }, uCrack: { value: 0 }
  };
  const heroFrag = /* glsl */`
    precision highp float;
    uniform sampler2D tVid, tMatte, tInk; uniform float uA, uTall, uPen, uTime, uZoom, uManga, uFlash, uSpread; uniform vec2 uMouse, uHit;
    varying vec2 vUv; varying vec3 vN; varying float vSide;
    float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
    /* Cover-fit. On tall screens the picture sits lower and its light runs up behind the letters. */
    vec2 fit(vec2 uv) {
      uv.y = mix(uv.y, uv.y / .77, uTall);
      float a = mix(uA, uA / .77, uTall), v = 16. / 9.;
      vec2 s = a > v ? vec2(1., v / a) : vec2(a / v, 1.);
      vec2 f = vec2(.503, mix(.53, .5, uTall));
      vec2 r = (uv - vec2(.5, .5)) * s / uZoom + vec2(f.x, .5);
      return r;
    }
    vec3 picture(vec2 uv) {
      vec2 q = fit(uv);
      float near = texture2D(tMatte, clamp(q, 0., 1.)).g;
      q += uMouse * mix(-.004, .011, near);
      vec2 c = clamp(q, .002, .998);
      vec3 col = texture2D(tVid, c).rgb;
      float over = max(0., q.y - 1.);
      col *= exp(-over * 5.);
      vec4 m = texture2D(tMatte, c);
      float lum = dot(col, vec3(.299, .587, .114));
      float fig = max(m.r, m.g * (1. - smoothstep(.34, .62, lum))) * step(q.y, 1.);
      /* Lettering, between the background and the figure */
      vec2 lu = uv - .5; lu.x *= 1. - uSpread * .16; lu = lu / (1. + uSpread * .1) + .5 - uMouse * vec2(.013, .009);
      vec3 L = texture2D(tInk, lu).rgb;
      float ink = smoothstep(.35, .65, L.r) * smoothstep(0., .012, uPen - L.g);
      float shadow = texture2D(tInk, lu + vec2(-.006, .012)).r * step(L.g, uPen);
      float wet = ink * (1. - smoothstep(0., .1, uPen - L.g)) * step(uPen, 1.08);
      vec3 bg = col * .82;
      bg *= 1. - .45 * shadow * (1. - ink);
      vec3 paint = vec3(.965, .97, 1.) + wet * vec3(-.55, -.25, .3);
      vec3 outc = mix(mix(bg, paint, ink), col * 1.04, fig);
      /* Impact frame: two tones, speed lines, letters stay lit */
      if (uManga > .001) {
        float inv = step(1.5, uManga);
        vec2 p = (uv * 2. - 1.) * vec2(uA, 1.) - uHit; float r = length(p), an = atan(p.y, p.x);
        float id = floor(an * 38.), n = hash(id + floor(uTime * 14.));
        float line = step(.42, n) * smoothstep(.0, .05, r - .42 - n * .55) * step(abs(fract(an * 38.) - .5), .12 + r * .22 * n);
        float body = step(.36 + .1 * hash(floor(uTime * 14.)), lum);
        float t = mix(1. - line, body, max(fig, 0.));
        t = mix(t, 1. - t, inv);
        vec3 man = mix(vec3(.03, .02, .05), vec3(.98), t);
        man = mix(man, vec3(.66, .33, .97), ink * (1. - fig));
        outc = man;
      }
      return outc + uFlash;
    }
    void main() {
      vec3 n = normalize(vN);
      vec3 col = picture(vUv);
      float face = abs(n.z);
      if (vSide > .5) { col = mix(vec3(.55, .75, 1.), vec3(1.), pow(1. - face, 2.)) * (.55 + .6 * abs(n.x + n.y * .5)); }
      else {
        col *= mix(.38, 1., smoothstep(.0, 1., face));
        col += pow(clamp(dot(n, normalize(vec3(.35, .5, .8))), 0., 1.), 40.) * .65 * smoothstep(1., .985, face);
      }
      gl_FragColor = vec4(col, 1.);
    }`;
  const heroPlane = new T.ShaderMaterial({ uniforms: uHero, fragmentShader: heroFrag, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying float vSide; void main() { vUv = uv; vN = vec3(0., 0., 1.); vSide = 0.; gl_Position = vec4(position.xy, 0., 1.); }' });
  const shardMat = new T.ShaderMaterial({ uniforms: uHero, fragmentShader: heroFrag, side: T.DoubleSide, vertexShader: /* glsl */`
    attribute vec2 aC; attribute vec4 aR; attribute float aSide;
    uniform float uA, uBurst, uCrack; uniform vec2 uHit;
    varying vec2 vUv; varying vec3 vN; varying float vSide;
    vec3 turn(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
    void main() {
      vUv = ((aC + position.xy) / vec2(uA, 1.) + 1.) * .5; vSide = aSide;
      vec2 out2 = aC - uHit; float d = length(out2);
      float t = max(0., uBurst * 1.75 - d * .3 - aR.x * .16), e = t * t * (1.25 + aR.w);
      vec3 k = normalize(aR.yzw * 2. - 1. + .001);
      float a = e * (1.6 + aR.x * 4.) + uCrack * (aR.y - .5) * .09;
      vec3 p = turn(position * (1. - .014 * uCrack) * (1. - .55 * smoothstep(1.2, 2.6, e)), k, a);
      vN = turn(normal, k, a);
      p.xy += aC + normalize(out2 + .0001) * e * (.35 + aR.y * .9) + uHit * 0.;
      p.z += e * (.55 + aR.z * 2.1) + uCrack * (aR.z - .5) * .05;
      p.y -= e * e * .07;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }` });
  const heroScene = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2), heroPlane); quad.frustumCulled = false;
  const heroCam = new T.PerspectiveCamera(40, 1, .05, 30); heroCam.position.z = 1 / Math.tan(20 * Math.PI / 180);
  let shards = null;
  heroScene.add(quad);
  loader.load('assets/img/matte.png', t => { t.minFilter = T.LinearFilter; t.generateMipmaps = false; uHero.tMatte.value = t; });
  const hero = source('assets/poster/hero.webp', innerWidth * ratio > 1500 ? 'assets/video/hero-xl.mp4' : 'assets/video/hero.mp4', uHero.tVid);

  /* Voronoi cells, tighter around the point of impact, extruded into thin glass. */
  function breakGlass() {
    if (shards) { heroScene.remove(shards); shards.geometry.dispose(); }
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const hit = uHero.uHit.value, pts = [[hit.x, hit.y]];
    for (let r = .13, k = 0; r < A + 1.4; r *= 1.38, k++) {
      const n = 7 + k * 2;
      for (let i = 0; i < n; i++) { const an = (i + rnd() * .75) / n * 6.283 + k, q = r * (1 + (rnd() - .5) * .3), x = hit.x + Math.cos(an) * q, y = hit.y + Math.sin(an) * q; if (Math.abs(x) < A * 1.08 && Math.abs(y) < 1.08) pts.push([x, y]); }
    }
    const pos = [], nor = [], cen = [], ran = [], sid = [], B = 1.02, Z = -.035;
    pts.forEach((c, i) => {
      let poly = [[-A * B, -B], [A * B, -B], [A * B, B], [-A * B, B]];
      pts.forEach((o, j) => {
        if (i === j || !poly.length) return;
        const mx = (c[0] + o[0]) / 2, my = (c[1] + o[1]) / 2, nx = o[0] - c[0], ny = o[1] - c[1], side = p => (p[0] - mx) * nx + (p[1] - my) * ny, next = [];
        for (let a = 0; a < poly.length; a++) {
          const p = poly[a], q = poly[(a + 1) % poly.length], sp = side(p), sq = side(q);
          if (sp <= 0) next.push(p);
          if (sp * sq < 0) { const t = sp / (sp - sq); next.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); }
        }
        poly = next;
      });
      if (poly.length < 3) return;
      const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length, R = [rnd(), rnd(), rnd(), rnd()];
      const put = (x, y, z, n, s) => { pos.push(x - cx, y - cy, z); nor.push(...n); cen.push(cx, cy); ran.push(...R); sid.push(s); };
      for (let a = 0; a < poly.length; a++) {
        const p = poly[a], q = poly[(a + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey) || 1, n = [ey / l, -ex / l, 0];
        put(cx, cy, 0, [0, 0, 1], 0); put(p[0], p[1], 0, [0, 0, 1], 0); put(q[0], q[1], 0, [0, 0, 1], 0);
        put(p[0], p[1], 0, n, 1); put(p[0], p[1], Z, n, 1); put(q[0], q[1], 0, n, 1);
        put(q[0], q[1], 0, n, 1); put(p[0], p[1], Z, n, 1); put(q[0], q[1], Z, n, 1);
      }
    });
    const g = new T.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
    at('position', pos, 3); at('normal', nor, 3); at('aC', cen, 2); at('aR', ran, 4); at('aSide', sid, 1);
    shards = new T.Mesh(g, shardMat); shards.frustumCulled = false; heroScene.add(shards);
  }

  /* Lettering is laid out per screen shape: two letters each side of him, or a masthead on phones. */
  const letters = new Image(), sheet = document.createElement('canvas'), ctx = sheet.getContext('2d');
  letters.onload = layInk; letters.src = 'assets/img/letters.png';
  function layInk() {
    if (!letters.naturalWidth || !(M.o > 0 || H > 1)) return;
    const w = sheet.width = A > 1 ? 1536 : 900, h = sheet.height = Math.round(w / A), tall = A < .8;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighten';
    const spots = tall ? [[.17, .185], [.4, .175], [.61, .195], [.84, .185]] : [[.14, .43], [.315, .45], [.69, .47], [.865, .44]];
    const lh = tall ? Math.min(h * .22, w * .46) : Math.min(h * .84, w * .47), lw = lh * .75;
    spots.forEach((s, i) => ctx.drawImage(letters, i * 420, 0, 420, 560, s[0] * w - lw / 2, s[1] * h - lh / 2, lw, lh));
    /* Pen time runs 0..1 inside each letter; spread the four across one signature. */
    const im = ctx.getImageData(0, 0, w, h), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i] && !d[i + 1]) continue;
      const x = (i / 4 % w) / w; let k = 0, best = 9; spots.forEach((s, n) => { const e = Math.abs(s[0] - x); if (e < best) { best = e; k = n; } });
      d[i + 1] = (k + d[i + 1] / 255) / 4 * 250;
    }
    ctx.putImageData(im, 0, 0); ctx.globalCompositeOperation = 'source-over';
    if (uHero.tInk.value) uHero.tInk.value.dispose();
    const t = new T.CanvasTexture(sheet); t.minFilter = T.LinearFilter; t.generateMipmaps = false; uHero.tInk.value = t;
  }

  /* ================= Reel ================= */
  const R = 5, PITCH = 3.25, HALF = 1.38, GAP = .13, N = CLIPS.length;
  const uReel = { uCell: { value: 0 }, uDim: { value: 0 }, uTime: { value: 0 }, uInk: { value: INK }, tEdge: { value: null } };
  CLIPS.forEach((_, i) => { uReel['t' + i] = { value: null }; });
  const cut = small ? '-s' : '';
  const clips = CLIPS.map((c, i) => source('assets/loop/' + c[0] + '.webp', 'assets/loop/' + c[0] + cut + '.mp4', uReel['t' + i]));

  const cells = [], stops = [];
  (function () {
    const LEAD = 9, STEP = 6, TAIL = 62, total = LEAD + STEP * N + TAIL; let last = -1, k = 2;
    for (let i = 0; i < total; i++) {
      let id = -1; const j = i - LEAD;
      if (j >= 0 && j % STEP === 0 && j / STEP < N) { id = j / STEP; stops.push(i); }
      else { do { k = (k + 2) % N; } while (k === last || ((j + 1) % STEP === 0 && k === (j + 1) / STEP)); id = k; }
      cells.push({ id }); last = id;
    }
  })();
  const coil = new T.Group();
  (function wind() {
    const pos = [], uv = [], info = [], nor = [], idx = [], b = PITCH / 6.28318;
    let th = 0, r = R, y = 0, phi = 0, s = 0; const funnelAt = stops[N - 1] + 5;
    const rib = (cell, u, len) => {
      const al = Math.atan2(b, r), sa = Math.sin(al), ca = Math.cos(al), sp = Math.sin(phi), cp = Math.cos(phi);
      [-HALF, HALF].forEach(q => {
        const t2 = th + q * sa / r, r2 = r + q * ca * sp, y2 = y + q * ca * cp;
        pos.push(Math.cos(t2) * r2, y2, Math.sin(t2) * r2); nor.push(-Math.cos(t2) * cp, sp, -Math.sin(t2) * cp); uv.push(u, q); info.push(cell, cells[cell].id, s, len);
      });
    };
    cells.forEach((c, i) => {
      const len = CLIPS[c.id][1] * 2 + GAP, n = Math.max(5, Math.ceil(len / .24)), base = pos.length / 3;
      for (let k = 0; k <= n; k++) {
        rib(i, k / n, len);
        if (k === n) break;
        const ds = len / n, dt = ds / Math.hypot(r, b), dw = b * dt;
        if (k === Math.floor(n / 2)) Object.assign(c, { th: th + dt * (n / 2 - k), y: y - dw * (n / 2 - k), roll: Math.atan2(b, r), ar: CLIPS[c.id][1] });
        th += dt; s += ds;
        if (i >= funnelAt) phi = Math.min(.3, phi + dw * .06);
        y -= dw * Math.cos(phi); r = Math.max(.42, r - dw * Math.sin(phi));
      }
      for (let k = 0; k < n; k++) { const a = base + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const g = new T.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aInfo', new T.Float32BufferAttribute(info, 4));
    const m = new T.ShaderMaterial({ uniforms: uReel, side: T.DoubleSide,
      vertexShader: 'attribute vec4 aInfo; varying vec2 vUv; varying vec4 vI; varying vec3 vP, vN; void main() { vUv = uv; vI = aInfo; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */`
        precision highp float;
        uniform sampler2D t0, t1, t2, t3, t4, tEdge; uniform float uCell, uDim; uniform vec3 uInk;
        varying vec2 vUv; varying vec4 vI; varying vec3 vP, vN;
        float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        void main() {
          float y = vUv.y, x = (vUv.x - .5) * vI.w, w = vI.w * .5 - ${(GAP / 2).toFixed(3)};
          float hole = box(vec2((fract(vI.z / .3) - .5) * .3, abs(y) - 1.215), vec2(.075, .062), .025);
          if (hole < 0.) discard;
          vec2 q = vec2((x + w) / (2. * w), (y + 1.) * .5);
          int id = int(vI.y + .5); vec3 c;
          if (id == 0) c = texture2D(t0, q).rgb; else if (id == 1) c = texture2D(t1, q).rgb; else if (id == 2) c = texture2D(t2, q).rgb; else if (id == 3) c = texture2D(t3, q).rgb; else c = texture2D(t4, q).rgb;
          float d = box(vec2(x, y), vec2(w, 1.), .05), px = fwidth(d) + .0001, in_ = 1. - smoothstep(-px, px, d);
          float me = 1. - smoothstep(.3, 1.4, abs(vI.x - uCell));
          c *= mix(.42, 1.06, me);
          vec3 n = normalize(vN), v = normalize(-vP); if (!gl_FrontFacing) n = -n;
          float sheen = pow(1. - abs(dot(n, v)), 3.);
          vec3 base = vec3(.055, .04, .045) + vec3(.2, .17, .24) * sheen;
          base += texture2D(tEdge, vec2(vI.z / 6., y > 0. ? (y - 1.02) / .11 : (y + 1.13) / .11)).rgb * vec3(1., .62, .2) * step(1.02, abs(y)) * step(abs(y), 1.13) * .85;
          base += smoothstep(.02, 0., hole) * .1 + smoothstep(.02, 0., 1.38 - abs(y)) * .12;
          vec3 col = mix(base, c, in_) + sheen * .1;
          float far = smoothstep(5.5, 21., length(vP));
          col = mix(col, uInk, far * .93) * (1. - uDim);
          gl_FragColor = vec4(col, 1.);
        }` });
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; coil.add(mesh);
    const e = document.createElement('canvas'); e.width = 1024; e.height = 20; const x = e.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 20); x.fillStyle = '#fff'; x.font = '700 17px Archivo, Arial, sans-serif';
    [['SLSK SAFETY FILM', 10], ['▸ 12', 300], ['HOVOC 5219', 430], ['▸ 12A', 660], ['▮▯▮▮▯▮', 800]].forEach(t => x.fillText(t[0], t[1], 16));
    const et = new T.CanvasTexture(e); et.wrapS = T.RepeatWrapping; et.anisotropy = 4; uReel.tEdge.value = et;
  })();
  const reelScene = new T.Scene(); reelScene.add(coil);
  const cam = new T.PerspectiveCamera(50, 1, .08, 60);
  (function dust() {
    const p = []; for (let i = 0; i < 420; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * 4.4; p.push(Math.cos(a) * q, 2 - Math.random() * 34, Math.sin(a) * q); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    const m = new T.ShaderMaterial({ uniforms: { uTime: uReel.uTime, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'uniform float uTime; varying float vA; void main() { vec3 q = position; q += .25 * sin(uTime * .3 + position.yzx * 3.); vec4 p = modelViewMatrix * vec4(q, 1.); vA = smoothstep(9., 1., -p.z) * smoothstep(.3, 1.2, -p.z); gl_PointSize = clamp(26. / -p.z, 1., 16.); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .93, .82) * smoothstep(.5, .1, d) * vA * .3, 1.); }' });
    const pt = new T.Points(g, m); pt.frustumCulled = false; reelScene.add(pt);
  })();

  /* ================= Finish: motion blur, channel split, grain ================= */
  const rt = new T.WebGLRenderTarget(4, 4, { samples: 2, minFilter: T.LinearFilter, generateMipmaps: false });
  /* Only the coil, the glass and the layers have edges worth smoothing. Full-screen scenes use a plain target,
     and the dimmed coil behind the phone is drawn small and at half rate. */
  const plain = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false });
  const back = new T.WebGLRenderTarget(4, 4, { samples: 2, minFilter: T.LinearFilter, generateMipmaps: false });
  let into = rt, odd = false;
  const uPost = { tIn: { value: rt.texture }, uBlur: { value: new T.Vector2() }, uSplit: { value: 0 }, uZoomB: { value: 0 }, uTime: { value: 0 }, uC: { value: new T.Vector2(.5, .5) }, uFade: { value: 0 }, uPx: { value: new T.Vector2() } };
  const post = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: uPost, depthTest: false, depthWrite: false,
    vertexShader: VERT, fragmentShader: POST })); post.frustumCulled = false;
  const postScene = new T.Scene(), flat = new T.Camera(); postScene.add(post);

  /* ================= Scroll to camera ================= */
  const open = $('#top'), reel = $('#reel'), works = $('#works'), comp = $('.compare'), port = $('.portal'), comm = $('.community'), cont = $('.contact'), names = Array.from(document.querySelectorAll('.cap')), phone = $('.phone'), side = $('.open-in');
  let M = {}, sy = scrollY, lastTh = 0, lastY = 0, t0 = performance.now(), born = 0, slow = 0, frames = 0, aim = [0, 0], cap = -2, warm = 0;
  const mouse = new T.Vector2(), want = new T.Vector2(), P = new T.Vector3(), P2 = new T.Vector3(), Qh = new T.Quaternion(), Qd = new T.Quaternion(), mat = new T.Matrix4(), V = new T.Vector3(), UP = new T.Vector3(0, 1, 0), O = new T.Vector3();
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') want.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); }, { passive: true });

  function measure() {
    const top = el => el.getBoundingClientRect().top + scrollY;
    M = { o: open.offsetHeight - H, r0: top(reel), r: reel.offsetHeight - H, w0: top(works), w: works.offsetHeight - H, c0: top(comp), c: comp.offsetHeight - H, p0: top(port), p: port.offsetHeight - H, k0: top(comm), k: comm.offsetHeight - H, g0: top(cont) };
  }
  function pixels() { gl.setPixelRatio(ratio); gl.setSize(W, H, false); const w = Math.round(W * ratio), h = Math.round(H * ratio); rt.setSize(w, h); plain.setSize(w, h); back.setSize(w * .6 | 0, h * .6 | 0); }
  function size() {
    const w = root.clientWidth, h = $('.pin').offsetHeight || innerHeight;
    if (!w || !h) return; /* opened in a background tab: wait for a real size */
    if (w === W && h === H) { measure(); return; }
    W = w; H = h; A = W / H;
    pixels(); S.size(A);
    heroCam.aspect = cam.aspect = A; heroCam.updateProjectionMatrix(); cam.updateProjectionMatrix();
    uHero.uA.value = A; uHero.uTall.value = A < .8 ? 1 : 0; uHero.uHit.value.set(0, A < .8 ? .12 : .25);
    /* The chibi floats where the phone will come out. */
    works.style.setProperty('--px', (phone.offsetLeft + phone.offsetWidth / 2) + 'px');
    layInk(); breakGlass(); measure();
  }
  /* How far back the camera stands so a frame fills the screen without spilling over. */
  function stand(ar) {
    const t = Math.tan(cam.fov * Math.PI / 360), byH = 2 / ((A < .8 ? .52 : .74) * 2 * t), byW = 2 * ar / ((A < .8 ? (ar > 1 ? 1.35 : .86) : .74) * 2 * t * A);
    return Math.max(byH, byW);
  }
  function pose(i) { const c = cells[stops[i]]; return { th: c.th, y: c.y, d: stand(c.ar), roll: c.roll, x: A < .8 ? 0 : c.ar > 1 ? .06 : .14, cell: stops[i] }; }

  function frame(now) {
    if (dead) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - t0) / 1000); t0 = now;
    if (document.hidden || !(M.o > 0)) return;
    if (!dive) { sy += (scrollY - sy) * (1 - Math.exp(-dt * 10)); if (Math.abs(scrollY - sy) < .3) sy = scrollY; }
    const time = now / 1000; mouse.lerp(want, 1 - Math.exp(-dt * 5));

    /* --- where are we --- */
    const k = clamp(sy / M.o), r = clamp((sy - M.r0) / M.r), tip = smooth(ramp(sy, M.w0 - H * .95, M.w0 + H * .25)), w = clamp((sy - M.w0) / M.w);
    const heroOn = k < 1;
    const burst = ramp(k, .47, 1), covered = burst <= 0;

    /* Build shaders and upload stills while the lettering is being written, so the first shatter does not hitch. */
    if (born && warm < 6 && now - born > 300 + warm * 260) {
      if (!warm) { gl.compile(reelScene, cam); shards.visible = true; gl.compile(heroScene, heroCam); }
      else if (clips[warm - 1].still.image) gl.initTexture(clips[warm - 1].still);
      if (warm === 5) { gl.setRenderTarget(rt); gl.render(reelScene, cam); if (shards) { shards.visible = true; gl.render(heroScene, heroCam); } }
      warm++;
    }
    if (!born && !heroOn) { born = now - 1500; root.classList.add('film'); uPost.uFade.value = 1; } /* opened part-way down */
    if (heroOn) {
      hero.play(true);
      if (!born && uHero.tVid.value && uHero.tMatte.value && uHero.tInk.value) { born = now; root.classList.add('film'); }
      const age = born ? (now - born) / 1000 : 0;
      uPost.uFade.value = clamp(age / .35);
      const u = uHero; u.uTime.value = time; u.uMouse.value.copy(mouse);
      u.uPen.value = age < .25 ? 0 : clamp((age - .25) / 1.5) * 1.2;
      const land = Math.exp(-Math.max(0, age - 1.55) * 5) * (age > 1.55 ? 1 : 0);
      u.uFlash.value = land * .55;
      u.uZoom.value = 1.02 + .06 * Math.exp(-age * 1.6) + smooth(ramp(k, 0, .4)) * .3 + land * .025 + (k > .36 ? .08 : 0);
      u.uSpread.value = ramp(k, 0, .4);
      u.uManga.value = k > .36 && k < .425 ? 1 : k >= .425 && k < .48 ? 2 : 0;
      if (k >= .48 && k < .52) u.uFlash.value = .35 * (1 - (k - .48) / .04);
      u.uCrack.value = ramp(k, .425, .47) + burst; u.uBurst.value = burst;
      quad.visible = k < .425; if (shards) shards.visible = !quad.visible;
    } else hero.play(false);

    /* --- reel camera --- */
    const seg = Math.min(r * N, N - .0001), i = Math.floor(seg), f = seg - i, a = pose(i), b = pose(Math.min(N - 1, i + 1)), e = i < N - 1 ? whip(ramp(f, .52, 1)) : 0;
    const arc = Math.sin(e * Math.PI), enter = 1 - smooth(clamp(burst * 1.15)), hold = clamp(f / .55) - .5;
    const th = mix(a.th, b.th, e) - enter * 1.5 + (1 - e) * hold * .05 + mouse.x * .035, cy = mix(a.y, b.y, e) + enter * 2.4 + mouse.y * .05;
    const dist = mix(a.d, b.d, e) + arc * 1.1 + enter * 3 - hold * .18, xs = mix(a.x, b.x, e);
    V.set(Math.cos(th), 0, Math.sin(th)); P.copy(V).multiplyScalar(R - dist); P.y = cy;
    mat.lookAt(O, V, UP); Qh.setFromRotationMatrix(mat); cam.quaternion.copy(Qh); cam.rotateZ(-mix(a.roll, b.roll, e) + arc * .1 + enter * .5); Qh.copy(cam.quaternion);
    const spin = tip * (w * 5 + time * .1);
    if (tip > 0) {
      mat.lookAt(O, P2.set(mouse.x * .06, -1, mouse.y * .06), V); Qd.setFromRotationMatrix(mat); cam.quaternion.copy(Qh).slerp(Qd, tip);
      P2.set(0, cy - 1.5 - w * 6.5, 0); P.lerp(P2, tip);
    } else cam.quaternion.copy(Qh);
    cam.position.copy(P); coil.rotation.y = spin;
    if (tip > 0 && (w < .25 || w >= 1)) { const q = phone.getBoundingClientRect(); aim = [q.left + q.width / 2 - W / 2, clamp(q.top + q.height / 2, 0, H) - H / 2]; if (w <= 0) aim[1] = 0; }
    const grow = ramp(sy, M.c0 - H, M.c0), past = grow >= 1;
    if (tip > 0) aim[0] *= 1 - smooth(ramp(sy, M.c0 - H * 1.8, M.c0 - H));
    const ox = mix(xs * W, aim[0], tip), oy = mix(A < .8 ? -H * .07 : 0, aim[1], tip);
    cam.setViewOffset(W, H, -ox, -oy, W, H);
    uReel.uCell.value = mix(a.cell, b.cell, e) + tip * 400; uReel.uTime.value = time; uReel.uDim.value = tip * mix(.12, .5, ramp(w, .02, .16));

    /* Whip pan smear: how much of the frame width the camera crossed in one shutter. */
    const step = 1 / 60 / Math.max(dt, .004), hf = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * A);
    const pan = clamp((th - lastTh) * step / hf * .9, -.2, .2) * (1 - tip) * (covered ? 0 : 1); lastTh = th;
    const fall = clamp((cam.position.y - lastY) * step * .5, -.12, .12) * tip; lastY = cam.position.y;
    uPost.uBlur.value.set(-pan, 0);
    uPost.uZoomB.value = Math.abs(fall) + (k > .47 && k < 1 ? .1 * (1 - burst) : 0);
    uPost.uC.value.set(.5 + ox / W, .5 - oy / H);
    uPost.uSplit.value = (uHero.uManga.value && heroOn ? .004 : 0) + Math.abs(pan) * .05; uPost.uTime.value = time % 10;

    const act = tip > .5 ? -1 : e > .5 ? Math.min(N - 1, i + 1) : i;
    clips.forEach((c, n) => c.play(!covered && !past && (tip > .5 ? w < .04 && n < 2 : n === act || (f > .5 && f < .97 && n === i + 1) || (e > .02 && n === i))));
    if (f > .12 && r > 0 && clips[i + 1]) clips[i + 1].prime();
    const showCap = burst < .82 || tip > .12 ? -1 : e > .12 && e < .85 ? -1 : act;
    if (showCap !== cap) { cap = showCap; names.forEach((el, n) => { el.classList.toggle('on', n === cap); el.inert = n !== cap; }); }
    show(side, 1 - ramp(k, .04, .2));

    /* --- draw --- */
    const quiet = tip > .99 && w > .12 && grow <= 0;
    if (quiet && (odd = !odd)) { second(now, dt, time, grow); return; } /* the canvas keeps its last picture */
    into = quiet ? back : (heroOn && k < .425) || sy > M.p0 - H * .9 ? plain : rt;
    uPost.tIn.value = into.texture; uPost.uPx.value.set(.75 / into.width, .75 / into.height);
    gl.setRenderTarget(into); gl.setClearColor(INK, 1); gl.clear();
    if (!covered && !past) gl.render(reelScene, cam);
    second(now, dt, time, grow);
    if (heroOn) { gl.clearDepth(); gl.render(heroScene, heroCam); }
    gl.setRenderTarget(null); gl.render(postScene, flat);

    /* Slow device: lower the resolution rather than drop frames. */
    if (born && now - born > 2500 && ratio > low) { frames++; if (dt > .0175) slow++; if (frames > 90) { if (slow > 36) { ratio = Math.max(low, ratio * .88); pixels(); } frames = slow = 0; } }
  }

  /* ================= Second half ================= */
  const S = acts(), tiny = new T.WebGLRenderTarget(8, 8);
  let two = null, dive = 0, hover = 0, over = false, coldAt = 0;
  const head = $('.compare header'), box = $('.wipe'), peel = $('.peel'), tabs = Array.from(document.querySelectorAll('.peel li')), words = $('.portal .words'), door = $('.portal a'), join = $('.community .in');
  function show(el, v) { v = Math.round(clamp(v) * 100) / 100; if (el._v === v) return; el._v = v; el.style.opacity = v; el.style.visibility = v ? 'visible' : 'hidden'; }
  function on(el, v) { if (el._on !== v) { el._on = v; el.classList.toggle('on', v); } }
  function load2() {
    if (two) return;
    const src = (n, u) => source('assets/poster/' + n + '.webp', 'assets/video/' + n + '.mp4', u);
    two = { raw: src('before', S.tRaw), cut: src('after', S.tCut), eye: src('eyes', S.tEye), red: src('cbb', S.tRed), rain: src('contact', S.tRain) };
  }
  /* Draw each new scene once at 8 x 8 while nothing is moving, so its first real frame is already compiled. */
  const cold = [() => gl.render(S.layers, S.cam), () => gl.render(S.portal, S.flat), () => { S.uF.uCut.value = .5; gl.render(S.finale, S.flat); }];
  function warmUp(now) {
    if (!cold.length || !two || now < coldAt || Math.abs(scrollY - sy) > 1) return;
    coldAt = now + 350; gl.setRenderTarget(tiny); cold.shift()(); gl.setRenderTarget(into);
  }
  function second(now, dt, time, grow) {
    if (born && !two && (now - born > 2600 || sy > M.r0 + M.r * .5)) load2();
    if (!two) return;
    warmUp(now); S.uT.value = time;
    if (sy > M.w0 + M.w * .9) { two.raw.prime(); two.cut.prime(); }
    if (sy > M.c0 + M.c * .8) two.eye.prime(); if (sy > M.p0 + M.p * .3) two.red.prime(); if (sy > M.k0 + M.k * .3) two.rain.prime();
    const c = (sy - M.c0) / M.c, sw = ramp(sy, M.p0 - H * .9, M.p0 + H * .55), out = ramp(sy, M.k0 - H * 1.02, M.k0 - H * .12), m = (sy - M.k0) / M.k, fin = sy > M.k0 - H * .1;
    const atLayers = grow > 0 && sw <= 0, atPortal = sw > 0 && !fin;

    /* Two takes of one shot: nudge the speed instead of seeking, which would hitch. */
    two.raw.play(atLayers); two.cut.play(atLayers || (atPortal && sw < 1));
    if (atLayers && two.raw.v.readyState > 2 && two.cut.v.readyState > 2) {
      const len = two.cut.v.duration || 12; let d = two.cut.v.currentTime - two.raw.v.currentTime; d -= Math.round(d / len) * len;
      if (Math.abs(d) > .5) two.raw.v.currentTime = two.cut.v.currentTime; else two.raw.v.playbackRate = Math.abs(d) < .012 ? 1 : 1 + clamp(d * 2, -.25, .25);
    }
    two.eye.play(sw > .1 && out < 1);
    const slash = ramp(m, .66, 1);
    two.red.play(fin && slash < .9); two.rain.play(m > .55);

    /* --- layers --- */
    const apart = smooth(ramp(c, .13, .27)), shut = smooth(ramp(c, .66, .76)), done = c > .76 ? 1 : 0;
    const lit = ramp(c, .27, .36) * .999 + ramp(c, .4, .47) + ramp(c, .52, .59);
    if (atLayers) {
      const o = apart * (1 - shut), user = window.SLSK.wipe, k = smooth(ramp(c, .77, .85)) * (1 - smooth(ramp(c, .94, 1))), x = (user ? user.pos : 50) / 100 * k;
      S.poseLayers({ grow: 1 - Math.pow(1 - grow, 2.2), open: o, swing: ramp(c, .27, .66), lit, mx: mouse.x * o, my: mouse.y * o, done, wipe: S.wipeUv(x) });
      gl.clearDepth(); gl.render(S.layers, S.cam);
      box.style.setProperty('--pos', x * 100 + '%'); show(box, k * 3); on(box, k > .9);
      uPost.uZoomB.value = Math.sin(grow * Math.PI) * .1; uPost.uC.value.set(.5, .5);
      if (o > .02) tabs.forEach((li, i) => { const q = S.corner(i, W, H); li.style.transform = 'translate(' + Math.max(14, q[0]).toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)'; on(li, Math.round(lit) === i); });
    } else { show(box, 0); on(box, false); }
    show(peel, atLayers ? ramp(c, .22, .28) * (1 - ramp(c, .64, .68)) : 0);
    show(head, atLayers ? ramp(c, -.04, .0) * (1 - ramp(c, .1, .15)) : 0); on(head, atLayers && c > -.03);

    /* --- portal --- */
    const u = S.uP, tall = A < .8, R0 = tall ? .37 : .46;
    if (atPortal) {
      hover += ((over ? 1 : 0) - hover) * (1 - Math.exp(-dt * 6));
      const t = dive ? clamp((now - dive) / 1250) : 0, shrink = smooth(ramp(out, 0, .8)), eye = S.eyeAt();
      u.uSw.value = sw; u.uDive.value = smooth(ramp(t, .1, .95));
      u.uR.value = mix(R0 * smooth(ramp(sw, .12, .95)) * (1 + hover * .07) * (1 - shrink), 3.4, t * t * t);
      star(two.eye.live ? two.eye.v.currentTime : 1, u.uPupil.value);
      u.uM.value.set(mouse.x + Math.cos(time * .23) * .3, mouse.y + Math.sin(time * .19) * .3).multiplyScalar(1 - t);
      u.uPos.value.set(eye[0], eye[1]).multiplyScalar(smooth(ramp(out, .1, .9)));
      u.uPoint.value = ramp(out, .55, .8) * (1 - ramp(out, .93, 1));
      uPost.uZoomB.value = Math.sin(clamp(t * 1.1) * Math.PI) * .16; uPost.uC.value.set(.5, .5);
      gl.render(S.portal, S.flat);
      if (t >= 1 && !port._gone) { port._gone = true; try { const x = document.createElement('canvas'), v = two.eye.v; x.width = 1280; x.height = 720; sessionStorage.dove = v.currentTime; if (v.readyState > 1) { x.getContext('2d').drawImage(v, 0, 0, 1280, 720); sessionStorage.doveShot = x.toDataURL('image/jpeg', .86); } } catch (_) { /* private mode */ } location.href = door.href; }
    }
    show(words, atPortal && !dive ? ramp(sw, .72, 1) * (1 - ramp(out, 0, .35)) : 0);
    on(port, atPortal && sw > .8 && out < .2);

    /* --- finale --- */
    if (fin) {
      const f = S.uF; f.uRev.value = ramp(m, -.05, .42); f.uCut.value = slash; f.uGo.value = ramp(sy, M.k0 + M.k, M.g0); f.uM.value.copy(mouse);
      if (slash > .13 && slash < .26) uPost.uSplit.value = .005;
      gl.render(S.finale, S.flat);
    }
    const j = fin ? ramp(m, .26, .36) * (1 - ramp(m, .6, .66)) : 0; show(join, j); on(join, fin && m > .28 && m < .64);
  }
  door.addEventListener('pointerenter', () => { over = true; }); door.addEventListener('pointerleave', () => { over = false; });
  door.addEventListener('click', e => { if (dead || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); if (!dive) dive = performance.now(); });
  addEventListener('pageshow', e => { if (e.persisted) { dive = 0; port._gone = false; } });

  size();
  new ResizeObserver(size).observe(document.body); addEventListener('resize', size);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); still(); });
  /* Let the first two loops arrive while the visitor is still on the hero. */
  setTimeout(() => clips.slice(0, 2).forEach(c => { if (!c.v.src && !window.SLSK.frugal) { c.v.preload = 'auto'; c.v.src = 'assets/loop/' + CLIPS[clips.indexOf(c)][0] + cut + '.mp4'; } }), 2500);
  requestAnimationFrame(frame);
}
