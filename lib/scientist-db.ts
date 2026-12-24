import type { Scientist } from '@/types';

export interface ScientistDatabaseRow {
  id: number;
  dataset: string;
  rank: number;
  rank_ns: number | null;
  name: string;
  institution: string | null;
  country: string | null;
  field: string | null;
  subfield: string | null;
  "sm-subfield-2": string | null;
  citations: number | null;
  h_index: number | null;
  hm_index: number | null;
  composite_score: number | null;
  papers: number | null;
  first_year: number | null;
  last_year: number | null;
  self_citation_pct: number | null;
  distinct_citing_papers: number | null;
  citation_ratio: number | null;
  rank_in_subfield: number | null;
  rank_in_subfield_ns: number | null;
  cosmo_score: number | null;
  details: Record<string, unknown>;
}

/** Core scientist fields stored as typed columns. Everything else goes into `details` JSONB. */
export const CORE_SCIENTIST_KEYS = new Set([
  'id',
  'dataset',
  'rank',
  'rankNs',
  'name',
  'institution',
  'country',
  'field',
  'subfield',
  'sm-subfield-2',
  'citations',
  'hIndex',
  'hmIndex',
  'compositeScore',
  'papers',
  'firstYear',
  'lastYear',
  'selfCitationPct',
  'distinctCitingPapers',
  'citationRatio',
  'rankInSubfield',
  'rankInSubfieldNs',
  'cosmoScore',
]);

/** Numeric sort fields that live in `details` JSONB. */
export const DETAIL_NUMERIC_SORT_FIELDS = new Set([
  'nps',
  'ncs',
  'cpsf',
  'ncsf',
  'npsfl',
  'ncsfl',
  'npciting',
  'cprat',
  'np6025_cited2525',
  'np6025_rw',
  'nc2525_to_rw',
  'nc2525_rw',
  'sm-subfield-1-frac',
  'sm-subfield-2-frac',
  'sm-field-frac',
  'rank sm-subfield-1',
  'rank sm-subfield-1 (ns)',
  'sm-subfield-1 count',
  'top_cntry_share',
  'cntry_cov',
  'citationsNs',
  'hIndexNs',
  'hmIndexNs',
  'npsNs',
  'ncsNs',
  'cpsfNs',
  'ncsfNs',
  'npsflNs',
  'ncsflNs',
  'compositeScoreNs',
  'npcitingNs',
  'cpratNs',
  'rankInSubfield2',
  'rankInSubfield2Ns',
]);

/** Text sort fields that live in `details` JSONB. */
export const DETAIL_TEXT_SORT_FIELDS = new Set([
  'sm-field',
  'top_cntry_career',
  'cntry_10pct',
]);

/** Allowed DB sort column expressions mapped from frontend sortBy keys (camelCase). */
export const CORE_SORT_COLUMNS: Record<string, string> = {
  rank: 'rank',
  rankNs: 'rank_ns',
  name: 'name',
  institution: 'institution',
  country: 'country',
  field: 'field',
  subfield: 'subfield',
  "sm-subfield-2": '"sm-subfield-2"',
  citations: 'citations',
  hIndex: 'h_index',
  hmIndex: 'hm_index',
  compositeScore: 'composite_score',
  papers: 'papers',
  firstYear: 'first_year',
  lastYear: 'last_year',
  selfCitationPct: 'self_citation_pct',
  distinctCitingPapers: 'distinct_citing_papers',
  citationRatio: 'citation_ratio',
  rankInSubfield: 'rank_in_subfield',
  rankInSubfieldNs: 'rank_in_subfield_ns',
  cosmoScore: 'cosmo_score',
};

/**
 * Converts a public Scientist object into a database row for insertion.
 * Core fields are extracted into typed columns; remaining fields are packed
 * into `details` JSONB (undefined/null values are dropped).
 */
export function toDatabaseRow(
  scientist: Scientist,
  dataset: string,
  id: number,
): ScientistDatabaseRow {
  const details: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(scientist as unknown as Record<string, unknown>)) {
    if (key === 'id' || key === 'dataset') continue;
    if (CORE_SCIENTIST_KEYS.has(key)) continue;
    if (value === undefined || value === null) continue;
    details[key] = value;
  }

  const camelToSnake = (key: string): string =>
    key.replace(/([A-Z])/g, '_$1').toLowerCase();

  return {
    id,
    dataset,
    rank: scientist.rank,
    rank_ns: scientist.rankNs ?? null,
    name: scientist.name,
    institution: scientist.institution ?? null,
    country: scientist.country ?? null,
    field: scientist.field ?? null,
    subfield: scientist.subfield ?? null,
    "sm-subfield-2": scientist["sm-subfield-2"] ?? null,
    citations: scientist.citations ?? null,
    h_index: scientist.hIndex ?? null,
    hm_index: scientist.hmIndex ?? null,
    composite_score: scientist.compositeScore ?? null,
    papers: scientist.papers ?? null,
    first_year: scientist.firstYear ?? null,
    last_year: scientist.lastYear ?? null,
    self_citation_pct: scientist.selfCitationPct ?? null,
    distinct_citing_papers: scientist.distinctCitingPapers ?? null,
    citation_ratio: scientist.citationRatio ?? null,
    rank_in_subfield: scientist.rankInSubfield ?? null,
    rank_in_subfield_ns: scientist.rankInSubfieldNs ?? null,
    cosmo_score: scientist.cosmoScore ?? null,
    details,
  };
}

/**
 * Maps a database row back to a public Scientist object.
 * Accepts string|number values (pg returns NUMERIC as strings).
 * Details are spread first, then core typed columns win on conflict.
 * Numeric fields are coerced; null → 0 for required fields, undefined for optional.
 */
export function mapDatabaseRow(row: any): Scientist {
  const coerceNum = (v: any, def: number): number => {
    if (v === null || v === undefined || v === '') return def;
    return typeof v === 'string' ? parseFloat(v) : v;
  };

  const coerceOpt = (v: any): number | undefined => {
    if (v === null || v === undefined || v === '') return undefined;
    return typeof v === 'string' ? parseFloat(v) : v;
  };

  const optStr = (v: any): string | undefined =>
    v === null || v === undefined ? undefined : String(v);

  const details = row.details ?? {};

  return {
    id: row.id,
    rank: coerceNum(row.rank, 0),
    rankNs: coerceOpt(row.rank_ns),
    name: row.name,
    institution: optStr(row.institution) ?? details.institution,
    country: optStr(row.country) ?? details.country,
    field: optStr(row.field) ?? details.field,
    subfield: optStr(row.subfield) ?? details.subfield,
    citations: coerceNum(row.citations, 0),
    hIndex: coerceNum(row.h_index, 0),
    hmIndex: coerceNum(row.hm_index, 0),
    compositeScore: coerceNum(row.composite_score, 0),
    papers: coerceNum(row.papers, 0),
    firstYear: coerceNum(row.first_year, 0),
    lastYear: coerceNum(row.last_year, 0),
    selfCitationPct: coerceNum(row.self_citation_pct, 0),
    distinctCitingPapers: coerceNum(row.distinct_citing_papers, 0),
    citationRatio: coerceNum(row.citation_ratio, 0),
    rankInSubfield: coerceNum(row.rank_in_subfield, 0),
    rankInSubfieldNs: coerceNum(row.rank_in_subfield_ns, 0),
    cosmoScore: coerceNum(row.cosmo_score, 0),
    ...details,
    nps: coerceOpt(details.nps ?? row.nps),
    ncs: coerceOpt(details.ncs ?? row.ncs),
    cpsf: coerceOpt(details.cpsf ?? row.cpsf),
    ncsf: coerceOpt(details.ncsf ?? row.ncsf),
    npsfl: coerceOpt(details.npsfl ?? row.npsfl),
    ncsfl: coerceOpt(details.ncsfl ?? row.ncsfl),
    npciting: coerceOpt(details.npciting ?? row.npciting),
    cprat: coerceOpt(details.cprat ?? row.cprat),
    np6025_cited2525: coerceOpt(details.np6025_cited2525 ?? row.np6025_cited2525),
    np6025_rw: coerceOpt(details.np6025_rw ?? row.np6025_rw),
    nc2525_to_rw: coerceOpt(details.nc2525_to_rw ?? row.nc2525_to_rw),
    nc2525_rw: coerceOpt(details.nc2525_rw ?? row.nc2525_rw),
    "sm-subfield-1-frac": coerceOpt(details["sm-subfield-1-frac"]),
    "sm-subfield-2": optStr(details["sm-subfield-2"] ?? row["sm-subfield-2"]),
    "sm-subfield-2-frac": coerceOpt(details["sm-subfield-2-frac"]),
    "sm-field": optStr(details["sm-field"]),
    "sm-field-frac": coerceOpt(details["sm-field-frac"]),
    "rank sm-subfield-1": coerceOpt(details["rank sm-subfield-1"]),
    "rank sm-subfield-1 (ns)": coerceOpt(details["rank sm-subfield-1 (ns)"]),
    "sm-subfield-1 count": coerceOpt(details["sm-subfield-1 count"]),
    top_cntry_career: optStr(details.top_cntry_career),
    top_cntry_share: coerceOpt(details.top_cntry_share),
    cntry_10pct: optStr(details.cntry_10pct),
    cntry_cov: coerceOpt(details.cntry_cov),
    citationsNs: coerceOpt(details.citationsNs ?? row.citations_ns),
    hIndexNs: coerceOpt(details.hIndexNs ?? row.h_index_ns),
    hmIndexNs: coerceOpt(details.hmIndexNs ?? row.hm_index_ns),
    npsNs: coerceOpt(details.npsNs ?? row.nps_ns),
    ncsNs: coerceOpt(details.ncsNs ?? row.ncs_ns),
    cpsfNs: coerceOpt(details.cpsfNs ?? row.cpsf_ns),
    ncsfNs: coerceOpt(details.ncsfNs ?? row.ncsf_ns),
    npsflNs: coerceOpt(details.npsflNs ?? row.npsfl_ns),
    ncsflNs: coerceOpt(details.ncsflNs ?? row.ncsfl_ns),
    compositeScoreNs: coerceOpt(details.compositeScoreNs ?? row.composite_score_ns),
    npcitingNs: coerceOpt(details.npcitingNs ?? row.npciting_ns),
    cpratNs: coerceOpt(details.cpratNs ?? row.cprat_ns),
    rankInSubfield2: coerceOpt(details.rankInSubfield2 ?? row.rank_in_subfield2),
    rankInSubfield2Ns: coerceOpt(details.rankInSubfield2Ns ?? row.rank_in_subfield2_ns),
  };
}

/**
 * Returns a safe SQL sort expression for a given frontend sortBy key.
 * Core columns are whitelisted. Detail numeric/text fields reference JSONB.
 * Unknown or injection-prone keys fall back to 'rank'.
 */
export function getScientistSortExpression(sortBy?: string): string {
  const key = sortBy || 'rank';

  if (CORE_SORT_COLUMNS[key]) {
    return CORE_SORT_COLUMNS[key];
  }

  if (DETAIL_NUMERIC_SORT_FIELDS.has(key)) {
    return `NULLIF(details ->> '${key}', '')::numeric`;
  }

  if (DETAIL_TEXT_SORT_FIELDS.has(key)) {
    return `details ->> '${key}'`;
  }

  return 'rank';
}

/**
 * Builds a multi-row INSERT statement for scientist database rows.
 * Uses $N::jsonb for the details column. Throws if rows is empty.
 * Each row uses 24 parameters (23 typed + 1 jsonb).
 */
export function buildScientistInsert(rows: ScientistDatabaseRow[]): {
  text: string;
  values: unknown[];
} {
  if (rows.length === 0) {
    throw new Error('buildScientistInsert: at least one row required');
  }

  const colList = [
    'id',
    'dataset',
    'rank',
    'rank_ns',
    'name',
    'institution',
    'country',
    'field',
    'subfield',
    '"sm-subfield-2"',
    'citations',
    'h_index',
    'hm_index',
    'composite_score',
    'papers',
    'first_year',
    'last_year',
    'self_citation_pct',
    'distinct_citing_papers',
    'citation_ratio',
    'rank_in_subfield',
    'rank_in_subfield_ns',
    'cosmo_score',
    'details',
  ];

  const values: unknown[] = [];
  const valueGroups: string[] = [];

  for (const row of rows) {
    const groupStart = values.length + 1;
    const groupPlaceholders: string[] = [];

    for (let i = 0; i < colList.length; i++) {
      groupPlaceholders.push(`$${groupStart + i}`);
    }

    valueGroups.push(`(${groupPlaceholders.join(', ')})`);

    values.push(
      row.id,
      row.dataset,
      row.rank,
      row.rank_ns,
      row.name,
      row.institution,
      row.country,
      row.field,
      row.subfield,
      row["sm-subfield-2"],
      row.citations,
      row.h_index,
      row.hm_index,
      row.composite_score,
      row.papers,
      row.first_year,
      row.last_year,
      row.self_citation_pct,
      row.distinct_citing_papers,
      row.citation_ratio,
      row.rank_in_subfield,
      row.rank_in_subfield_ns,
      row.cosmo_score,
      JSON.stringify(row.details),
    );
  }

  return {
    text: `INSERT INTO scientists (${colList.join(', ')}) VALUES ${valueGroups.join(', ')}`,
    values,
  };
}
