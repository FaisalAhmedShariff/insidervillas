import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { destinations, villas, collections, services, tiers, testimonials } from './data.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const isMobile = () => window.matchMedia('(max-width: 820px)').matches;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = (id) => `<svg><use href="#i-${id}"/></svg>`;
const fmt = (n) => '€' + n.toLocaleString('en-US').replace(/,/g, ' ');

/* =========================================================
   Render dynamic content
   ========================================================= */
function renderContent() {
  // destinations
  $('#destTrack').innerHTML =
    destinations.map((d, i) => `
      <article class="dcard" data-dest="${d.name}" tabindex="0">
        <img src="${d.img}" alt="Luxury villas in ${d.name}" loading="lazy" decoding="async" />
        <span class="dcard__num">0${i + 1}</span>
        <span class="dcard__count">${d.villas}+ villas</span>
        <div class="dcard__body"><small>${d.country}</small><h3>${d.name}</h3><p>${d.blurb}</p></div>
      </article>`).join('') +
    `<article class="dcard dcard--all" data-open="enquiry" tabindex="0"><div><h3>Explore all<br/><em>destinations</em></h3><span class="round-btn">${icon('arrow')}</span></div></article>`;

  // villas
  const favs = getFavs();
  $('#villaGrid').innerHTML = villas.map((v) => `
    <article class="vcard" data-id="${v.id}" data-region="${v.region}">
      <div class="vcard__media">
        <img src="${v.img}" alt="${v.name}, ${v.place}" loading="lazy" decoding="async" />
        <span class="vcard__tag">${v.tag}</span>
        <button class="vcard__fav ${favs.includes(v.id) ? 'is-on' : ''}" aria-label="Save ${v.name}" data-fav="${v.id}">${icon('heart')}</button>
        <span class="vcard__area">${icon('area')}${v.area} m²</span>
        <span class="vcard__view">View residence →</span>
      </div>
      <div class="vcard__body">
        <p class="vcard__place">${icon('pin')}${v.place}</p>
        <h3 class="vcard__name">${v.name}</h3>
        <div class="vcard__specs"><span>${icon('users')}${v.guests}</span><span>${icon('bed')}${v.beds}</span><span>${icon('bath')}${v.baths}</span></div>
        <div class="vcard__price"><small>${v.price ? 'From' : 'Tariff'}</small><b>${v.price ? fmt(v.price) + '<span>/ 7 nights</span>' : 'Upon request'}</b></div>
      </div>
    </article>`).join('');

  // marquee
  const half = Math.ceil(collections.length / 2);
  const row = (arr) => arr.map((c) => `<span class="mq" data-open="enquiry">${c}</span>`).join('');
  $('#marquee1 .marquee__inner').innerHTML = row(collections.slice(0, half)).repeat(2);
  $('#marquee2 .marquee__inner').innerHTML = row(collections.slice(half)).repeat(2);

  // services
  const imgs = ['concierge', 'concierge-2', 'concierge-3', 'experience', 'stroll', 'concierge-1', 'mallorca-bay', 'dsc8310'];
  $('#services').innerHTML = services.map((s, i) => `
    <li class="service reveal" data-img="images/${imgs[i]}.webp"><b>0${i + 1}</b><div><h3>${s.t}</h3><p>${s.d}</p></div>${icon('arrow')}</li>`).join('') +
    `<li class="services__more reveal">Bespoke requests arranged upon enquiry.</li>`;

  // tiers
  $('#tiers').innerHTML = tiers.map((t) => `
    <article class="tier reveal ${t.featured ? 'tier--featured' : ''}">
      ${t.featured ? '<span class="tier__badge">Recommended</span>' : ''}
      <p class="tier__name">${t.name}</p>
      <div class="tier__price"><sup>€</sup>${t.price.toLocaleString('en-US')}<small> ${t.per || ''}</small></div>
      <p class="tier__desc">${t.desc}</p>
      <ul>${t.items.map((i) => `<li>${icon('check')}${i}</li>`).join('')}</ul>
      <button class="btn ${t.featured ? 'btn--gold' : ''}" data-open="enquiry" data-subject="${t.name}"><span>Enquire</span>${icon('arrow')}</button>
    </article>`).join('');

  // reviews (clean typographic prose — zero per-word blur jitter)
  $('#reviewSlides').innerHTML = testimonials.map((t, i) => `
    <figure class="review ${i === 0 ? 'is-active' : ''}">
      <blockquote>${t.q}</blockquote>
      <footer><i></i><b>${t.a}</b><span>${t.m}</span></footer>
    </figure>`).join('');
  $('#revDots').innerHTML = testimonials.map((_, i) => `<button aria-label="Review ${i + 1}" class="${i === 0 ? 'is-active' : ''}"><i></i></button>`).join('');
  $('#year').textContent = new Date().getFullYear();
}

/* =========================================================
   Split text into masked words
   ========================================================= */
function splitWords(el) {
  const out = [];
  const walk = (node, wrapEm) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return out.push(' ');
          out.push(`<span class="sl"><span>${wrapEm ? `<em>${part}</em>` : part}</span></span>`);
        });
      } else if (n.nodeName === 'EM') walk(n, true);
      else if (n.nodeName === 'BR') out.push('<br/>');
      else walk(n, wrapEm);
    });
  };
  walk(el, false);
  el.innerHTML = out.join('');
}

/* =========================================================
   Smooth scroll
   ========================================================= */
let lenis;
function initScroll() {
  if (!reduceMotion) {
    lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1.0, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    lenis.stop();
  }
  gsap.ticker.add((t) => {
    if (lenis) lenis.raf(t * 1000);
    if (hero) hero.render(performance.now());
  });
  gsap.ticker.lagSmoothing(0);
}
function scrollTo(target) {
  const el = typeof target === 'string' ? $(target) : target;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -20, duration: 1.4 });
  else el.scrollIntoView({ behavior: 'smooth' });
}

/* =========================================================
   Hero (Three.js 3D Villa Walkthrough)
   ========================================================= */
let hero = null;
const heroDom = {
  wrap: null, content: null, cue: null, shade: null, veil: null,
  maxWalk: 1, vh: 1,
  lastFade: -1, lastTy: NaN, lastCueHidden: null, lastShade: -1, lastVeil: -1,
};

function cacheHeroMetrics() {
  heroDom.wrap = heroDom.wrap || $('#heroJourney');
  heroDom.content = heroDom.content || $('#heroContent');
  heroDom.cue = heroDom.cue || $('#scrollCue');
  heroDom.shade = heroDom.shade || $('#heroShade');
  heroDom.veil = heroDom.veil || $('#heroVeil');
  heroDom.vh = Math.max(1, window.innerHeight);
  heroDom.maxWalk = heroDom.wrap ? Math.max(1, heroDom.wrap.offsetHeight - heroDom.vh) : 1;
}
window.addEventListener('resize', cacheHeroMetrics, { passive: true });

function jumpToHeroProgress(targetP, duration = 3.4) {
  cacheHeroMetrics();
  if (!heroDom.wrap) return;
  const y = heroDom.wrap.offsetTop + targetP * heroDom.maxWalk;
  const cineEase = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  if (lenis) lenis.scrollTo(y, { duration, easing: cineEase });
  else window.scrollTo({ top: y, behavior: 'smooth' });
}

function handleHeroFrame(p) {
  if (!heroDom.wrap) cacheHeroMetrics();
  const scrollY = lenis ? lenis.scroll : window.scrollY;
  const overPx = Math.max(0, scrollY - heroDom.maxWalk);
  const inHoverPage = overPx > 45;

  // 1. Fade & glide arrival editorial lockup cleanly (dirty-checked — zero redundant DOM writes)
  const content = heroDom.content;
  if (content) {
    if (p > 0.003 || inHoverPage) {
      const fade = inHoverPage ? 0 : Math.max(0, 1 - p / 0.13);
      const ty = Math.round(-p * 190 * 10) / 10;
      if (Math.abs(fade - heroDom.lastFade) > 0.002) {
        content.style.opacity = fade.toFixed(3);
        content.style.pointerEvents = fade > 0.15 ? 'auto' : 'none';
        heroDom.lastFade = fade;
      }
      if (ty !== heroDom.lastTy) {
        content.style.transform = `translate3d(0, ${ty}px, 0)`;
        heroDom.lastTy = ty;
      }
    } else if (hero && hero.rig.intro > 0.95 && heroDom.lastFade !== 1) {
      content.style.opacity = '1';
      content.style.transform = 'translate3d(0, 0, 0)';
      content.style.pointerEvents = 'auto';
      heroDom.lastFade = 1;
      heroDom.lastTy = 0;
    }
  }

  // 2. Fade minimalist scroll hairline as soon as scrolling starts
  const cueHidden = p > 0.025 || inHoverPage || scrollY > 40;
  if (heroDom.cue && cueHidden !== heroDom.lastCueHidden) {
    heroDom.cue.classList.toggle('is-hidden', cueHidden);
    heroDom.lastCueHidden = cueHidden;
  }

  // 3. Soften corner contrast scrim inside the villa; bring in atmospheric veil when page content hovers
  const shadeAmt = inHoverPage ? 0.14 : p < 0.14 ? 1 : Math.max(0.16, 1 - ((p - 0.14) / 0.22) * 0.84);
  if (heroDom.shade && Math.abs(shadeAmt - heroDom.lastShade) > 0.003) {
    heroDom.shade.style.opacity = shadeAmt.toFixed(3);
    heroDom.lastShade = shadeAmt;
  }

  const veilAmt = Math.min(1, overPx / (heroDom.vh * 0.45));
  if (heroDom.veil && Math.abs(veilAmt - heroDom.lastVeil) > 0.003) {
    heroDom.veil.style.opacity = veilAmt.toFixed(3);
    heroDom.lastVeil = veilAmt;
  }
}

async function initHero() {
  cacheHeroMetrics();
  const canvas = $('#heroCanvas');
  const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
  if (!gl) {
    $('#hero').style.background = 'url(images/s3-golden.webp) center/cover';
    return Promise.resolve();
  }
  const { createHero } = await import('./hero.js');
  return new Promise((resolve) => {
    hero = createHero(canvas, {
      onReady: resolve,
      onFrame: handleHeroFrame,
      externalLoop: true,
    });
  });
}

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  if (hero) tl.to(hero.rig, { intro: 1, duration: reduceMotion ? 0 : 2.3, ease: 'power3.inOut' }, 0);
  tl.to('.hero__title .word', { y: 0, duration: 1.35, stagger: 0.065 }, 0.35)
    .to('[data-hero-fade]', { opacity: 1, y: 0, duration: 1.15, stagger: 0.08 }, 0.75)
    .to('.nav', { opacity: 1, y: 0, duration: 1.0 }, 0.6)
    .add(() => $('#anna').classList.add('is-ready'), 1.6);

  // 1. Scrub the 3D walkthrough from Courtyard (0%) -> Front Doors -> Entrance Hallway -> Great Salon -> Sea Terrace (100%)
  ScrollTrigger.create({
    trigger: '#heroJourney',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (s) => hero && hero.setScroll(s.progress),
    onLeave: () => hero && hero.setScroll(1),
  });

  // 2. Once inside the Sea Terrace, subtly drift over the infinity pool as all page content hovers above it
  ScrollTrigger.create({
    trigger: '#intro',
    start: 'top bottom',
    end: 'max',
    scrub: true,
    onUpdate: (s) => hero && hero.setPostScroll(s.progress),
    onLeaveBack: () => hero && hero.setPostScroll(0),
  });

  // Primary CTA glides smoothly all the way inside onto the Sea Terrace
  $('#heroStepIn')?.addEventListener('click', () => jumpToHeroProgress(1.0, 3.8));
}

function initTimeOfDay() {
  const btns = $$('.tod__btn');
  const pill = $('.tod__pill');
  const move = (b) => {
    if (!b || !pill) return;
    pill.style.transform = `translateX(${b.offsetLeft - 3}px)`;
  };
  btns.forEach((b) => b.addEventListener('click', () => {
    btns.forEach((x) => x.classList.toggle('is-active', x === b));
    move(b);
    hero && hero.setTime(b.dataset.time);
  }));
  window.addEventListener('resize', () => move($('.tod__btn.is-active')));
  requestAnimationFrame(() => move(btns[0]));
}

/* =========================================================
   Preloader (Brisk Executive Reveal)
   ========================================================= */
async function runLoader() {
  const counter = { v: 0 };
  const heroReady = initHero();
  const barTween = gsap.to(counter, {
    v: 90, duration: 0.55, ease: 'power2.out',
    onUpdate: () => { $('#loaderCount').textContent = Math.round(counter.v); gsap.set('#loaderBar', { scaleX: counter.v / 100 }); },
  });
  await Promise.all([heroReady, barTween.then ? barTween.then() : null]);
  await gsap.to(counter, { v: 100, duration: 0.2, onUpdate: () => { $('#loaderCount').textContent = Math.round(counter.v); gsap.set('#loaderBar', { scaleX: counter.v / 100 }); } });

  gsap.set('.nav', { opacity: 0, y: -16 });
  const tl = gsap.timeline();
  tl.to('.loader__inner', { opacity: 0, y: -20, duration: 0.35, ease: 'power2.in' })
    .to('.loader', { opacity: 0, duration: 0.65, ease: 'power2.inOut' }, '-=0.05')
    .add(() => {
      document.body.classList.remove('is-loading');
      $('#loader').remove();
      lenis && lenis.start();
      ScrollTrigger.refresh();
    })
    .add(heroIntro, '-=0.55');
}

/* =========================================================
   Scroll animations
   ========================================================= */
function initAnimations() {
  // 1. Register pinned horizontal #destinations FIRST (plumb vertical lines — anticipatePin prevents pin sticking)
  ScrollTrigger.matchMedia({
    '(min-width: 821px)': () => {
      const track = $('#destTrack');
      const idxEl = $('#destIndex');
      const barEl = $('#destBar');
      let lastIdx = -1;
      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const tween = gsap.to(track, {
        x: () => -dist(), ease: 'none', force3D: true,
        scrollTrigger: {
          trigger: '#destinations', pin: '.dest__pin', start: 'top top', end: () => '+=' + dist(),
          scrub: true, anticipatePin: 1, fastScrollEnd: true, invalidateOnRefresh: true, refreshPriority: 1,
          onUpdate: (s) => {
            const i = Math.min(destinations.length, Math.floor(s.progress * destinations.length) + 1);
            if (i !== lastIdx && idxEl) {
              idxEl.textContent = String(i).padStart(2, '0');
              lastIdx = i;
            }
            if (barEl) barEl.style.transform = `scaleX(${(0.16 + s.progress * 0.84).toFixed(4)})`;
          },
        },
      });
      $$('.dcard img').forEach((img) => {
        gsap.fromTo(img, { xPercent: -5 }, { xPercent: 5, ease: 'none', force3D: true, scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      });
    },
  });

  // 2. Scroll-scrubbed word-by-word manifesto illumination in #intro
  const introStmt = $('.intro__statement');
  if (introStmt) {
    introStmt.classList.remove('split');
    const words = [];
    const wrapNode = (node, inEm) => {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) words.push(' ');
            else words.push(`<span class="iw">${inEm ? `<em>${part}</em>` : part}</span>`);
          });
        } else if (n.nodeName === 'EM') wrapNode(n, true);
        else wrapNode(n, inEm);
      });
    };
    wrapNode(introStmt, false);
    introStmt.innerHTML = words.join('');
    gsap.fromTo(
      introStmt.querySelectorAll('.iw'),
      { opacity: 0.25 },
      {
        opacity: 1,
        stagger: 0.06,
        ease: 'none',
        scrollTrigger: { trigger: introStmt, start: 'top 86%', end: 'bottom 52%', scrub: true },
      }
    );
  }

  // split headings (composed vertical architectural reveal — zero playful rotation)
  $$('.split').forEach((el) => {
    splitWords(el);
    gsap.from(el.querySelectorAll('.sl > span'), {
      yPercent: 106, duration: 1.15, ease: 'expo.out', stagger: 0.032, force3D: true,
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });

  // reveals
  ScrollTrigger.batch('.reveal', {
    start: 'top 94%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.0, ease: 'expo.out', stagger: 0.07, force3D: true, overwrite: true }),
    onEnterBack: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.75, ease: 'expo.out', stagger: 0.05, force3D: true, overwrite: true }),
  });

  // curtain image reveals
  $$('.img-reveal').forEach((el) => {
    gsap.fromTo(el, { '--curtain': 1 }, { '--curtain': 0, duration: 1.25, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });

  // parallax images
  $$('[data-speed]').forEach((img) => {
    const speed = parseFloat(img.dataset.speed);
    gsap.fromTo(img, { yPercent: -speed * 50 }, {
      yPercent: speed * 50, ease: 'none', force3D: true,
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // counters
  $$('[data-count]').forEach((el) => {
    const o = { v: 0 };
    gsap.to(o, {
      v: +el.dataset.count, duration: 2.2, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      onUpdate: () => (el.textContent = Math.round(o.v)),
    });
  });

  // villa cards stagger in
  gsap.set('.vcard', { opacity: 0, y: 36 });
  ScrollTrigger.batch('.vcard', {
    start: 'top 98%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.95, ease: 'expo.out', stagger: 0.07, force3D: true, overwrite: true }),
    onEnterBack: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.75, ease: 'expo.out', stagger: 0.05, force3D: true, overwrite: true }),
  });

  // cinematic framed window (100% GPU-composited scale/opacity — zero clip-path repainting!)
  const frame = $('.cine__frame');
  const frameImg = frame?.querySelector('img');
  const text = $('.cine__text');
  const easeCine = gsap.parseEase('power2.inOut');
  if (frame && text) {
    ScrollTrigger.create({
      trigger: '#cine', start: 'top top', end: 'bottom bottom', scrub: true,
      onUpdate: ({ progress: p }) => {
        const k = easeCine(Math.min(p / 0.6, 1));
        const frameScale = 0.62 + 0.34 * k;
        frame.style.transform = `scale3d(${frameScale.toFixed(4)}, ${frameScale.toFixed(4)}, 1)`;
        if (frameImg) {
          const imgScale = 1.22 - 0.18 * k;
          frameImg.style.transform = `scale3d(${imgScale.toFixed(4)}, ${imgScale.toFixed(4)}, 1)`;
        }
        const ct = Math.max(0, Math.min((p - 0.40) / 0.30, 1));
        text.style.opacity = ct.toFixed(3);
        text.style.transform = `translate3d(0, ${((1 - ct) * 32).toFixed(1)}px, 0)`;
      },
    });
  }

  // progress bar
  gsap.to('#progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
}

/* =========================================================
   Nav
   ========================================================= */
function initNav() {
  const nav = $('#nav');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (s) => {
      nav.classList.toggle('is-scrolled', s.scroll() > 40);
    },
  });
  // active link
  $$('.nav__link').forEach((a) => {
    const sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('is-active', s.isActive) });
  });
  // anchor links
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    e.preventDefault();
    closeMenu();
    scrollTo(id);
  }));
  // burger
  $('#burger').addEventListener('click', () => {
    const open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    $('#burger').setAttribute('aria-expanded', open);
    $('#menu').setAttribute('aria-hidden', !open);
    open ? lenis && lenis.stop() : lenis && lenis.start();
  });
  // language
  const es = {
    '.nav__link[href="#villas"]': 'Villas', '.nav__link[href="#destinations"]': 'Destinos', '.nav__link[href="#collections"]': 'Colecciones',
    '.nav__link[href="#concierge"]': 'Concierge', '.nav__link[href="#yachts"]': 'Yates y Jets', '.nav__link[href="#reviews"]': 'Opiniones',
    '#navCta span': 'Planificar estancia', '#heroExplore span': 'Ver colección', '#heroStepIn span': 'Entrar',
    '#heroEyebrowText': 'Palma de Mallorca · Colección Privada',
  };
  const en = {};
  Object.keys(es).forEach((k) => (en[k] = $(k)?.textContent));
  let lang = 'en';
  $('#langToggle').addEventListener('click', () => {
    lang = lang === 'en' ? 'es' : 'en';
    const dict = lang === 'es' ? es : en;
    Object.entries(dict).forEach(([k, v]) => {
      const el = $(k);
      if (!el) return;
      gsap.to(el, { opacity: 0, y: -6, duration: 0.25, onComplete: () => { el.textContent = v; gsap.to(el, { opacity: 1, y: 0, duration: 0.4 }); } });
    });
    $$('#langToggle span').forEach((s, i) => s.classList.toggle('is-on', (i === 0) === (lang === 'en')));
  });
}
function closeMenu() {
  if (!document.body.classList.contains('menu-open')) return;
  document.body.classList.remove('menu-open');
  $('#burger').setAttribute('aria-expanded', false);
  lenis && lenis.start();
}

/* =========================================================
   Villas: shortlist, filter, residence dossier
   ========================================================= */
const FAV_KEY = 'iv-favs';
function getFavs() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; } }
function setFavs(f) { localStorage.setItem(FAV_KEY, JSON.stringify(f)); $('#favCount').textContent = f.length; }

function filterVillas(filter) {
  $$('.chip').forEach((c) => c.classList.toggle('is-active', c.dataset.filter === filter));
  const favs = getFavs();
  const cards = $$('.vcard');
  gsap.to(cards, {
    opacity: 0, y: 16, duration: 0.25, stagger: 0.025,
    onComplete: () => {
      let shown = 0;
      cards.forEach((c) => {
        const ok = filter === 'all' || (filter === 'fav' ? favs.includes(c.dataset.id) : c.dataset.region === filter);
        c.classList.toggle('is-hidden', !ok);
        if (ok) shown++;
      });
      $('.villa-grid .empty')?.remove();
      if (!shown) $('#villaGrid').insertAdjacentHTML('beforeend', `<p class="empty">${filter === 'fav' ? 'Select the bookmark icon on any residence to save it to your private shortlist.' : 'Additional estates in this region are shared privately upon enquiry.'}</p>`);
      gsap.fromTo(cards.filter((c) => !c.classList.contains('is-hidden')), { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.06 });
      ScrollTrigger.refresh();
    },
  });
}

function initVillas() {
  setFavs(getFavs());
  $('#chips').addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (c) filterVillas(c.dataset.filter);
  });
  $('#villaGrid').addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.stopPropagation();
      let f = getFavs();
      const id = fav.dataset.fav;
      f = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
      fav.classList.toggle('is-on', f.includes(id));
      setFavs(f);
      toast(f.includes(id) ? 'Added to your private shortlist' : 'Removed from shortlist');
      return;
    }
    const card = e.target.closest('.vcard');
    if (card) openVilla(card.dataset.id);
  });
  // destination cards → filter villas
  $('#destTrack').addEventListener('click', (e) => {
    const d = e.target.closest('[data-dest]');
    if (!d) return;
    const has = villas.some((v) => v.region === d.dataset.dest);
    scrollTo('#villas');
    setTimeout(() => filterVillas(has ? d.dataset.dest : 'all'), 850);
    if (!has) toast(`Our private ${d.dataset.dest} portfolio is shared upon request.`);
  });
}

function openVilla(id) {
  const v = villas.find((x) => x.id === id);
  if (!v) return;
  $('#qv').innerHTML = `
    <div class="qv__media"><img src="${v.img}" alt="${v.name}" /></div>
    <div class="qv__body">
      <p class="eyebrow"><span class="eyebrow__line"></span>${v.tag}</p>
      <p class="vcard__place">${icon('pin')}${v.place}</p>
      <h3>${v.name}</h3>
      <p>${v.desc}</p>
      <div class="qv__specs">
        <div>${icon('users')}<b>${v.guests}</b>Guests</div>
        <div>${icon('bed')}<b>${v.beds}</b>Bedrooms</div>
        <div>${icon('bath')}<b>${v.baths}</b>Baths</div>
        <div>${icon('area')}<b>${v.area}</b>m²</div>
      </div>
      <div class="qv__price"><span class="vcard__price"><small>${v.price ? 'From / 7 nights' : 'Tariff'}</small></span><b>${v.price ? fmt(v.price) : 'Upon request'}</b></div>
      <div class="qv__actions">
        <button class="btn btn--gold" data-open="enquiry" data-subject="${v.name}"><span>Request availability</span>${icon('arrow')}</button>
        <button class="round-btn vcard__fav ${getFavs().includes(v.id) ? 'is-on' : ''}" style="position:static;background:rgba(244,239,230,.06)" data-qvfav="${v.id}" aria-label="Save">${icon('heart')}</button>
      </div>
    </div>`;
  $('[data-qvfav]').addEventListener('click', (e) => {
    const b = e.currentTarget;
    $(`.vcard [data-fav="${v.id}"]`).click();
    b.classList.toggle('is-on', getFavs().includes(v.id));
  });
  openModal('villaModal');
}

/* =========================================================
   Modals + forms
   ========================================================= */
let lastFocus;
function openModal(id) {
  const m = $('#' + id);
  lastFocus = document.activeElement;
  $$('.modal.is-open').forEach((x) => x !== m && closeModal(x));
  m.classList.add('is-open');
  m.setAttribute('aria-hidden', 'false');
  lenis && lenis.stop();
  setTimeout(() => m.querySelector('input, button.modal__close')?.focus(), 250);
}
function closeModal(m) {
  m.classList.remove('is-open');
  m.setAttribute('aria-hidden', 'true');
  if (!$('.modal.is-open')) lenis && lenis.start();
  lastFocus && lastFocus.focus?.();
}

function initModals() {
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener) {
      e.preventDefault();
      const subj = opener.dataset.subject;
      $('#enqTitle').innerHTML = subj ? `Enquire: <em>${subj}</em>` : 'Plan your stay';
      if (subj) $('#eMsg').value = `I would like to enquire regarding ${subj}. `;
      const form = $('#enquiryForm');
      form.classList.remove('is-sent');
      openModal(opener.dataset.open);
    }
    if (e.target.closest('[data-close]')) closeModal(e.target.closest('.modal'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal.is-open').forEach(closeModal);
      closeMenu();
    }
  });

  const validate = (form) => {
    let ok = true;
    $$('[required]', form).forEach((f) => {
      const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value));
      f.closest('.field').classList.toggle('is-error', bad);
      if (bad) ok = false;
    });
    return ok;
  };
  [['#contactForm', false], ['#enquiryForm', true]].forEach(([sel, inModal]) => {
    const form = $(sel);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validate(form)) {
        const firstErr = form.querySelector('.field.is-error input, .field.is-error textarea');
        firstErr?.focus();
        return;
      }
      form.classList.add('is-sent');
      setTimeout(() => {
        form.reset();
        if (inModal) closeModal($('#enquiry'));
        setTimeout(() => form.classList.remove('is-sent'), inModal ? 600 : 4000);
      }, inModal ? 2600 : 0);
    });
    form.addEventListener('input', (e) => e.target.closest('.field')?.classList.remove('is-error'));
  });

  $('#newsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#newsEmail').value;
    if (!/^\S+@\S+\.\S+$/.test(v)) return toast('Please enter a valid email address');
    e.target.reset();
    toast('Thank you — you are subscribed to Private Dispatches');
  });
}

/* =========================================================
   Concierge image swap
   ========================================================= */
function initConcierge() {
  const img = $('#concImg');
  $$('.service[data-img]').forEach((s) => s.addEventListener('pointerenter', () => {
    if (img.getAttribute('src') === s.dataset.img) return;
    gsap.to(img, { opacity: 0, scale: 1.03, duration: 0.25, onComplete: () => { img.src = s.dataset.img; gsap.to(img, { opacity: 1, scale: 1, duration: 0.55 }); } });
  }));
}

/* =========================================================
   Reviews slider (Composed Editorial Cross-Fade)
   ========================================================= */
function initReviews() {
  const slides = $$('.review');
  const dots = $$('#revDots button');
  let i = 0, timer;
  const show = (n) => {
    const prev = slides[i];
    const nextIdx = (n + slides.length) % slides.length;
    if (nextIdx === i) return;
    i = nextIdx;
    gsap.to(prev, { opacity: 0, y: -8, duration: 0.38, ease: 'power2.inOut', onComplete: () => prev.classList.remove('is-active') });
    const cur = slides[i];
    cur.classList.add('is-active');
    gsap.fromTo(cur, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.65, delay: 0.18, ease: 'power2.out' });
    dots.forEach((d, k) => { d.classList.remove('is-active'); void d.offsetWidth; d.classList.toggle('is-active', k === i); });
    clearTimeout(timer);
    timer = setTimeout(() => show(i + 1), 7000);
  };
  $('#revNext').addEventListener('click', () => show(i + 1));
  $('#revPrev').addEventListener('click', () => show(i - 1));
  dots.forEach((d, k) => d.addEventListener('click', () => show(k)));
  ScrollTrigger.create({
    trigger: '#reviews', start: 'top 75%', once: true,
    onEnter: () => {
      gsap.fromTo(slides[0], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' });
      timer = setTimeout(() => show(1), 7000);
    },
  });
}

/* =========================================================
   Private Concierge Desk
   ========================================================= */
function initAnna() {
  const root = $('#anna'), body = $('#annaBody');
  const toggle = (open) => { root.classList.toggle('is-open', open); $('#annaPanel').setAttribute('aria-hidden', !open); if (open) setTimeout(() => $('#annaInput').focus(), 250); };
  $('#annaFab').addEventListener('click', () => toggle(!root.classList.contains('is-open')));
  $('#annaClose').addEventListener('click', () => toggle(false));
  const replies = [
    [/villa|stay|house|book|shortlist/i, 'Certainly. Share your preferred dates, guest count, and approximate weekly budget, and our Palma advisors will prepare a tailored shortlist within 24 hours.'],
    [/yacht|boat|sail|charter/i, 'We arrange crewed motor yachts, sailing yachts, and day tenders across the Balearics, Adriatic, Indian Ocean, and Caribbean. May we open a charter enquiry for you?'],
    [/chef|food|dinner|restaurant|table/i, 'Our culinary network includes private Michelin-pedigree chefs as well as priority reservations at the island’s most sought-after tables.'],
    [/jet|heli|fly|flight/i, 'Private aviation and helicopter transfers are coordinated directly alongside your estate arrival and ground logistics.'],
    [/human|call|phone|speak|person|advisor/i, 'You may reach our Palma desk directly on +34 605 92 58 87 or via villas@insidervillas.com.'],
    [/price|cost|budget|€/i, 'Private estates range from approximately €4,000 to €300,000 per week. Villa matching is complimentary; dedicated concierge tiers begin at €349.'],
  ];
  const send = (text) => {
    if (!text.trim()) return;
    body.insertAdjacentHTML('beforeend', `<div class="msg msg--out"></div>`);
    body.lastElementChild.textContent = text;
    body.insertAdjacentHTML('beforeend', `<div class="msg msg--in msg--typing"><i></i><i></i><i></i></div>`);
    body.scrollTop = body.scrollHeight;
    setTimeout(() => {
      body.querySelector('.msg--typing')?.remove();
      const r = replies.find(([re]) => re.test(text))?.[1] || 'Thank you. A senior advisor from our Palma desk will follow up shortly. Feel free to share your preferred dates and destination.';
      body.insertAdjacentHTML('beforeend', `<div class="msg msg--in">${r}</div>`);
      body.scrollTop = body.scrollHeight;
    }, 900);
  };
  $('#annaQuick').addEventListener('click', (e) => { if (e.target.matches('button')) send(e.target.textContent); });
  $('#annaForm').addEventListener('submit', (e) => { e.preventDefault(); send($('#annaInput').value); $('#annaInput').value = ''; });
}

/* =========================================================
   Toast
   ========================================================= */
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('is-show'), 2800);
}

/* =========================================================
   Boot
   ========================================================= */
renderContent();
initScroll();
initNav();
initTimeOfDay();
initAnimations();
initVillas();
initModals();
initConcierge();
initReviews();
initAnna();
runLoader();
window.addEventListener('load', () => ScrollTrigger.refresh());
