/**
 * Insider Villas — Photorealistic Three.js Hero
 * Combines high-resolution relit architectural plates (Golden Hour / Dusk / Night)
 * with a custom GLSL 2.5D depth-parallax shader, live animated sea & infinity-pool
 * water ripples, directional twilight morphing, and 3D floating light motes.
 */
import * as THREE from 'three';

const MODES = {
  golden: { tex: 'images/hero-golden.webp', mote: '#ffe0a8', glint: '#ffd596', stars: 0.0, glintInt: 0.24 },
  dusk:   { tex: 'images/hero-dusk.webp',   mote: '#ffb997', glint: '#ff9c78', stars: 0.25, glintInt: 0.16 },
  night:  { tex: 'images/hero-night.webp',  mote: '#ffd699', glint: '#b7d4ff', stars: 0.85, glintInt: 0.22 },
};

const MODE_KEYS = ['golden', 'dusk', 'night'];

export function createHero(canvas, { onReady } = {}) {
  const isMobile = window.matchMedia('(max-width: 820px)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 5);

  /* ---------------- Load textures ---------------- */
  const loader = new THREE.TextureLoader();
  const textures = {};
  let readyFired = false;

  const loadTex = (key) =>
    new Promise((resolve) => {
      loader.load(
        MODES[key].tex,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.minFilter = THREE.LinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.wrapS = THREE.ClampToEdgeWrapping;
          t.wrapT = THREE.ClampToEdgeWrapping;
          textures[key] = t;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });

  /* ---------------- Fullscreen 2.5D Shader Plane ---------------- */
  const uniforms = {
    uTexA:      { value: null },
    uTexB:      { value: null },
    uMorph:     { value: 0 },
    uTime:      { value: 0 },
    uMouse:     { value: new THREE.Vector2(0, 0) },
    uRes:       { value: new THREE.Vector2(1, 1) },
    uImgAspect: { value: 1376 / 768 },
    uZoom:      { value: reduceMotion ? 1.04 : 1.16 },
    uScroll:    { value: 0 },
    uGlintCol:  { value: new THREE.Color(MODES.golden.glint) },
    uGlintInt:  { value: MODES.golden.glintInt },
  };

  const planeMat = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform float uMorph, uTime, uImgAspect, uZoom, uScroll, uGlintInt;
      uniform vec2 uMouse, uRes;
      uniform vec3 uGlintCol;
      varying vec2 vUv;

      // Cover UV transform so the 16:9 villa fills any viewport cleanly
      vec2 coverUv(vec2 uv) {
        float viewAspect = uRes.x / uRes.y;
        vec2 scale = vec2(1.0);
        if (viewAspect > uImgAspect) {
          scale.y = uImgAspect / viewAspect;
        } else {
          scale.x = viewAspect / uImgAspect;
        }
        // On portrait mobile, bias slightly right to keep the villa & pool framed
        float biasX = viewAspect < 1.0 ? 0.14 : 0.0;
        vec2 centered = (uv - 0.5) * scale + 0.5 + vec2(biasX, 0.0);
        // Subtle zoom for parallax headroom + intro/scroll dolly
        centered = (centered - 0.5) / uZoom + 0.5;
        centered.y += uScroll * 0.035;
        return centered;
      }

      // Smooth analytical depth field matched to the cliff-top villa composition
      // 0.0 = distant sky/horizon, 1.0 = near foreground terrace & pool edge
      float depthAt(vec2 uv) {
        // Sea perspective depth (left side below horizon y=0.50)
        float belowHorizon = smoothstep(0.51, 0.0, uv.y);
        float seaDepth = belowHorizon * 0.35;

        // Villa architecture massing (right half)
        float villaMask = smoothstep(0.38, 0.56, uv.x) * smoothstep(0.95, 0.72, uv.y) * smoothstep(0.35, 0.52, uv.y);

        // Foreground pool & terrace ramp (lower right)
        float fgMask = smoothstep(0.30, 0.52, uv.x) * smoothstep(0.46, 0.02, uv.y);

        // Right-side olive tree & terrace foreground
        float rightFg = smoothstep(0.75, 0.96, uv.x) * smoothstep(0.85, 0.20, uv.y);

        float d = 0.06 + seaDepth;
        d = max(d, villaMask * 0.58);
        d = max(d, fgMask * 0.92);
        d = max(d, rightFg * 0.86);
        return clamp(d, 0.0, 1.0);
      }

      // Soft masks for live water animation (Balearic Sea + Infinity Pool)
      float seaMask(vec2 uv) {
        float underHorizon = smoothstep(0.505, 0.485, uv.y);
        // Cliff diagonal separates sea on the left from cliff & pool on the right
        float cliffEdge = mix(0.28, 0.43, smoothstep(0.0, 0.50, uv.y));
        float leftOfCliff = smoothstep(cliffEdge + 0.03, cliffEdge - 0.04, uv.x);
        return underHorizon * leftOfCliff;
      }

      float poolMask(vec2 uv) {
        // Trapezoid matching the infinity pool in the lower-right-center
        float topEdge = smoothstep(0.43, 0.40, uv.y);
        float leftEdge = mix(0.43, 0.49, smoothstep(0.0, 0.42, uv.y));
        float rightEdge = mix(0.98, 0.64, smoothstep(0.0, 0.42, uv.y));
        float inX = smoothstep(leftEdge - 0.015, leftEdge + 0.015, uv.x)
                  * smoothstep(rightEdge + 0.02, rightEdge - 0.02, uv.x);
        return topEdge * inX;
      }

      void main() {
        vec2 baseUv = coverUv(vUv);

        // 2.5D depth-displaced parallax
        float depth = depthAt(baseUv);
        vec2 parallax = uMouse * (depth - 0.35) * vec2(0.022, 0.014);
        vec2 uv = clamp(baseUv + parallax, 0.002, 0.998);

        // Live animated water ripples on sea & infinity pool
        float sMask = seaMask(uv);
        float pMask = poolMask(uv);

        // Subtle photographic micro-ripples on sea & infinity pool
        float seaRipple = sin(uv.y * 210.0 - uTime * 1.4 + uv.x * 42.0)
                        * cos(uv.x * 95.0 + uTime * 0.9 - uv.y * 60.0);
        vec2 seaDisp = vec2(seaRipple * 0.00055, seaRipple * 0.00028) * sMask;

        float poolRipple = sin(uv.y * 150.0 - uTime * 1.35 + uv.x * 55.0)
                         * cos(uv.x * 80.0 + uTime * 1.05 - uv.y * 40.0);
        vec2 poolDisp = vec2(poolRipple * 0.0005, poolRipple * 0.00025) * pMask;

        vec2 sampleUv = clamp(uv + seaDisp + poolDisp, 0.002, 0.998);

        vec3 colA = texture2D(uTexA, sampleUv).rgb;
        vec3 colB = texture2D(uTexB, sampleUv).rgb;

        // Cinematic directional twilight sweep transition
        float sweepCoord = (uv.x * 0.45 + (1.0 - uv.y) * 0.55);
        float blend = smoothstep(sweepCoord - 0.32, sweepCoord + 0.32, uMorph * 1.64 - 0.32);
        vec3 col = mix(colA, colB, blend);

        // Fine sparkling specular glints on water (high-frequency, no banding)
        float shimmerBand = exp(-pow((uv.x - 0.17) / 0.15, 2.0)) * sMask;
        float fineGlint = pow(max(0.0, sin(uv.x * 260.0 + uTime * 1.6) * sin(uv.y * 340.0 - uTime * 1.9)), 12.0);
        col += uGlintCol * shimmerBand * fineGlint * (uGlintInt * 0.75);

        float poolGlint = pow(max(0.0, sin(uv.x * 210.0 + uTime * 1.4) * cos(uv.y * 240.0 - uTime * 1.2)), 14.0);
        col += uGlintCol * pMask * poolGlint * (uGlintInt * 0.5);

        // Gentle warm atmospheric sun-breath along the left horizon
        float horizonGlow = exp(-pow((uv.y - 0.52) / 0.16, 2.0)) * exp(-pow((uv.x - 0.12) / 0.35, 2.0));
        col += uGlintCol * horizonGlow * (0.035 + 0.015 * sin(uTime * 0.6)) * uGlintInt;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), planeMat);
  quad.frustumCulled = false;
  scene.add(quad);

  /* ---------------- 3D Floating Warm Bokeh / Dust Motes ---------------- */
  const moteCount = isMobile ? 45 : 90;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  const moteSize = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3 + 0] = (Math.random() - 0.5) * 9.0;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 5.0;
    motePos[i * 3 + 2] = Math.random() * 2.5;
    motePhase[i] = Math.random() * 100.0;
    moteSize[i] = 1.5 + Math.random() * 4.5;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhase, 1));
  moteGeo.setAttribute('aSize', new THREE.BufferAttribute(moteSize, 1));

  const moteUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(MODES.golden.mote) },
    uPR: { value: renderer.getPixelRatio() },
    uMouse: { value: new THREE.Vector2(0, 0) },
  };
  const motes = new THREE.Points(
    moteGeo,
    new THREE.ShaderMaterial({
      uniforms: moteUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uPR;
        uniform vec2 uMouse;
        attribute float aPhase, aSize;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.18 + aPhase) * 0.35 - uMouse.x * (0.25 + p.z * 0.18);
          p.y += sin(uTime * 0.27 + aPhase * 1.3) * 0.25 + uMouse.y * (0.18 + p.z * 0.12);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vAlpha = 0.2 + 0.8 * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase * 2.1));
          gl_PointSize = aSize * uPR * (6.5 / max(-mv.z, 1.0));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float soft = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor, soft * soft * vAlpha * 0.52);
        }
      `,
    })
  );
  motes.renderOrder = 2;
  scene.add(motes);

  /* ---------------- Subtle Twinkling Night Stars ---------------- */
  const starCount = isMobile ? 60 : 120;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  const starPhase = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3 + 0] = -4.2 + Math.random() * 5.8;
    starPos[i * 3 + 1] = 0.35 + Math.random() * 2.2;
    starPos[i * 3 + 2] = -0.5;
    starPhase[i] = Math.random() * 80.0;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  const starUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPR: { value: renderer.getPixelRatio() },
  };
  const stars = new THREE.Points(
    starGeo,
    new THREE.ShaderMaterial({
      uniforms: starUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uPR;
        attribute float aPhase;
        varying float vTwinkle;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vTwinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 2.2 + aPhase));
          gl_PointSize = (1.6 + fract(aPhase) * 1.8) * uPR;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(0.92, 0.96, 1.0, a * a * vTwinkle * uOpacity);
        }
      `,
    })
  );
  stars.renderOrder = 1;
  scene.add(stars);

  /* ---------------- Camera / Intro / Time-of-day state ---------------- */
  const rig = { intro: reduceMotion ? 1 : 0, scroll: 0 };
  const mouse = new THREE.Vector2(0, 0);
  const mouseLerp = new THREE.Vector2(0, 0);

  window.addEventListener(
    'pointermove',
    (e) => {
      mouse.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    },
    { passive: true }
  );

  let currentKey = 'golden';
  let targetKey = 'golden';
  let morph = 1;
  let morphStart = 0;
  const MORPH_MS = 1600;
  const fromMote = new THREE.Color(MODES.golden.mote);
  const toMote = new THREE.Color(MODES.golden.mote);
  const fromGlint = new THREE.Color(MODES.golden.glint);
  const toGlint = new THREE.Color(MODES.golden.glint);
  let fromStars = 0, toStars = 0;
  let fromGlintInt = MODES.golden.glintInt, toGlintInt = MODES.golden.glintInt;

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function setTime(name) {
    if (!MODES[name] || name === targetKey) return;
    const activeTex = textures[targetKey] || textures[currentKey] || textures.golden;
    const nextTex = textures[name];
    if (!nextTex) {
      loadTex(name).then(() => setTime(name));
      return;
    }
    uniforms.uTexA.value = activeTex;
    uniforms.uTexB.value = nextTex;
    uniforms.uMorph.value = 0;
    currentKey = targetKey;
    targetKey = name;
    morph = 0;
    morphStart = performance.now();

    fromMote.copy(moteUniforms.uColor.value);
    toMote.set(MODES[name].mote);
    fromGlint.copy(uniforms.uGlintCol.value);
    toGlint.set(MODES[name].glint);
    fromStars = starUniforms.uOpacity.value;
    toStars = MODES[name].stars;
    fromGlintInt = uniforms.uGlintInt.value;
    toGlintInt = MODES[name].glintInt;
  }

  /* ---------------- Resize & Visibility ---------------- */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', () => (visible = !document.hidden));

  /* ---------------- Boot textures & Loop ---------------- */
  loadTex('golden').then((t) => {
    if (t && t.image) {
      uniforms.uImgAspect.value = t.image.width / t.image.height;
    }
    uniforms.uTexA.value = t;
    uniforms.uTexB.value = t;
    // Preload dusk & night in background so switching is instant
    MODE_KEYS.slice(1).forEach(loadTex);
    if (!readyFired) {
      readyFired = true;
      onReady && onReady();
    }
  });

  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    if (!visible || !uniforms.uTexA.value) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (morph < 1) {
      morph = Math.min((performance.now() - morphStart) / MORPH_MS, 1);
      const k = ease(morph);
      uniforms.uMorph.value = k;
      moteUniforms.uColor.value.copy(fromMote).lerp(toMote, k);
      uniforms.uGlintCol.value.copy(fromGlint).lerp(toGlint, k);
      starUniforms.uOpacity.value = fromStars + (toStars - fromStars) * k;
      uniforms.uGlintInt.value = fromGlintInt + (toGlintInt - fromGlintInt) * k;
    }

    // Subtle organic breathing motion even when cursor is still
    const idleX = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.14;
    const idleY = reduceMotion ? 0 : Math.cos(t * 0.28) * 0.09;
    mouseLerp.lerp(new THREE.Vector2(mouse.x + idleX, mouse.y + idleY), 1 - Math.pow(0.002, dt));

    uniforms.uTime.value = t;
    uniforms.uMouse.value.copy(mouseLerp);
    moteUniforms.uTime.value = t;
    moteUniforms.uMouse.value.copy(mouseLerp);
    starUniforms.uTime.value = t;

    const introEase = ease(rig.intro);
    // Gentle cinematic pull-back during intro, then smooth push-in on scroll
    uniforms.uZoom.value = THREE.MathUtils.lerp(1.16, 1.05, introEase) + rig.scroll * 0.14;
    uniforms.uScroll.value = rig.scroll;

    renderer.render(scene, camera);
  }
  tick();

  return {
    setTime,
    setScroll: (p) => (rig.scroll = p),
    rig,
  };
}
