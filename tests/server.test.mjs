import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createServer, SECURITY_HEADERS } from '../src/server.mjs';

let server;
let baseUrl;
let port;
let tempPublicDir;
let fakeNow = 1_700_000_000_000;
let refreshCalls = 0;
let failUpstream = false;

const SAMPLE_JOBS = [
  {
    id: '750782',
    title: 'Aiguilleur du rail (F/H) - CDI - Toulouse',
    company: 'SNCF RESEAU',
    companyLabel: 'SNCF Réseau',
    companySlug: 'sncf-reseau',
    location: 'Toulouse, Haute Garonne (31)',
    city: 'Toulouse',
    region: 'Occitanie',
    regionSlug: 'occitanie',
    contract: 'CDI',
    contractSlug: 'cdi',
    contractDuration: null,
    sector: 'Gestion des circulations - Logistique & production',
    sectorShort: 'Gestion des circulations',
    sectorSlug: 'gestion-des-circulations',
    job: 'Aiguilleur du rail',
    education: 'BAC',
    experience: 'Débutant',
    entity: 'DIRECTION GENERALE ATLANTIQUE',
    publicationDate: '2026-11-12T16:31:19+0000',
    lastChangeDate: '2026-12-01T14:43:52+0000',
    url: 'https://emploi.sncf.com/nos-offres/750782',
    applyUrl: 'https://www.altays-progiciels.com/clicnjob/cand?id=1',
    isInternational: false,
    internationalDestinations: [],
  },
  {
    id: '775164',
    title: 'Développeur Full Stack Node.js (F/H)',
    company: 'SNCF VOYAGEURS',
    companyLabel: 'SNCF Voyageurs',
    companySlug: 'sncf-voyageurs',
    location: 'Saint-Denis, Seine-Saint-Denis (93)',
    city: 'Saint-Denis',
    region: 'Île-de-France',
    regionSlug: 'ile-de-france',
    contract: 'Alternance',
    contractSlug: 'alternance',
    contractDuration: '12 mois',
    sector: 'SI & Data',
    sectorShort: 'SI & Data',
    sectorSlug: 'si-data',
    job: 'Développeur',
    education: 'BAC+5',
    experience: 'Moins de 3 ans',
    entity: 'DIRECTION DIGITALE',
    publicationDate: '2026-11-28T10:00:00+0000',
    lastChangeDate: '2026-12-01T12:00:00+0000',
    url: 'https://emploi.sncf.com/nos-offres/775164',
    applyUrl: null,
    isInternational: false,
    internationalDestinations: [],
  },
  {
    id: '780100',
    title: 'Conducteur fret international Belgique / Suisse (F/H)',
    company: 'HEXAFRET',
    companyLabel: 'Hexafret',
    companySlug: 'hexafret',
    location: 'Metz, Moselle (57)',
    city: 'Metz',
    region: 'Grand Est',
    regionSlug: 'grand-est',
    contract: 'CDI',
    contractSlug: 'cdi',
    contractDuration: null,
    sector: 'Conduite',
    sectorShort: 'Conduite',
    sectorSlug: 'conduite',
    job: 'Conducteur fret',
    education: 'BAC',
    experience: 'Confirmé',
    entity: 'DIRECTION FRET EUROPE',
    publicationDate: '2026-11-29T09:00:00+0000',
    lastChangeDate: '2026-12-01T11:00:00+0000',
    url: 'https://emploi.sncf.com/nos-offres/780100',
    applyUrl: null,
    isInternational: true,
    internationalDestinations: ['Belgique', 'Suisse'],
  },
];

const SAMPLE_FACETS = {
  sectors: [
    { slug: 'conduite', label: 'Conduite', fullLabel: 'Conduite', count: 1 },
    { slug: 'gestion-des-circulations', label: 'Gestion des circulations', fullLabel: 'Gestion des circulations - Logistique & production', count: 1 },
    { slug: 'si-data', label: 'SI & Data', fullLabel: 'SI & Data', count: 1 },
  ],
  regions: [
    { slug: 'grand-est', label: 'Grand Est', count: 1 },
    { slug: 'ile-de-france', label: 'Île-de-France', count: 1 },
    { slug: 'occitanie', label: 'Occitanie', count: 1 },
  ],
  contracts: [
    { slug: 'cdi', label: 'CDI', count: 2 },
    { slug: 'alternance', label: 'Alternance', count: 1 },
  ],
  companies: [
    { slug: 'hexafret', label: 'Hexafret', count: 1 },
    { slug: 'sncf-reseau', label: 'SNCF Réseau', count: 1 },
    { slug: 'sncf-voyageurs', label: 'SNCF Voyageurs', count: 1 },
  ],
  internationalCount: 1,
  internationalDestinations: [
    { slug: 'belgique', label: 'Belgique', count: 1 },
    { slug: 'suisse', label: 'Suisse', count: 1 },
  ],
};

const mockClient = {
  async getJobs({ forceRefresh = false } = {}) {
    if (failUpstream) {
      throw new Error('Internal secret failure at /Users/private/stack.mjs:42');
    }
    if (forceRefresh) {
      refreshCalls += 1;
    }
    return {
      jobs: SAMPLE_JOBS,
      facets: SAMPLE_FACETS,
      meta: {
        totalCount: SAMPLE_JOBS.length,
        upstreamTotalCount: SAMPLE_JOBS.length,
        fetchedAt: new Date(fakeNow).toISOString(),
        source: 'https://emploi.sncf.com',
        stale: false,
        cacheAgeMs: 0,
      },
    };
  },
  async fetchJobDetail(id) {
    if (failUpstream) {
      throw new Error('Detail upstream error at /Users/private/secret.mjs:99');
    }
    const found = SAMPLE_JOBS.find((j) => j.id === id);
    if (!found) {
      return null;
    }
    return {
      ...found,
      descriptionBlocks: [
        { type: 'heading', text: 'Description du poste' },
        { type: 'paragraph', text: 'Une mission ferroviaire passionnante.' },
      ],
      fetchedAt: new Date(fakeNow).toISOString(),
    };
  },
  getCacheStatus() {
    return {
      populated: true,
      totalCount: SAMPLE_JOBS.length,
      fetchedAt: new Date(fakeNow).toISOString(),
      stale: false,
      detailCacheSize: 1,
    };
  },
};

function rawHttpRequest(method, rawPath, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method,
        path: rawPath,
        headers: body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });
}

function assertCyberHeaders(headers) {
  const csp = headers['content-security-policy'];
  assert.equal(csp, SECURITY_HEADERS['Content-Security-Policy']);
  assert.match(csp, /frame-src https:\/\/www\.youtube-nocookie\.com/);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /style-src 'self'/);
  assert.match(csp, /img-src 'self'/);
  assert.match(csp, /font-src 'self'/);
  assert.match(csp, /connect-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /form-action 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /unsafe-inline/i);
  assert.doesNotMatch(csp, /unsafe-eval/i);
  assert.doesNotMatch(csp, /data:/i);
  assert.equal(headers['strict-transport-security'], 'max-age=31536000; includeSubDomains; preload');
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.equal(
    headers['permissions-policy'],
    'accelerometer=(), camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  );
  assert.equal(headers['x-frame-options'], 'DENY');
}

before(async () => {
  tempPublicDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'sncf-careers-test-'));
  await fsp.mkdir(path.join(tempPublicDir, 'assets'), { recursive: true });
  await fsp.writeFile(path.join(tempPublicDir, 'index.html'), '<!doctype html><html><body>SNCF Careers</body></html>');
  await fsp.writeFile(path.join(tempPublicDir, 'app.js'), 'console.log("ok");');
  await fsp.writeFile(path.join(tempPublicDir, 'styles.css'), 'body { color: #111; }');
  await fsp.writeFile(path.join(tempPublicDir, 'assets', 'land-110m.json'), '{"type":"Topology","objects":{}}');
  await fsp.writeFile(path.join(tempPublicDir, 'assets', 'globe.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  await fsp.writeFile(path.join(tempPublicDir, 'secret.txt'), 'shouldNotBeServed');

  server = createServer({
    sncfClient: mockClient,
    publicDir: tempPublicDir,
    refreshCooldownMs: 30_000,
    now: () => fakeNow,
  });

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (tempPublicDir) {
    await fsp.rm(tempPublicDir, { recursive: true, force: true });
  }
});

test('GET /api/health returns service health and D1 cyber headers', async () => {
  const res = await rawHttpRequest('GET', '/api/health');
  assert.equal(res.statusCode, 200);
  assertCyberHeaders(res.headers);
  const body = JSON.parse(res.body);
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'sncf-careers');
  assert.equal(body.cache.totalCount, 3);
});

test('GET /api/jobs returns jobs, facets, meta and supports query filters including region=international', async () => {
  const res = await rawHttpRequest('GET', '/api/jobs');
  assert.equal(res.statusCode, 200);
  assertCyberHeaders(res.headers);
  const body = JSON.parse(res.body);
  assert.equal(body.jobs.length, 3);
  assert.equal(body.facets.sectors.length, 3);
  assert.equal(body.facets.internationalCount, 1);
  assert.equal(body.meta.totalCount, 3);
  assert.equal(body.meta.filteredCount, 3);

  const filtered = await rawHttpRequest('GET', '/api/jobs?q=aiguilleur&region=occitanie&contract=cdi');
  assert.equal(filtered.statusCode, 200);
  const filteredBody = JSON.parse(filtered.body);
  assert.equal(filteredBody.jobs.length, 1);
  assert.equal(filteredBody.jobs[0].id, '750782');

  const intl = await rawHttpRequest('GET', '/api/jobs?region=international');
  assert.equal(intl.statusCode, 200);
  assertCyberHeaders(intl.headers);
  const intlBody = JSON.parse(intl.body);
  assert.equal(intlBody.jobs.length, 1);
  assert.equal(intlBody.meta.filteredCount, 1);
  assert.equal(intlBody.jobs[0].id, '780100');
  assert.equal(intlBody.jobs[0].isInternational, true);
});

test('GET /api/jobs/:id returns sanitized detail, 404 on missing, 400 on invalid ID', async () => {
  const ok = await rawHttpRequest('GET', '/api/jobs/750782');
  assert.equal(ok.statusCode, 200);
  assertCyberHeaders(ok.headers);
  const detail = JSON.parse(ok.body);
  assert.equal(detail.id, '750782');
  assert.equal(detail.descriptionBlocks.length, 2);

  const missing = await rawHttpRequest('GET', '/api/jobs/999999999');
  assert.equal(missing.statusCode, 404);
  assertCyberHeaders(missing.headers);

  for (const badPath of [
    '/api/jobs/abc',
    '/api/jobs/1234567890123',
    '/api/jobs/750782/extra',
    '/api/jobs/%3Cscript%3E',
    '/api/jobs/',
  ]) {
    const bad = await rawHttpRequest('GET', badPath);
    assert.equal(bad.statusCode, 400, `Expected 400 for ${badPath}`);
    assertCyberHeaders(bad.headers);
  }
});

test('POST /api/refresh works and enforces 30s rate limit (HTTP 429)', async () => {
  const first = await rawHttpRequest('POST', '/api/refresh');
  assert.equal(first.statusCode, 200);
  assertCyberHeaders(first.headers);
  assert.equal(refreshCalls, 1);

  fakeNow += 5_000;
  const tooSoon = await rawHttpRequest('POST', '/api/refresh');
  assert.equal(tooSoon.statusCode, 429);
  assertCyberHeaders(tooSoon.headers);
  assert.equal(Number(tooSoon.headers['retry-after']), 25);
  assert.equal(refreshCalls, 1);

  fakeNow += 26_000;
  const allowedAgain = await rawHttpRequest('POST', '/api/refresh');
  assert.equal(allowedAgain.statusCode, 200);
  assert.equal(refreshCalls, 2);
});

test('Strict HTTP methods return 405 with Allow header and cyber headers', async () => {
  const cases = [
    ['POST', '/api/health', 'GET'],
    ['POST', '/api/jobs', 'GET'],
    ['DELETE', '/api/jobs/750782', 'GET'],
    ['GET', '/api/refresh', 'POST'],
    ['PUT', '/api/refresh', 'POST'],
    ['POST', '/', 'GET, HEAD'],
    ['DELETE', '/app.js', 'GET, HEAD'],
  ];

  for (const [method, reqPath, expectedAllow] of cases) {
    const res = await rawHttpRequest(method, reqPath);
    assert.equal(res.statusCode, 405, `Expected 405 for ${method} ${reqPath}`);
    assert.equal(res.headers.allow, expectedAllow);
    assertCyberHeaders(res.headers);
  }
});

test('Static file serving enforces MIME whitelist, cache headers, HEAD support, and blocks path traversal', async () => {
  const home = await rawHttpRequest('GET', '/');
  assert.equal(home.statusCode, 200);
  assertCyberHeaders(home.headers);
  assert.match(home.headers['content-type'], /^text\/html/);
  assert.equal(home.headers['cache-control'], 'no-cache');
  assert.match(home.body, /SNCF Careers/);

  const head = await rawHttpRequest('HEAD', '/');
  assert.equal(head.statusCode, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['cache-control'], 'no-cache');
  assertCyberHeaders(head.headers);

  const js = await rawHttpRequest('GET', '/app.js');
  assert.equal(js.statusCode, 200);
  assert.match(js.headers['content-type'], /javascript/);
  assert.equal(js.headers['cache-control'], 'no-cache');

  const css = await rawHttpRequest('GET', '/styles.css');
  assert.equal(css.statusCode, 200);
  assert.match(css.headers['content-type'], /^text\/css/);
  assert.equal(css.headers['cache-control'], 'no-cache');

  const landJson = await rawHttpRequest('GET', '/assets/land-110m.json');
  assert.equal(landJson.statusCode, 200);
  assert.equal(landJson.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(landJson.headers['cache-control'], 'public, max-age=86400');
  assertCyberHeaders(landJson.headers);
  assert.deepEqual(JSON.parse(landJson.body), { type: 'Topology', objects: {} });

  const svg = await rawHttpRequest('GET', '/assets/globe.svg');
  assert.equal(svg.statusCode, 200);
  assert.equal(svg.headers['content-type'], 'image/svg+xml');
  assert.equal(svg.headers['cache-control'], 'public, max-age=86400');

  // Non-whitelisted extension in public/ is refused
  const blockedTxt = await rawHttpRequest('GET', '/secret.txt');
  assert.equal(blockedTxt.statusCode, 404);
  assertCyberHeaders(blockedTxt.headers);

  // Directory listing disabled
  const dirAttempt = await rawHttpRequest('GET', '/assets');
  assert.ok([403, 404].includes(dirAttempt.statusCode));
  assertCyberHeaders(dirAttempt.headers);

  // Path traversal attempts blocked
  for (const traversalPath of [
    '/../package.json',
    '/../../etc/passwd',
    '/%2e%2e/package.json',
    '/..%5cpackage.json',
    '/assets/../../package.json',
    '/.env',
  ]) {
    const res = await rawHttpRequest('GET', traversalPath);
    assert.ok([403, 404].includes(res.statusCode), `Expected 403/404 for ${traversalPath}, got ${res.statusCode}`);
    assert.doesNotMatch(res.body, /"name":\s*"sncf-careers"/);
    assertCyberHeaders(res.headers);
  }
});

test('Upstream failures return clean French errors without leaking stack traces or paths', async () => {
  failUpstream = true;
  try {
    const jobsErr = await rawHttpRequest('GET', '/api/jobs');
    assert.equal(jobsErr.statusCode, 503);
    assertCyberHeaders(jobsErr.headers);
    assert.doesNotMatch(jobsErr.body, /\/Users\/private/i);
    assert.doesNotMatch(jobsErr.body, /stack\.mjs/i);

    const detailErr = await rawHttpRequest('GET', '/api/jobs/750782');
    assert.equal(detailErr.statusCode, 503);
    assertCyberHeaders(detailErr.headers);
    assert.doesNotMatch(detailErr.body, /secret\.mjs/i);
  } finally {
    failUpstream = false;
  }
});

test('GET /api/jobs?region=australie and GET /api/jobs/keolis-au-123 work with strict ID validation', async () => {
  const keolisJob = {
    id: 'keolis-au-123',
    source: 'keolis',
    title: 'Rail Systems Engineer Adelaide',
    company: 'Keolis Adelaide Pty Ltd',
    companyLabel: 'Keolis Adelaide Pty Ltd',
    companySlug: 'keolis-adelaide-pty-ltd',
    location: 'Adelaide SA, Australie',
    city: 'Adelaide SA',
    country: 'Australie',
    region: 'Australie',
    regionSlug: 'australie',
    contract: 'CDI',
    contractSlug: 'cdi',
    contractDuration: null,
    sector: 'Rail & Maritime Transport',
    sectorShort: 'Ingénierie & Cadres',
    sectorSlug: 'ingenierie-cadres',
    job: 'Rail Systems Engineer',
    education: '',
    experience: '',
    entity: 'Keolis Adelaide Pty Ltd',
    publicationDate: '2026-12-02T01:00:00.000Z',
    lastChangeDate: '2026-12-02T01:00:00.000Z',
    url: 'https://www.seek.com.au/job/123',
    applyUrl: 'https://www.seek.com.au/job/123',
    summary: 'Support Adelaide passenger rail operations.',
    isInternational: true,
    internationalDestinations: ['Australie'],
  };

  const allJobs = [...SAMPLE_JOBS, keolisJob];
  const keolisMockClient = {
    async getJobs() {
      return {
        jobs: allJobs,
        facets: {
          ...SAMPLE_FACETS,
          internationalCount: 2,
          internationalDestinations: [
            { slug: 'australie', label: 'Australie', count: 1 },
            { slug: 'belgique', label: 'Belgique', count: 1 },
            { slug: 'suisse', label: 'Suisse', count: 1 },
          ],
        },
        meta: {
          totalCount: allJobs.length,
          upstreamTotalCount: allJobs.length,
          fetchedAt: new Date(fakeNow).toISOString(),
          source: 'https://emploi.sncf.com',
          sources: ['https://emploi.sncf.com', 'Keolis International'],
          stale: false,
          cacheAgeMs: 0,
        },
      };
    },
    async fetchJobDetail(id) {
      if (id === 'keolis-au-123') {
        return {
          ...keolisJob,
          descriptionBlocks: [{ type: 'paragraph', text: 'Support Adelaide passenger rail operations.' }],
          fetchedAt: new Date(fakeNow).toISOString(),
        };
      }
      return null;
    },
    getCacheStatus() {
      return { populated: true, totalCount: allJobs.length, fetchedAt: new Date(fakeNow).toISOString(), stale: false, detailCacheSize: 1 };
    },
  };

  const keolisServer = createServer({
    sncfClient: keolisMockClient,
    publicDir: tempPublicDir,
    now: () => fakeNow,
  });

  await new Promise((resolve) => keolisServer.listen(0, '127.0.0.1', resolve));
  const kPort = keolisServer.address().port;

  const reqOnPort = (method, reqPath) =>
    new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port: kPort, method, path: reqPath }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({ statusCode: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }),
        );
      });
      req.on('error', reject);
      req.end();
    });

  try {
    // Filter by country slug: ?region=australie
    const auRes = await reqOnPort('GET', '/api/jobs?region=australie');
    assert.equal(auRes.statusCode, 200);
    assertCyberHeaders(auRes.headers);
    const auBody = JSON.parse(auRes.body);
    assert.equal(auBody.jobs.length, 1);
    assert.equal(auBody.jobs[0].id, 'keolis-au-123');
    assert.equal(auBody.jobs[0].country, 'Australie');

    // Filter by internationalDestinations on SNCF cross-border job: ?region=belgique
    const beRes = await reqOnPort('GET', '/api/jobs?region=belgique');
    assert.equal(beRes.statusCode, 200);
    const beBody = JSON.parse(beRes.body);
    assert.equal(beBody.jobs.length, 1);
    assert.equal(beBody.jobs[0].id, '780100');

    // Filter by ?region=international returns both SNCF cross-border + Keolis Australia
    const intlRes = await reqOnPort('GET', '/api/jobs?region=international');
    assert.equal(intlRes.statusCode, 200);
    const intlBody = JSON.parse(intlRes.body);
    assert.equal(intlBody.jobs.length, 2);

    // Detail endpoint accepts valid keolis-* ID
    const detailRes = await reqOnPort('GET', '/api/jobs/keolis-au-123');
    assert.equal(detailRes.statusCode, 200);
    assertCyberHeaders(detailRes.headers);
    const detail = JSON.parse(detailRes.body);
    assert.equal(detail.id, 'keolis-au-123');
    assert.equal(detail.descriptionBlocks[0].text, 'Support Adelaide passenger rail operations.');

    // Missing valid keolis-* ID returns 404
    const missingRes = await reqOnPort('GET', '/api/jobs/keolis-au-999999');
    assert.equal(missingRes.statusCode, 404);

    // Malformed / injection IDs rejected with 400
    for (const badPath of ['/api/jobs/123;DROP', '/api/jobs/keolis-au-123;DROP', '/api/jobs/keolis-UPPER', '/api/jobs/keolis-x']) {
      const badRes = await reqOnPort('GET', badPath);
      assert.equal(badRes.statusCode, 400, `Expected 400 for ${badPath}`);
      assertCyberHeaders(badRes.headers);
    }
  } finally {
    await new Promise((resolve) => keolisServer.close(resolve));
  }
});
