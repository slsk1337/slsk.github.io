/* Tutorials: one endless zoom. The star in the eye opens into the first style, and every picture hides the next one. */
import * as T from '../vendor/three.module.min.js';
import { clamp, mix, ramp, smooth, noise, COMMON, quadOf, POST, star, uLite, governor } from './acts.js';

const $ = s => document.querySelector(s), root = document.documentElement, sect = $('.dive'), canvas = $('#dive');
let gl = null, dove = null, shot = null;
try { dove = sessionStorage.dove; shot = sessionStorage.doveShot; delete sessionStorage.dove; delete sessionStorage.doveShot; } catch (_) { /* private mode */ }
if (!window.SLSK.calm) { try { gl = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); } catch (_) { /* the panels stay */ } }
if (gl) start();

function start() {
  T.ColorManagement.enabled = false; gl.outputColorSpace = T.LinearSRGBColorSpace; gl.autoClear = false;
  sect.classList.add('on');
  /* v: width / height. at: where the next picture hides, from the bottom left. f: the point phones keep in view. */
  const LEVELS = [
    { src: shot || 'assets/poster/eyes.webp', v: 16 / 9, at: [.617, .5], f: .615, s: .15, star: 1 },
    { src: 'assets/img/in-anime.webp', v: 1600 / 891, at: [.443, .23], f: .5, s: .13, star: 0 },
    { src: 'assets/img/in-color.webp', v: 1600 / 612, at: [.615, .556], f: .615, s: .1, star: 0 },
    { src: 'assets/img/in-transitions.webp', v: 1600 / 896, at: [.43, .56], f: .47, s: .06, star: 0 },
    { src: 'assets/img/in-vfx.webp', v: 1600 / 899, at: [.5, .5], f: .49, s: .1, star: 0 }
  ], N = LEVELS.length, HOLD = .6, STEP = 1.6, TOTAL = STEP * (N - 1) + HOLD;
  const small = Math.min(innerWidth, innerHeight) < 700, loader = new T.TextureLoader();
  const full = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75), low = Math.max(.75, full * .7), q = { ratio: window.SLSK.lite ? low : full, low, floor: small ? .8 : .5, apply: () => pixels() }, watch = governor(q);
  let W = 1, H = 1, A = 1, top = 0, len = 1;
  LEVELS.forEach((l, i) => { l.tex = loader.load(l.src, t => { t.minFilter = T.LinearFilter; t.generateMipmaps = false; l.ok = true; if (i) gl.initTexture(t); }); });

  const video = document.createElement('video'); video.muted = video.loop = video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto';
  if (!window.SLSK.frugal) { video.src = window.SLSK.cut('assets/video/eyes.mp4'); if (dove) video.currentTime = +dove || 0; }
  video.addEventListener('playing', () => { if (!LEVELS[0].live) setTimeout(() => { LEVELS[0].live = new T.VideoTexture(video); LEVELS[0].live.minFilter = T.LinearFilter; LEVELS[0].live.generateMipmaps = false; }, 80); });

  const v2 = () => ({ value: new T.Vector2() }), n1 = (x = 0) => ({ value: x });
  const u = { tN: { value: noise() }, tA: { value: null }, tB: { value: null }, uA: n1(1), uT: n1(), uVA: n1(1), uVB: n1(1), uFA: v2(), uFB: v2(), uAt: v2(), uS: n1(.1), uZ: n1(1), uR: n1(), uStar: n1(), uHint: n1(), uM: v2() };
  const scene = quadOf(COMMON + /* glsl */`
    uniform sampler2D tA, tB; uniform float uVA, uVB, uS, uZ, uR, uStar, uHint; uniform vec2 uFA, uFB, uAt, uM; varying vec2 vUv;
    vec2 fold(vec2 g) { return clamp(1. - abs(1. - mod(g, 2.)), .001, .999); } /* mirror past the edges instead of smearing them */
    void main() {
      vec2 p = (vUv * 2. - 1.) * vec2(uA, 1.), fix = uAt / (1. - uS), a = fix * (1. - uZ) + uZ * p, b = (a - uAt) / uS;
      vec3 lime = vec3(.64, .95, .22), hot = vec3(.95, 1., .84);
      vec2 g = cover(a * .97 + uM * .02 * uZ, uVA, uFA); vec3 col = texture2D(tA, clamp(g, .001, .999)).rgb; 
      float e = uStar > .5 ? pow(sqrt(abs(b.x)) + sqrt(abs(b.y)), 2.) : length(b), an = atan(b.y, b.x) / TAU;
      float n = fb(vec2(an * 2. + e * .1 - uT * .04, e * .16 - uT * .12)), r = uR * (1. + (n - .5) * .34 * (1. - uStar)), d = e - r, on = smoothstep(0., .25, uR);
      float px = uZ / uS * .004, wide = .16 * (r + .3) + px * 3.;
      col += (lime * exp(-max(d, 0.) / wide) * (.35 + 1.1 * n) + hot * exp(-max(d, 0.) / (wide * .22)) * .8) * on;
      vec3 nx = texture2D(tB, fold(cover(b * .97 + uM * .02, uVB, uFB))).rgb;
      nx = nx * (1. - .55 * smoothstep(-.4 * r, 0., d) * (1. - smoothstep(1.5, 3., r))) + hot * exp(min(d, 0.) / (wide * .3)) * .5;
      col = mix(col, nx, smoothstep(px, -px, d) * on);
      float q = length(a - uAt); col += lime * (exp(-q * 22.) * .55 + exp(-abs(q - .09 - .05 * fract(uT * .5)) * 90.) * .5 * (1. - fract(uT * .5))) * uHint;
      gl_FragColor = vec4(col, 1.);
    }`, u);
  const rt = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false });
  const uPost = { tIn: { value: rt.texture }, uBlur: v2(), uC: { value: new T.Vector2(.5, .5) }, uPx: v2(), uSplit: n1(), uZoomB: n1(), uTime: n1(), uFade: n1(1), uLite }, post = quadOf(POST, uPost), flat = new T.Camera();

  const eye = $('.dive .in'), caps = Array.from(document.querySelectorAll('.dive .panel')), mouse = new T.Vector2(), want = new T.Vector2();
  caps.forEach(c => { c.inert = true; });
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') want.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); }, { passive: true });

  const focus = l => { const w = A > l.v ? .5 : A / l.v * .5, h = A > l.v ? l.v / A * .5 : .5, x = A < .8 ? l.f : .5; return [clamp(x, w, 1 - w), clamp(.5, h, 1 - h), w * 2, h * 2]; };
  function pixels() { const ratio = q.ratio; gl.setPixelRatio(ratio); gl.setSize(W, H, false); rt.setSize(Math.round(W * ratio), Math.round(H * ratio)); uPost.uPx.value.set(.75 / (W * ratio), .75 / (H * ratio)); }
  function size() {
    const w = root.clientWidth, h = $('.pin').offsetHeight; if (!w || !h) return;
    top = sect.getBoundingClientRect().top + scrollY; len = sect.offsetHeight - h;
    if (w === W && h === H) return;
    W = w; H = h; A = W / H; u.uA.value = A; pixels();
    $('#browse').style.top = (STEP / TOTAL * len + H * .05) + 'px';
    /* Where the hidden picture sits in screen units, measured from the middle */
    LEVELS.forEach(place);
  }
  function place(l) {
    const f = focus(l); l.F = [f[0], f[1]]; l.P = [(l.at[0] - f[0]) * 2 / f[2] * A / .97, (l.at[1] - f[1]) * 2 / f[3] / .97];
  }
  const pupil = new T.Vector2(); let open = true;
  const a0 = LEVELS[0]; let sy = scrollY, last = performance.now(), cap = -2, z0 = 0, raf = 0, since = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000, dt = Math.min(.05, real); last = now; if (document.hidden || H < 2) return;
    sy += (scrollY - sy) * (1 - Math.exp(-dt * 9)); if (Math.abs(scrollY - sy) < .3) sy = scrollY;
    mouse.lerp(want, 1 - Math.exp(-dt * 5));
    const x = clamp((sy - top) / len) * TOTAL, i = Math.min(N - 1, Math.floor(x / STEP)), f = x - i * STEP, t = i < N - 1 ? ramp(f, HOLD, STEP) : 0;
    const a = LEVELS[i], b = LEVELS[Math.min(N - 1, i + 1)], ease = smooth(t), Z = Math.exp(Math.log(a.s) * ease), depth = i + ease;
    /* The star drifts with the video. Follow it, then hold the frame once the zoom begins (never on a blink). */
    if (!i) { open = star(LEVELS[0].live || shot ? (LEVELS[0].live ? video.currentTime : +dove) : 0, pupil); if (t < .3) { a0.at[0] = pupil.x; a0.at[1] = pupil.y; place(a0); } }
    if (!i && !(t > .015 && open && a0.live) && !window.SLSK.frugal) { if (video.paused) { const p = video.play(); if (p) p.catch(() => {}); } } else if (!video.paused) video.pause();
    u.tA.value = a.live || a.tex; u.tB.value = b.tex; u.uVA.value = a.v; u.uVB.value = b.v; u.uFA.value.fromArray(a.F); u.uFB.value.fromArray(b.F); u.uAt.value.fromArray(a.P);
    u.uS.value = a.s; u.uZ.value = Z; u.uStar.value = a.star; u.uT.value = now / 1000; u.uM.value.copy(mouse);
    u.uR.value = smooth(ramp(t, .02, .3)) * (a.star ? 1.5 : .85) + Math.pow(ramp(t, .3, .92), 2) * (a.star ? 9 : 2) * Math.max(1, A * .8);
    u.uHint.value = i < N - 1 ? smooth(ramp(f, .12, .5)) * (1 - ramp(t, .02, .2)) : 0;
    /* Smear outward from wherever the camera is heading. */
    uPost.uZoomB.value = clamp(Math.abs(depth - z0) / Math.max(dt, .004) * .085, 0, .2); z0 = depth;
    uPost.uC.value.set(.5 + a.P[0] / (1 - a.s) / A * .5, .5 + a.P[1] / (1 - a.s) * .5); uPost.uSplit.value = uPost.uZoomB.value * .02; uPost.uTime.value = now / 1000 % 10;
    gl.setRenderTarget(rt); gl.render(scene, flat); gl.setRenderTarget(null); gl.render(post, flat);
    if (a.ok) sect.classList.add('drawn');
    const show = t > .1 && t < .86 ? -1 : t >= .86 ? i + 1 : i;
    if (show !== cap) { cap = show; caps.forEach((c, n) => { c.classList.toggle('here', n + 1 === cap); c.inert = n + 1 !== cap; }); }
    const o = i ? 0 : 1 - ramp(t, 0, .14); eye.style.opacity = o; eye.style.visibility = o ? 'visible' : 'hidden';
    since += dt; if (since > 1.5) watch(real);
  }
  size(); new ResizeObserver(size).observe(document.body); addEventListener('resize', size);
  new IntersectionObserver(e => {
    const on = e[0].isIntersecting; cancelAnimationFrame(raf); raf = 0; if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } else video.pause();
  }).observe(sect);
  addEventListener('scroll', () => root.classList.toggle('diving', scrollY < top + len + H * .6), { passive: true }); root.classList.add('diving');
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); sect.classList.remove('on', 'drawn'); root.classList.remove('diving'); caps.forEach(c => { c.inert = false; }); eye.style.opacity = eye.style.visibility = ''; $('#browse').style.top = ''; });
}
