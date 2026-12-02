import {
  cleanPlainText,
  decodeHtmlEntities,
  htmlToBlocks,
  sanitizeHttpsUrl,
  stripHtmlToText,
} from './html-sanitizer.mjs';

const DEFAULT_TIMEOUT_MS = 12_000;
const SUMMARY_MAX_LEN = 400;
const SEEK_PAGE_SIZE = 50;
const SEEK_MAX_PAGES = 5;

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

export const KEOLIS_SOURCES = Object.freeze({
  SEEK_AU_BASE:
    'https://www.seek.com.au/api/jobsearch/v5/search?siteKey=AU-Main&sourcesystem=houston&advertiserid=55107106,26343691,34277257,54794954,28957160,39595057',
  CONNX_AU_AUTH: 'https://keolisdowneradelaide.connxcareers.com/api/auth/authenticateGuest',
  CONNX_AU_VACANCIES: 'https://keolisdowneradelaide.connxcareers.com/api/vacancies',
  UKG_MAIN_BOARD_ID: '1e6b743f-ed4b-4dd4-9c03-44d18e048af1',
  UKG_CAPMETRO_BOARD_ID: 'ebca3ea8-05fd-4ab3-bb14-eb0406093310',
  UKG_BASE: 'https://recruiting.ultipro.com/KEO1000KCS/JobBoard',
  RECRUITEE_BE: 'https://jobs.keolis.be/api/offers',
  RECRUITEE_NL: 'https://werkenbijkeolis.nl/api/offers',
  SITEHUB_UK:
    'https://api.sitehub.io/collection/68f899f2ffc5fd52b120cdd2/items?order=updatedAt_DESC&limit=99&offset=0&distinct=&paginate=false&filter%5Bcolumns.web-published%5D=1',
  CAREERS_KEOLIS_BASE: 'https://careers.keolis.com',
});

export const KEOLIS_ID_REGEX = /^keolis-[a-z0-9-]{2,56}$/;

function normalizeKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyValue(value) {
  const slug = normalizeKey(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'autre';
}

function sanitizeIdPart(raw, maxLen = 40) {
  const cleaned = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return cleaned;
}

function buildKeolisId(countryCode, rawIdPart) {
  const code = sanitizeIdPart(countryCode, 6);
  const maxPartLen = Math.max(2, 56 - code.length - 1);
  const part = sanitizeIdPart(rawIdPart, maxPartLen);
  if (!code || !part) {
    return null;
  }
  const candidate = `keolis-${code}-${part}`;
  return KEOLIS_ID_REGEX.test(candidate) ? candidate : null;
}

export function truncateSummary(rawText, maxLen = SUMMARY_MAX_LEN) {
  const text = cleanPlainText(String(rawText ?? ''));
  if (!text) {
    return '';
  }
  if (text.length <= maxLen) {
    return text;
  }
  const sliced = text.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,;:\-–—\s]+$/, '')}…`;
}

function normalizeIsoDate(rawDate) {
  if (typeof rawDate !== 'string') {
    return null;
  }
  const trimmed = rawDate.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

export function mapKeolisContract(rawContract, title = '', fullTimeFlag = null) {
  const normTitle = normalizeKey(title);
  const normContract = normalizeKey(rawContract).replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();

  if (
    /\b(?:vie|v\s*\.\s*i\s*\.\s*e|v\.i\.e|v i e)\b/.test(normTitle) ||
    normTitle.includes('volontariat international')
  ) {
    return 'V.I.E';
  }
  if (normContract === 'vie' || normContract === 'v i e' || normContract.includes('volontariat international')) {
    return 'V.I.E';
  }

  if (/\b(?:stage|stagiaire|intern|internship|stagiair)\b/.test(normTitle) || /\b(?:stage|intern|internship|stagiair)\b/.test(normContract)) {
    return 'Stage';
  }

  if (
    /\b(?:alternance|alternant|apprentice|apprenticeship|apprentissage|werkstudent|leerling)\b/.test(normTitle) ||
    /\b(?:alternance|apprentice|apprenticeship|apprentissage)\b/.test(normContract)
  ) {
    return 'Alternance';
  }

  if (
    /\b(?:cdd|fixed term|temporary|temp|casual|contract|seasonal|part time|parttime|bepaalde tijd|interim)\b/.test(
      normContract,
    )
  ) {
    return 'CDD';
  }

  if (
    /\b(?:cdi|permanent|full time|fulltime|onbepaalde tijd|indeterminee)\b/.test(normContract)
  ) {
    return 'CDI';
  }

  if (fullTimeFlag === false) {
    return 'CDD';
  }

  return 'CDI';
}

const KEOLIS_SECTOR_RULES = [
  {
    sector: 'Conduite',
    pattern:
      /\b(?:driver|drivers|chauffeur|chauffeurs|conducteur|conductrice|bestuurder|bus operator|coach operator|tram operator|rail operator|train operator|streetcar operator|shuttle operator|paratransit operator|transit operator|van operator|motorcoach|driving)\b/,
  },
  {
    sector: 'SI & Data',
    pattern:
      /\b(?:data|software|developer|developpeur|devops|cloud|cyber|cybersecurity|systems? analyst|it support|it manager|it engineer|helpdesk|network engineer|digital|erp|sap|gis|bi analyst|analytics|information technology)\b/,
  },
  {
    sector: 'Sûreté',
    pattern:
      /\b(?:safety|hse|qhse|ehs|security|surete|track protection|protection officer|compliance|risk|assurance|quality manager|quality coordinator|quality engineer|health and safety|audit)\b/,
  },
  {
    sector: 'Ingénierie & Cadres',
    pattern:
      /\b(?:signal|signalling|signaling|track|rail|infrastructure|engineering|engineer|ingenieur|architect|scheduler|scheduling|planner|planning|bid|estimator|civil|project manager|programme manager|program manager|wayside|traction|power|catenary|overhead line)\b/,
  },
  {
    sector: 'Maintenance & Matériel',
    pattern:
      /\b(?:mechanic|mechanics|technician|technicians|technieker|monteur|maintenance|rolling stock|fleet|workshop|fitter|electrician|diesel|vehicle|garage|atelier|body shop|panel beater|parts|storeperson|storeman|serviceperson|cleaner|detailer|utility worker|fueler|washer|machinist|welder|millwright|hv |hvac|depot)\b/,
  },
  {
    sector: 'Relation Clients',
    pattern:
      /\b(?:customer|station|passenger|ticket|ticketing|revenue|contact centre|call center|sales|commercial|marketing|communications|accueil|dispatch|dispatcher|controller|service delivery|transit supervisor|road supervisor|field supervisor|inspector|ambassador|host|hospitality|receptionist|client)\b/,
  },
  {
    sector: 'Fonctions Support',
    pattern:
      /\b(?:hr|human resources|recruit|recruitment|talent|finance|financial|accounting|accountant|payroll|legal|admin|administration|administrative|assistant|manager|director|superintendent|operations|training|trainer|instructor|learning|procurement|buyer|supply|general manager|coordinator|office|people|culture|staffuncties|hoofdkantoor|medewerker)\b/,
  },
];

export function mapKeolisSector(title = '', department = '', classification = '') {
  const titleKey = normalizeKey(title);
  const deptKey = normalizeKey(`${department} ${classification}`);

  for (const rule of KEOLIS_SECTOR_RULES) {
    if (rule.pattern.test(titleKey)) {
      return rule.sector;
    }
  }
  for (const rule of KEOLIS_SECTOR_RULES) {
    if (rule.pattern.test(deptKey)) {
      return rule.sector;
    }
  }
  return 'Fonctions Support';
}

function buildNormalizedKeolisOffer({
  id,
  title,
  companyLabel,
  location,
  city,
  country,
  contract,
  department,
  classification,
  publicationDate,
  lastChangeDate,
  url,
  applyUrl,
  summary,
  descriptionBlocks,
  entity,
}) {
  if (!id || !KEOLIS_ID_REGEX.test(id)) {
    return null;
  }

  const safeUrl = sanitizeHttpsUrl(url);
  if (!safeUrl) {
    return null;
  }
  const safeApplyUrl = sanitizeHttpsUrl(applyUrl) || safeUrl;

  const cleanTitle = cleanPlainText(title);
  if (!cleanTitle) {
    return null;
  }

  const cleanCompany = cleanPlainText(companyLabel) || 'Keolis';
  const cleanCountry = cleanPlainText(country) || 'International';
  const cleanLocation = cleanPlainText(location) || cleanCountry;
  const cleanCity = cleanPlainText(city) || cleanLocation.split(',')[0].trim() || cleanCountry;
  const cleanContract = cleanPlainText(contract) || 'CDI';
  const sectorShort = mapKeolisSector(cleanTitle, department, classification);
  const cleanDept = cleanPlainText(department || classification || '');
  const cleanSummary = truncateSummary(summary, SUMMARY_MAX_LEN);

  const region = cleanCountry;
  const regionSlug = slugifyValue(region);

  const listJob = {
    id,
    source: 'keolis',
    title: cleanTitle,
    company: cleanCompany,
    companyLabel: cleanCompany,
    companySlug: slugifyValue(cleanCompany),
    location: cleanLocation,
    city: cleanCity,
    country: cleanCountry,
    region,
    regionSlug,
    contract: cleanContract,
    contractSlug: slugifyValue(cleanContract),
    contractDuration: null,
    sector: cleanDept || sectorShort,
    sectorShort,
    sectorSlug: slugifyValue(sectorShort),
    job: cleanDept || sectorShort,
    education: '',
    experience: '',
    entity: cleanPlainText(entity || cleanCompany),
    publicationDate: normalizeIsoDate(publicationDate),
    lastChangeDate: normalizeIsoDate(lastChangeDate || publicationDate),
    url: safeUrl,
    applyUrl: safeApplyUrl,
    summary: cleanSummary,
    isInternational: true,
    internationalDestinations: [cleanCountry],
  };

  const blocks =
    Array.isArray(descriptionBlocks) && descriptionBlocks.length > 0
      ? descriptionBlocks
      : cleanSummary
        ? [{ type: 'paragraph', text: cleanSummary }]
        : [];

  const detailJob = {
    ...listJob,
    descriptionBlocks: blocks,
    descriptionSummary: cleanSummary || blocks.find((b) => b.type === 'paragraph')?.text || '',
  };

  return { listJob, detailJob };
}

function buildSeekDescriptionBlocks(item) {
  const blocks = [];
  const teaser = cleanPlainText(item.teaser || '');
  if (teaser) {
    blocks.push({ type: 'paragraph', text: teaser });
  }
  const bullets = Array.isArray(item.bulletPoints)
    ? item.bulletPoints.map((b) => cleanPlainText(String(b ?? ''))).filter(Boolean)
    : [];
  if (bullets.length > 0) {
    blocks.push({ type: 'heading', text: 'Points clés' });
    blocks.push({ type: 'list', items: bullets });
  }
  const salary = cleanPlainText(item.salaryLabel || '');
  if (salary) {
    blocks.push({ type: 'heading', text: 'Rémunération' });
    blocks.push({ type: 'paragraph', text: salary });
  }
  return blocks;
}

export function normalizeSeekAustraliaOffer(item) {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const rawId = String(item.id ?? '').trim();
  const id = buildKeolisId('au', rawId);
  if (!id) {
    return null;
  }

  const title = cleanPlainText(item.title || '');
  const advertiser = cleanPlainText(item.advertiser?.description || item.companyName || 'Keolis Australia');
  const locLabel = cleanPlainText(item.locations?.[0]?.label || 'Australie');
  const city = locLabel.split(',')[0].trim() || 'Australie';
  const location = locLabel.toLowerCase().includes('austral') ? locLabel : `${locLabel}, Australie`;
  const workType = Array.isArray(item.workTypes) ? item.workTypes[0] : '';
  const contract = mapKeolisContract(workType, title);
  const classification = item.classifications?.[0]?.subclassification?.description ||
    item.classifications?.[0]?.classification?.description || '';

  const bulletsText = Array.isArray(item.bulletPoints)
    ? item.bulletPoints.map((b) => cleanPlainText(String(b ?? ''))).filter(Boolean).join(' • ')
    : '';
  const summarySource = cleanPlainText(item.teaser || '') || bulletsText;
  const safeSeekId = encodeURIComponent(rawId);
  const url = `https://www.seek.com.au/job/${safeSeekId}`;

  return buildNormalizedKeolisOffer({
    id,
    title,
    companyLabel: advertiser,
    location,
    city,
    country: 'Australie',
    contract,
    department: classification,
    classification,
    publicationDate: item.listingDate || null,
    lastChangeDate: item.listingDate || null,
    url,
    applyUrl: url,
    summary: summarySource,
    descriptionBlocks: buildSeekDescriptionBlocks(item),
    entity: advertiser,
  });
}

export function normalizeConnxAdelaideOffer(item) {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const guid = String(item.guid ?? '').trim();
  const rawId = item.id != null ? String(item.id) : guid.slice(0, 12);
  const id = buildKeolisId('au', `cnx-${rawId}`);
  if (!id || !guid) {
    return null;
  }

  const title = cleanPlainText(item.name || item.title || '');
  const rawLocation = cleanPlainText(item.location || 'Adelaide SA');
  const city = rawLocation.split(',')[0].trim() || 'Adelaide';
  const location = rawLocation.toLowerCase().includes('austral')
    ? rawLocation
    : `${rawLocation}, Australie`;
  const contract = mapKeolisContract(item.employmentType || '', title);
  const descriptionBlocks = htmlToBlocks(item.detail || '');
  const summarySource =
    cleanPlainText(item.summary || '') ||
    descriptionBlocks.find((b) => b.type === 'paragraph')?.text ||
    '';
  const url = `https://keolisdowneradelaide.connxcareers.com/job/details/${encodeURIComponent(guid)}`;

  return buildNormalizedKeolisOffer({
    id,
    title,
    companyLabel: 'Keolis Adelaide Pty Ltd',
    location,
    city,
    country: 'Australie',
    contract,
    department: item.department || '',
    classification: '',
    publicationDate: item.dateAdvertised || null,
    lastChangeDate: item.dateAdvertised || null,
    url,
    applyUrl: url,
    summary: summarySource,
    descriptionBlocks,
    entity: 'Keolis Adelaide Pty Ltd',
  });
}

export function normalizeUkgOffer(item, boardId) {
  if (!item || typeof item !== 'object' || !item.Id) {
    return null;
  }
  const rawUuid = String(item.Id).trim();
  const shortUuid = rawUuid.split('-')[0] || rawUuid.slice(0, 8);
  const id = buildKeolisId('na', shortUuid);
  if (!id) {
    return null;
  }

  const addr = item.Locations?.[0]?.Address || {};
  const countryName = cleanPlainText(addr.Country?.Name || '');
  const countryCode = cleanPlainText(addr.Country?.Code || '').toUpperCase();
  const isCanada = countryName.toLowerCase().includes('canada') || countryCode === 'CAN';

  const country = isCanada ? 'Canada' : 'États-Unis';
  const companyLabel = isCanada
    ? 'Keolis Canada'
    : boardId === KEOLIS_SOURCES.UKG_CAPMETRO_BOARD_ID
      ? 'Keolis CapMetro'
      : 'Keolis North America';

  const city = cleanPlainText(addr.City || '') || country;
  const stateCode = cleanPlainText(addr.State?.Code || '');
  const locationParts = [city !== country ? city : '', stateCode, country].filter(Boolean);
  const location = locationParts.join(', ') || country;

  const title = cleanPlainText(item.Title || '');
  const contract = mapKeolisContract(item.FullTime === false ? 'Part-Time' : 'Full-Time', title, item.FullTime);
  const briefClean = stripHtmlToText(item.BriefDescription || '');
  const descriptionBlocks = briefClean ? [{ type: 'paragraph', text: briefClean }] : [];
  const url = `${KEOLIS_SOURCES.UKG_BASE}/${encodeURIComponent(boardId)}/OpportunityDetail?opportunityId=${encodeURIComponent(rawUuid)}`;

  return buildNormalizedKeolisOffer({
    id,
    title,
    companyLabel,
    location,
    city,
    country,
    contract,
    department: item.JobCategoryName || '',
    classification: '',
    publicationDate: item.PostedDate || null,
    lastChangeDate: item.PostedDate || null,
    url,
    applyUrl: url,
    summary: briefClean,
    descriptionBlocks,
    entity: companyLabel,
  });
}

export function normalizeRecruiteeOffer(item, { countryCode, country, companyLabel }) {
  if (!item || typeof item !== 'object' || item.id == null) {
    return null;
  }
  const id = buildKeolisId(countryCode, String(item.id));
  if (!id) {
    return null;
  }

  const title = cleanPlainText(item.title || '');
  const city = cleanPlainText(item.city || '') || country;
  const location = city !== country ? `${city}, ${country}` : country;
  const contract = mapKeolisContract(item.employment_type_code || '', title);

  const descBlocks = htmlToBlocks(item.description || '');
  const reqBlocks = htmlToBlocks(item.requirements || '');
  const descriptionBlocks =
    reqBlocks.length > 0
      ? [...descBlocks, { type: 'heading', text: 'Profil recherché' }, ...reqBlocks]
      : descBlocks;

  const summarySource =
    descBlocks.find((b) => b.type === 'paragraph')?.text ||
    stripHtmlToText(item.description || '');

  const url = sanitizeHttpsUrl(item.careers_url);
  const applyUrl = sanitizeHttpsUrl(item.careers_apply_url) || url;

  return buildNormalizedKeolisOffer({
    id,
    title,
    companyLabel,
    location,
    city,
    country,
    contract,
    department: item.department || '',
    classification: item.category_code || '',
    publicationDate: item.published_at || item.created_at || null,
    lastChangeDate: item.updated_at || item.published_at || null,
    url,
    applyUrl,
    summary: summarySource,
    descriptionBlocks,
    entity: companyLabel,
  });
}

function extractHrefFromHtmlAnchor(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return null;
  }
  const trimmed = rawValue.trim();
  if (trimmed.toLowerCase().startsWith('https://')) {
    return sanitizeHttpsUrl(trimmed);
  }
  const match = trimmed.match(/href\s*=\s*["']([^"']+)["']/i);
  if (match && match[1]) {
    return sanitizeHttpsUrl(decodeHtmlEntities(match[1]));
  }
  return null;
}

export function normalizeSiteHubUkOffer(item) {
  const cols = item?.columns;
  if (!cols || typeof cols !== 'object') {
    return null;
  }
  const rawJobId = String(cols['job-id'] ?? item.id ?? '').trim();
  const id = buildKeolisId('uk', rawJobId);
  if (!id) {
    return null;
  }

  const title = cleanPlainText(cols.title || cols.name || '');
  const rawLocation = cleanPlainText(cols.location || 'Londres');
  const city = rawLocation.split(',')[0].trim() || 'Londres';
  const location = `${rawLocation}, Royaume-Uni`;
  const contract = mapKeolisContract(cols['contract-type'] || '', title);

  const htmlParts = [];
  if (typeof cols.description === 'string' && cols.description.trim()) {
    htmlParts.push(cols.description);
  }
  if (Array.isArray(cols.content)) {
    for (const block of cols.content) {
      if (block && typeof block.content === 'string' && block.content.trim()) {
        htmlParts.push(block.content);
      }
    }
  }
  const descriptionBlocks = htmlToBlocks(htmlParts.join('\n'));
  const salary = cleanPlainText(cols.salary || '');
  if (salary) {
    descriptionBlocks.push({ type: 'heading', text: 'Rémunération' });
    descriptionBlocks.push({ type: 'paragraph', text: salary });
  }

  const summarySource =
    descriptionBlocks.find((b) => b.type === 'paragraph')?.text ||
    (salary ? `${title} — ${salary}` : title);

  const fallbackUrl = `https://keolisameydlr.livevacancies.co.uk/#/applicant/${encodeURIComponent(rawJobId)}`;
  const applyUrl = extractHrefFromHtmlAnchor(cols['apply-url-new']) || fallbackUrl;

  return buildNormalizedKeolisOffer({
    id,
    title,
    companyLabel: 'KeolisAmey Docklands',
    location,
    city,
    country: 'Royaume-Uni',
    contract,
    department: cols.department || 'DLR London',
    classification: '',
    publicationDate: cols.createdAt || item.createdAt || null,
    lastChangeDate: cols.updatedAt || item.updatedAt || null,
    url: applyUrl,
    applyUrl,
    summary: summarySource,
    descriptionBlocks,
    entity: 'KeolisAmey Docklands',
  });
}

export function parseCareersKeolisHtml(html, { countryCode, country, companyLabel }) {
  if (typeof html !== 'string' || !html) {
    return [];
  }
  const rows = html.match(/<tr\b[^>]*class=["'][^"']*data-row[^"']*["'][^>]*>[\s\S]*?<\/tr>/gi) || [];
  const results = [];

  for (const row of rows) {
    const linkMatch =
      row.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*class=["'][^"']*jobTitle-link[^"']*["'][^>]*>([\s\S]*?)<\/a>/i) ||
      row.match(/<a\b[^>]*class=["'][^"']*jobTitle-link[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) {
      continue;
    }

    const rawHref = decodeHtmlEntities(linkMatch[1]).trim();
    const title = stripHtmlToText(linkMatch[2]);
    if (!rawHref || !title) {
      continue;
    }

    const idMatch = rawHref.match(/\/(\d{4,14})\/?(?:[?#]|$)/);
    const idPart = idMatch ? idMatch[1] : slugifyValue(title).slice(0, 32);
    const id = buildKeolisId(countryCode, idPart);
    if (!id) {
      continue;
    }

    const locMatch =
      row.match(/<td\b[^>]*class=["'][^"']*colLocation[^"']*["'][^>]*>[\s\S]*?<span\b[^>]*class=["'][^"']*jobLocation[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
      row.match(/<span\b[^>]*class=["'][^"']*jobLocation[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const rawLocation = locMatch ? stripHtmlToText(locMatch[1]) : country;
    const city = rawLocation.split(',')[0].trim() || country;
    const location = city !== country ? `${city}, ${country}` : country;

    const deptMatch =
      row.match(/<span\b[^>]*class=["'][^"']*jobDepartment[^"']*["'][^>]*>([\s\S]*?)<\/span>/i) ||
      row.match(/<span\b[^>]*class=["'][^"']*jobFacility[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const department = deptMatch ? stripHtmlToText(deptMatch[1]) : '';

    const absoluteUrl = rawHref.startsWith('https://')
      ? rawHref
      : `${KEOLIS_SOURCES.CAREERS_KEOLIS_BASE}${rawHref.startsWith('/') ? '' : '/'}${rawHref}`;
    const contract = mapKeolisContract('', title);
    const summary = department
      ? `${title} — ${department} (${location})`
      : `${title} (${location})`;

    const normalized = buildNormalizedKeolisOffer({
      id,
      title,
      companyLabel,
      location,
      city,
      country,
      contract,
      department,
      classification: '',
      publicationDate: null,
      lastChangeDate: null,
      url: absoluteUrl,
      applyUrl: absoluteUrl,
      summary,
      descriptionBlocks: [{ type: 'paragraph', text: summary }],
      entity: companyLabel,
    });

    if (normalized) {
      results.push(normalized);
    }
  }

  return results;
}

async function fetchJson(fetchImpl, url, init, timeoutMs) {
  const response = await fetchImpl(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}`);
  }
  return response.json();
}

async function fetchText(fetchImpl, url, init, timeoutMs) {
  const response = await fetchImpl(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}`);
  }
  return response.text();
}

async function fetchSeekAustralia(fetchImpl, timeoutMs) {
  const headers = {
    Accept: 'application/json',
    'User-Agent': BROWSER_USER_AGENT,
  };
  const firstUrl = `${KEOLIS_SOURCES.SEEK_AU_BASE}&page=1&pageSize=${SEEK_PAGE_SIZE}`;
  const firstPage = await fetchJson(fetchImpl, firstUrl, { method: 'GET', headers }, timeoutMs);
  const rawItems = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
  const totalCount = Number(firstPage?.totalCount) || rawItems.length;
  const totalPages = Math.min(SEEK_MAX_PAGES, Math.max(1, Math.ceil(totalCount / SEEK_PAGE_SIZE)));

  if (totalPages > 1) {
    const pagePromises = [];
    for (let page = 2; page <= totalPages; page += 1) {
      const pageUrl = `${KEOLIS_SOURCES.SEEK_AU_BASE}&page=${page}&pageSize=${SEEK_PAGE_SIZE}`;
      pagePromises.push(fetchJson(fetchImpl, pageUrl, { method: 'GET', headers }, timeoutMs));
    }
    const pages = await Promise.allSettled(pagePromises);
    for (const res of pages) {
      if (res.status === 'fulfilled' && Array.isArray(res.value?.data)) {
        rawItems.push(...res.value.data);
      }
    }
  }

  return rawItems.map(normalizeSeekAustraliaOffer).filter(Boolean);
}

async function fetchConnxAdelaide(fetchImpl, timeoutMs) {
  const auth = await fetchJson(
    fetchImpl,
    KEOLIS_SOURCES.CONNX_AU_AUTH,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
      body: JSON.stringify({ clientCode: 'keolisdowneradelaide' }),
    },
    timeoutMs,
  );

  const token = auth?.accessToken || auth?.token;
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('ConnX guest auth did not return an accessToken');
  }

  const payload = await fetchJson(
    fetchImpl,
    KEOLIS_SOURCES.CONNX_AU_VACANCIES,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
    },
    timeoutMs,
  );

  const rawItems = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.vacancies)
        ? payload.vacancies
        : [];

  return rawItems.map(normalizeConnxAdelaideOffer).filter(Boolean);
}

async function fetchUkgBoard(fetchImpl, boardId, timeoutMs) {
  const url = `${KEOLIS_SOURCES.UKG_BASE}/${boardId}/JobBoardView/LoadSearchResults`;
  const payload = await fetchJson(
    fetchImpl,
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
      body: JSON.stringify({
        opportunitySearch: {
          Top: 200,
          Skip: 0,
          QueryString: '',
          OrderBy: [{ Value: 'postedDateDesc', PropertyName: 'PostedDate', Ascending: false }],
          Filters: [],
        },
        matchCriteria: {
          PreferredJobs: [],
          Educations: [],
          LicenseAndCertifications: [],
          Skills: [],
          HasNoLicenses: false,
          MatchedCriteriaPercentage: 0,
        },
      }),
    },
    timeoutMs,
  );

  const rawItems = Array.isArray(payload?.opportunities) ? payload.opportunities : [];
  return rawItems.map((item) => normalizeUkgOffer(item, boardId)).filter(Boolean);
}

async function fetchRecruitee(fetchImpl, url, meta, timeoutMs) {
  const payload = await fetchJson(
    fetchImpl,
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
    },
    timeoutMs,
  );
  const rawItems = Array.isArray(payload?.offers) ? payload.offers : [];
  return rawItems.map((item) => normalizeRecruiteeOffer(item, meta)).filter(Boolean);
}

async function fetchSiteHubUk(fetchImpl, timeoutMs) {
  const payload = await fetchJson(
    fetchImpl,
    KEOLIS_SOURCES.SITEHUB_UK,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
    },
    timeoutMs,
  );
  const rawItems = Array.isArray(payload?.collection) ? payload.collection : [];
  return rawItems.map(normalizeSiteHubUkOffer).filter(Boolean);
}

async function fetchCareersKeolisCountry(fetchImpl, isoCode, meta, timeoutMs) {
  const url = `${KEOLIS_SOURCES.CAREERS_KEOLIS_BASE}/search/?createNewAlert=false&q=&locationsearch=&optionsFacetsDD_country=${encodeURIComponent(isoCode)}&locale=en_US`;
  const html = await fetchText(
    fetchImpl,
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent': BROWSER_USER_AGENT,
      },
    },
    timeoutMs,
  );
  return parseCareersKeolisHtml(html, meta);
}

/**
 * Fetch and normalize international job offers across Keolis subsidiaries worldwide.
 * Fault-tolerant per source via Promise.allSettled with explicit timeouts.
 * Returns { jobs, detailsById, sourcesStatus }.
 */
export async function fetchKeolisInternationalJobs(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const tasks = [
    { name: 'seek-au', run: () => fetchSeekAustralia(fetchImpl, timeoutMs) },
    { name: 'connx-au', run: () => fetchConnxAdelaide(fetchImpl, timeoutMs) },
    {
      name: 'ukg-na',
      run: () => fetchUkgBoard(fetchImpl, KEOLIS_SOURCES.UKG_MAIN_BOARD_ID, timeoutMs),
    },
    {
      name: 'ukg-capmetro',
      run: () => fetchUkgBoard(fetchImpl, KEOLIS_SOURCES.UKG_CAPMETRO_BOARD_ID, timeoutMs),
    },
    {
      name: 'recruitee-be',
      run: () =>
        fetchRecruitee(
          fetchImpl,
          KEOLIS_SOURCES.RECRUITEE_BE,
          { countryCode: 'be', country: 'Belgique', companyLabel: 'Keolis Belgium' },
          timeoutMs,
        ),
    },
    {
      name: 'recruitee-nl',
      run: () =>
        fetchRecruitee(
          fetchImpl,
          KEOLIS_SOURCES.RECRUITEE_NL,
          { countryCode: 'nl', country: 'Pays-Bas', companyLabel: 'Keolis Nederland' },
          timeoutMs,
        ),
    },
    { name: 'sitehub-uk', run: () => fetchSiteHubUk(fetchImpl, timeoutMs) },
    {
      name: 'careers-ae',
      run: () =>
        fetchCareersKeolisCountry(
          fetchImpl,
          'AE',
          { countryCode: 'ae', country: 'Émirats arabes unis', companyLabel: 'Keolis MHI' },
          timeoutMs,
        ),
    },
    {
      name: 'careers-be',
      run: () =>
        fetchCareersKeolisCountry(
          fetchImpl,
          'BE',
          { countryCode: 'be', country: 'Belgique', companyLabel: 'Keolis Belgium' },
          timeoutMs,
        ),
    },
    {
      name: 'careers-gb',
      run: () =>
        fetchCareersKeolisCountry(
          fetchImpl,
          'GB',
          { countryCode: 'uk', country: 'Royaume-Uni', companyLabel: 'Keolis UK' },
          timeoutMs,
        ),
    },
  ];

  const settled = await Promise.allSettled(tasks.map((t) => t.run()));
  const bySource = new Map();
  const sourcesStatus = {};

  for (let i = 0; i < tasks.length; i += 1) {
    const taskName = tasks[i].name;
    const outcome = settled[i];
    if (outcome.status === 'fulfilled' && Array.isArray(outcome.value)) {
      bySource.set(taskName, outcome.value);
      sourcesStatus[taskName] = { ok: true, count: outcome.value.length };
    } else {
      bySource.set(taskName, []);
      sourcesStatus[taskName] = {
        ok: false,
        count: 0,
        error: outcome.status === 'rejected' ? String(outcome.reason?.message || 'error') : 'invalid',
      };
    }
  }

  const jobsById = new Map();
  const detailsById = new Map();
  const titleIndexByCountry = new Map(); // `${countrySlug}::${normalizedTitle}` -> id

  const addEntry = (entry, { dedupeByTitle = false, enrichExistingDetail = false } = {}) => {
    if (!entry || !entry.listJob) {
      return;
    }
    const { listJob, detailJob } = entry;
    const titleKey = `${listJob.regionSlug}::${normalizeKey(listJob.title)}`;

    if (dedupeByTitle && titleIndexByCountry.has(titleKey)) {
      if (enrichExistingDetail) {
        const existingId = titleIndexByCountry.get(titleKey);
        const existingDetail = detailsById.get(existingId);
        if (
          existingDetail &&
          Array.isArray(detailJob.descriptionBlocks) &&
          detailJob.descriptionBlocks.length > (existingDetail.descriptionBlocks?.length || 0)
        ) {
          detailsById.set(existingId, {
            ...existingDetail,
            descriptionBlocks: detailJob.descriptionBlocks,
            descriptionSummary: detailJob.descriptionSummary || existingDetail.descriptionSummary,
          });
        }
      }
      return;
    }

    if (jobsById.has(listJob.id)) {
      return;
    }

    jobsById.set(listJob.id, listJob);
    detailsById.set(listJob.id, detailJob);
    if (!titleIndexByCountry.has(titleKey)) {
      titleIndexByCountry.set(titleKey, listJob.id);
    }
  };

  // Primary sources first
  for (const entry of bySource.get('seek-au')) {
    addEntry(entry);
  }
  // ConnX Adelaide enriches SEEK detail blocks when title matches, or acts as fallback/extra offer
  for (const entry of bySource.get('connx-au')) {
    addEntry(entry, { dedupeByTitle: true, enrichExistingDetail: true });
  }
  for (const entry of bySource.get('ukg-na')) {
    addEntry(entry);
  }
  for (const entry of bySource.get('ukg-capmetro')) {
    addEntry(entry);
  }
  for (const entry of bySource.get('recruitee-be')) {
    addEntry(entry);
  }
  for (const entry of bySource.get('recruitee-nl')) {
    addEntry(entry);
  }
  for (const entry of bySource.get('sitehub-uk')) {
    addEntry(entry);
  }
  for (const entry of bySource.get('careers-ae')) {
    addEntry(entry);
  }
  // VIE / corporate listings on careers.keolis.com for BE and GB (deduped by title)
  for (const entry of bySource.get('careers-be')) {
    addEntry(entry, { dedupeByTitle: true });
  }
  for (const entry of bySource.get('careers-gb')) {
    addEntry(entry, { dedupeByTitle: true });
  }

  return {
    jobs: [...jobsById.values()],
    detailsById,
    sourcesStatus,
  };
}
