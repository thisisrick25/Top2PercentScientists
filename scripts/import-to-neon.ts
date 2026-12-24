#!/usr/bin/env tsx

import { Pool } from 'pg';
import { readFileSync } from 'fs';
import path from 'path';
import { buildScientistInsert, toDatabaseRow } from '../lib/scientist-db';
import type { Scientist } from '../types';

interface ImportOptions {
  dataset: string;
  file: string;
  replace: boolean;
  batchSize: number;
}

const DEFAULT_BATCH_SIZE = 2000;
const MAX_BATCH_SIZE = 2000; // 2000 rows x 24 params = 48000 stays under Postgres's 65535-parameter limit.

function parseArgs(): ImportOptions {
  const args = process.argv.slice(2);
  const options: ImportOptions = {
    dataset: '',
    file: '',
    replace: false,
    batchSize: DEFAULT_BATCH_SIZE,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--dataset':
        options.dataset = args[++i];
        break;
      case '--file':
        options.file = args[++i];
        break;
      case '--replace':
        options.replace = true;
        break;
      case '--batch-size':
        options.batchSize = parseInt(args[++i], 10);
        break;
      case '--help':
        console.log(`
Usage: tsx scripts/import-to-neon.ts --dataset <name> --file <path> [--replace] [--batch-size <n>]

Options:
  --dataset <name>      Dataset name (e.g., singleyr, career, v10-singleyr)
  --file <path>         Path to .full.json file
  --replace             Delete existing data for this dataset before import
  --batch-size <n>      Rows per batch (default: ${DEFAULT_BATCH_SIZE}, max: ${MAX_BATCH_SIZE})
  --help                Show this help
`);
        process.exit(0);
    }
  }

  if (!options.dataset || !options.file) {
    console.error('Error: --dataset and --file are required');
    process.exit(1);
  }

  if (!Number.isFinite(options.batchSize) || options.batchSize < 1) {
    console.error('Error: --batch-size must be a positive integer');
    process.exit(1);
  }

  options.batchSize = Math.min(options.batchSize, MAX_BATCH_SIZE);
  return options;
}

function loadScientists(file: string): Scientist[] {
  const resolved = path.resolve(file);
  const raw = readFileSync(resolved, 'utf8');
  const parsed = JSON.parse(raw) as { scientists?: Scientist[] } | Scientist[];
  const scientists = Array.isArray(parsed) ? parsed : parsed.scientists;

  if (!Array.isArray(scientists) || scientists.length === 0) {
    throw new Error(`No scientists array found in ${resolved}`);
  }
  return scientists;
}

async function main() {
  const options = parseArgs();
  const databaseUrl = process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.error('Error: DATABASE_URL environment variable not set (add it to .env.local)');
    process.exit(1);
  }

  console.log(`Importing dataset: ${options.dataset}`);
  console.log(`Source file: ${options.file}`);
  console.log(`Replace mode: ${options.replace}`);
  console.log(`Batch size: ${options.batchSize}`);

  const scientists = loadScientists(options.file);
  console.log(`Total scientists to import: ${scientists.length}`);

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 30000,
  });

  const client = await pool.connect();

  try {
    // --replace is its own short transaction so subsequent batches are independent.
    if (options.replace) {
      await client.query('BEGIN');
      const deleted = await client.query('DELETE FROM scientists WHERE dataset = $1', [
        options.dataset,
      ]);
      await client.query('COMMIT');
      console.log(`Deleted ${deleted.rowCount} existing rows for dataset "${options.dataset}"`);
    }

    let imported = 0;
    for (let start = 0; start < scientists.length; start += options.batchSize) {
      const batch = scientists
        .slice(start, start + options.batchSize)
        .map((scientist, index) => toDatabaseRow(scientist, options.dataset, start + index + 1));

      const statement = buildScientistInsert(batch);

      // Commit per batch so Neon's transaction log doesn't balloon on a single
      // multi-hundred-thousand-row import. A failed batch is rolled back only
      // for that batch; earlier batches remain committed.
      await client.query('BEGIN');
      try {
        await client.query(statement.text, statement.values as unknown[]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }

      imported += batch.length;
      if (imported % (options.batchSize * 10) === 0 || imported === scientists.length) {
        console.log(`  Imported ${imported}/${scientists.length} rows...`);
      }
    }

    console.log(`Import complete: ${imported} rows inserted for dataset "${options.dataset}"`);
  } catch (error) {
    console.error('Import failed:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
