/**
 * Insider Villas — Native Dual-Aspect (2K 16:9 Desktop + 2K 9:16 Portrait) 3D Architectural Hero
 *
 * Engineered for razor-sharp 1:1 Retina clarity & physical realism on both desktop and mobile:
 *   - Native 2064x1152 (Desktop 16:9) & 1152x2064 (Mobile 9:16) architectural plates across Golden Hour, Dusk & Night
 *   - Infinite-resolution fwidth() SDF bespoke brushed-bronze 3D double doors (8.5cm slab thickness, 4 recessed panels,
 *     satin-brass horizontal inlays, 600x brushed micro-grain, and single pair of 3D champagne-brass pull bars — zero pixel blur at any zoom!)
 *   - Zero roofline distortion (100% straight horizontal eaves, mullions & stone copings) + tactile honed-stone micro-grain
 *   - Enclosed 3D travertine & Venetian-plaster foyer vestibule bridging into the Great Salon
 *   - True pocket-mullion 3D Fresnel-glass sliding terrace doors opening onto the persistent Cliffside Infinity Pool Sea Terrace
 */
import * as THREE from 'three';

const Z1 = 0.0;
const Z2 = -16.5;
const Z3 = -33.5;

const MODES = {
  golden: {
    desk: { s1: 'images/s1-golden.webp', s2: 'images/s2-golden.webp', s3: 'images/s3-golden.webp' },
    mob:  { s1: 'images/s1-mob-golden.webp', s2: 'images/s2-mob-golden.webp', s3: 'images/s3-mob-golden.webp' },
    mote: '#ffe3ad', skyRefl: '#ffd89c', caustic: '#7ce8ea',
    glint: '#ffe0a6', glintInt: 0.13,
    doorBase: '#201a16', doorPanel: '#28201b',
    foyerCol: '#e89d4c', stoneCol: '#ba8f6a', brassHi: '#f8d794', brassMid: '#c49245', brassLo: '#4a2f10',
  },
  dusk: {
    desk: { s1: 'images/s1-dusk.webp', s2: 'images/s2-dusk.webp', s3: 'images/s3-dusk.webp' },
    mob:  { s1: 'images/s1-mob-dusk.webp', s2: 'images/s2-mob-dusk.webp', s3: 'images/s3-mob-dusk.webp' },
    mote: '#ffc0a4', skyRefl: '#e39ec9', caustic: '#6ec3df',
    glint: '#f0a8cf', glintInt: 0.09,
    doorBase: '#1b1517', doorPanel: '#231b1d',
    foyerCol: '#de8e48', stoneCol: '#8a685b', brassHi: '#f5cfa0', brassMid: '#b58045', brassLo: '#3f2715',
  },
  night: {
    desk: { s1: 'images/s1-night.webp', s2: 'images/s2-night.webp', s3: 'images/s3-night.webp' },
    mob:  { s1: 'images/s1-mob-night.webp', s2: 'images/s2-mob-night.webp', s3: 'images/s3-mob-night.webp' },
    mote: '#ffd89c', skyRefl: '#6f8ec2', caustic: '#5fd4e8',
    glint: '#a8e6ff', glintInt: 0.05,
    doorBase: '#16110e', doorPanel: '#1d1612',
    foyerCol: '#e59a45', stoneCol: '#574133', brassHi: '#f7d58c', brassMid: '#b08036', brassLo: '#33200d',
  },
};

/* Shared GLSL helpers: multi-wave water gradient & procedural tactile stone micro-grain */
const GLSL_COMMON = /* glsl */ `
  vec2 waveGrad(vec2 p, float t) {
    float w1 = sin(p.y * 1.0 - t * 1.35 + sin(p.x * 0.65 + t * 0.55) * 1.4);
    float w2 = cos(p.x * 1.25 + t * 0.95 - p.y * 0.55 + cos(p.y * 0.8 - t * 0.7) * 1.1);
    float w3 = sin((p.x + p.y * 0.7) * 2.1 - t * 1.8);
    return vec2(w1 * 0.55 + w3 * 0.25, w2 * 0.55 - w3 * 0.25);
  }
  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float stoneMicroGrain(vec2 uv) {
    vec2 g = uv * vec2(420.0, 320.0);
    vec2 id = floor(g);
    vec2 f = fract(g);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(id);
    float b = hash21(id + vec2(1.0, 0.0));
    float c = hash21(id + vec2(0.0, 1.0));
    float d = hash21(id + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) - 0.5;
  }
`;

export function createHero(canvas, { onReady, onEnterClick, onFrame } = {}) {
  const isPortraitInit = (window.innerWidth / Math.max(1, window.innerHeight)) < 0.85;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sub-pixel measured layout profile for Native 16:9 Desktop (2064x1152) vs Native 9:16 Portrait (1152x2064)
  const CFG = isPortraitInit
    ? {
        portrait: true,
        W: 14.8,
        H: 14.8 * (2064 / 1152) * 1.045, // Tall 9:19.5-friendly headroom so full wings & loungers fit horizontally
        doorUL: 0.4360, doorUM: 0.4992, doorUR: 0.5625,
        doorVB: 0.4518, doorVT: 0.5638,
        foyerBox: [0.380, 0.620, 0.445, 0.660],
        poolTop1: 0.435,
        poolInL1: [0.105, 0.365], poolOutL1: [-0.04, 0.220],
        poolInR1: [0.895, 0.635], poolOutR1: [1.04, 0.780],
        terrUL: 0.4080, terrUR: 0.5950, terrVB: 0.4110, terrVT: 0.5570,
        salonWallBox: [0.210, 0.790, 0.400, 0.655],
        s2Y: -0.15,
        s3Y: -0.35,
        z3: -45.5,
        poolTop3: 0.468,
        poolL3: [0.020, 0.382], poolR3: [0.980, 0.618],
        seaTop3: 0.522,
        zStart: 26.8,
        zEnd: -19.8,
        fov: 52,
      }
    : {
        portrait: false,
        W: 35.5,
        H: 35.5 * (1152 / 2064), // 19.814m (exact 16:9 aspect)
        doorUL: 0.4702, doorUM: 0.5000, doorUR: 0.5298,
        doorVB: 0.3659, doorVT: 0.5380,
        foyerBox: [0.428, 0.572, 0.355, 0.715],
        poolTop1: 0.346,
        poolInL1: [0.205, 0.395], poolOutL1: [0.005, 0.326],
        poolInR1: [0.795, 0.605], poolOutR1: [0.995, 0.674],
        terrUL: 0.4415, terrUR: 0.5585, terrVB: 0.3320, terrVT: 0.6040,
        salonWallBox: [0.315, 0.685, 0.325, 0.790],
        s2Y: -0.24,
        s3Y: -1.05,
        z3: -33.5,
        poolTop3: 0.435,
        poolL3: [0.168, 0.398], poolR3: [0.832, 0.602],
        seaTop3: 0.528,
        zStart: 16.4,
        zEnd: -19.8,
        fov: 48,
      };

  const uvToX = (u) => (u - 0.5) * CFG.W;
  const uvToY = (v) => (v - 0.5) * CFG.H;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !CFG.portrait,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.01;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CFG.fov, 1, 0.08, 140);

  /* ---------------- Texture Loader & Multi-Mood Cache ---------------- */
  const loader = new THREE.TextureLoader();
  const texCache = { golden: {}, dusk: {}, night: {} };
  let readyFired = false;

  const loadOne = (url) =>
    new Promise((resolve) => {
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.generateMipmaps = false;
          t.minFilter = THREE.LinearFilter;
          t.magFilter = THREE.LinearFilter;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });

  async function loadMode(mode) {
    if (texCache[mode].loaded) return texCache[mode];
    const set = CFG.portrait ? MODES[mode].mob : MODES[mode].desk;
    const [s1, s2, s3] = await Promise.all([
      loadOne(set.s1),
      loadOne(set.s2),
      loadOne(set.s3),
    ]);
    texCache[mode] = { s1, s2, s3, loaded: true };
    return texCache[mode];
  }

  /* ==================================================================
     Analytic Studio-Environment Satin Champagne-Brass Shader (3D Hardware)
     ================================================================== */
  const brassUniforms = {
    uHi: { value: new THREE.Color(MODES.golden.brassHi) },
    uMid: { value: new THREE.Color(MODES.golden.brassMid) },
    uLo: { value: new THREE.Color(MODES.golden.brassLo) },
    uLightDir: { value: new THREE.Vector3(0.35, 0.55, 0.76).normalize() },
  };

  const brassMat = new THREE.ShaderMaterial({
    uniforms: brassUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHi, uMid, uLo, uLightDir;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        vec3 R = reflect(-V, N);
        float horizon = exp(-pow(R.y * 3.2, 2.0));
        vec3 env = mix(uLo, uMid, smoothstep(-0.7, 0.35, R.y));
        env = mix(env, uHi, horizon * 0.70);
        vec3 H = normalize(uLightDir + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = env + uHi * (spec * 0.82 + fres * 0.25);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  /* ==================================================================
     STAGE 1: Symmetrical Mallorcan Courtyard & Grand Entrance (z = 0)
     ================================================================== */
  const stage1Group = new THREE.Group();
  stage1Group.position.set(0, 0, Z1);
  scene.add(stage1Group);

  const doorL = uvToX(CFG.doorUL);
  const doorM = uvToX(CFG.doorUM);
  const doorR = uvToX(CFG.doorUR);
  const doorB = uvToY(CFG.doorVB);
  const doorT = uvToY(CFG.doorVT);
  const leafW = (doorR - doorL) * 0.5;
  const leafH = doorT - doorB;

  const s1Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uTime: { value: 0 }, uPassFade: { value: 1.0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uSkyRefl: { value: new THREE.Color(MODES.golden.skyRefl) },
    uGlintCol: { value: new THREE.Color(MODES.golden.glint) },
    uGlintInt: { value: MODES.golden.glintInt },
    uBreeze: { value: reduceMotion ? 0.0 : 1.0 },
  };

  const [fbL, fbR, fbB, fbT] = CFG.foyerBox;
  const s1Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(CFG.W, CFG.H, 88, 56),
    new THREE.ShaderMaterial({
      uniforms: s1Uniforms,
      transparent: true,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Keep entire central architectural pavilion & rooflines 100% straight (zero banana curve on eaves!)
          float dx = max(max(${fbL.toFixed(3)} - uv.x, uv.x - ${fbR.toFixed(3)}), 0.0);
          float dy = max(max(${fbB.toFixed(3)} - uv.y, uv.y - ${fbT.toFixed(3)}), 0.0);
          float away = smoothstep(0.0, 0.065, length(vec2(dx * 1.4, dy)));

          // Forecourt travertine walkway & reflecting pools project naturally forward in 3D (+3.8m)
          float forecourt = pow(max(0.0, (${CFG.doorVB.toFixed(4)} - uv.y) / ${CFG.doorVB.toFixed(4)}), 1.35) * 3.8;
          // Side olive gardens & lower wings wrap subtly without bending upper roof beams
          float sideWrap = pow(smoothstep(0.24, 0.50, abs(uv.x - 0.5)), 1.5) * 1.65 * smoothstep(0.66, 0.45, uv.y);

          p.z += (forecourt + sideWrap) * away;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uTime, uPassFade, uGlintInt, uBreeze;
        uniform vec2 uMouse;
        uniform vec3 uSkyRefl, uGlintCol;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        ${GLSL_COMMON}

        float courtyardPoolMask(vec2 uv) {
          float inY = smoothstep(0.005, 0.028, uv.y) * smoothstep(${CFG.poolTop1.toFixed(3)}, ${(CFG.poolTop1 - 0.028).toFixed(3)}, uv.y);
          float t = clamp(uv.y / ${CFG.poolTop1.toFixed(3)}, 0.0, 1.0);
          float innerL = mix(${CFG.poolInL1[0].toFixed(3)}, ${CFG.poolInL1[1].toFixed(3)}, t);
          float outerL = mix(${CFG.poolOutL1[0].toFixed(3)}, ${CFG.poolOutL1[1].toFixed(3)}, t);
          float innerR = mix(${CFG.poolInR1[0].toFixed(3)}, ${CFG.poolInR1[1].toFixed(3)}, t);
          float outerR = mix(${CFG.poolOutR1[0].toFixed(3)}, ${CFG.poolOutR1[1].toFixed(3)}, t);
          float leftP  = smoothstep(outerL, outerL + 0.026, uv.x) * smoothstep(innerL, innerL - 0.026, uv.x);
          float rightP = smoothstep(innerR, innerR + 0.026, uv.x) * smoothstep(outerR, outerR - 0.026, uv.x);
          return inY * max(leftP, rightP);
        }

        float foliageMask(vec2 uv) {
          float oliveL = smoothstep(0.00, 0.04, uv.x) * smoothstep(0.26, 0.19, uv.x)
                       * smoothstep(0.38, 0.44, uv.y) * smoothstep(0.60, 0.53, uv.y);
          float oliveR = smoothstep(0.74, 0.81, uv.x) * smoothstep(1.00, 0.96, uv.x)
                       * smoothstep(0.38, 0.44, uv.y) * smoothstep(0.60, 0.53, uv.y);
          return clamp(oliveL + oliveR, 0.0, 1.0);
        }

        void main() {
          vec2 uv = vUv;

          // 1. Cut ONLY the exact hinged double-door aperture so crystal chandelier & warm amber sidelights stay 100% intact!
          float inDoorX = step(${CFG.doorUL.toFixed(4)}, uv.x) * step(uv.x, ${CFG.doorUR.toFixed(4)});
          float inDoorY = step(${CFG.doorVB.toFixed(4)}, uv.y) * step(uv.y, ${CFG.doorVT.toFixed(4)});
          if (inDoorX * inDoorY > 0.5) discard;

          // 2. Gentle Mediterranean breeze in outer olive canopies
          float fol = foliageMask(uv) * uBreeze;
          if (fol > 0.001) {
            float gust = sin(uTime * 1.35 + uv.x * 18.0 + uv.y * 11.0) * 0.65
                       + sin(uTime * 2.5 - uv.y * 25.0 + uv.x * 9.0) * 0.35;
            uv.x += gust * 0.0012 * fol;
            uv.y += cos(uTime * 1.65 + uv.x * 20.0) * 0.0006 * fol;
          }

          // 3. Subtle cloud drift strictly in upper sky
          float sky = smoothstep(0.78, 0.88, uv.y);
          uv.x += sky * sin(uTime * 0.04) * 0.0028 * uBreeze;

          // 4. Courtyard reflecting pool ripples strictly inside stone coping
          float pMask = courtyardPoolMask(vUv);
          vec2 wGrad = vec2(0.0);
          if (pMask > 0.001) {
            float perspScale = mix(52.0, 135.0, clamp(vUv.y / ${CFG.poolTop1.toFixed(3)}, 0.0, 1.0));
            wGrad = waveGrad(vec2(vUv.x * 36.0, vUv.y * perspScale), uTime);
            uv += wGrad * vec2(0.0020, 0.0013) * pMask;
          }

          vec3 colA = texture2D(uTexA, clamp(uv, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(uTexB, clamp(uv, 0.001, 0.999)).rgb;
          vec3 col = mix(colA, colB, uMorph);

          // 5. High-frequency tactile travertine & limestone micro-detail as camera walks closer (prevents close-up blur!)
          float camDist = length(cameraPosition - vWorldPos);
          float closeBoost = smoothstep(18.0, 3.0, camDist) * (1.0 - pMask) * (1.0 - sky);
          if (closeBoost > 0.01) {
            float mg = stoneMicroGrain(vUv);
            col *= 1.0 + mg * 0.055 * closeBoost;
          }

          // Fresnel sky & warm soffit shimmer on courtyard pools
          if (pMask > 0.001) {
            vec3 N = normalize(vec3(wGrad * 0.22, 1.0));
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
            float crest = smoothstep(0.35, 0.88, wGrad.x * 0.6 + wGrad.y * 0.6);
            col += uSkyRefl * fresnel * 0.075 * pMask;
            col += uGlintCol * crest * uGlintInt * 0.50 * pMask;
          }

          // Living chandelier warm breathing & subtle optical glass sheen
          float inFoyerGlass = smoothstep(${fbL.toFixed(3)}, ${(fbL + 0.01).toFixed(3)}, vUv.x)
                             * smoothstep(${fbR.toFixed(3)}, ${(fbR - 0.01).toFixed(3)}, vUv.x)
                             * smoothstep(${CFG.doorVB.toFixed(3)}, ${(CFG.doorVB + 0.01).toFixed(3)}, vUv.y)
                             * smoothstep(${fbT.toFixed(3)}, ${(fbT - 0.01).toFixed(3)}, vUv.y);
          if (inFoyerGlass > 0.01) {
            float chandY = ${(CFG.doorVT + 0.042).toFixed(3)};
            float chand = exp(-pow((vUv.x - 0.5) / 0.045, 2.0) - pow((vUv.y - chandY) / 0.045, 2.0));
            col *= 1.0 + chand * (0.06 + 0.04 * sin(uTime * 2.1));
            float diag = sin((vUv.x * 1.6 + vUv.y - uMouse.x * 0.08 - uMouse.y * 0.05) * 15.0);
            col += uSkyRefl * smoothstep(0.68, 0.98, diag) * 0.04 * inFoyerGlass;
          }

          gl_FragColor = vec4(col, uPassFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage1Group.add(s1Mesh);

  /* ==================================================================
     Infinite-Resolution Vector-Sharp (fwidth SDF) Bespoke Architectural
     Oiled-Bronze 3D Double Doors + 3D Jambs/Threshold + Satin-Brass Hardware
     ================================================================== */
  const doorSlabDepth = 0.085;
  const doorUniforms = {
    uDoorBase:  { value: new THREE.Color(MODES.golden.doorBase) },
    uDoorPanel: { value: new THREE.Color(MODES.golden.doorPanel) },
    uBrassInlay:{ value: new THREE.Color(MODES.golden.brassMid) },
    uFoyerCol:  { value: new THREE.Color(MODES.golden.foyerCol) },
    uStoneCol:  { value: new THREE.Color(MODES.golden.stoneCol) },
    uMouse:     { value: new THREE.Vector2(0, 0) },
    uOpen:      { value: 0 },
  };

  // Solid 28cm-deep 3D Oiled-Bronze Jambs, Head Lintel & Honed-Travertine Sill (eliminates all paper-thin doorway seams!)
  const jambMat = new THREE.ShaderMaterial({
    uniforms: doorUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDoorBase, uFoyerCol, uStoneCol;
      uniform float uOpen;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
        float inward = smoothstep(-0.2, 0.8, -N.z + abs(N.x) * 0.6 + abs(N.y) * 0.6);
        vec3 col = uDoorBase * (0.78 + 0.18 * vUv.y);
        col += uFoyerCol * inward * (0.06 + 0.22 * uOpen) + uStoneCol * fres * 0.08;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const sillMat = new THREE.ShaderMaterial({
    uniforms: doorUniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uStoneCol, uFoyerCol;
      uniform float uOpen;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        float g = stoneMicroGrain(vUv * vec2(1.4, 0.4));
        vec3 col = uStoneCol * (0.86 + g * 0.08) + uFoyerCol * (0.08 + 0.16 * uOpen) * smoothstep(0.2, 0.9, vUv.y);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const frameDepth = 0.28;
  const jambThick = 0.042;
  const openW = doorR - doorL;
  const doorMidY = (doorB + doorT) * 0.5;

  [-1, 1].forEach((s) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambThick, leafH + jambThick * 1.4, frameDepth), jambMat);
    jamb.position.set(s < 0 ? doorL - jambThick * 0.36 : doorR + jambThick * 0.36, doorMidY, -frameDepth * 0.44);
    stage1Group.add(jamb);
  });
  const headLintel = new THREE.Mesh(new THREE.BoxGeometry(openW + jambThick * 1.8, jambThick, frameDepth), jambMat);
  headLintel.position.set(doorM, doorT + jambThick * 0.36, -frameDepth * 0.44);
  stage1Group.add(headLintel);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(openW + jambThick * 1.8, 0.026, frameDepth + 0.06), sillMat);
  sill.position.set(doorM, doorB - 0.008, -frameDepth * 0.42);
  stage1Group.add(sill);

  function makeBespokeBronzeDoor(side) {
    // side = -1 (left leaf hinged at doorL), +1 (right leaf hinged at doorR)
    const pivot = new THREE.Group();
    pivot.position.set(side < 0 ? doorL : doorR, doorMidY, 0.0);

    const geo = new THREE.BoxGeometry(leafW, leafH, doorSlabDepth, 1, 1, 1);
    const uvAttr = geo.attributes.uv;
    const normAttr = geo.attributes.normal;
    const faceFlag = new Float32Array(uvAttr.count);
    for (let i = 0; i < uvAttr.count; i++) {
      faceFlag[i] = Math.abs(normAttr.getZ(i)) > 0.5 ? 1.0 : 0.0;
    }
    geo.setAttribute('aFace', new THREE.BufferAttribute(faceFlag, 1));

    const handleLocalU = side < 0 ? 0.84 : 0.16;
    const innerEdgeSign = side < 0 ? 1.0 : -1.0; // +1 means vUv.x=1 is center seam; -1 means vUv.x=0 is center seam

    const doorMat = new THREE.ShaderMaterial({
      uniforms: {
        ...doorUniforms,
        uHandleU: { value: handleLocalU },
        uInnerSign: { value: innerEdgeSign },
      },
      extensions: { derivatives: true },
      vertexShader: /* glsl */ `
        attribute float aFace;
        varying vec2 vUv;
        varying float vFace;
        varying vec3 vWorldNormal;
        varying vec3 vRight;
        varying vec3 vUp;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vFace = aFace;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          mat3 nm = mat3(modelMatrix);
          vWorldNormal = normalize(nm * normal);
          vRight = normalize(nm * vec3(1.0, 0.0, 0.0));
          vUp = normalize(nm * vec3(0.0, 1.0, 0.0));
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uDoorBase, uDoorPanel, uBrassInlay, uFoyerCol, uStoneCol;
        uniform vec2 uMouse;
        uniform float uOpen, uHandleU, uInnerSign;
        varying vec2 vUv;
        varying float vFace;
        varying vec3 vWorldNormal, vRight, vUp, vViewDir;
        ${GLSL_COMMON}

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(vViewDir);
          vec3 col;

          if (vFace > 0.5) {
            // 1. Vector-sharp fwidth() architectural stiles & rails (10.5% stile, 7% top/bottom rail)
            vec2 fw = max(fwidth(vUv), vec2(0.0007));
            float sL = smoothstep(0.105 - fw.x, 0.105 + fw.x, vUv.x);
            float sR = smoothstep(0.895 + fw.x, 0.895 - fw.x, vUv.x);
            float rB = smoothstep(0.070 - fw.y, 0.070 + fw.y, vUv.y);
            float rT = smoothstep(0.930 + fw.y, 0.930 - fw.y, vUv.y);
            float inStileX = sL * sR;
            float inPanelField = inStileX * rB * rT;

            // 2. Four flush-milled dark bronze panels separated by 3 crisp recessed architectural shadow-kerf grooves
            float py = clamp((vUv.y - 0.070) / 0.860, 0.0, 1.0);
            float panelCell = fract(py * 4.0);
            float atMidKerf = step(0.06, py) * step(py, 0.94);
            float kerfDist = min(panelCell, 1.0 - panelCell);
            float kerfShadow = (1.0 - smoothstep(0.006, 0.022 + fw.y * 2.0, kerfDist)) * inStileX * atMidKerf;

            // Perimeter stile/rail shadow reveal groove (subtle 3mm architectural miter reveal around panel field)
            float stileGroove = (exp(-pow((vUv.x - 0.105) / max(fw.x * 2.5, 0.004), 2.0))
                              +  exp(-pow((vUv.x - 0.895) / max(fw.x * 2.5, 0.004), 2.0))) * rB * rT;
            float railGroove  = (exp(-pow((vUv.y - 0.070) / max(fw.y * 2.5, 0.003), 2.0))
                              +  exp(-pow((vUv.y - 0.930) / max(fw.y * 2.5, 0.003), 2.0))) * inStileX;

            // 3. Hand-rubbed vertical architectural smoked-bronze grain + organic mottled patina (zero flat CGI look!)
            float fineBrush = sin(vUv.x * 740.0 + sin(vUv.y * 22.0) * 0.6) * 0.5 + 0.5;
            float medGrain  = stoneMicroGrain(vUv * vec2(2.6, 0.22));
            float patina    = stoneMicroGrain(vUv * vec2(0.045, 0.035));
            float texMod    = 0.95 + fineBrush * 0.035 + medGrain * 0.055 + patina * 0.085;

            col = mix(uDoorBase, uDoorPanel, inPanelField) * texMod;

            // 4. Perturb 3D surface normal along bevels & vertical brush so real light catches every milled edge
            float bevelSlopeY = (exp(-pow((panelCell - 0.018) / 0.012, 2.0)) - exp(-pow((panelCell - 0.982) / 0.012, 2.0))) * inStileX * atMidKerf;
            float bevelSlopeX = (exp(-pow((vUv.x - 0.108) / 0.008, 2.0)) - exp(-pow((vUv.x - 0.892) / 0.008, 2.0))) * rB * rT;
            vec3 pN = normalize(N + vUp * bevelSlopeY * 0.38 + vRight * (bevelSlopeX * 0.28 + (fineBrush - 0.5) * 0.06));

            // Carve dark shadow into recessed kerfs & perimeter reveals
            col *= 1.0 - kerfShadow * 0.58 - clamp(stileGroove + railGroove, 0.0, 1.0) * 0.36;

            // Subtle warm bronze bevel glint on the lower lip of each recessed kerf catching overhead chandelier/soffit light
            float lowerLip = exp(-pow((panelCell - 0.984) / max(fw.y * 2.4, 0.0045), 2.0)) * inStileX * atMidKerf;
            col += mix(uBrassInlay, uFoyerCol, 0.5) * lowerLip * 0.085;

            // 5. Natural architectural lighting across the pair of doors (warm center glow, shadowed outer jambs & soffit)
            float seamU = uInnerSign > 0.0 ? vUv.x : (1.0 - vUv.x); // 0 at outer hinge jamb, 1 at center meeting stile
            float centerWarmth = smoothstep(0.05, 0.95, seamU) * exp(-pow((vUv.y - 0.48) / 0.42, 2.0));
            col += mix(uStoneCol, uFoyerCol, 0.45) * centerWarmth * 0.052;

            // Jamb & lintel ambient occlusion + crisp center meeting seam shadow
            float jambAO = smoothstep(0.0, 0.09, seamU) * smoothstep(0.0, 0.06, 1.0 - vUv.y);
            float seamShadow = smoothstep(1.0, 0.986, seamU);
            col *= (0.72 + 0.28 * jambAO) * (0.62 + 0.38 * seamShadow);

            // Courtyard travertine bounce from below + upper soffit/chandelier warmth
            col += uStoneCol * pow(1.0 - vUv.y, 2.4) * 0.060;
            col += uFoyerCol * pow(vUv.y, 2.8) * 0.042;

            // Contact AO shadow directly beneath the 3D satin-brass pull bar & lock rose
            float pullAO = exp(-pow((vUv.x - uHandleU - 0.007) / 0.020, 2.0))
                         * smoothstep(0.24, 0.28, vUv.y) * smoothstep(0.72, 0.68, vUv.y);
            col *= 1.0 - pullAO * 0.44;

            // Anisotropic brushed-bronze specular sheen + warm interior foyer wrap as doors swing open
            vec3 L = normalize(vec3(uMouse.x * 0.55, 0.42 + uMouse.y * 0.35, 0.88));
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(pN, H), 0.0), 32.0);
            float innerWrap = uOpen * (0.16 + 0.28 * max(0.0, -pN.z));
            col += vec3(1.0, 0.86, 0.66) * spec * 0.11 + uFoyerCol * innerWrap * 0.20;
          } else {
            // Solid 8.5cm architectural oiled-bronze slab edge catching warm foyer rim light
            float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
            col = uDoorBase * 0.82 + uFoyerCol * (0.12 + 0.34 * fres) * (0.25 + 0.75 * uOpen);
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    const slab = new THREE.Mesh(geo, doorMat);
    slab.position.set(side < 0 ? leafW * 0.5 : -leafW * 0.5, 0, -doorSlabDepth * 0.5);
    pivot.add(slab);

    // Overlapping 3D Bronze T-Astragal on left leaf's meeting stile (prevents any center light slit when closed!)
    if (side < 0) {
      const astragal = new THREE.Mesh(new THREE.BoxGeometry(0.018, leafH * 0.996, 0.018), jambMat);
      astragal.position.set(leafW, 0, -0.008);
      pivot.add(astragal);
    }

    // 3 Machined 3D Satin-Bronze Architectural Barrel Hinges along outer jamb stile
    [-leafH * 0.36, 0.0, leafH * 0.36].forEach((hy) => {
      const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.095, 12), brassMat);
      knuckle.position.set(side < 0 ? 0.004 : -0.004, hy, 0.006);
      pivot.add(knuckle);
    });

    // Sculptural 3D Machined Satin-Brass Vertical Pull Bar + Standoffs + Discrete Lock Escutcheon Rose
    const hx = side < 0 ? leafW * 0.84 : -leafW * 0.84;
    const pullH = leafH * 0.44;
    const pullY = -leafH * 0.02;

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, pullH, 20), brassMat);
    bar.position.set(hx, pullY, 0.040);
    pivot.add(bar);

    [-pullH * 0.38, pullH * 0.38].forEach((sy) => {
      const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.044, 14), brassMat);
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(hx, pullY + sy, 0.019);
      pivot.add(standoff);
    });

    // Discrete round machined satin-brass cylinder escutcheon rose (matches architectural photography!)
    const lockRose = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 18), brassMat);
    lockRose.rotation.x = Math.PI / 2;
    lockRose.position.set(side < 0 ? leafW * 0.91 : -leafW * 0.91, -leafH * 0.145, 0.004);
    pivot.add(lockRose);

    // Edge mortise brass latch plate on the 8.5cm meeting stile
    const latch = new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.18), brassMat);
    latch.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    latch.position.set(side < 0 ? leafW + 0.001 : -leafW - 0.001, pullY - 0.05, -doorSlabDepth * 0.5);
    pivot.add(latch);

    stage1Group.add(pivot);
    return pivot;
  }

  const leftDoorPivot = makeBespokeBronzeDoor(-1);
  const rightDoorPivot = makeBespokeBronzeDoor(1);

  const doorHitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(leafW * 2.2, leafH * 1.05),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  doorHitMesh.position.set(doorM, doorMidY, 0.08);
  stage1Group.add(doorHitMesh);

  /* ==================================================================
     WORLD-SPACE SOLID 3D ARCHITECTURAL ENTRANCE HALLWAY (z = 0 -> -7.2m)
     100% opaque Venetian-plaster gallery walls, coffered cove ceiling,
     and solid 3D honed-limestone portal piers opening cleanly into the
     Double-Height Great Salon (zero ghosting or translucent wall bleed!)
     ================================================================== */
  const hallwayGroup = new THREE.Group();
  scene.add(hallwayGroup);

  const vestibuleUniforms = {
    uStoneCol: { value: new THREE.Color(MODES.golden.stoneCol) },
    uFoyerCol: { value: new THREE.Color(MODES.golden.foyerCol) },
    uSkyRefl:  { value: new THREE.Color(MODES.golden.skyRefl) },
    uClear:    { value: 0.0 },
    uOpen:     { value: 0.0 },
  };

  const hallWallLen = 7.2;
  const hallWallFlare = 0.50;
  const hallFloorLen = 7.6;
  const hallFloorW = openW + hallWallFlare * 2.05;

  // 1. Honed-Travertine Entrance Gallery Floor (solid near threshold, melting invisibly into Salon pale limestone)
  const vestFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(hallFloorW, hallFloorLen, 1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      extensions: { derivatives: true },
      uniforms: vestibuleUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uStoneCol, uFoyerCol, uSkyRefl;
        varying vec2 vUv;
        ${GLSL_COMMON}
        void main() {
          // vUv.y = 1.0 at front door (z = 0), 0.0 at Great Salon archway (z = -7.6m)
          float farFade  = smoothstep(0.0, 0.62, vUv.y);
          float sideFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);

          vec2 fw = max(fwidth(vUv), vec2(0.001));
          float jointX = 1.0 - smoothstep(0.0, fw.x * 2.2 + 0.005, abs(fract(vUv.x * 3.0) - 0.5));
          float jointZ = 1.0 - smoothstep(0.0, fw.y * 2.2 + 0.004, abs(fract(vUv.y * 7.0) - 0.5));
          float grain  = stoneMicroGrain(vUv * vec2(1.8, 3.2));

          vec3 salonLimestone = mix(uStoneCol * 1.12, vec3(0.86, 0.84, 0.80), 0.78);
          vec3 stone = mix(uStoneCol * 0.94, salonLimestone, smoothstep(0.96, 0.25, vUv.y)) * (0.96 + grain * 0.055);
          stone *= 1.0 - 0.065 * max(jointX, jointZ) * vUv.y;

          float centerSheen = exp(-pow((vUv.x - 0.5) * 3.0, 2.0));
          float sconcePool  = exp(-pow((abs(vUv.x - 0.5) - 0.35) * 6.5, 2.0))
                            * (exp(-pow((vUv.y - 0.72) * 5.0, 2.0)) + exp(-pow((vUv.y - 0.38) * 5.0, 2.0)));
          stone += uSkyRefl * centerSheen * 0.12 * (1.0 - vUv.y * 0.5) + uFoyerCol * (centerSheen * 0.10 * vUv.y + sconcePool * 0.15);

          gl_FragColor = vec4(stone, farFade * sideFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  vestFloor.renderOrder = 2;
  vestFloor.rotation.x = -Math.PI / 2;
  vestFloor.position.set(doorM, doorB - 0.004, -hallFloorLen * 0.5);
  hallwayGroup.add(vestFloor);

  // 2. 100% Solid Opaque Venetian-Plaster Gallery Side Walls (writes depth so zero Salon sofas bleed through!)
  const vestWallMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: vestibuleUniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uStoneCol, uFoyerCol, uSkyRefl;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        // vUv.x: 0.0 at front door (z = 0), 1.0 at solid limestone Salon archway pier (z = -7.2m)
        float grain = stoneMicroGrain(vUv * vec2(2.6, 1.6));
        float baseboard = 1.0 - smoothstep(0.065, 0.075, vUv.y);
        float topCove   = smoothstep(0.89, 1.0, vUv.y);

        // Architectural limestone pilaster rib midway down the gallery + corner AO
        float pilMid = exp(-pow((vUv.x - 0.50) / 0.024, 2.0));
        float pilSha = exp(-pow((vUv.x - 0.525) / 0.018, 2.0));
        float cornerAO = smoothstep(0.0, 0.06, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.94, vUv.y);

        // Dual warm 2700K scalloped architectural wall-sconce light washes
        float sc1 = exp(-pow((vUv.x - 0.25) / 0.14, 2.0)) * exp(-pow((vUv.y - 0.58) / 0.34, 2.0));
        float sc2 = exp(-pow((vUv.x - 0.75) / 0.14, 2.0)) * exp(-pow((vUv.y - 0.58) / 0.34, 2.0));

        vec3 warmPlaster = mix(uStoneCol * 0.92, vec3(0.85, 0.79, 0.70), 0.45 + 0.30 * vUv.x);
        vec3 col = warmPlaster * (0.95 + grain * 0.055) * (0.84 + 0.16 * cornerAO);
        col = mix(col, uStoneCol * 0.68, baseboard * 0.65);
        col *= 1.0 + pilMid * 0.08 - pilSha * 0.09;
        col += uFoyerCol * (topCove * 0.28 + (sc1 + sc2) * 0.26);
        col += uSkyRefl * smoothstep(0.55, 1.0, vUv.x) * 0.08;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const yHallBot = doorB - 0.02;
  const yHallTop = doorT + 0.12;
  const hallH = yHallTop - yHallBot;
  const xEndL = doorL - 0.03 - hallWallFlare;
  const xEndR = doorR + 0.03 + hallWallFlare;

  [-1, 1].forEach((s) => {
    const g = new THREE.BufferGeometry();
    const x0 = s < 0 ? doorL - 0.03 : doorR + 0.03;
    const x1 = s < 0 ? xEndL : xEndR;
    const pos = new Float32Array([
      x0, yHallBot, -0.02,
      x1, yHallBot, -hallWallLen,
      x0, yHallTop, -0.02,
      x1, yHallTop, -hallWallLen,
    ]);
    const uvs = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    g.computeVertexNormals();
    hallwayGroup.add(new THREE.Mesh(g, vestWallMat));
  });

  // 3. 100% Solid Opaque Coffered Cedar & Warm Cove Hallway Ceiling (z = 0 -> -7.2m)
  const hallCeil = new THREE.Mesh(
    new THREE.PlaneGeometry(xEndR - xEndL + 0.12, hallWallLen, 1, 1),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: vestibuleUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uStoneCol, uFoyerCol;
        varying vec2 vUv;
        ${GLSL_COMMON}
        void main() {
          float grain = stoneMicroGrain(vUv * vec2(2.0, 3.0));
          float beamRib = exp(-pow((fract(vUv.y * 3.0) - 0.5) / 0.08, 2.0));
          float coveEdge = smoothstep(0.35, 0.49, abs(vUv.x - 0.5));
          float pendantGlow = exp(-pow((vUv.x - 0.5) * 3.0, 2.0)) * exp(-pow((vUv.y - 0.36) * 3.2, 2.0));

          vec3 plaster = mix(uStoneCol * 0.84, vec3(0.82, 0.76, 0.67), 0.45);
          vec3 cedar   = vec3(0.38, 0.25, 0.16);
          vec3 col = mix(plaster, cedar, beamRib * 0.72) * (0.95 + grain * 0.05);
          col += uFoyerCol * (coveEdge * 0.32 + pendantGlow * 0.34);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  hallCeil.rotation.x = Math.PI / 2;
  hallCeil.position.set(doorM, yHallTop, -hallWallLen * 0.5);
  hallwayGroup.add(hallCeil);

  // 4. Solid 3D Honed-Limestone Portal Piers & Cedar Architrave Lintel at z = -7.2m (frames the Great Salon!)
  const pierMat = new THREE.ShaderMaterial({
    uniforms: vestibuleUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uStoneCol, uFoyerCol, uSkyRefl;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      ${GLSL_COMMON}
      void main() {
        vec3 N = normalize(vWorldNormal);
        float g = stoneMicroGrain(vUv * vec2(1.4, 2.2));
        vec3 base = mix(uStoneCol * 0.92, vec3(0.84, 0.78, 0.69), 0.50) * (0.94 + g * 0.06);
        float salonBounce = max(0.0, -N.z) * 0.12 + max(0.0, abs(N.x)) * 0.08;
        base += uSkyRefl * salonBounce + uFoyerCol * max(0.0, N.z) * 0.10;
        gl_FragColor = vec4(base, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const pierW = 0.62;
  const pierDepth = 0.34;
  [-1, 1].forEach((s) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, hallH + 0.4, pierDepth), pierMat);
    pier.position.set(s < 0 ? xEndL - pierW * 0.46 : xEndR + pierW * 0.46, (yHallBot + yHallTop) * 0.5 + 0.15, -hallWallLen);
    hallwayGroup.add(pier);
  });
  const architraveH = 0.42;
  const architrave = new THREE.Mesh(new THREE.BoxGeometry((xEndR - xEndL) + pierW * 2.0, architraveH, pierDepth), pierMat);
  architrave.position.set(doorM, yHallTop + architraveH * 0.45, -hallWallLen);
  hallwayGroup.add(architrave);

  // 5. Gentle Interior Eye-Adaptation Veil (clears smoothly as doors swing open, long before crossing z = 0)
  const foyerVeil = new THREE.Mesh(
    new THREE.PlaneGeometry(openW * 1.15, leafH * 1.08),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: vestibuleUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFoyerCol;
        uniform float uClear, uOpen;
        varying vec2 vUv;
        void main() {
          float radial = smoothstep(0.75, 0.0, length((vUv - vec2(0.5, 0.55)) * vec2(1.0, 0.85)));
          float alpha = (1.0 - uClear) * (0.26 + 0.16 * radial) * smoothstep(0.0, 0.08, uOpen);
          vec3 col = uFoyerCol * (0.76 + 0.24 * vUv.y);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  foyerVeil.renderOrder = 3;
  foyerVeil.position.set(doorM, doorMidY, -0.38);
  hallwayGroup.add(foyerVeil);

  /* ==================================================================
     STAGE 2: Double-Height Great Salon (z = -16.5)
     True coaxial terrace cutout + 3D espresso-bronze terrace portal jambs
     so Stage 3's live Infinity Pool & Sea are visible in true 3D depth
     right through the sliding Fresnel-glass doors (zero ghosting!)
     ================================================================== */
  const stage2Group = new THREE.Group();
  stage2Group.position.set(doorM, CFG.s2Y, Z2);
  scene.add(stage2Group);

  const tL = uvToX(CFG.terrUL), tR = uvToX(CFG.terrUR);
  const tB = uvToY(CFG.terrVB), tT = uvToY(CFG.terrVT);
  const tOpenW = tR - tL;
  const tLeafW = tOpenW * 0.5;
  const tLeafH = tT - tB;
  const tMidX = (tL + tR) * 0.5;
  const tMidY = (tB + tT) * 0.5;
  const [swL, swR, swB, swT] = CFG.salonWallBox;

  const s2Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uTime: { value: 0 }, uPassFade: { value: 1.0 },
    uSunBloom: { value: 0.0 },
    uGlintCol: { value: new THREE.Color(MODES.golden.glint) },
    uSkyRefl: { value: new THREE.Color(MODES.golden.skyRefl) },
    uMouse: { value: new THREE.Vector2(0, 0) },
  };

  const s2Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(CFG.W, CFG.H, 88, 56),
    new THREE.ShaderMaterial({
      uniforms: s2Uniforms,
      transparent: true,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          float dx = max(max(${swL.toFixed(3)} - uv.x, uv.x - ${swR.toFixed(3)}), 0.0);
          float dy = max(max(${swB.toFixed(3)} - uv.y, uv.y - ${swT.toFixed(3)}), 0.0);
          float away = smoothstep(0.0, 0.075, length(vec2(dx * 1.4, dy)));

          float floorRelief = pow(max(0.0, (${CFG.terrVB.toFixed(4)} - uv.y) / ${CFG.terrVB.toFixed(4)}), 1.38) * 3.8;
          float sideWalls   = pow(smoothstep(0.22, 0.50, abs(uv.x - 0.5)), 1.35) * 2.4;
          p.z += (floorRelief + sideWalls) * away;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uTime, uPassFade, uSunBloom;
        uniform vec3 uGlintCol, uSkyRefl;
        uniform vec2 uMouse;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        ${GLSL_COMMON}

        void main() {
          // Clean physical cutout of the central terrace doorway — Stage 3 infinity pool & sea live directly behind!
          float inTerrX = step(${CFG.terrUL.toFixed(4)}, vUv.x) * step(vUv.x, ${CFG.terrUR.toFixed(4)});
          float inTerrY = step(${CFG.terrVB.toFixed(4)}, vUv.y) * step(vUv.y, ${CFG.terrVT.toFixed(4)});
          if (inTerrX * inTerrY > 0.5) discard;

          vec3 colA = texture2D(uTexA, clamp(vUv, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(uTexB, clamp(vUv, 0.001, 0.999)).rgb;
          vec3 col = mix(colA, colB, uMorph);

          // Tactile honed-limestone micro-grain as camera glides across the Great Salon floor
          float camDist = length(cameraPosition - vWorldPos);
          float floorMask = smoothstep(${CFG.terrVB.toFixed(3)}, ${(CFG.terrVB - 0.06).toFixed(3)}, vUv.y);
          float closeBoost = smoothstep(16.0, 3.0, camDist) * floorMask;
          if (closeBoost > 0.01) {
            col *= 1.0 + stoneMicroGrain(vUv * vec2(1.1, 1.3)) * 0.05 * closeBoost;
          }

          // Warm coastal sunlight bloom spilling onto the limestone aisle as the 3D glass terrace doors part
          float aisle = smoothstep(0.0, 0.36, ${CFG.terrVB.toFixed(3)} - vUv.y) * exp(-pow((vUv.x - 0.5) / 0.15, 2.0));
          col += mix(uGlintCol, uSkyRefl, 0.5) * aisle * (0.03 + 0.065 * uSunBloom);

          gl_FragColor = vec4(col, uPassFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage2Group.add(s2Mesh);

  // 3D Dark Espresso-Bronze Terrace Portal Jambs, Head Bar & Flush Limestone Sill (matches Stage 2 mullions!)
  const tJambMat = new THREE.ShaderMaterial({
    uniforms: {
      uDoorBase: doorUniforms.uDoorBase,
      uSkyRefl: s2Uniforms.uSkyRefl,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDoorBase, uSkyRefl;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        vec3 col = uDoorBase * 0.68 + uSkyRefl * (0.03 + 0.07 * fres);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const tFrameDepth = 0.26;
  const tJambW = 0.044;
  [-1, 1].forEach((s) => {
    const tj = new THREE.Mesh(new THREE.BoxGeometry(tJambW, tLeafH + tJambW * 1.4, tFrameDepth), tJambMat);
    tj.position.set(s < 0 ? tL - tJambW * 0.36 : tR + tJambW * 0.36, tMidY, -tFrameDepth * 0.42);
    stage2Group.add(tj);
  });
  const tHead = new THREE.Mesh(new THREE.BoxGeometry(tOpenW + tJambW * 1.8, tJambW, tFrameDepth), tJambMat);
  tHead.position.set(tMidX, tT + tJambW * 0.36, -tFrameDepth * 0.42);
  stage2Group.add(tHead);

  const tSill = new THREE.Mesh(new THREE.BoxGeometry(tOpenW + tJambW * 1.8, 0.024, tFrameDepth + 0.08), sillMat);
  tSill.position.set(tMidX, tB - 0.008, -tFrameDepth * 0.40);
  stage2Group.add(tSill);

  // True Pocket-Mullion 3D Fresnel-Glass Sliding Terrace Doors
  const sliderGlassUniforms = {
    uSkyRefl: { value: new THREE.Color(MODES.golden.skyRefl) },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uSlideFade: { value: 1.0 },
  };
  const sliderGlassMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: sliderGlassUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vWorldX;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldX = wp.x;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSkyRefl;
      uniform vec2 uMouse;
      uniform float uSlideFade;
      varying vec2 vUv;
      varying float vWorldX;
      void main() {
        if (vWorldX < ${(doorM + tL).toFixed(4)} || vWorldX > ${(doorM + tR).toFixed(4)}) discard;
        float borderX = step(vUv.x, 0.018) + step(0.982, vUv.x);
        float borderY = step(vUv.y, 0.010) + step(0.990, vUv.y);
        float frame = clamp(borderX + borderY, 0.0, 1.0);
        float sheen = smoothstep(0.52, 0.98, sin((vUv.x * 1.4 + vUv.y * 0.9 - uMouse.x * 0.12) * 5.0));
        vec3 glassCol = uSkyRefl * (0.48 + 0.52 * sheen);
        vec3 frameCol = vec3(0.11, 0.082, 0.065) + uSkyRefl * 0.05;
        vec3 col = mix(glassCol, frameCol, frame);
        float alpha = mix(0.055 + sheen * 0.075, 0.94, frame) * uSlideFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  function makeTerraceSlider(side) {
    const g = new THREE.Group();
    const cx = side < 0 ? tL + tLeafW * 0.5 : tR - tLeafW * 0.5;
    const cy = (tB + tT) * 0.5;
    g.position.set(cx, cy, 0.025);
    g.userData.closedX = cx;
    g.userData.openX = cx + side * (tLeafW * 0.98);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(tLeafW, tLeafH), sliderGlassMat);
    g.add(glass);

    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, tLeafH * 0.22, 14), brassMat);
    pull.position.set(side < 0 ? tLeafW * 0.5 - 0.065 : -tLeafW * 0.5 + 0.065, -0.08, 0.02);
    g.add(pull);

    stage2Group.add(g);
    return g;
  }

  const leftSlider = makeTerraceSlider(-1);
  const rightSlider = makeTerraceSlider(1);

  /* ==================================================================
     STAGE 3: Cliffside Infinity Pool & Mediterranean Horizon (z = -33.5)
     ================================================================== */
  const stage3Group = new THREE.Group();
  stage3Group.position.set(doorM, CFG.s3Y, CFG.z3);
  scene.add(stage3Group);

  const s3Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uTime: { value: 0 },
    uSkyRefl: { value: new THREE.Color(MODES.golden.skyRefl) },
    uCaustic: { value: new THREE.Color(MODES.golden.caustic) },
    uGlintCol: { value: new THREE.Color(MODES.golden.glint) },
    uGlintInt: { value: MODES.golden.glintInt },
    uBreeze: { value: reduceMotion ? 0.0 : 1.0 },
  };

  const s3Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(CFG.W * 1.08, CFG.H * 1.08, 88, 56),
    new THREE.ShaderMaterial({
      uniforms: s3Uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          float deckRamp = pow(max(0.0, (${CFG.poolTop3.toFixed(3)} - uv.y) / ${CFG.poolTop3.toFixed(3)}), 1.40) * 3.8;
          float loggia = pow(smoothstep(0.36, 0.50, abs(uv.x - 0.5)), 1.35) * 2.0 * smoothstep(0.82, 0.62, uv.y);
          p.z += deckRamp + loggia;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uTime, uGlintInt, uBreeze;
        uniform vec3 uSkyRefl, uCaustic, uGlintCol;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        ${GLSL_COMMON}

        float poolMask(vec2 uv) {
          float inY = smoothstep(${CFG.poolTop3.toFixed(3)}, ${(CFG.poolTop3 - 0.026).toFixed(3)}, uv.y);
          float t = clamp(uv.y / ${CFG.poolTop3.toFixed(3)}, 0.0, 1.0);
          float leftEdge  = mix(${CFG.poolL3[0].toFixed(3)}, ${CFG.poolL3[1].toFixed(3)}, t);
          float rightEdge = mix(${CFG.poolR3[0].toFixed(3)}, ${CFG.poolR3[1].toFixed(3)}, t);
          return inY * smoothstep(leftEdge, leftEdge + 0.034, uv.x) * smoothstep(rightEdge, rightEdge - 0.034, uv.x);
        }

        float seaMask(vec2 uv) {
          return smoothstep(0.388, 0.405, uv.x) * smoothstep(0.612, 0.595, uv.x)
               * smoothstep(${CFG.poolTop3.toFixed(3)}, ${(CFG.poolTop3 + 0.014).toFixed(3)}, uv.y)
               * smoothstep(${CFG.seaTop3.toFixed(3)}, ${(CFG.seaTop3 - 0.014).toFixed(3)}, uv.y);
        }

        void main() {
          vec2 uv = vUv;

          float clouds = smoothstep(0.56, 0.72, uv.y) * smoothstep(0.14, 0.22, uv.x) * smoothstep(0.86, 0.78, uv.x);
          uv.x += clouds * sin(uTime * 0.038) * 0.0028 * uBreeze;

          float pMask = poolMask(vUv);
          float sMask = seaMask(vUv);
          vec2 pGrad = vec2(0.0);
          vec2 sGrad = vec2(0.0);

          if (pMask > 0.001) {
            float pScaleY = mix(42.0, 160.0, clamp(vUv.y / ${CFG.poolTop3.toFixed(3)}, 0.0, 1.0));
            pGrad = waveGrad(vec2(vUv.x * 34.0, vUv.y * pScaleY), uTime * 1.06);
            uv += pGrad * vec2(0.0024, 0.0016) * pMask;
          }
          if (sMask > 0.001) {
            sGrad = waveGrad(vec2(vUv.x * 64.0, vUv.y * 280.0), uTime * 0.92);
            uv += sGrad * vec2(0.0010, 0.0005) * sMask;
          }

          vec3 colA = texture2D(uTexA, clamp(uv, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(uTexB, clamp(uv, 0.001, 0.999)).rgb;
          vec3 col = mix(colA, colB, uMorph);

          if (pMask > 0.001) {
            vec3 N = normalize(vec3(pGrad * 0.25, 1.0));
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fres = pow(1.0 - max(dot(N, V), 0.0), 3.4);
            float c1 = sin(vUv.x * 56.0 + pGrad.x * 2.4 + uTime * 1.1) * cos(vUv.y * 72.0 + pGrad.y * 2.4 - uTime * 0.9);
            float caustic = pow(max(0.0, c1), 3.0) * smoothstep(0.36, 0.04, vUv.y);
            col += uCaustic * caustic * 0.05 * pMask;
            col += uSkyRefl * fres * 0.07 * pMask;

            float weir = exp(-pow((vUv.y - ${(CFG.poolTop3 - 0.004).toFixed(3)}) / 0.005, 2.0))
                       * smoothstep(0.39, 0.41, vUv.x) * smoothstep(0.61, 0.59, vUv.x);
            col += uGlintCol * weir * (0.65 + 0.35 * sin(vUv.x * 90.0 - uTime * 2.5)) * (uGlintInt * 1.25);
          }

          if (sMask > 0.001) {
            float seaGlint = smoothstep(0.38, 0.92, sGrad.x * 0.65 + sGrad.y * 0.55);
            col += uGlintCol * seaGlint * uGlintInt * 1.1 * sMask;
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage3Group.add(s3Mesh);

  /* ==================================================================
     Floating Sunlit Dust Motes
     ================================================================== */
  const MOTE_COUNT = CFG.portrait ? 48 : 110;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const motePhase = new Float32Array(MOTE_COUNT);
  const moteSize = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3]     = (Math.random() - 0.5) * (CFG.portrait ? 10 : 18);
    motePos[i * 3 + 1] = -3.2 + Math.random() * 6.8;
    motePos[i * 3 + 2] = 18 - Math.random() * 48;
    motePhase[i] = Math.random() * Math.PI * 2;
    moteSize[i] = 0.65 + Math.random() * 1.4;
  }
  const moteGeo = new THREE.BufferGeometry();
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
          p.x += sin(uTime * 0.20 + aPhase) * 0.40;
          p.y += cos(uTime * 0.26 + aPhase * 1.4) * 0.30;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float distFade = smoothstep(0.8, 3.2, -mv.z) * (1.0 - smoothstep(14.0, 26.0, -mv.z));
          vAlpha = distFade * (0.20 + 0.80 * (0.5 + 0.5 * sin(uTime * 1.15 + aPhase * 2.3)));
          gl_PointSize = aSize * uPR * (6.0 / max(-mv.z, 1.4));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor, a * a * vAlpha * 0.34);
        }
      `,
    })
  );
  scene.add(motes);

  /* ==================================================================
     Pointer Interaction & Seamless Mood Relighting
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
      if (smoothScroll < 0.14 && smoothPost < 0.01) {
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

  let currentKey = 'golden';
  let targetKey = 'golden';
  let morph = 1;
  let morphStart = 0;
  const MORPH_MS = 1500;

  const fromMote = new THREE.Color(MODES.golden.mote), toMote = new THREE.Color(MODES.golden.mote);
  const fromGlint = new THREE.Color(MODES.golden.glint), toGlint = new THREE.Color(MODES.golden.glint);
  const fromSkyRefl = new THREE.Color(MODES.golden.skyRefl), toSkyRefl = new THREE.Color(MODES.golden.skyRefl);
  const fromCaustic = new THREE.Color(MODES.golden.caustic), toCaustic = new THREE.Color(MODES.golden.caustic);
  const fromFoyer = new THREE.Color(MODES.golden.foyerCol), toFoyer = new THREE.Color(MODES.golden.foyerCol);
  const fromStone = new THREE.Color(MODES.golden.stoneCol), toStone = new THREE.Color(MODES.golden.stoneCol);
  const fromDoorBase = new THREE.Color(MODES.golden.doorBase), toDoorBase = new THREE.Color(MODES.golden.doorBase);
  const fromDoorPanel = new THREE.Color(MODES.golden.doorPanel), toDoorPanel = new THREE.Color(MODES.golden.doorPanel);
  const fromBrassHi = new THREE.Color(MODES.golden.brassHi), toBrassHi = new THREE.Color(MODES.golden.brassHi);
  const fromBrassMid = new THREE.Color(MODES.golden.brassMid), toBrassMid = new THREE.Color(MODES.golden.brassMid);
  const fromBrassLo = new THREE.Color(MODES.golden.brassLo), toBrassLo = new THREE.Color(MODES.golden.brassLo);
  let fromGlintInt = MODES.golden.glintInt, toGlintInt = MODES.golden.glintInt;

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
    const M = MODES[name];

    s1Uniforms.uTexA.value = cur.s1; s1Uniforms.uTexB.value = nxt.s1; s1Uniforms.uMorph.value = 0;
    s2Uniforms.uTexA.value = cur.s2; s2Uniforms.uTexB.value = nxt.s2; s2Uniforms.uMorph.value = 0;
    s3Uniforms.uTexA.value = cur.s3; s3Uniforms.uTexB.value = nxt.s3; s3Uniforms.uMorph.value = 0;

    currentKey = targetKey;
    targetKey = name;
    morph = 0;
    morphStart = performance.now();

    fromMote.copy(moteUniforms.uColor.value); toMote.set(M.mote);
    fromGlint.copy(s1Uniforms.uGlintCol.value); toGlint.set(M.glint);
    fromSkyRefl.copy(s1Uniforms.uSkyRefl.value); toSkyRefl.set(M.skyRefl);
    fromCaustic.copy(s3Uniforms.uCaustic.value); toCaustic.set(M.caustic);
    fromFoyer.copy(vestibuleUniforms.uFoyerCol.value); toFoyer.set(M.foyerCol);
    fromStone.copy(vestibuleUniforms.uStoneCol.value); toStone.set(M.stoneCol);
    fromDoorBase.copy(doorUniforms.uDoorBase.value); toDoorBase.set(M.doorBase);
    fromDoorPanel.copy(doorUniforms.uDoorPanel.value); toDoorPanel.set(M.doorPanel);
    fromBrassHi.copy(brassUniforms.uHi.value); toBrassHi.set(M.brassHi);
    fromBrassMid.copy(brassUniforms.uMid.value); toBrassMid.set(M.brassMid);
    fromBrassLo.copy(brassUniforms.uLo.value); toBrassLo.set(M.brassLo);
    fromGlintInt = s1Uniforms.uGlintInt.value; toGlintInt = M.glintInt;
  }

  /* ==================================================================
     Resize & Render Loop
     ================================================================== */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    moteUniforms.uPR.value = renderer.getPixelRatio();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (visible = !document.hidden));

  // Progressive Stage-1-first boot: reveal Courtyard immediately (~3x faster first paint) while Salon & Terrace stream behind closed doors
  (async () => {
    const set = CFG.portrait ? MODES.golden.mob : MODES.golden.desk;
    const s1 = await loadOne(set.s1);
    s1Uniforms.uTexA.value = s1;
    s1Uniforms.uTexB.value = s1;
    if (!readyFired) {
      readyFired = true;
      onReady && onReady();
    }
    const [s2, s3] = await Promise.all([loadOne(set.s2), loadOne(set.s3)]);
    texCache.golden = { s1, s2, s3, loaded: true };
    if (targetKey === 'golden') {
      s2Uniforms.uTexA.value = s2; s2Uniforms.uTexB.value = s2;
      s3Uniforms.uTexA.value = s3; s3Uniforms.uTexB.value = s3;
    }
    loadMode('dusk');
    loadMode('night');
  })();

  // Fritsch-Carlson Monotone Cubic Hermite Spline: 100% C1-continuous, strictly kink-free & zero mid-walk stops!
  function makeSpline(xs, ys, startSlopeScale = 1, endSlopeZero = false) {
    const n = xs.length;
    const d = new Array(n - 1);
    const m = new Array(n);
    for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    m[0] = d[0] * startSlopeScale;
    for (let i = 1; i < n - 1; i++) {
      m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) * 0.5;
    }
    m[n - 1] = endSlopeZero ? 0 : d[n - 2];
    for (let i = 0; i < n - 1; i++) {
      if (Math.abs(d[i]) < 1e-6) {
        m[i] = 0;
        m[i + 1] = 0;
      } else {
        const a = m[i] / d[i];
        const b = m[i + 1] / d[i];
        const h = Math.hypot(a, b);
        if (h > 3) {
          const s = 3 / h;
          m[i] = s * a * d[i];
          m[i + 1] = s * b * d[i];
        }
      }
    }
    return (xRaw) => {
      const x = THREE.MathUtils.clamp(xRaw, xs[0], xs[n - 1]);
      let i = 0;
      while (i < n - 2 && x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i];
      const t = (x - xs[i]) / h;
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        (2 * t3 - 3 * t2 + 1) * ys[i] +
        (t3 - 2 * t2 + t) * h * m[i] +
        (-2 * t3 + 3 * t2) * ys[i + 1] +
        (t3 - t2) * h * m[i + 1]
      );
    };
  }

  // Coaxial Steadicam waypoints: Courtyard (0.0) -> Front Door (0.28) -> Hallway Exit (0.48) -> Salon (0.68) -> Terrace Door (0.80) -> Pool Deck (1.0)
  const sampleCameraZ = makeSpline(
    [0.00, 0.28, 0.48, 0.68, 0.80, 1.00],
    CFG.portrait
      ? [CFG.zStart, 0.0, -7.4, -13.6, -16.8, CFG.zEnd]
      : [CFG.zStart, 0.0, -7.8, -14.0, -16.8, CFG.zEnd],
    0.45,
    true
  );

  const sampleCameraY = makeSpline(
    [0.00, 0.28, 0.48, 0.68, 0.80, 1.00],
    CFG.portrait
      ? [-0.15, 0.16, 0.04, -0.16, -0.29, -0.35]
      : [-0.44, -0.88, -0.92, -0.96, -1.02, -1.06],
    0.5,
    true
  );

  let prevNow = performance.now();
  let elapsed = 0;
  let prevBaseZ = CFG.zStart;
  let stepAmp = 0;

  function tick() {
    requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min((now - prevNow) * 0.001, 0.05);
    prevNow = now;
    if (!visible || !s1Uniforms.uTexA.value) return;
    elapsed += dt;
    const t = elapsed;

    if (morph < 1) {
      morph = Math.min((now - morphStart) / MORPH_MS, 1);
      const k = easeInOut(morph);
      s1Uniforms.uMorph.value = k;
      s2Uniforms.uMorph.value = k;
      s3Uniforms.uMorph.value = k;

      moteUniforms.uColor.value.copy(fromMote).lerp(toMote, k);
      s1Uniforms.uGlintCol.value.copy(fromGlint).lerp(toGlint, k);
      s2Uniforms.uGlintCol.value.copy(s1Uniforms.uGlintCol.value);
      s3Uniforms.uGlintCol.value.copy(s1Uniforms.uGlintCol.value);

      s1Uniforms.uSkyRefl.value.copy(fromSkyRefl).lerp(toSkyRefl, k);
      s2Uniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);
      s3Uniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);
      vestibuleUniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);
      sliderGlassUniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);

      s3Uniforms.uCaustic.value.copy(fromCaustic).lerp(toCaustic, k);
      vestibuleUniforms.uFoyerCol.value.copy(fromFoyer).lerp(toFoyer, k);
      doorUniforms.uFoyerCol.value.copy(vestibuleUniforms.uFoyerCol.value);
      vestibuleUniforms.uStoneCol.value.copy(fromStone).lerp(toStone, k);
      doorUniforms.uStoneCol.value.copy(vestibuleUniforms.uStoneCol.value);

      doorUniforms.uDoorBase.value.copy(fromDoorBase).lerp(toDoorBase, k);
      doorUniforms.uDoorPanel.value.copy(fromDoorPanel).lerp(toDoorPanel, k);

      brassUniforms.uHi.value.copy(fromBrassHi).lerp(toBrassHi, k);
      brassUniforms.uMid.value.copy(fromBrassMid).lerp(toBrassMid, k);
      doorUniforms.uBrassInlay.value.copy(brassUniforms.uMid.value);
      brassUniforms.uLo.value.copy(fromBrassLo).lerp(toBrassLo, k);

      const gi = fromGlintInt + (toGlintInt - fromGlintInt) * k;
      s1Uniforms.uGlintInt.value = gi;
      s3Uniforms.uGlintInt.value = gi;
    }

    // Silky continuous scroll tracking (zero discontinuous jumps or double-damping lag!)
    const targetP = (rig.post || 0) > 0.002 ? 1.0 : rig.scroll;
    smoothScroll += (targetP - smoothScroll) * (1 - Math.exp(-9.5 * dt));
    smoothPost += ((rig.post || 0) - smoothPost) * (1 - Math.exp(-7.5 * dt));
    const p = smoothScroll;

    const idleX = reduceMotion ? 0 : Math.sin(t * 0.32) * 0.048;
    const idleY = reduceMotion ? 0 : Math.cos(t * 0.24) * 0.034;
    mouseLerp.x += (mouse.x + idleX - mouseLerp.x) * (1 - Math.exp(-6.5 * dt));
    mouseLerp.y += (mouse.y + idleY - mouseLerp.y) * (1 - Math.exp(-6.5 * dt));

    s1Uniforms.uMouse.value.copy(mouseLerp);
    doorUniforms.uMouse.value.copy(mouseLerp);
    s2Uniforms.uMouse.value.copy(mouseLerp);
    sliderGlassUniforms.uMouse.value.copy(mouseLerp);

    // 1. Swing 3D Oiled-Bronze Double Doors fully open ahead of arrival (p = 0.02 -> 0.22, well before threshold at p = 0.28)
    doorHoverAmt += ((doorHovered ? 1 : 0) - doorHoverAmt) * (1 - Math.exp(-7.0 * dt));
    const scrollDoorOpen = easeInOut(THREE.MathUtils.clamp((p - 0.02) / 0.20, 0, 1));
    const doorOpen = Math.max(scrollDoorOpen, doorHoverAmt * 0.20);
    const maxAngle = Math.PI * 0.49;
    leftDoorPivot.rotation.y = doorOpen * maxAngle;
    rightDoorPivot.rotation.y = -doorOpen * maxAngle;
    doorUniforms.uOpen.value = doorOpen;
    vestibuleUniforms.uOpen.value = doorOpen;
    vestibuleUniforms.uClear.value = smooth01(p, 0.05, 0.19);

    // 2. Slide Stage 2 3D Pocket-Mullion Glass Doors smoothly apart as camera glides from Hallway into Salon (p = 0.36 -> 0.64)
    const terraceOpen = easeInOut(THREE.MathUtils.clamp((p - 0.36) / 0.28, 0, 1));
    leftSlider.position.x = THREE.MathUtils.lerp(leftSlider.userData.closedX, leftSlider.userData.openX, terraceOpen);
    rightSlider.position.x = THREE.MathUtils.lerp(rightSlider.userData.closedX, rightSlider.userData.openX, terraceOpen);
    sliderGlassUniforms.uSlideFade.value = 1 - smooth01(p, 0.54, 0.65);
    s2Uniforms.uSunBloom.value = terraceOpen;

    // 3. Continuous Steadicam Trajectory + Subtle Organic Footstep Cadence + Dynamic Salon FOV Breathing
    const introK = easeInOut(rig.intro);
    const baseZ = sampleCameraZ(p) - smoothPost * (CFG.portrait ? 0.55 : 1.25) + (1 - introK) * 3.6;
    const speed = Math.min(Math.abs(baseZ - prevBaseZ) / Math.max(dt, 0.001), 18) / 18;
    prevBaseZ = baseZ;
    stepAmp += ((reduceMotion ? 0 : speed) - stepAmp) * (1 - Math.exp(-8.0 * dt));
    const walkBobY = Math.sin(baseZ * 1.85) * 0.014 * stepAmp;
    const walkBobX = Math.cos(baseZ * 0.925) * 0.008 * stepAmp;

    // Subtle +2.0 deg lens breadth inside the double-height Great Salon so space opens up naturally
    const salonBell = Math.sin(smooth01(p, 0.22, 0.86) * Math.PI);
    const targetFov = CFG.fov + salonBell * 2.0 - smooth01(p, 0.85, 1.0) * 0.4;
    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    const postDriftX = Math.sin(smoothPost * Math.PI * 1.5) * (CFG.portrait ? 0.12 : 0.20);
    const baseY = sampleCameraY(p) + walkBobY + smoothPost * 0.08;

    // Center camera gently when passing close to either doorway jamb so you never clip a frame
    const nearDoor1 = 1 - 0.82 * Math.exp(-Math.pow((baseZ - 0.3) / 2.0, 2));
    const nearDoor2 = 1 - 0.78 * Math.exp(-Math.pow((baseZ - (Z2 + 0.3)) / 2.2, 2));
    const swayScale = nearDoor1 * nearDoor2 * (CFG.portrait ? 0.35 : 1.0);

    camera.position.set(
      doorM + postDriftX + walkBobX + mouseLerp.x * 0.62 * swayScale,
      baseY + mouseLerp.y * 0.30 * swayScale + (1 - introK) * 0.42,
      baseZ
    );

    camera.lookAt(
      doorM + postDriftX * 0.5 + mouseLerp.x * 0.82 * swayScale,
      baseY - 0.055 + mouseLerp.y * 0.42 * swayScale,
      baseZ - 11.5
    );

    // 4. Zero-Ghost Physical Portal Culling (planes stay 100% solid until doorway surround is already outside viewport!)
    s1Uniforms.uPassFade.value = smooth01(baseZ, 0.08, 0.85);
    stage1Group.visible = baseZ > -0.25;

    hallwayGroup.visible = (doorOpen > 0.004 || baseZ < 1.5) && baseZ > -9.4;

    s2Uniforms.uPassFade.value = smooth01(baseZ, Z2 + 0.08, Z2 + 0.85);
    stage2Group.visible = (doorOpen > 0.004 || baseZ < 1.5) && baseZ > Z2 - 0.25;

    // Stage 3 Sea Terrace is continuously visible down the central sightline as soon as the front doors crack open!
    stage3Group.visible = doorOpen > 0.004 || baseZ < 1.5;

    s1Uniforms.uTime.value = t;
    s2Uniforms.uTime.value = t;
    s3Uniforms.uTime.value = t;
    moteUniforms.uTime.value = t;

    renderer.render(scene, camera);

    if (onFrame) {
      onFrame(p, doorHovered, smoothPost);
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
