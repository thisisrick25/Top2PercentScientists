# Deployment Guide: Top 2% Scientists on Vercel + Neon Postgres

## Architecture Overview

```
Vercel (Hobby) → Neon Postgres (Free Tier)
   │                    │
   │ Serverless         │ 1 GB storage
   │ Functions          │ Pooled connections
   │ 1 GB RAM           │ Auto-suspend (5 min, ~500ms wake)
   └────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│ Vercel Edge CDN caches /api/scientists* (s-maxage=86400)    │
│ reducing DB wake frequency and CU-hour usage                │
└─────────────────────────────────────────────────────────────┘
```

## Prerequisites

- GitHub repo connected to Vercel
- Node.js 20+ locally
- Neon account (free): https://console.neon.tech

---

## 1. Create Neon Database

1. Go to https://console.neon.tech → **Create Project**
2. Choose **Free Tier** (1 GB storage, 100 CU-hours/mo, 5 GB egress/project)
3. Note two connection strings:

   **Pooled** (for Vercel + app runtime — has `-pooler` in hostname):
   ```
   postgresql://user:password@ep-xxx-pooler.us-east-1.aws.neon.tech/dbname?sslmode=require
   ```

   **Direct** (for local schema creation and imports — no `-pooler`):
   ```
   postgresql://user:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require
   ```

---

## 2. Configure Environment Variables

### Local (`.env.local`)

```bash
cp .env.example .env.local
```

Add to `.env.local`:

| Variable | Value | Used for |
|----------|-------|----------|
| `DATABASE_URL` | Pooled connection string | App runtime (`npm run dev`, `npm run build`) |
| `DIRECT_DATABASE_URL` | Direct connection string | `psql`, schema creation, imports |

### Vercel (Production, Preview, Development)

In Vercel Dashboard → Project → Settings → Environment Variables:

| Name | Value | Environment |
|------|-------|-------------|
| `DATABASE_URL` | Your **pooled** connection string | All |

---

## 3. Local Development Setup

```bash
# 1. Install deps
npm install

# 2. Create tables (uses DIRECT_DATABASE_URL)
psql $DIRECT_DATABASE_URL -f lib/schema.sql

# 3. Import datasets
npm run import:neon -- --dataset singleyr --file public/data/singleyr.full.json
npm run import:neon -- --dataset career --file public/data/career.full.json

# 4. Verify import
psql $DIRECT_DATABASE_URL -c "SELECT dataset, COUNT(*) FROM scientists GROUP BY dataset;"
# Expected: singleyr ~249k, career ~244k
```

---

## 4. Import New Dataset Versions (Drop-in Replacement)

### Replace existing dataset (atomic, zero downtime for other datasets)

```bash
# Update singleyr to v10
npm run import:neon:replace -- --dataset singleyr --file public/data/v10-singleyr.full.json

# Update career to new version
npm run import:neon:replace -- --dataset career --file public/data/v10-career.full.json
```

### Add new dataset alongside existing

```bash
# Add v10 without removing v9
npm run import:neon -- --dataset v10-singleyr --file public/data/v10-singleyr.full.json

# Query via: ?dataset=v10-singleyr
```

See `docs/adding-new-dataset.md` for the full step-by-step guide.

---

## 5. Deploy to Vercel

```bash
git add .
git commit -m "feat: Neon Postgres migration"
git push origin main
```

Vercel will:
1. Build with new `lib/data-server.ts` (SQL-backed)
2. Connect to Neon via `DATABASE_URL`
3. Serve all API routes from database
4. Cache `/api/scientists*` responses at the edge (CDN)

---

## 6. Verify Production

| Endpoint | Test |
|----------|------|
| `/` | Dashboard loads (uses index JSON, works without DB) |
| `/api/scientists?dataset=singleyr` | Returns paginated scientists |
| `/api/scientists?dataset=career&search=mit` | Search works |
| `/api/scientists/1?dataset=singleyr` | Single scientist by dense ID |
| `/api/scientists/export?dataset=career` | CSV download (streamed) |
| `/scientists/123?dataset=singleyr` | Detail page SSR |

---

## 7. Cost Monitoring (Neon Free Tier)

| Resource | Free Tier Limit | Typical Usage (2 datasets) |
|----------|-----------------|---------------------------|
| Storage | 1 GB | ~350 MB |
| Compute hours | 100 CU-hrs/mo | ~50 hrs/mo (reduced by CDN cache) |
| Egress | 5 GB / project / mo | Minimal (CDN absorbs repeat traffic) |
| Connections | Pooled, max 1 per lambda | 1 per serverless function |

**No charges** unless you exceed limits. Neon emails at 80% usage.

---

## 8. Troubleshooting

### "Connection refused" / "Database not found"
- Verify `DATABASE_URL` uses **pooled** string (`-pooler` in host) for Vercel
- Use `DIRECT_DATABASE_URL` (no `-pooler`) for local psql/imports
- Check Neon dashboard → project is **Active** (not suspended)
- Free tier suspends after 5 min inactivity; first query wakes it (~300-500ms)

### Slow first request after deploy
- Neon free tier cold start: ~300-500ms wake from suspend
- Subsequent requests: ~50-100ms
- CDN cache (`s-maxage=86400`) reduces wake frequency for repeat requests

### Import fails or is slow
- Use `--replace` to clear a dataset before re-importing
- Reduce `--batch-size` (e.g., `--batch-size 1000`) if timing out
- Default batch size is 2000 (48,000 params, under Postgres 65,535 limit)

### "duplicate key value violates unique constraint"
- Use `--replace` to delete existing rows for the dataset first

### CSV export hangs or times out
- Export streams via server-side SQL cursor (1000-row batches)
- Max duration is 60s (Vercel Hobby cap); large exports may need pagination

### Function bundle too large
- Ensure `.full.json` files are **not committed** (`.gitignore` lines 50-51)
- `npm run build` should show function sizes < 5 MB

### CDN staleness after re-import
- API responses are cached for 24 hours (s-maxage=86400)
- After re-importing data, redeploy or wait for TTL expiry

---

## 9. Schema Changes (Future)

For new columns in future datasets:

```sql
-- Add column to existing table
ALTER TABLE scientists ADD COLUMN new_field TEXT;
```

Secondary fields not used in filters/sorts automatically go into `details JSONB`.
If you need to sort on a new detail field, add it to `DETAIL_NUMERIC_SORT_FIELDS`
or `DETAIL_TEXT_SORT_FIELDS` in `lib/scientist-db.ts`.

For complex migrations, consider adding Drizzle ORM later.

---

## 10. Rollback Plan

If Neon has issues:

1. **Revert code** to pre-Neon commit (has JSON file reading)
2. **Commit `.full.json` files temporarily** (they're gitignored)
3. **Deploy** — works on Vercel Pro (250 MB bundle limit) or local only

> **Note:** Hobby plan cannot run 255 MB JSON.parse (memory limit). Rollback only works locally or on Pro.

---

## Quick Reference Commands

```bash
# Local dev
npm run dev

# Build check
npm run build

# Import scripts
npm run import:neon -- --dataset singleyr --file public/data/singleyr.full.json
npm run import:neon:replace -- --dataset career --file public/data/new-career.full.json

# Direct psql
psql $DIRECT_DATABASE_URL -c "SELECT dataset, COUNT(*) FROM scientists GROUP BY dataset;"
psql $DIRECT_DATABASE_URL -c "SELECT * FROM scientists WHERE dataset='singleyr' LIMIT 5;"

# Neon CLI (optional)
npm i -g @neondatabase/neonctl
neonctl branches list --project-id <id>
```
