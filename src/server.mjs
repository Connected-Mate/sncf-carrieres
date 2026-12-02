import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defaultSncfClient, normalizeLookupKey, OFFER_ID_REGEX, slugify } from './sncf-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const DEFAULT_REFRESH_COOLDOWN_MS = 30_000;
const MAX_REFRESH_BODY_BYTES = 4096;
const MAX_QUERY_LEN = 200;

export const SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'X-Frame-Options': 'DENY',
});

export const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
});

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function sendMethodNotAllowed(res, allowedMethods) {
  sendJson(
    res,
    405,
    { error: 'Méthode HTTP non autorisée' },
    { Allow: allowedMethods.join(', ') },
  );
}

function hasPathTraversalPattern(rawPath) {
  if (typeof rawPath !== 'string') {
    return true;
  }
  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    return true;
  }
  const lower = rawPath.toLowerCase();
  if (lower.includes('%00') || lower.includes('%5c') || lower.includes('%2e%2e') || lower.includes('%2f')) {
    return true;
  }
  const segments = rawPath.split('/');
  for (const segment of segments) {
    if (segment === '..' || segment === '.') {
      return true;
    }
    if (segment.startsWith('.')) {
      return true;
    }
  }
  return false;
}

function filterJobs(jobs, searchParams) {
  const rawQ = (searchParams.get('q') || '').slice(0, MAX_QUERY_LEN).trim();
  const sector = normalizeLookupKey((searchParams.get('sector') || '').slice(0, 120));
  const rawRegion = (searchParams.get('region') || '').slice(0, 120);
  const region = normalizeLookupKey(rawRegion);
  const regionSlugParam = region ? slugify(rawRegion) : '';
  const contract = normalizeLookupKey((searchParams.get('contract') || '').slice(0, 80));
  const company = normalizeLookupKey((searchParams.get('company') || '').slice(0, 120));

  if (!rawQ && !sector && !region && !contract && !company) {
    return jobs;
  }

  const queryTerms = rawQ ? normalizeLookupKey(rawQ).split(' ').filter(Boolean) : [];

  return jobs.filter((job) => {
    if (sector && job.sectorSlug !== sector && normalizeLookupKey(job.sector) !== sector && normalizeLookupKey(job.sectorShort) !== sector) {
      return false;
    }
    if (region) {
      if (region === 'international') {
        if (job.isInternational !== true) {
          return false;
        }
      } else {
        const matchesRegion =
          job.regionSlug === region ||
          job.regionSlug === regionSlugParam ||
          normalizeLookupKey(job.region) === region ||
          (job.country &&
            (slugify(job.country) === regionSlugParam ||
              normalizeLookupKey(job.country) === region)) ||
          (Array.isArray(job.internationalDestinations) &&
            job.internationalDestinations.some(
              (dest) =>
                slugify(dest) === regionSlugParam || normalizeLookupKey(dest) === region,
            ));
        if (!matchesRegion) {
          return false;
        }
      }
    }
    if (contract && job.contractSlug !== contract && normalizeLookupKey(job.contract) !== contract) {
      return false;
    }
    if (company && job.companySlug !== company && normalizeLookupKey(job.companyLabel) !== company && normalizeLookupKey(job.company) !== company) {
      return false;
    }
    if (queryTerms.length > 0) {
      const intlText = Array.isArray(job.internationalDestinations)
        ? job.internationalDestinations.join(' ')
        : '';
      const haystack = normalizeLookupKey(
        `${job.title} ${job.city} ${job.location} ${job.country || ''} ${job.region} ${job.companyLabel} ${job.sector} ${job.sectorShort} ${job.job} ${job.contract} ${job.entity} ${job.summary || ''} ${intlText} ${job.isInternational ? 'international transfrontalier' : ''}`,
      );
      for (const term of queryTerms) {
        if (!haystack.includes(term)) {
          return false;
        }
      }
    }
    return true;
  });
}

function drainSmallBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;

    const fail = (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        const error = new Error('Payload too large');
        error.code = 'PAYLOAD_TOO_LARGE';
        fail(error);
        req.resume();
      }
    });
    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    });
    req.on('error', fail);
  });
}

export function createServer(options = {}) {
  const sncfClient = options.sncfClient || defaultSncfClient;
  const publicDir = path.resolve(options.publicDir || DEFAULT_PUBLIC_DIR);
  const indexHtmlPath = path.join(publicDir, 'index.html');
  const refreshCooldownMs = options.refreshCooldownMs ?? DEFAULT_REFRESH_COOLDOWN_MS;
  const now = options.now || (() => Date.now());
  const startedAtMs = now();

  let lastRefreshAtMs = 0;

  async function handleStatic(req, res, rawPath) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendMethodNotAllowed(res, ['GET', 'HEAD']);
      return;
    }

    if (hasPathTraversalPattern(rawPath)) {
      sendJson(res, 403, { error: 'Accès interdit' });
      return;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(rawPath);
    } catch {
      sendJson(res, 400, { error: 'Chemin de requête invalide' });
      return;
    }

    if (hasPathTraversalPattern(decodedPath)) {
      sendJson(res, 403, { error: 'Accès interdit' });
      return;
    }

    const relativeTarget = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const candidatePath = path.resolve(publicDir, relativeTarget);

    if (candidatePath !== indexHtmlPath && !candidatePath.startsWith(publicDir + path.sep)) {
      sendJson(res, 403, { error: 'Accès interdit' });
      return;
    }

    const ext = path.extname(candidatePath).toLowerCase();
    const contentType = MIME_TYPES[ext];
    if (!contentType) {
      sendJson(res, 404, { error: 'Ressource introuvable' });
      return;
    }

    let stats;
    try {
      stats = await fsp.stat(candidatePath);
    } catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) {
        sendJson(res, 404, { error: 'Ressource introuvable' });
        return;
      }
      throw err;
    }

    if (!stats.isFile()) {
      sendJson(res, 403, { error: 'Accès interdit' });
      return;
    }

    // Verify symlinks cannot escape publicDir
    const [realPublicDir, realFilePath] = await Promise.all([
      fsp.realpath(publicDir),
      fsp.realpath(candidatePath),
    ]);
    const realIndexPath = path.join(realPublicDir, 'index.html');
    if (realFilePath !== realIndexPath && !realFilePath.startsWith(realPublicDir + path.sep)) {
      sendJson(res, 403, { error: 'Accès interdit' });
      return;
    }

    const cacheControl =
      ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=86400';
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': cacheControl,
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    await new Promise((resolve, reject) => {
      const stream = fs.createReadStream(realFilePath);
      stream.on('error', reject);
      res.on('finish', resolve);
      res.on('close', resolve);
      stream.pipe(res);
    });
  }

  async function handleRequest(req, res) {
    const rawUrl = typeof req.url === 'string' ? req.url : '/';
    const queryIndex = rawUrl.indexOf('?');
    const rawPath = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex);
    const rawQuery = queryIndex === -1 ? '' : rawUrl.slice(queryIndex + 1);
    const searchParams = new URLSearchParams(rawQuery);

    if (rawPath === '/api/health') {
      if (req.method !== 'GET') {
        sendMethodNotAllowed(res, ['GET']);
        return;
      }
      sendJson(res, 200, {
        status: 'ok',
        service: 'sncf-careers',
        uptimeSeconds: Math.floor(Math.max(0, now() - startedAtMs) / 1000),
        cache: typeof sncfClient.getCacheStatus === 'function' ? sncfClient.getCacheStatus() : null,
      });
      return;
    }

    if (rawPath === '/api/jobs') {
      if (req.method !== 'GET') {
        sendMethodNotAllowed(res, ['GET']);
        return;
      }
      try {
        const data = await sncfClient.getJobs();
        const filtered = filterJobs(data.jobs, searchParams);
        sendJson(res, 200, {
          jobs: filtered,
          facets: data.facets,
          meta: {
            ...data.meta,
            filteredCount: filtered.length,
          },
        });
      } catch (err) {
        console.error('[sncf-careers] Failed to load jobs:', err?.message || 'unknown error');
        sendJson(res, 503, { error: 'Impossible de joindre emploi.sncf.com pour le moment' });
      }
      return;
    }

    if (rawPath.startsWith('/api/jobs/')) {
      if (req.method !== 'GET') {
        sendMethodNotAllowed(res, ['GET']);
        return;
      }
      const rawId = rawPath.slice('/api/jobs/'.length);
      if (!OFFER_ID_REGEX.test(rawId)) {
        sendJson(res, 400, { error: "Identifiant d'offre invalide" });
        return;
      }
      try {
        const detail = await sncfClient.fetchJobDetail(rawId);
        if (!detail) {
          sendJson(res, 404, { error: 'Offre introuvable' });
          return;
        }
        sendJson(res, 200, detail);
      } catch (err) {
        if (err && err.code === 'INVALID_JOB_ID') {
          sendJson(res, 400, { error: "Identifiant d'offre invalide" });
          return;
        }
        console.error('[sncf-careers] Failed to load job detail:', err?.message || 'unknown error');
        sendJson(res, 503, { error: "Impossible de charger le détail de l'offre pour le moment" });
      }
      return;
    }

    if (rawPath === '/api/refresh') {
      if (req.method !== 'POST') {
        sendMethodNotAllowed(res, ['POST']);
        return;
      }

      try {
        await drainSmallBody(req, MAX_REFRESH_BODY_BYTES);
      } catch (err) {
        if (err && err.code === 'PAYLOAD_TOO_LARGE') {
          sendJson(res, 413, { error: 'Requête trop volumineuse' });
          return;
        }
        throw err;
      }

      const currentMs = now();
      const elapsedMs = currentMs - lastRefreshAtMs;
      if (lastRefreshAtMs > 0 && elapsedMs < refreshCooldownMs) {
        const retryAfterSeconds = Math.max(1, Math.ceil((refreshCooldownMs - elapsedMs) / 1000));
        sendJson(
          res,
          429,
          {
            error: 'Rafraîchissement trop fréquent. Veuillez patienter quelques secondes.',
            retryAfterSeconds,
          },
          { 'Retry-After': String(retryAfterSeconds) },
        );
        return;
      }

      lastRefreshAtMs = currentMs;
      try {
        const data = await sncfClient.getJobs({ forceRefresh: true });
        sendJson(res, 200, {
          ok: true,
          totalCount: data.meta.totalCount,
          fetchedAt: data.meta.fetchedAt,
          stale: data.meta.stale,
        });
      } catch (err) {
        console.error('[sncf-careers] Refresh failed:', err?.message || 'unknown error');
        sendJson(res, 503, { error: 'Impossible de rafraîchir les offres depuis emploi.sncf.com' });
      }
      return;
    }

    if (rawPath === '/api' || rawPath.startsWith('/api/')) {
      sendJson(res, 404, { error: 'Route API introuvable' });
      return;
    }

    await handleStatic(req, res, rawPath);
  }

  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      console.error('[sncf-careers] Unhandled request error:', err?.message || 'unknown error');
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Erreur interne du serveur' });
      } else if (!res.writableEnded) {
        res.end();
      }
    });
  });

  server.requestTimeout = 30_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 5_000;

  return server;
}

const isMainModule =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT) || 3456;
  const server = createServer();

  server.listen(port, host, () => {
    console.log(`[sncf-careers] Serveur démarré sur http://${host}:${port}`);
    // Pre-warm cache in background without blocking startup
    defaultSncfClient.getJobs().catch((err) => {
      console.error('[sncf-careers] Préchargement initial différé:', err?.message || 'erreur réseau');
    });
  });

  const shutdown = (signal) => {
    console.log(`[sncf-careers] Arrêt sur ${signal}...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
