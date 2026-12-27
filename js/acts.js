/* Second half of the homepage film. film.js owns the renderer and the clock; this file owns the scenes:
   Layers   the raw take, colour, light and final edit pulled apart in 3D
   Portal   swallows the edit and shows the next page through it
   Finale   a red eye in the dark, then a sword cut to the contact scene */
import * as T from '../vendor/three.module.min.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const ramp = (x, a, b) => clamp((x - a) / (b - a)), smooth = t => t * t * (3 - 2 * t);
/* 1 in light mode. Every heavy shader reads it, so switching needs no recompiling. */
export const uLite = { value: window.SLSK.lite ? 1 : 0 };
addEventListener('slsk-lite', () => { uLite.value = 1; });
/* Watches real frame times: first lowers the resolution, then turns light mode on, then lowers it further.
   q: { ratio, low, floor, apply() } */
export function governor(q) {
  let n = 0, late = 0, sum = 0;
  return dt => {
    if (dt > .2) return; n++; sum += dt; if (dt > .0175) late++;
    if (n < 90 && sum < 1.6) return;
    const mean = sum / n, bad = late / n > .4; n = late = sum = 0;
    if (!bad) return;
    if (!window.SLSK.lite) {
      if (mean > .034) { q.ratio = q.low; window.SLSK.goLite(); q.apply(); }
      else if (q.ratio > q.low) { q.ratio = Math.max(q.low, q.ratio * .88); q.apply(); }
      else if (mean > .0225) { window.SLSK.goLite(); q.apply(); }
    } else if (mean > .0225 && q.ratio > q.floor) { q.ratio = Math.max(q.floor, q.ratio * .84); q.apply(); }
  };
}
export const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/* Finish shared by both pages: motion blur, zoom blur, a touch of sharpening, vignette, grain. */
export const POST = /* glsl */`
      precision highp float; uniform sampler2D tIn; uniform vec2 uBlur, uC; uniform vec2 uPx; uniform float uSplit, uZoomB, uTime, uFade, uLite; varying vec2 vUv;
      float h(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      void main() {
        vec2 dir = uBlur + (vUv - uC) * uZoomB; float j = h(gl_FragCoord.xy * .013 + fract(uTime)); vec3 c = vec3(0.);
        vec2 sp = vec2(uSplit, 0.) + dir * .12;
        if (dot(dir, dir) < 1e-7) { c = texture2D(tIn, vUv).rgb; if (uSplit > 0.) { c.r = texture2D(tIn, vUv + sp).r; c.b = texture2D(tIn, vUv - sp).b; }
          if (uLite < .5) c += (c - (texture2D(tIn, vUv + uPx).rgb + texture2D(tIn, vUv - uPx).rgb + texture2D(tIn, vUv + uPx * vec2(1., -1.)).rgb + texture2D(tIn, vUv - uPx * vec2(1., -1.)).rgb) * .25) * .32; c = max(c, 0.); }
        else { /* one fetch per step; weighting the ends by colour gives the lens fringe for free */
          float N = uLite > .5 ? 6. : 12.; for (int i = 0; i < 12; i++) { if (float(i) >= N) break; float t = (float(i) + j) / N; c += texture2D(tIn, vUv + dir * (t - .5)).rgb * vec3(1.25 - .5 * t, 1., .75 + .5 * t); } c /= N; }
        vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55;
        c += (h(gl_FragCoord.xy * .017 + fract(uTime * 1.7)) - .5) * .045;
        gl_FragColor = vec4(c * uFade, 1.);
      }`;

/* Tiling noise: one small texture instead of heavy maths on every pixel. */
export function noise() {
  const n = 128, d = new Uint8Array(n * n * 4), g = (f, seed) => { const a = []; let s = seed; for (let i = 0; i < f * f; i++) { s = (s * 16807) % 2147483647; a.push(s / 2147483647); } return (x, y) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = smooth(X - i), v = smooth(Y - j), at = (p, q) => a[((q % f + f) % f) * f + (p % f + f) % f]; return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); }; };
  for (let c = 0; c < 4; c++) { const o = [g(6, 17 + c), g(12, 91 + c), g(24, 7 + c)]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[(y * n + x) * 4 + c] = 255 * clamp(((o[0](x / n, y / n) * .55 + o[1](x / n, y / n) * .3 + o[2](x / n, y / n) * .15) - .5) * 1.5 + .5); }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
export const COMMON = /* glsl */`
  precision highp float; const float TAU = 6.2831853;
  uniform sampler2D tN; uniform float uA, uT;
  float fb(vec2 p) { return texture2D(tN, p).r * .56 + texture2D(tN, p * 2. + vec2(.37, .11)).g * .28 + texture2D(tN, p * 4. + vec2(.13, .73)).b * .16; }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  /* p: screen, y from -1 to 1. Returns cover-fitted picture coordinates; f = point kept in the middle. */
  vec2 cover(vec2 p, float v, vec2 f) {
    vec2 s = uA > v ? vec2(1. / uA, v / uA) : vec2(1. / v, 1.); vec2 h = s * vec2(uA, 1.) * .5;
    return clamp(f, h, 1. - h) + p * s * .5;
  }`;
export const quadOf = (frag, uniforms) => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false })); m.frustumCulled = false; const s = new T.Scene(); s.add(m); return s; };
/* Where the star sits in assets/video/eyes.mp4: x, y in thousandths from the bottom left, 8 a second. SHUT: blinking. */
const STAR = [631,504,631,502,629,496,628,486,626,475,625,463,624,454,620,454,613,456,603,456,596,456,592,460,592,462,594,464,597,465,599,466,601,469,604,472,610,476,614,482,614,492,613,509,614,529,617,546,618,555,618,557,616,559,613,560,610,560,608,559,604,559,602,558,604,553,610,544,611,541,605,549,602,556,603,558,606,558,609,558,612,560,615,560,617,558,619,556,618,551,615,538,613,518,614,499,615,487,613,481,607,475,602,471,600,468,598,466,596,465,593,464,592,462,593,459,598,457,607,459,616,464,621,464,624,458,626,457,628,461,629,473,630,492,631,502], SHUT = [3, 4, 5, 63, 64];
export function star(time, out) {
  const n = STAR.length / 2, x = Math.max(0, (time || 0) * 8 - .5) % n, i = Math.floor(x), j = Math.min(n - 1, i + 1), f = x - i;
  out.set(mix(STAR[i * 2], STAR[j * 2], f) / 1000, mix(STAR[i * 2 + 1], STAR[j * 2 + 1], f) / 1000); return !SHUT.some(s => Math.abs(s - x) < 1.6);
}
const PUPIL = new T.Vector2(.627, .458);

export function acts() {
  const tN = { value: noise() }, uA = { value: 1 }, uT = { value: 0 }, flat = new T.Camera();
  const tRaw = { value: null }, tCut = { value: null }, tEye = { value: null }, tRed = { value: null }, tRain = { value: null };

  /* ---------------- Layers ---------------- */
  const V = 16 / 9, layers = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .05, 40), panels = [];
  const uW = { value: 1 };
  for (let i = 0; i < 4; i++) {
    const m = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { tRaw, tCut, uMode: { value: i }, uOn: { value: 1 }, uLit: { value: 1 }, uEdge: { value: 0 }, uW, uWipe: { value: i === 3 ? 0 : -1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`
        precision highp float; uniform sampler2D tRaw, tCut; uniform float uMode, uOn, uLit, uEdge, uWipe; varying vec2 vUv;
        float Y(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
        void main() {
          vec3 a = texture2D(tRaw, vUv).rgb, b = texture2D(tCut, vUv).rgb, c = a; float o = 1.;
          if (uMode > .5 && uMode < 1.5) { vec3 t = b / max(Y(b), .04); c = mix(vec3(Y(b)), t * pow(Y(a), .8) * .95, .92); c = clamp(c * 1.15, 0., 1.); }
          else if (uMode > 1.5 && uMode < 2.5) { float l = Y(b), g = smoothstep(.42, .95, max(l, max(b.r, b.b) * .82)); vec3 add = max(b - a, 0.); c = b * g * 1.25 + add * 1.5; o = clamp(g + Y(add) * 4., 0., 1.) * .95 + .1; }
          else if (uMode > 2.5) c = b;
          vec2 e = min(vUv, 1. - vUv) * vec2(1.7777, 1.); float d = min(e.x, e.y), w = fwidth(d) * 1.6;
          float line = (1. - smoothstep(w, w * 1.8, d)) * uEdge;
          if (uWipe >= 0. && uMode > 2.5) o *= step(uWipe, vUv.x);
          c = mix(c * uLit, vec3(1.), line * .9); gl_FragColor = vec4(c, max(o, line) * uOn);
        }` });
    const p = new T.Mesh(new T.PlaneGeometry(V, 1), m); p.renderOrder = i; layers.add(p); panels.push(p);
  }
  const wire = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3, depthTest: false }));
  wire.geometry.setAttribute('position', new T.Float32BufferAttribute([-V / 2, -.5, 0, -V / 2, -.5, 1, V / 2, -.5, 0, V / 2, -.5, 1, -V / 2, .5, 0, -V / 2, .5, 1, V / 2, .5, 0, V / 2, .5, 1], 3)); wire.renderOrder = 9; wire.frustumCulled = false; layers.add(wire);
  const P = new T.Vector3();

  /* grow: raw clip rises out of the coil. open: layers apart. lit: which layer is in focus. */
  function poseLayers(o) {
    const A = uA.value, tall = A < .8, t = Math.tan(cam.fov * Math.PI / 360), fill = Math.min(1 / (2 * t), V / (2 * t * A));
    const gap = (tall ? 1.02 : .78) * o.open, span = gap * 3;
    const yaw = tall ? -.26 : mix(-.98, -.72, o.swing), pitch = tall ? mix(.86, .74, o.swing) : .2, far = tall ? 3.75 / A : 4.15 * Math.max(1, 1.5 / A);
    const dist = mix(fill / Math.max(o.grow, .02), far, o.open), ya = yaw * o.open + o.mx * .05 * (1 + o.open), pi = pitch * o.open + o.my * -.04 * (1 + o.open);
    cam.position.set(Math.sin(ya) * Math.cos(pi) * dist, Math.sin(pi) * dist, Math.cos(ya) * Math.cos(pi) * dist); cam.lookAt(0, tall ? 0 : -.02 * o.open, 0); cam.aspect = A;
    cam.rotateZ((1 - o.grow) * 1.6); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    panels.forEach((p, i) => {
      p.position.z = i * gap - span / 2; const u = p.material.uniforms, me = 1 - clamp(Math.abs(o.lit - i));
      u.uLit.value = mix(1, mix(.42, 1.08, smooth(me)), o.open); u.uEdge.value = o.open;
      u.uOn.value = i === 0 ? 1 : i === 3 ? (o.done > 0 ? 1 : smooth(clamp(o.open * 2.2 - .8))) : smooth(clamp(o.open * 3 - i * .4)) * (o.done > 0 ? 0 : 1); p.visible = u.uOn.value > .003;
      u.uWipe.value = i === 3 && o.done > 0 ? o.wipe : i === 3 ? 0 : -1;
    });
    wire.visible = o.open > .01; wire.position.z = -span / 2; wire.scale.z = span || .001; wire.material.opacity = .32 * o.open;
  }
  /* Screen position of a layer's lower corner, for its label. */
  function corner(i, W, H) { P.set(uA.value < .8 ? -V / 2 : -V / 2, -.5, panels[i].position.z).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H]; }
  /* Where the wipe line sits on the picture for a given screen x (the picture is cropped to fill). */
  const wipeUv = x => .5 + (x - .5) * Math.min(1, uA.value / V);

  /* ---------------- Portal ---------------- */
  const uP = { tN, tEye, tCut, uA, uT, uR: { value: 0 }, uSw: { value: 0 }, uDive: { value: 0 }, uM: { value: new T.Vector2() }, uPos: { value: new T.Vector2() }, uPoint: { value: 0 }, uPupil: { value: PUPIL }, uFocus: { value: new T.Vector2(.5, .5) }, uLite };
  const portal = quadOf(COMMON + /* glsl */`
    uniform sampler2D tEye, tCut; uniform float uR, uSw, uDive, uPoint, uLite; uniform vec2 uM, uPos, uPupil, uFocus; varying vec2 vUv;
    void main() {
      vec2 p = (vUv * 2. - 1.) * vec2(uA, 1.), c = p - uPos; float r = length(c), a = atan(c.y, c.x) / TAU;
      vec3 vio = vec3(.56, .22, 1.), hot = vec3(.93, .82, 1.), lime = vec3(.64, .95, .22), col = vec3(.027, .027, .047);
      float n = fb(vec2(a * 2. + r * .30 - uT * .035, r * .42 - uT * .085)), m = fb(vec2(a * 3. - r * .55 + uT * .05, r * .75 + uT * .04));
      /* The finished edit is wound up and pulled in */
      if (uSw < 1.) {
        float s = 1. - uSw; s = s * s * (1. - .35 * uSw * n * 2.);
        vec2 q = rot(uSw * uSw * 7. / (.35 + r)) * c / max(s, .002); vec2 u = cover(q, 16. / 9., vec2(.5));
        vec2 e = smoothstep(vec2(0.), vec2(.03 + uSw * .2), u) * smoothstep(vec2(0.), vec2(.03 + uSw * .2), 1. - u); float k = uSw < .001 ? 1. : e.x * e.y;
        col = mix(col, texture2D(tCut, clamp(u, .002, .998)).rgb, k);
      }
      float R = max(uR, .0001), open = smoothstep(.0, .05, uR), edge = R * (1. + (n - .5) * .26 * (1. - uDive)), d = r - edge, o = max(d, 0.);
      /* Outside: flame tongues and lit smoke */
      float tongue = exp(-o / (R * (.05 + .42 * m * m * m * 3.)));
      vec3 fire = vio * tongue * (.55 + 1.5 * n) + hot * exp(-o / (R * .035 + .002)) * .9;
      fire += vio * .24 * smoothstep(.25, .85, fb(p * .16 + vec2(uT * .012, -uT * .02))) / (1. + o * o * 5.);
      vec3 outside = col * (1. - .5 * exp(-o * 3.) * open) + fire * open;
      /* Inside: a short tube of light, then the next page */
      float t = clamp(r / edge, 0., 1.); vec2 e = c / edge * (1. - .38 * t * t * t * t);
      vec2 P0 = (uPupil - cover(vec2(0.), 16. / 9., uFocus)) * 2. / (uA > 16. / 9. ? vec2(1. / uA, 16. / 9. / uA) : vec2(9. / 16., 1.));
      vec2 q = mix(P0 + e * .92 - uM * .1, p, uDive); vec2 u = cover(q, 16. / 9., uFocus);
      vec3 eye = texture2D(tEye, clamp(u, .002, .998)).rgb; eye *= mix(.82, 1., uDive);
      float w = 0.; vec3 wall = vec3(0.);
      for (int i = 0; i < 4; i++) {
        if (uLite > .5 && i == 2) break;
        float z = float(i) / 4., rr = 1. - z * .3; vec2 cc = c + uM * z * R * .16; float t2 = length(cc) / (edge * rr), a2 = atan(cc.y, cc.x) / TAU;
        float s = fb(vec2(a2 * 5. + z * .4 + uT * (.05 + z * .04) + t2 * .5, t2 * .35 - uT * .16 + z)), g = smoothstep(.7, 1.04, t2) * smoothstep(.34, .86, s + t2 * .22 - .1);
        wall += mix(vio, lime, z * z * 1.4) * g * (.62 - z * .3); w = max(w, g * (1. - z * .5));
      }
      vec3 inside = eye * (1. - .75 * smoothstep(.62, 1., t) * (1. - uDive)) * (1. - w * .7 * (1. - uDive)) + wall * (1. - uDive) + lime * .16 * smoothstep(.35, .8, t) * (1. - smoothstep(.8, 1., t)) * (1. - uDive);
      inside = mix(1. - exp(-inside * 1.25), inside, uDive);
      inside += hot * exp(min(d, 0.) / (R * .025 + .001)) * .75 * (1. - uDive);
      col = mix(outside, inside, smoothstep(.004, -.004, d) * open);
      if (uPoint > 0.) { col += (vec3(1., .16, .42) * exp(-r * 26.) * 1.4 + vec3(1., .75, .85) * exp(-r * 110.) * 2.) * uPoint; col += vec3(1., .1, .4) * exp(-abs(c.y) * 260.) * exp(-abs(c.x) * 3.2) * uPoint; }
      gl_FragColor = vec4(col, 1.);
    }`, uP);
  /* Sparks falling in */
  (function () {
    const n = 1100, s = []; for (let i = 0; i < n; i++) s.push(Math.random(), Math.random(), Math.random());
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(s, 3));
    const m = new T.ShaderMaterial({ uniforms: { uA, uT, uR: uP.uR, uPos: uP.uPos, uDive: uP.uDive }, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'uniform float uA, uT, uR, uDive; uniform vec2 uPos; varying vec3 vC; void main() { float t = fract(position.y + uT * (.045 + position.z * .07)); float r = uR * (1.02 + pow(1. - t, 1.7) * (1.1 + position.z * 2.4)); float a = position.x * 6.2832 + t * t * (3.2 + position.z * 2.) + uT * .05; vec2 p = uPos + vec2(cos(a), sin(a)) * r; gl_Position = vec4(p / vec2(uA, 1.), 0., 1.); float k = smoothstep(0., .25, t) * smoothstep(0., .1, uR) * (1. - uDive); gl_PointSize = (1.2 + 3.2 * position.z * position.z) * (1. + t); vC = mix(vec3(.5, .25, 1.), vec3(.95, .85, 1.), t * t) * k * (.35 + .65 * position.z); }',
      fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .1, d), 1.); }' });
    const p = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = 2; portal.add(p);
  })();

  /* ---------------- Finale ---------------- */
  const uF = { tN, tRed, tRain, uA, uT, uRev: { value: 0 }, uCut: { value: 0 }, uGo: { value: 0 }, uM: { value: new T.Vector2() }, uFR: { value: new T.Vector2(.52, .5) }, uFG: { value: new T.Vector2(.5, .5) }, uLite };
  const finale = quadOf(COMMON + /* glsl */`
    uniform sampler2D tRed, tRain; uniform float uRev, uCut, uGo, uLite; uniform vec2 uM, uFR, uFG; varying vec2 vUv;
    float blob(vec2 u, vec2 c, vec2 s) { u = (u - c) / s; return exp(-dot(u, u)); }
    vec3 red(vec2 p) {
      vec2 u = cover(p / (1.06 + .05 * uRev), 16. / 9., uFR);
      float z = blob(u, vec2(.4, .16), vec2(.17, .2)) * 1.3 + blob(u, vec2(.58, .56), vec2(.17, .3)) * .55; u -= uM * vec2(.014, .012) * (z - .3);
      vec3 c = texture2D(tRed, clamp(u, .002, .998)).rgb; vec2 q = vec2(1.7777, 1.), e1 = (u - vec2(.507, .563)) * q, e2 = (u - vec2(.661, .602)) * q;
      float near = min(length(e1), length(e2)), n = fb(u * vec2(.9, .5) + uT * .01);
      float lit = smoothstep(0., .5, uRev * 2.1 - near * 1.25 - n * .55); vec3 g = vec3(1., .1, .36);
      float on = smoothstep(0., .12, uRev), beat = .8 + .2 * sin(uT * 2.1);
      c = c * lit * 1.05 + c * g * exp(-near * 13.) * on * 1.6;
      c += g * (exp(-dot(e1, e1) * 520.) + exp(-dot(e2, e2) * 520.)) * .42 * on * beat;
      c += g * (exp(-abs(e1.y) * 210.) * exp(-abs(e1.x) * 4.5) + exp(-abs(e2.y) * 210.) * exp(-abs(e2.x) * 4.5)) * .3 * on * beat;
      return c;
    }
    vec3 rain(vec2 p) {
      vec2 u = cover(p / (1.16 - .1 * uGo), 16. / 9., uFG) - uM * .006; vec3 c = texture2D(tRain, clamp(u, .002, .998)).rgb;
      for (int i = 0; i < 3; i++) { if (uLite > .5 && i == 1) break; float k = float(i) + 1.; vec2 q = rot(-.32) * p * (1.1 + k * .75) + uM * k * .03; q.x *= 24.; float id = floor(q.x), h = fract(sin(id * 91.7 + k * 13.1) * 4375.85), y = fract(q.y * .32 + uT * (1.5 + h) + h * 7.); c += vec3(.75, .82, .95) * smoothstep(.9, 1., y) * smoothstep(.5, .1, abs(fract(q.x) - .5)) * step(.62, h) * (.13 / k); }
      return c;
    }
    void main() {
      vec2 p = (vUv * 2. - 1.) * vec2(uA, 1.); float an = uA < .8 ? .82 : .46; vec2 d = vec2(cos(an), sin(an)), n = vec2(-d.y, d.x), o = vec2(uA < .8 ? 0. : -.1, 0.);
      if (uCut <= 0.) { gl_FragColor = vec4(red(p), 1.); return; }
      float s = dot(p - o, n), l = dot(p - o, d), side = s < 0. ? -1. : 1., L = length(vec2(uA, 1.)) + .2;
      float draw = smoothstep(0., .16, uCut), open = smoothstep(.24, 1., uCut); open = open * open;
      float gone = open * 2.4; bool still = abs(s) > gone; vec3 c;
      if (still) { vec2 q = p - side * (n * gone + d * open * .7); c = red(q); c += vec3(1.) * exp(-(abs(s) - gone) * 60.) * smoothstep(.2, .3, uCut) * (1. - open) * .9; c *= 1. - .35 * open; }
      else { c = rain(p); c *= smoothstep(0., .25, uCut - .2) ; c += vec3(.8, .86, 1.) * exp(-(gone - abs(s)) * 9.) * .35 * (1. - open);
        /* Quiet the side the form sits on */ c *= mix(1., uA < .8 ? .34 : mix(.2, 1., smoothstep(.3, .72, vUv.x)), uGo); }
      if (uCut > .13 && uCut < .25) { float y = dot(c, vec3(.3, .59, .11)); c = mix(vec3(.97), vec3(.02, .01, .04), step(.17, y)); }
      float w = .013 * smoothstep(-L, L * .4, l) * smoothstep(L, L * .3, l) * (1. - smoothstep(.2, .42, uCut));
      float on = step(l, mix(-L, L, draw)); c = mix(c, vec3(1.), smoothstep(w, w * .3, abs(s)) * on * step(.0001, w)); c += vec3(.8, .85, 1.) * exp(-abs(s) * 34.) * on * .55 * (1. - smoothstep(.16, .4, uCut));
      gl_FragColor = vec4(c, 1.);
    }`, uF);

  /* Screen position (portal units) of the left eye, so the closing portal can land on it. */
  function eyeAt() { const A = uA.value, sx = A > V ? 1 / A : 1 / V, sy = A > V ? V / A : 1, f = [Math.min(1 - sx * A * .5, Math.max(sx * A * .5, uF.uFR.value.x)), Math.min(1 - sy * .5, Math.max(sy * .5, uF.uFR.value.y))]; return [(.507 - f[0]) * 2 / sx * 1.06, (.563 - f[1]) * 2 / sy * 1.06]; }
  function size(A) {
    uA.value = A; const tall = A < .8;
    uP.uFocus.value.set(tall ? PUPIL.x : .5, .5); uF.uFR.value.set(tall ? .56 : .52, .5); uF.uFG.value.set(tall ? .74 : .5, .5);
  }
  return { flat, layers, cam, panels, poseLayers, corner, wipeUv, portal, uP, finale, uF, eyeAt, size, uT, tRaw, tCut, tEye, tRed, tRain };
}
