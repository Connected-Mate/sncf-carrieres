#!/usr/bin/env node
/**
 * Surgical 1-for-1 builder: transforms the real downloaded lovable.dev/careers SSR HTML
 * (`lovable-raw/careers.html`) + `lovable-raw/media-map.json` into:
 *   - `public/index.html` (100% Lovable markup & classes, adapted for SNCF Carrières,
 *     ZERO inline styles, ZERO inline scripts, ZERO external asset requests)
 *   - `public/assets/lovable-extracted.css` (all extracted inline style attributes
 *     as `[data-lv-s="N"]` rules + `:root` header height rules, strict CSP `style-src 'self'`)
 *   - `public/favicon.svg` (local SVG favicon derived from the Lovable color mark)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function shortHash(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const RAW_HTML_PATH = path.join(ROOT, 'lovable-raw', 'careers.html');
const MEDIA_MAP_PATH = path.join(ROOT, 'lovable-raw', 'media-map.json');
const OUT_HTML_PATH = path.join(ROOT, 'public', 'index.html');
const OUT_EXTRACTED_CSS_PATH = path.join(ROOT, 'public', 'assets', 'lovable-extracted.css');
const OUT_FAVICON_PATH = path.join(ROOT, 'public', 'favicon.svg');

const HERO_SNCF_MEDIA = [
  './sncf-media/hero-sncf-1.jpg',
  './sncf-media/hero-sncf-2.jpg',
  './sncf-media/hero-sncf-3.jpg',
  './sncf-media/hero-sncf-4.jpg',
  './sncf-media/hero-sncf-5.jpg',
  './sncf-media/hero-sncf-6.jpg',
  './sncf-media/hero-sncf-7.jpg',
  './sncf-media/hero-sncf-8.jpg',
  './sncf-media/hero-sncf-9.jpg',
  './sncf-media/hero-sncf-10.jpg',
  './sncf-media/hero-sncf-11.jpg',
  './sncf-media/hero-sncf-12.jpg',
  './sncf-media/hero-sncf-13.webp',
  './sncf-media/hero-sncf-14.webp',
  './sncf-media/hero-sncf-15.webp',
  './sncf-media/hero-sncf-16.jpg',
];
const HERO_SNCF_CREDITS = [
  'Source : emploi.sncf.com · Relation clients en gare',
  'Source : emploi.sncf.com · Ingénieure & mixité',
  'Source : emploi.sncf.com · Ingénierie & cadres',
  'Source : emploi.sncf.com · Gestion des circulations',
  'Source : emploi.sncf.com · Maintenance mécanique',
  'Source : emploi.sncf.com · SI & Data',
  'Source : emploi.sncf.com · Fret ferroviaire',
  'Source : emploi.sncf.com · Service commercial à bord',
  'Source : emploi.sncf.com · Télécoms & Fibre optique',
  'Source : emploi.sncf.com · Fonctions supports',
  'Source : emploi.sncf.com · Alternance et stage',
  'Source : emploi.sncf.com · Conception, études & méthodes',
  'Source : sncf-voyageurs.com · TER',
  'Source : sncf-voyageurs.com · Mass Transit',
  'Source : sncf-voyageurs.com · Matériel roulant',
  'Source : keolis.com · Mobilité partagée',
];
const BENEFITS_SNCF_MEDIA = './sncf-media/benefits-sncf.jpg';
const BENEFITS_SNCF_CREDIT = 'Source : emploi.sncf.com · Énergie & Signalisation';
const TEAM_SNCF_MEDIA = './sncf-media/team-sncf.webp';
const TEAM_SNCF_CREDIT = 'Source : emploi.sncf.com · Nos ambassadeurs SNCF';
const VIDEO_SNCF_CREDIT = 'Source : YouTube · Groupe SNCF (@sncf)';
const CULTURE_CREDIT = 'Illustration : lovable.dev/careers';

function decodeHtmlAttr(str) {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function assertReplace(source, search, replacement, label) {
  if (typeof search === 'string') {
    if (!source.includes(search)) {
      throw new Error(`[build-lovable-sncf] Expected snippet not found for: ${label}`);
    }
    return source.replace(search, replacement);
  }
  if (!search.test(source)) {
    throw new Error(`[build-lovable-sncf] Expected regex not matched for: ${label}`);
  }
  return source.replace(search, replacement);
}

function buildFooterHtml(heartSvg) {
  const colHeadingClass = 'text-foreground-primary-lmk text-label-lmk wrap-anywhere';
  const linkClass =
    'text-foreground-tertiary-lmk text-ui-sm-lmk md:text-ui-lmk hover:text-foreground-primary-lmk focus-outline-lmk rounded-focus-lmk wrap-anywhere transition-[color] duration-150 motion-reduce:transition-none x3moql2 lg:-my-1.5 lg:w-full lg:py-1.5';

  const columns = [
    {
      title: 'Explorer',
      links: [
        { label: 'Postes ouverts', href: '#open-roles' },
        { label: 'Nos implantations', href: '#offices' },
        { label: 'Nos avantages', href: '#benefits' },
        { label: 'Notre culture', href: '#culture' },
      ],
    },
    {
      title: 'Contrats',
      links: [
        { label: 'Offres en CDI', href: '#open-roles', dataAttr: 'data-sncf-filter-contract="cdi"' },
        { label: 'Alternance', href: '#open-roles', dataAttr: 'data-sncf-filter-contract="alternance"' },
        { label: 'Offres en CDD', href: '#open-roles', dataAttr: 'data-sncf-filter-contract="cdd"' },
        { label: 'Stages', href: '#open-roles', dataAttr: 'data-sncf-filter-contract="stage"' },
      ],
    },
    {
      title: 'Filières',
      links: [
        { label: 'Énergie & Électrique', href: '#open-roles', dataAttr: 'data-sncf-jump-sector="energie-electrique"' },
        { label: 'Gestion des circulations', href: '#open-roles', dataAttr: 'data-sncf-jump-sector="gestion-des-circulations"' },
        { label: 'Maintenance & Matériel', href: '#open-roles', dataAttr: 'data-sncf-jump-sector="maintenance-materiel"' },
        { label: 'Conduite', href: '#open-roles', dataAttr: 'data-sncf-jump-sector="conduite"' },
        { label: 'SI & Data', href: '#open-roles', dataAttr: 'data-sncf-jump-sector="si-data"' },
      ],
    },
    {
      title: 'Groupe SNCF',
      links: [
        { label: 'emploi.sncf.com', href: 'https://emploi.sncf.com', external: true },
        { label: 'Keolis Carrières', href: 'https://www.keolis.com/en/join-us', external: true },
        { label: 'SNCF Réseau', href: 'https://www.sncf-reseau.com', external: true },
        { label: 'SNCF Voyageurs', href: 'https://www.sncf-voyageurs.com', external: true },
        { label: 'Gares & Connexions', href: 'https://www.garesetconnexions.sncf', external: true },
      ],
    },
    {
      title: 'Informations',
      links: [
        { label: 'Espace candidat SNCF', href: 'https://emploi.sncf.com/nos-offres', external: true },
        { label: 'Actualiser les offres', href: '#open-roles', dataAttr: 'data-sncf-footer-refresh=""' },
        { label: 'Haut de page', href: '#top' },
      ],
    },
  ];

  const colsMarkup = columns
    .map((col) => {
      const items = col.links
        .map((item) => {
          const ext = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
          const extra = item.dataAttr ? ` ${item.dataAttr}` : '';
          const suffix = item.external ? ' ↗' : '';
          return `<li class="flex"><a class="${linkClass}" href="${item.href}"${ext}${extra}>${item.label}${suffix}</a></li>`;
        })
        .join('');
      return `<div class="flex flex-col gap-4"><h2 class="${colHeadingClass}">${col.title}</h2><ul class="flex flex-col gap-3">${items}</ul></div>`;
    })
    .join('');

  return `<footer class="lmk print:hidden"><div data-nav-dark-lmk="" class="dark-lmk bg-surface-ground-lmk"><div class="max-w-content-lmk md:px-gutter-wide-lmk mx-auto w-full xl:px-0 flex flex-col gap-16 px-chrome-gutter-lmk pt-24 pb-10 md:gap-30 md:pb-12"><div class="flex flex-col gap-12 md:gap-16 lg:grid lg:grid-cols-12 lg:gap-x-4"><a aria-label="SNCF Carrières — Retour en haut" class="focus-outline-lmk rounded-focus-lmk w-fit self-start lg:col-span-2 flex items-center gap-2.5 motion-safe:hover:animate-[heartbeat_1s_ease-in-out]" href="#top">${heartSvg}<span class="text-foreground-primary-lmk text-[17px] font-semibold tracking-tight">SNCF Carrières</span></a><nav aria-label="Pied de page" class="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-y-16 lg:col-span-10 lg:flex lg:justify-between">${colsMarkup}</nav></div><div class="group/bar-lmk flex flex-col gap-4 border-t border-white/10 pt-6 md:flex-row md:items-center md:justify-between"><div class="flex items-center gap-3"><span class="rounded-trigger-lmk text-foreground-on-media-lmk text-label-sm-lmk inline-flex h-9 items-center gap-2 border border-white/12 bg-white/5 px-3 select-none">FR • Monde</span><span class="text-foreground-tertiary-lmk text-ui-sm-lmk">Offres synchronisées en direct avec emploi.sncf.com &amp; Keolis</span></div><p class="text-foreground-tertiary-lmk text-ui-sm-lmk">Portail Carrières SNCF</p></div></div></div></footer>`;
}

function buildDrawerHtml() {
  return `<div class="sncf-drawer-backdrop" data-sncf-drawer-backdrop="" hidden=""></div><aside class="sncf-drawer" data-sncf-drawer="" role="dialog" aria-modal="true" aria-labelledby="sncf-drawer-title" tabindex="-1" hidden=""><div class="sncf-drawer-header"><div class="sncf-drawer-header-top"><p class="sncf-drawer-kicker" data-sncf-drawer-kicker=""></p><button type="button" class="sncf-drawer-close" data-sncf-drawer-close="" aria-label="Fermer le détail de l'offre"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div><h2 id="sncf-drawer-title" class="sncf-drawer-title" data-sncf-drawer-title=""></h2><div class="sncf-drawer-meta" data-sncf-drawer-meta=""></div></div><div class="sncf-drawer-body" data-sncf-drawer-body=""></div><div class="sncf-drawer-footer"><a class="sncf-drawer-btn-primary" data-sncf-drawer-apply="" href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer">Postuler sur SNCF ↗</a><a class="sncf-drawer-btn-secondary" data-sncf-drawer-official="" href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer">Fiche officielle ↗</a><button type="button" class="sncf-drawer-btn-secondary" data-sncf-drawer-copy="">Copier le lien</button></div></aside>`;
}

function buildNoticePopupHtml() {
  return `<aside class="sncf-notice-popup" data-sncf-notice="" role="dialog" aria-label="Information sur ce prototype" hidden=""><p class="sncf-notice-text"><strong>Site non officiel de la SNCF.</strong> Ce prototype présente en direct les offres publiques d’<a class="sncf-notice-inline-link" href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer">emploi.sncf.com</a> et de <a class="sncf-notice-inline-link" href="https://www.keolis.com/en/join-us" target="_blank" rel="noopener noreferrer">Keolis</a>.</p><button type="button" class="sncf-notice-primary" data-sncf-notice-dismiss="">Je comprends</button><div class="sncf-notice-actions"><a class="sncf-notice-secondary" href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer">Voir le site officiel</a><button type="button" class="sncf-notice-secondary" data-sncf-notice-dismiss="">OK</button></div></aside>`;
}

function main() {
  const rawHtml = fs.readFileSync(RAW_HTML_PATH, 'utf8');
  const mediaMap = JSON.parse(fs.readFileSync(MEDIA_MAP_PATH, 'utf8'));

  let html = rawHtml;

  // 1. Extract Lovable's original color heart SVG from the footer BEFORE replacing footer
  const footerStartIdx = html.indexOf('<footer');
  const footerChunk = html.slice(footerStartIdx, footerStartIdx + 12000);
  const heartSvgMatch = footerChunk.match(/<svg[^>]*data-pulse="lovable-logo-color"[\s\S]*?<\/svg>/);
  if (!heartSvgMatch) {
    throw new Error('[build-lovable-sncf] Could not locate lovable-logo-color SVG in footer');
  }
  const footerHeartSvg = heartSvgMatch[0].replace(/class="[^"]*"/, 'class="sncf-heart-mark"');
  const headerHeartSvg = footerHeartSvg
    .replaceAll('_R_5l9caclij5ikmpdbla56_', 'sncf_hdr_heart')
    .replace('class="sncf-heart-mark"', 'class="sncf-heart-mark sncf-heart-mark-sm"');

  // Write standalone favicon.svg from the clean heart SVG
  const faviconSvg = footerHeartSvg
    .replace(/class="[^"]*"/, 'width="32" height="32"')
    .replace(/\sdata-pulse[^=]*="[^"]*"/g, '')
    .replace(/\saria-hidden="true"/g, '');
  fs.writeFileSync(OUT_FAVICON_PATH, `${faviconSvg}\n`, 'utf8');

  // 2. Strip streaming suspense tail (`<div hidden id="S:0">...`)
  const suspenseIdx = html.indexOf('<div hidden id="S:0">');
  if (suspenseIdx !== -1) {
    html = html.slice(0, suspenseIdx) + '</body></html>';
  }

  // 3. Remove ALL <script>...</script> tags
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

  // 4. Remove React SSR comment markers and template placeholders
  html = html.replace(/<!--\$[\?!]?-->|<!--\/\$-->|<!-- -->/g, '');
  html = html.replace(/<template\b[^>]*><\/template>/gi, '');

  // 5. Remove <link rel="preload" ... as="script"> and <link rel="modulepreload">
  html = html.replace(/<link\b[^>]*\bas="script"[^>]*\/?>/gi, '');
  html = html.replace(/<link\b[^>]*\brel="modulepreload"[^>]*\/?>/gi, '');

  // 6. Remove broken favicon/canonical links and add our local favicon.svg
  html = html.replace(/<link\b[^>]*\brel="(?:icon|apple-touch-icon|canonical)"[^>]*\/?>/gi, '');

  // 7. Remove all inline <style>...</style> tags (we move essential rules into lovable-extracted.css)
  html = html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');

  // 8. Remove nonce attributes & csp-nonce meta
  html = html.replace(/<meta\b[^>]*property="csp-nonce"[^>]*\/?>/gi, '');
  html = html.replace(/\s+nonce="[^"]*"/g, '');

  // 9. Update <html> attributes & <head> metadata for SNCF Carrières
  html = assertReplace(
    html,
    '<html lang="en" data-locale="en" dir="ltr">',
    '<html lang="fr" data-locale="fr" dir="ltr">',
    'html lang attribute',
  );

  html = assertReplace(
    html,
    '<title>Careers at Lovable - The last piece of software</title>',
    "<title>SNCF Carrières — Rejoignez l'équipe</title>",
    'page title',
  );

  html = html.replace(
    /Join our world-class team of engineers, designers, and builders shaping the future of software creation\./g,
    'Explorez toutes les offres d’emploi SNCF et Keolis en direct — CDI, alternance, CDD et stages partout en France et à l’international.',
  );
  html = html.replace(
    /Careers at Lovable - The last piece of software/g,
    "SNCF Carrières — Rejoignez l'équipe",
  );
  html = html.replace(/content="Lovable"/g, 'content="SNCF Carrières"');
  html = html.replace(/content="en_US"/g, 'content="fr_FR"');
  html = html.replace(/<meta\b[^>]*property="og:url"[^>]*\/?>/gi, '');
  html = html.replace(/<meta\b[^>]*name="twitter:creator"[^>]*\/?>/gi, '');
  html = html.replace(/<meta\b[^>]*property="og:video[^"]*"[^>]*\/?>/gi, '');

  // Inject our favicon + extracted CSS + overlay CSS right before </head>
  const overlayCssVer = shortHash(path.join(ROOT, 'public', 'styles', 'sncf-overlay.css'));
  html = assertReplace(
    html,
    '</head>',
    '<link rel="icon" href="./favicon.svg" type="image/svg+xml"/>' +
      '<link rel="stylesheet" href="./assets/lovable-extracted.css?v=__EXTRACTED_VER__"/>' +
      `<link rel="stylesheet" href="./styles/sncf-overlay.css?v=${overlayCssVer}"/>` +
      '</head>',
    'head stylesheets injection',
  );

  // 10. Rewrite ALL external media URLs and strip Cloudflare srcSet attributes
  html = html.replace(/\s+srcSet="[^"]*"/gi, '');
  html = html.replace(
    /https:\/\/lovable\.dev\/cdn-cgi\/image\/[^"']+\/(https:\/\/[^"'\s]+)/g,
    (full, innerUrl) => mediaMap[innerUrl] || full,
  );
  for (const [remoteUrl, localPath] of Object.entries(mediaMap)) {
    html = html.replaceAll(remoteUrl, localPath);
  }

  // Point social preview images to our real SNCF team photo
  html = html.replaceAll(
    '/lovable-media/assets.lovable.dev/content/marketing/social/lovable-social-preview-fe2fea6c.jpg',
    TEAM_SNCF_MEDIA,
  );
  html = html.replace(
    '<meta property="og:image:type" content="image/jpeg"/>',
    '<meta property="og:image:type" content="image/webp"/>',
  );
  html = html.replace(
    '<meta property="og:image:width" content="1200"/>',
    '<meta property="og:image:width" content="1920"/>',
  );
  html = html.replace(
    '<meta property="og:image:height" content="630"/>',
    '<meta property="og:image:height" content="1080"/>',
  );

  // 11. Skip link text
  html = html.replace('>Skip to main content<', '>Aller au contenu principal<');

  // 12. Patch <header> — preserve Lovable's exact outer chrome & classes, adapt logo, nav, CTAs
  html = assertReplace(
    html,
    /<header class="lmk site-theme-lmk/,
    '<header data-sncf-header="" class="lmk site-theme-lmk',
    'header marker',
  );

  // Replace Lovable logo anchor inside header
  html = assertReplace(
    html,
    /<a aria-label="Go to homepage" class="([^"]+)" href="\/home"><svg[\s\S]*?<\/svg><\/a>/,
    `<a aria-label="SNCF Carrières — Accueil" class="$1 flex items-center gap-2.5" href="#top">${headerHeartSvg}<span class="sncf-brand-wordmark">SNCF Carrières</span></a>`,
    'header logo',
  );

  // Replace center nav links inside header
  const navLinkClass =
    'text-ui-sm-lmk flex h-8 items-center px-3 whitespace-nowrap transition-[--nav-item-hover-lmk] focus-visible:rounded-full [-webkit-tap-highlight-color:transparent] text-[color:color-mix(in_oklab,var(--foreground-secondary-lmk),var(--foreground-primary-lmk)_var(--nav-item-hover-lmk,0%))] hover:[--nav-item-hover-lmk:100%] focus-outline-lmk';
  const sncfNavList =
    '<ul class="flex items-center">' +
    `<li><a class="${navLinkClass}" href="#offices">Régions</a></li>` +
    `<li><a class="${navLinkClass}" href="#benefits">Avantages</a></li>` +
    `<li><a class="${navLinkClass}" href="#culture">Culture</a></li>` +
    `<li><a class="${navLinkClass}" href="#open-roles">Postes ouverts</a></li>` +
    `<li><a class="${navLinkClass}" href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer">Site officiel ↗</a></li>` +
    '</ul>';

  html = assertReplace(
    html,
    /<nav aria-label="Main menu" class="([^"]+)">[\s\S]*?<\/nav>/,
    `<nav aria-label="Navigation principale" class="$1"><span aria-hidden="true" class="sliding-pill-lmk pointer-events-none absolute inset-0 -z-10 bg-neutral-border-lmk"></span>${sncfNavList}</nav>`,
    'header center nav',
  );

  // Replace right CTA buttons in header (preserve exact Lovable pill button classes)
  html = assertReplace(
    html,
    /(<a id="login-link"[^>]*?)href="\/login\?redirect=%2Fcareers"([^>]*><span[^>]*><\/span>)Log in<\/a>/,
    '$1href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer"$2emploi.sncf.com</a>',
    'header secondary button',
  );
  html = assertReplace(
    html,
    /(<a id="signup-link"[^>]*?)href="\/signup\?redirect=%2Fcareers"([^>]*><span[^>]*><\/span>)Get started<\/a>/,
    '$1href="#open-roles"$2Voir les postes</a>',
    'header primary button',
  );

  // Add mobile nav panel right before </header>
  const mobileMenuPanel =
    '<div class="sncf-mobile-nav" data-sncf-mobile-nav="" hidden="">' +
    '<nav aria-label="Navigation mobile" class="sncf-mobile-nav-inner">' +
    '<a href="#offices" class="sncf-mobile-link">Régions</a>' +
    '<a href="#benefits" class="sncf-mobile-link">Avantages</a>' +
    '<a href="#culture" class="sncf-mobile-link">Culture</a>' +
    '<a href="#open-roles" class="sncf-mobile-link">Postes ouverts</a>' +
    '<a href="https://emploi.sncf.com" target="_blank" rel="noopener noreferrer" class="sncf-mobile-link">emploi.sncf.com ↗</a>' +
    '</nav></div>';
  html = assertReplace(html, '</header>', `${mobileMenuPanel}</header>`, 'mobile nav panel');

  // 13. Patch HERO section
  html = assertReplace(
    html,
    '<section class="bg-marketing-muted overflow-hidden">',
    '<section id="top" class="bg-marketing-muted overflow-hidden">',
    'hero section id',
  );
  html = assertReplace(
    html,
    '<h1 class="leading-tighter text-7xl font-bold tracking-tighter md:text-9xl mb-8 leading-[0.82]! lg:max-xl:text-8xl">',
    '<h1 class="leading-tighter text-7xl font-bold tracking-tighter md:text-9xl mb-8 lg:max-xl:text-8xl sncf-hero-h1">',
    'hero h1 class',
  );
  html = assertReplace(
    html,
    '<span class="block" style="transform:translateY(10px)">Shape</span> <span class="block" style="transform:translateY(10px)">',
    '<span class="block lv-hero-rise lv-hero-d0">Façonnez</span> <span class="block whitespace-nowrap lv-hero-rise lv-hero-d1">',
    'hero h1 line 1',
  );
  html = assertReplace(
    html,
    'data-pulse-layer="pattern">the world</span>',
    'data-pulse-layer="pattern">la mobilité</span>',
    'hero h1 gradient word',
  );
  html = assertReplace(
    html,
    '<p class="text-balance text-marketing-foreground mb-8 text-xl leading-snug">We’re a team of founders, builders, and curious minds. If you’re obsessed with impact and motivated to help millions of people succeed with their ideas, we’d love to meet you.</p>',
    '<p class="text-balance text-marketing-foreground mb-8 text-xl leading-snug lv-hero-rise lv-hero-d2">Nous sommes une équipe de techniciens, d’ingénieurs, de conducteurs et d’innovateurs. Si vous souhaitez avoir un impact concret sur le quotidien de millions de voyageurs, rejoignez-nous.</p>',
    'hero subtitle',
  );
  html = assertReplace(
    html,
    /<a class="([^"]+)" href="#open-roles"><span aria-hidden="true" class="pointer-events-none absolute inset-\(--button-primary-lift-inset-lmk\)"><\/span>See open positions<\/a>/,
    '<a class="lv-hero-rise lv-hero-d3 $1" href="#open-roles"><span aria-hidden="true" class="pointer-events-none absolute inset-(--button-primary-lift-inset-lmk)"></span>Voir les postes ouverts</a>',
    'hero CTA',
  );

  // Hero collage stage & 16 cards (driven by exact 3D Fibonacci sphere physics in sncf-bridge.js)
  html = assertReplace(
    html,
    '<div class="relative h-[742px] w-[722px] cursor-auto touch-pan-y select-none motion-safe:cursor-grab motion-safe:active:cursor-grabbing">',
    '<div data-hero-stage="" class="relative h-[742px] w-[722px] cursor-auto touch-pan-y select-none motion-safe:cursor-grab motion-safe:active:cursor-grabbing">',
    'hero stage',
  );

  let heroCardIndex = 0;
  html = html.replace(
    /<div class="rounded-5 absolute top-1\/2 left-1\/2 overflow-hidden will-change-transform" style="width:290px;height:315px;opacity:0;transition:opacity 800ms ease-in-out, filter 800ms ease-in-out">/g,
    () => {
      const idx = heroCardIndex++;
      return `<div data-hero-card="${idx}" class="rounded-5 absolute top-1/2 left-1/2 overflow-hidden will-change-transform sncf-hero-card">`;
    },
  );
  if (heroCardIndex !== 16) {
    throw new Error(`[build-lovable-sncf] Expected 16 hero cards, found ${heroCardIndex}`);
  }
  // Replace all 16 Lovable hero photos with real SNCF/Keolis photos, eager load, and hover source credit
  for (let i = 1; i <= 16; i += 1) {
    const credit = HERO_SNCF_CREDITS[i - 1];
    html = assertReplace(
      html,
      new RegExp(
        `<img src="/lovable-media/assets\\.lovable\\.dev/content/careers/hero/careers-hero-${i}\\.jpg" draggable="false" alt="" class="absolute inset-0 h-full w-full object-cover" loading="lazy"([^>]*?)/>`,
      ),
      `<img src="${HERO_SNCF_MEDIA[i - 1]}" draggable="false" alt="${credit}" class="absolute inset-0 h-full w-full object-cover" loading="eager"$1/><span class="sncf-photo-credit sncf-photo-credit-compact">${credit}</span>`,
      `hero sncf photo ${i}`,
    );
  }

  // Replace Benefits portrait 2:3 photo with real SNCF railway technician portrait + hover source credit
  html = assertReplace(
    html,
    /<div class="rounded-5 relative aspect-square overflow-hidden md:aspect-\[2\/3\]"><img src="\/lovable-media\/assets\.lovable\.dev\/content\/careers\/benefits-walk\.webp" alt="" class="absolute inset-0 h-full w-full object-cover" loading="lazy"([^>]*?)\/><\/div>/,
    `<div class="rounded-5 relative aspect-square overflow-hidden md:aspect-[2/3] sncf-photo-credit-wrap"><img src="${BENEFITS_SNCF_MEDIA}" alt="Technicien SNCF en intervention sur un signal lumineux ferroviaire" class="absolute inset-0 h-full w-full object-cover" loading="eager"$1/><span class="sncf-photo-credit">${BENEFITS_SNCF_CREDIT}</span></div>`,
    'benefits sncf photo',
  );

  // Replace bottom Team photo with real SNCF Ambassadeurs group photo wrapped with hover source credit
  html = assertReplace(
    html,
    /<img src="\/lovable-media\/assets\.lovable\.dev\/content\/careers\/team-2026\.webp" width="2688" height="1431"([^>]*?)\/>/,
    `<div class="relative overflow-hidden rounded-6 sncf-photo-credit-wrap"><img src="${TEAM_SNCF_MEDIA}" width="1920" height="1080"$1/><span class="sncf-photo-credit">${TEAM_SNCF_CREDIT}</span></div>`,
    'team sncf photo',
  );

  // Add subtle hover credit on the 3 Culture illustration panels
  for (const artName of ['driver-not-passenger-2.png', 'care-deeply-2x.png', 'legacy-2.png']) {
    html = assertReplace(
      html,
      new RegExp(`(<img src="/lovable-media/storage\\.googleapis\\.com/lovable-assets/careers/${artName.replace('.', '\\.')}"[^>]*?/>)`),
      `$1<span class="sncf-photo-credit">${CULTURE_CREDIT}</span>`,
      `culture credit ${artName}`,
    );
  }

  for (const imgName of [
    'driver-not-passenger-2.png',
    'care-deeply-2x.png',
    'legacy-2.png',
    'team-sncf.webp',
  ]) {
    html = html.replace(
      new RegExp(`(${imgName.replace('.', '\\.')}"[^>]*?)loading="lazy"`, 'g'),
      '$1loading="eager"',
    );
  }

  // 14. Patch OFFICES & GLOBE section
  html = assertReplace(
    html,
    '<div class="w-full overflow-x-clip pt-10 pb-0 md:pt-16 lg:pb-16"><div class="container">',
    '<div id="offices" data-lv-reveal="" class="w-full overflow-x-clip pt-10 pb-0 md:pt-16 lg:pb-16 scroll-mt-24"><div class="container">',
    'offices section id',
  );
  html = assertReplace(
    html,
    '<p class="text-marketing-muted-foreground text-xl">Our offices</p>',
    '<p class="text-marketing-muted-foreground text-xl">Nos implantations</p>',
    'offices eyebrow',
  );
  html = assertReplace(
    html,
    'Five offices, <span style="',
    'En France et dans le monde, <span style="',
    'offices heading prefix',
  );
  html = assertReplace(
    html,
    'class="gradient-text-sweep inline -mr-[0.1em] pr-[0.1em]">one team.</span>',
    'class="gradient-text-sweep inline -mr-[0.1em] pr-[0.1em]">une équipe.</span>',
    'offices heading sweep',
  );
  html = assertReplace(
    html,
    'Our home is Stockholm, and we&#x27;re growing in London, New York, Boston, and San Francisco.',
    'Nos équipes font vivre la mobilité partout en France avec la SNCF et à l’international avec notre filiale Keolis — en Europe, en Amérique du Nord, au Moyen-Orient et en Australie.',
    'offices intro',
  );

  // Replace static 5-city UL with dynamic target container
  html = assertReplace(
    html,
    /<ul role="list" class="mt-6 max-w-md">[\s\S]*?<\/ul>/,
    '<ul role="list" class="mt-6 max-w-md" data-sncf-regions-list=""><li class="py-2 text-sm text-marketing-muted-foreground">Chargement des implantations en direct…</li></ul>',
    'offices regions list',
  );

  html = assertReplace(
    html,
    /<p class="text-marketing-muted-foreground mt-4 max-w-md">Also hiring[\s\S]*?<\/p>/,
    '<p class="text-marketing-muted-foreground mt-4 max-w-md">Nous recrutons dans <a class="rounded-1 -my-0.5 py-0.5 underline decoration-current/30 underline-offset-2 transition-colors duration-300 ease-out focus-visible:text-marketing-foreground focus-visible:decoration-current [@media(hover:hover)]:hover:text-marketing-foreground [@media(hover:hover)]:hover:decoration-current" href="#open-roles" data-sncf-reset-region="">toutes les régions</a>, à l’<a class="rounded-1 -my-0.5 py-0.5 underline decoration-current/30 underline-offset-2 transition-colors duration-300 ease-out focus-visible:text-marketing-foreground focus-visible:decoration-current [@media(hover:hover)]:hover:text-marketing-foreground [@media(hover:hover)]:hover:decoration-current" href="#open-roles" data-sncf-filter-region="international">international</a> et en <a class="rounded-1 -my-0.5 py-0.5 underline decoration-current/30 underline-offset-2 transition-colors duration-300 ease-out focus-visible:text-marketing-foreground focus-visible:decoration-current [@media(hover:hover)]:hover:text-marketing-foreground [@media(hover:hover)]:hover:decoration-current" href="#open-roles" data-sncf-filter-contract="alternance">alternance</a>.</p>',
    'offices subtext',
  );

  // Globe: replace static Lovable globe inner overlay with interactive 3D Vector Globe mount + continent switcher pills
  html = assertReplace(
    html,
    /<div aria-hidden="true" class="@container relative aspect-\[611\.25\/461\.2\] min-h-0 w-full max-w-\[611px\] justify-self-center select-none \[clip-path:inset\(-100%_-100%_0_-100%\)\]">[\s\S]*?<span class="absolute touch-pan-y rounded-full motion-safe:cursor-grab motion-safe:data-spinning:cursor-grabbing" style="[^"]*"><\/span><\/div><\/div>/,
    '<div class="sncf-globe-column flex flex-col items-center w-full max-w-[611px] justify-self-center">' +
      '<div role="region" aria-label="Globe interactif des implantations SNCF et Keolis en France et dans le monde" class="@container relative aspect-[611.25/461.2] min-h-0 w-full select-none [clip-path:inset(-100%_-100%_0_-100%)]">' +
      '<div class="relative [--globe-px:calc(100cqw/611.25)]" style="margin-top:calc(var(--globe-px) * -40.06);width:calc(var(--globe-px) * 611.25);height:calc(var(--globe-px) * 622.5)">' +
      '<img src="./assets/globe-sphere-Bkz8G22W.svg" alt="" draggable="false" class="absolute max-w-none pointer-events-none" style="left:calc(var(--globe-px) * -12.704);top:calc(var(--globe-px) * 56);width:calc(var(--globe-px) * 636.721);height:calc(var(--globe-px) * 636.721)"/>' +
      '<canvas data-sncf-globe-canvas="" width="625" height="625" class="absolute pointer-events-none" style="left:calc(var(--globe-px) * -6.834);top:calc(var(--globe-px) * 56);width:calc(var(--globe-px) * 624.918);height:calc(var(--globe-px) * 624.918)"></canvas>' +
      '<span class="absolute pointer-events-none" style="left:calc(var(--globe-px) * -39);top:calc(var(--globe-px) * 270);width:calc(var(--globe-px) * 689);height:calc(var(--globe-px) * 440);background:linear-gradient(to bottom, transparent, color-mix(in oklch, var(--color-marketing-background) 85%, transparent) 38.15%, var(--color-marketing-background) 52.56%)"></span>' +
      '<div data-sncf-globe-root="" class="absolute inset-0 motion-safe:[&amp;:not([data-entered])]:opacity-0">' +
      '<svg data-sncf-globe-svg="" class="pointer-events-none absolute inset-0 size-full overflow-visible" viewBox="0 0 611.25 622.5"></svg>' +
      '<span data-sncf-globe-drag="" class="sncf-globe-drag-layer absolute rounded-full motion-safe:cursor-grab motion-safe:data-spinning:cursor-grabbing" style="left:calc(var(--globe-px) * -7.046);top:calc(var(--globe-px) * 56.412);width:calc(var(--globe-px) * 624.388);height:calc(var(--globe-px) * 624.388)"></span>' +
      '<div data-sncf-globe-chips="" class="sncf-globe-chips-layer absolute inset-0 pointer-events-none"></div>' +
      '</div>' +
      '<button type="button" class="sncf-globe-recenter" data-sncf-globe-recenter="" hidden="">Recentrer sur la France</button>' +
      '</div></div>' +
      '<div class="sncf-globe-zones" role="group" aria-label="Explorer le globe par continent" data-sncf-globe-zones="">' +
      '<button type="button" class="sncf-globe-zone-pill is-active" data-sncf-globe-zone="europe" aria-pressed="true">Europe &amp; France</button>' +
      '<button type="button" class="sncf-globe-zone-pill" data-sncf-globe-zone="americas" aria-pressed="false">Amérique du Nord</button>' +
      '<button type="button" class="sncf-globe-zone-pill" data-sncf-globe-zone="australia" aria-pressed="false">Australie</button>' +
      '</div></div>',
    'globe interactive 3D mount',
  );

  // 15. Patch BENEFITS section
  html = assertReplace(
    html,
    '<div class="w-full py-10 md:py-16"><div class="container"><div style="opacity:0"><div class="grid grid-cols-1 items-start gap-10 md:grid-cols-2 md:gap-20 2xl:items-center">',
    '<div id="benefits" data-lv-reveal="" class="w-full py-10 md:py-16 scroll-mt-24"><div class="container"><div><div class="grid grid-cols-1 items-start gap-10 md:grid-cols-2 md:gap-20 2xl:items-center">',
    'benefits section id',
  );
  html = html.replace(/>Global benefits<\/h2>/g, '>Nos avantages</h2>');

  const benefitReplacements = [
    [
      'Equity upside</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Meaningful equity so every team member has skin in the game.</p>',
      'Facilités de circulation</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Des tarifs préférentiels sur le réseau ferroviaire pour vous et vos proches, en France et en Europe.</p>',
    ],
    [
      'Wellness &amp; health</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Comprehensive health coverage plus wellness budget for gym, sports clubs, and more.</p>',
      'Santé &amp; équilibre</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Une protection sociale complète, des accords de télétravail et un accompagnement au quotidien.</p>',
    ],
    [
      'Paid parental leave</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Generous parental leave topped up globally, no matter where you are.</p>',
      'Écoles métiers &amp; formation</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Des campus dédiés et des formations rémunérées pour apprendre un métier et évoluer durablement.</p>',
    ],
    [
      'Unlimited AI access</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">All the AI tools you need, fully covered. No limits, no approvals, just build.</p>',
      'Mobilité interne</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Plus de 150 métiers au sein du groupe pour explorer de nouvelles filières ou changer de région.</p>',
    ],
    [
      'Relocation support</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Moving countries is a big deal. We help make it a little less so.</p>',
      'Impact bas-carbone</h3><p class="text-marketing-muted-foreground text-balance text-xl leading-[1.1] tracking-tight md:text-2xl max-w-sm font-normal opacity-70">Agissez concrètement pour la transition écologique au service de la mobilité la plus décarbonée.</p>',
    ],
  ];
  for (let i = 0; i < benefitReplacements.length; i += 1) {
    html = assertReplace(html, benefitReplacements[i][0], benefitReplacements[i][1], `benefit ${i + 1}`);
  }

  // 16. Patch VIDEO section — Compact Jean Castex preview card (760px, live muted loop + clean bottom controls)
  html = assertReplace(
    html,
    /<div class="w-full"><div class="container"><div style="opacity:0"><div class="bg-marketing-muted rounded-6 relative aspect-video w-full overflow-hidden"><video[\s\S]*?<\/video><div class="absolute inset-0 z-10 flex items-center justify-center p-4"><img[^>]+anton\.webp"[^>]*\/>(<button[\s\S]*?<\/button>)<\/div><\/div>/,
    () =>
      '<div id="video" data-lv-reveal="" class="w-full scroll-mt-24"><div class="container"><div>' +
      '<div class="bg-marketing-muted relative aspect-video w-full overflow-hidden sncf-video-card" data-sncf-video-card="">' +
      '<img src="./lovable-media/jean-castex-sncf.jpg" alt="Jean Castex, Président-directeur général du groupe SNCF — Cap sur la jeunesse !" class="sncf-video-poster" loading="eager" decoding="async"/>' +
      '<div class="sncf-video-preview-slot" data-sncf-video-preview="" aria-hidden="true"></div>' +
      '<div class="sncf-video-overlay" data-sncf-video-overlay="">' +
      '<div class="sncf-video-scrim" aria-hidden="true"></div>' +
      '<span class="sncf-video-badge"><span class="sncf-video-badge-dot" aria-hidden="true"></span><span>Cap sur la jeunesse !</span></span>' +
      `<span class="sncf-photo-credit sncf-photo-credit-top-right">${VIDEO_SNCF_CREDIT}</span>` +
      '<div class="sncf-video-bar">' +
      '<button type="button" class="sncf-video-play-btn" data-sncf-video-play="" aria-label="Regarder la vidéo de Jean Castex (3 minutes 14)">' +
      '<svg class="sncf-video-play-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.25 3.15a.8.8 0 0 1 1.2-.69l8.1 4.85a.8.8 0 0 1 0 1.38l-8.1 4.85a.8.8 0 0 1-1.2-.69V3.15Z" fill="currentColor"/></svg>' +
      '<span class="sncf-video-play-label">Regarder la vidéo</span>' +
      '<span class="sncf-video-duration">3:14</span>' +
      '</button>' +
      '<div class="sncf-video-caption">' +
      '<p class="sncf-video-speaker">Jean Castex</p>' +
      '<p class="sncf-video-role">PDG · Groupe SNCF</p>' +
      '</div></div></div></div>',
    'video showcase card (Jean Castex)',
  );

  // 17. Patch CULTURE carousel section
  html = assertReplace(
    html,
    '<section class="w-full space-y-8 py-10 md:space-y-10 md:py-16"><div class="container"><h2 class="font-semibold text-3xl leading-[1.1] tracking-tight md:text-4xl">You&#x27;ll love it here if…</h2></div><div class="w-full overflow-x-clip mx-auto max-w-[1920px]"',
    '<section id="culture" class="w-full space-y-8 py-10 md:space-y-10 md:py-16 scroll-mt-24"><div class="container"><div class="sncf-culture-header"><h2 class="font-semibold text-3xl leading-[1.1] tracking-tight md:text-4xl">Vous allez vous plaire ici si…</h2><div class="sncf-carousel-controls"><button type="button" class="sncf-carousel-btn" data-sncf-carousel-prev="" aria-label="Carte précédente"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M9.5 4.5L6 8L9.5 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="sncf-carousel-btn" data-sncf-carousel-next="" aria-label="Carte suivante"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.5 4.5L10 8L6.5 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div></div><div data-sncf-carousel="" class="w-full overflow-x-clip mx-auto max-w-[1920px] sncf-carousel-viewport"',
    'culture section header',
  );

  html = assertReplace(
    html,
    '<div class="cursor-grab overflow-hidden select-none active:cursor-grabbing"><div class="flex">',
    '<div class="cursor-grab overflow-hidden select-none active:cursor-grabbing" data-sncf-carousel-box=""><div class="flex sncf-carousel-track" data-sncf-carousel-track="">',
    'culture track',
  );

  // Tag the 3 slides & translate their copy
  let slideIdx = 0;
  html = html.replace(
    /<div class="relative w-\[calc\(100%-2rem\)\] flex-\[0_0_auto\] sm:max-w-\[576px\] md:max-w-\[704px\] lg:max-w-\[896px\] xl:max-w-\[1120px\] 2xl:max-w-\[1344px\] mr-8 text-left transition-opacity duration-500 opacity-(?:100|20)">/g,
    () => {
      const i = slideIdx++;
      return `<div data-sncf-slide="${i}" class="relative w-[calc(100%-2rem)] flex-[0_0_auto] sm:max-w-[576px] md:max-w-[704px] lg:max-w-[896px] xl:max-w-[1120px] 2xl:max-w-[1344px] mr-8 text-left transition-opacity duration-500 sncf-carousel-slide${i === 0 ? ' is-active' : ''}">`;
    },
  );
  if (slideIdx !== 3) {
    throw new Error(`[build-lovable-sncf] Expected 3 culture slides, found ${slideIdx}`);
  }

  const cultureCopy = [
    ['Show “You are a driver. Not a passenger.”', 'Afficher « Vous aimez être aux commandes. »'],
    ['You are a driver. Not a passenger.', 'Vous aimez être aux commandes.'],
    [
      'Move fast, ship often. Results over talk. When things get messy, lean in. That&#x27;s where the opportunity is.',
      'Prendre des initiatives, livrer du concret, trouver des solutions sur le terrain comme dans le code. Face à la complexité, vous répondez présent.',
    ],
    ['>Ship</span>', ">Esprit d'équipe</span>"],
    ['>Results over talk</span>', '>Impact concret</span>'],
    ['>Focused urgency</span>', ">Sens de l'urgence</span>"],
    ['>Thrive in chaos</span>', '>Autonomie</span>'],
    ['Show “You care deeply.”', "Afficher « L'exigence vous anime. »"],
    ['You care deeply.', "L'exigence vous anime."],
    [
      'Put customers first. Obsess over the craft. Have the courage to do things differently — even when the easier path is right there.',
      'Placer les voyageurs au cœur de chaque décision. Soigner la sécurité, la ponctualité et la qualité du service jusque dans les moindres détails.',
    ],
    ['>Customers first</span>', ">Voyageurs d'abord</span>"],
    ['>Exceptional craft</span>', '>Sécurité absolue</span>'],
    ['>Dare to be different</span>', '>Savoir-faire</span>'],
    ['Show “You want to build a legacy.”', 'Afficher « Vous voulez construire durablement. »'],
    ['You want to build a legacy.', 'Vous voulez construire durablement.'],
    [
      'Hold a high bar. Choose candor over comfort. Lift the people around you — and leave your ego at the door.',
      'Transmettre votre expertise, faire grandir le collectif et participer à un réseau ferroviaire qui façonne le pays pour les décennies à venir.',
    ],
    ['>Obsess over talent</span>', '>Transmission</span>'],
    ['>Candor over comfort</span>', '>Bienveillance</span>'],
    ['>Lift the collective</span>', '>Ambition collective</span>'],
  ];
  for (const [from, to] of cultureCopy) {
    html = assertReplace(html, from, to, `culture copy: ${from.slice(0, 32)}`);
  }

  // 18. Patch #open-roles section (keep Lovable's exact structure & classes, connect to live SNCF API)
  const openRolesStart = html.indexOf('<div id="open-roles" class="w-full scroll-mt-30">');
  const firstTeamStart = html.indexOf('<section id="team-design"');
  const afterRolesAnchor = html.indexOf('<div class="w-full pb-18">');
  if (openRolesStart === -1 || firstTeamStart === -1 || afterRolesAnchor === -1) {
    throw new Error('[build-lovable-sncf] Could not locate #open-roles boundaries');
  }

  // Extract Lovable's exact search input group from inside #open-roles
  const openRolesHeaderAndSidebar = html.slice(openRolesStart, firstTeamStart);
  const searchGroupMatch = openRolesHeaderAndSidebar.match(
    /<div data-pulse="search-input"[\s\S]*?<input[^>]+value=""\/><\/div>/,
  );
  if (!searchGroupMatch) {
    throw new Error('[build-lovable-sncf] Could not extract Pulse search input');
  }

  const sncfSearchGroup = searchGroupMatch[0]
    .replace('id="base-ui-_R_4bktb9caclij5ikmpdbla56_"', 'id="sncf-roles-search" data-sncf-search=""')
    .replace('aria-label="Search roles"', 'aria-label="Rechercher un poste, une ville ou un pays"')
    .replace('placeholder="Search roles"', 'placeholder="Rechercher poste, ville, pays…"')
    .replace(
      'value=""/></div>',
      'value=""/><button type="button" class="sncf-search-clear" data-sncf-search-clear="" aria-label="Effacer la recherche" hidden=""><svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>',
    );

  // Extract Lovable's exact sweep style on "Join the team."
  const sweepSpanMatch = openRolesHeaderAndSidebar.match(
    /<span style="[^"]*" class="gradient-text-sweep[^"]*">Join the team\.<\/span>/,
  );
  if (!sweepSpanMatch) {
    throw new Error('[build-lovable-sncf] Could not extract open-roles gradient-text-sweep span');
  }
  const sncfSweepSpan = sweepSpanMatch[0].replace('Join the team.', "Rejoignez l'équipe.");

  const rebuiltOpenRoles =
    '<div id="open-roles" data-lv-reveal="" class="w-full scroll-mt-30"><div class="container"><div><div>' +
    `<div class="sncf-roles-heading-row"><h2 class="text-4xl leading-[1.1] font-semibold tracking-tight md:text-5xl text-balance">Postes ouverts. ${sncfSweepSpan}</h2>` +
    '<div class="sncf-live-bar" data-sncf-live-bar=""><span class="sncf-live-pill"><span class="sncf-live-dot" data-sncf-live-dot="" aria-hidden="true"></span><span data-sncf-live-text="">Connexion à emploi.sncf.com &amp; Keolis…</span></span><button type="button" class="sncf-refresh-btn" data-sncf-refresh=""><svg class="sncf-refresh-icon" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1M13.5 2.5v2.75H10.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Actualiser</span></button></div></div>' +
    '<div class="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:items-start lg:gap-x-12">' +
    '<div class="sncf-roles-sidebar max-lg:contents lg:sticky lg:top-[calc(var(--header-height,64px)+24px)] lg:-m-1.5 lg:block lg:max-h-[calc(100vh-var(--header-height,64px)-48px)] lg:overflow-y-auto lg:p-1.5">' +
    sncfSearchGroup +
    '<fieldset class="min-w-0 border-0 p-0 mb-5 lg:mb-6" data-sncf-contracts-fieldset=""><legend class="text-marketing-foreground/70 mb-2.5 text-xs/4 font-[500] tracking-[0.1em] uppercase p-0">Contrat</legend><div class="flex flex-wrap gap-1.5" data-sncf-contracts=""></div></fieldset>' +
    '<fieldset class="min-w-0 border-0 p-0 mb-5 lg:mb-7" data-sncf-locations-fieldset=""><legend class="text-marketing-foreground/70 mb-2.5 text-xs/4 font-[500] tracking-[0.1em] uppercase p-0">Région / Pays</legend><div class="flex flex-wrap gap-1.5" data-sncf-locations=""></div></fieldset>' +
    '<p id="careers-teams-label" class="text-marketing-foreground/70 mb-2.5 hidden text-xs/4 font-[500] tracking-[0.1em] uppercase lg:block">Métiers</p>' +
    '<div class="border-marketing-foreground/8 bg-marketing-background sticky top-[var(--header-height,64px)] z-30 -mx-4 flex items-center gap-2 border-b px-4 py-2.5 [@media(max-height:400px)]:static sm:-mx-8 sm:px-8 lg:border-l-marketing-foreground/12 lg:static lg:z-auto lg:mx-0 lg:block lg:border-b-0 lg:border-l lg:bg-transparent lg:p-0">' +
    '<nav aria-labelledby="careers-teams-label" class="relative min-w-0 flex-1 overflow-x-auto -mx-4 px-4 sm:-mx-8 sm:px-8 [scrollbar-width:none] [&amp;::-webkit-scrollbar]:hidden lg:mx-0 lg:overflow-visible lg:px-0">' +
    '<ul role="list" class="flex w-max gap-2 lg:block lg:w-auto" data-sncf-teams=""></ul>' +
    '</nav></div></div>' +
    '<div class="min-w-0 pt-7 lg:pt-0">' +
    '<p class="sr-only" aria-live="polite" data-sncf-live-count="">Chargement des offres SNCF &amp; Keolis…</p>' +
    '<div class="sncf-active-filters" data-sncf-active-filters="" hidden=""><span data-sncf-active-summary=""></span><button type="button" class="sncf-reset-btn" data-sncf-reset-all="">Réinitialiser les filtres</button></div>' +
    '<div class="flex flex-col gap-10" data-sncf-roles-container="">' +
    '<div class="sncf-skeleton-group" aria-hidden="true"><div class="sncf-skeleton-heading"></div><div class="sncf-skeleton-row"></div><div class="sncf-skeleton-row"></div><div class="sncf-skeleton-row"></div><div class="sncf-skeleton-row"></div></div>' +
    '</div></div></div></div></div></div></div>';

  html = html.slice(0, openRolesStart) + rebuiltOpenRoles + html.slice(afterRolesAnchor);

  // 19. Patch Stats & Team Photo section
  html = assertReplace(
    html,
    '<div class="mb-8 flex flex-col gap-20 py-6 md:flex-row md:py-10">',
    '<div data-sncf-stats="" class="mb-8 flex flex-col gap-20 py-6 md:flex-row md:py-10">',
    'stats container',
  );
  html = assertReplace(
    html,
    '<span class="text-marketing-foreground"><span>400</span>+</span><br/><span class="text-marketing-muted-foreground">Lovable People</span>',
    '<span class="text-marketing-foreground"><span data-sncf-stat-offers="">790</span>+</span><br/><span class="text-marketing-muted-foreground">Offres en direct</span>',
    'stats offers',
  );
  html = assertReplace(
    html,
    '<span class="text-marketing-foreground"><span>60</span></span><br/><span class="text-marketing-muted-foreground">Nationalities</span>',
    '<span class="text-marketing-foreground"><span data-sncf-stat-countries="">8</span></span><br/><span class="text-marketing-muted-foreground">Pays couverts</span>',
    'stats countries',
  );
  html = assertReplace(
    html,
    'alt="The Lovable team making heart signs in the office atrium"',
    'alt="Les équipes Ambassadeurs SNCF réunies"',
    'team photo alt',
  );

  // 20. Replace Footer with SNCF dark footer preserving Lovable's exact dark footer classes & heart mark
  html = assertReplace(
    html,
    /<footer class="lmk print:hidden">[\s\S]*?<\/footer>/,
    buildFooterHtml(footerHeartSvg),
    'footer replacement',
  );

  // 21. Inject Slide-over Detail Drawer + Bottom-Right Floating Notice Pop-up + ES Module bridge script before </body>
  const bridgeJsVer = shortHash(path.join(ROOT, 'public', 'js', 'sncf-bridge.js'));
  html = assertReplace(
    html,
    '</body>',
    `${buildDrawerHtml()}${buildNoticePopupHtml()}<script type="module" src="./js/sncf-bridge.js?v=${bridgeJsVer}"></script></body>`,
    'drawer, notice popup and bridge script injection',
  );

  // 21b. Convert all local asset/media/style/script/favicon paths to relative `./...` for GitHub Pages subpath compatibility
  html = html.replace(
    /\b(href|src|content)="\/((?:assets|lovable-media|sncf-media|styles|js)\/[^"]*|favicon\.svg)"/g,
    '$1="./$2"',
  );

  // 22. Neutralize remaining SSR Framer Motion `style="opacity:0"` wrappers
  html = html.replace(/\sstyle="opacity:0"/g, '');

  // 23. Extract ALL remaining inline style="..." attributes into lovable-extracted.css
  const styleToId = new Map();
  let styleCounter = 0;

  html = html.replace(/\sstyle="([^"]*)"/g, (_match, rawStyle) => {
    let cssText = decodeHtmlAttr(rawStyle).trim();
    if (!cssText) {
      return '';
    }

    // Safety guard: never allow external URLs or data: URIs into extracted CSS
    if (/url\s*\(/i.test(cssText)) {
      throw new Error(`[build-lovable-sncf] Unexpected url() in inline style: ${cssText.slice(0, 120)}`);
    }

    let id = styleToId.get(cssText);
    if (!id) {
      styleCounter += 1;
      id = String(styleCounter);
      styleToId.set(cssText, id);
    }
    return ` data-lv-s="${id}"`;
  });

  // Build extracted CSS file
  const cssLines = [
    '/* Auto-generated by scripts/build-lovable-sncf.mjs — strict CSP style-src self */',
    ':root{--header-height:calc(var(--spacing-nav-bar-lmk) + var(--safe-area-inset-top))}',
    '@media (display-mode: browser){:root{--header-height:var(--spacing-nav-bar-lmk)}}',
    '@view-transition{navigation:auto}',
    '',
  ];
  for (const [cssText, id] of styleToId.entries()) {
    cssLines.push(`[data-lv-s="${id}"]{${cssText}}`);
  }

  const extractedCssText = `${cssLines.join('\n')}\n`;
  fs.writeFileSync(OUT_EXTRACTED_CSS_PATH, extractedCssText, 'utf8');
  const extractedCssVer = crypto.createHash('sha256').update(extractedCssText).digest('hex').slice(0, 8);
  html = html.replace('__EXTRACTED_VER__', extractedCssVer);
  fs.writeFileSync(OUT_HTML_PATH, html, 'utf8');

  // 24. Self-verification checks
  const inlineStyleMatches = html.match(/\sstyle="/g) || [];
  const styleTagMatches = html.match(/<style\b/gi) || [];
  const inlineScriptMatches = html.match(/<script(?![^>]*\bsrc="\.\/js\/sncf-bridge\.js(?:\?v=[a-f0-9]+)?")/gi) || [];
  const forbiddenUrls =
    html.match(/https?:\/\/(?:lovable\.dev|assets\.lovable\.dev|storage\.googleapis\.com|docs\.lovable\.dev|status\.lovable\.dev|trust\.lovable\.dev)/gi) ||
    [];
  const dataUriMatches = html.match(/data:image\//gi) || [];
  const rootAbsoluteMatches =
    html.match(/\b(?:href|src|content)="\/(?:assets\/|lovable-media\/|sncf-media\/|styles\/|js\/|favicon\.svg)/gi) || [];
  const staleLovablePhotos =
    html.match(/(?:careers-hero-\d+\.jpg|benefits-walk\.webp|team-2026\.webp|anton\.webp)/gi) || [];
  const sncfMediaRefs = Array.from(new Set(html.match(/\.\/sncf-media\/[^"'\s)]+/g) || []));
  const missingSncfMedia = sncfMediaRefs.filter(
    (rel) => !fs.existsSync(path.join(ROOT, 'public', rel.slice(2))),
  );

  console.log('[build-lovable-sncf] Generated:');
  console.log(`  - ${path.relative(ROOT, OUT_HTML_PATH)} (${Buffer.byteLength(html)} bytes)`);
  console.log(`  - ${path.relative(ROOT, OUT_EXTRACTED_CSS_PATH)} (${styleToId.size} rules)`);
  console.log(`  - ${path.relative(ROOT, OUT_FAVICON_PATH)}`);
  console.log('[build-lovable-sncf] Audit:');
  console.log(`  - Inline style= attributes: ${inlineStyleMatches.length}`);
  console.log(`  - Inline <style> tags: ${styleTagMatches.length}`);
  console.log(`  - Unexpected <script> tags: ${inlineScriptMatches.length}`);
  console.log(`  - Forbidden lovable/googleapis URLs: ${forbiddenUrls.length}`);
  console.log(`  - data:image/ URIs: ${dataUriMatches.length}`);
  console.log(`  - Root-absolute local paths: ${rootAbsoluteMatches.length}`);
  console.log(`  - Stale Lovable photos: ${staleLovablePhotos.length}`);
  console.log(`  - SNCF photos verified on disk: ${sncfMediaRefs.length - missingSncfMedia.length}/${sncfMediaRefs.length}`);

  if (
    inlineStyleMatches.length > 0 ||
    styleTagMatches.length > 0 ||
    inlineScriptMatches.length > 0 ||
    forbiddenUrls.length > 0 ||
    dataUriMatches.length > 0 ||
    rootAbsoluteMatches.length > 0 ||
    staleLovablePhotos.length > 0 ||
    missingSncfMedia.length > 0
  ) {
    console.error('[build-lovable-sncf] Audit FAILED!', {
      inlineStyleMatches: inlineStyleMatches.length,
      styleTagMatches: styleTagMatches.length,
      inlineScriptMatches: inlineScriptMatches.length,
      forbiddenUrls: forbiddenUrls.slice(0, 5),
      dataUriMatches: dataUriMatches.length,
      rootAbsoluteMatches: rootAbsoluteMatches.slice(0, 5),
      staleLovablePhotos: staleLovablePhotos.slice(0, 5),
      missingSncfMedia,
    });
    process.exit(1);
  }
}

main();
