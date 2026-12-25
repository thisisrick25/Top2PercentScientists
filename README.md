# Top 2% Scientists Visualizer

Explore the world's most influential researchers from the **Stanford/Elsevier Top 2% Scientists** ranking (August 2026 update / V9). The app lets you browse, search, filter, sort, and export ~249,000 scientists across two datasets — single-year and career impact — with scientist profile pages, dashboard aggregates, percentile benchmarks, and CSV export.

Live site: https://top2percentscientists.com (example; replace with your actual URL)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Data Sources](#data-sources)
- [Getting Started (Local Development)](#getting-started-local-development)
- [Environment Variables](#environment-variables)
- [Database Setup (Neon Postgres)](#database-setup-neon-postgres)
- [Data Pipeline: Excel → JSON → Neon](#data-pipeline-excel--json--neon)
- [Adding a New Dataset](#adding-a-new-dataset)
- [API Reference](#api-reference)
- [Deployment (Vercel + Neon)](#deployment-vercel--neon)
- [Architecture & Design Decisions](#architecture--design-decisions)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**Top 2% Scientists Visualizer** is a Next.js 16 (App Router, React 19) application that visualizes the Stanford/Elsevier "Top 2% Scientists" dataset — a widely cited ranking of the most influential scientists worldwide, compiled by John Ioannidis and colleagues at Stanford University in partnership with Elsevier (Scopus data).

The app reads from a **Neon Postgres** database (serverless, pooled connections) and exposes paginated, filterable, sortable JSON APIs. A lightweight dashboard on the homepage works without any database access by reading small committed index JSON files, so the landing page loads instantly even on cold starts.

### Two datasets

| Dataset | Description | Rows | Citation window |
|---------|-------------|------|-----------------|
| `singleyr` | Single-year impact | ~249,310 | 2025 publications/citations |
| `career` | Career-lifetime impact | ~244,949 | 1788–2025 |

Each scientist includes: name, institution, country (ISO3), field, subfield, secondary subfield, citations, h-index, hm-index, composite score, paper count, career span, self-citation %, distinct citing papers, citation ratio, subfield ranks, cosmo score, and ~50 secondary metrics packed into a `details` JSONB column.

---

## Features

- **Dashboard** — KPI cards (total scientists, countries, fields, top citations/h-index), top fields/countries/institutions bar lists, career-decade timeline, early-career researchers, metric percentile distributions, and a field-percentile ladder.
- **Scientists Explorer** — searchable, filterable (field, country, subfield, secondary subfield, first year), sortable, paginated data table with comfortable/compact density modes.
- **Scientist Profiles** — SSR detail pages with canonical URLs, JSON-LD (Person + Breadcrumb), breadcrumb navigation, citation metrics, subfield benchmarks, international profile card, and trend cards.
- **CSV Export** — server-side streaming export of any filtered result set (1,000-row batches via SQL cursor), so full-dataset exports stay within Vercel's 60-second function limit.
- **Dark mode** — class-based theme toggle persisted to `localStorage`, respects `prefers-color-scheme`.
- **Responsive** — bento-grid dashboard on desktop, single-column on mobile; sticky table headers and first column; scrollbar styling.
- **Zero-shadow design** — borders-only depth with tonal-shift alternation, per `DESIGN.md`.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 16.4.0 (App Router) |
| UI | React 19.3.0, Tailwind CSS v4, shadcn/ui-style component primitives |
| Fonts | Geist Sans / Geist Mono (via `next/font/google`) |
| Database | Neon Postgres (serverless, pooled), `pg` driver |
| Charts | recharts |
| Icons | lucide-react |
| Data processing | xlsx (Excel), papaparse, csv-parser, date-fns, clsx + tailwind-merge |
| Testing | Node `node:test` + `assert` (2 test files) |
| Runtime | tsx (TypeScript execution), TypeScript 5 |
| Deployment | Vercel + Neon Postgres |

### Node version

Node.js 20+ is required (see `engines` in package.json if present; otherwise the repo targets Node 20 per `.nvmrc`-style convention in `DEPLOY.md`).

---

## Project Structure

```
Top2PercentScientists/
├── app/
│   ├── page.tsx                  # Dashboard homepage (client, Suspense + transitions)
│   ├── layout.tsx                # Root layout, metadata, theme init script
│   ├── globals.css               # Tailwind v4 import, design tokens, component CSS
│   ├── scientists/
│   │   ├── page.tsx              # Scientists Explorer (search/filter/sort/export)
│   │   └── [id]/page.tsx         # Scientist profile (SSR, metadata, JSON-LD)
│   └── api/scientists/
│       ├── route.ts              # GET paginated scientist list (cached 24h at edge)
│       ├── [id]/route.ts         # GET single scientist by dense id
│       └── export/route.ts       # GET streaming CSV export (cursor-based)
├── components/
│   ├── dashboard/                # KpiCards, TopFieldsCard, TopCountriesCard, ...
│   ├── filters/                  # FilterBar
│   ├── layout/                   # MainLayout, Header, ThemeToggle
│   ├── scientist/                # ScientistDetail, MetricsTableCard, BenchmarksCard, ...
│   ├── table/                    # DataTable, ScientistDetail
│   └── ui/                       # Button, Card, Input, Select, Badge, StatCard, ...
├── hooks/
│   └── useScientists.ts          # React `use()` suspending hooks + PromiseCache
├── lib/
│   ├── data-server.ts            # Query engine: filters, sort, pagination, export cursor
│   ├── db.ts                     # pg Pool + query / queryOne / queryCount helpers
│   ├── scientist-db.ts           # Row mapping, sort expressions, INSERT builder
│   ├── scientist-export.ts       # CSV header + chunk serialization
│   ├── schema.sql                # Neon table DDL + indexes
│   ├── resourceCache.ts          # LRU promise cache for React use() resources
│   ├── site.ts, utils.ts, countries.ts
├── scripts/
│   ├── process-data.ts           # Excel (xlsx) → processed JSON (singleyr/career + thresholds)
│   ├── import-to-neon.ts         # .full.json → Neon batched INSERT (--replace, --batch-size)
│   ├── process-csv.js            # Legacy CSV processing
│   └── convert_to_csv.py         # Legacy Python CSV conversion
├── types/
│   └── index.ts                  # Scientist, TableFilters, Aggregates, FieldThreshold, ...
├── docs/
│   ├── adding-new-dataset.md     # Step-by-step guide for adding v10/v11 datasets
│   ├── computations.md           # Derived values: dense id, subfield-2 ranks, percentiles
│   ├── impact.md                 # Composite score `c` formula and term weights
│   └── ranks.md                  # rank vs rank (ns), competition ranking, TOPSCINET cross-check
├── public/
│   ├── data/
│   │   ├── singleyr.json         # Committed: small dashboard index (~1 MB)
│   │   ├── career.json           # Committed: small dashboard index (~1 MB)
│   │   ├── field-thresholds.json # Committed: 20 field percentile thresholds
│   │   └── subfield-thresholds.json # Committed: 174 subfield percentile thresholds
│   │   └── *.full.json           # Gitignored: large (~186 MB) full scientist extracts
│   └── favicon.ico, globe.svg, ...
├── tests/
│   ├── scientist-db.test.ts      # Row mapping, sort expressions, INSERT builder tests
│   └── scientist-export.test.ts  # CSV export tests
├── .env.example                  # Copy to .env.local and fill in DATABASE_URL values
├── .env.local                    # Local env (gitignored)
├── .gitignore                    # Ignores .full.json, node_modules, .env.local, etc.
├── AGENTS.md                     # Next.js agent instructions (breaking changes notice)
├── DEPLOY.md                     # Full Vercel + Neon deployment guide
├── DESIGN.md                     # Design system: colors, typography, spacing, components
├── next.config.ts                # Next.js config
├── package.json                  # Scripts: dev, build, start, lint, import:neon, test
├── tsconfig.json
└── README.md                     # This file
```

> **Note:** `public/data/*.full.json` files (the large source extracts) are **gitignored** and must not be committed. Only the small committed index JSONs (`singleyr.json`, `career.json`, `field-thresholds.json`, `subfield-thresholds.json`) are tracked.

---

## Data Sources

The underlying data is the **Stanford/Elsevier Top 2% Scientists** dataset, updated August 2026 (V9), distributed via Mendeley Data:

- **DOI:** 10.17632/btchxktzyw
- **Source page:** https://data.mendeley.com/public-api/datasets/btchxktzyw
- **Reference:** Ioannidis JPA, et al. "Updated science-wide author databases of standardized citation indicators." (and annual updates)

The raw Excel workbooks (~100 MB) are processed by `scripts/process-data.ts` into the app's JSON format before import into Neon.

---

## Getting Started (Local Development)

### 1. Clone and install

```bash
git clone <your-repo-url>
cd Top2PercentScientists
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and add your Neon connection strings:

```env
DATABASE_URL=postgresql://user:password@ep-xxx-pooler.us-east-1.aws.neon.tech/dbname?sslmode=require
DIRECT_DATABASE_URL=postgresql://user:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require
```

- `DATABASE_URL` (pooled, `-pooler` in host) — used by the app at runtime (`npm run dev`, `npm run build`).
- `DIRECT_DATABASE_URL` (direct, no `-pooler`) — used by `psql`, schema creation, and import scripts.

> See [Environment Variables](#environment-variables) for the full reference.

### 3. Create the database schema

```bash
psql $DIRECT_DATABASE_URL -f lib/schema.sql
```

This creates the `scientists` table (with `details JSONB`) and all composite indexes + trigram GIN indexes for name/institution search.

### 4. Import datasets

You need a processed `.full.json` file for each dataset. Generate one (see [Data Pipeline](#data-pipeline-excel--json--neon)) or obtain one, then import:

```bash
# Import single-year dataset (first time)
npm run import:neon -- --dataset singleyr --file public/data/singleyr.full.json

# Import career dataset
npm run import:neon -- --dataset career --file public/data/career.full.json
```

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard loads from committed index JSON (works without DB), while the Scientists Explorer and profile pages query Neon.

### 6. Verify the import

```bash
psql $DIRECT_DATABASE_URL -c "SELECT dataset, COUNT(*) FROM scientists GROUP BY dataset;"
# Expected: singleyr ~249k, career ~244k
```

### Available scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start Next.js dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run import:neon` | Import a `.full.json` into Neon (batched INSERT) |
| `npm run import:neon:replace` | Replace an existing dataset in Neon (delete + insert) |
| `npm run test` | Run scientist-db and scientist-export tests |
| `npx tsx scripts/process-data.ts` | Process raw Excel → JSON (see data pipeline) |

---

## Environment Variables

| Variable | Required | Used by | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes (runtime) | `lib/db.ts`, app runtime | Pooled Neon connection string (`-pooler` host). Used by `npm run dev`, `npm run build`, and Vercel. |
| `DIRECT_DATABASE_URL` | Yes (imports) | `scripts/import-to-neon.ts`, `psql` | Direct Neon connection string (no `-pooler`). Used for schema creation and data imports. |
| `NEXT_PUBLIC_APP_URL` | No | `lib/site.ts` | Site URL for canonical links / JSON-LD. Defaults to `http://localhost:3000`. |

### Local (`.env.local`)

```bash
cp .env.example .env.local
# Then edit DATABASE_URL and DIRECT_DATABASE_URL
```

### Vercel (Production / Preview / Development)

Add `DATABASE_URL` (pooled string) in Vercel Dashboard → Project Settings → Environment Variables, for all environments.

---

## Database Setup (Neon Postgres)

1. Create a free Neon project at https://console.neon.tech (Free Tier: 1 GB storage, 100 CU-hours/month, 5 GB egress/project/month).
2. Note the **pooled** connection string (has `-pooler` in the hostname) and the **direct** connection string.
3. Run `lib/schema.sql` against the direct URL to create the `scientists` table and indexes:

```sql
-- Creates table with composite primary key (dataset, id), JSONB details column,
-- composite indexes for dataset+filter+rank pagination, trigram GIN indexes for
-- name/institution substring search, and numeric sort indexes.
psql $DIRECT_DATABASE_URL -f lib/schema.sql
```

The table supports multiple datasets in one shared table, distinguished by the `dataset` column (`singleyr`, `career`, `v10-singleyr`, etc.).

---

## Data Pipeline: Excel → JSON → Neon

### Step 1: Process raw Excel workbooks

The raw extract (from Mendeley Data DOI 10.17632/btchxktzyw) contains Excel workbooks like:

- `Table_1_Authors_singleyr_2025_pubs_since_1788_wopp_extracted_202608.xlsx`
- `Table_1_Authors_career_2025_pubs_since_1788_wopp_extracted_202608.xlsx`
- `Table_2_field_subfield_thresholds_singleyr_2025_pubs_since_1788_wopp_extracted_202608.xlsx`

Place them in the `August 2026 data-update for Updated science-wide a` folder (or update the path in `scripts/process-data.ts`), then run:

```bash
npx tsx scripts/process-data.ts
```

This reads the Excel sheets via `xlsx`, extracts scientists, field thresholds, and subfield thresholds, and writes to `public/data/`:

- `singleyr.json` / `career.json` — small committed dashboard index (top 1000 + aggregates + metadata)
- `field-thresholds.json` — 20 field percentile thresholds
- `subfield-thresholds.json` — 174 subfield percentile thresholds

> ⚠️ The **full** `.full.json` files (~186 MB each) are gitignored and must never be committed. Only the small index/threshold JSONs above are tracked.

### Step 2: Import into Neon

```bash
npm run import:neon -- --dataset singleyr --file public/data/singleyr.full.json
npm run import:neon -- --dataset career --file public/data/career.full.json
```

Each scientist gets a **dense `id`** (= array position + 1 in file order, which is official `rank (ns)` order). Core fields go into typed columns; secondary metrics are packed into `details JSONB`. Inserts run in batches of 2,000 rows (48,000 parameters, under Postgres's 65,535 limit), each in its own transaction.

To replace an existing dataset (zero downtime for other datasets):

```bash
npm run import:neon:replace -- --dataset singleyr --file public/data/v10-singleyr.full.json
```

### Step 3: Wire the dataset into code (one-time)

Edit `lib/data-server.ts`:

1. Extend the `Dataset` union type: `export type Dataset = 'singleyr' | 'career' | 'v10-singleyr';`
2. Update `resolveDataset()` to map the new value.
3. `getDatasetMeta()` reads `public/data/{dataset}.json` dynamically — no code change needed beyond committing the index file.

See `docs/adding-new-dataset.md` for the complete walkthrough.

---

## Adding a New Dataset

See `docs/adding-new-dataset.md` for the full step-by-step guide. Summary:

1. Process the new Excel workbook with `scripts/process-data.ts` → `.full.json`.
2. Import into Neon with `npm run import:neon` (or `--replace` for updates).
3. Create the small committed `public/data/{dataset}.json` index file.
4. Extend `Dataset` type and `resolveDataset` in `lib/data-server.ts`.
5. Commit + push → Vercel redeploys.
6. Query: `GET /api/scientists?dataset=v10-singleyr&page=0&pageSize=50`.

---

## API Reference

All API routes are under `/api/scientists/*` and return JSON (or CSV for export). Responses are cached at the Vercel edge with `s-maxage=86400` (24 hours) and `stale-while-revalidate=604800` (7 days).

### GET `/api/scientists`

Paginated, filterable, sortable scientist list.

**Query parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `dataset` | `'singlyr' \| 'career'` | `singleyr` | Dataset to query |
| `search` | string | — | Substring match on name + institution (case-insensitive, trigram GIN index) |
| `field` | string | — | Exact field match |
| `country` | string | — | Exact country (ISO3) match |
| `subfield` | string | — | Exact primary subfield match |
| `subfield2` | string | — | Exact secondary subfield (`sm-subfield-2`) match |
| `firstYear` | number | — | Filter `first_year >= N` |
| `sortBy` | string | `rank` | Any core column or detail field whitelisted in `lib/scientist-db.ts` |
| `sortOrder` | `'asc' \| 'desc'` | `asc` | Sort direction |
| `page` | number | `0` | Zero-based page |
| `pageSize` | number | `50` | Rows per page (max 500) |

**Response:**

```json
{
  "rows": [ { "id": 1, "rank": 1, "name": "...", ... } ],
  "total": 249310,
  "page": 0,
  "pageSize": 50
}
```

### GET `/api/scientists/:id`

Single scientist by dense id.

**Query parameters:** `dataset` (default `singleyr`).

**Response:** a `Scientist` object (see `types/index.ts`), or 404 if not found.

### GET `/api/scientists/export`

Streaming CSV export of the current filter set. Same filter/query params as the list route (no `page`/`pageSize`).

**Response:** `text/csv` stream, `Content-Disposition: attachment; filename="top2percent-{dataset}.csv"`. Streams in 1,000-row batches via a server-side SQL cursor so large exports stay within Vercel's 60-second function limit.

---

## Deployment (Vercel + Neon)

See `DEPLOY.md` for the complete deployment guide. Summary:

1. Connect your GitHub repo to Vercel.
2. Add `DATABASE_URL` (pooled Neon string) to Vercel environment variables (all environments).
3. `git push origin main` — Vercel builds and deploys.
4. Verify endpoints:
   - `/` — dashboard loads (uses index JSON, works without DB)
   - `/api/scientists?dataset=singleyr` — paginated scientists
   - `/api/scientists/export?dataset=career` — CSV download

### Cost monitoring (Neon Free Tier)

| Resource | Limit | Typical usage (2 datasets) |
|----------|-------|---------------------------|
| Storage | 1 GB | ~350 MB |
| Compute | 100 CU-hours/mo | ~50 hrs/mo (reduced by CDN cache) |
| Egress | 5 GB/project/mo | Minimal (CDN absorbs repeat traffic) |

No charges unless limits are exceeded; Neon emails at 80% usage.

### Rollback

If Neon has issues, revert code to the pre-Neon commit (which had JSON file reading), temporarily commit the `.full.json` files, and deploy — works locally or on Vercel Pro (250 MB bundle limit; Hobby cannot run the 255 MB JSON.parse).

---

## Architecture & Design Decisions

### Dense `id` vs official `rank`

The dataset's `rank` column cannot be a stable URL key: it has ties (113 rank values shared by 2+ scientists) and gaps (max rank 1,472,484 for 249,310 rows, because ranks refer to an ~11.6M-author universe while the extract holds the top ~2%). Each scientist gets `id = array position + 1` in file order (= `rank (ns)` order). URLs use `/scientists/{id}`; the official rank badge is still displayed on profile pages.

### Shared table for all datasets

All datasets live in one `scientists` table distinguished by a `dataset` column. Composite primary key is `(dataset, id)`. Adding a new dataset is import + a one-line type change — no schema migration.

### JSONB for secondary fields

~50 secondary metrics (e.g. `nps`, `ncs`, `top_cntry_career`, `sm-field-frac`) are packed into `details JSONB`. Core filter/sort columns remain typed. New detail fields can be made sortable by adding them to `DETAIL_NUMERIC_SORT_FIELDS` / `DETAIL_TEXT_SORT_FIELDS` in `lib/scientist-db.ts`.

### Cursor-based CSV export

`iterateScientists` opens a `NO SCROLL` SQL cursor and fetches 1,000-row batches, streaming to the HTTP response. This avoids buffering 250k rows in serverless function memory and stays within Vercel's 60-second limit.

### React `use()` + PromiseCache

Data fetching uses React 19's `use()` with a `browser(...)` gate so components suspend during SSR (relative-URL fetches don't run on the server) and resolve in the browser. A small LRU `PromiseCache` dedups repeated reads of the same resource.

### Edge caching

`/api/scientists*` responses carry `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`, so repeat searches never hit Neon and CDN cache reduces DB wake frequency on Neon's free tier (auto-suspend after 5 min).

### Design system

Per `DESIGN.md`: warm paper minimalism, borders-only depth, Geist Sans/Mono, tabular numerals, 4px spacing base, bento-grid dashboard, no shadows except dropdowns/modals, reduced-motion support.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| "Connection refused" / database not found | Verify `DATABASE_URL` uses the **pooled** string (`-pooler`); use `DIRECT_DATABASE_URL` for local psql/imports; check Neon project is Active (free tier suspends after 5 min; first query wakes it ~300–500 ms) |
| Slow first request after deploy | Neon free-tier cold start; subsequent requests ~50–100 ms; CDN cache reduces wake frequency |
| Import fails or times out | Use `--replace` to clear then re-import; reduce `--batch-size` (e.g., 1000) |
| "duplicate key value violates unique constraint" | Use `--replace` to delete existing rows for the dataset first |
| CSV export hangs/times out | Export streams via cursor (1,000-row batches); max duration 60s (Vercel Hobby); large exports may need pagination |
| Function bundle too large | Ensure `.full.json` files are **not committed** (`.gitignore`); `npm run build` should show function sizes < 5 MB |
| API staleness after re-import | Responses cached 24 h; redeploy or wait for TTL expiry |
| Sort on a new field fails | Add the field to `DETAIL_*_SORT_FIELDS` in `lib/scientist-db.ts` |

See `DEPLOY.md` section 8 for more troubleshooting details and `DEPLOY.md` section 10 for the rollback plan.

---

## Contributing

1. Fork the repo and create a feature branch from `main`.
2. Follow the existing code style (Tailwind v4 utility classes, shadcn/ui-style components, TypeScript strict).
3. Add or update tests in `tests/` for any changes to `lib/scientist-db.ts` or `lib/scientist-export.ts`.
4. Run `npm run lint` and `npm test` before pushing.
5. Update `DESIGN.md` if you introduce new colors, spacing, or components.
6. Commit with conventional messages (e.g., `feat:`, `fix:`, `docs:`, `refactor:`).
7. Open a pull request.

When adding a new dataset, follow `docs/adding-new-dataset.md` and commit the small index JSON (never the `.full.json`).

---

## License

This project is provided as-is for exploring the Stanford/Elsevier Top 2% Scientists dataset. The underlying data is copyright Stanford University / Elsevier and distributed under the Mendeley Data DOI 10.17632/btchxktzyw — please cite the source when using the data.
