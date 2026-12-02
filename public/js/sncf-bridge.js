import { createSncfGlobe } from './globe-3d.js?v=world3d5';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TOP_REGIONS_IN_OFFICES = 3;
const TOP_REGIONS_IN_SIDEBAR = 4;
const GROUP_COLLAPSE_THRESHOLD = 15;
const GROUP_PREVIEW_COUNT = 12;

const CAROUSEL_AUTOPLAY_MS = 5000;
const NOTICE_STORAGE_KEY = 'sncf-careers-notice-dismissed';
const YOUTUBE_CASTEX_EMBED_URL =
  'https://www.youtube-nocookie.com/embed/vxKmB6tbtiY?autoplay=1&mute=0&controls=1&rel=0';

const HERO_Z = 16;
const HERO_R = 240;
const HERO_VISIBLE = 4;
const HERO_DRIFT = 2e-4;
const HERO_DAMPING = 0.92;
const HERO_TILT = [
  0.8, -0.6, 0.4, -0.8, 0.6, -0.4, 1, -0.8, 0.4, -0.6, 0.8, -0.4, 0.6, -1, 0.4, -0.6,
];

const CHIP_LABEL_CLASS =
  'group/chip flex h-8 cursor-pointer touch-manipulation items-baseline gap-1.5 rounded-full border px-3 py-1.5 text-marketing-foreground/70 text-sm/5 -tracking-[0.14px] border-marketing-foreground/12 bg-marketing-background transition-colors duration-200 has-[:focus-visible]:outline-marketing-foreground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 [@media(hover:hover)]:[&:not(:has(:checked)):hover]:text-marketing-foreground [@media(hover:hover)]:[&:not(:has(:checked)):hover]:border-marketing-foreground/24 has-[:checked]:border-marketing-foreground has-[:checked]:bg-marketing-foreground has-[:checked]:text-marketing-background has-[:disabled]:pointer-events-none has-[:disabled]:opacity-35';
const CHIP_COUNT_CLASS =
  'text-marketing-foreground/70 group-has-[:checked]/chip:text-marketing-background/70 text-xs/4 tabular-nums';

const RAIL_LINK_CLASS =
  'group/rail-link flex touch-manipulation items-center justify-between gap-3 text-marketing-foreground/70 text-sm/5 -tracking-[0.14px] transition-colors duration-200 focus-visible:outline-marketing-foreground focus-visible:outline-2 focus-visible:outline-offset-2 [@media(hover:hover)]:hover:text-marketing-foreground aria-disabled:pointer-events-none aria-disabled:opacity-35 border-marketing-foreground/12 bg-marketing-background min-h-11 rounded-full border px-3.5 py-2 whitespace-nowrap aria-[current=location]:border-marketing-foreground aria-[current=location]:bg-marketing-foreground aria-[current=location]:text-marketing-background lg:min-h-0 lg:items-baseline lg:rounded-none lg:border-0 lg:bg-transparent lg:py-1.5 lg:pr-3 lg:pl-4 lg:whitespace-normal lg:aria-[current=location]:text-marketing-foreground lg:aria-[current=location]:bg-transparent lg:relative lg:before:absolute lg:before:top-1.5 lg:before:bottom-1.5 lg:before:-left-px lg:before:w-0.5 lg:before:bg-marketing-foreground lg:before:origin-center lg:before:scale-y-0 lg:before:opacity-0 lg:before:transition-[scale,opacity] lg:before:duration-200 lg:aria-[current=location]:before:scale-y-100 lg:aria-[current=location]:before:opacity-100 lg:motion-reduce:before:transition-none';

const ROLE_ROW_LINK_CLASS =
  'group/marketing-button rounded-3 active:bg-marketing-border focus-visible:outline-marketing-foreground [@media(hover:hover)]:hover:bg-marketing-muted -mx-3 flex items-start gap-4 px-3 py-3 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 @3xl:items-center [@media(hover:hover)]:hover:duration-0';
const ROLE_BADGE_CLASS =
  'rounded-full border px-2 py-0.5 text-[13px]/[18px] -tracking-[0.13px] whitespace-nowrap bg-marketing-foreground/5 border-transparent transition-colors duration-150 [@media(hover:hover)]:group-hover/marketing-button:bg-marketing-background [@media(hover:hover)]:group-hover/marketing-button:duration-0 text-marketing-foreground/70';

const OFFICE_LINK_CLASS =
  'group/marketing-button -mx-3 grid grid-cols-[1fr_auto] items-baseline gap-4 rounded-3 px-3 py-1.5 active:bg-marketing-border focus-visible:outline-marketing-foreground [@media(hover:hover)]:hover:bg-marketing-muted transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 [@media(hover:hover)]:hover:duration-0';

const state = {
  allJobs: [],
  facets: {
    sectors: [],
    regions: [],
    contracts: [],
    companies: [],
    internationalCount: 0,
    internationalDestinations: [],
  },
  meta: null,
  isStaticMode: false,
  loading: true,
  error: null,
  query: '',
  selectedContract: '',
  selectedRegion: '',
  showAllRegions: false,
  expandedSectors: new Set(),
  activeSectorSlug: '',
  isRefreshing: false,
  activeJobId: null,
  drawerOpener: null,
  statsTargetOffers: 790,
  statsTargetCountries: 8,
  statsVisible: false,
  statsAnimated: false,
};

const detailCache = new Map();
let detailAbortController = null;
let scrollSpyObserver = null;
let copyTimer = null;
let refreshNoteTimer = null;
let globeController = null;

const dom = {
  header: document.querySelector('[data-sncf-header]'),
  mobileTrigger: document.getElementById('mobile-nav-trigger'),
  mobileNav: document.querySelector('[data-sncf-mobile-nav]'),

  heroStage: document.querySelector('[data-hero-stage]'),
  heroCards: Array.from(document.querySelectorAll('[data-hero-card]')),

  regionsList: document.querySelector('[data-sncf-regions-list]'),
  globeRoot: document.querySelector('[data-sncf-globe-root]'),
  globeCanvas: document.querySelector('[data-sncf-globe-canvas]'),
  globeSvg: document.querySelector('[data-sncf-globe-svg]'),
  globeChips: document.querySelector('[data-sncf-globe-chips]'),
  globeDrag: document.querySelector('[data-sncf-globe-drag]'),
  globeRecenter: document.querySelector('[data-sncf-globe-recenter]'),
  globeZoneBtns: Array.from(document.querySelectorAll('[data-sncf-globe-zone]')),

  videoCard: document.querySelector('[data-sncf-video-card]'),
  videoPreviewSlot: document.querySelector('[data-sncf-video-preview]'),
  videoPoster: document.querySelector('.sncf-video-poster'),
  videoOverlay: document.querySelector('[data-sncf-video-overlay]'),
  videoPlayBtn: document.querySelector('[data-sncf-video-play]'),

  carouselBox: document.querySelector('[data-sncf-carousel-box]'),
  carouselTrack: document.querySelector('[data-sncf-carousel-track]'),
  carouselPrev: document.querySelector('[data-sncf-carousel-prev]'),
  carouselNext: document.querySelector('[data-sncf-carousel-next]'),
  carouselSlides: Array.from(document.querySelectorAll('[data-sncf-slide]')),

  liveDot: document.querySelector('[data-sncf-live-dot]'),
  liveText: document.querySelector('[data-sncf-live-text]'),
  refreshBtn: document.querySelector('[data-sncf-refresh]'),
  footerRefreshLink: document.querySelector('[data-sncf-footer-refresh]'),

  searchInput: document.querySelector('[data-sncf-search]'),
  searchClear: document.querySelector('[data-sncf-search-clear]'),
  contractsBox: document.querySelector('[data-sncf-contracts]'),
  locationsBox: document.querySelector('[data-sncf-locations]'),
  teamsList: document.querySelector('[data-sncf-teams]'),

  liveCount: document.querySelector('[data-sncf-live-count]'),
  activeFiltersBar: document.querySelector('[data-sncf-active-filters]'),
  activeSummary: document.querySelector('[data-sncf-active-summary]'),
  resetAllBtn: document.querySelector('[data-sncf-reset-all]'),
  rolesContainer: document.querySelector('[data-sncf-roles-container]'),
  openRolesSection: document.getElementById('open-roles'),

  statsSection: document.querySelector('[data-sncf-stats]'),
  statOffers: document.querySelector('[data-sncf-stat-offers]'),
  statCountries:
    document.querySelector('[data-sncf-stat-countries]') ||
    document.querySelector('[data-sncf-stat-regions]'),

  drawerBackdrop: document.querySelector('[data-sncf-drawer-backdrop]'),
  drawer: document.querySelector('[data-sncf-drawer]'),
  drawerClose: document.querySelector('[data-sncf-drawer-close]'),
  drawerKicker: document.querySelector('[data-sncf-drawer-kicker]'),
  drawerTitle: document.querySelector('[data-sncf-drawer-title]'),
  drawerMeta: document.querySelector('[data-sncf-drawer-meta]'),
  drawerBody: document.querySelector('[data-sncf-drawer-body]'),
  drawerApply: document.querySelector('[data-sncf-drawer-apply]'),
  drawerOfficial: document.querySelector('[data-sncf-drawer-official]'),
  drawerCopy: document.querySelector('[data-sncf-drawer-copy]'),

  noticePopup: document.querySelector('[data-sncf-notice]'),
  noticeDismissBtns: Array.from(document.querySelectorAll('[data-sncf-notice-dismiss]')),
};

// --------------------------------------------------------------------------
// Safe DOM & Formatting Helpers (strict CSP, DOM APIs only)
// --------------------------------------------------------------------------

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toSlug(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isKeolisOffer(offer) {
  if (!offer) {
    return false;
  }
  return offer.source === 'keolis' || /^keolis\b/i.test(offer.companyLabel || offer.company || '');
}

function safeHttpsUrl(rawUrl, fallback = 'https://emploi.sncf.com') {
  if (typeof rawUrl !== 'string') {
    return fallback;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed.toLowerCase().startsWith('https://')) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : fallback;
  } catch {
    return fallback;
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined && text !== null) {
    node.textContent = String(text);
  }
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function clearNode(node) {
  if (!node) {
    return;
  }
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function formatNumber(n) {
  return new Intl.NumberFormat('fr-FR').format(Number(n) || 0);
}

function formatFrenchDate(iso) {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatTime(iso) {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function buildMorphingArrow() {
  const wrap = el('div', 'pt-px');
  const svg = svgEl('svg', {
    class:
      'sncf-arrow-svg transition-[translate,opacity] group-hover/marketing-button:translate-x-[2.5px] opacity-60 group-hover/marketing-button:opacity-100',
    width: '16',
    height: '16',
    viewBox: '0 0 16 16',
    fill: 'none',
    'aria-hidden': 'true',
  });
  const chevron = svgEl('path', {
    d: 'M6.5 5L9.5 8L6.5 11',
    stroke: 'currentColor',
    'stroke-width': '1.5',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  const stem = svgEl('path', {
    class:
      'sncf-arrow-stem [stroke-dashoffset:1] group-hover/marketing-button:[stroke-dashoffset:0] transition-[stroke-dashoffset]',
    d: 'M9.5 8L2.5 8',
    stroke: 'currentColor',
    'stroke-width': '1.5',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    pathLength: '1',
    'stroke-dasharray': '1 1',
  });
  svg.append(chevron, stem);
  wrap.append(svg);
  return wrap;
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// --------------------------------------------------------------------------
// Header Scroll Glass (> 4px) & Mobile Nav
// --------------------------------------------------------------------------

function initHeader() {
  if (dom.header) {
    const syncScroll = () => {
      if (window.scrollY > 4) {
        dom.header.setAttribute('data-scrolled', 'true');
      } else {
        dom.header.removeAttribute('data-scrolled');
      }
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
  }

  if (dom.mobileTrigger && dom.mobileNav) {
    const closeMobile = () => {
      dom.mobileNav.hidden = true;
      dom.mobileTrigger.setAttribute('aria-expanded', 'false');
    };

    dom.mobileTrigger.addEventListener('click', () => {
      const nextOpen = dom.mobileNav.hidden;
      dom.mobileNav.hidden = !nextOpen;
      dom.mobileTrigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    });

    dom.mobileNav.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        closeMobile();
      }
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !dom.mobileNav.hidden) {
        closeMobile();
      }
    });
  }
}

// --------------------------------------------------------------------------
// Hero — Exact Lovable 3D Fibonacci Sphere (ir() algorithm, 16 Photos)
// --------------------------------------------------------------------------

function initHeroSphere3D() {
  const stage = dom.heroStage;
  const cards = dom.heroCards;
  if (!stage || cards.length !== HERO_Z) {
    return;
  }

  const EXIT_MS = 800;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const points = Array.from({ length: HERO_Z }, (_, i) => {
    const y = 1 - (i / (HERO_Z - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    return {
      x: Math.cos(theta) * rad * HERO_R,
      y: y * HERO_R,
      z: Math.sin(theta) * rad * HERO_R,
    };
  });

  function rotatePoint(pt, rx, ry) {
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const x1 = pt.x * cosY - pt.z * sinY;
    const z1 = pt.x * sinY + pt.z * cosY;
    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const y2 = pt.y * cosX - z1 * sinX;
    const z2 = pt.y * sinX + z1 * cosX;
    return { x: x1, y: y2, z: z2 };
  }

  const rot = { x: 0, y: 0 };
  const vel = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0 };
  let isDragging = false;
  let activePointerId = null;
  let lastX = 0;
  let lastY = 0;
  let inView = true;
  let rafId = null;

  const reduced = prefersReducedMotion();
  const projected = new Array(HERO_Z);
  const order = Array.from({ length: HERO_Z }, (_, i) => i);

  // Exact Lovable renderQueue + 800ms exitingMap so fading cards always dissolve behind new cards
  const renderQueue = [];
  const activeSet = new Set();
  const exitingMap = new Map();

  function renderFrame(now) {
    for (let i = 0; i < HERO_Z; i += 1) {
      projected[i] = rotatePoint(points[i], rot.x, rot.y);
    }

    order.sort((a, b) => projected[b].z - projected[a].z);

    const nextActive = new Set();
    for (let rank = 0; rank < HERO_VISIBLE; rank += 1) {
      nextActive.add(order[rank]);
    }

    // Cards entering active set move to the top of renderQueue
    for (const idx of nextActive) {
      if (exitingMap.has(idx)) {
        exitingMap.delete(idx);
      }
      if (!activeSet.has(idx)) {
        activeSet.add(idx);
        const existingPos = renderQueue.indexOf(idx);
        if (existingPos !== -1) {
          renderQueue.splice(existingPos, 1);
        }
        renderQueue.push(idx);
      }
    }

    // Cards leaving active set stay in renderQueue at their older/lower z-index for 800ms
    for (const idx of Array.from(activeSet)) {
      if (!nextActive.has(idx)) {
        activeSet.delete(idx);
        exitingMap.set(idx, now);
      }
    }

    // Remove finished exiting cards after 800ms
    for (const [idx, exitAt] of exitingMap.entries()) {
      if (now - exitAt >= EXIT_MS) {
        exitingMap.delete(idx);
        const pos = renderQueue.indexOf(idx);
        if (pos !== -1) {
          renderQueue.splice(pos, 1);
        }
      }
    }

    for (let i = 0; i < HERO_Z; i += 1) {
      const p = projected[i];
      const card = cards[i];
      const isVisible = activeSet.has(i);
      const queuePos = renderQueue.indexOf(i);
      const baseTilt = HERO_TILT[i] || 0;
      const angle = reduced ? baseTilt : baseTilt + Math.sin(now * 6e-4 + i * 1.8) * 0.4;

      card.style.transform = `translate(-50%, -50%) translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0px) rotate(${angle.toFixed(2)}deg)`;
      card.style.zIndex = queuePos !== -1 ? String(100 + queuePos) : '0';
      card.style.opacity = isVisible ? '1' : '0';
      card.style.filter = isVisible ? 'none' : 'blur(8px)';
      card.style.pointerEvents = isVisible ? 'auto' : 'none';
    }
  }

  function tick() {
    rafId = null;
    if (!inView || document.hidden) {
      return;
    }

    if (!isDragging) {
      vel.y += HERO_DRIFT;
      vel.x += mouse.x * 3e-4;
      vel.y += mouse.y * 3e-4;
    }

    vel.x *= HERO_DAMPING;
    vel.y *= HERO_DAMPING;
    rot.x += vel.x;
    rot.y += vel.y;

    renderFrame(Date.now());
    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!reduced && rafId === null && inView && !document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    isDragging = true;
    activePointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture
    }
    startLoop();
  });

  stage.addEventListener('pointermove', (event) => {
    const rect = stage.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const nx = (event.clientX - rect.left) / rect.width - 0.5;
      const ny = (event.clientY - rect.top) / rect.height - 0.5;
      mouse.x = ny;
      mouse.y = nx;
    }

    if (isDragging && event.pointerId === activePointerId) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      vel.y = dx * 0.005;
      vel.x = dy * 0.005;
      if (reduced) {
        rot.y += vel.y * 3;
        rot.x += vel.x * 3;
        renderFrame(Date.now());
      }
    }
  });

  const endDrag = (event) => {
    if (isDragging && (activePointerId === null || event.pointerId === activePointerId)) {
      isDragging = false;
      activePointerId = null;
    }
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', () => {
    mouse.x = 0;
    mouse.y = 0;
  });

  renderFrame(Date.now());

  if (!reduced) {
    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            inView = entry.isIntersecting;
            if (inView) {
              startLoop();
            }
          }
        },
        { threshold: 0.02 },
      );
      io.observe(stage);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        startLoop();
      }
    });
    startLoop();
  }
}

// --------------------------------------------------------------------------
// Interactive 3D Vector Globe (#offices)
// --------------------------------------------------------------------------

function initGlobe3D() {
  if (!dom.globeRoot || !dom.globeCanvas || !dom.globeSvg || !dom.globeChips) {
    return;
  }

  const syncZonePills = (activeZone) => {
    for (const btn of dom.globeZoneBtns) {
      const isCurrent = btn.dataset.sncfGlobeZone === activeZone;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
    }
  };

  globeController = createSncfGlobe({
    rootEl: dom.globeRoot,
    canvasEl: dom.globeCanvas,
    svgEl: dom.globeSvg,
    chipsEl: dom.globeChips,
    dragEl: dom.globeDrag,
    recenterBtn: dom.globeRecenter,
    onZoneChange: syncZonePills,
    onSelectHub: (hub) => {
      if (hub.isInternational) {
        state.selectedRegion = hub.intlSlug || 'international';
      } else {
        state.selectedRegion = hub.regionSlug || '';
      }
      state.showAllRegions = true;
      renderOpenRoles();
      scrollToOpenRoles();
    },
  });

  for (const btn of dom.globeZoneBtns) {
    btn.addEventListener('click', () => {
      const zone = btn.dataset.sncfGlobeZone || 'europe';
      syncZonePills(zone);
      globeController?.focusZone(zone);
    });
  }
}

// --------------------------------------------------------------------------
// Jean Castex Official SNCF Video Player (Live Muted Preview -> Sound Player)
// --------------------------------------------------------------------------

function initVideoPlayer() {
  if (!dom.videoCard || !dom.videoOverlay) {
    return;
  }

  let playerMounted = false;

  function playVideo() {
    if (playerMounted) {
      return;
    }
    playerMounted = true;

    if (dom.videoPreviewSlot) {
      dom.videoPreviewSlot.remove();
    }
    if (dom.videoPoster) {
      dom.videoPoster.remove();
    }
    dom.videoOverlay.remove();

    const iframe = document.createElement('iframe');
    iframe.className = 'sncf-video-iframe';
    iframe.src = YOUTUBE_CASTEX_EMBED_URL;
    iframe.title = 'Cap sur la jeunesse ! — Jean Castex, PDG du groupe SNCF';
    iframe.allow =
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';

    dom.videoCard.append(iframe);
  }

  if (dom.videoPlayBtn) {
    dom.videoPlayBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      playVideo();
    });
  }
  dom.videoOverlay.addEventListener('click', playVideo);
}

// --------------------------------------------------------------------------
// Scroll Reveals ([data-lv-reveal]) & .gradient-text-sweep on Scroll
// --------------------------------------------------------------------------

function initScrollAnimations() {
  const sweepNodes = Array.from(document.querySelectorAll('.gradient-text-sweep'));

  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    for (const span of sweepNodes) {
      span.classList.add('gradient-text-animate');
    }
    return;
  }

  const revealNodes = Array.from(document.querySelectorAll('[data-lv-reveal]'));
  const vh = window.innerHeight || 900;

  const pendingReveals = new Set();
  if (revealNodes.length > 0) {
    const revealNode = (node) => {
      node.classList.remove('lv-reveal-pending');
      node.classList.add('lv-reveal-visible');
      pendingReveals.delete(node);
    };

    const revealIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            revealNode(entry.target);
            revealIo.unobserve(entry.target);
          }
        }
      },
      { threshold: 0, rootMargin: '0px 0px -40px 0px' },
    );

    for (const node of revealNodes) {
      const rect = node.getBoundingClientRect();
      if (rect.top > vh * 0.96) {
        node.classList.add('lv-reveal-pending');
        pendingReveals.add(node);
        revealIo.observe(node);
      }
    }

    if (pendingReveals.size > 0) {
      const checkReveals = () => {
        const curVh = window.innerHeight || 900;
        for (const node of Array.from(pendingReveals)) {
          const rect = node.getBoundingClientRect();
          if (rect.top < curVh - 40 && rect.bottom > 0) {
            revealNode(node);
            revealIo.unobserve(node);
          }
        }
        if (pendingReveals.size === 0) {
          window.removeEventListener('scroll', checkReveals);
        }
      };
      window.addEventListener('scroll', checkReveals, { passive: true });
    }
  }

  if (sweepNodes.length > 0) {
    const pendingSweeps = new Set();
    const triggerSweep = (span) => {
      if (span.classList.contains('gradient-text-animate')) {
        pendingSweeps.delete(span);
        return;
      }
      span.classList.add('gradient-text-animate');
      pendingSweeps.delete(span);
    };

    const sweepIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            triggerSweep(entry.target);
            sweepIo.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.35 },
    );

    for (const span of sweepNodes) {
      const rect = span.getBoundingClientRect();
      if (rect.top >= 0 && rect.bottom <= vh) {
        triggerSweep(span);
      } else if (rect.bottom < 0) {
        triggerSweep(span);
      } else {
        pendingSweeps.add(span);
        sweepIo.observe(span);
      }
    }

    if (pendingSweeps.size > 0) {
      const checkSweeps = () => {
        const curVh = window.innerHeight || 900;
        for (const span of Array.from(pendingSweeps)) {
          const rect = span.getBoundingClientRect();
          if (rect.top < curVh * 0.92 && rect.bottom > 0) {
            triggerSweep(span);
            sweepIo.unobserve(span);
          }
        }
        if (pendingSweeps.size === 0) {
          window.removeEventListener('scroll', checkSweeps);
        }
      };
      window.addEventListener('scroll', checkSweeps, { passive: true });
    }

    // Safety net (3s): if user already scrolled past a sweep span before observer fired
    window.setTimeout(() => {
      const curVh = window.innerHeight || 900;
      for (const span of Array.from(pendingSweeps)) {
        const rect = span.getBoundingClientRect();
        if (rect.top < curVh) {
          triggerSweep(span);
          sweepIo.unobserve(span);
        }
      }
    }, 3000);
  }
}

// --------------------------------------------------------------------------
// Animated Stats Counters on Scroll (damped, no bounce, ~1.2s)
// --------------------------------------------------------------------------

function animateCounterValue(node, targetValue, durationMs = 1200) {
  if (!node) {
    return;
  }
  const endVal = Math.max(0, Math.round(Number(targetValue) || 0));
  if (prefersReducedMotion() || endVal === 0) {
    node.textContent = formatNumber(endVal);
    return;
  }

  const startTime = performance.now();
  function frame(now) {
    const progress = Math.min(1, (now - startTime) / durationMs);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(endVal * eased);
    node.textContent = formatNumber(current);
    if (progress < 1) {
      window.requestAnimationFrame(frame);
    }
  }
  window.requestAnimationFrame(frame);
}

function triggerStatsCounters() {
  if (state.statsAnimated) {
    if (dom.statOffers) {
      dom.statOffers.textContent = formatNumber(state.statsTargetOffers);
    }
    if (dom.statCountries) {
      dom.statCountries.textContent = formatNumber(state.statsTargetCountries);
    }
    return;
  }
  state.statsAnimated = true;
  animateCounterValue(dom.statOffers, state.statsTargetOffers, 1200);
  animateCounterValue(dom.statCountries, state.statsTargetCountries, 1050);
}

function initAnimatedStats() {
  if (!dom.statsSection) {
    return;
  }
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    state.statsVisible = true;
    triggerStatsCounters();
    return;
  }

  const vh = window.innerHeight || 900;
  const rect = dom.statsSection.getBoundingClientRect();
  if (rect.top > vh * 0.9) {
    if (dom.statOffers) {
      dom.statOffers.textContent = '0';
    }
    if (dom.statCountries) {
      dom.statCountries.textContent = '0';
    }
  }

  const checkStatsScroll = () => {
    if (state.statsVisible) {
      window.removeEventListener('scroll', checkStatsScroll);
      return;
    }
    const curVh = window.innerHeight || 900;
    const r = dom.statsSection.getBoundingClientRect();
    if (r.top < curVh * 0.85 && r.bottom > 0) {
      state.statsVisible = true;
      triggerStatsCounters();
      statsIo.unobserve(dom.statsSection);
      window.removeEventListener('scroll', checkStatsScroll);
    }
  };

  const statsIo = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          state.statsVisible = true;
          triggerStatsCounters();
          statsIo.unobserve(entry.target);
          window.removeEventListener('scroll', checkStatsScroll);
        }
      }
    },
    { threshold: 0.35 },
  );
  statsIo.observe(dom.statsSection);
  window.addEventListener('scroll', checkStatsScroll, { passive: true });
}

// --------------------------------------------------------------------------
// Culture Carousel — True Infinite Centered Loop (Embla-Style Transform Rail)
// --------------------------------------------------------------------------

function initCultureCarousel() {
  const box = dom.carouselBox;
  const track = dom.carouselTrack;
  const origSlides = dom.carouselSlides;
  if (!box || !track || origSlides.length < 2) {
    return;
  }

  const total = origSlides.length;
  const CLONE_COUNT = 2; // [clone(1), clone(2), 0, 1, 2, clone(0), clone(1)] -> both peeking sides always populated

  function makeClone(sourceSlide, realIndex) {
    const clone = sourceSlide.cloneNode(true);
    clone.removeAttribute('id');
    clone.removeAttribute('data-sncf-slide');
    clone.dataset.sncfClone = String(realIndex);
    clone.setAttribute('aria-hidden', 'true');
    const innerBtn = clone.querySelector('button[aria-label]');
    if (innerBtn) {
      innerBtn.removeAttribute('aria-current');
      innerBtn.setAttribute('tabindex', '-1');
      innerBtn.classList.remove('pointer-events-none');
    }
    return clone;
  }

  // Prepend last CLONE_COUNT slides in order before origSlides[0] and append first CLONE_COUNT slides
  const firstReal = origSlides[0];
  for (let i = CLONE_COUNT; i >= 1; i -= 1) {
    const realIdx = ((total - i) % total + total) % total;
    track.insertBefore(makeClone(origSlides[realIdx], realIdx), firstReal);
  }
  for (let i = 0; i < CLONE_COUNT; i += 1) {
    const realIdx = i % total;
    track.append(makeClone(origSlides[realIdx], realIdx));
  }

  const allSlides = Array.from(track.children);
  let trackIndex = CLONE_COUNT; // Starts on real slide 0
  let currentTranslateX = 0;
  let isHovered = false;
  let isCarouselInView = false;
  let isDragging = false;
  let dragMoved = false;
  let activePointerId = null;
  let dragStartX = 0;
  let dragBaseX = 0;
  let autoplayTimer = null;
  let snapFallbackTimer = null;

  function realIndexOf(tIdx) {
    return (((tIdx - CLONE_COUNT) % total) + total) % total;
  }

  function getSlideMetrics() {
    const boxWidth = box.clientWidth;
    const first = allSlides[0];
    const second = allSlides[1];
    const slideWidth = first ? first.offsetWidth : boxWidth;
    const step =
      first && second && second.offsetLeft > first.offsetLeft
        ? second.offsetLeft - first.offsetLeft
        : slideWidth + 32;
    return { boxWidth, slideWidth, step };
  }

  function computeTranslateX(tIdx) {
    const { boxWidth, slideWidth, step } = getSlideMetrics();
    const centerOffset = (boxWidth - slideWidth) / 2;
    return centerOffset - tIdx * step;
  }

  function applyActiveStates(tIdx) {
    const activeReal = realIndexOf(tIdx);
    allSlides.forEach((slide, idx) => {
      const isClone = slide.hasAttribute('data-sncf-clone');
      const slideReal = isClone ? Number(slide.dataset.sncfClone) : Number(slide.dataset.sncfSlide);
      const isCurrent = idx === tIdx || slideReal === activeReal;
      slide.classList.toggle('is-active', isCurrent);

      const btn = slide.querySelector('button[aria-label]');
      if (btn && !isClone) {
        if (slideReal === activeReal) {
          btn.setAttribute('aria-current', 'true');
          btn.setAttribute('tabindex', '-1');
          btn.classList.add('pointer-events-none');
        } else {
          btn.removeAttribute('aria-current');
          btn.removeAttribute('tabindex');
          btn.classList.remove('pointer-events-none');
        }
      }
    });
  }

  function setPosition(tIdx, { instant = false } = {}) {
    trackIndex = tIdx;
    currentTranslateX = computeTranslateX(trackIndex);
    applyActiveStates(trackIndex);

    if (instant || prefersReducedMotion()) {
      track.classList.add('is-instant');
      track.style.transform = `translate3d(${currentTranslateX.toFixed(1)}px, 0, 0)`;
      void track.offsetWidth;
      track.classList.remove('is-instant');
    } else {
      track.classList.remove('is-instant');
      track.style.transform = `translate3d(${currentTranslateX.toFixed(1)}px, 0, 0)`;
    }
  }

  function normalizeIfClone() {
    window.clearTimeout(snapFallbackTimer);
    if (trackIndex < CLONE_COUNT) {
      setPosition(trackIndex + total, { instant: true });
    } else if (trackIndex >= CLONE_COUNT + total) {
      setPosition(trackIndex - total, { instant: true });
    }
  }

  function goToTrackIndex(targetIdx) {
    window.clearTimeout(snapFallbackTimer);
    // Keep target within valid track range
    const clamped = Math.max(0, Math.min(allSlides.length - 1, targetIdx));
    setPosition(clamped, { instant: false });
    if (clamped < CLONE_COUNT || clamped >= CLONE_COUNT + total) {
      snapFallbackTimer = window.setTimeout(normalizeIfClone, 600);
    }
  }

  function stepBy(delta) {
    // If already sitting on a clone from rapid clicks, snap silently first
    if (trackIndex < CLONE_COUNT || trackIndex >= CLONE_COUNT + total) {
      normalizeIfClone();
    }
    goToTrackIndex(trackIndex + delta);
  }

  track.addEventListener('transitionend', (event) => {
    if (event.target === track && event.propertyName === 'transform') {
      normalizeIfClone();
    }
  });

  function resetAutoplay() {
    window.clearInterval(autoplayTimer);
    if (prefersReducedMotion()) {
      return;
    }
    autoplayTimer = window.setInterval(() => {
      if (!isHovered && !isDragging && isCarouselInView && !document.hidden) {
        stepBy(1);
      }
    }, CAROUSEL_AUTOPLAY_MS);
  }

  // Click any peeking neighbor slide (left or right, real or clone) to glide smoothly to it
  allSlides.forEach((slide, idx) => {
    const overlayBtn = slide.querySelector('button[aria-label]');
    const clickTarget = overlayBtn || slide;
    clickTarget.addEventListener('click', (event) => {
      if (dragMoved) {
        event.preventDefault();
        return;
      }
      if (idx === trackIndex) {
        return;
      }
      goToTrackIndex(idx);
      resetAutoplay();
    });
  });

  if (dom.carouselPrev) {
    dom.carouselPrev.addEventListener('click', () => {
      stepBy(-1);
      resetAutoplay();
    });
  }
  if (dom.carouselNext) {
    dom.carouselNext.addEventListener('click', () => {
      stepBy(1);
      resetAutoplay();
    });
  }

  // Real-time mouse & touch horizontal drag with snap-to-slide
  box.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    if (trackIndex < CLONE_COUNT || trackIndex >= CLONE_COUNT + total) {
      normalizeIfClone();
    }
    isDragging = true;
    dragMoved = false;
    activePointerId = event.pointerId;
    dragStartX = event.clientX;
    dragBaseX = currentTranslateX;
    box.classList.add('is-dragging');
    track.classList.add('is-instant');
  });

  window.addEventListener('pointermove', (event) => {
    if (!isDragging || (activePointerId !== null && event.pointerId !== activePointerId)) {
      return;
    }
    const dx = event.clientX - dragStartX;
    if (Math.abs(dx) > 8) {
      dragMoved = true;
    }
    if (dragMoved) {
      track.style.transform = `translate3d(${(dragBaseX + dx).toFixed(1)}px, 0, 0)`;
    }
  });

  const endDrag = (event) => {
    if (!isDragging || (activePointerId !== null && event.pointerId !== activePointerId)) {
      return;
    }
    isDragging = false;
    activePointerId = null;
    box.classList.remove('is-dragging');
    track.classList.remove('is-instant');

    const dx = event.clientX - dragStartX;
    const { step } = getSlideMetrics();
    const threshold = Math.min(90, step * 0.14);

    if (dragMoved) {
      if (dx < -threshold) {
        stepBy(1);
      } else if (dx > threshold) {
        stepBy(-1);
      } else {
        setPosition(trackIndex, { instant: false });
      }
      resetAutoplay();
      window.setTimeout(() => {
        dragMoved = false;
      }, 60);
    }
  };

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  const cultureSection = document.getElementById('culture');
  if (cultureSection) {
    cultureSection.addEventListener('mouseenter', () => {
      isHovered = true;
    });
    cultureSection.addEventListener('mouseleave', () => {
      isHovered = false;
    });
    cultureSection.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepBy(-1);
        resetAutoplay();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepBy(1);
        resetAutoplay();
      }
    });

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            isCarouselInView = entry.isIntersecting;
          }
        },
        { threshold: 0.25 },
      );
      io.observe(cultureSection);
    } else {
      isCarouselInView = true;
    }
  }

  window.addEventListener('resize', () => {
    setPosition(trackIndex, { instant: true });
  });

  setPosition(CLONE_COUNT, { instant: true });
  resetAutoplay();
}

// --------------------------------------------------------------------------
// Bottom-Right Floating Prototype Notice (Lovable Cookies Pop-up Replica)
// --------------------------------------------------------------------------

function initNoticePopup() {
  const popup = dom.noticePopup;
  if (!popup) {
    return;
  }

  let dismissed = false;
  try {
    dismissed = window.sessionStorage.getItem(NOTICE_STORAGE_KEY) === '1';
  } catch {
    dismissed = false;
  }
  if (dismissed) {
    return;
  }

  function closeNotice() {
    popup.classList.remove('is-visible');
    try {
      window.sessionStorage.setItem(NOTICE_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors in restricted environments
    }
    window.setTimeout(() => {
      popup.hidden = true;
    }, 340);
  }

  for (const btn of dom.noticeDismissBtns) {
    btn.addEventListener('click', closeNotice);
  }

  window.setTimeout(() => {
    popup.hidden = false;
    window.requestAnimationFrame(() => {
      popup.classList.add('is-visible');
    });
  }, 400);
}

// --------------------------------------------------------------------------
// Filtering & Grouping Logic (with International support)
// --------------------------------------------------------------------------

function matchesQuery(job, queryTerms) {
  if (queryTerms.length === 0) {
    return true;
  }
  const intlText = Array.isArray(job.internationalDestinations)
    ? job.internationalDestinations.join(' ')
    : '';
  const haystack = normalizeText(
    `${job.title} ${job.city} ${job.location} ${job.region} ${job.country || ''} ${job.companyLabel} ${job.sector} ${job.sectorShort} ${job.job} ${job.contract} ${job.entity} ${job.source || ''} ${job.summary || ''} ${intlText} ${job.isInternational ? 'international transfrontalier keolis' : ''}`,
  );
  for (const term of queryTerms) {
    if (!haystack.includes(term)) {
      return false;
    }
  }
  return true;
}

function getJobDestinationSlugs(job) {
  const slugs = new Set();
  if (job.regionSlug) {
    slugs.add(job.regionSlug);
  }
  if (job.country) {
    const countrySlug = toSlug(job.country);
    if (countrySlug) {
      slugs.add(countrySlug);
    }
  }
  if (Array.isArray(job.internationalDestinations)) {
    for (const dest of job.internationalDestinations) {
      const s = toSlug(dest);
      if (s) {
        slugs.add(s);
      }
    }
  }
  return slugs;
}

function jobMatchesRegionFilter(job, regionFilter) {
  if (!regionFilter) {
    return true;
  }
  if (regionFilter === 'international') {
    return Boolean(job.isInternational);
  }
  if (regionFilter === 'amerique-du-nord') {
    const slugs = getJobDestinationSlugs(job);
    return slugs.has('etats-unis') || slugs.has('canada');
  }
  if (job.regionSlug === regionFilter) {
    return true;
  }
  if (job.country && toSlug(job.country) === regionFilter) {
    return true;
  }
  if (Array.isArray(job.internationalDestinations)) {
    for (const dest of job.internationalDestinations) {
      if (toSlug(dest) === regionFilter) {
        return true;
      }
    }
  }
  return false;
}

function getRegionFilterLabel(slug) {
  if (!slug) {
    return 'Toutes';
  }
  if (slug === 'international') {
    return 'International';
  }
  if (slug === 'amerique-du-nord') {
    return 'États-Unis & Canada';
  }
  const intlFound = (state.facets.internationalDestinations || []).find((d) => d.slug === slug);
  if (intlFound) {
    return intlFound.label;
  }
  const regionFound = (state.facets.regions || []).find((r) => r.slug === slug);
  if (regionFound) {
    return regionFound.label;
  }
  return slug;
}

function getFilteredJobs({ ignoreContract = false, ignoreRegion = false } = {}) {
  const queryTerms = state.query ? normalizeText(state.query).split(' ').filter(Boolean) : [];
  return state.allJobs.filter((job) => {
    if (!ignoreContract && state.selectedContract && job.contractSlug !== state.selectedContract) {
      return false;
    }
    if (!ignoreRegion && state.selectedRegion && !jobMatchesRegionFilter(job, state.selectedRegion)) {
      return false;
    }
    return matchesQuery(job, queryTerms);
  });
}

function hasActiveFilters() {
  return Boolean(state.query.trim() || state.selectedContract || state.selectedRegion);
}

function groupJobsBySector(jobs) {
  const map = new Map();
  for (const job of jobs) {
    const slug = job.sectorSlug || 'autres-metiers';
    const existing = map.get(slug);
    if (existing) {
      existing.jobs.push(job);
    } else {
      map.set(slug, {
        slug,
        label: job.sectorShort || job.sector || 'Autres métiers',
        jobs: [job],
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.jobs.length - a.jobs.length || a.label.localeCompare(b.label, 'fr'),
  );
}

// --------------------------------------------------------------------------
// Renderers (Exact Lovable DOM structure & classes)
// --------------------------------------------------------------------------

function setLiveStatus(kind, text) {
  if (dom.liveDot) {
    dom.liveDot.classList.remove('is-loading', 'is-error');
    if (kind === 'loading') {
      dom.liveDot.classList.add('is-loading');
    } else if (kind === 'error') {
      dom.liveDot.classList.add('is-error');
    }
  }
  if (dom.liveText) {
    dom.liveText.textContent = text;
  }
}

function syncStaticModeUi() {
  if (dom.refreshBtn) {
    dom.refreshBtn.hidden = state.isStaticMode;
  }
  if (dom.footerRefreshLink) {
    const footerItem = dom.footerRefreshLink.closest('li');
    if (footerItem) {
      footerItem.hidden = state.isStaticMode;
    } else {
      dom.footerRefreshLink.hidden = state.isStaticMode;
    }
  }
  if (dom.drawerOfficial) {
    dom.drawerOfficial.textContent = state.isStaticMode
      ? 'Voir le descriptif complet sur emploi.sncf.com ↗'
      : 'Fiche officielle ↗';
  }
}

function updateGlobalLiveCounters() {
  const total = state.allJobs.length;
  const activeCountrySlugs = new Set(['france']);
  for (const dest of state.facets.internationalDestinations || []) {
    if (
      dest &&
      dest.count > 0 &&
      dest.slug &&
      dest.slug !== 'international' &&
      dest.slug !== 'outre-mer'
    ) {
      activeCountrySlugs.add(dest.slug);
    }
  }

  state.statsTargetOffers = total;
  state.statsTargetCountries = activeCountrySlugs.size;

  if (state.statsVisible) {
    if (dom.statOffers) {
      dom.statOffers.textContent = formatNumber(state.statsTargetOffers);
    }
    if (dom.statCountries) {
      dom.statCountries.textContent = formatNumber(state.statsTargetCountries);
    }
  }

  const updatedAt = formatTime(state.meta?.fetchedAt);
  if (state.isStaticMode) {
    const suffix = updatedAt ? ` • synchro auto à ${updatedAt}` : '';
    setLiveStatus('ok', `Offres emploi.sncf.com & Keolis • ${formatNumber(total)} postes${suffix}`);
  } else {
    const suffix = updatedAt ? ` • mis à jour à ${updatedAt}` : '';
    setLiveStatus(
      'ok',
      `Offres emploi.sncf.com & Keolis • ${formatNumber(total)} postes en direct${suffix}`,
    );
  }
}

function renderOfficesTopRegions() {
  const list = dom.regionsList;
  if (!list) {
    return;
  }
  clearNode(list);

  const intlDests = Array.isArray(state.facets.internationalDestinations)
    ? state.facets.internationalDestinations
    : [];
  const intlBySlug = new Map(intlDests.map((d) => [d.slug, d]));
  const intlCount = Number(state.facets.internationalCount) || 0;

  const auDest = intlBySlug.get('australie');
  const usDest = intlBySlug.get('etats-unis');
  const caDest = intlBySlug.get('canada');
  const hasKeolisPoles = Boolean(
    (auDest && auDest.count > 0) ||
      (usDest && usDest.count > 0) ||
      (caDest && caDest.count > 0),
  );

  const regions = state.facets.regions.slice(0, hasKeolisPoles ? TOP_REGIONS_IN_OFFICES : 5);

  if (regions.length === 0 && intlCount === 0) {
    const li = el('li', 'py-2 text-sm text-marketing-muted-foreground', 'Aucune implantation disponible.');
    list.append(li);
    return;
  }

  const frag = document.createDocumentFragment();

  const appendOfficeRow = ({ slug, label, count, isInternational = false }) => {
    const li = document.createElement('li');
    const link = el('a', OFFICE_LINK_CLASS);
    link.href = '#open-roles';

    if (isInternational) {
      const nameWrap = el('span', 'sncf-office-intl-badge');
      nameWrap.append(el('span', 'sncf-office-intl-dot'), document.createTextNode(label));
      link.append(nameWrap);
    } else {
      link.append(el('span', '', label));
    }

    const rightSpan = el(
      'span',
      'text-marketing-muted-foreground group-hover/marketing-button:text-marketing-foreground group-focus-visible/marketing-button:text-marketing-foreground flex items-center gap-1.5 tabular-nums',
    );
    const countText = document.createTextNode(
      `${formatNumber(count)} ${count > 1 ? 'postes ouverts' : 'poste ouvert'}`,
    );
    rightSpan.append(countText, buildMorphingArrow());
    link.append(rightSpan);

    link.addEventListener('pointerenter', () => {
      globeController?.highlightRegion(slug);
    });
    link.addEventListener('pointerleave', () => {
      globeController?.clearHighlight();
    });
    link.addEventListener('focus', () => {
      globeController?.highlightRegion(slug);
    });
    link.addEventListener('blur', () => {
      globeController?.clearHighlight();
    });

    link.addEventListener('click', (event) => {
      event.preventDefault();
      state.selectedRegion = slug;
      state.showAllRegions = true;
      renderOpenRoles();
      scrollToOpenRoles();
    });

    li.append(link);
    frag.append(li);
  };

  for (const region of regions) {
    appendOfficeRow({ slug: region.slug, label: region.label, count: region.count });
  }

  if (auDest && auDest.count > 0) {
    appendOfficeRow({
      slug: 'australie',
      label: 'Australie · Keolis',
      count: auDest.count,
      isInternational: true,
    });
  }

  const naCount = (usDest?.count || 0) + (caDest?.count || 0);
  if (naCount > 0) {
    const naSlug =
      usDest?.count > 0 && caDest?.count > 0
        ? 'amerique-du-nord'
        : usDest?.count > 0
          ? 'etats-unis'
          : 'canada';
    const naLabel =
      usDest?.count > 0 && caDest?.count > 0
        ? 'États-Unis & Canada · Keolis'
        : usDest?.count > 0
          ? 'États-Unis · Keolis'
          : 'Canada · Keolis';
    appendOfficeRow({
      slug: naSlug,
      label: naLabel,
      count: naCount,
      isInternational: true,
    });
  }

  if (intlCount > 0) {
    appendOfficeRow({
      slug: 'international',
      label: 'International (tous pays)',
      count: intlCount,
      isInternational: true,
    });
  }

  list.append(frag);
}

function createChipRadio({ name, value, label, count, checked, disabled, onChange }) {
  const labelEl = el('label', CHIP_LABEL_CLASS);
  const input = document.createElement('input');
  input.type = 'radio';
  input.className = 'sr-only';
  input.name = name;
  input.value = value;
  input.checked = Boolean(checked);
  input.disabled = Boolean(disabled);
  input.addEventListener('change', () => onChange(value));

  const textNode = document.createTextNode(label);
  const countSpan = el('span', CHIP_COUNT_CLASS, formatNumber(count));
  labelEl.append(input, textNode, countSpan);
  return labelEl;
}

function renderContractChips() {
  const box = dom.contractsBox;
  if (!box) {
    return;
  }
  clearNode(box);

  const jobsIgnoringContract = getFilteredJobs({ ignoreContract: true });
  const counts = new Map();
  for (const job of jobsIgnoringContract) {
    counts.set(job.contractSlug, (counts.get(job.contractSlug) || 0) + 1);
  }

  const frag = document.createDocumentFragment();
  frag.append(
    createChipRadio({
      name: 'sncf-contract',
      value: '',
      label: 'Tous',
      count: jobsIgnoringContract.length,
      checked: state.selectedContract === '',
      disabled: false,
      onChange: (val) => {
        state.selectedContract = val;
        renderOpenRoles();
      },
    }),
  );

  for (const item of state.facets.contracts) {
    const c = counts.get(item.slug) || 0;
    frag.append(
      createChipRadio({
        name: 'sncf-contract',
        value: item.slug,
        label: item.label,
        count: c,
        checked: state.selectedContract === item.slug,
        disabled: c === 0 && state.selectedContract !== item.slug,
        onChange: (val) => {
          state.selectedContract = val;
          renderOpenRoles();
        },
      }),
    );
  }
  box.append(frag);
}

function renderRegionChips() {
  const box = dom.locationsBox;
  if (!box) {
    return;
  }
  clearNode(box);

  const jobsIgnoringRegion = getFilteredJobs({ ignoreRegion: true });
  const counts = new Map();
  let intlFilteredCount = 0;
  let northAmericaCount = 0;

  for (const job of jobsIgnoringRegion) {
    const destSlugs = getJobDestinationSlugs(job);
    for (const s of destSlugs) {
      counts.set(s, (counts.get(s) || 0) + 1);
    }
    if (destSlugs.has('etats-unis') || destSlugs.has('canada')) {
      northAmericaCount += 1;
    }
    if (job.isInternational) {
      intlFilteredCount += 1;
    }
  }

  const selectRegion = (val) => {
    state.selectedRegion = val;
    renderOpenRoles();
  };

  const frag = document.createDocumentFragment();
  const renderedSlugs = new Set(['']);

  frag.append(
    createChipRadio({
      name: 'sncf-region',
      value: '',
      label: 'Toutes',
      count: jobsIgnoringRegion.length,
      checked: state.selectedRegion === '',
      disabled: false,
      onChange: selectRegion,
    }),
  );

  if (Number(state.facets.internationalCount) > 0) {
    renderedSlugs.add('international');
    frag.append(
      createChipRadio({
        name: 'sncf-region',
        value: 'international',
        label: 'International',
        count: intlFilteredCount,
        checked: state.selectedRegion === 'international',
        disabled: intlFilteredCount === 0 && state.selectedRegion !== 'international',
        onChange: selectRegion,
      }),
    );
  }

  const allIntlDests = (state.facets.internationalDestinations || []).filter(
    (d) => d && d.slug && d.slug !== 'international' && d.count > 0,
  );
  const australiaDest = allIntlDests.find((d) => d.slug === 'australie');

  if (australiaDest) {
    renderedSlugs.add('australie');
    const c = counts.get('australie') || 0;
    frag.append(
      createChipRadio({
        name: 'sncf-region',
        value: 'australie',
        label: australiaDest.label || 'Australie',
        count: c,
        checked: state.selectedRegion === 'australie',
        disabled: c === 0 && state.selectedRegion !== 'australie',
        onChange: selectRegion,
      }),
    );
  }

  if (state.selectedRegion === 'amerique-du-nord') {
    renderedSlugs.add('amerique-du-nord');
    frag.append(
      createChipRadio({
        name: 'sncf-region',
        value: 'amerique-du-nord',
        label: 'États-Unis & Canada',
        count: northAmericaCount,
        checked: true,
        disabled: false,
        onChange: selectRegion,
      }),
    );
  }

  if (state.showAllRegions) {
    for (const dest of allIntlDests) {
      if (renderedSlugs.has(dest.slug)) {
        continue;
      }
      renderedSlugs.add(dest.slug);
      const c = counts.get(dest.slug) || 0;
      frag.append(
        createChipRadio({
          name: 'sncf-region',
          value: dest.slug,
          label: dest.label,
          count: c,
          checked: state.selectedRegion === dest.slug,
          disabled: c === 0 && state.selectedRegion !== dest.slug,
          onChange: selectRegion,
        }),
      );
    }
  } else if (state.selectedRegion && !renderedSlugs.has(state.selectedRegion)) {
    const selectedIntl = allIntlDests.find((d) => d.slug === state.selectedRegion);
    if (selectedIntl) {
      renderedSlugs.add(selectedIntl.slug);
      const c = counts.get(selectedIntl.slug) || 0;
      frag.append(
        createChipRadio({
          name: 'sncf-region',
          value: selectedIntl.slug,
          label: selectedIntl.label,
          count: c,
          checked: true,
          disabled: false,
          onChange: selectRegion,
        }),
      );
    }
  }

  const allRegions = state.facets.regions || [];
  let visibleRegions = state.showAllRegions
    ? allRegions
    : allRegions.slice(0, TOP_REGIONS_IN_SIDEBAR);

  if (
    !state.showAllRegions &&
    state.selectedRegion &&
    !renderedSlugs.has(state.selectedRegion) &&
    !visibleRegions.some((r) => r.slug === state.selectedRegion)
  ) {
    const selectedObj = allRegions.find((r) => r.slug === state.selectedRegion);
    if (selectedObj) {
      visibleRegions = [...visibleRegions, selectedObj];
    }
  }

  for (const region of visibleRegions) {
    if (renderedSlugs.has(region.slug)) {
      continue;
    }
    renderedSlugs.add(region.slug);
    const c = counts.get(region.slug) || 0;
    frag.append(
      createChipRadio({
        name: 'sncf-region',
        value: region.slug,
        label: region.label,
        count: c,
        checked: state.selectedRegion === region.slug,
        disabled: c === 0 && state.selectedRegion !== region.slug,
        onChange: selectRegion,
      }),
    );
  }

  const hiddenExtraCount =
    Math.max(0, allRegions.length - TOP_REGIONS_IN_SIDEBAR) +
    allIntlDests.filter((d) => d.slug !== 'australie').length;

  if (hiddenExtraCount > 0) {
    const toggleBtn = el(
      'button',
      'sncf-more-regions-btn',
      state.showAllRegions ? 'Réduire' : '+ Toutes les régions & pays',
    );
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', () => {
      state.showAllRegions = !state.showAllRegions;
      renderRegionChips();
    });
    frag.append(toggleBtn);
  }

  box.append(frag);
}

function renderTeamsRail(groups) {
  const list = dom.teamsList;
  if (!list) {
    return;
  }
  clearNode(list);

  if (groups.length === 0) {
    return;
  }

  const activeSlug =
    state.activeSectorSlug && groups.some((g) => g.slug === state.activeSectorSlug)
      ? state.activeSectorSlug
      : groups[0].slug;
  state.activeSectorSlug = activeSlug;

  const frag = document.createDocumentFragment();
  for (const group of groups) {
    const li = document.createElement('li');
    const a = el('a', RAIL_LINK_CLASS);
    a.href = `#team-${group.slug}`;
    a.dataset.railTeam = group.slug;
    if (group.slug === activeSlug) {
      a.setAttribute('aria-current', 'location');
    }

    const labelSpan = el(
      'span',
      'inline-flex flex-col transition-[font-weight] duration-200 group-aria-[current=location]/rail-link:font-[500] after:invisible after:h-0 after:overflow-hidden after:font-[500] after:content-[attr(data-label)] motion-reduce:transition-none',
      group.label,
    );
    labelSpan.dataset.label = group.label;

    const countSpan = el(
      'span',
      'text-xs/4 tabular-nums group-aria-[current=location]/rail-link:text-marketing-background/70 lg:text-marketing-foreground/70 lg:group-aria-[current=location]/rail-link:text-marketing-foreground',
      formatNumber(group.jobs.length),
    );

    a.append(labelSpan, countSpan);
    a.addEventListener('click', (event) => {
      event.preventDefault();
      setActiveRailTeam(group.slug);
      const target = document.getElementById(`team-${group.slug}`);
      if (target) {
        target.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });

    li.append(a);
    frag.append(li);
  }
  list.append(frag);
}

function setActiveRailTeam(slug) {
  state.activeSectorSlug = slug;
  if (!dom.teamsList) {
    return;
  }
  const links = dom.teamsList.querySelectorAll('a[data-rail-team]');
  for (const link of links) {
    if (link.dataset.railTeam === slug) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function setupScrollSpy() {
  if (scrollSpyObserver) {
    scrollSpyObserver.disconnect();
    scrollSpyObserver = null;
  }
  if (!dom.rolesContainer || typeof IntersectionObserver === 'undefined') {
    return;
  }
  const sections = dom.rolesContainer.querySelectorAll('section[data-careers-team]');
  if (sections.length === 0) {
    return;
  }

  scrollSpyObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length > 0) {
        const slug = visible[0].target.dataset.careersTeam;
        if (slug) {
          setActiveRailTeam(slug);
        }
      }
    },
    {
      rootMargin: '-18% 0px -65% 0px',
      threshold: 0,
    },
  );

  for (const section of sections) {
    scrollSpyObserver.observe(section);
  }
}

function buildRoleRow(job) {
  const li = el('li', '@container');
  const a = el('a', ROLE_ROW_LINK_CLASS);
  a.href = safeHttpsUrl(job.url);
  a.dataset.jobId = job.id;

  const leftCol = el(
    'div',
    'flex min-w-0 flex-1 flex-col gap-1.5 @3xl:flex-row @3xl:items-center @3xl:justify-between @3xl:gap-6',
  );
  const title = el('h4', 'text-base leading-snug font-medium md:text-lg', job.title);

  const badges = el('p', 'flex shrink-0 flex-wrap gap-1');
  const contractBadge = el('span', ROLE_BADGE_CLASS, job.contract);
  badges.append(contractBadge);

  if (job.city) {
    const cityBadge = el('span', ROLE_BADGE_CLASS);
    const srSep = el('span', 'sr-only', ', ');
    cityBadge.append(srSep, document.createTextNode(job.city));
    badges.append(cityBadge);
  }

  if (job.isInternational) {
    const destLabel =
      job.country ||
      (Array.isArray(job.internationalDestinations) && job.internationalDestinations.length > 0
        ? job.internationalDestinations[0]
        : 'International');
    if (!job.city || normalizeText(destLabel) !== normalizeText(job.city)) {
      const intlBadge = el('span', `${ROLE_BADGE_CLASS} sncf-badge-intl`);
      const srSep = el('span', 'sr-only', ', ');
      intlBadge.append(srSep, document.createTextNode(destLabel));
      badges.append(intlBadge);
    }
  }

  if (job.companyLabel && job.companyLabel !== 'SNCF') {
    const compBadge = el('span', ROLE_BADGE_CLASS);
    const srSep = el('span', 'sr-only', ', ');
    compBadge.append(srSep, document.createTextNode(job.companyLabel));
    badges.append(compBadge);
  }

  leftCol.append(title, badges);

  const arrowHolder = el('span', 'mt-0.5 md:mt-1 @3xl:mt-0');
  arrowHolder.append(buildMorphingArrow());

  a.append(leftCol, arrowHolder);
  a.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    openJobDrawer(job, a);
  });

  li.append(a);
  return li;
}

function renderRolesGroups(filteredJobs, groups) {
  const container = dom.rolesContainer;
  if (!container) {
    return;
  }
  clearNode(container);

  if (dom.liveCount) {
    dom.liveCount.textContent = `${formatNumber(filteredJobs.length)} ${
      filteredJobs.length > 1 ? 'postes ouverts' : 'poste ouvert'
    }`;
  }

  if (dom.activeFiltersBar && dom.activeSummary) {
    if (hasActiveFilters()) {
      const parts = [
        `${formatNumber(filteredJobs.length)} résultat${filteredJobs.length > 1 ? 's' : ''}`,
      ];
      if (state.selectedContract) {
        const found = state.facets.contracts.find((c) => c.slug === state.selectedContract);
        parts.push(`Contrat : ${found ? found.label : state.selectedContract}`);
      }
      if (state.selectedRegion) {
        parts.push(`Zone : ${getRegionFilterLabel(state.selectedRegion)}`);
      }
      if (state.query.trim()) {
        parts.push(`« ${state.query.trim()} »`);
      }
      dom.activeSummary.textContent = parts.join(' • ');
      dom.activeFiltersBar.hidden = false;
    } else {
      dom.activeFiltersBar.hidden = true;
    }
  }

  if (groups.length === 0) {
    const box = el('div', 'sncf-state-box');
    box.append(
      el('p', 'sncf-state-title', 'Aucune offre ne correspond à ces critères'),
      el(
        'p',
        'sncf-state-desc',
        'Essayez d’élargir votre recherche ou de réinitialiser les filtres pour parcourir toutes les offres SNCF en direct.',
      ),
    );
    const resetBtn = el('button', 'sncf-reset-btn', 'Voir toutes les offres');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', resetAllFilters);
    box.append(resetBtn);
    container.append(box);
    return;
  }

  const filtering = hasActiveFilters();
  const frag = document.createDocumentFragment();

  for (const group of groups) {
    const section = el(
      'section',
      'rounded-3 focus-visible:outline-marketing-foreground scroll-mt-[calc(var(--header-height,64px)+72px)] outline-offset-4 focus-visible:outline-2 lg:scroll-mt-[calc(var(--header-height,64px)+24px)]',
    );
    section.id = `team-${group.slug}`;
    section.dataset.careersTeam = group.slug;
    section.tabIndex = -1;
    section.setAttribute('aria-labelledby', `team-${group.slug}-heading`);

    const heading = el('h3', 'text-marketing-muted-foreground mb-1 flex items-baseline gap-2 text-base');
    heading.id = `team-${group.slug}-heading`;
    heading.append(
      document.createTextNode(group.label),
      el('span', 'text-marketing-muted-foreground/70 tabular-nums', formatNumber(group.jobs.length)),
    );

    const ul = el('ul');
    ul.setAttribute('role', 'list');

    const shouldCollapse =
      !filtering &&
      !state.expandedSectors.has(group.slug) &&
      group.jobs.length > GROUP_COLLAPSE_THRESHOLD;
    const visibleJobs = shouldCollapse ? group.jobs.slice(0, GROUP_PREVIEW_COUNT) : group.jobs;

    for (const job of visibleJobs) {
      ul.append(buildRoleRow(job));
    }

    section.append(heading, ul);

    if (shouldCollapse) {
      const remaining = group.jobs.length - GROUP_PREVIEW_COUNT;
      const expandWrap = el('div', 'sncf-expand-wrap');
      const expandBtn = el(
        'button',
        'sncf-expand-btn',
        `Voir les ${formatNumber(remaining)} autres postes en ${group.label}`,
      );
      expandBtn.type = 'button';
      expandBtn.addEventListener('click', () => {
        state.expandedSectors.add(group.slug);
        renderOpenRoles();
      });
      expandWrap.append(expandBtn);
      section.append(expandWrap);
    }

    frag.append(section);
  }

  container.append(frag);
  setupScrollSpy();
}

function renderErrorState(message) {
  const container = dom.rolesContainer;
  if (!container) {
    return;
  }
  clearNode(container);
  const box = el('div', 'sncf-state-box');
  box.append(
    el('p', 'sncf-state-title', 'Impossible de charger les offres en direct'),
    el(
      'p',
      'sncf-state-desc',
      message || 'Le service emploi.sncf.com ne répond pas pour le moment. Réessayez dans quelques instants.',
    ),
  );
  const retryBtn = el('button', 'sncf-reset-btn', 'Réessayer');
  retryBtn.type = 'button';
  retryBtn.addEventListener('click', () => loadJobs());
  box.append(retryBtn);
  container.append(box);
}

function renderOpenRoles() {
  if (state.loading) {
    return;
  }
  if (state.error) {
    renderErrorState(state.error);
    return;
  }
  renderContractChips();
  renderRegionChips();
  const filtered = getFilteredJobs();
  const groups = groupJobsBySector(filtered);
  renderTeamsRail(groups);
  renderRolesGroups(filtered, groups);
}

function resetAllFilters() {
  state.query = '';
  state.selectedContract = '';
  state.selectedRegion = '';
  if (dom.searchInput) {
    dom.searchInput.value = '';
  }
  if (dom.searchClear) {
    dom.searchClear.hidden = true;
  }
  renderOpenRoles();
}

function scrollToOpenRoles() {
  if (dom.openRolesSection) {
    dom.openRolesSection.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }
}

// --------------------------------------------------------------------------
// Slide-Over Offer Detail Drawer
// --------------------------------------------------------------------------

function renderDrawerHeaderAndMeta(offer) {
  const isKeolis = isKeolisOffer(offer);
  const fallbackUrl = isKeolis ? 'https://www.keolis.com/en/join-us' : 'https://emploi.sncf.com';

  if (dom.drawerKicker) {
    const kickerParts = [offer.companyLabel, offer.sectorShort].filter(Boolean);
    dom.drawerKicker.textContent = kickerParts.join(' • ') || (isKeolis ? 'Offre Keolis' : 'Offre SNCF');
  }
  if (dom.drawerTitle) {
    dom.drawerTitle.textContent = offer.title || (isKeolis ? 'Offre Keolis' : 'Offre SNCF');
  }
  if (dom.drawerMeta) {
    clearNode(dom.drawerMeta);
    const countryLabel =
      offer.country ||
      (Array.isArray(offer.internationalDestinations) && offer.internationalDestinations.length > 0
        ? offer.internationalDestinations.join(', ')
        : '');
    const chips = [
      { text: offer.contract, strong: true },
      { text: offer.city || offer.location, strong: false },
      offer.region && normalizeText(offer.region) !== normalizeText(countryLabel)
        ? { text: offer.region, strong: false }
        : null,
      offer.isInternational
        ? {
            text: countryLabel ? `International · ${countryLabel}` : 'International',
            strong: false,
          }
        : null,
      offer.contractDuration ? { text: offer.contractDuration, strong: false } : null,
    ].filter((item) => item && item.text);

    for (const chip of chips) {
      dom.drawerMeta.append(
        el(
          'span',
          chip.strong ? 'sncf-drawer-chip sncf-drawer-chip-strong' : 'sncf-drawer-chip',
          chip.text,
        ),
      );
    }
  }

  const officialHref = safeHttpsUrl(offer.url, fallbackUrl);
  const applyHref = safeHttpsUrl(offer.applyUrl || offer.url, fallbackUrl);
  if (dom.drawerApply) {
    dom.drawerApply.href = applyHref;
    dom.drawerApply.textContent = isKeolis ? 'Postuler sur Keolis ↗' : 'Postuler sur SNCF ↗';
  }
  if (dom.drawerOfficial) {
    dom.drawerOfficial.href = officialHref;
    dom.drawerOfficial.textContent = isKeolis
      ? 'Voir sur Keolis ↗'
      : state.isStaticMode
        ? 'Voir le descriptif sur emploi.sncf.com ↗'
        : 'Fiche officielle ↗';
  }
}

function renderDrawerLoading() {
  if (!dom.drawerBody) {
    return;
  }
  clearNode(dom.drawerBody);
  const group = el('div', 'sncf-skeleton-group');
  group.append(
    el('div', 'sncf-skeleton-heading'),
    el('div', 'sncf-skeleton-row'),
    el('div', 'sncf-skeleton-row'),
    el('div', 'sncf-skeleton-row'),
  );
  dom.drawerBody.append(group);
}

function renderDrawerDetailBody(detail) {
  if (!dom.drawerBody) {
    return;
  }
  clearNode(dom.drawerBody);

  const cleanJobLabel =
    detail.job && !/^non[_\s-]*concern[eé]$/i.test(detail.job.trim())
      ? detail.job
      : detail.sectorShort;

  const infoItems = [
    ['Localisation', detail.location || detail.city],
    ['Entité', detail.entity || detail.companyLabel],
    ['Métier', cleanJobLabel],
    ['Expérience', detail.experience],
    ['Formation', detail.education],
    ['Publiée le', formatFrenchDate(detail.publicationDate)],
  ].filter(([, val]) => Boolean(val));

  if (infoItems.length > 0) {
    const grid = el('div', 'sncf-drawer-info-grid');
    for (const [label, value] of infoItems) {
      const cell = document.createElement('div');
      cell.append(
        el('span', 'sncf-drawer-info-label', label),
        el('span', 'sncf-drawer-info-value', value),
      );
      grid.append(cell);
    }
    dom.drawerBody.append(grid);
  }

  const blocks = Array.isArray(detail.descriptionBlocks) ? detail.descriptionBlocks : [];
  if (blocks.length === 0) {
    dom.drawerBody.append(
      el(
        'p',
        'sncf-drawer-p',
        detail.descriptionSummary ||
          'Consultez la fiche complète directement sur emploi.sncf.com pour accéder à tous les détails et déposer votre candidature.',
      ),
    );
    return;
  }

  for (const block of blocks) {
    if (!block || typeof block !== 'object') {
      continue;
    }
    if (block.type === 'heading' && block.text) {
      dom.drawerBody.append(el('h3', 'sncf-drawer-h3', block.text));
    } else if (block.type === 'paragraph' && block.text) {
      dom.drawerBody.append(el('p', 'sncf-drawer-p', block.text));
    } else if (block.type === 'list' && Array.isArray(block.items) && block.items.length > 0) {
      const ul = el('ul', 'sncf-drawer-ul');
      for (const item of block.items) {
        if (item) {
          ul.append(el('li', '', item));
        }
      }
      if (ul.childElementCount > 0) {
        dom.drawerBody.append(ul);
      }
    }
  }
}

function renderDrawerStaticSummary(offer) {
  if (!dom.drawerBody) {
    return;
  }
  clearNode(dom.drawerBody);

  const isKeolis = isKeolisOffer(offer);

  const cleanJobLabel =
    offer.job && !/^non[_\s-]*concern[eé]$/i.test(offer.job.trim())
      ? offer.job
      : '';

  const countryLabel =
    offer.country ||
    (offer.isInternational &&
    Array.isArray(offer.internationalDestinations) &&
    offer.internationalDestinations.length > 0
      ? offer.internationalDestinations.join(', ')
      : offer.isInternational
        ? 'International'
        : 'France');

  const citySummary = [offer.city || offer.location, !isKeolis ? offer.region : null]
    .filter((part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx)
    .join(' · ');

  const contractSummary = offer.contractDuration
    ? `${offer.contract} (${offer.contractDuration})`
    : offer.contract;

  const entitySummary =
    offer.entity && offer.companyLabel && offer.entity.toLowerCase() !== offer.companyLabel.toLowerCase()
      ? `${offer.companyLabel} — ${offer.entity}`
      : offer.companyLabel || offer.entity;

  const infoItems = [
    ['Entité', entitySummary],
    ['Ville', citySummary || offer.location],
    ['Pays', countryLabel],
    ['Type de contrat', contractSummary],
    ['Domaine', offer.sector || offer.sectorShort],
    cleanJobLabel && normalizeText(cleanJobLabel) !== normalizeText(offer.sector || offer.sectorShort)
      ? ['Métier', cleanJobLabel]
      : null,
    ['Niveau d’études', offer.education],
    ['Expérience', offer.experience],
    ['Mise à jour', formatFrenchDate(offer.lastChangeDate || offer.publicationDate)],
  ].filter((entry) => Array.isArray(entry) && Boolean(entry[1]));

  if (infoItems.length > 0) {
    const grid = el('div', 'sncf-drawer-info-grid');
    for (const [label, value] of infoItems) {
      const cell = document.createElement('div');
      cell.append(
        el('span', 'sncf-drawer-info-label', label),
        el('span', 'sncf-drawer-info-value', value),
      );
      grid.append(cell);
    }
    dom.drawerBody.append(grid);
  }

  const summaryText = typeof offer.summary === 'string' ? offer.summary.trim() : '';
  if (summaryText) {
    dom.drawerBody.append(el('h3', 'sncf-drawer-h3', 'Présentation du poste'));
    const paragraphs = summaryText
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    for (const para of paragraphs) {
      dom.drawerBody.append(el('p', 'sncf-drawer-p', para));
    }
  }

  const callout = el('div', 'sncf-drawer-static-callout');
  if (isKeolis) {
    callout.append(
      el('p', 'sncf-drawer-static-title', 'Descriptif complet et candidature sur le portail Keolis'),
      el(
        'p',
        'sncf-drawer-static-desc',
        'Keolis est la filiale internationale du groupe SNCF spécialisée dans les transports publics. Consultez la fiche complète et déposez votre candidature directement sur le portail Keolis ci-dessous.',
      ),
    );
  } else {
    callout.append(
      el('p', 'sncf-drawer-static-title', 'Descriptif complet et candidature sur emploi.sncf.com'),
      el(
        'p',
        'sncf-drawer-static-desc',
        'Retrouvez l’intégralité des missions, du profil recherché et des modalités de candidature directement sur le portail officiel SNCF grâce aux deux boutons ci-dessous.',
      ),
    );
  }
  dom.drawerBody.append(callout);
}

async function openJobDrawer(job, openerEl = null) {
  if (!dom.drawer || !dom.drawerBackdrop) {
    return;
  }
  state.activeJobId = job.id;
  state.drawerOpener = openerEl || document.activeElement;

  const isKeolis = isKeolisOffer(job);
  const useSummaryDirectly = state.isStaticMode || isKeolis;

  renderDrawerHeaderAndMeta(job);

  if (useSummaryDirectly) {
    renderDrawerStaticSummary(job);
  } else {
    renderDrawerLoading();
  }

  dom.drawerBackdrop.hidden = false;
  dom.drawer.hidden = false;
  document.body.classList.add('sncf-drawer-open');

  window.requestAnimationFrame(() => {
    dom.drawerBackdrop.classList.add('is-open');
    dom.drawer.classList.add('is-open');
    dom.drawer.focus();
  });

  if (useSummaryDirectly) {
    return;
  }

  if (detailCache.has(job.id)) {
    const cached = detailCache.get(job.id);
    renderDrawerHeaderAndMeta(cached);
    renderDrawerDetailBody(cached);
    return;
  }

  if (detailAbortController) {
    detailAbortController.abort();
  }
  detailAbortController = new AbortController();

  try {
    const response = await fetch(`./api/jobs/${encodeURIComponent(job.id)}`, {
      signal: detailAbortController.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const detail = await response.json();
    detailCache.set(job.id, detail);
    if (state.activeJobId === job.id) {
      renderDrawerHeaderAndMeta(detail);
      renderDrawerDetailBody(detail);
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return;
    }
    if (state.activeJobId === job.id && dom.drawerBody) {
      renderDrawerStaticSummary(job);
    }
  }
}

function closeJobDrawer() {
  if (!dom.drawer || !dom.drawerBackdrop || dom.drawer.hidden) {
    return;
  }
  state.activeJobId = null;
  if (detailAbortController) {
    detailAbortController.abort();
    detailAbortController = null;
  }

  dom.drawerBackdrop.classList.remove('is-open');
  dom.drawer.classList.remove('is-open');
  document.body.classList.remove('sncf-drawer-open');

  const opener = state.drawerOpener;
  state.drawerOpener = null;

  window.setTimeout(() => {
    if (state.activeJobId === null) {
      dom.drawerBackdrop.hidden = true;
      dom.drawer.hidden = true;
    }
  }, 240);

  if (opener && typeof opener.focus === 'function') {
    opener.focus();
  }
}

function initDrawerControls() {
  if (dom.drawerClose) {
    dom.drawerClose.addEventListener('click', closeJobDrawer);
  }
  if (dom.drawerBackdrop) {
    dom.drawerBackdrop.addEventListener('click', closeJobDrawer);
  }
  if (dom.drawerCopy) {
    dom.drawerCopy.addEventListener('click', async () => {
      const href = dom.drawerOfficial ? dom.drawerOfficial.href : window.location.href;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(href);
        }
        dom.drawerCopy.textContent = 'Lien copié';
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(() => {
          dom.drawerCopy.textContent = 'Copier le lien';
        }, 2000);
      } catch {
        dom.drawerCopy.textContent = 'Lien indisponible';
      }
    });
  }

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.drawer && !dom.drawer.hidden) {
      closeJobDrawer();
    }
  });
}

// --------------------------------------------------------------------------
// Data Loading & Live Refresh (Dual Live API / Static GitHub Pages Mode)
// --------------------------------------------------------------------------

async function fetchJsonPayload(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    return null;
  }
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType && !contentType.includes('json')) {
    return null;
  }
  try {
    const parsed = await response.json();
    return parsed && Array.isArray(parsed.jobs) ? parsed : null;
  } catch {
    return null;
  }
}

async function loadJobs() {
  state.loading = true;
  state.error = null;
  setLiveStatus('loading', 'Synchronisation avec emploi.sncf.com & Keolis…');

  try {
    let data = null;
    try {
      data = await fetchJsonPayload('./api/jobs');
    } catch {
      data = null;
    }

    if (data) {
      state.isStaticMode = false;
    } else {
      data = await fetchJsonPayload('./data/jobs.json');
      if (!data) {
        throw new Error('Impossible de charger les offres SNCF pour le moment.');
      }
      state.isStaticMode = true;
    }

    state.allJobs = Array.isArray(data.jobs) ? data.jobs : [];
    state.facets = {
      sectors: [],
      regions: [],
      contracts: [],
      companies: [],
      internationalCount: 0,
      internationalDestinations: [],
      ...(data.facets || {}),
    };
    state.meta = data.meta || null;
    state.loading = false;

    syncStaticModeUi();
    updateGlobalLiveCounters();
    renderOfficesTopRegions();
    globeController?.setData(state.facets);
    renderOpenRoles();

    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get('job');
    if (requestedId) {
      const found = state.allJobs.find((j) => j.id === requestedId);
      if (found) {
        openJobDrawer(found);
      }
    }
  } catch (err) {
    state.loading = false;
    state.error = err?.message || 'Impossible de joindre emploi.sncf.com.';
    setLiveStatus('error', 'Connexion emploi.sncf.com indisponible');
    renderErrorState(state.error);
  }
}

async function handleRefresh() {
  if (state.isRefreshing || state.isStaticMode) {
    return;
  }
  state.isRefreshing = true;
  if (dom.refreshBtn) {
    dom.refreshBtn.disabled = true;
    dom.refreshBtn.classList.add('is-spinning');
  }
  setLiveStatus('loading', 'Actualisation depuis emploi.sncf.com…');

  try {
    const response = await fetch('./api/refresh', {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    if (response.status === 429) {
      const payload = await response.json().catch(() => null);
      const seconds = Number(payload?.retryAfterSeconds) || 30;
      setLiveStatus('ok', `Déjà à jour • nouvelle actualisation possible dans ${seconds} s`);
      window.clearTimeout(refreshNoteTimer);
      refreshNoteTimer = window.setTimeout(updateGlobalLiveCounters, 4000);
      return;
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error || `Erreur ${response.status}`);
    }
    await loadJobs();
  } catch (err) {
    setLiveStatus('error', err?.message || 'Échec de l’actualisation');
    window.clearTimeout(refreshNoteTimer);
    refreshNoteTimer = window.setTimeout(() => {
      if (state.allJobs.length > 0) {
        updateGlobalLiveCounters();
      }
    }, 4000);
  } finally {
    state.isRefreshing = false;
    if (dom.refreshBtn) {
      dom.refreshBtn.disabled = false;
      dom.refreshBtn.classList.remove('is-spinning');
    }
  }
}

// --------------------------------------------------------------------------
// Search, Shortcuts & Global Wiring
// --------------------------------------------------------------------------

function initControls() {
  if (dom.searchInput) {
    dom.searchInput.addEventListener('input', () => {
      state.query = dom.searchInput.value;
      if (dom.searchClear) {
        dom.searchClear.hidden = state.query.length === 0;
      }
      renderOpenRoles();
    });

    dom.searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && dom.searchInput.value) {
        event.preventDefault();
        state.query = '';
        dom.searchInput.value = '';
        if (dom.searchClear) {
          dom.searchClear.hidden = true;
        }
        renderOpenRoles();
      }
    });
  }

  if (dom.searchClear) {
    dom.searchClear.addEventListener('click', () => {
      state.query = '';
      if (dom.searchInput) {
        dom.searchInput.value = '';
        dom.searchInput.focus();
      }
      dom.searchClear.hidden = true;
      renderOpenRoles();
    });
  }

  if (dom.resetAllBtn) {
    dom.resetAllBtn.addEventListener('click', resetAllFilters);
  }

  if (dom.refreshBtn) {
    dom.refreshBtn.addEventListener('click', handleRefresh);
  }

  document.addEventListener('click', (event) => {
    const contractLink = event.target.closest('[data-sncf-filter-contract]');
    if (contractLink) {
      event.preventDefault();
      state.selectedContract = contractLink.dataset.sncfFilterContract || '';
      renderOpenRoles();
      scrollToOpenRoles();
      return;
    }

    const regionLink = event.target.closest('[data-sncf-filter-region]');
    if (regionLink) {
      event.preventDefault();
      state.selectedRegion = regionLink.dataset.sncfFilterRegion || '';
      state.showAllRegions = true;
      renderOpenRoles();
      scrollToOpenRoles();
      return;
    }

    const resetRegionLink = event.target.closest('[data-sncf-reset-region]');
    if (resetRegionLink) {
      event.preventDefault();
      state.selectedRegion = '';
      renderOpenRoles();
      scrollToOpenRoles();
      return;
    }

    const sectorLink = event.target.closest('[data-sncf-jump-sector]');
    if (sectorLink) {
      event.preventDefault();
      const slug = sectorLink.dataset.sncfJumpSector;
      resetAllFilters();
      window.requestAnimationFrame(() => {
        const target = document.getElementById(`team-${slug}`);
        if (target) {
          setActiveRailTeam(slug);
          target.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'start',
          });
        } else {
          scrollToOpenRoles();
        }
      });
      return;
    }

    const footerRefresh = event.target.closest('[data-sncf-footer-refresh]');
    if (footerRefresh) {
      event.preventDefault();
      scrollToOpenRoles();
      handleRefresh();
    }
  });
}

// --------------------------------------------------------------------------
// Boot
// --------------------------------------------------------------------------

initHeader();
initHeroSphere3D();
initGlobe3D();
initVideoPlayer();
initScrollAnimations();
initAnimatedStats();
initCultureCarousel();
initDrawerControls();
initNoticePopup();
initControls();
loadJobs();
