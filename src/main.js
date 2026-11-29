import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { destinations, villas, collections, services, tiers, testimonials, areas } from './data.js';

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
      <article class="dcard" data-cursor="Explore" data-dest="${d.name}" tabindex="0">
        <img src="${d.img}" alt="Luxury villas in ${d.name}" loading="lazy" />
        <span class="dcard__num">0${i + 1}</span>
        <span class="dcard__count">${d.villas}+ villas</span>
        <div class="dcard__body"><small>${d.country}</small><h3>${d.name}</h3><p>${d.blurb}</p></div>
      </article>`).join('') +
    `<article class="dcard dcard--all" data-open="enquiry" tabindex="0"><div><h3>Explore all<br/><em>destinations</em></h3><span class="round-btn">${icon('arrow')}</span></div></article>`;

  // villas
  const favs = getFavs();
  $('#villaGrid').innerHTML = villas.map((v) => `
    <article class="vcard" data-id="${v.id}" data-region="${v.region}" data-cursor="View">
      <div class="vcard__media">
        <img src="${v.img}" alt="${v.name}, ${v.place}" loading="lazy" />
        <span class="vcard__tag">${v.tag}</span>
        <button class="vcard__fav ${favs.includes(v.id) ? 'is-on' : ''}" aria-label="Save ${v.name}" data-fav="${v.id}">${icon('heart')}</button>
        <span class="vcard__area">${icon('area')}${v.area} m²</span>
        <span class="vcard__view">Quick view →</span>
      </div>
      <div class="vcard__body">
        <p class="vcard__place">${icon('pin')}${v.place}</p>
        <h3 class="vcard__name">${v.name}</h3>
        <div class="vcard__specs"><span>${icon('users')}${v.guests}</span><span>${icon('bed')}${v.beds}</span><span>${icon('bath')}${v.baths}</span></div>
        <div class="vcard__price"><small>${v.price ? 'From' : 'Price'}</small><b>${v.price ? fmt(v.price) + '<span>/ 7 nights</span>' : 'Upon request'}</b></div>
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
    `<li class="services__more reveal">…and many more, just ask.</li>`;

  // tiers
  $('#tiers').innerHTML = tiers.map((t) => `
    <article class="tier reveal ${t.featured ? 'tier--featured' : ''}">
      ${t.featured ? '<span class="tier__badge">Most complete</span>' : ''}
      <p class="tier__name">${t.name}</p>
      <div class="tier__price"><sup>€</sup>${t.price.toLocaleString('en-US')}<small> ${t.per || ''}</small></div>
      <p class="tier__desc">${t.desc}</p>
      <ul>${t.items.map((i) => `<li>${icon('check')}${i}</li>`).join('')}</ul>
      <button class="btn ${t.featured ? 'btn--gold' : ''}" data-open="enquiry" data-subject="${t.name}"><span>Choose plan</span>${icon('arrow')}</button>
    </article>`).join('');

  // reviews
  $('#reviewSlides').innerHTML = testimonials.map((t, i) => `
    <figure class="review ${i === 0 ? 'is-active' : ''}">
      <blockquote>${t.q.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ')}</blockquote>
      <footer><i></i><b>${t.a}</b><span>${t.m}</span></footer>
    </figure>`).join('');
  $('#revDots').innerHTML = testimonials.map((_, i) => `<button aria-label="Review ${i + 1}" class="${i === 0 ? 'is-active' : ''}"><i></i></button>`).join('');

  // destination dropdown
  $('#ddDest').innerHTML = `<button type="button" data-dest="All areas" class="is-sel">All areas</button>` +
    Object.entries(areas).map(([g, list]) => `<div class="dd__group">${g}</div>` + list.map((a) => `<button type="button" data-dest="${a}">${a}</button>`).join('')).join('');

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
  if (reduceMotion) return;
  lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
function scrollTo(target) {
  const el = typeof target === 'string' ? $(target) : target;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -20, duration: 1.6 });
  else el.scrollIntoView({ behavior: 'smooth' });
}

/* =========================================================
   Hero (Three.js 3D Villa Walkthrough)
   ========================================================= */
let hero = null;

function jumpToHeroProgress(targetP, duration = 2.1) {
  const wrap = $('#heroJourney');
  if (!wrap) return;
  const maxScroll = Math.max(1, wrap.offsetHeight - window.innerHeight);
  const y = wrap.offsetTop + targetP * maxScroll;
  if (lenis) lenis.scrollTo(y, { duration });
  else window.scrollTo({ top: y, behavior: 'smooth' });
}

const ROOM_CAPS = [
  {
    min: 0.17, max: 0.42,
    num: '02 · THE GRAND ENTRANCE',
    title: 'Hand-vetted architecture & privacy',
    desc: 'Every estate is inspected in person by our Palma team before it joins the collection.',
  },
  {
    min: 0.42, max: 0.74,
    num: '03 · THE GREAT SALON',
    title: 'Spaces that feel truly like home',
    desc: 'Sunlit living salons, private chefs & household teams tailored around how you travel.',
  },
  {
    min: 0.74, max: 0.98,
    num: '04 · THE SEA TERRACE',
    title: 'One trip. Endless horizons',
    desc: 'Step straight out to cliffside infinity pools, hidden coves & private yacht charters.',
  },
];

let activeCapIdx = -1;
let todMovePill = null;
let lastDocked = false;

function handleHeroFrame(p, hsOut, doorHovered) {
  const wrap = $('#heroJourney');
  const maxWalk = wrap ? Math.max(1, wrap.offsetHeight - window.innerHeight) : 1;
  const overPx = Math.max(0, window.scrollY - maxWalk);
  const inHoverPage = overPx > 45;

  // 1. Fade & glide initial arrival headline + search bar as user walks toward front door
  const content = $('#heroContent');
  if (content) {
    if (p > 0.005 || inHoverPage) {
      const fade = inHoverPage ? 0 : Math.max(0, 1 - p / 0.13);
      content.style.opacity = fade;
      content.style.transform = `translate3d(0, ${-p * 340}px, 0)`;
      content.style.pointerEvents = fade > 0.15 ? 'auto' : 'none';
    } else if (hero && hero.rig.intro > 0.95) {
      content.style.opacity = '1';
      content.style.transform = 'translate3d(0, 0, 0)';
      content.style.pointerEvents = 'auto';
    }
  }
  const search = $('#search');
  if (search) {
    const away = p > 0.065 || inHoverPage;
    if (away && !search.classList.contains('is-away')) {
      $$('.dd.is-open').forEach((d) => d.classList.remove('is-open'));
    }
    search.classList.toggle('is-away', away);
  }

  // Soften hero directional text scrim once inside Salon & Sea Terrace; bring in subtle radial contrast veil as page content hovers over Sea Terrace
  const shadeAmt = inHoverPage ? 0.18 : p < 0.20 ? 1 : Math.max(0.22, 1 - ((p - 0.20) / 0.25) * 0.78);
  $('#heroShade')?.style.setProperty('--shade', shadeAmt.toFixed(3));

  const veilAmt = Math.min(1, overPx / Math.max(1, window.innerHeight * 0.55));
  $('#heroVeil')?.style.setProperty('--veil', veilAmt.toFixed(3));

  // Dock Time-of-Day switcher compactly in top-right once hovering page content begins
  const tod = $('#tod');
  if (tod && inHoverPage !== lastDocked) {
    lastDocked = inHoverPage;
    tod.classList.toggle('is-docked', inHoverPage);
    if (todMovePill) setTimeout(() => todMovePill($('.tod__btn.is-active')), 60);
  }

  // 2. Scroll cue & Skip pill (hide once page content starts hovering over the Sea Terrace)
  $('#walkCue')?.classList.toggle('is-hidden', p > 0.05 || inHoverPage);
  $('#skipWalk')?.classList.toggle('is-visible', p > 0.08 && p < 0.96 && !inHoverPage);

  // 3. Interactive Chapter Rail (visible during walkthrough, hides cleanly once hovering sections enter)
  const journey = $('#journey');
  if (journey) {
    journey.classList.toggle('is-visible', p > 0.055 && !inHoverPage);
    $('#journeyFill').style.transform = `scaleY(${p.toFixed(3)})`;
    const activeStep = p < 0.16 ? 0 : p < 0.40 ? 1 : p < 0.72 ? 2 : 3;
    $$('.journey__step', journey).forEach((btn, idx) => btn.classList.toggle('is-active', idx === activeStep));
  }

  // 4. Dynamic Room Story Caption (shows up to 1.00 on Sea Terrace, then fades out cleanly as #intro hovers up)
  const capEl = $('#roomCap');
  if (capEl) {
    const idx = inHoverPage ? -1 : ROOM_CAPS.findIndex((c) => p >= c.min && p <= (c.max === 0.98 ? 1.01 : c.max));
    if (idx === -1) {
      capEl.classList.remove('is-visible');
      activeCapIdx = -1;
    } else {
      if (idx !== activeCapIdx) {
        activeCapIdx = idx;
        const c = ROOM_CAPS[idx];
        $('#roomCapNum').textContent = c.num;
        $('#roomCapTitle').textContent = c.title;
        $('#roomCapDesc').textContent = c.desc;
      }
      capEl.classList.add('is-visible');
    }
  }

  // 5. Update 3D-projected spatial hotspots
  if (hsOut) {
    hsOut.forEach((h) => {
      const el = $('#' + h.id);
      if (!el) return;
      const visible = h.show && !inHoverPage;
      el.classList.toggle('is-on', visible);
      if (visible) {
        el.style.left = `${h.x.toFixed(2)}%`;
        el.style.top = `${h.y.toFixed(2)}%`;
      } else {
        el.classList.remove('is-open');
      }
    });
  }
  $('#hs-door')?.classList.toggle('is-peek', !!doorHovered && !inHoverPage);
}

async function initHero() {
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
      onEnterClick: () => jumpToHeroProgress(0.54, 2.4),
      onFrame: handleHeroFrame,
    });
  });
}

function heroIntro() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  if (hero) tl.to(hero.rig, { intro: 1, duration: reduceMotion ? 0 : 2.8, ease: 'power3.inOut' }, 0);
  tl.to('.hero__title .word', { y: 0, duration: 1.5, stagger: 0.07 }, 0.6)
    .to('[data-hero-fade]', { opacity: 1, y: 0, duration: 1.3, stagger: 0.09 }, 1.1)
    .to('.nav', { opacity: 1, y: 0, duration: 1.1 }, 0.9)
    .add(() => $('#anna').classList.add('is-ready'), 2.1);

  // 1. Scrub the 3D walkthrough from Courtyard (0%) -> Front Doors -> Great Salon -> Sea Terrace (100%)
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

  // Interactive controls inside the walkthrough
  $('#heroStepIn')?.addEventListener('click', () => jumpToHeroProgress(0.54, 2.4));
  $('#hs-door')?.addEventListener('click', () => jumpToHeroProgress(0.54, 2.4));
  $$('.journey__step').forEach((btn) => {
    btn.addEventListener('click', () => jumpToHeroProgress(parseFloat(btn.dataset.jump), 1.9));
  });
  $$('.hs__btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const parent = btn.closest('.hs');
      const open = !parent.classList.contains('is-open');
      $$('.hs.is-open').forEach((x) => x.classList.remove('is-open'));
      parent.classList.toggle('is-open', open);
    });
  });
}

function initTimeOfDay() {
  const btns = $$('.tod__btn');
  const pill = $('.tod__pill');
  const move = (b) => {
    if (!b) return;
    const i = btns.indexOf(b);
    const horizontal = isMobile() || $('#tod')?.classList.contains('is-docked');
    if (horizontal) pill.style.transform = `translateX(${b.offsetLeft - 4}px)`;
    else pill.style.transform = `translateY(${i * (b.offsetHeight + 4)}px)`;
  };
  todMovePill = move;
  btns.forEach((b) => b.addEventListener('click', () => {
    btns.forEach((x) => x.classList.toggle('is-active', x === b));
    move(b);
    hero && hero.setTime(b.dataset.time);
  }));
  window.addEventListener('resize', () => move($('.tod__btn.is-active')));
  requestAnimationFrame(() => move(btns[0]));
}

/* =========================================================
   Preloader
   ========================================================= */
async function runLoader() {
  const counter = { v: 0 };
  const heroReady = initHero();
  const fake = gsap.to(counter, {
    v: 92, duration: 1.6, ease: 'power2.out',
    onUpdate: () => { $('#loaderCount').textContent = Math.round(counter.v); gsap.set('#loaderBar', { scaleX: counter.v / 100 }); },
  });
  await Promise.all([heroReady, fake.then ? fake.then() : null, document.fonts ? document.fonts.ready : null]);
  await gsap.to(counter, { v: 100, duration: 0.35, onUpdate: () => { $('#loaderCount').textContent = Math.round(counter.v); gsap.set('#loaderBar', { scaleX: counter.v / 100 }); } });

  gsap.set('.nav', { opacity: 0, y: -20 });
  const tl = gsap.timeline();
  tl.to('.loader__inner', { opacity: 0, y: -30, duration: 0.55, ease: 'power3.in' })
    .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.0, ease: 'expo.inOut' }, '-=0.1')
    .add(() => {
      document.body.classList.remove('is-loading');
      $('#loader').remove();
      lenis && lenis.start();
      ScrollTrigger.refresh();
    })
    .add(heroIntro, '-=0.85');
}

/* =========================================================
   Scroll animations
   ========================================================= */
function initAnimations() {
  // 1. Register pinned horizontal #destinations FIRST (so pin-spacer height exists before downstream triggers measure positions)
  ScrollTrigger.matchMedia({
    '(min-width: 821px)': () => {
      const track = $('#destTrack');
      const cards = $$('.dcard', track);
      const skewQuick = cards.map((c) => gsap.quickTo(c, 'skewX', { duration: 0.45, ease: 'power3.out' }));
      const dist = () => track.scrollWidth - window.innerWidth;
      const tween = gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '#destinations', pin: '.dest__pin', start: 'top top', end: () => '+=' + dist(),
          scrub: 0.8, invalidateOnRefresh: true, refreshPriority: 1,
          onUpdate: (s) => {
            const i = Math.min(destinations.length, Math.floor(s.progress * destinations.length) + 1);
            $('#destIndex').textContent = String(i).padStart(2, '0');
            gsap.set('#destBar', { scaleX: 0.16 + s.progress * 0.84 });
            const sk = gsap.utils.clamp(-4, 4, -s.getVelocity() / 650);
            skewQuick.forEach((fn) => fn(sk));
          },
        },
      });
      $$('.dcard img').forEach((img) => {
        gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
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
        scrollTrigger: { trigger: introStmt, start: 'top 86%', end: 'bottom 52%', scrub: 0.5 },
      }
    );
  }

  // split headings
  $$('.split').forEach((el) => {
    splitWords(el);
    gsap.from(el.querySelectorAll('.sl > span'), {
      yPercent: 110, rotate: 3, duration: 1.3, ease: 'expo.out', stagger: 0.04,
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });

  // reveals
  ScrollTrigger.batch('.reveal', {
    start: 'top 94%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, overwrite: true }),
    onEnterBack: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.05, overwrite: true }),
  });

  // curtain image reveals
  $$('.img-reveal').forEach((el) => {
    gsap.fromTo(el, { '--curtain': 1 }, { '--curtain': 0, duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });

  // parallax images
  $$('[data-speed]').forEach((img) => {
    const speed = parseFloat(img.dataset.speed);
    gsap.fromTo(img, { yPercent: -speed * 50 }, {
      yPercent: speed * 50, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // counters
  $$('[data-count]').forEach((el) => {
    const o = { v: 0 };
    gsap.to(o, {
      v: +el.dataset.count, duration: 2.4, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      onUpdate: () => (el.textContent = Math.round(o.v)),
    });
  });

  // villa cards stagger in
  gsap.set('.vcard', { opacity: 0, y: 42 });
  ScrollTrigger.batch('.vcard', {
    start: 'top 98%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.0, ease: 'expo.out', stagger: 0.08, overwrite: true }),
    onEnterBack: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.05, overwrite: true }),
  });

  // badge rotation boost on scroll
  gsap.to('.badge-rot', { rotate: 180, ease: 'none', scrollTrigger: { trigger: '#experience', start: 'top bottom', end: 'bottom top', scrub: true } });

  // cinematic framed window (expands into a hovering panoramic frame leaving the Sea Terrace visible around all 4 edges)
  const frame = $('.cine__frame');
  const text = $('.cine__text');
  ScrollTrigger.create({
    trigger: '#cine', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: ({ progress: p }) => {
      const k = gsap.parseEase('power2.inOut')(Math.min(p / 0.6, 1));
      frame.style.setProperty('--ci', `${24 - 14 * k}%`);
      frame.style.setProperty('--cx', `${28 - 21 * k}%`);
      frame.style.setProperty('--cr', `28px`);
      frame.style.setProperty('--cs', 1.26 - 0.22 * k);
      frame.style.setProperty('--co', 0.18 + 0.26 * k);
      text.style.setProperty('--ct', Math.max(0, Math.min((p - 0.42) / 0.3, 1)));
    },
  });

  // progress bar
  gsap.to('#progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
}

/* =========================================================
   Nav
   ========================================================= */
function initNav() {
  const nav = $('#nav');
  let last = 0;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (s) => {
      const y = s.scroll();
      const inHeroWalk = y < ($('#heroJourney')?.offsetHeight || 900) - 120;
      nav.classList.toggle('is-scrolled', y > 40);
      if (!document.body.classList.contains('menu-open')) {
        nav.classList.toggle('is-hidden', !inHeroWalk && y > last && y > 500);
      }
      last = y;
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
    '#navCta span': 'Planificar estancia', '#heroExplore span': 'Explorar villas', '#heroStepIn span': 'Entrar a la villa',
    '.hero__sub': 'Haz scroll para cruzar las puertas de entrada, o descubre más de 200 villas seleccionadas con concierge dedicado.',
    '#searchBtn span': 'Buscar villas',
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
   Cursor + magnetic + tilt
   ========================================================= */
function initPointer() {
  if (window.matchMedia('(hover: none)').matches) return;
  const cursor = $('#cursor');
  const label = $('#cursorLabel');
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); });

  document.addEventListener('pointerover', (e) => {
    const view = e.target.closest('[data-cursor]');
    const hov = e.target.closest('a, button, .mq, input, textarea');
    cursor.classList.toggle('is-view', !!view && !hov);
    cursor.classList.toggle('is-hover', !!hov);
    if (view) label.textContent = view.dataset.cursor;
  });

  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.25, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.6, ease: 'power3' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }));
  });

  $$('.vcard').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(card, { rotateY: px * 8, rotateX: -py * 8, transformPerspective: 900, duration: 0.6, ease: 'power3' });
    });
    card.addEventListener('pointerleave', () => gsap.to(card, { rotateY: 0, rotateX: 0, duration: 1, ease: 'elastic.out(1, 0.5)' }));
  });
}

/* =========================================================
   Villas: favourites, filter, quick view
   ========================================================= */
const FAV_KEY = 'iv-favs';
function getFavs() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; } }
function setFavs(f) { localStorage.setItem(FAV_KEY, JSON.stringify(f)); $('#favCount').textContent = f.length; }

function filterVillas(filter) {
  $$('.chip').forEach((c) => c.classList.toggle('is-active', c.dataset.filter === filter));
  const favs = getFavs();
  const cards = $$('.vcard');
  gsap.to(cards, {
    opacity: 0, y: 20, duration: 0.3, stagger: 0.03,
    onComplete: () => {
      let shown = 0;
      cards.forEach((c) => {
        const ok = filter === 'all' || (filter === 'fav' ? favs.includes(c.dataset.id) : c.dataset.region === filter);
        c.classList.toggle('is-hidden', !ok);
        if (ok) shown++;
      });
      $('.villa-grid .empty')?.remove();
      if (!shown) $('#villaGrid').insertAdjacentHTML('beforeend', `<p class="empty">${filter === 'fav' ? 'Tap the heart on any villa to save it here.' : 'More villas in this region coming soon. Ask our team!'}</p>`);
      gsap.fromTo(cards.filter((c) => !c.classList.contains('is-hidden')), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.07 });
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
      toast(f.includes(id) ? 'Saved to your shortlist ♥' : 'Removed from shortlist');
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
    setTimeout(() => filterVillas(has ? d.dataset.dest : 'all'), 900);
    if (!has) toast(`Our ${d.dataset.dest} collection is shared on request. Ask Anna!`);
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
      <div class="qv__price"><span class="vcard__price"><small>${v.price ? 'From / 7 nights' : 'Price'}</small></span><b>${v.price ? fmt(v.price) : 'Upon request'}</b></div>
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
  setTimeout(() => m.querySelector('input, button.modal__close')?.focus(), 300);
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
      if (subj) $('#eMsg').value = `I'm interested in ${subj}. `;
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
      $$('.dd.is-open').forEach((d) => d.classList.remove('is-open'));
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
        gsap.fromTo(form, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' });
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
    if (!/^\S+@\S+\.\S+$/.test(v)) return toast('Please enter a valid email');
    e.target.reset();
    toast('Welcome to Insider Villas ✦ Check your inbox');
  });
}

/* =========================================================
   Search bar
   ========================================================= */
function initSearch() {
  const today = new Date();
  const fmtD = (d) => d.toISOString().slice(0, 10);
  const ci = $('#checkin'), co = $('#checkout');
  ci.min = fmtD(today);
  ci.value = fmtD(new Date(today.getTime() + 7 * 864e5));
  co.value = fmtD(new Date(today.getTime() + 14 * 864e5));
  ci.addEventListener('change', () => {
    co.min = ci.value;
    if (co.value <= ci.value) co.value = fmtD(new Date(new Date(ci.value).getTime() + 7 * 864e5));
  });

  $$('[data-dd]').forEach((field) => {
    const dd = $('.dd', field);
    $('.search__value', field).addEventListener('click', (e) => {
      e.stopPropagation();
      $$('.dd.is-open').forEach((d) => d !== dd && d.classList.remove('is-open'));
      dd.classList.toggle('is-open');
    });
    dd.addEventListener('click', (e) => e.stopPropagation());
  });
  document.addEventListener('click', () => $$('.dd.is-open').forEach((d) => d.classList.remove('is-open')));

  $('#ddDest').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dest]');
    if (!b) return;
    $$('#ddDest button').forEach((x) => x.classList.toggle('is-sel', x === b));
    $('#destValue').textContent = b.dataset.dest;
    $('#ddDest').classList.remove('is-open');
  });
  $('#ddPrice').addEventListener('click', (e) => {
    const b = e.target.closest('[data-price]');
    if (!b) return;
    $('#priceValue').textContent = b.dataset.price;
    $('#ddPrice').classList.remove('is-open');
  });
  const g = { adults: 2, kids: 0 };
  $('#ddGuests').addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const [k, d] = b.dataset.step.split(':');
    g[k] = Math.max(k === 'adults' ? 1 : 0, Math.min(34, g[k] + +d));
    $('#' + k).textContent = g[k];
    const t = g.adults + g.kids;
    $('#guestValue').textContent = `${t} guest${t > 1 ? 's' : ''}`;
  });

  $('#search').addEventListener('submit', (e) => {
    e.preventDefault();
    const dest = $('#destValue').textContent;
    const region = villas.find((v) => v.region === dest || v.place.includes(dest))?.region;
    scrollTo('#villas');
    setTimeout(() => filterVillas(region || 'all'), 1000);
    toast(dest === 'All areas' ? 'Showing our latest villas' : region ? `Villas in ${dest}` : `${dest}: our team will send a tailored shortlist`);
  });
}

/* =========================================================
   Concierge image swap
   ========================================================= */
function initConcierge() {
  const img = $('#concImg');
  $$('.service[data-img]').forEach((s) => s.addEventListener('pointerenter', () => {
    if (img.getAttribute('src') === s.dataset.img) return;
    gsap.to(img, { opacity: 0, scale: 1.04, duration: 0.25, onComplete: () => { img.src = s.dataset.img; gsap.to(img, { opacity: 1, scale: 1, duration: 0.6 }); } });
  }));
}

/* =========================================================
   Reviews slider
   ========================================================= */
function initReviews() {
  const slides = $$('.review');
  const dots = $$('#revDots button');
  let i = 0, timer;
  const show = (n) => {
    const prev = slides[i];
    i = (n + slides.length) % slides.length;
    gsap.to(prev.querySelectorAll('.w'), { opacity: 0, y: -10, filter: 'blur(6px)', duration: 0.4, stagger: 0.005, onComplete: () => prev.classList.remove('is-active') });
    const cur = slides[i];
    setTimeout(() => {
      cur.classList.add('is-active');
      gsap.fromTo(cur.querySelectorAll('.w'), { opacity: 0, y: 18, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out', stagger: 0.018 });
      gsap.fromTo(cur.querySelector('footer'), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.8, delay: 0.4 });
    }, 420);
    dots.forEach((d, k) => { d.classList.remove('is-active'); void d.offsetWidth; d.classList.toggle('is-active', k === i); });
    clearTimeout(timer);
    timer = setTimeout(() => show(i + 1), 7000);
  };
  $('#revNext').addEventListener('click', () => show(i + 1));
  $('#revPrev').addEventListener('click', () => show(i - 1));
  dots.forEach((d, k) => d.addEventListener('click', () => show(k)));
  ScrollTrigger.create({
    trigger: '#reviews', start: 'top 70%', once: true,
    onEnter: () => {
      gsap.fromTo(slides[0].querySelectorAll('.w'), { opacity: 0, y: 18, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out', stagger: 0.018 });
      timer = setTimeout(() => show(1), 7000);
    },
  });
}

/* =========================================================
   Ask Anna
   ========================================================= */
function initAnna() {
  const root = $('#anna'), body = $('#annaBody');
  const toggle = (open) => { root.classList.toggle('is-open', open); $('#annaPanel').setAttribute('aria-hidden', !open); if (open) setTimeout(() => $('#annaInput').focus(), 300); };
  $('#annaFab').addEventListener('click', () => toggle(!root.classList.contains('is-open')));
  $('#annaClose').addEventListener('click', () => toggle(false));
  const replies = [
    [/villa|stay|house|book/i, 'Lovely! Share your dates, group size and rough weekly budget, and I’ll send a shortlist of personally vetted villas within 24h. You can also use the search bar above.'],
    [/yacht|boat|sail|charter/i, 'We charter yachts, speedboats and catamarans across the Med, Indian Ocean and Caribbean. Boat concierge starts at €349. Shall I open an enquiry for you?'],
    [/chef|food|dinner|restaurant|table/i, 'Our private chefs include some of the world’s top culinary talent, and we can secure the hardest tables on the island. The Plus Concierge (€849) includes priority reservations.'],
    [/jet|heli|fly|flight/i, 'Private jet & helicopter coordination is part of our €849 travel planning service, aligned with your villa and transfers.'],
    [/human|call|phone|speak|person/i, 'Of course! Call us on +34 605 92 58 87 or email villas@insidervillas.com. A real person always answers.'],
    [/price|cost|budget|€/i, 'Villas range from about €4,000 to €300,000 per week. Booking through us is free, and concierge packages start at €349.'],
  ];
  const send = (text) => {
    if (!text.trim()) return;
    body.insertAdjacentHTML('beforeend', `<div class="msg msg--out"></div>`);
    body.lastElementChild.textContent = text;
    body.insertAdjacentHTML('beforeend', `<div class="msg msg--in msg--typing"><i></i><i></i><i></i></div>`);
    body.scrollTop = body.scrollHeight;
    setTimeout(() => {
      body.querySelector('.msg--typing')?.remove();
      const r = replies.find(([re]) => re.test(text))?.[1] || 'Thank you! A member of our concierge team will follow up shortly. Meanwhile, feel free to tell us your dates and destination.';
      body.insertAdjacentHTML('beforeend', `<div class="msg msg--in">${r}</div>`);
      body.scrollTop = body.scrollHeight;
    }, 1100);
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
initPointer();
initVillas();
initModals();
initSearch();
initConcierge();
initReviews();
initAnna();
runLoader();
window.addEventListener('load', () => ScrollTrigger.refresh());
