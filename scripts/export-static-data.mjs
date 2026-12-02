#!/usr/bin/env node
/**
 * Autonomous static data exporter for GitHub Pages (zero external dependencies).
 * Fetches all active SNCF job offers live from emploi.sncf.com via createSncfClient()
 * and writes `public/data/jobs.json` with the exact `{ jobs, facets, meta }` schema
 * returned by `GET /api/jobs`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSncfClient } from '../src/sncf-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const OUT_PATH = path.join(OUT_DIR, 'jobs.json');

async function main() {
  const client = createSncfClient({
    requestTimeoutMs: 20_000,
    concurrency: 6,
    includeKeolis: true,
  });

  const data = await client.getJobs({ forceRefresh: true });

  if (!data || !Array.isArray(data.jobs) || data.jobs.length === 0) {
    throw new Error('[export-static-data] Aucune offre reçue depuis emploi.sncf.com — export annulé.');
  }

  const payload = {
    jobs: data.jobs,
    facets: data.facets,
    meta: {
      ...data.meta,
      filteredCount: data.jobs.length,
    },
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const serialized = `${JSON.stringify(payload)}\n`;
  fs.writeFileSync(OUT_PATH, serialized, 'utf8');

  const sizeKb = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
  const keolisCount = payload.jobs.filter((j) => j.source === 'keolis').length;
  const sncfCount = payload.jobs.length - keolisCount;
  const intlBreakdown = (payload.facets?.internationalDestinations || [])
    .map((d) => `${d.label} (${d.count})`)
    .join(', ');

  console.log('[export-static-data] Export terminé :');
  console.log(`  - Fichier : ${path.relative(ROOT, OUT_PATH)} (${sizeKb} Ko)`);
  console.log(`  - Offres : ${payload.jobs.length} (emploi.sncf.com : ${sncfCount}, Keolis International : ${keolisCount})`);
  console.log(`  - Régions françaises : ${payload.facets?.regions?.length ?? 0}`);
  console.log(`  - International : ${payload.facets?.internationalCount ?? 0} [${intlBreakdown}]`);
  console.log(`  - Horodatage : ${payload.meta.fetchedAt}`);
}

main().catch((err) => {
  console.error('[export-static-data] Échec :', err?.message || err);
  process.exit(1);
});
