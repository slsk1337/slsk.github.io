/* The opening. A phone on its side on a desk in a pitch-black room. It buzzes, the screen wakes, the edit playing on it
   lights the desk and the air above it. Scrolling dives into the screen, whose picture turns out to be
   the first frame of the reel. The edit is a sideways one, made for a phone turned like this. Everything is lit by the video: tGlow is a tiny blurred copy of it. */
import * as T from '../vendor/three.module.min.js';
import { clamp, mix, ramp, smooth, noise, COMMON, VERT, uLite } from './acts.js';
import { slab, plate } from './phone.js';

const U = .02, SW = 45.3 * U, SH = 96.9 * U, TOP = .118, TILT = .3, YAW = Math.PI / 2 + TILT; /* phone: 2 units long, lying on y = 0, its top to the left */

export function opening({ clip, ar, small }) {
  const n1 = (x = 0) => ({ value: x }), v2 = (x = 0, y = 0) => ({ value: new T.Vector2(x, y) });
  const glow = new T.WebGLRenderTarget(12, 24, { minFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false });
  const u = { tN: { value: noise() }, tClip: clip, tGlow: { value: glow.texture }, uA: n1(1), uT: n1(), uAr: n1(ar), uOn: n1(), uMoon: n1(), uIn: n1(), uRes: v2(1, 1), uInv: { value: new T.Matrix4() }, uEye: { value: new T.Vector3() }, uHaze: n1(1), uLite,
    uObj: { value: [new T.Vector3(.72, 1.28, .3), new T.Vector3(.3, -1.72, .4), new T.Vector3(1.15, -.42, .3)] } };
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .02, 40), rig = new T.Group(); rig.rotation.set(-Math.PI / 2, 0, YAW); rig.position.y = .056; scene.add(rig);

  /* Picture along the phone's long side, filling it, and the same picture filling the browser window. */
  const PIC = /* glsl */`uniform sampler2D tClip; uniform float uAr, uOn;
    vec2 onPhone(vec2 q) { return vec2(1. - q.y, (q.x - .5) * uAr * ${(SW / SH).toFixed(4)} + .5); }`;
  const tiny = new T.Scene(), flat = new T.Camera(); const tq = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: COMMON + PIC + /* glsl */`
    varying vec2 vUv; void main() { vec3 c = vec3(0.); for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec3 g = texture2D(tClip, onPhone(clamp(vUv + vec2(float(x) * .16, float(y) * .055), .02, .98))).rgb; c += g * g; } gl_FragColor = vec4(c / 25. * uOn, 1.); }` })); tq.frustumCulled = false; tiny.add(tq);

  /* Light from the screen: three soft sources along it, a little above the glass. */
  const LIT = COMMON + /* glsl */`
    uniform sampler2D tGlow; uniform mat4 uInv; uniform vec3 uEye; uniform float uMoon; varying vec3 vW, vN;
    vec3 lit(vec3 P, vec3 N, vec3 base, float gloss, float metal) {
      vec3 v = normalize(uEye - P), n = normalize(N), L = (uInv * vec4(P, 1.)).xyz, d = vec3(0.), s = vec3(0.), nl = normalize((uInv * vec4(n, 0.)).xyz), vl = normalize((uInv * vec4(v, 0.)).xyz);
      for (int i = 0; i < 3; i++) { float y = (float(i) - 1.) * .62; vec3 to = vec3(clamp(L.x, -.3, .3), y + clamp(L.y - y, -.3, .3), .34) - L; float q = dot(to, to); to /= sqrt(q);
        vec3 c = texture2D(tGlow, vec2(.5 + clamp(L.x, -.4, .4), .5 + y * .5)).rgb; float at = 1. / (.22 + q * 1.5);
        d += c * at * max(dot(nl, to) * .85 + .15, 0.); s += c * at * pow(max(dot(nl, normalize(to + vl)), 0.), gloss) * gloss * .05; }
      float f = pow(1. - max(dot(n, v), 0.), 4.); vec3 moon = vec3(.3, .42, .75) * uMoon * 1.9 * (pow(max(dot(n, normalize(vec3(-.5, .5, -.8))), 0.), 2.) * .5 + f * .35);
      vec3 r = base * d * 2.3 * (1. - metal * .6) + s * mix(vec3(.4), vec3(1.), metal) + moon * mix(.25, 1., metal + .3) * (base + .06);
      return r / (1. + .75 * max(r.r, max(r.g, r.b))); /* bright spots roll off instead of burning out */
    }`;
  const vert = 'varying vec3 vW, vN; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }';
  const skin = (color, gloss, metal) => new T.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: LIT + `void main() { gl_FragColor = vec4(lit(vW, vN, vec3(${color}), ${gloss.toFixed(1)}, ${metal.toFixed(1)}), 1.); }` });
  const put = (geo, mat, x = 0, y = 0, z = 0, to = scene) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };

  /* Desk: dark oak, with the objects' shadows falling away from the phone */
  const desk = put(new T.PlaneGeometry(26, 26), new T.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: LIT + /* glsl */`
    uniform vec3 uObj[3];
    void main() {
      vec2 g = vW.xz; float plank = floor(g.y / 1.35 + .37), seam = abs(fract(g.y / 1.35 + .37) - .5) * 2.; vec2 w = vec2(g.x * .055 + plank * .37, g.y * .62);
      float warp = fb(w * vec2(1., .35)) * .16, grain = fb(vec2(w.x, w.y + warp)), fine = fb(vec2(w.x * 2.2, w.y * 5.));
      vec3 base = mix(vec3(.10, .062, .042), vec3(.30, .19, .125), smoothstep(.25, .75, grain)) * (.72 + .5 * fine); base *= 1. - .75 * smoothstep(.985, .998, seam);
      vec3 n = normalize(vec3((fine - .5) * .16, 1., (grain - .5) * .2 + (fine - .5) * .12)); vec3 c = lit(vW, n, base, 26., 0.);
      vec3 L = (uInv * vec4(vW, 1.)).xyz; vec2 from = vec2(0., clamp(L.y, -.6, .6)), dir = L.xy - from; float sh = 1.;
      for (int i = 0; i < 3; i++) { vec3 o = uObj[i]; vec2 e = o.xy - from; float t = clamp(dot(e, dir) / max(dot(dir, dir), .001), 0., 1.), d = length(e - dir * t); float after = smoothstep(.0, .5, length(dir) - length(e) + o.z); sh *= mix(1., smoothstep(o.z * .72, o.z * (1.15 + after * .5), d), after * .88); }
      vec2 b = abs(L.xy) - vec2(${(24.2 * U).toFixed(3)}, 1.); float edge = length(max(b, 0.)); sh *= mix(.12, 1., smoothstep(0., .075, edge));
      gl_FragColor = vec4(c * sh, 1.);
    }` })); desk.rotation.x = -Math.PI / 2;

  /* Phone */
  const metal = skin('.55, .53, .60', 34, 1), black = skin('.012, .012, .016', 90, .2), body = new T.Group(); body.scale.setScalar(U); rig.add(body);
  put(slab(48.4, 100, 8.9, 5.4, .8, 5), metal, 0, 0, 0, body); put(slab(47.3, 98.9, 8.4, .5, .16, 3), black, 0, 0, 2.66, body);
  put(slab(2, 12.6, 1, 2.1, .3, 3), metal, 24.2, 14, 0, body); [17.2, 7.4].forEach(y => put(slab(2, 8.2, 1, 2.1, .3, 3), metal, -24.2, y, 0, body));
  const sg = new T.ShapeGeometry(plate(45.3, 96.9, 8.2), 24), sp = sg.attributes.position, suv = new Float32Array(sp.count * 2); for (let i = 0; i < sp.count; i++) { suv[i * 2] = sp.getX(i) / 45.3 + .5; suv[i * 2 + 1] = sp.getY(i) / 96.9 + .5; } sg.setAttribute('uv', new T.BufferAttribute(suv, 2));
  const screen = put(sg, new T.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: 'precision highp float; uniform float uIn, uA; uniform vec2 uRes; varying vec2 vUv; varying vec3 vW;' + PIC + /* glsl */`
    void main() {
      vec2 w = gl_FragCoord.xy / uRes - .5, cover = (uA > uAr ? vec2(1., uAr / uA) : vec2(uA / uAr, 1.)) * .97;
      vec3 c = texture2D(tClip, clamp(mix(onPhone(vUv), w * cover + .5, uIn), .002, .998)).rgb;
      vec2 q = (vUv - vec2(.5, .963)) * vec2(45.3, 96.9); float isle = length(vec2(max(abs(q.x) - 4.6, 0.), q.y)) - 1.75; c *= mix(smoothstep(-.12, .12, isle), 1., uIn);
      gl_FragColor = vec4(c * uOn * 1.06 + vec3(.006, .007, .012) * (1. - uIn), 1.);
    }` }), 0, 0, 2.95, body);

  /* On the desk: a film can, a mug, a pair of earbuds in their case */
  const lathe = (pts, n = 56) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n), objs = u.uObj.value, world = (o, y = 0) => new T.Vector3(o.x, o.y, 0).applyEuler(rig.rotation).setY(y);
  const can = new T.Group(); can.position.copy(world(objs[0])); scene.add(can);
  put(lathe([[0, 0], [.27, 0], [.29, .02], [.29, .05], [.265, .06], [.265, .5], [.29, .51], [.29, .55], [.27, .57], [.1, .57], [.1, .66], [.085, .68], [0, .68]]), skin('.40, .22, .62', 40, .6), 0, 0, 0, can);
  const tongue = new T.PlaneGeometry(1.15, .4, 24, 1), tp = tongue.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i) + .575; tp.setXYZ(i, .2 + x, tp.getY(i) + .28, .16 + Math.sin(x * 2.1) * .16); } tongue.computeVertexNormals();
  const strip = put(tongue, new T.ShaderMaterial({ uniforms: u, vertexShader: vert, side: T.DoubleSide, fragmentShader: LIT + 'varying vec2 vUv; void main() { vec2 q = vec2(fract(vUv.x * 15.) - .5, abs(vUv.y - .5) - .43); if (abs(q.x) < .26 && abs(q.y) < .028) discard; float f = step(abs(vUv.y - .5), .36) * step(.06, fract(vUv.x * 2.4)); vec3 n = vN, to = vec3(-vW.x, .4, -vW.z); if (dot(n, to) < 0.) n = -n; gl_FragColor = vec4(lit(vW, n, mix(vec3(.13, .08, .09), vec3(.95, .50, .30), f), 14., .2), 1.); }' }), 0, 0, 0, can); can.rotation.y = -1.15; strip.rotation.y = .15;
  const mug = new T.Group(); mug.position.copy(world(objs[1])); scene.add(mug); mug.rotation.y = -.5;
  const clay = skin('.42, .40, .46', 22, 0); put(lathe([[0, 0], [.3, 0], [.35, .03], [.37, .12], [.38, .78], [.37, .8], [.345, .79], [.335, .7], [.33, .12], [0, .1]]), clay, 0, 0, 0, mug); put(new T.CircleGeometry(.335, 40), skin('.05, .025, .015', 120, 0), 0, .66, 0, mug).rotation.x = -Math.PI / 2;
  put(new T.TorusGeometry(.2, .05, 14, 36, Math.PI), clay, .36, .42, 0, mug).rotation.z = -Math.PI / 2;
  const pods = new T.Group(); pods.position.copy(world(objs[2])); scene.add(pods); pods.rotation.y = TILT + .35; const shell = skin('.62, .61, .66', 60, .1); put(slab(.62, .46, .2, .22, .1, 6), shell, 0, .11, 0, pods).rotation.x = -Math.PI / 2; put(slab(.626, .466, .203, .012, .003, 2), black, 0, .135, 0, pods).rotation.x = -Math.PI / 2;

  /* The headline, painted on the desk along the phone and lit by whatever is playing */
  const paint = { tText: n1(null), uShow: n1() }, sign = new T.Group(); scene.add(sign);
  const words = put(new T.PlaneGeometry(1, 1).translate(.5, -.5, 0), new T.ShaderMaterial({ uniforms: Object.assign(paint, u), vertexShader: vert, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fragmentShader: LIT + /* glsl */`
    uniform sampler2D tText; uniform float uShow, uOn; varying vec2 vUv;
    void main() {
      float a = texture2D(tText, vUv).r; if (a < .01) discard;
      vec2 L = (uInv * vec4(vW, 1.)).xy; float away = length(max(abs(L) - vec2(.48, 1.), 0.)), wear = fb(vW.xz * vec2(.35, 1.6));
      vec3 c = lit(vW, vec3(0., 1., 0.), vec3(1.5), 20., 0.), tint = texture2D(tGlow, vec2(.2, clamp(.5 + L.y * .42, .08, .92))).rgb; tint /= max(max(tint.r, max(tint.g, tint.b)), .02);
      c = max(c, mix(vec3(.93, .90, .88), tint, .3) * .84 * uOn);
      a *= smoothstep(away * 1.1 - .12, away * 1.1 + .22, uShow * 1.75) * mix(.92, 1., smoothstep(.3, .5, wear));
      gl_FragColor = vec4(c, a);
    }` }), 0, .003, 0, sign); words.rotation.x = -Math.PI / 2; words.visible = false; words.renderOrder = 1;
  let layout = '', fontOk = false;
  function letter() {
    const tall = A < .8, id = tall ? 'tall' : 'wide'; if (!fontOk || layout === id) return; layout = id;
    /* Every line is set to the same width, the length of the phone. */
    const lines = tall ? ['Anime edits', 'made on', 'a phone'] : ['Anime edits', 'made on a phone'], w = small ? 1024 : 2048, c = document.createElement('canvas'), x = c.getContext('2d'), F = px => '400 ' + px + 'px "Dela Gothic One", "Arial Black", sans-serif', gap = w * (tall ? .045 : .04);
    const set = lines.map(t => { x.font = F(200); const m = x.measureText(t), px = 200 * (w - 8) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight); x.font = F(px); const b = x.measureText(t); return { t, px, l: b.actualBoundingBoxLeft, up: b.actualBoundingBoxAscent, down: b.actualBoundingBoxDescent }; });
    c.width = w; c.height = Math.ceil(set.reduce((s, l) => s + l.up + l.down + gap, 8)); x.fillStyle = '#000'; x.fillRect(0, 0, w, c.height); x.fillStyle = '#fff'; let y = 4;
    set.forEach(l => { x.font = F(l.px); y += l.up; x.fillText(l.t, 4 + l.l, y); y += l.down + gap; });
    const t = new T.CanvasTexture(c); t.anisotropy = 8; if (paint.tText.value) paint.tText.value.dispose(); paint.tText.value = t;
    const wide = tall ? 1.62 : 1.9; words.scale.set(wide, wide * c.height / w * (tall ? 1 : 1.12), 1); sign.rotation.y = tall ? .1 : .13; sign.position.set(tall ? -.86 : -.9, .003, tall ? .98 : .87); words.visible = true;
  }
  const slow = new Promise(r => setTimeout(r, 2500)); Promise.race([document.fonts ? document.fonts.load('400 100px "Dela Gothic One"', 'Anime edits made on a phone') : slow, slow]).then(() => { fontOk = true; letter(); }, () => { fontOk = true; letter(); });

  /* Light in the hazy air above the glass */
  const box = new T.Vector3(1.05, 1.55, 1.9), fog = new T.Mesh(new T.BoxGeometry(box.x * 2, box.y * 2, box.z).translate(0, 0, box.z / 2), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: vert, fragmentShader: COMMON + /* glsl */`
    uniform sampler2D tGlow; uniform mat4 uInv; uniform vec3 uEye; uniform float uHaze, uLite; varying vec3 vW;
    void main() {
      vec3 o = (uInv * vec4(uEye, 1.)).xyz, e = (uInv * vec4(vW, 1.)).xyz, d = e - o, lo = (vec3(${-box.x}, ${-box.y}, 0.) - o) / d, hi = (vec3(${box.x}, ${box.y}, ${box.z}) - o) / d, mn = min(lo, hi); float a = max(max(max(mn.x, mn.y), mn.z), 0.), len = length(d) * (1. - a);
      float N = uLite > .5 ? 7. : 16., j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23)) + uT) * 43758.5); vec3 c = vec3(0.);
      for (int i = 0; i < 16; i++) { if (float(i) >= N) break; vec3 p = o + d * mix(a, 1., (float(i) + j) / N); vec2 s = p.xy / (vec2(${(SW / 2).toFixed(3)}, ${(SH / 2).toFixed(3)}) * (1. + p.z * .32)); vec2 m = smoothstep(vec2(1.12), vec2(.62), abs(s));
        float n = texture2D(tN, p.xy * .2 + vec2(p.z * .17 + uT * .012, p.z * .31 - uT * .035)).r * .7 + texture2D(tN, p.yx * .47 + vec2(-uT * .02, p.z * .6 - uT * .06)).g * .5;
        c += texture2D(tGlow, clamp(s, -1., 1.) * .42 + .5).rgb * m.x * m.y * exp(-p.z * 1.6) * smoothstep(.0, .42, p.z) * smoothstep(.2, .95, n) * smoothstep(${box.z}, ${(box.z * .5).toFixed(2)}, p.z); }
      gl_FragColor = vec4(c * len / N * 6.5 * uHaze, 0.);
    }` })); fog.frustumCulled = false; fog.position.z = TOP - .056; rig.add(fog); fog.renderOrder = 3;
  const motes = []; for (let i = 0; i < (small ? 70 : 140); i++) motes.push((Math.random() - .5) * 1.5, (Math.random() - .5) * 2.4, .05 + Math.random() * 1.5); const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(motes, 3));
  const dust = new T.Points(mg, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: 'uniform sampler2D tGlow; uniform float uT, uHaze; varying vec3 vC; void main() { vec3 q = position; q.z = mod(q.z + uT * .035 * (1. + fract(position.x * 7.)), 1.55); q.xy += .07 * sin(uT * .35 + position.yx * 9.); vC = texture2D(tGlow, clamp(q.xy * vec2(.9, .45), -.45, .45) + .5).rgb * exp(-q.z * 1.2) * smoothstep(1.55, 1.2, q.z) * smoothstep(0., .1, q.z) * uHaze; vec4 p = modelViewMatrix * vec4(q, 1.); gl_PointSize = clamp(16. / -p.z, 1., 9.); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC * 1.6 * smoothstep(.5, .1, length(gl_PointCoord - .5)), 0.); }' })); dust.frustumCulled = false; dust.renderOrder = 4; rig.add(dust);

  const out = { cover: true, d: 1, x: 1, zoom: 0, cap: false, text: 0 }, up = new T.Vector3(), head = new T.Vector3(-Math.sin(TILT), 0, -Math.cos(TILT)), aim = new T.Vector3(), HIT = .6;
  let clock = 0, A = 1;
  return {
    scene, cam, size(a) { A = a; u.uA.value = a; cam.aspect = a; cam.updateProjectionMatrix(); letter(); }, 
    test(on) { fog.visible = dust.visible = on; u.uOn.value = u.uHaze.value = on ? 1 : 0; },
    pre(gl) { if (!out.cover) return; gl.setRenderTarget(glow); gl.render(tiny, flat); },
    frame(k, dt, time, mouse, w, h) {
      clock += dt * (k > .04 ? 2.5 : 1); const t = clock, tall = A < .8;
      const wake = t < 1.05 ? 0 : t < 1.3 ? .45 * ramp(t, 1.05, 1.18) : mix(.45, 1, smooth(ramp(t, 1.3, 2.1))), buzz = (t > .55 && t < .78) || (t > .92 && t < 1.18) ? 1 : 0;
      u.uT.value = time; u.uOn.value = wake; u.uMoon.value = smooth(ramp(t, .1, .9)) * mix(1, .4, wake); u.uRes.value.set(w, h);
      const s = ramp(k, .03, HIT), e = smooth(s), dive = Math.pow(s, 2.2); out.cover = s < 1;
      rig.position.x = buzz * Math.sin(t * 190) * .005; rig.rotation.z = YAW + buzz * Math.sin(t * 160) * .003; rig.updateMatrixWorld(true); u.uInv.value.copy(rig.matrixWorld).invert();
      /* Camera on an arc from beside the desk to straight above the glass, then down through it */
      const reach = Math.tan(cam.fov * Math.PI / 360), last = Math.min(SH / 2 / (reach * A), SW / 2 / reach) * .86, sweep = smooth(ramp(s, 0, .72));
      const el = mix(tall ? .95 : .64, Math.PI / 2, sweep) + mouse.y * .04 * (1 - sweep), az = mix(tall ? .12 : -.1, TILT, sweep) + mouse.x * .1 * (1 - sweep) + Math.sin(time * .16) * .035 * (1 - sweep);
      const far = Math.exp(mix(Math.log((tall ? 8.2 : 3.95) - .35 * smooth(ramp(t, 0, 3.2))), Math.log(last), dive * .75 + e * .25));
      aim.set(0, mix(tall ? .05 : .12, TOP, sweep), 0); if (!tall) aim.z = .46 * (1 - sweep); else aim.z = .62 * (1 - sweep); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(far).add(aim); 
      up.set(0, 1, 0).lerp(head, sweep).normalize(); cam.up.copy(up); cam.lookAt(aim); u.uEye.value.copy(cam.position);
      u.uIn.value = smooth(ramp(s, .5, .98)); u.uHaze.value = 1 - smooth(ramp(s, .45, .85)); fog.visible = dust.visible = u.uHaze.value > .01 && wake > 0;
      /* Out the other side: the picture is a frame of film */
      const back = ramp(k, HIT, .98), b = 1 - Math.pow(1 - back, 3); out.d = b; out.x = b; out.zoom = out.cover ? Math.pow(s, 6) * .16 : .16 * Math.pow(1 - back, 5);
      paint.uShow.value = smooth(ramp(t, 1.25, 2.9)); out.cap = back > .72; out.text = smooth(ramp(t, 1.9, 2.6)) * (1 - ramp(k, .03, .16));
      return out;
    }
  };
}
