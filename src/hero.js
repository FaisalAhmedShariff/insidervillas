/**
 * Insider Villas — "Golden Hour Villa" hero scene.
 * Everything is procedural (no model downloads) so it loads instantly.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/* ------------------------------------------------------------------ */
/* Time-of-day presets                                                 */
/* ------------------------------------------------------------------ */
const PRESETS = {
  golden: {
    top: '#3e628c', mid: '#e59d66', horizon: '#ffd296', sun: '#ffb86e',
    sunDir: [-0.38, 0.085, -1], sunSize: 0.0016, sunInt: 3.1,
    hemiSky: '#ffe0bd', hemiGround: '#4a3528', hemiInt: 1.05,
    fog: '#eeb885', fogDensity: 0.0038,
    deep: '#0b2c3d', shallow: '#2e7482', glint: 1.0,
    windows: 0.5, pool: 0.35, stars: 0, exposure: 1.0, motes: '#ffd9a0',
  },
  dusk: {
    top: '#182140', mid: '#a85a74', horizon: '#ef8b5e', sun: '#ff7d45',
    sunDir: [-0.3, 0.015, -1], sunSize: 0.002, sunInt: 1.35,
    hemiSky: '#d39aa6', hemiGround: '#221a22', hemiInt: 0.68,
    fog: '#b26574', fogDensity: 0.0046,
    deep: '#0a1829', shallow: '#2d4266', glint: 0.75,
    windows: 1.15, pool: 0.85, stars: 0.4, exposure: 0.98, motes: '#ffc29a',
  },
  night: {
    top: '#02050d', mid: '#09142e', horizon: '#182848', sun: '#d7e2ff',
    sunDir: [0.42, 0.22, -1], sunSize: 0.0008, sunInt: 0.45,
    hemiSky: '#5068a0', hemiGround: '#07090f', hemiInt: 0.45,
    fog: '#0d172e', fogDensity: 0.0052,
    deep: '#02060d', shallow: '#0b1b30', glint: 0.55,
    windows: 1.65, pool: 1.35, stars: 1, exposure: 1.04, motes: '#ffe2b0',
  },
};

const COLOR_KEYS = ['top', 'mid', 'horizon', 'sun', 'hemiSky', 'hemiGround', 'fog', 'deep', 'shallow', 'motes'];
const NUM_KEYS = ['sunSize', 'sunInt', 'hemiInt', 'fogDensity', 'glint', 'windows', 'pool', 'stars', 'exposure'];

function presetToState(p) {
  const s = {};
  COLOR_KEYS.forEach((k) => (s[k] = new THREE.Color(p[k])));
  NUM_KEYS.forEach((k) => (s[k] = p[k]));
  s.sunDir = new THREE.Vector3(...p.sunDir).normalize();
  return s;
}

/* deterministic pseudo-noise for procedural geometry */
const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/* ------------------------------------------------------------------ */
export function createHero(canvas, { onReady } = {}) {
  const isMobile = window.matchMedia('(max-width: 820px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isMobile ? 52 : 38, 1, 0.1, 1200);

  const state = presetToState(PRESETS.golden);

  /* ---------------- Sky ---------------- */
  const skyUniforms = {
    uTop: { value: state.top.clone() }, uMid: { value: state.mid.clone() },
    uHorizon: { value: state.horizon.clone() }, uSun: { value: state.sun.clone() },
    uSunDir: { value: state.sunDir.clone() }, uSunSize: { value: state.sunSize },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uMid, uHorizon, uSun, uSunDir; uniform float uSunSize;
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir); float h = d.y;
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.01, 0.16, h));
          col = mix(col, uTop, smoothstep(0.14, 0.62, h));
          col = mix(col, uHorizon * 0.75, smoothstep(0.0, -0.12, h));
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSun * (pow(s, 6.0) * 0.32 + pow(s, 48.0) * 0.55);
          col += uSun * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.55, s) * 3.0;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(sky);

  /* ---------------- Stars ---------------- */
  const starGeo = new THREE.BufferGeometry();
  const starCount = 1400;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = Math.random() * 0.9 + 0.06;
    const r = 470;
    starPos.set([Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  scene.add(new THREE.Points(starGeo, starMat));

  /* ---------------- Ocean ---------------- */
  const VILLA_POS = new THREE.Vector3(15, 8, -6);
  const oceanUniforms = {
    uTime: { value: 0 },
    uDeep: { value: state.deep.clone() }, uShallow: { value: state.shallow.clone() },
    uSky: { value: state.horizon.clone() }, uSun: { value: state.sun.clone() },
    uSunDir: { value: state.sunDir.clone() }, uFog: { value: state.fog.clone() },
    uFogDensity: { value: state.fogDensity }, uGlint: { value: state.glint },
    uWin: { value: state.windows }, uVilla: { value: VILLA_POS },
  };
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000, isMobile ? 160 : 260, isMobile ? 160 : 260).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorld; varying vec3 vNormal;
        float wave(vec2 p, vec2 dir, float freq, float amp, float speed, inout vec2 g){
          float ph = dot(dir, p) * freq + uTime * speed;
          g += dir * freq * amp * cos(ph);
          return amp * sin(ph);
        }
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec2 p = wp.xz; vec2 g = vec2(0.0); float h = 0.0;
          h += wave(p, normalize(vec2(1.0, 0.35)), 0.06, 0.42, 0.8, g);
          h += wave(p, normalize(vec2(-0.4, 1.0)), 0.11, 0.22, 1.2, g);
          h += wave(p, normalize(vec2(0.7, -0.6)), 0.27, 0.08, 1.9, g);
          h += wave(p, normalize(vec2(-0.9, -0.25)), 0.51, 0.04, 2.6, g);
          wp.y += h;
          vNormal = normalize(vec3(-g.x, 1.0, -g.y));
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uFogDensity, uGlint, uWin;
        uniform vec3 uDeep, uShallow, uSky, uSun, uSunDir, uFog, uVilla;
        varying vec3 vWorld; varying vec3 vNormal;
        void main(){
          vec3 w = vWorld;
          vec3 n = normalize(vNormal + vec3(
            sin(w.x * 1.7 + uTime * 1.6) * 0.045 + sin(w.z * 2.9 - uTime * 1.2) * 0.035 + sin((w.x + w.z) * 5.3 + uTime * 2.7) * 0.02,
            0.0,
            cos(w.z * 1.9 + uTime * 1.3) * 0.045 + cos(w.x * 3.1 - uTime * 0.9) * 0.035 + cos((w.x - w.z) * 4.7 - uTime * 2.3) * 0.02));
          vec3 v = normalize(cameraPosition - w);
          float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          vec3 r = reflect(-v, n);
          vec3 sd = normalize(uSunDir);
          float s = max(dot(r, sd), 0.0);
          float spec = pow(s, 420.0) * 9.0 + pow(s, 40.0) * 0.35;
          vec3 water = mix(uDeep, uShallow, clamp(0.35 + w.y * 0.6, 0.0, 1.0));
          vec3 col = mix(water, uSky, clamp(fres * 0.85, 0.0, 1.0)) + uSun * spec * uGlint;
          // shimmering reflection of the villa's lights on the sea
          float dx = (w.x - uVilla.x) / 3.2;
          float streak = exp(-dx * dx) * smoothstep(uVilla.z + 4.0, uVilla.z + 22.0, w.z) * (1.0 - smoothstep(uVilla.z + 30.0, uVilla.z + 70.0, w.z));
          float sparkle = pow(0.5 + 0.5 * sin(w.z * 3.1 + uTime * 2.2 + sin(w.x * 4.0 + uTime)), 3.0);
          col += vec3(1.0, 0.62, 0.3) * streak * sparkle * uWin * 0.22;
          float d = length(w - cameraPosition);
          float f = 1.0 - exp(-pow(d * uFogDensity, 2.0));
          col = mix(col, uFog, clamp(f, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  );
  scene.add(ocean);

  scene.fog = new THREE.FogExp2(state.fog.clone(), state.fogDensity);

  /* ---------------- Lights ---------------- */
  const hemi = new THREE.HemisphereLight(state.hemiSky, state.hemiGround, state.hemiInt);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(state.sun, state.sunInt);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  Object.assign(sunLight.shadow.camera, { left: -26, right: 26, top: 22, bottom: -14, near: 1, far: 160 });
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.04;
  sunLight.target.position.copy(VILLA_POS);
  scene.add(sunLight, sunLight.target);
  const fill = new THREE.DirectionalLight('#ffe7cf', 0.55);
  fill.position.set(-30, 25, 60);
  scene.add(fill);

  /* ---------------- Landscape ---------------- */
  const rockMat = new THREE.MeshStandardMaterial({ color: '#b8996f', roughness: 0.95, flatShading: true });
  const hillMat = new THREE.MeshStandardMaterial({ color: '#5a5a3c', roughness: 1, flatShading: true });

  function rock(rt, rb, h, seg, jitter, seed) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 6, false);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const top = v.y > h / 2 - 0.01;
      const n = hash(Math.round(v.x * 10) + seed, Math.round(v.y * 10), Math.round(v.z * 10));
      if (!top) {
        const k = 1 + (n - 0.5) * jitter;
        v.x *= k; v.z *= k; v.y += (n - 0.5) * 0.8;
      }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  const cliff = new THREE.Mesh(rock(17, 23, 16, 30, 0.38, 3), rockMat);
  cliff.position.set(VILLA_POS.x + 1, VILLA_POS.y - 8, VILLA_POS.z - 1);
  cliff.receiveShadow = true; cliff.castShadow = true;
  scene.add(cliff);
  const ledge = new THREE.Mesh(rock(7, 10, 9, 18, 0.5, 9), rockMat);
  ledge.position.set(VILLA_POS.x - 15, 0.5, VILLA_POS.z + 9);
  scene.add(ledge);
  const islet = new THREE.Mesh(rock(3, 5.5, 4, 12, 0.6, 21), rockMat);
  islet.position.set(-12, 0.4, -6);
  scene.add(islet);

  // grassy cap on the cliff
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 17, 0.6, 30), new THREE.MeshStandardMaterial({ color: '#7d7a4c', roughness: 1, flatShading: true }));
  cap.position.set(VILLA_POS.x + 1, VILLA_POS.y + 0.2, VILLA_POS.z - 1);
  cap.receiveShadow = true;
  scene.add(cap);

  // distant mountains for silhouette depth
  [[-120, -230, 60, 34], [-30, -260, 80, 46], [90, -240, 70, 40], [190, -220, 55, 28], [-220, -200, 50, 24]].forEach(([x, z, r, h], i) => {
    const g = new THREE.ConeGeometry(r, h, 9, 3);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const n = hash(k + i * 11, i, k * 0.3);
      p.setX(k, p.getX(k) * (0.85 + n * 0.3));
      p.setY(k, p.getY(k) + (n - 0.5) * 3);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, hillMat);
    m.position.set(x, h / 2 - 4, z);
    m.scale.z = 0.5;
    scene.add(m);
  });

  /* ---------------- The Villa ---------------- */
  const villa = new THREE.Group();
  villa.position.copy(VILLA_POS);
  villa.rotation.y = -0.32;
  scene.add(villa);

  const white = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.75 });
  const stone = new THREE.MeshStandardMaterial({ color: '#d9ccb6', roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.6, metalness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5f3c', roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: '#1d2a30', roughness: 0.08, metalness: 0.85, emissive: '#ffae5c', emissiveIntensity: state.windows });
  const poolMat = new THREE.MeshStandardMaterial({ color: '#5fd0dc', roughness: 0.05, metalness: 0.2, emissive: '#1eb4c8', emissiveIntensity: state.pool });
  const foliage = new THREE.MeshStandardMaterial({ color: '#34452c', roughness: 1, flatShading: true });

  const box = (w, h, d, mat, x, y, z, parent = villa) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // terrace + pool
  box(26, 0.7, 16, stone, 0, 0.35, 1);
  box(15, 0.15, 4.4, poolMat, 2.5, 0.66, 6.6);
  box(15.6, 0.25, 0.3, white, 2.5, 0.75, 8.95);
  // ground floor
  box(13, 3.4, 7.5, white, -3.5, 2.4, -3);
  box(12.2, 2.9, 0.12, glass, -3.5, 2.25, 0.8);
  for (let i = 0; i < 5; i++) box(0.12, 2.9, 0.2, dark, -9.4 + i * 2.95, 2.25, 0.86);
  box(14.5, 0.35, 9.5, white, -3.2, 4.25, -2.6); // slab
  // upper floor (cantilever)
  box(15, 3, 7, white, 2.8, 5.95, -2.4);
  box(14.4, 2.5, 0.12, glass, 2.8, 5.9, 1.16);
  for (let i = 0; i < 9; i++) box(0.14, 2.5, 0.35, wood, -4 + i * 1.7, 5.9, 1.3);
  box(17, 0.4, 9.6, white, 2.8, 7.65, -2.1); // roof
  box(0.35, 4.0, 0.35, dark, 9.6, 2.3, 0.8); // column
  // side pavilion
  box(5, 2.6, 5, white, -11, 2.0, 3.4);
  box(4.6, 2.2, 0.12, glass, -11, 1.95, 5.95);
  box(6, 0.3, 6, white, -11, 3.45, 3.4);

  // loungers + umbrella
  for (let i = 0; i < 3; i++) {
    const l = box(0.9, 0.18, 2.2, white, -4.5 + i * 1.6, 0.9, 7.4);
    l.rotation.x = -0.06;
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6), dark);
  pole.position.set(-7.6, 2, 7.2);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.8, 0.6, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#efe4cf', roughness: 0.9, side: THREE.DoubleSide }));
  shade.position.set(-7.6, 3.2, 7.2);
  shade.castShadow = true;
  villa.add(pole, shade);

  // cypress & olive trees
  const trees = [];
  [[-13.5, -4], [-12, -6.5], [12, -5.5], [13.8, -3.2], [11, 4.5], [-15.5, 0.5]].forEach(([x, z], i) => {
    const h = 6 + hash(i, 1, 2) * 3;
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.9, h, 7), foliage);
    t.position.set(x, 0.7 + h / 2, z);
    t.castShadow = true;
    villa.add(t);
    trees.push(t);
  });
  [[7, -8.5], [-6, -8.8]].forEach(([x, z]) => {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.6), wood);
    trunk.position.y = 0.8;
    g.add(trunk);
    for (let k = 0; k < 4; k++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 + hash(k, x, z) * 0.5, 0), new THREE.MeshStandardMaterial({ color: '#6f7a4d', roughness: 1, flatShading: true }));
      s.position.set((hash(k, 2, x) - 0.5) * 1.8, 2 + hash(k, 3, z) * 0.8, (hash(k, 4, x) - 0.5) * 1.6);
      s.castShadow = true;
      g.add(s);
    }
    g.position.set(x, 0.7, z);
    villa.add(g);
  });

  const interior = new THREE.PointLight('#ffb070', 0, 26, 1.6);
  interior.position.set(0, 4, 4);
  const poolLight = new THREE.PointLight('#38d6e8', 0, 18, 1.8);
  poolLight.position.set(2.5, 1.4, 8);
  villa.add(interior, poolLight);

  /* ---------------- Light motes ---------------- */
  const moteCount = isMobile ? 160 : 320;
  const moteGeo = new THREE.BufferGeometry();
  const mp = new Float32Array(moteCount * 3);
  const mph = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    mp.set([(Math.random() - 0.3) * 70, Math.random() * 22 + 1, (Math.random() - 0.5) * 50 + 4], i * 3);
    mph[i] = Math.random() * 100;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(mph, 1));
  const moteUniforms = { uTime: { value: 0 }, uColor: { value: state.motes.clone() }, uPR: { value: renderer.getPixelRatio() } };
  const motes = new THREE.Points(moteGeo, new THREE.ShaderMaterial({
    uniforms: moteUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uPR; attribute float aPhase; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.21 + aPhase) * 1.6;
        p.y += sin(uTime * 0.37 + aPhase * 1.7) * 1.1;
        p.z += cos(uTime * 0.18 + aPhase) * 1.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.3 + aPhase * 3.0));
        gl_PointSize = (2.0 + fract(aPhase) * 4.0) * uPR * (40.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor * 1.6, a * a * vA * 0.85);
      }`,
  }));
  scene.add(motes);

  /* ---------------- Birds (simple gliding chevrons) ---------------- */
  const birds = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: '#1d1a18', side: THREE.DoubleSide, fog: true });
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.9, 0.15, 0, 0, 0, 0.18, 0, 0, -0.1, 0.9, 0.15, 0, 0, 0, 0.18, 0, 0, -0.1]), 3));
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(birdGeo, birdMat);
    b.userData = { off: i * 1.3, r: 30 + i * 2.5, h: 22 + (i % 3) * 2, sp: 0.07 + i * 0.004 };
    birds.add(b);
  }
  scene.add(birds);

  /* ---------------- Post-processing ---------------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.26, 0.5, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------------- Camera rig ---------------- */
  const base = isMobile
    ? { pos: new THREE.Vector3(6, 12, 62), look: new THREE.Vector3(12, 7, -6) }
    : { pos: new THREE.Vector3(-2, 10, 50), look: new THREE.Vector3(7, 6.5, -6) };
  const rig = { intro: reduceMotion ? 1 : 0, scroll: 0 };
  const mouse = new THREE.Vector2(), mouseLerp = new THREE.Vector2();
  const introFrom = new THREE.Vector3(-34, 34, 110);

  window.addEventListener('pointermove', (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  }, { passive: true });

  /* ---------------- Time-of-day morphing ---------------- */
  let from = presetToState(PRESETS.golden);
  let to = presetToState(PRESETS.golden);
  let morph = 1;
  let morphStart = 0;
  const MORPH_MS = 2200;
  function setTime(name) {
    if (!PRESETS[name]) return;
    from = snapshot();
    to = presetToState(PRESETS[name]);
    morph = 0;
    morphStart = performance.now();
  }
  function snapshot() {
    const s = {};
    COLOR_KEYS.forEach((k) => (s[k] = state[k].clone()));
    NUM_KEYS.forEach((k) => (s[k] = state[k]));
    s.sunDir = state.sunDir.clone();
    return s;
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function applyState() {
    skyUniforms.uTop.value.copy(state.top);
    skyUniforms.uMid.value.copy(state.mid);
    skyUniforms.uHorizon.value.copy(state.horizon);
    skyUniforms.uSun.value.copy(state.sun);
    skyUniforms.uSunDir.value.copy(state.sunDir);
    skyUniforms.uSunSize.value = state.sunSize;
    oceanUniforms.uDeep.value.copy(state.deep);
    oceanUniforms.uShallow.value.copy(state.shallow);
    oceanUniforms.uSky.value.copy(state.horizon).lerp(state.mid, 0.35);
    oceanUniforms.uSun.value.copy(state.sun);
    oceanUniforms.uSunDir.value.copy(state.sunDir);
    oceanUniforms.uFog.value.copy(state.fog);
    oceanUniforms.uFogDensity.value = state.fogDensity;
    oceanUniforms.uGlint.value = state.glint;
    oceanUniforms.uWin.value = state.windows;
    scene.fog.color.copy(state.fog);
    scene.fog.density = state.fogDensity;
    hemi.color.copy(state.hemiSky);
    hemi.groundColor.copy(state.hemiGround);
    hemi.intensity = state.hemiInt;
    sunLight.color.copy(state.sun);
    sunLight.intensity = state.sunInt;
    sunLight.position.copy(VILLA_POS).addScaledVector(state.sunDir, 90);
    sunLight.position.y = Math.max(sunLight.position.y, VILLA_POS.y + 14);
    glass.emissiveIntensity = state.windows;
    poolMat.emissiveIntensity = state.pool;
    interior.intensity = Math.max(0, state.windows - 0.8) * 22;
    poolLight.intensity = Math.max(0, state.pool - 0.5) * 14;
    starMat.opacity = state.stars;
    moteUniforms.uColor.value.copy(state.motes);
    renderer.toneMappingExposure = state.exposure;
    fill.intensity = 0.55 * (1 - state.stars * 0.7);
    birdMat.opacity = 1;
    birds.visible = state.stars < 0.8;
  }
  applyState();

  /* ---------------- Resize ---------------- */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  /* ---------------- Visibility (pause offscreen) ---------------- */
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (visible = !document.hidden));

  /* ---------------- Loop ---------------- */
  const clock = new THREE.Clock();
  const tmpPos = new THREE.Vector3(), tmpLook = new THREE.Vector3();
  let first = true;
  function tick() {
    requestAnimationFrame(tick);
    if (!visible && !first) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (morph < 1) {
      morph = Math.min((performance.now() - morphStart) / MORPH_MS, 1);
      const k = ease(morph);
      COLOR_KEYS.forEach((key) => state[key].copy(from[key]).lerp(to[key], k));
      NUM_KEYS.forEach((key) => (state[key] = from[key] + (to[key] - from[key]) * k));
      state.sunDir.copy(from.sunDir).lerp(to.sunDir, k).normalize();
      applyState();
    }

    oceanUniforms.uTime.value = t;
    moteUniforms.uTime.value = t;

    birds.children.forEach((b) => {
      const u = b.userData;
      const a = t * u.sp + u.off * 0.25;
      b.position.set(-10 + Math.cos(a) * u.r, u.h + Math.sin(t * 0.8 + u.off) * 0.6, -40 + Math.sin(a) * u.r * 0.5);
      b.rotation.y = -a + Math.PI;
      b.scale.y = 1 + Math.sin(t * 6 + u.off * 3) * 0.6;
    });

    // camera
    mouseLerp.lerp(mouse, 1 - Math.pow(0.001, dt));
    const i = ease(rig.intro);
    tmpPos.copy(introFrom).lerp(base.pos, i);
    tmpPos.x += mouseLerp.x * 3.2;
    tmpPos.y += -mouseLerp.y * 1.4;
    tmpPos.z -= rig.scroll * 20;
    tmpPos.y += rig.scroll * 7;
    tmpLook.copy(base.look);
    tmpLook.y += rig.scroll * 2 - (1 - i) * 3;
    tmpLook.x += mouseLerp.x * 0.8;
    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);

    composer.render();
    if (first) { first = false; onReady && onReady(); }
  }
  tick();

  return {
    setTime,
    setScroll: (p) => (rig.scroll = p),
    rig,
  };
}
