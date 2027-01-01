// The home page's 3D world (three.js), drawn on one fixed canvas behind the page.
// Part 1 (hero): the studio's photos float in a deep, dark space; scrolling flies the viewer through them.
// Part 2 (lens): the 3D camera turns with the scroll, flashes, and the viewer dives into its lens.
// fx.js drives it: create(canvas, opts) -> { setHero, setLens, pointer, velocity, setActive, pick, intro, dispose }.
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { buildCamera } from './cam3d.js';

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const out3 = x => 1 - Math.pow(1 - clamp(x), 3);

const VERT = `
uniform float uTime; uniform float uBend; uniform float uHover;
varying vec2 vUv; varying float vDepth;
void main(){
  vUv = uv; vec3 p = position;
  p.z += sin(uv.x * 3.14159) * uBend;                          // the photo bends with scroll speed
  p.z += sin(uv.y * 6.2831 + uTime * 2.2) * 0.035 * uHover;    // and ripples when the mouse is on it
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform sampler2D uMap; uniform float uAlpha; uniform float uHover; uniform vec2 uSize; uniform float uNear; uniform float uFar;
varying vec2 vUv; varying float vDepth;
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 uv = (vUv - 0.5) * (1.0 - uHover * 0.06) + 0.5;
  vec4 col = texture2D(uMap, uv);
  float g = dot(col.rgb, vec3(0.299, 0.587, 0.114));
  col.rgb = mix(col.rgb, vec3(g) * vec3(1.03, 0.98, 0.94), 0.35 * (1.0 - uHover));  // soft, film-like colour until hovered
  col.rgb *= 0.82 + 0.18 * uHover;
  vec2 p = (vUv - 0.5) * uSize;
  float d = rbox(p, uSize * 0.5, 0.05 * min(uSize.x, uSize.y));
  float a = 1.0 - smoothstep(-0.008, 0.008, d);
  float fade = smoothstep(uFar, uFar * 0.55, vDepth) * smoothstep(0.2, 1.6, vDepth);       // fade in from the dark, out when too close
  gl_FragColor = vec4(col.rgb, a * uAlpha * fade);
  #include <colorspace_fragment>
}`;

export function create(canvas, { files, sizes, mobile, onHover }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x0e0c0b, 1);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);

  // ---------- part 1: floating photos ----------
  const loader = new THREE.TextureLoader();
  const SPAN = mobile ? 40 : 52, FAR = 26;
  const photos = [];
  const group = new THREE.Group(); scene.add(group);
  files.forEach((f, i) => {
    const sz = sizes[f] || [427, 640], aspect = sz[0] / sz[1];
    const h = (mobile ? 1.1 : 1.6) + ((i * 37) % 10) / 10 * (mobile ? 0.7 : 0.9), w = h * aspect;
    const tex = loader.load('photos/thumbs/' + f + '.webp');
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uBend: { value: 0 }, uHover: { value: 0 }, uAlpha: { value: 1 },
        uSize: { value: new THREE.Vector2(w, h) }, uNear: { value: 0.5 }, uFar: { value: FAR } }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 24, 24), mat);
    const a = i * 2.39996 + 0.6;                                    // golden-angle spiral: even spread, none in the exact centre
    const r = (mobile ? 1.7 : 3.5) + ((i * 53) % 10) / 10 * (mobile ? 1.6 : 2.6);
    m.userData = { file: f, base: new THREE.Vector3(Math.cos(a) * r * (mobile ? 0.62 : 1.5), Math.sin(a) * r * (mobile ? 1.05 : 0.62), -1 - i * (SPAN / files.length)),
      ph: i * 1.7, hover: 0, rot: (((i * 29) % 10) / 10 - 0.5) * 0.25 };
    m.position.copy(m.userData.base);
    group.add(m); photos.push(m);
  });
  const lastZ = -1 - SPAN;

  // dust in the light
  const N = mobile ? 260 : 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 22; pos[i * 3 + 1] = (Math.random() - 0.5) * 12; pos[i * 3 + 2] = 8 - Math.random() * (SPAN + 30); }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dx = dot.getContext('2d'), gr = dx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,236,220,1)'); gr.addColorStop(1, 'rgba(255,236,220,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 32, 32);
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: mobile ? 0.07 : 0.06, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- part 2: the camera ----------
  const LZ = lastZ - 16;
  const { cam: model, shutter } = buildCamera();
  const rig = new THREE.Group(); rig.position.set(0, 0, LZ); rig.add(model); scene.add(rig);
  model.position.x = -0.25; // centre the lens on the axis
  const key = new THREE.DirectionalLight(0xfff1e6, 2.4); key.position.set(-4, 6, LZ + 6); key.target = rig; scene.add(key);
  const rim = new THREE.DirectionalLight(0xe3a097, 2.2); rim.position.set(5, 2, LZ - 4); rim.target = rig; scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.2));
  const flash = new THREE.PointLight(0xffffff, 0, 30, 1.5); flash.position.set(1, 2.5, LZ + 4); scene.add(flash);
  const glow = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.62, 128), new THREE.MeshBasicMaterial({ color: 0xe3a097, transparent: true, opacity: 0.0 }));
  glow.position.set(0, -0.12, LZ - 0.6); scene.add(glow);

  // ---------- state ----------
  let hero = 0, lens = 0, appr = 0, introT = 1, px = 0, py = 0, tx = 0, ty = 0, vel = 0, bend = 0, active = true, raf = 0, w = 0, h = 0, hovered = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), clock = new THREE.Clock();
  const look = new THREE.Vector3();

  function resize() {
    const W = innerWidth, H = innerHeight;
    if (W === w && H === h) return;
    w = W; h = H; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function frame() {
    raf = 0; if (!active) return;
    resize();
    const t = clock.getElapsedTime();
    px = lerp(px, tx, 0.06); py = lerp(py, ty, 0.06);
    bend = lerp(bend, clamp(vel * 0.0016, -0.9, 0.9), 0.08);
    // camera path: hero flies through the photos; lens takes over when it has started
    const hz = lerp(6.5 + introT * 9, lastZ + 2, ease(hero));
    let cz, lx, ly, lz, fov = 50;
    if (lens <= 0 && appr <= 0) {
      cz = hz; lx = px * 0.6; ly = py * 0.35; lz = cz - 10;
      cam.position.set(px * 1.1, py * 0.6 - 0.1, cz);
    } else {
      const dive = ease((lens - 0.55) / 0.45), a = ease(appr);
      cz = lerp(lerp(lastZ + 2, LZ + 9, a), LZ + 2.2, dive);
      fov = lerp(42, 24, dive);
      cam.position.set(px * 0.6 * (1 - dive), py * 0.4 * (1 - dive) + 0.15 * (1 - dive), cz);
      lx = 0; ly = -0.12 + (mobile ? 0.9 : 0.55) * (1 - dive); lz = lerp(cz - 10, LZ, a);
    }
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    look.set(lx, ly, lz); cam.lookAt(look);
    cam.rotation.z += Math.sin(t * 0.3) * 0.004 + px * -0.02;

    // photos
    for (const m of photos) {
      const u = m.userData, b = u.base;
      m.position.set(b.x + Math.sin(t * 0.35 + u.ph) * 0.18, b.y + Math.cos(t * 0.4 + u.ph) * 0.14, b.z);
      m.rotation.set(py * 0.08, -px * 0.12 + u.rot * 0.4, u.rot * 0.3 + Math.sin(t * 0.2 + u.ph) * 0.02);
      u.hover = lerp(u.hover, m === hovered ? 1 : 0, 0.1);
      const s = 1 + u.hover * 0.08; m.scale.set(s, s, 1);
      const un = m.material.uniforms;
      un.uTime.value = t; un.uBend.value = bend; un.uHover.value = u.hover;
      un.uAlpha.value = 1 - clamp(appr * 2);
    }
    group.visible = appr < 0.5 && lens <= 0;
    dust.rotation.y = t * 0.01;
    // camera model: turns with scroll, shutter press + flash halfway
    const turn = ease(appr * 0.35 + clamp(lens / 0.55) * 0.65);
    rig.rotation.y = lerp(-2.4, 0, turn) + Math.sin(t * 0.6) * 0.03 * (1 - lens);
    rig.rotation.x = lerp(0.35, 0.06, turn) + py * 0.06;
    rig.position.y = Math.sin(t * 1.1) * 0.05;
    const ft = (lens - 0.5) / 0.06;
    shutter.position.y = 1.22 - (ft > -0.6 && ft < 0.3 ? 0.05 : 0);
    flash.intensity = ft >= 0 && ft < 1 ? 90 * (1 - ft) * (1 - ft) : 0;
    glow.material.opacity = clamp(lens * 3) * (1 - ease((lens - 0.55) / 0.3)) * 0.8;
    glow.scale.setScalar(1 + Math.sin(t * 1.5) * 0.02);
    rig.visible = hero > 0.85 || appr > 0;

    renderer.render(scene, cam);
    raf = requestAnimationFrame(frame);
  }
  const go = () => { if (!raf && active) raf = requestAnimationFrame(frame); };
  go();

  return {
    lastZ,
    setHero(p) { hero = clamp(p); },
    setLens(p) { lens = clamp(p); },
    setApproach(p) { appr = clamp(p); },
    pointer(x, y) { tx = clamp(x, -1, 1); ty = clamp(y, -1, 1); },
    velocity(v) { vel = v; },
    intro(p) { introT = clamp(1 - p); },
    setActive(a) { active = a; if (a) { clock.getDelta(); go(); } },
    pick(clientX, clientY) {
      if (!active || appr > 0) { hovered = null; return null; }
      ndc.set(clientX / innerWidth * 2 - 1, -(clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hit = ray.intersectObjects(photos, false).find(x => x.distance < FAR * 0.7);
      hovered = hit ? hit.object : null;
      return hovered ? hovered.userData.file : null;
    },
    flashAt(p) { return Math.abs(p - 0.5) < 0.03; },
    dispose() {
      active = false; if (raf) cancelAnimationFrame(raf);
      photos.forEach(m => { m.material.uniforms.uMap.value.dispose(); m.material.dispose(); m.geometry.dispose(); });
      dustGeo.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
    }
  };
}
