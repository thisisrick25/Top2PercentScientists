# Adding a New Dataset (e.g., Next Year's v10)

This guide walks through adding a new dataset (yearly or career) to the Top 2% Scientists app. Both datasets live in **one shared Neon Postgres table** (`scientists`) distinguished by a `dataset` column, so adding new data is mostly import + a small code change.

## Prerequisites

- Neon Postgres project created and running (see `DEPLOY.md` section 1)
- `.env.local` with `DIRECT_DATABASE_URL` (non-pooled, for imports) and `DATABASE_URL` (pooled, for app)
- The new `.full.json` file downloaded from [Mendeley Data DOI 10.17632/btchxktzyw](https://data.mendeley.com/public-api/datasets/btchxktzyw) (raw Excel ~100MB — process it through `scripts/process-data.ts` first to generate `.full.json`)

> ⚠️ `.full.json` files are **gitignored** (`.gitignore` lines 50-51). Never commit them.

---

## Step 1: Generate the `.full.json` (if not already done)

Process the raw Excel export into the app's JSON format:

```bash
# From repo root
npm run process-data -- --input path/to/Table_1_Authors_v10_2026_...xlsx --dataset v10-singleyr --output public/data/v10-singleyr.full.json
```

Verify the file exists and contains a `scientists` array (or top-level array).

---

## Step 2: Import into Neon

Use the dedicated import script. It reads `.full.json`, inserts rows with deterministic dense IDs (`index + 1`), and packs secondary fields into `details JSONB`.

```bash
# First time adding v10-singleyr
npm run import:neon -- --dataset v10-singleyr --file public/data/v10-singleyr.full.json

# Re-importing an existing dataset (atomic per-dataset replace)
npm run import:neon:replace -- --dataset v10-singleyr --file public/data/v11-singleyr.full.json

# Both datasets at once
npm run import:neon -- --dataset v10-singleyr --file public/data/v10-singleyr.full.json
npm run import:neon -- --dataset v10-career --file public/data/v10-career.full.json
```

**Options:**
- `--replace` — delete existing rows for that dataset before inserting (zero downtime for other datasets)
- `--batch-size N` — rows per transaction (default 2000, max 2000; 2000 × 24 params = 48,000 < Postgres 65,535 limit)

Verify import:

```bash
$env:DIRECT_DATABASE_URL="<your-direct-url>"; npx tsx --env-file=.env.local -e "import('pg').then(async ({Pool})=>{const p=new Pool({connectionString:process.env.DIRECT_DATABASE_URL});const r=await p.query('SELECT dataset, COUNT(*) FROM scientists GROUP BY dataset ORDER BY dataset;');console.table(r.rows);await p.end();})"
```

Expected: new dataset row count matches the `.full.json` scientist count.

---

## Step 3: Create the small committed index JSON

The homepage dashboard reads `public/data/{dataset}.json` (1 MB, git-committed). This file works on Vercel without DB access.

Create `public/data/v10-singleyr.json` with this shape:

```json
{
  "metadata": {
    "totalScientists": 249310,
    "year": 2026,
    "datasetType": "singleyr",
    "processedAt": "2026-XX-XX"
  },
  "topScientists": [...],
  "fields": ["...", "..."],
  "countries": ["...", "..."],
  "subfields": ["...", "..."],
  "stats": { "maxRank": ..., "maxCitations": ..., "maxHIndex": ..., "maxCompositeScore": ... },
  "aggregates": {
    "institutionCounts": [...],
    "countryCounts": [...],
    "fieldCounts": [...],
    "decadeCounts": {},
    "percentiles": { "citations": {...}, "hIndex": {...}, "compositeScore": {...} },
    "risingStars": [...]
  }
}
```

Commit this file to Git (unlike `.full.json`, it's small enough).

---

## Step 4: Wire the dataset into code (one-time change)

Edit `lib/data-server.ts`:

### 4a. Extend the `Dataset` union type

```ts
export type Dataset = 'singleyr' | 'career' | 'v10-singleyr' | 'v10-career';
```

### 4b. Update `resolveDataset`

```ts
export function resolveDataset(value: string | null): Dataset {
  if (value === 'career') return 'career';
  if (value === 'v10-career') return 'v10-career';
  if (value === 'v10-singleyr') return 'v10-singleyr';
  return 'singleyr';
}
```

### 4c. `getDatasetMeta` needs no change

It reads `public/data/{dataset}.json` dynamically, so dropping the new index file is enough.

---

## Step 5: Query the new dataset

```http
# List
GET /api/scientists?dataset=v10-singleyr&page=0&pageSize=50

# Search
GET /api/scientists?dataset=v10-singleyr&search=mit

# Filter + sort
GET /api/scientists?dataset=v10-career&field=Computer%20Science&sortBy=hIndex&sortOrder=desc

# Detail page
GET /api/scientists/1?dataset=v10-singleyr
GET /scientists/123?dataset=v10-singleyr   (SSR detail page)

# CSV export
GET /api/scientists/export?dataset=v10-singleyr
```

---

## Step 6: Deploy to Vercel

1. Add `DATABASE_URL` (pooled Neon URL) to Vercel → Project Settings → Environment Variables (Production, Preview, Development)
2. Commit and push:
   ```bash
   git add docs/adding-new-dataset.md lib/data-server.ts public/data/v10-singleyr.json
   git commit -m "feat: add v10-singleyr dataset"
   git push origin main
   ```
3. Vercel rebuilds and serves all routes from Neon.

---

## Storage Limits (Neon Free Tier)

| Resource | Limit | Notes |
|---|---|---|
| Storage | 1 GB / project | ~500k rows currently used; fits ~3–4 more datasets |
| Egress | 5 GB / month | Vercel CDN caches API routes, keeping DB egress tiny |
| Compute | 100 CU-hours / month | CDN caching reduces wake frequency |

If you add more than ~4 datasets, upgrade to Neon Launch ($0.35/GB-month) or archive old datasets.

---

## Troubleshooting

| Issue | Fix |
|---|---|
| `duplicate key value violates unique constraint` | Use `--replace` to clear the dataset before re-importing |
| Import OOMs or times out | Reduce `--batch-size` (e.g., 1000) |
| API returns 500 on new dataset | Verify `DATABASE_URL` is set in Vercel env vars and redeployed |
| Homepage dashboard missing new dataset | Verify `public/data/v10-singleyr.json` is committed and matches the `Dataset` type |
| Sort on a new field fails | Add the field to `DETAIL_*_SORT_FIELDS` entry in `lib/scientist-db.ts` |

---

## Rollback

If a new dataset causes issues:

1. Remove it from code: revert `Dataset` type + `resolveDataset` changes in `lib/data-server.ts`
2. Delete its rows: `DELETE FROM scientists WHERE dataset = 'v10-singleyr';`
3. Remove the index JSON: `git rm public/data/v10-singleyr.json`
4. Commit, push, redeploy

Other datasets remain unaffected.
