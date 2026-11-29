/**
 * Insider Villas — Interactive 3D Scroll Walkthrough Hero ("Step Inside")
 *
 * Coaxial 3-stage Three.js architectural portal system:
 *   Stage 1 (z =   0.0): Mallorcan Courtyard & Grand Bronze Entrance (with live reflecting pools + 3D swinging bronze & brass double doors)
 *   Stage 2 (z = -16.5): Sunlit Double-Height Great Salon (with 3D depth relief + 3D sliding bronze-and-glass terrace doors)
 *   Stage 3 (z = -33.5): Cliffside Infinity Pool & Mediterranean Horizon (with live rippling turquoise pool & sea glints)
 *
 * Supports live Golden Hour / Dusk / Night relighting across all 3 spaces,
 * interactive cursor parallax, hover-to-peek & click-to-enter 3D front doors,
 * and real-time 3D-to-screen projection for spatial villa hotspots.
 */
import * as THREE from 'three';

const IMG_ASPECT = 1376 / 768;
const STAGE_W = 35.5;
const STAGE_H = STAGE_W / IMG_ASPECT; // ~19.814m

const Z1 = 0.0;
const Z2 = -16.5;
const Z3 = -33.5;

const MODES = {
  golden: {
    s1: 'images/s1-golden.webp', s2: 'images/s2-golden.webp', s3: 'images/s3-golden.webp',
    mote: '#ffe0a8', glint: '#ffd596', glintInt: 0.10, doorTint: '#5a4332',
    lightCol: '#ffbe78', lightInt: 2.2, ambCol: '#fff1dc', ambInt: 1.35,
  },
  dusk: {
    s1: 'images/s1-dusk.webp', s2: 'images/s2-dusk.webp', s3: 'images/s3-dusk.webp',
    mote: '#ffb997', glint: '#e598c8', glintInt: 0.06, doorTint: '#483534',
    lightCol: '#ff9d6c', lightInt: 2.6, ambCol: '#d9b8d4', ambInt: 1.05,
  },
  night: {
    s1: 'images/s1-night.webp', s2: 'images/s2-night.webp', s3: 'images/s3-night.webp',
    mote: '#ffd699', glint: '#9ee6ff', glintInt: 0.03, doorTint: '#3a2c24',
    lightCol: '#ffb15e', lightInt: 3.1, ambCol: '#7b93c4', ambInt: 0.85,
  },
};

/* Helper: convert normalized image UV (u in 0..1, uvY in 0..1 bottom-to-top) to local plane XY */
const uvToX = (u) => (u - 0.5) * STAGE_W;
const uvToY = (v) => (v - 0.5) * STAGE_H;

/* Subtle procedural brushed architectural bronze texture */
function makeBronzeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 512);
  g.addColorStop(0, '#2c231e');
  g.addColorStop(0.5, '#3b2f28');
  g.addColorStop(1, '#221b17');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  // Subtle horizontal panel seams + vertical brushed grain
  ctx.strokeStyle = 'rgba(15, 11, 8, 0.45)';
  ctx.lineWidth = 2;
  [128, 256, 384].forEach((y) => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); });
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,220,180,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, 0, 1, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Shared GLSL chunks for 3D curved perspective relief & directional mood morphing */
const STAGE_VERTEX = /* glsl */ `
  uniform float uRelief;
  uniform vec4 uPortal; // uMin, uMax, vMin, vMax (keep z=0 around portal frame so 3D doors lock cleanly)
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    // Distance outside portal rectangle in UV space
    float dx = max(max(uPortal.x - uv.x, uv.x - uPortal.y), 0.0);
    float dy = max(max(uPortal.z - uv.y, uv.y - uPortal.w), 0.0);
    float awayFromPortal = smoothstep(0.0, 0.10, length(vec2(dx * 1.4, dy)));
    // Bowl/room perspective relief: edges & foreground floor curve forward toward camera (+Z)
    float edgeCurve = pow(abs(uv.x - 0.5) * 2.0, 1.8) * 1.65;
    float floorRamp = pow(max(0.0, (0.42 - uv.y) / 0.42), 1.5) * 2.1;
    float ceilRamp  = pow(max(0.0, (uv.y - 0.72) / 0.28), 1.6) * 0.9;
    p.z += (edgeCurve + floorRamp + ceilRamp) * awayFromPortal * uRelief;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

export function createHero(canvas, { onReady, onEnterClick, onFrame } = {}) {
  const isMobile = () => window.matchMedia('(max-width: 820px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile(), powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isMobile() ? 55 : 50, 1, 0.08, 90);

  /* ---------------- Lighting for 3D Bronze Doors & Frames ---------------- */
  const ambLight = new THREE.AmbientLight(MODES.golden.ambCol, MODES.golden.ambInt);
  const keyLight = new THREE.PointLight(MODES.golden.lightCol, MODES.golden.lightInt, 28, 1.4);
  keyLight.position.set(0, 1.8, 3.5);
  const foyerGlow = new THREE.PointLight('#ffb969', 2.8, 14, 1.5);
  foyerGlow.position.set(0, 0.4, -1.6);
  scene.add(ambLight, keyLight, foyerGlow);

  /* ---------------- Texture Loader & Cache ---------------- */
  const loader = new THREE.TextureLoader();
  const texCache = { golden: {}, dusk: {}, night: {} };
  let readyFired = false;

  const loadOne = (url) =>
    new Promise((resolve) => {
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.minFilter = THREE.LinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.generateMipmaps = false;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });

  async function loadMode(mode) {
    if (texCache[mode].loaded) return texCache[mode];
    const [s1, s2, s3] = await Promise.all([
      loadOne(MODES[mode].s1),
      loadOne(MODES[mode].s2),
      loadOne(MODES[mode].s3),
    ]);
    texCache[mode] = { s1, s2, s3, loaded: true };
    return texCache[mode];
  }

  /* ==================================================================
     STAGE 1: Courtyard & Grand Entrance (z = 0)
     Measured portal UVs:
       Outer bronze surround: u [0.4295, 0.5695], uvY [0.3645, 0.7070]
       Inner glazed bay:      u [0.4426, 0.5581], uvY [0.3645, 0.6797]
       Double doors opening:  u [0.4700, 0.5310], uvY [0.3645, 0.5388]
     ================================================================== */
  const stage1Group = new THREE.Group();
  stage1Group.position.set(0, 0, Z1);
  scene.add(stage1Group);

  const s1Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uTime: { value: 0 }, uRelief: { value: 1.0 }, uPassFade: { value: 1.0 },
    uGlintCol: { value: new THREE.Color(MODES.golden.glint) }, uGlintInt: { value: MODES.golden.glintInt },
    uPortal: { value: new THREE.Vector4(0.425, 0.575, 0.355, 0.715) },
  };

  const s1Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_W, STAGE_H, 96, 54),
    new THREE.ShaderMaterial({
      uniforms: s1Uniforms,
      transparent: true,
      vertexShader: STAGE_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uTime, uPassFade, uGlintInt;
        uniform vec3 uGlintCol;
        varying vec2 vUv;

        // Flanking courtyard reflecting pools mask (left & right of central travertine walkway)
        float basinMask(vec2 uv) {
          float inY = smoothstep(0.0, 0.02, uv.y) * smoothstep(0.355, 0.335, uv.y);
          float t = clamp(uv.y / 0.355, 0.0, 1.0);
          float walkLeft  = mix(0.185, 0.362, t);
          float walkRight = mix(0.815, 0.638, t);
          float outerLeft = mix(0.00, 0.145, t);
          float outerRight= mix(1.00, 0.855, t);
          float leftPool  = smoothstep(outerLeft, outerLeft + 0.02, uv.x) * smoothstep(walkLeft, walkLeft - 0.018, uv.x);
          float rightPool = smoothstep(walkRight, walkRight + 0.018, uv.x) * smoothstep(outerRight, outerRight - 0.02, uv.x);
          return inY * max(leftPool, rightPool);
        }

        void main() {
          vec2 uv = vUv;
          // Discard inside the inner glazed entrance bay so 3D bronze mullions, sidelight glass & 3D swinging doors take over cleanly
          if (uv.x > 0.4426 && uv.x < 0.5581 && uv.y > 0.3645 && uv.y < 0.6797) {
            discard;
          }

          float wMask = basinMask(uv);
          float ripple = sin(uv.y * 190.0 - uTime * 1.55 + uv.x * 45.0)
                       * cos(uv.x * 85.0 + uTime * 1.05 - uv.y * 55.0);
          vec2 sampleUv = clamp(uv + vec2(ripple * 0.00085, ripple * 0.0004) * wMask, 0.002, 0.998);

          vec3 colA = texture2D(uTexA, sampleUv).rgb;
          vec3 colB = texture2D(uTexB, sampleUv).rgb;
          float sweep = uv.x * 0.45 + (1.0 - uv.y) * 0.55;
          float blend = smoothstep(sweep - 0.30, sweep + 0.30, uMorph * 1.60 - 0.30);
          vec3 col = mix(colA, colB, blend);

          // Organic non-periodic water shimmer in the two reflecting basins
          float n1 = sin(uv.x * 131.0 + uTime * 1.3 + sin(uv.y * 79.0 - uTime * 0.8) * 2.4);
          float n2 = sin(uv.y * 197.0 - uTime * 1.7 + cos(uv.x * 67.0 + uTime * 0.9) * 2.4);
          float sparkle = pow(max(0.0, n1 * n2), 14.0);
          col += uGlintCol * wMask * sparkle * (uGlintInt * 0.45);

          gl_FragColor = vec4(col, uPassFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage1Group.add(s1Mesh);

  /* ---- 3D Bronze Entrance Portal, Sidelights & Hinged Double Doors ---- */
  const bronzeTex = makeBronzeTexture();
  // Matched to the warm charcoal-bronze tone of the photograph's mullions (avoids harsh pure black without envMap)
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: bronzeTex, color: '#4a3b31', emissive: '#1b1410', roughness: 0.48, metalness: 0.28,
  });
  const doorPanelMat = new THREE.MeshStandardMaterial({
    map: bronzeTex, color: '#56453a', emissive: '#1e1611', roughness: 0.44, metalness: 0.24,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#e6c487', emissive: '#59421d', roughness: 0.26, metalness: 0.55,
  });
  const sidelightMat = new THREE.MeshPhysicalMaterial({
    color: '#ffe3bf', transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0.08,
  });
  const stoneThresholdMat = new THREE.MeshStandardMaterial({
    color: '#cbb494', emissive: '#241d15', roughness: 0.82, metalness: 0.04,
  });

  // Exact world coordinates of Stage 1 bay & doors
  const bayL = uvToX(0.4426), bayR = uvToX(0.5581);
  const bayB = uvToY(0.3645), bayT = uvToY(0.6797);
  const doorL = uvToX(0.4700), doorR = uvToX(0.5310);
  const doorM = (doorL + doorR) * 0.5; // +0.0177
  const doorB = bayB, doorT = uvToY(0.5388);
  const doorW = (doorR - doorL) * 0.5; // single leaf width ~1.083m
  const doorH = doorT - doorB;         // ~3.454m

  const addBar = (parent, x0, x1, y0, y1, z0, z1, mat = bronzeMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    parent.add(m);
    return m;
  };

  // Recessed 3D vestibule tunnel strictly behind z = -0.01 so Stage 1's photographic bronze frame & travertine walkway remain 100% untouched in front
  addBar(stage1Group, bayL - 0.35, bayL + 0.03, bayB, bayT + 0.35, -1.35, -0.01); // left recessed jamb
  addBar(stage1Group, bayR - 0.03, bayR + 0.35, bayB, bayT + 0.35, -1.35, -0.01); // right recessed jamb
  addBar(stage1Group, bayL - 0.35, bayR + 0.35, bayT - 0.03, bayT + 0.35, -1.35, -0.01); // top recessed lintel
  addBar(stage1Group, bayL - 0.35, bayR + 0.35, bayB - 0.22, bayB + 0.005, -1.35, -0.01, stoneThresholdMat); // recessed stone floor

  // Inner door mullions + horizontal transom bar (flush with bay plane)
  addBar(stage1Group, doorL - 0.042, doorL + 0.042, bayB, bayT, -0.28, 0.015);
  addBar(stage1Group, doorR - 0.042, doorR + 0.042, bayB, bayT, -0.28, 0.015);
  addBar(stage1Group, bayL, bayR, doorT - 0.042, doorT + 0.042, -0.28, 0.015);

  // Translucent architectural glass in left sidelight, right sidelight, and upper transom
  addBar(stage1Group, bayL + 0.03, doorL - 0.04, bayB + 0.01, doorT - 0.04, -0.05, -0.02, sidelightMat);
  addBar(stage1Group, doorR + 0.04, bayR - 0.03, bayB + 0.01, doorT - 0.04, -0.05, -0.02, sidelightMat);
  addBar(stage1Group, bayL + 0.03, bayR - 0.03, doorT + 0.04, bayT - 0.02, -0.05, -0.02, sidelightMat);

  // Hinged 3D Double Front Doors with warm bronze panels & vertical brushed-brass pull handles
  function makeEntryDoor(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side < 0 ? doorL : doorR, (doorB + doorT) * 0.5, -0.035);

    const leafX = side < 0 ? doorW * 0.5 : -doorW * 0.5;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.014, doorH - 0.016, 0.07), doorPanelMat);
    leaf.position.set(leafX, 0, 0);
    pivot.add(leaf);

    // Subtle center seam trim & architectural recessed panel
    const trim = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.18, doorH - 0.28, 0.08), bronzeMat);
    trim.position.set(leafX, 0, 0);
    pivot.add(trim);

    // Tall vertical brushed-brass pull handle (both front & back of door)
    const handleX = side < 0 ? doorW - 0.14 : -(doorW - 0.14);
    const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.42, 16);
    const frontBar = new THREE.Mesh(barGeo, brassMat);
    frontBar.position.set(handleX, -0.08, 0.085);
    const backBar = frontBar.clone();
    backBar.position.z = -0.085;
    pivot.add(frontBar, backBar);

    [-0.52, 0.38].forEach((hy) => {
      const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.17, 12).rotateX(Math.PI / 2), brassMat);
      standoff.position.set(handleX, hy, 0);
      pivot.add(standoff);
    });

    stage1Group.add(pivot);
    return pivot;
  }

  const leftDoorPivot = makeEntryDoor(-1);
  const rightDoorPivot = makeEntryDoor(1);

  // Invisible hit plane over the front doors for hover-peek & click-to-enter
  const doorHitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(bayR - bayL, bayT - bayB),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  doorHitMesh.position.set(doorM, (bayB + bayT) * 0.5, 0.1);
  stage1Group.add(doorHitMesh);

  // Soft warm volumetric threshold glow plane when doors swing open
  const thresholdGlowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOpen: { value: 0 }, uColor: { value: new THREE.Color('#ffca85') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uOpen; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float d = length((vUv - vec2(0.5, 0.45)) * vec2(1.1, 0.9));
        float a = smoothstep(0.55, 0.0, d);
        gl_FragColor = vec4(uColor, a * a * uOpen * 0.34);
      }`,
  });
  const thresholdGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.2), thresholdGlowMat);
  thresholdGlow.position.set(doorM, (doorB + doorT) * 0.5, 0.12);
  stage1Group.add(thresholdGlow);

  /* ==================================================================
     STAGE 2: Inside the Double-Height Great Salon (z = -16.5)
     Measured open terrace doorway UVs:
       u [0.4415, 0.5585], uvY [0.3320, 0.6040]
     ================================================================== */
  const stage2Group = new THREE.Group();
  stage2Group.position.set(doorM, -0.24, Z2);
  scene.add(stage2Group);

  const s2Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uRelief: { value: 1.05 }, uPassFade: { value: 1.0 },
    uPortal: { value: new THREE.Vector4(0.435, 0.565, 0.325, 0.612) },
  };

  const s2Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_W, STAGE_H, 96, 54),
    new THREE.ShaderMaterial({
      uniforms: s2Uniforms,
      transparent: true,
      vertexShader: STAGE_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uPassFade;
        varying vec2 vUv;
        void main() {
          vec2 uv = vUv;
          // Open central terrace doorway reveals live Stage 3 Infinity Pool & Sea behind it
          if (uv.x > 0.4415 && uv.x < 0.5585 && uv.y > 0.3320 && uv.y < 0.6040) {
            discard;
          }
          vec3 colA = texture2D(uTexA, uv).rgb;
          vec3 colB = texture2D(uTexB, uv).rgb;
          float sweep = uv.x * 0.45 + (1.0 - uv.y) * 0.55;
          float blend = smoothstep(sweep - 0.30, sweep + 0.30, uMorph * 1.60 - 0.30);
          vec3 col = mix(colA, colB, blend);
          gl_FragColor = vec4(col, uPassFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage2Group.add(s2Mesh);

  // Recessed 3D Dark-Bronze Terrace Doorframe + Two Pocket-Sliding Glass Doors (mounted at z = -0.06 behind s2Mesh so they pocket cleanly behind the side mullions!)
  const tL = uvToX(0.4415), tR = uvToX(0.5585);
  const tB = uvToY(0.3320), tT = uvToY(0.6040);
  const tLeafW = (tR - tL) * 0.5;
  const tLeafH = tT - tB;

  addBar(stage2Group, tL - 0.14, tL + 0.015, tB, tT + 0.10, -0.75, -0.01);
  addBar(stage2Group, tR - 0.015, tR + 0.14, tB, tT + 0.10, -0.75, -0.01);
  addBar(stage2Group, tL - 0.14, tR + 0.14, tT - 0.015, tT + 0.12, -0.75, -0.01);
  addBar(stage2Group, tL - 0.14, tR + 0.14, tB - 0.12, tB + 0.005, -0.75, -0.01, stoneThresholdMat);

  const sliderGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#eef7ff', transparent: true, opacity: 0.11, roughness: 0.05, metalness: 0.08,
  });

  function makeTerraceSlider(side) {
    const g = new THREE.Group();
    const cx = side < 0 ? tL + tLeafW * 0.5 : tR - tLeafW * 0.5;
    const cy = (tB + tT) * 0.5;
    g.position.set(cx, cy, -0.06);
    g.userData.closedX = cx;
    g.userData.openX = cx + side * (tLeafW * 1.02);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(tLeafW - 0.05, tLeafH - 0.06), sliderGlassMat);
    g.add(glass);

    // Slim bronze perimeter stiles
    const st = 0.038;
    addBar(g, -tLeafW * 0.5, -tLeafW * 0.5 + st, -tLeafH * 0.5, tLeafH * 0.5, -0.02, 0.02);
    addBar(g, tLeafW * 0.5 - st, tLeafW * 0.5, -tLeafH * 0.5, tLeafH * 0.5, -0.02, 0.02);
    addBar(g, -tLeafW * 0.5, tLeafW * 0.5, tLeafH * 0.5 - st, tLeafH * 0.5, -0.02, 0.02);
    addBar(g, -tLeafW * 0.5, tLeafW * 0.5, -tLeafH * 0.5, -tLeafH * 0.5 + st, -0.02, 0.02);

    // Slim brass pull on meeting stile
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.85, 12), brassMat);
    pull.position.set(side < 0 ? tLeafW * 0.5 - 0.08 : -tLeafW * 0.5 + 0.08, -0.15, 0.035);
    g.add(pull);

    stage2Group.add(g);
    return g;
  }

  const leftSlider = makeTerraceSlider(-1);
  const rightSlider = makeTerraceSlider(1);

  /* ==================================================================
     STAGE 3: Cliffside Infinity Pool & Sea Horizon (z = -33.5)
     ================================================================== */
  const stage3Group = new THREE.Group();
  stage3Group.position.set(doorM, -1.05, Z3);
  scene.add(stage3Group);

  const s3Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uTime: { value: 0 }, uRelief: { value: 0.9 },
    uGlintCol: { value: new THREE.Color(MODES.golden.glint) }, uGlintInt: { value: MODES.golden.glintInt },
    uPortal: { value: new THREE.Vector4(0.45, 0.55, 0.45, 0.55) },
  };

  const s3Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_W * 1.06, STAGE_H * 1.06, 96, 54),
    new THREE.ShaderMaterial({
      uniforms: s3Uniforms,
      vertexShader: STAGE_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uTime, uGlintInt;
        uniform vec3 uGlintCol;
        varying vec2 vUv;

        // Infinity pool trapezoid mask (center bottom up to infinity edge y=0.435)
        float poolMask(vec2 uv) {
          float inY = smoothstep(0.44, 0.415, uv.y);
          float t = clamp(uv.y / 0.435, 0.0, 1.0);
          float leftEdge  = mix(0.08, 0.388, t);
          float rightEdge = mix(0.92, 0.612, t);
          return inY * smoothstep(leftEdge, leftEdge + 0.02, uv.x) * smoothstep(rightEdge, rightEdge - 0.02, uv.x);
        }

        // Open Mediterranean sea mask (between infinity edge y=0.435 and horizon y=0.528)
        float seaMask(vec2 uv) {
          return smoothstep(0.43, 0.445, uv.y) * smoothstep(0.530, 0.515, uv.y)
               * smoothstep(0.24, 0.28, uv.x) * smoothstep(0.76, 0.72, uv.x);
        }

        void main() {
          vec2 uv = vUv;
          float pMask = poolMask(uv);
          float sMask = seaMask(uv);

          float pRip = sin(uv.y * 145.0 - uTime * 1.45 + sin(uv.x * 38.0 + uTime * 0.7) * 1.8)
                     * cos(uv.x * 72.0 + uTime * 1.1 - uv.y * 36.0);
          float sRip = sin(uv.y * 250.0 - uTime * 1.35 + sin(uv.x * 52.0) * 1.5)
                     * cos(uv.x * 105.0 + uTime * 0.9);
          vec2 disp = vec2(pRip * 0.00075, pRip * 0.00035) * pMask
                    + vec2(sRip * 0.00045, sRip * 0.0002) * sMask;

          vec2 sampleUv = clamp(uv + disp, 0.002, 0.998);
          vec3 colA = texture2D(uTexA, sampleUv).rgb;
          vec3 colB = texture2D(uTexB, sampleUv).rgb;
          float sweep = uv.x * 0.45 + (1.0 - uv.y) * 0.55;
          float blend = smoothstep(sweep - 0.30, sweep + 0.30, uMorph * 1.60 - 0.30);
          vec3 col = mix(colA, colB, blend);

          // Organic non-periodic sea glints (no grid dots)
          float sN1 = sin(uv.x * 163.0 + uTime * 1.5 + sin(uv.y * 97.0 - uTime) * 2.5);
          float sN2 = sin(uv.y * 293.0 - uTime * 1.9 + cos(uv.x * 83.0 + uTime * 0.7) * 2.5);
          float sSpark = pow(max(0.0, sN1 * sN2), 14.0);
          col += uGlintCol * sMask * sSpark * (uGlintInt * 0.7);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage3Group.add(s3Mesh);

  /* ==================================================================
     3D Atmospheric Light Motes Spanning the Whole Walkthrough (-32..+14)
     ================================================================== */
  const moteCount = isMobile() ? 90 : 180;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  const moteSize = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3 + 0] = (Math.random() - 0.5) * 20.0;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 9.0;
    motePos[i * 3 + 2] = 14.0 - Math.random() * 45.0;
    motePhase[i] = Math.random() * 100.0;
    moteSize[i] = 1.6 + Math.random() * 4.0;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSize, 1));

  const moteUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(MODES.golden.mote) },
    uPR: { value: renderer.getPixelRatio() },
  };
  const motes = new THREE.Points(
    moteGeo,
    new THREE.ShaderMaterial({
      uniforms: moteUniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uPR;
        attribute float aPhase, aSize;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.22 + aPhase) * 0.45;
          p.y += cos(uTime * 0.29 + aPhase * 1.4) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float distFade = smoothstep(0.6, 3.0, -mv.z) * (1.0 - smoothstep(14.0, 24.0, -mv.z));
          vAlpha = distFade * (0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * 1.2 + aPhase * 2.3)));
          gl_PointSize = aSize * uPR * (7.5 / max(-mv.z, 1.2));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor, a * a * vAlpha * 0.48);
        }
      `,
    })
  );
  scene.add(motes);

  /* ==================================================================
     3D Spatial Hotspots (projected to screen each frame)
     ================================================================== */
  const HOTSPOTS_3D = [
    { id: 'hs-door',    pos: new THREE.Vector3(doorM, -0.75, 0.15),         range: [0.0, 0.13] },
    { id: 'hs-salon',   pos: new THREE.Vector3(-4.8, -2.5, Z2 + 2.5),       range: [0.43, 0.67] },
    { id: 'hs-chef',    pos: new THREE.Vector3(5.0, -1.5, Z2 + 2.2),        range: [0.45, 0.69] },
    { id: 'hs-terrace', pos: new THREE.Vector3(4.2, -1.9, Z3 + 3.2),        range: [0.80, 0.98] },
  ];

  /* ==================================================================
     Pointer Interaction (Mouse Look-Around + 3D Door Raycast Hover/Click)
     ================================================================== */
  const rig = { intro: reduceMotion ? 1 : 0, scroll: 0, post: 0 };
  let smoothScroll = 0;
  let smoothPost = 0;
  const mouse = new THREE.Vector2(0, 0);
  const mouseLerp = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  let doorHovered = false;
  let doorHoverAmt = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      mouse.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
      if (smoothScroll < 0.14) {
        raycaster.setFromCamera(mouse, camera);
        const hit = raycaster.intersectObject(doorHitMesh, false).length > 0;
        if (hit !== doorHovered) {
          doorHovered = hit;
          canvas.style.cursor = hit ? 'pointer' : '';
        }
      } else if (doorHovered) {
        doorHovered = false;
        canvas.style.cursor = '';
      }
    },
    { passive: true }
  );

  canvas.addEventListener('click', () => {
    if (doorHovered && smoothScroll < 0.14 && onEnterClick) {
      onEnterClick();
    }
  });

  /* ==================================================================
     Time-of-Day Morphing Across All 3 Stages
     ================================================================== */
  let currentKey = 'golden';
  let targetKey = 'golden';
  let morph = 1;
  let morphStart = 0;
  const MORPH_MS = 1500;

  const fromMote = new THREE.Color(MODES.golden.mote), toMote = new THREE.Color(MODES.golden.mote);
  const fromGlint = new THREE.Color(MODES.golden.glint), toGlint = new THREE.Color(MODES.golden.glint);
  const fromAmb = new THREE.Color(MODES.golden.ambCol), toAmb = new THREE.Color(MODES.golden.ambCol);
  const fromKey = new THREE.Color(MODES.golden.lightCol), toKey = new THREE.Color(MODES.golden.lightCol);
  let fromGlintInt = MODES.golden.glintInt, toGlintInt = MODES.golden.glintInt;
  let fromAmbInt = MODES.golden.ambInt, toAmbInt = MODES.golden.ambInt;
  let fromKeyInt = MODES.golden.lightInt, toKeyInt = MODES.golden.lightInt;

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth01 = (x, a, b) => {
    const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function setTime(name) {
    if (!MODES[name] || name === targetKey) return;
    if (!texCache[name].loaded) {
      loadMode(name).then(() => setTime(name));
      return;
    }
    const cur = texCache[targetKey].loaded ? texCache[targetKey] : texCache[currentKey];
    const nxt = texCache[name];

    s1Uniforms.uTexA.value = cur.s1; s1Uniforms.uTexB.value = nxt.s1; s1Uniforms.uMorph.value = 0;
    s2Uniforms.uTexA.value = cur.s2; s2Uniforms.uTexB.value = nxt.s2; s2Uniforms.uMorph.value = 0;
    s3Uniforms.uTexA.value = cur.s3; s3Uniforms.uTexB.value = nxt.s3; s3Uniforms.uMorph.value = 0;

    currentKey = targetKey;
    targetKey = name;
    morph = 0;
    morphStart = performance.now();

    fromMote.copy(moteUniforms.uColor.value); toMote.set(MODES[name].mote);
    fromGlint.copy(s1Uniforms.uGlintCol.value); toGlint.set(MODES[name].glint);
    fromGlintInt = s1Uniforms.uGlintInt.value; toGlintInt = MODES[name].glintInt;
    fromAmb.copy(ambLight.color); toAmb.set(MODES[name].ambCol);
    fromAmbInt = ambLight.intensity; toAmbInt = MODES[name].ambInt;
    fromKey.copy(keyLight.color); toKey.set(MODES[name].lightCol);
    fromKeyInt = keyLight.intensity; toKeyInt = MODES[name].lightInt;
  }

  /* ==================================================================
     Resize & Visibility
     ================================================================== */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.fov = isMobile() ? 55 : 50;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (visible = !document.hidden));

  /* ==================================================================
     Boot Textures & Animation Loop
     ================================================================== */
  loadMode('golden').then((g) => {
    s1Uniforms.uTexA.value = g.s1; s1Uniforms.uTexB.value = g.s1;
    s2Uniforms.uTexA.value = g.s2; s2Uniforms.uTexB.value = g.s2;
    s3Uniforms.uTexA.value = g.s3; s3Uniforms.uTexB.value = g.s3;
    // Preload Dusk & Night quietly in background
    loadMode('dusk');
    loadMode('night');
    if (!readyFired) {
      readyFired = true;
      onReady && onReady();
    }
  });

  // Piecewise-smooth camera Z trajectory across the 4 stages:
  //   0.00..0.18: Courtyard walk  (+16.8 -> +5.6)
  //   0.18..0.40: Door threshold  (+5.6  -> -0.4)
  //   0.40..0.68: Great Salon     (-0.4  -> -11.8)
  //   0.68..0.84: Terrace doors   (-11.8 -> -16.8)
  //   0.84..1.00: Pool terrace    (-16.8 -> -19.8)
  function sampleCameraZ(p, mob) {
    const zStart = mob ? 14.2 : 16.8;
    if (p < 0.40) {
      const k = smooth01(p, 0.0, 0.40);
      return THREE.MathUtils.lerp(zStart, -0.4, k);
    } else if (p < 0.68) {
      const k = (p - 0.40) / 0.28;
      return THREE.MathUtils.lerp(-0.4, -11.8, k);
    } else if (p < 0.84) {
      const k = smooth01(p, 0.68, 0.84);
      return THREE.MathUtils.lerp(-11.8, -16.8, k);
    } else {
      const k = smooth01(p, 0.84, 1.0);
      return THREE.MathUtils.lerp(-16.8, -19.8, k);
    }
  }

  const clock = new THREE.Clock();
  const projVec = new THREE.Vector3();

  function tick() {
    requestAnimationFrame(tick);
    if (!visible || !s1Uniforms.uTexA.value) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const mob = isMobile();

    // Time-of-day morph interpolation
    if (morph < 1) {
      morph = Math.min((performance.now() - morphStart) / MORPH_MS, 1);
      const k = easeInOut(morph);
      s1Uniforms.uMorph.value = k;
      s2Uniforms.uMorph.value = k;
      s3Uniforms.uMorph.value = k;
      moteUniforms.uColor.value.copy(fromMote).lerp(toMote, k);
      s1Uniforms.uGlintCol.value.copy(fromGlint).lerp(toGlint, k);
      s3Uniforms.uGlintCol.value.copy(s1Uniforms.uGlintCol.value);
      const gi = fromGlintInt + (toGlintInt - fromGlintInt) * k;
      s1Uniforms.uGlintInt.value = gi;
      s3Uniforms.uGlintInt.value = gi;
      ambLight.color.copy(fromAmb).lerp(toAmb, k);
      ambLight.intensity = fromAmbInt + (toAmbInt - fromAmbInt) * k;
      keyLight.color.copy(fromKey).lerp(toKey, k);
      keyLight.intensity = fromKeyInt + (toKeyInt - fromKeyInt) * k;
    }

    // Buttery damped scroll progress & pointer parallax (fast-lock onto Sea Terrace if jumping straight to lower sections)
    const inPost = (rig.post || 0) > 0.015;
    if (inPost && smoothScroll < 0.90) smoothScroll = 0.90;
    const scrollDamp = inPost ? 0.000002 : 0.0004;
    smoothScroll += ((inPost ? 1 : rig.scroll) - smoothScroll) * (1 - Math.pow(scrollDamp, dt));
    smoothPost += ((rig.post || 0) - smoothPost) * (1 - Math.pow(0.0006, dt));
    const p = smoothScroll;

    const idleX = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.06;
    const idleY = reduceMotion ? 0 : Math.cos(t * 0.27) * 0.04;
    mouseLerp.x += (mouse.x + idleX - mouseLerp.x) * (1 - Math.pow(0.0015, dt));
    mouseLerp.y += (mouse.y + idleY - mouseLerp.y) * (1 - Math.pow(0.0015, dt));

    // 1. Animate 3D Front Double Doors (hover peek + scroll swing open)
    doorHoverAmt += ((doorHovered ? 1 : 0) - doorHoverAmt) * (1 - Math.pow(0.0008, dt));
    const scrollDoorOpen = smooth01(p, 0.06, 0.31);
    const doorOpen = Math.max(scrollDoorOpen, doorHoverAmt * 0.16);
    const maxAngle = Math.PI * 0.48; // 86 degrees inward swing
    leftDoorPivot.rotation.y = doorOpen * maxAngle;
    rightDoorPivot.rotation.y = -doorOpen * maxAngle;
    thresholdGlowMat.uniforms.uOpen.value = doorOpen * (1 - smooth01(p, 0.30, 0.40));

    // 2. Animate Stage 2 3D Sliding Glass Terrace Doors
    const terraceOpen = smooth01(p, 0.45, 0.69);
    leftSlider.position.x = THREE.MathUtils.lerp(leftSlider.userData.closedX, leftSlider.userData.openX, terraceOpen);
    rightSlider.position.x = THREE.MathUtils.lerp(rightSlider.userData.closedX, rightSlider.userData.openX, terraceOpen);

    // 3. Compute Camera 3D Position & Look Target
    // Once p reaches 1.0 (Sea Terrace), smoothPost gently glides 1.2m further out over the infinity pool across the whole page
    const introK = easeInOut(rig.intro);
    const baseZ = sampleCameraZ(p, mob) - smoothPost * 1.25 + (1 - introK) * 4.2;

    const centerAlign = smooth01(p, 0.0, 0.16);
    const startX = mob ? doorM : THREE.MathUtils.lerp(-1.25, doorM, centerAlign);
    const postDriftX = Math.sin(smoothPost * Math.PI * 1.5) * 0.22;
    const baseY = THREE.MathUtils.lerp(-0.42, -0.88, smooth01(p, 0.0, 0.26))
                + THREE.MathUtils.lerp(0.0, -0.18, smooth01(p, 0.68, 0.90))
                + smoothPost * 0.08;

    // Reduce lateral mouse sway slightly while threading tight doorways so we never graze a jamb
    const nearDoor1 = 1 - 0.72 * Math.exp(-Math.pow((baseZ - 0.8) / 2.2, 2));
    const nearDoor2 = 1 - 0.65 * Math.exp(-Math.pow((baseZ - (Z2 + 0.8)) / 2.4, 2));
    const swayScale = nearDoor1 * nearDoor2 * (mob ? 0.35 : 1.0);

    camera.position.set(
      startX + postDriftX + mouseLerp.x * 0.72 * swayScale,
      baseY + mouseLerp.y * 0.38 * swayScale + (1 - introK) * 0.6,
      baseZ
    );

    const lookAheadZ = baseZ - 11.0;
    const startLookX = mob ? doorM : THREE.MathUtils.lerp(0.55, doorM, centerAlign);
    camera.lookAt(
      startLookX + postDriftX * 0.5 + mouseLerp.x * 0.95 * swayScale,
      baseY - 0.08 + mouseLerp.y * 0.55 * swayScale,
      lookAheadZ
    );

    // Move keyLight with camera so 3D bronze mullions & brass handles catch dynamic specular highlights
    keyLight.position.set(camera.position.x + mouseLerp.x * 1.5, camera.position.y + 1.4, camera.position.z + 1.5);

    // 4. Clean peripheral fade & visibility culling once a stage plane passes behind the camera
    s1Uniforms.uPassFade.value = smooth01(baseZ, 0.45, 2.3);
    stage1Group.visible = baseZ > -0.35;

    s2Uniforms.uPassFade.value = smooth01(baseZ, Z2 + 0.5, Z2 + 2.5);
    stage2Group.visible = baseZ > Z2 - 0.35;

    s1Uniforms.uTime.value = t;
    s3Uniforms.uTime.value = t;
    moteUniforms.uTime.value = t;

    renderer.render(scene, camera);

    // 5. Project 3D Spatial Hotspots to normalized screen coordinates for HTML pins
    if (onFrame) {
      const hsOut = HOTSPOTS_3D.map((h) => {
        const inRange = p >= h.range[0] && p <= h.range[1] && smoothPost < 0.02;
        if (!inRange) return { id: h.id, show: false, x: 0, y: 0 };
        projVec.copy(h.pos).project(camera);
        const onScreen = projVec.z < 1 && Math.abs(projVec.x) < 0.92 && Math.abs(projVec.y) < 0.88;
        return {
          id: h.id,
          show: onScreen,
          x: (projVec.x * 0.5 + 0.5) * 100,
          y: (-projVec.y * 0.5 + 0.5) * 100,
        };
      });
      onFrame(p, hsOut, doorHovered, smoothPost);
    }
  }
  tick();

  return {
    setTime,
    setScroll: (p) => (rig.scroll = THREE.MathUtils.clamp(p, 0, 1)),
    setPostScroll: (q) => (rig.post = THREE.MathUtils.clamp(q, 0, 1)),
    rig,
  };
}
