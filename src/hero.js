/**
 * Insider Villas — Hyper-Realistic 3D Architectural Walkthrough Hero
 *
 * Coaxial 3-stage Three.js architectural portal & depth-relief system:
 *   Stage 1 (z =   0.0): Symmetrical Mallorcan Courtyard & Grand Entrance
 *     - Tailored 3D courtyard depth relief (forecourt walkway, U-shaped limestone wings, cedar eaves)
 *     - Exact-UV texture-mapped 3D solid-bronze double doors (seamless pixel match + 8.5cm 3D slab depth + dynamic brushed-bronze specular)
 *     - Analytic metallic-reflection 3D champagne-brass pull hardware
 *     - Preserved double-height crystal chandelier & warm amber sidelights with living glass reflections
 *     - 3D honed-travertine foyer vestibule bridging into the Great Salon
 *     - Exact-coping Fresnel normal-mapped courtyard reflecting pools & gentle Mediterranean olive-breeze sway
 *   Stage 2 (z = -16.5): Double-Height Great Salon
 *     - 3D wrap-around room relief (sofas, rugs, exposed timber trusses, mezzanine railings)
 *     - 3D Fresnel-glass & brushed-bronze pocket-sliding terrace doors that part smoothly on scroll
 *     - Seamless optical cross-dissolve into Stage 3 as the camera steps across the terrace threshold
 *   Stage 3 (z = -33.5): Cliffside Infinity Pool & Mediterranean Horizon (Persistent Full-Page Backdrop)
 *     - Multi-plane 3D terrace relief (loungers, stone loggias, olive trees vs deep sea horizon)
 *     - Dual-octave wave-normal infinity pool with Schlick-Fresnel sky reflections, underwater caustics & infinity-edge weir shimmer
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
    mote: '#ffe3ad', skyRefl: '#ffd89c', waterDeep: '#134b54', caustic: '#7ce8ea',
    glint: '#ffe0a6', glintInt: 0.14,
    foyerCol: '#e89d4c', stoneCol: '#ba8f6a', brassHi: '#f8d794', brassMid: '#be8b3d', brassLo: '#4a2f10',
  },
  dusk: {
    s1: 'images/s1-dusk.webp', s2: 'images/s2-dusk.webp', s3: 'images/s3-dusk.webp',
    mote: '#ffc0a4', skyRefl: '#e39ec9', waterDeep: '#16384d', caustic: '#6ec3df',
    glint: '#f0a8cf', glintInt: 0.10,
    foyerCol: '#de8e48', stoneCol: '#8a685b', brassHi: '#f5cfa0', brassMid: '#b58045', brassLo: '#3f2715',
  },
  night: {
    s1: 'images/s1-night.webp', s2: 'images/s2-night.webp', s3: 'images/s3-night.webp',
    mote: '#ffd89c', skyRefl: '#6f8ec2', waterDeep: '#0b2d3d', caustic: '#5fd4e8',
    glint: '#a8e6ff', glintInt: 0.05,
    foyerCol: '#e59a45', stoneCol: '#574133', brassHi: '#f7d58c', brassMid: '#b08036', brassLo: '#33200d',
  },
};

const uvToX = (u) => (u - 0.5) * STAGE_W;
const uvToY = (v) => (v - 0.5) * STAGE_H;

/* Shared GLSL helper functions: organic 2D wave & subtle micro-contrast */
const GLSL_COMMON = /* glsl */ `
  vec2 waveGrad(vec2 p, float t) {
    float w1 = sin(p.y * 1.0 - t * 1.35 + sin(p.x * 0.65 + t * 0.55) * 1.4);
    float w2 = cos(p.x * 1.25 + t * 0.95 - p.y * 0.55 + cos(p.y * 0.8 - t * 0.7) * 1.1);
    float w3 = sin((p.x + p.y * 0.7) * 2.1 - t * 1.8);
    return vec2(w1 * 0.55 + w3 * 0.25, w2 * 0.55 - w3 * 0.25);
  }
`;

export function createHero(canvas, { onReady, onEnterClick, onFrame } = {}) {
  const isMobile = () => window.matchMedia('(max-width: 820px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile(),
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.01;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isMobile() ? 54 : 48, 1, 0.08, 95);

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
    const [s1, s2, s3] = await Promise.all([
      loadOne(MODES[mode].s1),
      loadOne(MODES[mode].s2),
      loadOne(MODES[mode].s3),
    ]);
    texCache[mode] = { s1, s2, s3, loaded: true };
    return texCache[mode];
  }

  /* ==================================================================
     Analytic Studio-Environment Champagne Brass Shader (for 3D Hardware)
     Never renders black — computes realistic sky/horizon/travertine metallic sheen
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
        // Analytic architectural environment lookup (warm travertine below, bright horizon band, soft sky above)
        float horizon = exp(-pow(R.y * 3.2, 2.0));
        vec3 env = mix(uLo, uMid, smoothstep(-0.7, 0.35, R.y));
        env = mix(env, uHi, horizon * 0.72);
        // Crisp anisotropic brushed specular + Fresnel rim
        vec3 H = normalize(uLightDir + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 col = env + uHi * (spec * 0.85 + fres * 0.28);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  /* ==================================================================
     STAGE 1: Symmetrical Mallorcan Courtyard & Grand Entrance (z = 0)
     Sub-pixel measured double-door UVs on 1376x768 plates:
       Left leaf:  u [0.4702, 0.5000], uvY [0.3659, 0.5380]
       Right leaf: u [0.5000, 0.5298], uvY [0.3659, 0.5380]
     ================================================================== */
  const stage1Group = new THREE.Group();
  stage1Group.position.set(0, 0, Z1);
  scene.add(stage1Group);

  const DOOR_U_L = 0.4702;
  const DOOR_U_M = 0.5000;
  const DOOR_U_R = 0.5298;
  const DOOR_V_B = 0.3659;
  const DOOR_V_T = 0.5380;

  const doorL = uvToX(DOOR_U_L);
  const doorM = uvToX(DOOR_U_M); // 0.0 (exact center)
  const doorR = uvToX(DOOR_U_R);
  const doorB = uvToY(DOOR_V_B);
  const doorT = uvToY(DOOR_V_T);
  const leafW = doorM - doorL;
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

  const s1Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_W, STAGE_H, 88, 50),
    new THREE.ShaderMaterial({
      uniforms: s1Uniforms,
      transparent: true,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Keep central glazed entrance bay [0.428..0.572, 0.355..0.715] locked razor-flat at z=0
          float dx = max(max(0.428 - uv.x, uv.x - 0.572), 0.0);
          float dy = max(max(0.355 - uv.y, uv.y - 0.715), 0.0);
          float away = smoothstep(0.0, 0.075, length(vec2(dx * 1.5, dy)));

          // 3D Courtyard architecture relief:
          // 1) Forecourt travertine walkway & twin reflecting pools stretch +4.5m toward viewer
          float forecourt = pow(max(0.0, (0.366 - uv.y) / 0.366), 1.38) * 4.5;
          // 2) Left & right limestone wings + cypresses wrap forward +2.25m
          float wings = pow(smoothstep(0.14, 0.50, abs(uv.x - 0.5)), 1.45) * 2.25 * smoothstep(0.90, 0.74, uv.y);
          // 3) Cedar roof eaves subtle overhang
          float eaves = smoothstep(0.68, 0.80, uv.y) * smoothstep(0.90, 0.82, uv.y) * 0.65;

          p.z += (forecourt + wings + eaves) * away;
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

        // Exact perspective-locked courtyard reflecting pool mask (feathered cleanly inside stone coping!)
        float courtyardPoolMask(vec2 uv) {
          float inY = smoothstep(0.004, 0.025, uv.y) * smoothstep(0.340, 0.312, uv.y);
          float t = clamp(uv.y / 0.346, 0.0, 1.0);
          float innerL = mix(0.205, 0.395, t);
          float outerL = mix(0.005, 0.326, t);
          float innerR = mix(0.795, 0.605, t);
          float outerR = mix(0.995, 0.674, t);
          float leftP  = smoothstep(outerL, outerL + 0.026, uv.x) * smoothstep(innerL, innerL - 0.026, uv.x);
          float rightP = smoothstep(innerR, innerR + 0.026, uv.x) * smoothstep(outerR, outerR - 0.026, uv.x);
          return inY * max(leftP, rightP);
        }

        // Strict olive & cypress foliage mask (avoids stone walls, eaves, and mullions)
        float foliageMask(vec2 uv) {
          float oliveL = smoothstep(0.00, 0.05, uv.x) * smoothstep(0.34, 0.27, uv.x)
                       * smoothstep(0.36, 0.42, uv.y) * smoothstep(0.66, 0.57, uv.y);
          float oliveR = smoothstep(0.66, 0.73, uv.x) * smoothstep(1.00, 0.95, uv.x)
                       * smoothstep(0.36, 0.42, uv.y) * smoothstep(0.66, 0.57, uv.y);
          float cypL = exp(-pow((uv.x - 0.156) / 0.018, 2.0)) * smoothstep(0.45, 0.55, uv.y) * smoothstep(0.84, 0.76, uv.y);
          float cypR = exp(-pow((uv.x - 0.844) / 0.018, 2.0)) * smoothstep(0.45, 0.55, uv.y) * smoothstep(0.84, 0.76, uv.y);
          return clamp(oliveL + oliveR + cypL + cypR, 0.0, 1.0);
        }

        void main() {
          vec2 uv = vUv;

          // 1. Cut ONLY the exact hinged double-door opening so chandelier & warm golden sidelights stay 100% intact!
          float inDoorX = step(${DOOR_U_L.toFixed(4)}, uv.x) * step(uv.x, ${DOOR_U_R.toFixed(4)});
          float inDoorY = step(${DOOR_V_B.toFixed(4)}, uv.y) * step(uv.y, ${DOOR_V_T.toFixed(4)});
          if (inDoorX * inDoorY > 0.5) discard;

          // 2. Subtle Mediterranean breeze in olive & cypress canopies
          float fol = foliageMask(uv) * uBreeze;
          if (fol > 0.001) {
            float gust = sin(uTime * 1.35 + uv.x * 18.0 + uv.y * 11.0) * 0.65
                       + sin(uTime * 2.6 - uv.y * 27.0 + uv.x * 9.0) * 0.35;
            uv.x += gust * 0.0014 * fol;
            uv.y += cos(uTime * 1.7 + uv.x * 22.0) * 0.0007 * fol;
          }

          // 3. Subtle high-altitude cloud drift strictly above the villa rooflines
          float sky = smoothstep(0.86, 0.93, uv.y) + smoothstep(0.79, 0.85, uv.y) * smoothstep(0.28, 0.35, uv.x) * smoothstep(0.72, 0.65, uv.x);
          uv.x += clamp(sky, 0.0, 1.0) * sin(uTime * 0.045) * 0.0035 * uBreeze;

          // 4. Physically-inspired courtyard reflecting pool ripples & Fresnel sky sheen
          float pMask = courtyardPoolMask(vUv);
          vec2 wGrad = vec2(0.0);
          if (pMask > 0.001) {
            float perspScale = mix(55.0, 140.0, clamp(vUv.y / 0.35, 0.0, 1.0));
            wGrad = waveGrad(vec2(vUv.x * 38.0, vUv.y * perspScale), uTime);
            uv += wGrad * vec2(0.0022, 0.0015) * pMask;
          }

          vec4 colA = texture2D(uTexA, clamp(uv, 0.001, 0.999));
          vec4 colB = texture2D(uTexB, clamp(uv, 0.001, 0.999));
          vec3 col = mix(colA.rgb, colB.rgb, uMorph);

          // Fresnel sky & warm soffit reflection shimmer on courtyard pools
          if (pMask > 0.001) {
            vec3 N = normalize(vec3(wGrad * 0.22, 1.0));
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
            float crest = smoothstep(0.32, 0.85, wGrad.x * 0.6 + wGrad.y * 0.6);
            col += uSkyRefl * fresnel * 0.08 * pMask;
            col += uGlintCol * crest * uGlintInt * 0.55 * pMask;
          }

          // 5. Living architectural glass sheen & warm chandelier glow on transom/sidelights + side windows
          float inFoyerGlass = smoothstep(0.442, 0.445, vUv.x) * smoothstep(0.558, 0.555, vUv.x)
                             * smoothstep(0.365, 0.370, vUv.y) * smoothstep(0.680, 0.675, vUv.y);
          if (inFoyerGlass > 0.01) {
            // Subtle warm chandelier candle-glow breathing
            float chand = exp(-pow((vUv.x - 0.5) / 0.032, 2.0) - pow((vUv.y - 0.585) / 0.048, 2.0));
            col *= 1.0 + chand * (0.06 + 0.04 * sin(uTime * 2.1));
            // Diagonal optical sky reflection shifting gently with cursor parallax
            float diag = sin((vUv.x * 1.6 + vUv.y - uMouse.x * 0.08 - uMouse.y * 0.05) * 16.0);
            float glassSpec = smoothstep(0.65, 0.98, diag) * 0.045;
            col += uSkyRefl * glassSpec * inFoyerGlass;
          }

          // Subtle travertine wet-honed sheen along central walkway + soft diagonal golden sunbeams
          float walk = smoothstep(0.0, 0.35, 0.365 - vUv.y)
                     * smoothstep(0.34, 0.40, vUv.x) * smoothstep(0.66, 0.60, vUv.x);
          col += uGlintCol * walk * 0.018 * (0.5 + 0.5 * cos(vUv.y * 24.0 + uMouse.x * 2.0));

          float sunCoord = vUv.x * 1.15 - vUv.y * 0.55;
          float sunShaft = pow(0.5 + 0.5 * sin(sunCoord * 13.0 + uTime * 0.16) * cos(sunCoord * 7.0 - uTime * 0.10), 2.4);
          float sunMask = smoothstep(0.15, 0.55, vUv.y) * smoothstep(0.96, 0.62, vUv.y);
          col += uGlintCol * sunShaft * sunMask * (uGlintInt * 0.42);

          float edgeFade = mix(1.0, uPassFade, smoothstep(0.06, 0.22, length((vUv - vec2(0.5, 0.46)) * vec2(1.2, 1.0))));
          gl_FragColor = vec4(col, edgeFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage1Group.add(s1Mesh);

  /* ==================================================================
     Photorealistic 3D Hinged Double Entrance Doors (Exact Plate UV Mapped!)
     + 8.5cm Solid Bronze Rebate Depth + 3D Champagne-Brass Pull Bars
     ================================================================== */
  const doorSlabDepth = 0.085;
  const doorFaceUniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uOpen: { value: 0 },
    uFoyerCol: { value: new THREE.Color(MODES.golden.foyerCol) },
  };

  function makePhotorealDoorLeaf(side) {
    // side = -1 (left leaf hinged at doorL), +1 (right leaf hinged at doorR)
    const pivot = new THREE.Group();
    pivot.position.set(side < 0 ? doorL : doorR, (doorB + doorT) * 0.5, 0.0);

    const u0 = side < 0 ? DOOR_U_L : DOOR_U_M;
    const u1 = side < 0 ? DOOR_U_M : DOOR_U_R;

    // Custom BoxGeometry with exact plate UVs on front (+Z) & mirrored on back (-Z), dark oiled bronze on 8.5cm edges
    const geo = new THREE.BoxGeometry(leafW, leafH, doorSlabDepth, 1, 1, 1);
    const uvAttr = geo.attributes.uv;
    const normAttr = geo.attributes.normal;
    // Flag attribute: 1.0 on front/back textured faces, 0.0 on solid bronze slab edges
    const faceFlag = new Float32Array(uvAttr.count);

    for (let i = 0; i < uvAttr.count; i++) {
      const nz = normAttr.getZ(i);
      const uRaw = uvAttr.getX(i);
      const vRaw = uvAttr.getY(i);
      if (nz > 0.5) {
        // Front face (+Z): exact sub-pixel UV match to Stage 1 plate!
        uvAttr.setXY(i, THREE.MathUtils.lerp(u0, u1, uRaw), THREE.MathUtils.lerp(DOOR_V_B, DOOR_V_T, vRaw));
        faceFlag[i] = 1.0;
      } else if (nz < -0.5) {
        // Inner foyer face (-Z): mirrored bronze paneling
        uvAttr.setXY(i, THREE.MathUtils.lerp(u1, u0, uRaw), THREE.MathUtils.lerp(DOOR_V_B, DOOR_V_T, vRaw));
        faceFlag[i] = 0.85;
      } else {
        faceFlag[i] = 0.0;
      }
    }
    geo.setAttribute('aFace', new THREE.BufferAttribute(faceFlag, 1));

    const doorMat = new THREE.ShaderMaterial({
      uniforms: doorFaceUniforms,
      vertexShader: /* glsl */ `
        attribute float aFace;
        varying vec2 vUv;
        varying float vFace;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vFace = aFace;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uOpen;
        uniform vec2 uMouse;
        uniform vec3 uFoyerCol;
        varying vec2 vUv;
        varying float vFace;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(vViewDir);
          vec3 col;
          if (vFace > 0.5) {
            // Seamlessly clone-heal the 2D painted handle strip (u=0.4949 / u=0.5051) from clean adjacent bronze panel so only the real 3D brass bar & shadow appear!
            vec2 dUv = vUv;
            float isLeft = step(vUv.x, 0.5000);
            float hU = mix(0.5051, 0.4949, isLeft);
            float inHandleStrip = smoothstep(0.0042, 0.0018, abs(vUv.x - hU))
                                * smoothstep(0.374, 0.384, vUv.y) * smoothstep(0.514, 0.504, vUv.y);
            float cleanOffset = mix(0.0095, -0.0095, isLeft);
            dUv.x += cleanOffset * inHandleStrip;

            vec3 cA = texture2D(uTexA, dUv).rgb;
            vec3 cB = texture2D(uTexB, dUv).rgb;
            col = mix(cA, cB, uMorph);

            // Subtle 3D contact ambient-occlusion shadow directly beneath the 3D brass pull bar
            float ao = exp(-pow((vUv.x - hU - 0.0008) / 0.0018, 2.0))
                     * smoothstep(0.402, 0.412, vUv.y) * smoothstep(0.490, 0.480, vUv.y);
            col *= 1.0 - ao * 0.34;

            // Subtle dynamic brushed-bronze sheen as cursor moves or door swings open
            vec3 L = normalize(vec3(uMouse.x * 0.6, 0.35 + uMouse.y * 0.4, 0.9));
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 22.0);
            float innerWrap = uOpen * (0.16 + 0.24 * max(0.0, -N.z));
            col += vec3(1.0, 0.84, 0.62) * spec * 0.08 + uFoyerCol * innerWrap * 0.20;
          } else {
            // Solid 8.5cm architectural oil-rubbed bronze door edge catching warm foyer rim light
            float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
            col = vec3(0.085, 0.058, 0.040) + uFoyerCol * (0.14 + 0.32 * fres) * (0.35 + 0.65 * uOpen);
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

    // Sculptural 3D Solid Champagne-Brass Vertical Pull Bar (aligned to exact u=0.4949 / u=0.5051 handle position!)
    const handleOffsetFromMeeting = 0.0051 * STAGE_W;
    const hx = side < 0 ? leafW - handleOffsetFromMeeting : -(leafW - handleOffsetFromMeeting);
    const pullH = leafH * 0.44;
    const pullY = -leafH * 0.045;

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, pullH, 18), brassMat);
    bar.position.set(hx, pullY, 0.042);
    pivot.add(bar);

    [-pullH * 0.38, pullH * 0.38].forEach((sy) => {
      const standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.046, 12), brassMat);
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(hx, pullY + sy, 0.021);
      pivot.add(standoff);
    });

    // Edge mortise brass latch plate on the 8.5cm meeting stile (visible as doors swing open!)
    const latch = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.22), brassMat);
    latch.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    latch.position.set(side < 0 ? leafW + 0.001 : -leafW - 0.001, pullY - 0.05, -doorSlabDepth * 0.5);
    pivot.add(latch);

    stage1Group.add(pivot);
    return pivot;
  }

  const leftDoorPivot = makePhotorealDoorLeaf(-1);
  const rightDoorPivot = makePhotorealDoorLeaf(1);

  // Invisible raycast target covering the double doors for hover-peek & click-to-enter
  const doorHitMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(leafW * 2.2, leafH * 1.05),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  doorHitMesh.position.set(doorM, (doorB + doorT) * 0.5, 0.08);
  stage1Group.add(doorHitMesh);

  /* ==================================================================
     3D Lit Foyer Vestibule (z = 0 -> -6.0m)
     Bridges Stage 1 threshold cleanly into Stage 2 with honed travertine floor,
     warm plastered side walls, and optical golden foyer glow
     ================================================================== */
  const vestibuleUniforms = {
    uStoneCol: { value: new THREE.Color(MODES.golden.stoneCol) },
    uFoyerCol: { value: new THREE.Color(MODES.golden.foyerCol) },
    uClear: { value: 0.0 },
    uOpen: { value: 0.0 },
  };

  // 1) 3D Honed Travertine Threshold & Vestibule Floor
  const vestFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(leafW * 2.02, 6.8),
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: vestibuleUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uStoneCol, uFoyerCol;
        varying vec2 vUv;
        void main() {
          float depthFade = smoothstep(0.0, 0.35, vUv.y);
          float sideVignette = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float tileX = smoothstep(0.012, 0.0, abs(fract(vUv.x * 3.0) - 0.5));
          float tileZ = smoothstep(0.012, 0.0, abs(fract(vUv.y * 7.0) - 0.5));
          vec3 col = uStoneCol * (0.82 + 0.18 * vUv.y) * (1.0 - 0.08 * max(tileX, tileZ));
          float centerSheen = exp(-pow((vUv.x - 0.5) * 3.0, 2.0)) * 0.24;
          col += uFoyerCol * centerSheen * vUv.y;
          gl_FragColor = vec4(col, depthFade * sideVignette);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  vestFloor.rotation.x = -Math.PI / 2;
  vestFloor.position.set(doorM, doorB - 0.002, -3.45);
  stage1Group.add(vestFloor);

  // 2) 3D Warm Venetian-Plaster Vestibule Side Walls (receive the inward-swinging bronze doors!)
  const vestWallMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: vestibuleUniforms,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uStoneCol, uFoyerCol;
      varying vec2 vUv;
      void main() {
        float depthFade = smoothstep(0.0, 0.45, vUv.x);
        vec3 base = mix(uStoneCol * 0.75, uFoyerCol * 0.82, 0.55 + 0.35 * vUv.y);
        // Subtle overhead cove light wash near top of vestibule wall
        base += uFoyerCol * smoothstep(0.65, 1.0, vUv.y) * 0.25;
        gl_FragColor = vec4(base, depthFade * 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  [-1, 1].forEach((s) => {
    const wMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, leafH * 1.04), vestWallMat);
    wMesh.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    wMesh.position.set(s < 0 ? doorL - 0.18 : doorR + 0.18, (doorB + doorT) * 0.5, -2.6);
    stage1Group.add(wMesh);
  });

  // 3) Warm Chandelier-Lit Foyer Atmosphere Veil (soft amber glow when doors crack open from afar, clearing as you step in)
  const foyerVeil = new THREE.Mesh(
    new THREE.PlaneGeometry(leafW * 2.5, leafH * 1.15),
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
          float alpha = (1.0 - uClear) * (0.42 + 0.24 * radial) * smoothstep(0.0, 0.10, uOpen);
          vec3 col = uFoyerCol * (0.72 + 0.28 * vUv.y);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  foyerVeil.position.set(doorM, (doorB + doorT) * 0.5, -0.65);
  stage1Group.add(foyerVeil);

  /* ==================================================================
     STAGE 2: Double-Height Great Salon (z = -16.5)
     Preserves coherent sea-view windows across ALL panes while inside Salon,
     parts 3D Fresnel-glass sliding doors, and cross-dissolves doorway into Stage 3
     right as camera crosses the terrace threshold!
     ================================================================== */
  const stage2Group = new THREE.Group();
  stage2Group.position.set(doorM, -0.24, Z2);
  scene.add(stage2Group);

  const TERR_U_L = 0.4415, TERR_U_R = 0.5585;
  const TERR_V_B = 0.3320, TERR_V_T = 0.6040;
  const tL = uvToX(TERR_U_L), tR = uvToX(TERR_U_R);
  const tB = uvToY(TERR_V_B), tT = uvToY(TERR_V_T);
  const tLeafW = (tR - tL) * 0.5;
  const tLeafH = tT - tB;

  const s2Uniforms = {
    uTexA: { value: null }, uTexB: { value: null }, uMorph: { value: 0 },
    uTime: { value: 0 }, uPassFade: { value: 1.0 },
    uPortalReveal: { value: 0.0 }, // 0 while admiring salon (coherent horizon!), -> 1 as stepping out onto Stage 3 pool terrace
    uGlintCol: { value: new THREE.Color(MODES.golden.glint) },
    uSkyRefl: { value: new THREE.Color(MODES.golden.skyRefl) },
    uMouse: { value: new THREE.Vector2(0, 0) },
  };

  const s2Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_W, STAGE_H, 88, 50),
    new THREE.ShaderMaterial({
      uniforms: s2Uniforms,
      transparent: true,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Keep entire rear glazed terrace wall [0.315..0.685, 0.325..0.790] flat at z=0
          float dx = max(max(0.315 - uv.x, uv.x - 0.685), 0.0);
          float dy = max(max(0.325 - uv.y, uv.y - 0.790), 0.0);
          float away = smoothstep(0.0, 0.08, length(vec2(dx * 1.4, dy)));

          // True 3D wrap-around Salon relief:
          float floorRelief = pow(max(0.0, (0.332 - uv.y) / 0.332), 1.4) * 4.2;
          float sideWalls   = pow(smoothstep(0.18, 0.50, abs(uv.x - 0.5)), 1.35) * 2.85;
          float roofTruss   = pow(max(0.0, (uv.y - 0.78) / 0.22), 1.45) * 1.85;

          p.z += (floorRelief + sideWalls + roofTruss) * away;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTexA, uTexB;
        uniform float uMorph, uTime, uPassFade, uPortalReveal;
        uniform vec3 uGlintCol, uSkyRefl;
        uniform vec2 uMouse;
        varying vec2 vUv;
        ${GLSL_COMMON}

        void main() {
          vec2 uv = vUv;

          vec3 colA = texture2D(uTexA, clamp(uv, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(uTexB, clamp(uv, 0.001, 0.999)).rgb;
          vec3 col = mix(colA, colB, uMorph);

          // Subtle living sea specular shimmer visible through salon windows (masked by luminance so dark mullions stay 100% straight!)
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          float seaWin = smoothstep(0.385, 0.400, uv.x) * smoothstep(0.615, 0.600, uv.x)
                       * smoothstep(0.435, 0.450, uv.y) * smoothstep(0.495, 0.480, uv.y)
                       * smoothstep(0.28, 0.48, lum);
          if (seaWin > 0.01) {
            vec2 wg = waveGrad(vec2(uv.x * 65.0, uv.y * 230.0), uTime * 0.95);
            float gl = smoothstep(0.42, 0.95, wg.x * 0.6 + wg.y * 0.6);
            col += uGlintCol * gl * 0.055 * seaWin;
          }

          // Warm sunlit sheen across the honed limestone aisle & table lamps
          float aisle = smoothstep(0.0, 0.33, 0.335 - vUv.y)
                      * exp(-pow((vUv.x - 0.5) / 0.11, 2.0));
          col += uGlintCol * aisle * 0.032;

          // Subtle optical glass reflection on fixed side window bays
          float sideGlass = (smoothstep(0.325, 0.330, vUv.x) * smoothstep(0.440, 0.435, vUv.x)
                           + smoothstep(0.560, 0.565, vUv.x) * smoothstep(0.675, 0.670, vUv.x))
                           * smoothstep(0.335, 0.345, vUv.y) * smoothstep(0.775, 0.765, vUv.y);
          float gDiag = smoothstep(0.68, 0.98, sin((vUv.x * 1.8 + vUv.y - uMouse.x * 0.07) * 14.0));
          col += uSkyRefl * sideGlass * gDiag * 0.04;

          // Smooth optical portal reveal inside central open terrace doorway ONLY as camera steps out onto Stage 3
          float inDoor = smoothstep(${(TERR_U_L - 0.004).toFixed(4)}, ${(TERR_U_L + 0.010).toFixed(4)}, vUv.x)
                       * smoothstep(${(TERR_U_R + 0.004).toFixed(4)}, ${(TERR_U_R - 0.010).toFixed(4)}, vUv.x)
                       * smoothstep(${(TERR_V_B - 0.004).toFixed(4)}, ${(TERR_V_B + 0.014).toFixed(4)}, vUv.y)
                       * smoothstep(${(TERR_V_T + 0.004).toFixed(4)}, ${(TERR_V_T - 0.014).toFixed(4)}, vUv.y);

          float doorAlpha = 1.0 - inDoor * uPortalReveal;
          float periphFade = mix(1.0, uPassFade, smoothstep(0.06, 0.22, length((vUv - vec2(0.5, 0.47)) * vec2(1.2, 1.0))));
          gl_FragColor = vec4(col, doorAlpha * periphFade);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  stage2Group.add(s2Mesh);

  // 3D Fresnel-Glass & Brushed-Bronze Pocket-Sliding Terrace Doors (glide cleanly behind Stage 2's real mullions!)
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
        // Physically pocket inside the dark-bronze vertical mullions at tL and tR as doors slide open!
        if (vWorldX < ${tL.toFixed(4)} || vWorldX > ${tR.toFixed(4)}) discard;
        // Slim dark oil-rubbed bronze perimeter stiles + realistic diagonal Fresnel glass sheen
        float borderX = step(vUv.x, 0.018) + step(0.982, vUv.x);
        float borderY = step(vUv.y, 0.010) + step(0.990, vUv.y);
        float frame = clamp(borderX + borderY, 0.0, 1.0);
        float sheen = smoothstep(0.55, 0.98, sin((vUv.x * 1.4 + vUv.y * 0.9 - uMouse.x * 0.12) * 5.2));
        vec3 glassCol = uSkyRefl * (0.45 + 0.55 * sheen);
        vec3 frameCol = vec3(0.11, 0.078, 0.058) + uSkyRefl * 0.06;
        vec3 col = mix(glassCol, frameCol, frame);
        float alpha = mix(0.045 + sheen * 0.075, 0.92, frame) * uSlideFade;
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

    const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.82, 14), brassMat);
    pull.position.set(side < 0 ? tLeafW * 0.5 - 0.075 : -tLeafW * 0.5 + 0.075, -0.14, 0.02);
    g.add(pull);

    stage2Group.add(g);
    return g;
  }

  const leftSlider = makeTerraceSlider(-1);
  const rightSlider = makeTerraceSlider(1);

  /* ==================================================================
     STAGE 3: Cliffside Infinity Pool & Mediterranean Horizon (z = -33.5)
     Persistent full-page 3D backdrop with multi-plane relief, exact-coping
     wave-normal Fresnel water, underwater caustics & infinity-weir shimmer
     ================================================================== */
  const stage3Group = new THREE.Group();
  stage3Group.position.set(doorM, -1.05, Z3);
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
    new THREE.PlaneGeometry(STAGE_W * 1.08, STAGE_H * 1.08, 88, 50),
    new THREE.ShaderMaterial({
      uniforms: s3Uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Multi-plane 3D terrace relief:
          // Foreground travertine deck, loungers & infinity pool stretch +4.4m toward camera; sea & sky stay deep at z=0
          float deckRamp = pow(max(0.0, (0.435 - uv.y) / 0.435), 1.42) * 4.4;
          // Left & right stone loggia columns & olive planters frame forward +2.5m
          float loggia = pow(smoothstep(0.34, 0.50, abs(uv.x - 0.5)), 1.35) * 2.5 * smoothstep(0.94, 0.72, uv.y);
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

        // Feathered cleanly inside stone pool coping so straight travertine deck edges never ripple!
        float poolMask(vec2 uv) {
          float inY = smoothstep(0.434, 0.408, uv.y);
          float t = clamp(uv.y / 0.435, 0.0, 1.0);
          float leftEdge  = mix(0.168, 0.398, t);
          float rightEdge = mix(0.832, 0.602, t);
          return inY * smoothstep(leftEdge, leftEdge + 0.034, uv.x) * smoothstep(rightEdge, rightEdge - 0.034, uv.x);
        }

        // Open Mediterranean sea mask (excludes glass balustrades on left/right deck so railing posts stay razor-straight!)
        float seaMask(vec2 uv) {
          float centerBay = smoothstep(0.388, 0.404, uv.x) * smoothstep(0.612, 0.596, uv.x)
                          * smoothstep(0.435, 0.448, uv.y) * smoothstep(0.526, 0.512, uv.y);
          float upperSea  = smoothstep(0.24, 0.28, uv.x) * smoothstep(0.76, 0.72, uv.x)
                          * smoothstep(0.504, 0.512, uv.y) * smoothstep(0.528, 0.516, uv.y);
          return clamp(centerBay + upperSea, 0.0, 1.0);
        }

        // Potted Mediterranean olive tree canopies on left & right loggias
        float terraceOliveMask(vec2 uv) {
          float oL = smoothstep(0.00, 0.03, uv.x) * smoothstep(0.13, 0.09, uv.x)
                   * smoothstep(0.46, 0.52, uv.y) * smoothstep(0.72, 0.65, uv.y);
          float oR = smoothstep(0.87, 0.91, uv.x) * smoothstep(1.00, 0.97, uv.x)
                   * smoothstep(0.46, 0.52, uv.y) * smoothstep(0.72, 0.65, uv.y);
          return clamp(oL + oR, 0.0, 1.0);
        }

        void main() {
          vec2 uv = vUv;

          // 1. Gentle coastal breeze in the terrace olive trees & high-altitude clouds
          float olive = terraceOliveMask(uv) * uBreeze;
          if (olive > 0.001) {
            uv.x += sin(uTime * 1.45 + uv.y * 24.0 + uv.x * 15.0) * 0.0015 * olive;
            uv.y += cos(uTime * 1.85 + uv.x * 20.0) * 0.0008 * olive;
          }
          float clouds = smoothstep(0.56, 0.72, uv.y) * smoothstep(0.14, 0.22, uv.x) * smoothstep(0.86, 0.78, uv.x);
          uv.x += clouds * sin(uTime * 0.038) * 0.0032 * uBreeze;

          // 2. Dual-octave wave-normal perturbation for infinity pool & Mediterranean sea
          float pMask = poolMask(vUv);
          float sMask = seaMask(vUv);
          vec2 pGrad = vec2(0.0);
          vec2 sGrad = vec2(0.0);

          if (pMask > 0.001) {
            float pScaleY = mix(42.0, 165.0, clamp(vUv.y / 0.435, 0.0, 1.0));
            pGrad = waveGrad(vec2(vUv.x * 34.0, vUv.y * pScaleY), uTime * 1.08);
            uv += pGrad * vec2(0.0028, 0.0018) * pMask;
          }
          if (sMask > 0.001) {
            sGrad = waveGrad(vec2(vUv.x * 64.0, vUv.y * 290.0), uTime * 0.95);
            uv += sGrad * vec2(0.0011, 0.0006) * sMask;
          }

          vec3 colA = texture2D(uTexA, clamp(uv, 0.001, 0.999)).rgb;
          vec3 colB = texture2D(uTexB, clamp(uv, 0.001, 0.999)).rgb;
          vec3 col = mix(colA, colB, uMorph);

          // 3. Schlick-Fresnel sky reflections, subtle underwater turquoise caustics & infinity-edge weir shimmer
          if (pMask > 0.001) {
            vec3 N = normalize(vec3(pGrad * 0.26, 1.0));
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fres = pow(1.0 - max(dot(N, V), 0.0), 3.4);
            // Organic underwater caustic lattice in foreground shallow water
            float c1 = sin(vUv.x * 58.0 + pGrad.x * 2.4 + uTime * 1.1) * cos(vUv.y * 74.0 + pGrad.y * 2.4 - uTime * 0.9);
            float caustic = pow(max(0.0, c1), 3.0) * smoothstep(0.36, 0.04, vUv.y);
            col += uCaustic * caustic * 0.055 * pMask;
            col += uSkyRefl * fres * 0.075 * pMask;

            // Shimmering sheet-flow line right along the infinity weir edge (uv.y ~ 0.432)
            float weir = exp(-pow((vUv.y - 0.431) / 0.0055, 2.0)) * smoothstep(0.388, 0.405, vUv.x) * smoothstep(0.612, 0.595, vUv.x);
            float weirSpark = 0.65 + 0.35 * sin(vUv.x * 95.0 - uTime * 2.6);
            col += uGlintCol * weir * weirSpark * (uGlintInt * 1.35);
          }

          if (sMask > 0.001) {
            float sunPath = exp(-pow((vUv.x - 0.53) / 0.14, 2.0));
            float seaGlint = smoothstep(0.38, 0.92, sGrad.x * 0.65 + sGrad.y * 0.55);
            col += uGlintCol * seaGlint * sunPath * uGlintInt * 1.15 * sMask;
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

  const MOTE_COUNT = isMobile() ? 55 : 120;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  const motePhase = new Float32Array(MOTE_COUNT);
  const moteSize = new Float32Array(MOTE_COUNT);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3]     = (Math.random() - 0.5) * 18;
    motePos[i * 3 + 1] = -3.2 + Math.random() * 6.8;
    motePos[i * 3 + 2] = 14 - Math.random() * 44;
    motePhase[i] = Math.random() * Math.PI * 2;
    moteSize[i] = 0.65 + Math.random() * 1.45;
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
          p.x += sin(uTime * 0.20 + aPhase) * 0.42;
          p.y += cos(uTime * 0.26 + aPhase * 1.4) * 0.32;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float distFade = smoothstep(0.8, 3.2, -mv.z) * (1.0 - smoothstep(14.0, 24.0, -mv.z));
          vAlpha = distFade * (0.20 + 0.80 * (0.5 + 0.5 * sin(uTime * 1.15 + aPhase * 2.3)));
          gl_PointSize = aSize * uPR * (6.2 / max(-mv.z, 1.4));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor, a * a * vAlpha * 0.36);
        }
      `,
    })
  );
  scene.add(motes);

  /* ==================================================================
     Pointer Interaction (Mouse Parallax + 3D Door Raycast Hover/Click)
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

  /* ==================================================================
     Seamless Time-of-Day Relighting Across All 3 Stages & Materials
     ================================================================== */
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
    doorFaceUniforms.uTexA.value = cur.s1; doorFaceUniforms.uTexB.value = nxt.s1; doorFaceUniforms.uMorph.value = 0;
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
    fromBrassHi.copy(brassUniforms.uHi.value); toBrassHi.set(M.brassHi);
    fromBrassMid.copy(brassUniforms.uMid.value); toBrassMid.set(M.brassMid);
    fromBrassLo.copy(brassUniforms.uLo.value); toBrassLo.set(M.brassLo);

    fromGlintInt = s1Uniforms.uGlintInt.value; toGlintInt = M.glintInt;
  }

  /* ==================================================================
     Resize & Visibility
     ================================================================== */
  let aspect = 1;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    moteUniforms.uPR.value = renderer.getPixelRatio();
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (visible = !document.hidden));

  /* ==================================================================
     Boot Textures & Render Loop
     ================================================================== */
  loadMode('golden').then((g) => {
    s1Uniforms.uTexA.value = g.s1; s1Uniforms.uTexB.value = g.s1;
    doorFaceUniforms.uTexA.value = g.s1; doorFaceUniforms.uTexB.value = g.s1;
    s2Uniforms.uTexA.value = g.s2; s2Uniforms.uTexB.value = g.s2;
    s3Uniforms.uTexA.value = g.s3; s3Uniforms.uTexB.value = g.s3;
    loadMode('dusk');
    loadMode('night');
    if (!readyFired) {
      readyFired = true;
      onReady && onReady();
    }
  });

  function sampleCameraZ(p, mob) {
    const zStart = mob ? 14.0 : 16.4;
    if (p < 0.38) {
      const k = smooth01(p, 0.0, 0.38);
      return THREE.MathUtils.lerp(zStart, -0.5, k);
    } else if (p < 0.66) {
      const k = (p - 0.38) / 0.28;
      return THREE.MathUtils.lerp(-0.5, -11.6, k);
    } else if (p < 0.83) {
      const k = smooth01(p, 0.66, 0.83);
      return THREE.MathUtils.lerp(-11.6, -16.8, k);
    } else {
      const k = smooth01(p, 0.83, 1.0);
      return THREE.MathUtils.lerp(-16.8, -19.8, k);
    }
  }

  const clock = new THREE.Clock();

  function tick() {
    requestAnimationFrame(tick);
    if (!visible || !s1Uniforms.uTexA.value) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const mob = isMobile();

    // Time-of-day morph interpolation across all custom shaders
    if (morph < 1) {
      morph = Math.min((performance.now() - morphStart) / MORPH_MS, 1);
      const k = easeInOut(morph);
      s1Uniforms.uMorph.value = k;
      doorFaceUniforms.uMorph.value = k;
      s2Uniforms.uMorph.value = k;
      s3Uniforms.uMorph.value = k;

      moteUniforms.uColor.value.copy(fromMote).lerp(toMote, k);
      s1Uniforms.uGlintCol.value.copy(fromGlint).lerp(toGlint, k);
      s2Uniforms.uGlintCol.value.copy(s1Uniforms.uGlintCol.value);
      s3Uniforms.uGlintCol.value.copy(s1Uniforms.uGlintCol.value);

      s1Uniforms.uSkyRefl.value.copy(fromSkyRefl).lerp(toSkyRefl, k);
      s2Uniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);
      s3Uniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);
      sliderGlassUniforms.uSkyRefl.value.copy(s1Uniforms.uSkyRefl.value);

      s3Uniforms.uCaustic.value.copy(fromCaustic).lerp(toCaustic, k);

      vestibuleUniforms.uFoyerCol.value.copy(fromFoyer).lerp(toFoyer, k);
      doorFaceUniforms.uFoyerCol.value.copy(vestibuleUniforms.uFoyerCol.value);
      vestibuleUniforms.uStoneCol.value.copy(fromStone).lerp(toStone, k);

      brassUniforms.uHi.value.copy(fromBrassHi).lerp(toBrassHi, k);
      brassUniforms.uMid.value.copy(fromBrassMid).lerp(toBrassMid, k);
      brassUniforms.uLo.value.copy(fromBrassLo).lerp(toBrassLo, k);

      const gi = fromGlintInt + (toGlintInt - fromGlintInt) * k;
      s1Uniforms.uGlintInt.value = gi;
      s3Uniforms.uGlintInt.value = gi;
    }

    // Damped scroll & fast-lock onto Sea Terrace if jumping directly via navbar
    const inPost = (rig.post || 0) > 0.015;
    if (inPost && smoothScroll < 0.90) smoothScroll = 0.90;
    const scrollDamp = inPost ? 0.000002 : 0.00045;
    smoothScroll += ((inPost ? 1 : rig.scroll) - smoothScroll) * (1 - Math.pow(scrollDamp, dt));
    smoothPost += ((rig.post || 0) - smoothPost) * (1 - Math.pow(0.0006, dt));
    const p = smoothScroll;

    const idleX = reduceMotion ? 0 : Math.sin(t * 0.34) * 0.055;
    const idleY = reduceMotion ? 0 : Math.cos(t * 0.26) * 0.038;
    mouseLerp.x += (mouse.x + idleX - mouseLerp.x) * (1 - Math.pow(0.0016, dt));
    mouseLerp.y += (mouse.y + idleY - mouseLerp.y) * (1 - Math.pow(0.0016, dt));

    s1Uniforms.uMouse.value.copy(mouseLerp);
    doorFaceUniforms.uMouse.value.copy(mouseLerp);
    s2Uniforms.uMouse.value.copy(mouseLerp);
    sliderGlassUniforms.uMouse.value.copy(mouseLerp);

    // 1. Animate Photorealistic 3D Entrance Double Doors (hover crack-open + scroll swing inward)
    doorHoverAmt += ((doorHovered ? 1 : 0) - doorHoverAmt) * (1 - Math.pow(0.0008, dt));
    const scrollDoorOpen = smooth01(p, 0.05, 0.29);
    const doorOpen = Math.max(scrollDoorOpen, doorHoverAmt * 0.20);
    const maxAngle = Math.PI * 0.48; // 86 degrees inward swing
    leftDoorPivot.rotation.y = doorOpen * maxAngle;
    rightDoorPivot.rotation.y = -doorOpen * maxAngle;
    doorFaceUniforms.uOpen.value = doorOpen;
    vestibuleUniforms.uOpen.value = doorOpen;
    // Warm foyer veil glows softly when cracked open from afar, then clears cleanly as camera approaches threshold
    vestibuleUniforms.uClear.value = smooth01(p, 0.11, 0.27);

    // 2. Animate Stage 2 3D Fresnel-Glass Pocket Doors & Seamless Optical Portal into Stage 3
    const terraceOpen = smooth01(p, 0.42, 0.65);
    leftSlider.position.x = THREE.MathUtils.lerp(leftSlider.userData.closedX, leftSlider.userData.openX, terraceOpen);
    rightSlider.position.x = THREE.MathUtils.lerp(rightSlider.userData.closedX, rightSlider.userData.openX, terraceOpen);
    sliderGlassUniforms.uSlideFade.value = 1 - smooth01(p, 0.56, 0.66);
    // Keep Stage 2's coherent sea horizon while inside salon; cross-dissolve open doorway into Stage 3 right as crossing threshold!
    s2Uniforms.uPortalReveal.value = smooth01(p, 0.58, 0.74);

    // 3. Camera Trajectory + Subtle Optical Focal-Length Breathing
    const introK = easeInOut(rig.intro);
    const baseZ = sampleCameraZ(p, mob) - smoothPost * 1.25 + (1 - introK) * 3.8;

    const baseFov = mob ? 54 : 48;
    const salonWide = Math.sin(smooth01(p, 0.26, 0.78) * Math.PI) * 2.5;
    const targetFov = baseFov + salonWide - smooth01(p, 0.80, 1.0) * 1.2;
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    const postDriftX = Math.sin(smoothPost * Math.PI * 1.5) * 0.22;
    const baseY = THREE.MathUtils.lerp(-0.44, -0.86, smooth01(p, 0.0, 0.26))
                + THREE.MathUtils.lerp(0.0, -0.20, smooth01(p, 0.66, 0.90))
                + smoothPost * 0.08;

    // Gentle camera sway damping while threading doorways
    const nearDoor1 = 1 - 0.78 * Math.exp(-Math.pow((baseZ - 0.6) / 2.2, 2));
    const nearDoor2 = 1 - 0.72 * Math.exp(-Math.pow((baseZ - (Z2 + 0.6)) / 2.4, 2));
    const swayScale = nearDoor1 * nearDoor2 * (mob ? 0.35 : 1.0);

    camera.position.set(
      doorM + postDriftX + mouseLerp.x * 0.68 * swayScale,
      baseY + mouseLerp.y * 0.34 * swayScale + (1 - introK) * 0.5,
      baseZ
    );

    const lookAheadZ = baseZ - 11.0;
    camera.lookAt(
      doorM + postDriftX * 0.5 + mouseLerp.x * 0.90 * swayScale,
      baseY - 0.07 + mouseLerp.y * 0.48 * swayScale,
      lookAheadZ
    );

    // 4. Smart portal occlusion & peripheral culling (eliminates hidden-stage overdraw for locked 60-120fps)
    s1Uniforms.uPassFade.value = smooth01(baseZ, 0.35, 2.2);
    stage1Group.visible = baseZ > -0.35;

    s2Uniforms.uPassFade.value = smooth01(baseZ, Z2 + 0.45, Z2 + 2.4);
    stage2Group.visible = (doorOpen > 0.004 || baseZ < 0.35) && baseZ > Z2 - 0.35;
    stage3Group.visible = p > 0.54 || baseZ < Z2 + 0.8;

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
