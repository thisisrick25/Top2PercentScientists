import { cache } from 'react';
import { pool, query, queryOne, queryCount } from '@/lib/db';
import { getScientistSortExpression, mapDatabaseRow } from '@/lib/scientist-db';
import type { ScientistDatabaseRow } from '@/lib/scientist-db';
import { Scientist } from '@/types';
import fs from 'fs';
import path from 'path';

export type Dataset = 'singleyr' | 'career';

export interface QueryParams {
  dataset: Dataset;
  search?: string;
  field?: string;
  country?: string;
  subfield?: string;
  subfield2?: string;
  firstYear?: number;
  sortBy?: string;
  sortOrder: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export interface DatasetMeta {
  totalScientists: number;
  year: number;
  datasetType: string;
  processedAt: string;
}

const metaCaches = new Map<Dataset, Promise<DatasetMeta>>();

type ScientistFilterParams = Omit<QueryParams, 'page' | 'pageSize'>;

function buildWhereClause(params: ScientistFilterParams): { clause: string; values: (string | number)[] } {
  const conditions = ['dataset = $1'];
  const values: (string | number)[] = [params.dataset];
  let paramIndex = 2;

  if (params.search) {
    conditions.push(`(name ILIKE $${paramIndex} OR institution ILIKE $${paramIndex})`);
    values.push(`%${params.search}%`);
    paramIndex++;
  }
  if (params.field) {
    conditions.push(`field = $${paramIndex}`);
    values.push(params.field);
    paramIndex++;
  }
  if (params.country) {
    conditions.push(`country = $${paramIndex}`);
    values.push(params.country);
    paramIndex++;
  }
  if (params.subfield) {
    conditions.push(`subfield = $${paramIndex}`);
    values.push(params.subfield);
    paramIndex++;
  }
  if (params.subfield2) {
    conditions.push(`"sm-subfield-2" = $${paramIndex}`);
    values.push(params.subfield2);
    paramIndex++;
  }
  if (params.firstYear) {
    conditions.push(`first_year >= $${paramIndex}`);
    values.push(params.firstYear);
    paramIndex++;
  }

  return { clause: conditions.join(' AND '), values };
}

function buildOrderClause(params: ScientistFilterParams): string {
  const direction = params.sortOrder === 'desc' ? 'DESC' : 'ASC';
  // id tiebreaker keeps pagination deterministic when the sort column has ties (rank does).
  return `${getScientistSortExpression(params.sortBy)} ${direction}, id ${direction}`;
}

export async function queryScientists(params: QueryParams) {
  const { clause, values } = buildWhereClause(params);
  const order = buildOrderClause(params);
  const offset = params.page * params.pageSize;

  const dataSql = `
    SELECT * FROM scientists
    WHERE ${clause}
    ORDER BY ${order}
    LIMIT $${values.length + 1} OFFSET $${values.length + 2}
  `;
  const countSql = `SELECT COUNT(*) as count FROM scientists WHERE ${clause}`;

  const [rows, total] = await Promise.all([
    query<ScientistDatabaseRow>(dataSql, [...values, params.pageSize, offset]),
    queryCount(countSql, values),
  ]);

  return {
    rows: rows.map(mapDatabaseRow),
    total,
    page: params.page,
    pageSize: params.pageSize,
  };
}

// Request-scoped dedup: the profile page calls getScientist from
// generateMetadata(), the page body, and the streamed profile component.
// React cache() collapses those into one SQL query per request.
export const getScientist = cache(async function getScientist(
  id: number,
  dataset: Dataset,
): Promise<Scientist | null> {
  const row = await queryOne<ScientistDatabaseRow>(
    'SELECT * FROM scientists WHERE id = $1 AND dataset = $2',
    [id, dataset],
  );
  return row ? mapDatabaseRow(row) : null;
});

export function getDatasetMeta(dataset: Dataset): Promise<DatasetMeta> {
  let cached = metaCaches.get(dataset);
  if (!cached) {
    console.log(`[data-server] cold load: reading ${dataset}.json index metadata...`);
    cached = (async () => {
      const file = path.join(process.cwd(), 'public', 'data', `${dataset}.json`);
      const raw = await fs.promises.readFile(file, 'utf8');
      const index = JSON.parse(raw) as { metadata: DatasetMeta };
      return index.metadata;
    })();
    metaCaches.set(dataset, cached);
  }
  return cached;
}

/**
 * Streams the full filtered result set in bounded batches using a server-side
 * SQL cursor, so the CSV export never buffers 250k rows in function memory.
 */
export async function* iterateScientists(
  params: Omit<QueryParams, 'page' | 'pageSize'>,
  batchSize = 1000,
): AsyncGenerator<Scientist[]> {
  const { clause, values } = buildWhereClause(params);
  const sql = `SELECT * FROM scientists WHERE ${clause} ORDER BY ${buildOrderClause(params)}`;

  const client = await pool.connect();
  try {
    await client.query('BEGIN READ ONLY');
    await client.query(`DECLARE scientist_export NO SCROLL CURSOR FOR ${sql}`, values);

    for (;;) {
      const result = await client.query<ScientistDatabaseRow>(
        `FETCH FORWARD ${batchSize} FROM scientist_export`,
      );
      if (result.rows.length === 0) break;
      yield result.rows.map(mapDatabaseRow);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export function resolveDataset(value: string | null): Dataset {
  return value === 'career' ? 'career' : 'singleyr';
}
