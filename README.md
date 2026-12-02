# SNCF Carrières (connecté en direct à `emploi.sncf.com`)

Portail carrières SNCF zéro dépendance npm externe, fonctionnant en **mode dual** :

- **En local (`npm start`)** : serveur Node.js natif branché en temps réel sur l'API publique d'`emploi.sncf.com` (liste, détail complet dans le tiroir et actualisation à la demande).
- **En hébergement statique GitHub Pages (Connected-Mate)** : site 100 % autonome alimenté par `public/data/jobs.json`, régénéré automatiquement toutes les 2 heures par GitHub Actions.

## Prérequis

- Node.js 22+ (`node:http`, `node:fs`, `node:test`, `fetch` natifs)
- Accès réseau à `https://emploi.sncf.com`

## Démarrage local

```bash
npm start
```

Le serveur écoute par défaut sur `http://127.0.0.1:3456` (configurable via `PORT` et `HOST`).

## Export statique & reconstruction HTML

```bash
# Régénérer public/data/jobs.json depuis emploi.sncf.com
npm run export:static

# Reconstruire public/index.html et public/assets/lovable-extracted.css
node scripts/build-lovable-sncf.mjs
```

## Déploiement autonome GitHub Pages (Connected-Mate)

Le dépôt est prêt pour un déploiement autonome sur **GitHub Pages** (organisation / compte **Connected-Mate**) sans aucun serveur applicatif :

1. Tous les chemins d'assets, polices, médias, scripts et données sont 100 % relatifs (`./...`), compatibles aussi bien à la racine (`/`) que sur un sous-chemin GitHub Pages (`/sncf-carrieres/`).
2. Le workflow `.github/workflows/deploy-pages.yml` s'exécute automatiquement :
   - à chaque `push` sur `main`,
   - toutes les 2 heures (`cron: '0 */2 * * *'`),
   - manuellement via `workflow_dispatch`.
3. À chaque exécution, GitHub Actions lance `node scripts/export-static-data.mjs` sous Node.js 22, ajoute `public/.nojekyll` et publie le dossier `public/` sur GitHub Pages.
4. Dans le navigateur, `public/js/sncf-bridge.js` détecte automatiquement l'absence d'API locale et bascule sans erreur sur `./data/jobs.json` (bandeau de synchronisation horodaté et fiche récapitulative structurée dans le tiroir avec accès direct aux boutons officiels `emploi.sncf.com`).

Dans les réglages du dépôt Connected-Mate : **Settings → Pages → Source : GitHub Actions**.

## Tests

```bash
npm test
```

## API REST (mode serveur local)

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | État du serveur et du cache mémoire |
| `GET` | `/api/jobs` | Liste normalisée de toutes les offres SNCF actives + facettes (`sectors`, `regions`, `contracts`, `companies`, `internationalCount`, `internationalDestinations`) + métadonnées. Filtres optionnels : `q`, `sector`, `region`, `contract`, `company`. |
| `GET` | `/api/jobs/:id` | Détail complet d'une offre (ID numérique de 1 à 12 chiffres) avec `descriptionBlocks` structurés en texte pur (`heading`, `paragraph`, `list`). |
| `POST` | `/api/refresh` | Force un rafraîchissement depuis `emploi.sncf.com` (limité à 1 appel toutes les 30 secondes, HTTP 429 sinon). |

## Sécurité Cyber SNCF

- **Zéro dépendance externe** (surface CVE nulle).
- **En-têtes HTTP D1** sur toutes les réponses : CSP stricte sans `unsafe-inline`, `unsafe-eval` ni `data:`, HSTS (`max-age=31536000; includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictif, `X-Frame-Options: DENY`.
- **Anti-XSS D5** : conversion côté serveur du HTML des offres en blocs texte structurés (`src/html-sanitizer.mjs`), manipulation DOM exclusivement sans `innerHTML`, validation stricte `https://` des liens externes, validation stricte `/^\d{1,12}$/` des identifiants d'offre.
- **Anti path-traversal** : contrôle strict sur `public/`, résolution réelle (`realpath`) et liste blanche d'extensions/MIME, listing de répertoire désactivé, méthodes HTTP strictes (HTTP 405).
