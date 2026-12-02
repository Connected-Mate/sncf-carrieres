import { cleanPlainText, htmlToBlocks, sanitizeHttpsUrl, stripHtmlToText } from './html-sanitizer.mjs';
import { fetchKeolisInternationalJobs, KEOLIS_ID_REGEX } from './keolis-client.mjs';

const DEFAULT_BASE_URL = 'https://emploi.sncf.com';
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_DETAIL_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_DETAIL_CACHE_MAX_SIZE = 200;
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const DEFAULT_CONCURRENCY = 6;
const DEFAULT_MAX_PAGES = 60;
const SNCF_OFFER_ID_REGEX = /^\d{1,12}$/;
export const OFFER_ID_REGEX = /^(?:\d{1,12}|keolis-[a-z0-9-]{2,56})$/;

const COMPANY_LABEL_OVERRIDES = new Map([
  ['sncf', 'SNCF SA'],
  ['sncf sa', 'SNCF SA'],
  ['sncf reseau', 'SNCF Réseau'],
  ['sncf réseau', 'SNCF Réseau'],
  ['sncf voyageurs', 'SNCF Voyageurs'],
  ['sncf gares & connexions', 'SNCF Gares & Connexions'],
  ['sncf gares et connexions', 'SNCF Gares & Connexions'],
  ['fret sncf', 'Fret SNCF'],
  ['hexafret', 'Hexafret'],
  ['rail logistics europe', 'Rail Logistics Europe'],
  ['sncf optimservices', 'SNCF Optimservices'],
  ['sncf optim services', 'SNCF Optimservices'],
  ['sncf immobilier', 'SNCF Immobilier'],
  ['sncf energie', 'SNCF Énergie'],
  ['sncf énergie', 'SNCF Énergie'],
  ['sncf connect & tech', 'SNCF Connect & Tech'],
  ['sncf voyageurs loire ocean', 'SNCF Voyageurs Loire Océan'],
  ['sncf voyageurs sud azur', 'SNCF Voyageurs Sud Azur'],
  ['technis', 'Technis'],
  ['keolis', 'Keolis'],
  ['geodis', 'GEODIS'],
  ['captrain', 'Captrain'],
  ['captrain france', 'Captrain France'],
  ['eurostar', 'Eurostar'],
  ['ouigo', 'OUIGO'],
  ['ter', 'TER'],
]);

const UPPERCASE_ACRONYMS = new Set([
  'SNCF',
  'SA',
  'SAS',
  'TGV',
  'TER',
  'RER',
  'SI',
  'IT',
  'RLE',
  'GIE',
  'OUIGO',
  'GEODIS',
  'BTP',
  'IDF',
]);

const FRENCH_WORD_ACCENTS = new Map([
  ['reseau', 'Réseau'],
  ['ocean', 'Océan'],
  ['energie', 'Énergie'],
  ['mediterranee', 'Méditerranée'],
  ['pyrenees', 'Pyrénées'],
  ['rhone', 'Rhône'],
  ['ile', 'Île'],
  ['etudes', 'Études'],
  ['ingenierie', 'Ingénierie'],
  ['securite', 'Sécurité'],
  ['mobilite', 'Mobilité'],
]);

const SMALL_FRENCH_WORDS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'sur', 'd', 'l']);

const SECTOR_SHORT_MAP = new Map([
  ['gestion des circulations - logistique & production', 'Gestion des circulations'],
  ['energie - genie & maintenance electrique', 'Énergie & Électrique'],
  ['maintenance mecanique', 'Maintenance & Matériel'],
  ['maintenance mecanique, des trains et du materiel roulant', 'Maintenance & Matériel'],
  ['conception - etudes & methode', 'Conception & Méthodes'],
  ['si & data', 'SI & Data'],
  ['btp & genie civil', 'BTP & Génie Civil'],
  ['ingenierie & cadres', 'Ingénierie & Cadres'],
  ['fonctions supports', 'Fonctions Support'],
  ['fonctions support', 'Fonctions Support'],
  ['relation clients', 'Relation Clients'],
  ['relation client', 'Relation Clients'],
  ['conduite', 'Conduite'],
  ['telecoms', 'Télécoms'],
  ['telecoms & signalisation', 'Télécoms & Signalisation'],
  ['surete & securite', 'Sûreté & Sécurité'],
  ['securite & surete', 'Sûreté & Sécurité'],
  ['immobilier', 'Immobilier'],
  ['autres metiers', 'Autres métiers'],
]);

const CONTRACT_ORDER = ['CDI', 'Alternance', 'CDD', 'Stage', 'V.I.E'];

const METRO_DEPT_CODE_REGEX = /^(?:0[1-9]|[1-8]\d|9[0-5]|2[ab])$/i;
const OVERSEAS_DEPT_CODE_REGEX = /^(?:97[1-6]|98[4678])$/;

const INTERNATIONAL_DESTINATION_RULES = [
  {
    label: 'Belgique',
    pattern: /\b(?:belg(?:e|es|ique)|bruxelles|brussels|anvers|antwerp|liege|gand|namur|charleroi)\b/,
  },
  {
    label: 'Suisse',
    pattern: /\b(?:suisse|suisses|geneve|geneva|bale|basel|zurich|lausanne|berne|bern|lyria)\b/,
  },
  {
    label: 'Allemagne',
    pattern: /\b(?:allemagne|allemand(?:e|s|es)?|francfort|frankfurt|berlin|munich|stuttgart|cologne|koln|sarrebruck|saarbrucken|mannheim|karlsruhe)\b/,
  },
  {
    label: 'Royaume-Uni',
    pattern: /\b(?:royaume-uni|royaume uni|londres|london|angleterre|grande-bretagne|eurostar)\b/,
  },
  {
    label: 'Espagne',
    pattern: /\b(?:espagne|espagnol(?:e|s|es)?|madrid|barcelone|barcelona|bilbao|figueres)\b/,
  },
  {
    label: 'Italie',
    pattern: /\b(?:italie|italien(?:ne|s|nes)?|milan|milano|turin|torino|rome|roma|vintimille|ventimiglia)\b/,
  },
  {
    label: 'Luxembourg',
    pattern: /\b(?:luxembourg|luxembourgeois(?:e|es)?)\b/,
  },
  {
    label: 'Pays-Bas',
    pattern: /\b(?:pays-bas|amsterdam|rotterdam|thalys|hollande|netherlands)\b/,
  },
  {
    label: 'Outre-mer',
    pattern: /\b(?:outre-mer|outremer|drom-com|dom-tom|drom|guadeloupe|martinique|guyane|mayotte|nouvelle-caledonie|polynesie|la reunion|ile de la reunion)\b/,
  },
];

const OVERSEAS_LOCATION_REGEX = /\b(?:outre-mer|outremer|drom-com|dom-tom|drom|guadeloupe|martinique|guyane|reunion|mayotte|nouvelle-caledonie|polynesie)\b/;
const FOREIGN_REGION_REGEX = /\b(?:etranger|international|internationale|hors france)\b/;
const GENERIC_INTERNATIONAL_TITLE_REGEX = /\b(?:international(?:e|es|aux)?|transfrontalier(?:e|es|s)?)\b/;

export function detectInternational(rawOffer = {}, normalized = null) {
  const raw = rawOffer && typeof rawOffer === 'object' ? rawOffer : {};
  const source = normalized && typeof normalized === 'object' ? normalized : raw;
  const customTags = Array.isArray(raw.customTags) ? raw.customTags : [];

  const title = source.title ?? raw.title ?? raw.metaTitle ?? '';
  const location = source.location ?? raw.location ?? raw.jobLocation?.addressLocality ?? '';
  const region = source.region ?? raw.region ?? getTagValue(customTags, '195') ?? raw.jobLocation?.addressRegion ?? '';
  const rawContract = source.contract ?? raw.contract ?? getTagValue(customTags, '187') ?? raw.employmentType ?? '';
  const contract = rawContract ? formatContract(rawContract) : '';

  const normTitle = normalizeLookupKey(title);
  const normLocation = normalizeLookupKey(location);
  const normRegion = normalizeLookupKey(region);

  const destinations = [];
  const addDestination = (label) => {
    if (label && !destinations.includes(label)) {
      destinations.push(label);
    }
  };

  let hasMetroDeptCode = false;
  let hasNonMetroDeptCode = false;
  const deptMatch = String(location ?? '').match(/\(([0-9A-Za-z]{2,3})\)/);
  if (deptMatch) {
    const code = deptMatch[1].trim();
    if (OVERSEAS_DEPT_CODE_REGEX.test(code)) {
      addDestination('Outre-mer');
      hasNonMetroDeptCode = true;
    } else if (METRO_DEPT_CODE_REGEX.test(code)) {
      hasMetroDeptCode = true;
    } else {
      hasNonMetroDeptCode = true;
    }
  }

  for (const rule of INTERNATIONAL_DESTINATION_RULES) {
    if (rule.pattern.test(normTitle) || (!hasMetroDeptCode && rule.pattern.test(normLocation))) {
      addDestination(rule.label);
    }
  }

  if (OVERSEAS_LOCATION_REGEX.test(normRegion) || (!hasMetroDeptCode && OVERSEAS_LOCATION_REGEX.test(normLocation))) {
    addDestination('Outre-mer');
  }

  const isVie = contract === 'V.I.E';
  const hasForeignRegion = FOREIGN_REGION_REGEX.test(normRegion);
  const hasGenericIntlTitle = GENERIC_INTERNATIONAL_TITLE_REGEX.test(normTitle);

  const isInternational =
    destinations.length > 0 ||
    isVie ||
    hasForeignRegion ||
    hasNonMetroDeptCode ||
    hasGenericIntlTitle;

  if (isInternational && destinations.length === 0) {
    addDestination(hasForeignRegion ? 'International' : 'Europe & International');
  }

  destinations.sort((a, b) => a.localeCompare(b, 'fr'));

  return {
    isInternational,
    internationalDestinations: destinations,
  };
}

const REGION_LABEL_OVERRIDES = new Map([
  ['ile de france', 'Île-de-France'],
  ['ile-de-france', 'Île-de-France'],
  ['pays de loire', 'Pays de la Loire'],
  ['pays de la loire', 'Pays de la Loire'],
  ['provence-alpes-cote d azur', "Provence-Alpes-Côte d'Azur"],
  ["provence-alpes-cote d'azur", "Provence-Alpes-Côte d'Azur"],
  ['auvergne-rhone-alpes', 'Auvergne-Rhône-Alpes'],
  ['bourgogne-franche-comte', 'Bourgogne-Franche-Comté'],
  ['centre-val de loire', 'Centre-Val de Loire'],
  ['hauts-de-france', 'Hauts-de-France'],
  ['nouvelle-aquitaine', 'Nouvelle-Aquitaine'],
  ['grand est', 'Grand Est'],
  ['occitanie', 'Occitanie'],
  ['bretagne', 'Bretagne'],
  ['normandie', 'Normandie'],
  ['corse', 'Corse'],
]);

export function normalizeLookupKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(value) {
  const slug = normalizeLookupKey(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'autre';
}

export function formatCompanyLabel(rawCompany) {
  const cleaned = cleanPlainText(String(rawCompany ?? ''));
  if (!cleaned) {
    return 'SNCF';
  }
  const key = normalizeLookupKey(cleaned);
  if (COMPANY_LABEL_OVERRIDES.has(key)) {
    return COMPANY_LABEL_OVERRIDES.get(key);
  }

  return cleaned
    .split(/(\s+|-|&)/)
    .map((part, index) => {
      if (!part || /^(\s+|-|&)$/.test(part)) {
        return part;
      }
      const upper = part.toUpperCase();
      if (UPPERCASE_ACRONYMS.has(upper)) {
        return upper;
      }
      const lower = part.toLowerCase();
      const accentKey = normalizeLookupKey(lower);
      if (FRENCH_WORD_ACCENTS.has(accentKey)) {
        return FRENCH_WORD_ACCENTS.get(accentKey);
      }
      if (index > 0 && SMALL_FRENCH_WORDS.has(lower)) {
        return lower;
      }
      // Preserve intentional internal camelCase like OptimServices if not all-caps
      if (part !== upper && part !== lower) {
        return part.charAt(0).toUpperCase() + part.slice(1);
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function formatContract(rawContract) {
  const cleaned = cleanPlainText(String(rawContract ?? ''));
  if (!cleaned) {
    return 'CDI';
  }
  const key = normalizeLookupKey(cleaned).replace(/\./g, '');
  if (key === 'cdi' || key.includes('indeterminee')) {
    return 'CDI';
  }
  if (key === 'cdd' || key.includes('determinee')) {
    return 'CDD';
  }
  if (key.includes('alternance') || key.includes('apprentissage') || key.includes('professionnalisation')) {
    return 'Alternance';
  }
  if (key.includes('stage')) {
    return 'Stage';
  }
  if (key === 'vie' || key === 'v i e' || key.includes('volontariat international')) {
    return 'V.I.E';
  }
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function formatSectorShort(rawSector) {
  const cleaned = cleanPlainText(String(rawSector ?? ''));
  if (!cleaned) {
    return 'Autres métiers';
  }
  const key = normalizeLookupKey(cleaned);
  if (SECTOR_SHORT_MAP.has(key)) {
    return SECTOR_SHORT_MAP.get(key);
  }
  if (cleaned.length > 34 && cleaned.includes(' - ')) {
    return cleaned.split(' - ')[0].trim();
  }
  return cleaned;
}

export function formatRegion(rawRegion) {
  const cleaned = cleanPlainText(String(rawRegion ?? ''));
  if (!cleaned) {
    return 'France';
  }
  const key = normalizeLookupKey(cleaned);
  if (REGION_LABEL_OVERRIDES.has(key)) {
    return REGION_LABEL_OVERRIDES.get(key);
  }
  return cleaned;
}

export function extractCity(location) {
  const cleaned = cleanPlainText(String(location ?? ''));
  if (!cleaned) {
    return 'France';
  }
  const firstPart = cleaned.split(',')[0].trim();
  return firstPart || cleaned;
}

function getTagValue(customTags, tagId) {
  if (!Array.isArray(customTags)) {
    return '';
  }
  const target = String(tagId);
  const found = customTags.find((tag) => tag && String(tag.id) === target && typeof tag.value === 'string');
  return found ? cleanPlainText(found.value) : '';
}

function extractContractDuration(customTags) {
  const amount = getTagValue(customTags, '194');
  const unit = getTagValue(customTags, '196');
  if (amount && unit) {
    return `${amount} ${unit}`.trim();
  }
  return amount || null;
}

export function normalizeJob(rawOffer, baseUrl = DEFAULT_BASE_URL) {
  if (!rawOffer || typeof rawOffer !== 'object') {
    return null;
  }

  const id = String(rawOffer.id ?? '').trim();
  if (!SNCF_OFFER_ID_REGEX.test(id)) {
    return null;
  }

  const customTags = Array.isArray(rawOffer.customTags) ? rawOffer.customTags : [];
  const rawCompany = cleanPlainText(rawOffer.company || rawOffer.hiringOrganization?.name || 'SNCF');
  const companyLabel = formatCompanyLabel(rawCompany);
  const companySlug = slugify(companyLabel);

  const location = cleanPlainText(
    rawOffer.location || rawOffer.jobLocation?.addressLocality || 'France',
  );
  const city = extractCity(location);

  const region = formatRegion(getTagValue(customTags, '195') || rawOffer.jobLocation?.addressRegion || 'France');
  const regionSlug = slugify(region);

  const contract = formatContract(getTagValue(customTags, '187') || rawOffer.employmentType || 'CDI');
  const contractSlug = slugify(contract);
  const contractDuration = extractContractDuration(customTags);

  const sector = getTagValue(customTags, '193') || 'Autres métiers';
  const sectorShort = formatSectorShort(sector);
  const sectorSlug = slugify(sectorShort);

  const job = getTagValue(customTags, '189') || cleanPlainText(rawOffer.department || rawOffer.jobCategoryLabel || '');
  const education = getTagValue(customTags, '190');
  const experience = getTagValue(customTags, '191');
  const entity = getTagValue(customTags, '276') || getTagValue(customTags, '275');

  const title = cleanPlainText(rawOffer.title || rawOffer.metaTitle || job || `Offre SNCF #${id}`);
  const publicationDate = typeof rawOffer.publicationDate === 'string' && rawOffer.publicationDate.trim()
    ? rawOffer.publicationDate.trim()
    : null;
  const lastChangeDate = typeof rawOffer.lastChangeDate === 'string' && rawOffer.lastChangeDate.trim()
    ? rawOffer.lastChangeDate.trim()
    : null;

  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const url = sanitizeHttpsUrl(`${normalizedBase}/nos-offres/${id}`) || `https://emploi.sncf.com/nos-offres/${id}`;
  const applyUrl = sanitizeHttpsUrl(rawOffer.externalApplyLink);
  const { isInternational, internationalDestinations } = detectInternational(rawOffer, {
    title,
    location,
    region,
    contract,
  });

  const country = internationalDestinations.includes('Outre-mer') ? 'Outre-mer' : 'France';

  return {
    id,
    source: 'sncf',
    title,
    company: rawCompany,
    companyLabel,
    companySlug,
    location,
    city,
    country,
    region,
    regionSlug,
    contract,
    contractSlug,
    contractDuration,
    sector,
    sectorShort,
    sectorSlug,
    job,
    education,
    experience,
    entity,
    publicationDate,
    lastChangeDate,
    url,
    applyUrl,
    isInternational,
    internationalDestinations,
  };
}

export const normalizeOffer = normalizeJob;

export function buildFacets(jobs) {
  const sectorMap = new Map();
  const regionMap = new Map();
  const contractMap = new Map();
  const companyMap = new Map();
  const intlDestMap = new Map();
  let internationalCount = 0;

  for (const job of jobs) {
    if (job.isInternational) {
      internationalCount += 1;
      const dests = Array.isArray(job.internationalDestinations) && job.internationalDestinations.length > 0
        ? job.internationalDestinations
        : ['Europe & International'];
      for (const destLabel of dests) {
        const destSlug = slugify(destLabel);
        const existing = intlDestMap.get(destSlug);
        if (existing) {
          existing.count += 1;
        } else {
          intlDestMap.set(destSlug, {
            slug: destSlug,
            label: destLabel,
            count: 1,
          });
        }
      }
    }
    if (job.sectorSlug) {
      const existing = sectorMap.get(job.sectorSlug);
      if (existing) {
        existing.count += 1;
      } else {
        sectorMap.set(job.sectorSlug, {
          slug: job.sectorSlug,
          label: job.sectorShort,
          fullLabel: job.sector,
          count: 1,
        });
      }
    }

    const isFrenchRegion =
      job.source !== 'keolis' && (!job.country || job.country === 'France');
    if (job.regionSlug && isFrenchRegion) {
      const existing = regionMap.get(job.regionSlug);
      if (existing) {
        existing.count += 1;
      } else {
        regionMap.set(job.regionSlug, {
          slug: job.regionSlug,
          label: job.region,
          count: 1,
        });
      }
    }

    if (job.contractSlug) {
      const existing = contractMap.get(job.contractSlug);
      if (existing) {
        existing.count += 1;
      } else {
        contractMap.set(job.contractSlug, {
          slug: job.contractSlug,
          label: job.contract,
          count: 1,
        });
      }
    }

    if (job.companySlug) {
      const existing = companyMap.get(job.companySlug);
      if (existing) {
        existing.count += 1;
      } else {
        companyMap.set(job.companySlug, {
          slug: job.companySlug,
          label: job.companyLabel,
          count: 1,
        });
      }
    }
  }

  const byCountDesc = (a, b) => b.count - a.count || a.label.localeCompare(b.label, 'fr');

  const contracts = [...contractMap.values()].sort((a, b) => {
    const idxA = CONTRACT_ORDER.indexOf(a.label);
    const idxB = CONTRACT_ORDER.indexOf(b.label);
    if (idxA !== -1 && idxB !== -1) {
      return idxA - idxB;
    }
    if (idxA !== -1) {
      return -1;
    }
    if (idxB !== -1) {
      return 1;
    }
    return byCountDesc(a, b);
  });

  return {
    sectors: [...sectorMap.values()].sort(byCountDesc),
    regions: [...regionMap.values()].sort(byCountDesc),
    contracts,
    companies: [...companyMap.values()].sort(byCountDesc),
    internationalCount,
    internationalDestinations: [...intlDestMap.values()].sort(byCountDesc),
  };
}

function findOfferInNextData(nextData) {
  const blocks = nextData?.props?.pageProps?.page?.blocks;
  if (Array.isArray(blocks)) {
    for (const block of blocks) {
      const candidate = block?.dynamics?.offer?.value;
      if (candidate && typeof candidate === 'object') {
        return candidate;
      }
    }
  }

  // Fallback recursive search in case the page layout changes
  const stack = [nextData?.props?.pageProps];
  const visited = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object' || visited.has(current)) {
      continue;
    }
    visited.add(current);
    if (current.offer && typeof current.offer === 'object' && current.offer.value && typeof current.offer.value === 'object') {
      return current.offer.value;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else {
      for (const value of Object.values(current)) {
        if (value && typeof value === 'object') {
          stack.push(value);
        }
      }
    }
  }

  return null;
}

function findJobPostingInJsonLd(html) {
  const regex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const rawJson = match[1]?.trim();
    if (!rawJson) {
      continue;
    }
    try {
      const parsed = JSON.parse(rawJson);
      const candidates = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed['@graph'])
          ? parsed['@graph']
          : [parsed];
      for (const item of candidates) {
        if (item && (item['@type'] === 'JobPosting' || (Array.isArray(item['@type']) && item['@type'].includes('JobPosting')))) {
          return item;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

export function extractDetailFromHtml(id, html, cachedSummary = null, baseUrl = DEFAULT_BASE_URL) {
  if (typeof html !== 'string' || html.length === 0) {
    return null;
  }

  const nextMatch = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextMatch && nextMatch[1]) {
    try {
      const nextData = JSON.parse(nextMatch[1]);
      const rawOffer = findOfferInNextData(nextData);
      if (rawOffer) {
        const normalized = normalizeJob({ ...rawOffer, id: rawOffer.id || id }, baseUrl);
        if (normalized) {
          const descriptionBlocks = htmlToBlocks(rawOffer.description || '');
          const descriptionSummary = cleanPlainText(
            stripHtmlToText(rawOffer.metaDescription || '') ||
              descriptionBlocks.find((b) => b.type === 'paragraph')?.text ||
              '',
          );
          return {
            ...(cachedSummary || {}),
            ...normalized,
            applyUrl: normalized.applyUrl || cachedSummary?.applyUrl || null,
            descriptionBlocks,
            descriptionSummary,
          };
        }
      }
    } catch {
      // Fall through to JSON-LD fallback
    }
  }

  const ldJob = findJobPostingInJsonLd(html);
  if (ldJob) {
    const rawLocation =
      ldJob.jobLocation?.address?.addressLocality ||
      (Array.isArray(ldJob.jobLocation) ? ldJob.jobLocation[0]?.address?.addressLocality : '') ||
      cachedSummary?.location ||
      'France';
    const rawCompany = ldJob.hiringOrganization?.name || cachedSummary?.company || 'SNCF';
    const baseOffer =
      cachedSummary ||
      normalizeJob(
        {
          id,
          title: ldJob.title,
          company: rawCompany,
          location: rawLocation,
          publicationDate: ldJob.datePosted,
          employmentType: Array.isArray(ldJob.employmentType) ? ldJob.employmentType[0] : ldJob.employmentType,
        },
        baseUrl,
      );

    if (baseOffer) {
      const descriptionBlocks = htmlToBlocks(ldJob.description || '');
      return {
        ...baseOffer,
        title: cleanPlainText(ldJob.title || baseOffer.title),
        publicationDate: ldJob.datePosted || baseOffer.publicationDate,
        descriptionBlocks,
        descriptionSummary:
          descriptionBlocks.find((b) => b.type === 'paragraph')?.text || '',
      };
    }
  }

  return null;
}

export function createSncfClient(options = {}) {
  const hasCustomFetch = typeof options.fetchImpl === 'function';
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const baseUrl = (options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  const detailCacheTtlMs = options.detailCacheTtlMs ?? DEFAULT_DETAIL_CACHE_TTL_MS;
  const detailCacheMaxSize = options.detailCacheMaxSize ?? DEFAULT_DETAIL_CACHE_MAX_SIZE;
  const requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const concurrency = Math.max(1, Math.min(12, options.concurrency ?? DEFAULT_CONCURRENCY));
  const maxPages = Math.max(1, Math.min(100, options.maxPages ?? DEFAULT_MAX_PAGES));
  const now = options.now || (() => Date.now());
  const includeKeolis =
    options.includeKeolis ?? (typeof options.keolisFetcher === 'function' ? true : !hasCustomFetch);
  const keolisFetcher =
    options.keolisFetcher ||
    (() =>
      fetchKeolisInternationalJobs({
        fetchImpl,
        timeoutMs: Math.min(requestTimeoutMs, 12_000),
      }));

  let jobsCache = null; // { jobs, facets, fetchedAtMs, fetchedAtIso, totalCount, upstreamTotalCount, sources }
  let jobsById = new Map();
  let keolisDetailsById = new Map();
  let inFlightJobsPromise = null;

  const detailCache = new Map(); // id -> { data, fetchedAtMs }
  const detailInFlight = new Map(); // id -> Promise

  async function fetchSearchPage(pageNumber) {
    const response = await fetchImpl(`${baseUrl}/internal-gw/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'SNCF-Careers-App/1.0',
      },
      body: JSON.stringify({
        facets: {},
        currentPage: pageNumber,
        loadOffers: true,
      }),
      signal: AbortSignal.timeout(requestTimeoutMs),
    });

    if (!response.ok) {
      throw new Error(`SNCF search upstream returned HTTP ${response.status} on page ${pageNumber}`);
    }

    const payload = await response.json();
    if (!payload || typeof payload !== 'object' || !payload.jobs) {
      throw new Error(`Invalid SNCF search response structure on page ${pageNumber}`);
    }
    return payload.jobs;
  }

  async function fetchSearchPageWithRetry(pageNumber) {
    try {
      return await fetchSearchPage(pageNumber);
    } catch (firstError) {
      return await fetchSearchPage(pageNumber).catch(() => {
        throw firstError;
      });
    }
  }

  async function fetchAllSncfOffers() {
    const firstPage = await fetchSearchPageWithRetry(1);
    const totalCountReported = Number(firstPage.totalCount) || 0;
    const pageSize = Number(firstPage.pageSize) > 0 ? Number(firstPage.pageSize) : 20;
    const totalPages = Math.min(maxPages, Math.max(1, Math.ceil(totalCountReported / pageSize)));

    const rawOffers = Array.isArray(firstPage.offers) ? [...firstPage.offers] : [];

    const remainingPages = [];
    for (let page = 2; page <= totalPages; page += 1) {
      remainingPages.push(page);
    }

    for (let i = 0; i < remainingPages.length; i += concurrency) {
      const batch = remainingPages.slice(i, i + concurrency);
      const results = await Promise.allSettled(batch.map((page) => fetchSearchPageWithRetry(page)));
      for (const result of results) {
        if (result.status === 'fulfilled' && Array.isArray(result.value?.offers)) {
          rawOffers.push(...result.value.offers);
        }
      }
    }

    return { rawOffers, totalCountReported };
  }

  async function fetchAllJobsFromUpstream() {
    const keolisPromise = includeKeolis
      ? Promise.resolve()
          .then(() => keolisFetcher())
          .catch(() => ({ jobs: [], detailsById: new Map() }))
      : Promise.resolve({ jobs: [], detailsById: new Map() });

    const [sncfResult, keolisResult] = await Promise.all([fetchAllSncfOffers(), keolisPromise]);

    const deduped = new Map();
    for (const rawOffer of sncfResult.rawOffers) {
      if (!rawOffer || rawOffer.inactive === true) {
        continue;
      }
      const normalized = normalizeJob(rawOffer, baseUrl);
      if (normalized && !deduped.has(normalized.id)) {
        deduped.set(normalized.id, normalized);
      }
    }

    const nextKeolisDetails = new Map();
    const keolisJobs = Array.isArray(keolisResult?.jobs) ? keolisResult.jobs : [];
    const incomingDetails = keolisResult?.detailsById instanceof Map ? keolisResult.detailsById : null;

    for (const kJob of keolisJobs) {
      if (!kJob || typeof kJob !== 'object' || !KEOLIS_ID_REGEX.test(String(kJob.id ?? ''))) {
        continue;
      }
      if (!deduped.has(kJob.id)) {
        deduped.set(kJob.id, kJob);
      }
      if (incomingDetails && incomingDetails.has(kJob.id)) {
        nextKeolisDetails.set(kJob.id, incomingDetails.get(kJob.id));
      }
    }

    const jobs = [...deduped.values()];
    const facets = buildFacets(jobs);
    const fetchedAtMs = now();
    const fetchedAtIso = new Date(fetchedAtMs).toISOString();
    const sources = includeKeolis ? [baseUrl, 'Keolis International'] : [baseUrl];

    jobsCache = {
      jobs,
      facets,
      fetchedAtMs,
      fetchedAtIso,
      totalCount: jobs.length,
      upstreamTotalCount: (sncfResult.totalCountReported || 0) + keolisJobs.length || jobs.length,
      sources,
    };
    jobsById = deduped;
    keolisDetailsById = nextKeolisDetails;

    return buildJobsPayload(jobsCache, false);
  }

  function buildJobsPayload(entry, stale) {
    const cacheAgeMs = Math.max(0, now() - entry.fetchedAtMs);
    return {
      jobs: entry.jobs,
      facets: entry.facets,
      meta: {
        totalCount: entry.totalCount,
        upstreamTotalCount: entry.upstreamTotalCount,
        fetchedAt: entry.fetchedAtIso,
        source: baseUrl,
        sources: entry.sources || (includeKeolis ? [baseUrl, 'Keolis International'] : [baseUrl]),
        stale,
        cacheAgeMs,
      },
    };
  }

  function triggerRefresh() {
    if (!inFlightJobsPromise) {
      inFlightJobsPromise = fetchAllJobsFromUpstream().finally(() => {
        inFlightJobsPromise = null;
      });
    }
    return inFlightJobsPromise;
  }

  async function getJobs({ forceRefresh = false } = {}) {
    if (forceRefresh) {
      try {
        return await triggerRefresh();
      } catch (err) {
        if (jobsCache) {
          return buildJobsPayload(jobsCache, true);
        }
        throw err;
      }
    }

    if (jobsCache) {
      const age = now() - jobsCache.fetchedAtMs;
      if (age < cacheTtlMs) {
        return buildJobsPayload(jobsCache, false);
      }
      // Stale-while-revalidate: serve immediately and refresh in background
      triggerRefresh().catch(() => {});
      return buildJobsPayload(jobsCache, true);
    }

    try {
      return await triggerRefresh();
    } catch (err) {
      if (jobsCache) {
        return buildJobsPayload(jobsCache, true);
      }
      throw err;
    }
  }

  function getCachedDetail(id) {
    const entry = detailCache.get(id);
    if (!entry) {
      return null;
    }
    if (now() - entry.fetchedAtMs >= detailCacheTtlMs) {
      detailCache.delete(id);
      return null;
    }
    // Refresh LRU order
    detailCache.delete(id);
    detailCache.set(id, entry);
    return entry.data;
  }

  function setCachedDetail(id, data) {
    if (detailCache.has(id)) {
      detailCache.delete(id);
    } else if (detailCache.size >= detailCacheMaxSize) {
      const oldestKey = detailCache.keys().next().value;
      if (oldestKey !== undefined) {
        detailCache.delete(oldestKey);
      }
    }
    detailCache.set(id, { data, fetchedAtMs: now() });
  }

  async function fetchJobDetail(rawId) {
    const id = String(rawId ?? '').trim();
    if (!OFFER_ID_REGEX.test(id)) {
      const error = new Error('Invalid offer id');
      error.code = 'INVALID_JOB_ID';
      throw error;
    }

    const cached = getCachedDetail(id);
    if (cached) {
      return cached;
    }

    if (KEOLIS_ID_REGEX.test(id)) {
      if (!jobsCache && includeKeolis) {
        try {
          await getJobs();
        } catch {
          // Ignore upstream refresh error on cold start and check whatever is cached
        }
      }
      const keolisDetail = keolisDetailsById.get(id);
      if (keolisDetail) {
        const enriched = {
          ...keolisDetail,
          fetchedAt: jobsCache?.fetchedAtIso || new Date(now()).toISOString(),
        };
        setCachedDetail(id, enriched);
        return enriched;
      }
      const keolisJob = jobsById.get(id);
      if (keolisJob) {
        const enriched = {
          ...keolisJob,
          descriptionBlocks: keolisJob.summary
            ? [{ type: 'paragraph', text: keolisJob.summary }]
            : [],
          descriptionSummary: keolisJob.summary || '',
          fetchedAt: jobsCache?.fetchedAtIso || new Date(now()).toISOString(),
        };
        setCachedDetail(id, enriched);
        return enriched;
      }
      return null;
    }

    if (detailInFlight.has(id)) {
      return detailInFlight.get(id);
    }

    const promise = (async () => {
      const response = await fetchImpl(`${baseUrl}/nos-offres/${id}`, {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'SNCF-Careers-App/1.0',
        },
        signal: AbortSignal.timeout(requestTimeoutMs),
      });

      if (response.status === 404) {
        return null;
      }

      if (!response.ok) {
        throw new Error(`SNCF offer detail upstream returned HTTP ${response.status}`);
      }

      const html = await response.text();
      const cachedSummary = jobsById.get(id) || null;
      const detail = extractDetailFromHtml(id, html, cachedSummary, baseUrl);
      if (!detail) {
        return null;
      }

      const enriched = {
        ...detail,
        fetchedAt: new Date(now()).toISOString(),
      };
      setCachedDetail(id, enriched);
      return enriched;
    })().finally(() => {
      detailInFlight.delete(id);
    });

    detailInFlight.set(id, promise);
    return promise;
  }

  function getCacheStatus() {
    if (!jobsCache) {
      return {
        populated: false,
        totalCount: 0,
        fetchedAt: null,
        stale: false,
        detailCacheSize: detailCache.size,
      };
    }
    const age = now() - jobsCache.fetchedAtMs;
    return {
      populated: true,
      totalCount: jobsCache.totalCount,
      fetchedAt: jobsCache.fetchedAtIso,
      stale: age >= cacheTtlMs,
      cacheAgeMs: Math.max(0, age),
      detailCacheSize: detailCache.size,
    };
  }

  return {
    getJobs,
    fetchJobDetail,
    getCacheStatus,
  };
}

export const defaultSncfClient = createSncfClient();
