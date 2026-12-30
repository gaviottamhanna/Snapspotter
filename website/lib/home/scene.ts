/**
 * The 3D scene on the home page: Lebanon's real relief (made by scripts/relief from public elevation
 * data), the sun going down over the sea, and photos floating above the places where they were taken.
 * Loaded only on the home page, after the text is on screen.
 */
import * as THREE from 'three';

export type SceneCard = { id: string; url: string; thumb: string; lat: number; lng: number };
export type SceneOptions = {
  canvas: HTMLCanvasElement;
  /** Photos in the air. The first `stops` of them are visited one by one while scrolling. */
  cards: SceneCard[];
  stops: number;
  pins: { lat: number; lng: number }[];
  rtl: boolean;
  phone: boolean;
};
export type HomeScene = {
  /** 0 = opening view, 1..stops = in front of that photo, stops + 1 = the whole country at night. */
  setProgress: (u: number) => void;
  /** Pointer or finger, -1..1 from the middle of the picture. */
  setPointer: (x: number, y: number) => void;
  hit: (x: number, y: number) => string | null;
  setHover: (id: string | null) => void;
  setRunning: (on: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

/* The baked images cover this box (see scripts/relief/dem.py). */
const W = 34.95, E = 36.75, S = 32.95, N = 34.8;
const SIZE_X = 10, SIZE_Z = 12.373, HEIGHT = 0.72;
const merc = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const toX = (lng: number) => ((lng - W) / (E - W) - 0.5) * SIZE_X;
const toZ = (lat: number) => ((merc(N) - merc(lat)) / (merc(N) - merc(S)) - 0.5) * SIZE_Z;

/** Light through the evening: golden hour, sunset, blue hour, night. */
const LIGHT = [
  { at: 0, zenith: '#0f3a63', horizon: '#f0935a', glow: '#ffb469', sun: '#ffb877', fill: '#4f7fb5', sunY: 0.03, night: 0 },
  { at: 0.38, zenith: '#1a2c5c', horizon: '#ec6a4c', glow: '#ff8a4a', sun: '#ff8650', fill: '#53649c', sunY: 0.012, night: 0.12 },
  { at: 0.7, zenith: '#10203f', horizon: '#7b5a7d', glow: '#d0705f', sun: '#8b7fb0', fill: '#4a5f94', sunY: -0.06, night: 0.6 },
  { at: 1, zenith: '#050b18', horizon: '#1a3354', glow: '#1c3554', sun: '#a9c4ee', fill: '#3a5c8c', sunY: 0.32, night: 1 },
].map((k) => ({ ...k, zenith: new THREE.Color(k.zenith), horizon: new THREE.Color(k.horizon), glow: new THREE.Color(k.glow), sun: new THREE.Color(k.sun), fill: new THREE.Color(k.fill) }));

const SKY = /* glsl */ `
uniform vec3 uZenith, uHorizon, uGlow, uSunDir; uniform float uNight;
vec3 skyAt(vec3 d){
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 9.5));
  float s = max(dot(normalize(vec3(d.x, d.y * 1.6, d.z)), normalize(vec3(uSunDir.x, uSunDir.y * 1.6, uSunDir.z))), 0.0);
  return c + uGlow * (pow(s, 14.0) * 0.26 + pow(s, 90.0) * 0.45) * (1.0 - uNight * 0.75);
}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
`;
const OUT = /* glsl */ `
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export async function createScene(o: SceneOptions): Promise<HomeScene> {
  const { canvas, phone } = o;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  let ratio = Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 1.6);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 120);
  const loader = new THREE.TextureLoader();
  const load = (url: string) => loader.loadAsync(url);
  const [heightMap, relief] = await Promise.all([load('/home/height.webp'), load('/home/relief.webp')]);
  for (const t of [heightMap, relief]) {
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  const u = {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() }, uFill: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 }, uTime: { value: 0 }, uTorch: { value: new THREE.Vector3(0, 0, 0) },
    uHeight: { value: heightMap }, uRelief: { value: relief },
  };

  /* Sky */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(80, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `varying vec3 vD; ${SKY}
        void main(){
          vec3 d = normalize(vD); vec3 c = skyAt(d);
          float s = dot(d, normalize(uSunDir));
          c += uGlow * smoothstep(0.99955, 0.99985, s) * (1.0 - uNight) * 2.2;
          vec2 g = vec2(atan(d.x, d.z) * 90.0, d.y * 95.0); vec2 id = floor(g);
          float r = hash(id); vec2 p = fract(g) - 0.5 - (vec2(hash(id + 7.0), hash(id + 13.0)) - 0.5) * 0.6;
          c += step(0.93, r) * smoothstep(0.09, 0.0, length(p)) * (r - 0.92) * 12.0 * smoothstep(0.55, 1.0, uNight) * smoothstep(0.03, 0.25, d.y);
          ${OUT} }`,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  /* Sea: one big sheet under everything, fading into the haze. */
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `varying vec3 vP; uniform float uTime; uniform vec3 uTorch; ${SKY}
        void main(){
          vec3 V = vP - cameraPosition; float dist = length(V); V /= dist;
          float calm = 1.0 / (1.0 + dist * 0.16);
          vec2 q = vP.xz;
          float a = noise(q * 9.0 + uTime * vec2(0.22, 0.13)) + 0.6 * noise(q * 23.0 - uTime * vec2(0.3, -0.2));
          float b = noise(q * 9.0 + 40.0 - uTime * vec2(0.16, 0.2)) + 0.6 * noise(q * 23.0 + 17.0 + uTime * vec2(0.2, 0.3));
          vec3 n = normalize(vec3((a - 0.8) * 0.2 * calm, 1.0, (b - 0.8) * 0.2 * calm));
          vec3 R = reflect(V, n); R.y = abs(R.y);
          float f = 0.05 + 0.95 * pow(1.0 - max(dot(-V, n), 0.0), 4.0);
          vec3 c = mix(mix(vec3(0.012, 0.075, 0.105), vec3(0.004, 0.012, 0.03), uNight), skyAt(R), f * 0.86);
          float g = max(dot(R, normalize(uSunDir)), 0.0);
          c += uGlow * (pow(g, 420.0) * 2.4 + pow(g, 50.0) * 0.22) * (1.0 - uNight * 0.8);
          float haze = smoothstep(9.0, 34.0, dist) ;
          haze = max(haze, smoothstep(1.5, 4.2, vP.x));
          c = mix(c, skyAt(normalize(vec3(V.x, 0.012, V.z))), haze);
          ${OUT} }`,
    }),
  );
  sea.position.y = -0.006;
  scene.add(sea);

  /* Land */
  const seg = phone ? 170 : 300;
  const land = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE_X, SIZE_Z, seg, Math.round(seg * 1.237)).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: /* glsl */ `uniform sampler2D uHeight; varying vec2 vUv; varying vec3 vP; varying float vH;
        void main(){ vUv = uv; float r = texture2D(uHeight, uv).r; vH = r * r;
          vec2 e = min(uv, 1.0 - uv); float edge = smoothstep(0.0, 0.05, min(e.x, e.y));
          vec4 w = modelMatrix * vec4(position + vec3(0.0, vH * ${HEIGHT.toFixed(3)} * edge, 0.0), 1.0); vP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vP; varying float vH;
        uniform sampler2D uHeight, uRelief; uniform vec3 uSun, uFill, uTorch; ${SKY}
        void main(){
          float water = texture2D(uHeight, vUv).g; if (water > 0.5) discard;
          vec3 r = texture2D(uRelief, vUv).rgb; vec2 nn = r.xy * 2.0 - 1.0;
          vec3 n = normalize(vec3(nn.x, sqrt(max(0.05, 1.0 - dot(nn, nn))), -nn.y));
          float grain = noise(vP.xz * 42.0) * 0.6 + noise(vP.xz * 110.0) * 0.4;
          vec3 low = mix(vec3(0.11, 0.17, 0.08), vec3(0.24, 0.25, 0.13), grain);
          vec3 high = mix(vec3(0.5, 0.41, 0.31), vec3(0.62, 0.54, 0.44), grain);
          vec3 base = mix(low, high, smoothstep(0.12, 0.62, vH + (grain - 0.5) * 0.12));
          base = mix(base, vec3(0.93, 0.95, 1.0), smoothstep(0.7, 0.82, vH + (grain - 0.5) * 0.1) * smoothstep(0.55, 0.85, n.y));
          vec3 L = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.05), uSunDir.z));
          float dif = max(dot(n, L), 0.0);
          float open = r.z;
          vec3 c = base * (uSun * dif * mix(3.1, 1.25, uNight) * smoothstep(0.05, 0.55, open) + uFill * (0.25 + 0.75 * n.y) * open * mix(0.55, 0.62, uNight));
          float shore = smoothstep(0.12, 0.5, water); c = mix(c, uHorizon * 0.5, shore * 0.35);
          float d = length(vP.xz - uTorch.xz);
          c += base * vec3(1.0, 0.72, 0.42) * exp(-d * d * 1.1) * uNight * (0.35 + 1.5 * max(dot(n, normalize(uTorch + vec3(0.0, 1.0, 0.0) - vP)), 0.0));
          vec3 V = vP - cameraPosition; float dist = length(V); V /= dist;
          vec2 e = min(vUv, 1.0 - vUv);
          float haze = 1.0 - exp(-pow(dist * mix(0.052, 0.036, uNight), 1.7)) * smoothstep(0.0, 0.13, min(e.x * 1.1, e.y));
          c = mix(c, skyAt(normalize(vec3(V.x, 0.012, V.z))), haze);
          ${OUT} }`,
    }),
  );
  scene.add(land);

  /* Height of the ground, to stand the photos on it. */
  const probe = document.createElement('canvas');
  const img = heightMap.image as HTMLImageElement;
  probe.width = img.width; probe.height = img.height;
  const px = probe.getContext('2d', { willReadFrequently: true })!;
  px.drawImage(img, 0, 0);
  const ground = (lat: number, lng: number) => {
    const x = Math.round(((lng - W) / (E - W)) * (img.width - 1));
    const y = Math.round(((merc(N) - merc(lat)) / (merc(N) - merc(S))) * (img.height - 1));
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return 0;
    return (px.getImageData(x, y, 1, 1).data[0] / 255) ** 2 * HEIGHT;
  };

  /* Every place is a point of light. */
  const pinAt = new Float32Array(o.pins.length * 3);
  o.pins.forEach((p, i) => pinAt.set([toX(p.lng), ground(p.lat, p.lng) + 0.03, toZ(p.lat)], i * 3));
  const dot = { ...u, uSize: { value: 1 } };
  const pins = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pinAt, 3)),
    new THREE.ShaderMaterial({
      uniforms: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float uSize, uNight; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = uSize * mix(0.16, 0.44, uNight) / -m.z; }',
      fragmentShader: 'uniform float uNight; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); a = a*a*0.55 + smoothstep(0.26, 0.14, d); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * mix(0.5, 1.0, uNight), a); }',
    }),
  );
  scene.add(pins);

  /* Photos */
  const CW = 0.8, CH = 1;
  const plane = new THREE.PlaneGeometry(CW, CH, 14, 14);
  type Card = { data: SceneCard; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; at: THREE.Vector3; seed: number; full: boolean; hover: number; yaw: number };
  const lines: number[] = [];
  const cards: Card[] = o.cards.map((data, i) => {
    const x = toX(data.lng), z = toZ(data.lat), y = ground(data.lat, data.lng);
    // Close neighbours float at different heights so they do not hide each other.
    const at = new THREE.Vector3(x, y + 0.86 + (i % 3) * 0.2, z);
    lines.push(x, y, z, x, at.y - CH * 0.3, z);
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide,
      uniforms: { ...u, map: { value: null }, uShow: { value: 0 }, uBlur: { value: 0 }, uBend: { value: 0 }, uLift: { value: 0 } },
      vertexShader: /* glsl */ `uniform float uBend, uTime; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position;
        p.z -= uBend * (p.y * p.y) * 1.3; p.z += sin(p.x * 3.0 + uTime * 0.9) * 0.012;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D map; uniform float uShow, uBlur, uLift, uNight; varying vec2 vUv;
        void main(){
          vec2 q = (vUv - 0.5) * vec2(${CW.toFixed(1)}, ${CH.toFixed(1)}); vec2 b = abs(q) - vec2(${(CW / 2 - 0.045).toFixed(3)}, ${(CH / 2 - 0.045).toFixed(3)});
          float edge = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.045; float w = fwidth(edge) + uBlur * 0.03;
          float a = 1.0 - smoothstep(-w, 0.0, edge);
          vec3 c = vec3(0.0); float r = uBlur * 0.035;
          for (int i = 0; i < 9; i++){ float k = float(i); float an = k * 2.399; c += texture2D(map, clamp(vUv + vec2(cos(an), sin(an)) * sqrt(k / 8.0) * r, 0.004, 0.996), uBlur * 3.6).rgb; }
          c /= 9.0; c *= mix(1.0, 0.82, uNight * uBlur) * (1.0 + uLift * 0.12);
          gl_FragColor = vec4(c, a * uShow);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.position.copy(at);
    mesh.visible = false;
    mesh.userData.id = data.id;
    scene.add(mesh);
    return { data, mesh, at, seed: i * 1.7, full: false, hover: 0, yaw: 0 };
  });
  const threads = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)),
    new THREE.LineBasicMaterial({ color: '#ffe9c4', transparent: true, opacity: 0.34, depthWrite: false }),
  );
  scene.add(threads);

  let gone = false;
  const picture = (url: string, h: number) => new Promise<THREE.Texture>((done, fail) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    im.onerror = fail;
    im.onload = () => {
      const c = document.createElement('canvas');
      c.height = h; c.width = Math.round(h * CW / CH);
      const s = Math.max(c.width / im.width, c.height / im.height);
      c.getContext('2d')!.drawImage(im, (c.width - im.width * s) / 2, (c.height - im.height * s) / 2, im.width * s, im.height * s);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      done(t);
    };
    im.src = url;
  });
  const show = async (c: Card, url: string, h: number) => {
    const t = await picture(url, h);
    if (gone) return t.dispose();
    (c.mesh.material.uniforms.map.value as THREE.Texture | null)?.dispose();
    c.mesh.material.uniforms.map.value = t;
    c.mesh.visible = true;
  };
  const sharpen = (i: number) => {
    const c = cards[i];
    if (!c || c.full) return;
    c.full = true;
    void show(c, c.data.url, phone ? 800 : 1200).catch(() => {});
  };
  // The first photo stands large in the opening view, so it gets its full picture at once.
  cards.forEach((c, i) => void show(c, c.data.thumb, 400).catch(() => show(c, c.data.url, 400)).catch(() => {}).then(() => { if (!i) sharpen(0); }));

  /* The flight */
  /** focus: a photo fills the view. aside: how far the picture moves over to leave room for the words. */
  type View = { pos: THREE.Vector3; look: THREE.Vector3; focus: number; aside: number };
  let views: View[] = [];
  let portrait = false, back = 2.25;
  const plan = () => {
    portrait = camera.aspect < 0.9;
    back = portrait ? Math.min(3.6, 1.9 / Math.max(0.42, camera.aspect) * 0.86) : 2.25;
    views = [portrait
      ? { pos: new THREE.Vector3(-0.9, 1.95, 9.4), look: new THREE.Vector3(0.08, 1.05, 0), focus: 0, aside: 0 }
      : { pos: new THREE.Vector3(-2.3, 1.75, 7.9), look: new THREE.Vector3(-1.15, 1.32, 0), focus: 0, aside: 0 }];
    cards.slice(0, o.stops).forEach((c, i) => {
      const side = i % 2 ? 0.5 : -0.42;
      views.push({ pos: c.at.clone().add(new THREE.Vector3(side, 0.1, 0.9).normalize().multiplyScalar(back)), look: c.at.clone(), focus: 1, aside: 1 });
    });
    views.push(portrait
      ? { pos: new THREE.Vector3(-1.4, 15.5, 11.5), look: new THREE.Vector3(-0.35, 0, -0.9), focus: 0, aside: 0.4 }
      : { pos: new THREE.Vector3(-2.6, 8.6, 9.2), look: new THREE.Vector3(-0.5, 0, -0.35), focus: 0, aside: 0.75 });
  };

  let target = 0, now = 0, speed = 0;
  const aim = new THREE.Vector2(), eased = new THREE.Vector2();
  let hover: string | null = null;
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), sun = new THREE.Vector3(), spot = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  let width = 1, height = 1;

  const resize = () => {
    width = canvas.clientWidth || 1; height = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    dot.uSize.value = height * ratio;
    plan();
    camera.updateProjectionMatrix();
  };

  const draw = (dt: number, time: number) => {
    const ease = 1 - Math.exp(-dt * 5.5);
    const before = now;
    now += (target - now) * ease;
    speed += ((now - before) / Math.max(dt, 0.001) - speed) * Math.min(1, dt * 8);
    eased.lerp(aim, 1 - Math.exp(-dt * 3.2));

    const last = views.length - 1;
    const i = Math.min(last - 1, Math.max(0, Math.floor(now)));
    const f = now - i;
    const k = smooth((f - 0.26) / 0.48); // each photo holds still for a good part of the scroll
    const a = views[i], b = views[i + 1];
    pos.lerpVectors(a.pos, b.pos, k);
    look.lerpVectors(a.look, b.look, k);
    pos.y += Math.sin(k * Math.PI) * 0.55;
    pos.y = Math.max(pos.y, 0.5);
    const near = a.focus + (b.focus - a.focus) * k, aside = a.aside + (b.aside - a.aside) * k;
    // The camera drifts a little and leans with the pointer.
    right.subVectors(look, pos).cross(camera.up).normalize();
    const reach = 0.3 - near * 0.16;
    pos.addScaledVector(right, eased.x * reach + Math.sin(time * 0.23) * 0.035);
    pos.y += -eased.y * reach * 0.45 + Math.sin(time * 0.31) * 0.02;
    camera.position.copy(pos);
    camera.lookAt(look);
    // In front of a photo, the picture moves aside to leave room for the words.
    const sx = portrait ? 0 : aside * 0.2 * (o.rtl ? 1 : -1), sy = portrait ? aside * 0.17 : 0;
    camera.setViewOffset(width, height, sx * width, sy * height, width, height);

    const t = smooth(now / last * 1.02);
    let j = 0;
    while (j < LIGHT.length - 2 && t > LIGHT[j + 1].at) j++;
    const p = LIGHT[j], q = LIGHT[j + 1], m = Math.min(1, (t - p.at) / (q.at - p.at));
    u.uZenith.value.lerpColors(p.zenith, q.zenith, m);
    u.uHorizon.value.lerpColors(p.horizon, q.horizon, m);
    u.uGlow.value.lerpColors(p.glow, q.glow, m);
    u.uSun.value.lerpColors(p.sun, q.sun, m);
    u.uFill.value.lerpColors(p.fill, q.fill, m);
    u.uNight.value = p.night + (q.night - p.night) * m;
    const turn = -0.27 + eased.x * 0.3; // the pointer moves the sun along the horizon
    sun.set(Math.sin(turn), p.sunY + (q.sunY - p.sunY) * m - eased.y * 0.03, -Math.cos(turn)).normalize();
    u.uSunDir.value.copy(sun);
    u.uTime.value = time;
    threads.material.opacity = 0.34 - u.uNight.value * 0.12;

    // At night the pointer is a torch on the mountains.
    camera.updateMatrixWorld();
    ray.setFromCamera(eased, camera);
    const d = ray.ray.direction;
    if (d.y < -0.02) u.uTorch.value.copy(ray.ray.origin).addScaledVector(d, (0.25 - ray.ray.origin.y) / d.y);

    const bend = THREE.MathUtils.clamp(speed * 0.35, -0.5, 0.5);
    cards.forEach((c, n) => {
      const mu = c.mesh.material.uniforms;
      const main = Math.max(0, 1 - Math.abs(now - (n + 1)) * 1.5) * (n < o.stops ? 1 : 0);
      const far = c.mesh.position.distanceTo(camera.position);
      if (c.mesh.visible) mu.uShow.value = Math.min(1, mu.uShow.value + dt * 1.1);
      // A photo we fly through, or one standing in front of the chosen one, fades away.
      const close = Math.max(smooth(main * 3), smooth((far - 0.9 - near * (back - 0.5)) / 0.9));
      // While reading, no other photo stands behind the words.
      let behind = 0;
      if (near > 0.01 && !portrait) {
        spot.copy(c.mesh.position).project(camera);
        behind = near * (1 - smooth(main * 3)) * (1 - smooth((spot.x * (o.rtl ? -1 : 1) + 0.12) / 0.35));
      }
      c.hover += ((hover === c.data.id ? 1 : 0) - c.hover) * Math.min(1, dt * 9);
      mu.uBlur.value = near * (1 - main) * 0.95;
      mu.uBend.value = bend;
      mu.uLift.value = c.hover;
      c.mesh.scale.setScalar((1 + c.hover * 0.1) * (0.62 + 0.38 * Math.max(main, near) + (n ? 0 : 0.85 * (1 - smooth((now - 0.2) / 0.5)) * (1 - main))) * (0.7 + 0.3 * smooth(mu.uShow.value)));
      mu.uShow.value = Math.min(mu.uShow.value, close * (1 - behind));
      c.mesh.position.y = c.at.y + Math.sin(time * 0.7 + c.seed) * 0.035 + c.hover * 0.06;
      const want = Math.atan2(camera.position.x - c.at.x, camera.position.z - c.at.z);
      c.yaw += (want - c.yaw) * Math.min(1, dt * 3);
      const lean = main > 0.02 || c.hover > 0.02 ? Math.max(main, c.hover) : 0.25;
      const tip = Math.atan2(camera.position.y - c.at.y, Math.hypot(camera.position.x - c.at.x, camera.position.z - c.at.z));
      c.mesh.rotation.set(-tip * 0.8 + eased.y * -0.16 * lean, c.yaw + eased.x * 0.3 * lean + Math.sin(time * 0.5 + c.seed) * 0.05, 0, 'YXZ');
      c.mesh.renderOrder = Math.round(100 - far) + (n || now > 0.6 ? 0 : 200); // the first photo stands in front
    });
    renderer.render(scene, camera);
  };

  /* Draws only while the picture is on screen, and lowers the resolution on slow devices. */
  let running = false, frame = 0, then = 0, clock = 0, slow = 0, count = 0;
  const loop = (ms: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ms - then) / 1000 || 0.016);
    slow += ms - then; count++;
    then = ms;
    clock += dt;
    if (count === 45) {
      if (slow / count > 24 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); resize(); }
      slow = 0; count = 0;
    }
    draw(dt, clock);
  };
  const setRunning = (on: boolean) => {
    if (on === running || gone) return;
    running = on;
    cancelAnimationFrame(frame);
    if (on) { then = performance.now(); slow = 0; count = 0; frame = requestAnimationFrame(loop); }
  };

  resize();
  await renderer.compileAsync(scene, camera);
  draw(0.016, 0);

  return {
    setProgress: (x) => {
      target = x;
      sharpen(Math.round(x) - 1);
      if (x > 0.05) sharpen(Math.round(x));
    },
    setPointer: (x, y) => aim.set(x, y),
    setHover: (id) => { hover = id; },
    hit: (x, y) => {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const h = ray.intersectObjects(cards.filter((c) => c.mesh.visible && c.mesh.material.uniforms.uShow.value > 0.5).map((c) => c.mesh))[0];
      return (h?.object.userData.id as string) ?? null;
    },
    setRunning,
    resize,
    dispose: () => {
      setRunning(false);
      gone = true;
      scene.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
      cards.forEach((c) => (c.mesh.material.uniforms.map.value as THREE.Texture | null)?.dispose());
      heightMap.dispose(); relief.dispose();
      renderer.dispose();
    },
  };
}
