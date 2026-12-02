import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeHtmlEntities,
  htmlToBlocks,
  sanitizeHttpsUrl,
} from '../src/html-sanitizer.mjs';
import {
  buildFacets,
  createSncfClient,
  detectInternational,
  extractDetailFromHtml,
  formatCompanyLabel,
  formatContract,
  formatSectorShort,
  normalizeJob,
  normalizeOffer,
  OFFER_ID_REGEX,
} from '../src/sncf-client.mjs';
import {
  fetchKeolisInternationalJobs,
  KEOLIS_SOURCES,
  mapKeolisContract,
  mapKeolisSector,
  normalizeConnxAdelaideOffer,
  normalizeRecruiteeOffer,
  normalizeSeekAustraliaOffer,
  normalizeSiteHubUkOffer,
  normalizeUkgOffer,
  parseCareersKeolisHtml,
} from '../src/keolis-client.mjs';

test('decodeHtmlEntities decodes French & numeric HTML entities safely', () => {
  assert.equal(
    decodeHtmlEntities('Ing&eacute;nieur &agrave; l&rsquo;&OElig;uvre &laquo; S&eacute;curit&eacute; &raquo; &amp; 50&nbsp;&euro; &#39;ok&#x2019;'),
    'Ingénieur à l’Œuvre « Sécurité » & 50 € \'ok’',
  );
  // Rejects NUL and control code points
  assert.equal(decodeHtmlEntities('a&#0;b&#x07;c'), 'abc');
});

test('htmlToBlocks converts SNCF offer HTML into structured plain-text blocks', () => {
  const sampleHtml = `
    Publi&eacute;e le 01/12/2026<br /><br />
    <b style="color:#6558B1;">Description de l&#39;employeur</b><br />
    <p>SNCF R&eacute;seau g&egrave;re le r&eacute;seau ferr&eacute; national.</p>
    <p></p>
    <p><strong>Important :</strong> Permis B requis pour les d&eacute;placements.</p>
    <h3>Vos missions</h3>
    <ul>
      <li><p style="text-align:left;">Superviser les circulations &amp; la s&eacute;curit&eacute;</p></li>
      <li><p>Piloter les &eacute;quipes d&rsquo;intervention</p></li>
    </ul>
  `;

  const blocks = htmlToBlocks(sampleHtml);
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'Publiée le 01/12/2026' },
    { type: 'heading', text: "Description de l'employeur" },
    { type: 'paragraph', text: 'SNCF Réseau gère le réseau ferré national.' },
    { type: 'paragraph', text: 'Important : Permis B requis pour les déplacements.' },
    { type: 'heading', text: 'Vos missions' },
    {
      type: 'list',
      items: [
        'Superviser les circulations & la sécurité',
        'Piloter les équipes d’intervention',
      ],
    },
  ]);
});

test('htmlToBlocks completely strips XSS vectors (<script>, onerror=, javascript:, <iframe>)', () => {
  const maliciousHtml = `
    <h2>Poste s&eacute;curis&eacute;</h2>
    <script>alert('xss')</script>
    <style>body { background: red; }</style>
    <iframe src="https://evil.example/frame"></iframe>
    <p>Bienvenue <img src="x" onerror="alert(1)"> chez <a href="javascript:alert(2)">SNCF</a>.</p>
    <p>Comp&eacute;tences JavaScript : Node.js et javascript:alert(3) interdit.</p>
    <script>unclosed_payload()
  `;

  const blocks = htmlToBlocks(maliciousHtml);
  const serialized = JSON.stringify(blocks);

  assert.doesNotMatch(serialized, /<script/i);
  assert.doesNotMatch(serialized, /alert\(/i);
  assert.doesNotMatch(serialized, /onerror=/i);
  assert.doesNotMatch(serialized, /javascript:/i);
  assert.doesNotMatch(serialized, /<iframe/i);
  assert.doesNotMatch(serialized, /background:\s*red/i);
  assert.doesNotMatch(serialized, /unclosed_payload/i);

  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[0].text, 'Poste sécurisé');
  assert.equal(blocks[1].text, 'Bienvenue chez SNCF.');
  // French prose mentioning "JavaScript :" is preserved while javascript:alert(3) is stripped
  assert.match(blocks[2].text, /Compétences JavaScript : Node\.js/);
});

test('sanitizeHttpsUrl accepts only valid https:// URLs', () => {
  assert.equal(
    sanitizeHttpsUrl('https://emploi.sncf.com/nos-offres/750782'),
    'https://emploi.sncf.com/nos-offres/750782',
  );
  assert.equal(sanitizeHttpsUrl('http://emploi.sncf.com/nos-offres/750782'), null);
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpsUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeHttpsUrl('https://evil.com/\r\nInjected'), null);
  assert.equal(sanitizeHttpsUrl(''), null);
  assert.equal(sanitizeHttpsUrl(null), null);
});

test('company, contract and sector formatters normalize labels cleanly', () => {
  assert.equal(formatCompanyLabel('SNCF VOYAGEURS'), 'SNCF Voyageurs');
  assert.equal(formatCompanyLabel('SNCF RESEAU'), 'SNCF Réseau');
  assert.equal(formatCompanyLabel('SNCF GARES & CONNEXIONS'), 'SNCF Gares & Connexions');
  assert.equal(formatCompanyLabel('FRET SNCF'), 'Fret SNCF');
  assert.equal(formatCompanyLabel('HEXAFRET'), 'Hexafret');
  assert.equal(formatCompanyLabel('SNCF'), 'SNCF SA');
  assert.equal(formatCompanyLabel('RAIL LOGISTICS EUROPE'), 'Rail Logistics Europe');
  assert.equal(formatCompanyLabel('SNCF VOYAGEURS LOIRE OCEAN'), 'SNCF Voyageurs Loire Océan');

  assert.equal(formatContract('CDI'), 'CDI');
  assert.equal(formatContract('CDD'), 'CDD');
  assert.equal(formatContract('ALTERNANCE'), 'Alternance');
  assert.equal(formatContract('STAGE'), 'Stage');
  assert.equal(formatContract('V.I.E'), 'V.I.E');

  assert.equal(
    formatSectorShort('Gestion des circulations - Logistique & production'),
    'Gestion des circulations',
  );
  assert.equal(
    formatSectorShort('Energie - Génie & Maintenance électrique'),
    'Énergie & Électrique',
  );
  assert.equal(
    formatSectorShort('Maintenance mécanique, des trains et du matériel roulant'),
    'Maintenance & Matériel',
  );
  assert.equal(
    formatSectorShort('Conception - Etudes & Méthode'),
    'Conception & Méthodes',
  );
});

test('normalizeJob and buildFacets normalize fields and order facets properly', () => {
  const rawOffers = [
    {
      id: '750782',
      title: 'Aiguilleur du rail (F/H)',
      company: 'SNCF RESEAU',
      location: 'Toulouse, Haute Garonne (31)',
      department: 'Opérateur ferroviaire circulation',
      publicationDate: '2026-11-12T16:31:19+0000',
      lastChangeDate: '2026-12-01T14:43:52+0000',
      externalApplyLink: 'https://www.altays-progiciels.com/clicnjob/cand?id=1',
      customTags: [
        { id: '187', value: 'CDI' },
        { id: '189', value: 'Aiguilleur du rail (F ou H)' },
        { id: '190', value: 'BAC' },
        { id: '191', value: 'Débutant' },
        { id: '193', value: 'Gestion des circulations - Logistique & production' },
        { id: '195', value: 'Occitanie' },
        { id: '276', value: 'DIRECTION GENERALE ATLANTIQUE' },
      ],
    },
    {
      id: '775164',
      title: 'Alternant Data Engineer',
      company: 'SNCF VOYAGEURS',
      location: 'Saint-Denis, Seine-Saint-Denis (93)',
      externalApplyLink: 'javascript:alert(1)',
      customTags: [
        { id: '187', value: 'ALTERNANCE' },
        { id: '193', value: 'SI & Data' },
        { id: '194', value: '12' },
        { id: '195', value: 'Ile de France' },
        { id: '196', value: 'mois' },
      ],
    },
    {
      id: '775200',
      title: 'Stagiaire Cybersécurité',
      company: 'SNCF VOYAGEURS',
      location: 'Paris, Paris (75)',
      externalApplyLink: 'http://insecure.example.com/apply',
      customTags: [
        { id: '187', value: 'STAGE' },
        { id: '193', value: 'SI & Data' },
        { id: '194', value: '6' },
        { id: '195', value: 'Ile de France' },
        { id: '196', value: 'mois' },
      ],
    },
  ];

  const normalized = rawOffers.map((o) => normalizeJob(o));
  assert.equal(normalized[0].companyLabel, 'SNCF Réseau');
  assert.equal(normalized[0].city, 'Toulouse');
  assert.equal(normalized[0].region, 'Occitanie');
  assert.equal(normalized[0].sectorShort, 'Gestion des circulations');
  assert.equal(normalized[0].url, 'https://emploi.sncf.com/nos-offres/750782');
  assert.equal(normalized[0].applyUrl, 'https://www.altays-progiciels.com/clicnjob/cand?id=1');

  assert.equal(normalized[1].contract, 'Alternance');
  assert.equal(normalized[1].contractDuration, '12 mois');
  assert.equal(normalized[1].region, 'Île-de-France');
  assert.equal(normalized[1].applyUrl, null); // javascript: stripped

  assert.equal(normalized[2].contract, 'Stage');
  assert.equal(normalized[2].applyUrl, null); // http: stripped

  const facets = buildFacets(normalized);
  assert.deepEqual(
    facets.sectors.map((s) => [s.label, s.count]),
    [
      ['SI & Data', 2],
      ['Gestion des circulations', 1],
    ],
  );
  assert.deepEqual(
    facets.contracts.map((c) => c.label),
    ['CDI', 'Alternance', 'Stage'],
  );
  assert.deepEqual(
    facets.regions.map((r) => [r.label, r.count]),
    [
      ['Île-de-France', 2],
      ['Occitanie', 1],
    ],
  );
  assert.deepEqual(
    facets.companies.map((c) => [c.label, c.count]),
    [
      ['SNCF Voyageurs', 2],
      ['SNCF Réseau', 1],
    ],
  );
});

test('createSncfClient paginates, deduplicates, caches, and supports SWR & stale fallback', async () => {
  let currentTime = 1_700_000_000_000;
  let searchCalls = 0;
  let shouldFail = false;

  const mockFetch = async (url, init) => {
    if (url.endsWith('/internal-gw/search')) {
      searchCalls += 1;
      if (shouldFail) {
        return new Response('Upstream error', { status: 503 });
      }
      const body = JSON.parse(init.body);
      if (body.currentPage === 1) {
        return Response.json({
          jobs: {
            totalCount: 22,
            pageSize: 20,
            offers: [
              { id: '101', title: 'Offre 1', company: 'SNCF RESEAU', location: 'Paris (75)', customTags: [] },
              { id: '102', title: 'Offre 2', company: 'SNCF VOYAGEURS', location: 'Lyon (69)', customTags: [] },
              { id: '103', title: 'Inactive', inactive: true, company: 'SNCF', location: 'Lille', customTags: [] },
            ],
          },
        });
      }
      return Response.json({
        jobs: {
          totalCount: 22,
          pageSize: 20,
          offers: [
            { id: '102', title: 'Offre 2 duplicate', company: 'SNCF VOYAGEURS', location: 'Lyon (69)', customTags: [] },
            { id: '104', title: 'Offre 4', company: 'Hexafret', location: 'Bordeaux (33)', customTags: [] },
          ],
        },
      });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const client = createSncfClient({
    fetchImpl: mockFetch,
    cacheTtlMs: 60_000,
    now: () => currentTime,
  });

  // Concurrent initial fetches share one in-flight upstream refresh
  const [first, second] = await Promise.all([client.getJobs(), client.getJobs()]);
  assert.equal(searchCalls, 2); // page 1 + page 2 only once
  assert.equal(first.jobs.length, 3); // deduplicated and inactive excluded
  assert.equal(second.jobs.length, 3);
  assert.equal(first.meta.stale, false);

  // Within TTL: served from memory cache without upstream call
  currentTime += 10_000;
  const cached = await client.getJobs();
  assert.equal(searchCalls, 2);
  assert.equal(cached.meta.stale, false);
  assert.equal(cached.meta.cacheAgeMs, 10_000);

  // Force refresh while upstream fails -> returns stale cache cleanly
  shouldFail = true;
  const fallback = await client.getJobs({ forceRefresh: true });
  assert.equal(fallback.meta.stale, true);
  assert.equal(fallback.jobs.length, 3);

  // Past TTL with upstream healthy -> SWR returns cached immediately and updates in background
  shouldFail = false;
  currentTime += 70_000;
  const swr = await client.getJobs();
  assert.equal(swr.meta.stale, true);
  // Wait a tick for background refresh to complete
  await new Promise((resolve) => setTimeout(resolve, 25));
  const refreshed = await client.getJobs();
  assert.equal(refreshed.meta.stale, false);
});

test('extractDetailFromHtml parses __NEXT_DATA__ regardless of block index and falls back to JSON-LD', () => {
  const nextHtml = `<!doctype html><html><body>
    <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: {
        pageProps: {
          page: {
            blocks: [
              { type: 'header' },
              { type: 'banner' },
              {
                dynamics: {
                  offer: {
                    value: {
                      id: '750782',
                      title: 'Conducteur de train (F/H)',
                      company: 'SNCF VOYAGEURS',
                      location: 'Nantes, Loire-Atlantique (44)',
                      externalApplyLink: 'https://candidature.sncf.com/apply/750782',
                      description: '<b style="color:#6558B1;">Missions</b><br /><p>Conduire les trains r&eacute;gionaux.</p><script>evil()</script>',
                      customTags: [
                        { id: '187', value: 'CDI' },
                        { id: '193', value: 'Conduite' },
                        { id: '195', value: 'Pays de Loire' },
                      ],
                    },
                  },
                },
              },
            ],
          },
        },
      },
    }).replace(/</g, '\\u003c')}</script>
  </body></html>`;

  const detail = extractDetailFromHtml('750782', nextHtml);
  assert.equal(detail.id, '750782');
  assert.equal(detail.companyLabel, 'SNCF Voyageurs');
  assert.equal(detail.region, 'Pays de la Loire');
  assert.equal(detail.applyUrl, 'https://candidature.sncf.com/apply/750782');
  assert.deepEqual(detail.descriptionBlocks, [
    { type: 'heading', text: 'Missions' },
    { type: 'paragraph', text: 'Conduire les trains régionaux.' },
  ]);

  const jsonLdHtml = `<!doctype html><html><head>
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org/',
      '@type': 'JobPosting',
      title: 'Ingénieur Sécurité',
      datePosted: '2026-11-20',
      description: '<p>Veiller &agrave; la cybers&eacute;curit&eacute;.</p>',
      hiringOrganization: { name: 'SNCF' },
      jobLocation: { address: { addressLocality: 'Paris (75)' } },
    })}</script>
  </head></html>`;

  const fallbackDetail = extractDetailFromHtml('888001', jsonLdHtml);
  assert.equal(fallbackDetail.id, '888001');
  assert.equal(fallbackDetail.title, 'Ingénieur Sécurité');
  assert.deepEqual(fallbackDetail.descriptionBlocks, [
    { type: 'paragraph', text: 'Veiller à la cybersécurité.' },
  ]);
});

test('fetchJobDetail enforces LRU cache and rejects invalid IDs', async () => {
  let detailCalls = 0;
  const client = createSncfClient({
    detailCacheMaxSize: 2,
    fetchImpl: async (url) => {
      detailCalls += 1;
      const id = url.split('/').pop();
      if (id === '404') {
        return new Response('Not found', { status: 404 });
      }
      return new Response(
        `<script type="application/ld+json">${JSON.stringify({
          '@type': 'JobPosting',
          title: `Offre ${id}`,
          description: `<p>Desc ${id}</p>`,
        })}</script>`,
        { status: 200 },
      );
    },
  });

  await assert.rejects(() => client.fetchJobDetail('abc'), { code: 'INVALID_JOB_ID' });
  assert.equal(await client.fetchJobDetail('404'), null);

  const d1 = await client.fetchJobDetail('1');
  const d2 = await client.fetchJobDetail('2');
  assert.equal(d1.title, 'Offre 1');
  assert.equal(d2.title, 'Offre 2');
  assert.equal(detailCalls, 3); // 404, 1, 2

  // Hit cache for '1' (makes '1' most recently used, '2' becomes oldest)
  await client.fetchJobDetail('1');
  assert.equal(detailCalls, 3);

  // Add '3' -> evicts '2'
  await client.fetchJobDetail('3');
  assert.equal(detailCalls, 4);
  assert.equal(client.getCacheStatus().detailCacheSize, 2);

  // '1' still cached, '2' triggers a new fetch
  await client.fetchJobDetail('1');
  assert.equal(detailCalls, 4);
  await client.fetchJobDetail('2');
  assert.equal(detailCalls, 5);
});

test('detectInternational identifies international/cross-border jobs without false positives', () => {
  // Fret international Belgique / Suisse (2-arg signature rawOffer, normalized)
  const fretBeCh = detectInternational(
    { id: '9001', title: 'Conducteur fret international Suisse / Belgique (F/H)' },
    {
      title: 'Conducteur fret international Suisse / Belgique (F/H)',
      location: 'Metz, Moselle (57)',
      region: 'Grand Est',
      contract: 'CDI',
    },
  );
  assert.equal(fretBeCh.isInternational, true);
  assert.deepEqual(fretBeCh.internationalDestinations, ['Belgique', 'Suisse']);

  // Allemagne
  const germany = detectInternational({
    title: 'Ingénieur Maintenance Ferroviaire Allemagne / Francfort (F/H)',
    location: 'Strasbourg, Bas-Rhin (67)',
    region: 'Grand Est',
    contract: 'CDI',
  });
  assert.equal(germany.isInternational, true);
  assert.deepEqual(germany.internationalDestinations, ['Allemagne']);

  // V.I.E without explicit country
  const vie = detectInternational({
    title: 'Chargé de mission exploitation (F/H)',
    location: 'Saint-Denis, Seine-Saint-Denis (93)',
    region: 'Île-de-France',
    contract: 'V.I.E',
  });
  assert.equal(vie.isInternational, true);
  assert.deepEqual(vie.internationalDestinations, ['Europe & International']);

  // Pays-Bas / Thalys / Amsterdam & Royaume-Uni / Eurostar
  const nl = detectInternational({
    title: 'Chef de bord Thalys Amsterdam (F/H)',
    location: 'Paris, Paris (75)',
    region: 'Île-de-France',
    contract: 'CDI',
  });
  assert.equal(nl.isInternational, true);
  assert.deepEqual(nl.internationalDestinations, ['Pays-Bas']);

  const uk = detectInternational({
    title: 'Technicien matériel roulant Eurostar (F/H)',
    location: 'Saint-Denis, Seine-Saint-Denis (93)',
    region: 'Île-de-France',
    contract: 'CDI',
  });
  assert.equal(uk.isInternational, true);
  assert.deepEqual(uk.internationalDestinations, ['Royaume-Uni']);

  // Foreign location without metropolitan department code
  const foreignLoc = detectInternational({
    title: 'Business Developer Ferroviaire (F/H)',
    location: 'Zurich, Suisse',
    region: 'Étranger',
    contract: 'CDI',
  });
  assert.equal(foreignLoc.isInternational, true);
  assert.deepEqual(foreignLoc.internationalDestinations, ['Suisse']);

  // Region DROM / Outre-mer & Region Étranger fallback
  const drom = detectInternational({
    title: 'Technicien maintenance (F/H)',
    location: 'Fort-de-France, Martinique (972)',
    region: 'DROM-COM',
    contract: 'CDI',
  });
  assert.equal(drom.isInternational, true);
  assert.deepEqual(drom.internationalDestinations, ['Outre-mer']);

  const foreignRegionOnly = detectInternational({
    title: 'Directeur de projet ferroviaire (F/H)',
    location: 'Tokyo, Japon',
    region: 'Étranger',
    contract: 'CDI',
  });
  assert.equal(foreignRegionOnly.isInternational, true);
  assert.deepEqual(foreignRegionOnly.internationalDestinations, ['International']);

  // Generic transfrontalier title without specific country
  const genericCrossBorder = detectInternational({
    title: 'Chef de projet exploitation transfrontalière (F/H)',
    location: 'Lille, Nord (59)',
    region: 'Hauts-de-France',
    contract: 'CDI',
  });
  assert.equal(genericCrossBorder.isInternational, true);
  assert.deepEqual(genericCrossBorder.internationalDestinations, ['Europe & International']);

  // No false positives on classic Paris / French metropolitan offers
  const parisClassic = detectInternational({
    title: 'Chef de projet digital & maintenance balises (F/H)',
    location: 'Paris, Paris (75)',
    region: 'Île-de-France',
    contract: 'CDI',
  });
  assert.equal(parisClassic.isInternational, false);
  assert.deepEqual(parisClassic.internationalDestinations, []);

  // No false positive on "réunion" (meeting) in title or metro location with (75)
  const parisMeeting = detectInternational({
    title: 'Coordinateur de réunion exploitation RER (F/H)',
    location: 'Paris Luxembourg (75)',
    region: 'Île-de-France',
    contract: 'CDI',
  });
  assert.equal(parisMeeting.isInternational, false);
  assert.deepEqual(parisMeeting.internationalDestinations, []);
});

test('normalizeOffer and buildFacets compute internationalCount and internationalDestinations sorted by count', () => {
  const offers = [
    normalizeOffer({
      id: '9101',
      title: 'Conducteur fret Belgique / Suisse (F/H)',
      company: 'HEXAFRET',
      location: 'Metz, Moselle (57)',
      customTags: [
        { id: '187', value: 'CDI' },
        { id: '193', value: 'Conduite' },
        { id: '195', value: 'Grand Est' },
      ],
    }),
    normalizeOffer({
      id: '9102',
      title: 'Responsable commercial Belgique (F/H)',
      company: 'RAIL LOGISTICS EUROPE',
      location: 'Bruxelles',
      customTags: [
        { id: '187', value: 'CDI' },
        { id: '193', value: 'Relation Clients' },
        { id: '195', value: 'Étranger' },
      ],
    }),
    normalizeOffer({
      id: '9103',
      title: 'Ingénieur signalisation Allemagne (F/H)',
      company: 'SNCF RESEAU',
      location: 'Strasbourg, Bas-Rhin (67)',
      customTags: [
        { id: '187', value: 'V.I.E' },
        { id: '193', value: 'Télécoms & Signalisation' },
        { id: '195', value: 'Grand Est' },
      ],
    }),
    normalizeOffer({
      id: '9104',
      title: 'Développeur Full Stack (F/H)',
      company: 'SNCF VOYAGEURS',
      location: 'Paris, Paris (75)',
      customTags: [
        { id: '187', value: 'CDI' },
        { id: '193', value: 'SI & Data' },
        { id: '195', value: 'Ile de France' },
      ],
    }),
  ];

  assert.equal(offers[0].isInternational, true);
  assert.deepEqual(offers[0].internationalDestinations, ['Belgique', 'Suisse']);
  assert.equal(offers[3].isInternational, false);
  assert.deepEqual(offers[3].internationalDestinations, []);

  const facets = buildFacets(offers);
  assert.equal(facets.internationalCount, 3);
  assert.deepEqual(facets.internationalDestinations, [
    { slug: 'belgique', label: 'Belgique', count: 2 },
    { slug: 'allemagne', label: 'Allemagne', count: 1 },
    { slug: 'suisse', label: 'Suisse', count: 1 },
  ]);
});

test('keolis-client normalizes SEEK AU, ConnX AU, UKG USA/Canada, Recruitee BE/NL, SiteHub UK and careers.keolis.com AE/VIE safely', () => {
  // 1. SEEK Australia
  const seek = normalizeSeekAustraliaOffer({
    id: '96241026',
    title: 'Track Protection Officer Signal Team',
    advertiser: { description: 'Keolis Adelaide Pty Ltd' },
    locations: [{ label: 'Adelaide SA' }],
    workTypes: ['Full time'],
    salaryLabel: 'Competitive salary under the EBA',
    teaser: 'Use your protection expertise to keep rail workers safe in Adelaide.',
    bulletPoints: ['Adelaide CBD location', 'Permanent full time'],
    listingDate: '2026-12-02T01:55:35Z',
    classifications: [{ subclassification: { description: 'Rail & Maritime Transport' } }],
  });
  assert.ok(seek);
  assert.equal(seek.listJob.id, 'keolis-au-96241026');
  assert.equal(seek.listJob.source, 'keolis');
  assert.equal(seek.listJob.country, 'Australie');
  assert.equal(seek.listJob.region, 'Australie');
  assert.equal(seek.listJob.regionSlug, 'australie');
  assert.equal(seek.listJob.contract, 'CDI');
  assert.equal(seek.listJob.sectorShort, 'Sûreté');
  assert.equal(seek.listJob.url, 'https://www.seek.com.au/job/96241026');
  assert.equal(seek.listJob.isInternational, true);
  assert.deepEqual(seek.listJob.internationalDestinations, ['Australie']);
  assert.equal('descriptionBlocks' in seek.listJob, false);
  assert.ok(seek.detailJob.descriptionBlocks.length >= 3);

  // 2. ConnX Adelaide (XSS stripped)
  const connx = normalizeConnxAdelaideOffer({
    id: 37832,
    guid: 'abc-123-guid',
    name: 'Signalling Engineer',
    location: 'Adelaide SA',
    employmentType: 'FP - Full-Time Permanent',
    department: 'Signalling Maintenance',
    dateAdvertised: '2026-12-02T00:00:00Z',
    summary: 'Join Adelaide rail team.',
    detail: '<p>Maintain rail signals.</p><script>alert("xss")</script>',
  });
  assert.ok(connx);
  assert.equal(connx.listJob.id, 'keolis-au-cnx-37832');
  assert.equal(connx.listJob.sectorShort, 'Ingénierie & Cadres');
  assert.equal(connx.listJob.url, 'https://keolisdowneradelaide.connxcareers.com/job/details/abc-123-guid');
  assert.doesNotMatch(JSON.stringify(connx.detailJob.descriptionBlocks), /<script|alert/i);

  // 3. UKG USA, CapMetro & Canada
  const ukgUs = normalizeUkgOffer(
    {
      Id: '2fed9d68-ddba-42c2-afbf-df66f6b1e53b',
      Title: 'Bus Operator - Boston',
      PostedDate: '2026-12-01T23:30:32Z',
      FullTime: true,
      JobCategoryName: 'Operations',
      BriefDescription: 'Drive transit buses safely across Greater Boston.',
      Locations: [{ Address: { City: 'Boston', State: { Code: 'MA' }, Country: { Name: 'United States', Code: 'USA' } } }],
    },
    KEOLIS_SOURCES.UKG_MAIN_BOARD_ID,
  );
  assert.equal(ukgUs.listJob.id, 'keolis-na-2fed9d68');
  assert.equal(ukgUs.listJob.country, 'États-Unis');
  assert.equal(ukgUs.listJob.regionSlug, 'etats-unis');
  assert.equal(ukgUs.listJob.companyLabel, 'Keolis North America');
  assert.equal(ukgUs.listJob.sectorShort, 'Conduite');
  assert.equal(ukgUs.listJob.contract, 'CDI');

  const ukgCapMetro = normalizeUkgOffer(
    {
      Id: '6efe0dde-af3e-44eb-8860-7620d20461d6',
      Title: 'Diesel Mechanic',
      PostedDate: '2026-12-01T10:00:00Z',
      FullTime: false,
      JobCategoryName: 'Maintenance',
      BriefDescription: 'Maintain Austin buses.',
      Locations: [{ Address: { City: 'Austin', State: { Code: 'TX' }, Country: { Name: 'United States', Code: 'USA' } } }],
    },
    KEOLIS_SOURCES.UKG_CAPMETRO_BOARD_ID,
  );
  assert.equal(ukgCapMetro.listJob.companyLabel, 'Keolis CapMetro');
  assert.equal(ukgCapMetro.listJob.contract, 'CDD');
  assert.equal(ukgCapMetro.listJob.sectorShort, 'Maintenance & Matériel');

  const ukgCa = normalizeUkgOffer(
    {
      Id: '99aa11bb-0000-4000-8000-111122223333',
      Title: 'Chauffeur Autobus Montréal',
      PostedDate: '2026-11-30T10:00:00Z',
      FullTime: true,
      JobCategoryName: 'Conduite',
      BriefDescription: 'Conduire nos autocars au Québec.',
      Locations: [{ Address: { City: 'Montréal', State: { Code: 'QC' }, Country: { Name: 'Canada', Code: 'CAN' } } }],
    },
    KEOLIS_SOURCES.UKG_MAIN_BOARD_ID,
  );
  assert.equal(ukgCa.listJob.country, 'Canada');
  assert.equal(ukgCa.listJob.regionSlug, 'canada');
  assert.equal(ukgCa.listJob.companyLabel, 'Keolis Canada');

  // 4. Recruitee BE & NL
  const recBe = normalizeRecruiteeOffer(
    {
      id: 2770974,
      title: 'HR-medewerker',
      city: 'Bruxelles',
      department: 'Hoofdkantoor & Staffuncties',
      employment_type_code: 'parttime_fixed_term',
      published_at: '2026-10-05 10:59:05 UTC',
      careers_url: 'https://jobs.keolis.be/o/hr-medewerker',
      careers_apply_url: 'https://jobs.keolis.be/o/hr-medewerker/c/new',
      description: '<p>Rejoignez <b>Keolis Belgium</b> &agrave; Bruxelles.</p>',
    },
    { countryCode: 'be', country: 'Belgique', companyLabel: 'Keolis Belgium' },
  );
  assert.equal(recBe.listJob.id, 'keolis-be-2770974');
  assert.equal(recBe.listJob.country, 'Belgique');
  assert.equal(recBe.listJob.contract, 'CDD');
  assert.equal(recBe.listJob.sectorShort, 'Fonctions Support');
  assert.equal(recBe.detailJob.descriptionBlocks[0].text, 'Rejoignez Keolis Belgium à Bruxelles.');

  // Rejects non-HTTPS Recruitee URL
  const badUrl = normalizeRecruiteeOffer(
    {
      id: 999,
      title: 'Test',
      careers_url: 'javascript:alert(1)',
    },
    { countryCode: 'nl', country: 'Pays-Bas', companyLabel: 'Keolis Nederland' },
  );
  assert.equal(badUrl, null);

  // 5. SiteHub UK (extracts href from HTML anchor)
  const uk = normalizeSiteHubUkOffer({
    id: 'abc',
    columns: {
      'job-id': '700',
      title: 'Rolling Stock Engineer',
      location: 'Beckton',
      'contract-type': 'Permanent',
      salary: 'up to £65,000',
      'apply-url-new': '<p><a href="https://keolisameydlr.livevacancies.co.uk/#/applicant/700">Apply</a></p>',
      content: [{ content: '<p>Maintain DLR trains in London.</p><script>bad()</script>' }],
    },
  });
  assert.equal(uk.listJob.id, 'keolis-uk-700');
  assert.equal(uk.listJob.country, 'Royaume-Uni');
  assert.equal(uk.listJob.regionSlug, 'royaume-uni');
  assert.equal(uk.listJob.companyLabel, 'KeolisAmey Docklands');
  assert.equal(uk.listJob.url, 'https://keolisameydlr.livevacancies.co.uk/#/applicant/700');
  assert.doesNotMatch(JSON.stringify(uk.detailJob.descriptionBlocks), /<script|bad\(/i);

  // 6. careers.keolis.com HTML (AE + VIE)
  const aeHtml = `<table>
    <tr class="data-row">
      <td class="colTitle"><a href="/job/Duba%C3%AF-Infrastructure-and-Track-Manager-114190/1461712633/" class="jobTitle-link">Infrastructure &amp; Track Manager</a></td>
      <td class="colLocation"><span class="jobLocation">Duba&iuml;, AE, 114190</span></td>
      <td class="colDepartment"><span class="jobDepartment">Maintenance &amp; Industrial Means</span></td>
    </tr>
    <tr class="data-row">
      <td class="colTitle"><a href="/job/Bruxelles-VIE-Data-Analysis/1448139133/" class="jobTitle-link">VIE - Data Analysis F/H</a></td>
      <td class="colLocation"><span class="jobLocation">Bruxelles, BE</span></td>
      <td class="colDepartment"><span class="jobDepartment">IT &amp; Data</span></td>
    </tr>
  </table>`;
  const parsedAe = parseCareersKeolisHtml(aeHtml, {
    countryCode: 'ae',
    country: 'Émirats arabes unis',
    companyLabel: 'Keolis MHI',
  });
  assert.equal(parsedAe.length, 2);
  assert.equal(parsedAe[0].listJob.id, 'keolis-ae-1461712633');
  assert.equal(parsedAe[0].listJob.title, 'Infrastructure & Track Manager');
  assert.equal(parsedAe[0].listJob.city, 'Dubaï');
  assert.equal(parsedAe[0].listJob.country, 'Émirats arabes unis');
  assert.equal(parsedAe[0].listJob.regionSlug, 'emirats-arabes-unis');
  assert.equal(parsedAe[1].listJob.contract, 'V.I.E');
  assert.equal(parsedAe[1].listJob.sectorShort, 'SI & Data');

  assert.equal(mapKeolisContract('fulltime_permanent', 'Driver'), 'CDI');
  assert.equal(mapKeolisContract('', 'V.I.E Analyst'), 'V.I.E');
  assert.equal(mapKeolisSector('Customer Service Agent'), 'Relation Clients');
  assert.ok(OFFER_ID_REGEX.test('keolis-au-96241026'));
  assert.equal(OFFER_ID_REGEX.test('keolis-au-123;DROP'), false);
});

test('fetchKeolisInternationalJobs isolates failing sources and deduplicates/enriches ConnX against SEEK', async () => {
  const mockFetch = async (url) => {
    if (url.startsWith('https://www.seek.com.au/')) {
      return Response.json({
        totalCount: 1,
        data: [
          {
            id: '96241026',
            title: 'Track Protection Officer',
            advertiser: { description: 'Keolis Adelaide Pty Ltd' },
            locations: [{ label: 'Adelaide SA' }],
            workTypes: ['Full time'],
            teaser: 'Short teaser',
            listingDate: '2026-12-02T01:00:00Z',
          },
        ],
      });
    }
    if (url === KEOLIS_SOURCES.CONNX_AU_AUTH) {
      return Response.json({ accessToken: 'guest-token' });
    }
    if (url === KEOLIS_SOURCES.CONNX_AU_VACANCIES) {
      return Response.json([
        {
          id: 1,
          guid: 'guid-same',
          name: 'Track Protection Officer',
          location: 'Adelaide SA',
          employmentType: 'Full-Time Permanent',
          summary: 'Summary',
          detail: '<h2>Missions</h2><p>Detailed mission paragraph.</p><ul><li>Item 1</li></ul>',
        },
        {
          id: 2,
          guid: 'guid-extra',
          name: 'Tram Driver Adelaide',
          location: 'Adelaide SA',
          employmentType: 'Full-Time Permanent',
          summary: 'Drive Adelaide trams.',
          detail: '<p>Full tram driver description.</p>',
        },
      ]);
    }
    if (url.includes(KEOLIS_SOURCES.UKG_MAIN_BOARD_ID)) {
      return Response.json({
        opportunities: [
          {
            Id: '2fed9d68-ddba-42c2-afbf-df66f6b1e53b',
            Title: 'Bus Operator',
            FullTime: true,
            BriefDescription: 'Operate transit vehicles.',
            Locations: [{ Address: { City: 'Las Vegas', State: { Code: 'NV' }, Country: { Name: 'United States' } } }],
          },
        ],
      });
    }
    if (url.includes(KEOLIS_SOURCES.UKG_CAPMETRO_BOARD_ID)) {
      throw new Error('Simulated timeout on CapMetro');
    }
    if (url === KEOLIS_SOURCES.RECRUITEE_BE) {
      return new Response('Service Unavailable', { status: 503 });
    }
    if (url === KEOLIS_SOURCES.RECRUITEE_NL) {
      return Response.json({
        offers: [
          {
            id: 501,
            title: 'Buschauffeur Almere',
            city: 'Almere',
            employment_type_code: 'fulltime_permanent',
            careers_url: 'https://werkenbijkeolis.nl/o/buschauffeur',
            description: '<p>Rijd moderne elektrische bussen.</p>',
          },
        ],
      });
    }
    if (url === KEOLIS_SOURCES.SITEHUB_UK) {
      return Response.json({ collection: [] });
    }
    if (url.startsWith(KEOLIS_SOURCES.CAREERS_KEOLIS_BASE)) {
      return new Response('<html><body></body></html>', { status: 200 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const result = await fetchKeolisInternationalJobs({ fetchImpl: mockFetch, timeoutMs: 2000 });
  assert.equal(result.sourcesStatus['seek-au'].ok, true);
  assert.equal(result.sourcesStatus['ukg-capmetro'].ok, false);
  assert.equal(result.sourcesStatus['recruitee-be'].ok, false);

  // 1 SEEK AU + 1 unique ConnX AU + 1 UKG US + 1 Recruitee NL = 4 jobs (duplicate ConnX title merged!)
  assert.equal(result.jobs.length, 4);
  const ids = result.jobs.map((j) => j.id);
  assert.ok(ids.includes('keolis-au-96241026'));
  assert.ok(ids.includes('keolis-au-cnx-2'));
  assert.ok(ids.includes('keolis-na-2fed9d68'));
  assert.ok(ids.includes('keolis-nl-501'));

  // ConnX enriched the SEEK offer's detail blocks
  const enrichedSeekDetail = result.detailsById.get('keolis-au-96241026');
  assert.ok(enrichedSeekDetail.descriptionBlocks.some((b) => b.text === 'Detailed mission paragraph.'));
});

test('createSncfClient merges Keolis offers, keeps facets.regions French-only, and serves keolis detail from cache', async () => {
  let sncfDetailFetches = 0;
  const mockFetch = async (url, init) => {
    if (url.endsWith('/internal-gw/search')) {
      const body = JSON.parse(init.body);
      assert.equal(body.currentPage, 1);
      return Response.json({
        jobs: {
          totalCount: 1,
          pageSize: 20,
          offers: [
            {
              id: '750782',
              title: 'Aiguilleur du rail (F/H)',
              company: 'SNCF RESEAU',
              location: 'Toulouse (31)',
              customTags: [
                { id: '187', value: 'CDI' },
                { id: '193', value: 'Gestion des circulations' },
                { id: '195', value: 'Occitanie' },
              ],
            },
          ],
        },
      });
    }
    if (url.includes('/nos-offres/')) {
      sncfDetailFetches += 1;
      return new Response('Not found', { status: 404 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const auOffer = normalizeSeekAustraliaOffer({
    id: '96241026',
    title: 'Bus Driver Sydney',
    advertiser: { description: 'Keolis Northern Beaches' },
    locations: [{ label: 'Sydney NSW' }],
    workTypes: ['Full time'],
    teaser: 'Drive buses along Sydney Northern Beaches.',
  });

  const client = createSncfClient({
    fetchImpl: mockFetch,
    includeKeolis: true,
    keolisFetcher: async () => ({
      jobs: [auOffer.listJob],
      detailsById: new Map([[auOffer.listJob.id, auOffer.detailJob]]),
    }),
  });

  const payload = await client.getJobs();
  assert.equal(payload.jobs.length, 2);
  assert.deepEqual(payload.meta.sources, ['https://emploi.sncf.com', 'Keolis International']);

  // facets.regions only contains French regions (Occitanie), never Australie
  assert.deepEqual(
    payload.facets.regions.map((r) => r.label),
    ['Occitanie'],
  );
  assert.equal(payload.facets.internationalCount, 1);
  assert.deepEqual(payload.facets.internationalDestinations, [
    { slug: 'australie', label: 'Australie', count: 1 },
  ]);

  // fetchJobDetail serves Keolis job directly from memory without calling emploi.sncf.com
  const detail = await client.fetchJobDetail('keolis-au-96241026');
  assert.ok(detail);
  assert.equal(detail.id, 'keolis-au-96241026');
  assert.equal(detail.country, 'Australie');
  assert.equal(detail.descriptionBlocks[0].text, 'Drive buses along Sydney Northern Beaches.');
  assert.equal(sncfDetailFetches, 0);

  // Unknown Keolis ID returns null cleanly without calling emploi.sncf.com
  assert.equal(await client.fetchJobDetail('keolis-au-99999999'), null);
  assert.equal(sncfDetailFetches, 0);

  // Malicious Keolis ID is rejected with INVALID_JOB_ID
  await assert.rejects(() => client.fetchJobDetail('keolis-au-123;DROP'), {
    code: 'INVALID_JOB_ID',
  });
});
