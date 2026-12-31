// The 3D camera on the home page (three.js). app.js drives the timeline; this file only draws.
// create(host, photos) -> { draw(i, tt, filmT), dispose() }. Throws if WebGL is not available.
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const SNAP = 1500, SCENE = 4400;
const clamp = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = x => 1 - Math.pow(1 - clamp(x), 3);
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };

function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function slab(shape, depth, bevel, mat) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
}
function cyl(r, h, mat, seg = 64) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.rotation.x = Math.PI / 2; // axis toward the viewer
  return m;
}
function label(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#e6dfd9'; x.font = '600 52px "Instrument Sans", Arial, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if ('letterSpacing' in x) x.letterSpacing = '14px';
  x.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function blob() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildCamera() {
  const cam = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x2b2725, roughness: 0.42, metalness: 0.15 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.92, metalness: 0 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xcfc8c1, roughness: 0.28, metalness: 1 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.55, metalness: 0.2 });
  const red = new THREE.MeshStandardMaterial({ color: 0xa8392e, roughness: 0.35, metalness: 0.2, emissive: 0x3a0d09 });

  const main = slab(roundRect(3.4, 2.1, 0.3), 0.9, 0.08, body); cam.add(main);
  // leather band around the middle and grip
  const band = slab(roundRect(3.42, 1.25, 0.12), 0.94, 0.03, leather); band.position.y = -0.18; cam.add(band);
  const grip = slab(roundRect(0.78, 1.9, 0.32), 0.36, 0.1, leather); grip.position.set(-1.25, -0.04, 0.55); cam.add(grip);
  // top hump (viewfinder) with the name
  const hs = new THREE.Shape(); hs.moveTo(-0.8, 0); hs.lineTo(0.8, 0); hs.lineTo(0.55, 0.62); hs.lineTo(-0.55, 0.62); hs.closePath();
  const hump = slab(hs, 0.78, 0.06, body); hump.position.set(0.25, 1.05, 0); cam.add(hump);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.24), new THREE.MeshBasicMaterial({ map: label('GAVIOTTA'), transparent: true }));
  name.position.set(0.25, 1.36, 0.49); name.rotation.x = -0.38; cam.add(name);
  const hot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.5), metal); hot.position.set(0.25, 1.72, 0); cam.add(hot);
  // mode dial (left) and shutter button (right)
  const dial = new THREE.Group(); dial.position.set(-1.05, 1.17, 0);
  const d1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 48), black); dial.add(d1);
  for (let k = 0; k < 28; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.05), metal); const a = k / 28 * Math.PI * 2; r.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34); r.rotation.y = -a; dial.add(r); }
  cam.add(dial);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.12, 40), black); collar.position.set(1.15, 1.12, 0.12); cam.add(collar);
  const shutter = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 40), metal); shutter.position.set(1.15, 1.22, 0.12); cam.add(shutter);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 12), red); dot.position.set(1.3, 0.72, 0.5); cam.add(dot);
  // strap lugs
  for (const s of [-1, 1]) { const lug = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 24), metal); lug.position.set(s * 1.74, 0.75, 0); lug.rotation.y = Math.PI / 2; cam.add(lug); }
  // lens
  const lens = new THREE.Group(); lens.position.set(0.25, -0.12, 0.45);
  const add = (m, z) => { m.position.z = z; lens.add(m); return m; };
  add(cyl(0.98, 0.12, metal), 0.06);
  add(cyl(0.9, 0.5, black), 0.36);
  for (let k = 0; k < 7; k++) add(cyl(0.915, 0.035, black, 64), 0.18 + k * 0.05); // focus ring ridges
  add(cyl(0.88, 0.42, body), 0.8);
  add(cyl(0.885, 0.04, red), 0.62);
  add(cyl(0.84, 0.1, black), 1.05);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x07090f, roughness: 0.04, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, iridescence: 0.3, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 600] });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.7, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
  glass.rotation.x = Math.PI / 2; glass.scale.set(1, 0.28, 1); glass.position.z = 1.04; lens.add(glass);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.3, 48), new THREE.MeshBasicMaterial({ color: 0x1f1830 })); iris.position.z = 1.06; lens.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), new THREE.MeshBasicMaterial({ color: 0x050407 })); pupil.position.z = 1.065; lens.add(pupil);
  cam.add(lens);
  return { cam, shutter, lensFront: new THREE.Vector3(0.25, -0.12, 1.6) };
}

export function create(host, photos) {
  const canvas = document.createElement('canvas');
  canvas.className = 'c3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.prepend(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  const view = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  view.position.set(0, 0.35, 11);

  const key = new THREE.DirectionalLight(0xfff1e6, 2.2); key.position.set(-4, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb3a6, 1.6); rim.position.set(5, 2, -4); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const flash = new THREE.PointLight(0xffffff, 0, 30, 1.5); flash.position.set(1, 2.5, 4); scene.add(flash);

  const rig = new THREE.Group(); scene.add(rig);
  const { cam, shutter, lensFront } = buildCamera();
  rig.add(cam);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.6), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.45; scene.add(shadow);

  // the photo that comes out of the lens: white border + picture
  const loader = new THREE.TextureLoader();
  const tex = photos.map(src => { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; });
  const card = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 3.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.0), new THREE.MeshBasicMaterial({ transparent: true, map: tex[0] }));
  pic.position.z = 0.005; card.add(paper, pic); card.visible = false; scene.add(card);

  // pointer: the camera turns a little toward the mouse or finger
  let px = 0, py = 0, tx = 0, ty = 0, last = null;
  const onMove = e => {
    const r = host.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (last && !host._running) requestAnimationFrame(() => draw(...last));
  };
  const onLeave = () => { tx = ty = 0; };
  host.addEventListener('pointermove', onMove); host.addEventListener('pointerleave', onLeave);

  let w = 0, h = 0;
  const resize = () => {
    const r = host.getBoundingClientRect();
    if (r.width === w && r.height === h) return;
    w = r.width; h = r.height; renderer.setSize(w, h, false);
    view.aspect = w / h;
    // keep the whole camera in view whatever the box shape
    const fit = Math.max(1, 1.05 / view.aspect);
    view.position.z = 11 * fit; view.updateProjectionMatrix();
  };
  const tmp = new THREE.Vector3();

  function draw(i, tt, filmT) {
    last = [i, tt, filmT];
    resize();
    px += (tx - px) * 0.08; py += (ty - py) * 0.08;
    const t = filmT / 1000;
    // idle: slow turn; before the shot it squares up to the viewer
    const face = sm((tt - 600) / 700) * (1 - sm((tt - 3900) / 500));
    const idle = Math.sin(t * 0.9) * 0.45;
    rig.rotation.y = idle * (1 - face) + px * 0.35;
    rig.rotation.x = 0.12 + Math.sin(t * 0.7) * 0.04 + py * 0.15;
    rig.position.y = Math.sin(t * 1.3) * 0.06;
    shutter.position.y = 1.22 - (tt > SNAP - 260 && tt < SNAP + 120 ? 0.05 : 0);
    flash.intensity = tt >= SNAP && tt < SNAP + 420 ? 120 * (1 - (tt - SNAP) / 420) : 0;
    // photo: out of the lens, to the front, hold, then away
    const out = ease((tt - SNAP) / 800), gone = sm((tt - 3950) / 450);
    card.visible = tt >= SNAP;
    if (card.visible) {
      pic.material.map = tex[i];
      rig.updateMatrixWorld(true);
      tmp.copy(lensFront).applyMatrix4(cam.matrixWorld);
      const dist = view.position.z - 4.2;
      const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
      const target = Math.min(visH * 0.76 / 3.2, visH * view.aspect * 0.8 / 2.56);
      const s = (0.12 + (target - 0.12) * out) * (1 + 0.035 * clamp((tt - 2300) / 1700));
      card.scale.setScalar(s);
      card.position.set(tmp.x * (1 - out), (tmp.y * (1 - out) + 0.2 * out) + gone * 1.2, tmp.z + (4.2 - tmp.z) * out + gone * 1.5);
      card.rotation.set(-0.25 * (1 - out) + Math.sin(t * 1.1) * 0.025, rig.rotation.y * (1 - out) + Math.sin(t * 0.8) * 0.04, Math.sin(t * 0.6) * 0.015 * out);
      paper.material.opacity = pic.material.opacity = 1 - gone;
    }
    renderer.render(scene, view);
  }
  return {
    draw,
    dispose() {
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave);
      tex.forEach(t => t.dispose()); env.dispose(); pmrem.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    }
  };
}
