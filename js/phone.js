/* The phone in the Edits section is a real 3D model, drawn in its own small canvas behind the live screen.
   home.js owns the pose (scroll and pointer); this file draws the body and lays the HTML screen on its glass
   with the same matrix, so the video stays sharp and the buttons stay clickable.
   Without WebGL the plain CSS phone in home.css is used instead. */
import * as T from '../vendor/three.module.min.js';

const device = document.querySelector('.phone'), screen = device.querySelector('.screen');
/* Millimetre-like units: the body is 100 tall. */
const BH = 100, BW = 48.4, D = 5.4, RAD = 8.9, BEZEL = 1.55;

const hex = (v, k = 1) => new T.Color(v).convertSRGBToLinear().multiplyScalar(k);
const nap = ms => new Promise(r => setTimeout(r, ms));

/* Rounded rectangle whose corners ease into the sides instead of starting abruptly. */
export function plate(w, h, r, x = 0, y = 0, S = T.Shape) {
  const s = new S(), a = w / 2, b = h / 2, e = r * 1.28, c = r * .33; r = e;
  s.moveTo(x - a + r, y - b); s.lineTo(x + a - r, y - b); s.bezierCurveTo(x + a - c, y - b, x + a, y - b + c, x + a, y - b + r);
  s.lineTo(x + a, y + b - r); s.bezierCurveTo(x + a, y + b - c, x + a - c, y + b, x + a - r, y + b);
  s.lineTo(x - a + r, y + b); s.bezierCurveTo(x - a + c, y + b, x - a, y + b - c, x - a, y + b - r);
  s.lineTo(x - a, y - b + r); s.bezierCurveTo(x - a, y - b + c, x - a + c, y - b, x - a + r, y - b);
  return s;
}
export function slab(w, h, r, depth, bevel, seg = 4) {
  const g = new T.ExtrudeGeometry(plate(w - bevel * 2, h - bevel * 2, Math.max(.05, r - bevel)), { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 20 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
}

function studio() {
  /* What the metal and glass reflect: a dim room that brightens upward, and softboxes. */
  const s = new T.Scene(), dome = new T.SphereGeometry(30, 40, 24), p = dome.attributes.position, col = [];
  const lo = hex(0x1a1626, .9), hi = hex(0xb9aee0, 1.15), at = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 30, x = p.getX(i) / 30, k = T.MathUtils.smoothstep(y * .8 - x * .45, -.55, .95); at.copy(lo).lerp(hi, k); col.push(at.r, at.g, at.b); }
  dome.setAttribute('color', new T.Float32BufferAttribute(col, 3)); s.add(new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const box = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: hex(c, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(0xffffff, 9, 9, 3, 0, 8, 3); box(0xffffff, 6.5, 4, 11, -8, 1, -.5); box(0xd9ccff, 6, 3.4, 11, 8, 0, -1);
  box(0xffffff, 5, 7, 1.6, 2, 5, -8); box(0x9d6bff, 5, 3, 9, -5, -2, -7); box(0x8d9bff, 2.4, 9, 2.4, 0, -8, 2); box(0xffffff, 2.6, 3, 8, -6.5, 5, 7);
  return s;
}

/* studio(), already blurred for every roughness and saved to a file: working it out here froze the page for a second.
   Half floats, gzipped: all high bytes, then all low bytes, one colour channel after another. After changing studio(), bake it again. */
async function light(gl) {
  try {
    const W = 384, H = 512, n = W * H, r = await fetch('assets/img/phone-light.bin'); if (!r.ok) throw 0;
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); if (b.length !== n * 6) throw 0;
    const px = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) px[i * 4 + k] = b[k * n + i] << 8 | b[(k + 3) * n + i]; px[i * 4 + 3] = 15360; }
    const t = new T.DataTexture(px, W, H, T.RGBAFormat, T.HalfFloatType, T.CubeUVReflectionMapping); t.magFilter = t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
  } catch (_) { const pm = new T.PMREMGenerator(gl), t = pm.fromScene(studio(), .025).texture; pm.dispose(); return t; }
}

function cutout(w, h, r) {
  const c = document.createElement('canvas'), k = 1024 / h, x = c.getContext('2d'); c.height = 1024; c.width = Math.round(w * k);
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, 1024); x.fillStyle = '#fff'; x.translate(c.width / 2, 512); x.beginPath();
  plate(w * k, 1024, r * k).getPoints(24).forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.fill();
  return new T.CanvasTexture(c);
}

function build(logo) {
  const g = new T.Group(), std = o => new T.MeshStandardMaterial(o), add = (geo, mat, x = 0, y = 0, z = 0, to = g) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
  const metal = std({ color: hex(0xd6d0de), metalness: 1, roughness: .24 }), brushed = std({ color: hex(0xb8b1c4), metalness: 1, roughness: .34 }), band = std({ color: hex(0x6d6778), metalness: .3, roughness: .6 });
  const black = std({ color: hex(0x020203), metalness: 0, roughness: .12 }), dark = std({ color: hex(0x050507), roughness: .5 });
  const satin = new T.MeshPhysicalMaterial({ color: hex(0x57506e), metalness: .6, roughness: .33, clearcoat: .5, clearcoatRoughness: .25 });

  add(slab(BW, BH, RAD, D, .8, 6), metal);
  add(slab(BW - 1.1, BH - 1.1, RAD - .5, .5, .16, 3), black, 0, 0, D / 2 - .06);
  add(slab(BW - 1.1, BH - 1.1, RAD - .5, .5, .16, 3), satin, 0, 0, -D / 2 + .06);

  /* The back glass bows very slightly, so light slides across it as it turns. */
  const bow = new T.PlaneGeometry(BW - 1.7, BH - 1.7, 20, 40), bp = bow.attributes.position, bn = bow.attributes.normal, v = new T.Vector3();
  for (let i = 0; i < bp.count; i++) { v.set(bp.getX(i) * .017, bp.getY(i) * .0085, 1).normalize(); bn.setXYZ(i, v.x, v.y, v.z); }
  const sheet = satin.clone(); sheet.alphaMap = cutout(BW - 1.7, BH - 1.7, RAD - .8); sheet.alphaTest = .5; add(bow, sheet, 0, 0, -D / 2 - .2).rotation.y = Math.PI;

  /* Buttons, antenna lines, port */
  const key = (h, x, y) => { const m = add(slab(2.1, h, 1, 1, .22, 3), brushed, x, y, 0); m.rotation.y = Math.PI / 2; };
  key(4.6, -BW / 2, 26.5); key(8.2, -BW / 2, 17.2); key(8.2, -BW / 2, 7.4); key(12.6, BW / 2, 14);
  [[-1, 38], [1, 38], [-1, -38], [1, -38]].forEach(p => add(new T.BoxGeometry(.06, .9, D - 1.7), band, p[0] * BW / 2, p[1], 0));
  [-1, 1].forEach(s => add(new T.BoxGeometry(.9, .06, D - 1.7), band, s * 13, s * BH / 2, 0));
  const port = add(slab(6, 1.8, .85, .3, .05, 2), dark, 0, -BH / 2, 0); port.rotation.x = Math.PI / 2;
  const hole = new T.CylinderGeometry(.5, .5, .2, 14); for (let i = 0; i < 5; i++) [-1, 1].forEach(s => add(hole, dark, s * (6.4 + i * 1.7), -BH / 2, 0));

  /* Camera island, on the back: seen from behind it sits top left, which is +x here. */
  const isle = new T.Group(); isle.position.set(BW / 2 - 14.1, BH / 2 - 14.1, -D / 2); isle.rotation.y = Math.PI; g.add(isle);
  add(slab(24.6, 24.6, 6.4, 2.2, .55, 5), satin, 0, 0, .55, isle);
  const ring = new T.LatheGeometry([[3.7, 0], [4.75, 0], [4.75, 1.35], [4.55, 1.62], [4.1, 1.7], [3.85, 1.55], [3.7, 1.1]].map(p => new T.Vector2(p[0], p[1])), 56); ring.rotateX(Math.PI / 2);
  const glass = new T.MeshPhysicalMaterial({ color: hex(0x04040a), metalness: 0, roughness: .04, clearcoat: 1, clearcoatRoughness: .02 });
  const coat = new T.MeshPhysicalMaterial({ color: hex(0x120a2e), metalness: .7, roughness: .08, emissive: hex(0x5a2bd0), emissiveIntensity: .16, clearcoat: 1 });
  const lens = (x, y) => {
    const l = new T.Group(); l.position.set(x, y, 1.6); isle.add(l);
    add(ring, metal, 0, 0, 0, l);
    const disc = (r, z, m) => { const c = new T.CircleGeometry(r, 48); add(c, m, 0, 0, z, l); };
    disc(3.86, .95, glass);
    const tube = (r, w, z, m) => add(new T.RingGeometry(r - w, r, 48), m, 0, 0, z, l);
    tube(3.05, .22, .97, brushed); tube(2.3, .5, .98, dark);
    const dome = new T.SphereGeometry(1.75, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); dome.rotateX(Math.PI / 2); dome.scale(1, 1, .3); add(dome, coat, 0, 0, .97, l);
    add(new T.CircleGeometry(.34, 20), std({ color: hex(0xffffff), emissive: hex(0xcdd6ff), emissiveIntensity: .5 }), -.62, .7, 1.52, l);
  };
  lens(-5.7, 5.7); lens(-5.7, -5.7); lens(5.7, 0);
  const flash = new T.CylinderGeometry(1.75, 1.75, .3, 32); flash.rotateX(Math.PI / 2);
  add(flash, std({ color: hex(0xfff0d2), roughness: .35, emissive: hex(0xffe2b0), emissiveIntensity: .22 }), 5.9, 8.1, 1.72, isle);
  add(flash, black, 5.9, -8.1, 1.7, isle); const mic = new T.CylinderGeometry(.42, .42, .3, 16); mic.rotateX(Math.PI / 2); add(mic, dark, 9.4, 4.7, 1.7, isle);

  /* SLSK on the back, polished into the glass */
  if (logo) {
    const mark = add(new T.PlaneGeometry(21, 21 * logo.image.height / logo.image.width), std({ color: hex(0xffffff), metalness: 1, roughness: .2, emissive: hex(0xcfc4ee), emissiveIntensity: .35, alphaMap: logo, transparent: true }), 0, -4, -D / 2 - .26);
    mark.rotation.y = Math.PI;
  }
  return g;
}

/* White lettering on black, for use as an alpha map. */
function stamp() {
  return new Promise(done => {
    const i = new Image(); i.onerror = () => done(null);
    i.onload = () => {
      const c = document.createElement('canvas'), w = c.width = 768, h = c.height = Math.round(768 * (i.naturalHeight || 2) / (i.naturalWidth || 3)), x = c.getContext('2d');
      x.drawImage(i, 24, 24, w - 48, h - 48); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      const t = new T.CanvasTexture(c); t.anisotropy = 8; done(t);
    };
    i.src = 'assets/img/logo-bold.svg';
  });
}

async function start() {
  const canvas = document.createElement('canvas'); canvas.className = 'body3d'; canvas.setAttribute('aria-hidden', 'true');
  let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); } catch (_) { return; }
  T.ColorManagement.enabled = false; gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1; gl.setClearColor(0, 0);
  const logo = await stamp(), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 10, 9000), rig = new T.Group(), body = build(logo);
  rig.matrixAutoUpdate = false; rig.add(body); scene.add(rig); await nap(120);
  scene.environment = await light(gl); await nap(120);
  if (gl.compileAsync) await gl.compileAsync(scene, cam); else gl.compile(scene, cam);

  const FIT = 1.36, F = new T.Matrix4().makeScale(1, -1, 1), M = new T.Matrix4(), C = new T.Matrix4(), Z = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), O = new T.Vector3(), S = new T.Vector3();
  let h = 0, side = 0, last = '', rad = Math.PI / 180;
  function size() {
    const n = device.offsetHeight; if (!n || n === h) return; h = n; side = Math.round(h * FIT);
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, window.SLSK.lite ? 1 : 1.5)); gl.setSize(side, side, false);
    const far = h * 2.1; cam.position.z = far; cam.near = far * .3; cam.far = far * 2; cam.fov = 2 * Math.atan(side / 2 / far) / rad; cam.updateProjectionMatrix();
    const u = h / BH; body.scale.setScalar(u); Z.makeTranslation(0, 0, (D / 2 + .2) * u);
    device.style.setProperty('--bezel', BEZEL * u + 'px'); device.style.setProperty('--r', (RAD * 1.1 - BEZEL) * u + 'px'); last = '';
  }
  function draw(p) {
    size(); if (!h) return;
    const id = [p.s, p.rx + p.lx, p.ry + p.ly, p.rz].map(v => v.toFixed(3)).join(); if (id === last) return; last = id;
    E.set((p.rx + p.lx) * rad, (p.ry + p.ly) * rad, p.rz * rad); M.compose(O, Q.setFromEuler(E), S.setScalar(Math.max(.001, p.s)));
    rig.matrix.copy(M); rig.matrixWorldNeedsUpdate = true; gl.render(scene, cam);
    /* Same matrix for the HTML screen, with CSS's y axis pointing down. */
    C.copy(F).multiply(M).multiply(Z).multiply(F);
    screen.style.transform = 'perspective(' + h * 2.1 + 'px) matrix3d(' + C.elements.map(v => +v.toFixed(5)).join() + ')';
    const front = M.elements[10] > 0; if (screen._f !== front) { screen._f = front; screen.style.visibility = front ? '' : 'hidden'; }
    screen.style.setProperty('--glare', ((p.ry + p.ly) % 360 * 2.2 + (p.rx + p.lx) * 1.4).toFixed(1) + '%');
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); window.SLSK.phone3d = null; canvas.remove(); device.classList.remove('solid'); screen.style.transform = screen.style.visibility = ''; });
  addEventListener('slsk-lite', () => { h = 0; });
  device.prepend(canvas); device.classList.add('solid'); device.style.transform = '';
  window.SLSK.phone3d = draw; draw(window.SLSK.pose || { s: 1, rx: 0, ry: 0, rz: 0, lx: 0, ly: 0 });
}
/* Built while the visitor is still on the opening shot, after the film has warmed up. */
let going = false; const go = () => { if (!going) { going = true; start(); } };
addEventListener('slsk-ready', () => setTimeout(go, 900)); /* film.js: the opening has played */
addEventListener('load', () => { if (!document.documentElement.classList.contains('cine')) setTimeout(go, 1500); });
