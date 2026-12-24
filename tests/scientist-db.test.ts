import { test, assert } from 'node:test';
import {
  toDatabaseRow,
  mapDatabaseRow,
  getScientistSortExpression,
  buildScientistInsert,
  CORE_SCIENTIST_KEYS,
  DETAIL_NUMERIC_SORT_FIELDS,
  DETAIL_TEXT_SORT_FIELDS,
} from '../lib/scientist-db';
import type { Scientist } from '../types';

const sampleScientist: Scientist = {
  id: 1,
  rank: 1,
  rankNs: 2,
  name: 'Wang, Zhong Lin',
  institution: 'Chinese Academy of Sciences',
  country: 'China',
  field: 'Materials Science',
  subfield: 'Nanotechnology',
  citations: 100000,
  hIndex: 150,
  hmIndex: 120.5,
  compositeScore: 95.5,
  papers: 500,
  firstYear: 1990,
  lastYear: 2025,
  selfCitationPct: 5.0,
  distinctCitingPapers: 80000,
  citationRatio: 1.25,
  rankInSubfield: 3,
  rankInSubfieldNs: 4,
  cosmoScore: 92.0,
  nps: 10,
  ncs: 20,
  "sm-subfield-2": 'Subfield B',
  "sm-field": 'Field X',
  top_cntry_career: 'USA',
  cntry_10pct: 'Yes',
  citationsNs: 95000,
  rankInSubfield2: 5,
};

test('database rows keep filter and sort fields typed and retain secondary fields in details', () => {
  const row = toDatabaseRow(sampleScientist, 'singleyr', 1);

  assert.strictEqual(row.id, 1);
  assert.strictEqual(row.dataset, 'singleyr');
  assert.strictEqual(row.rank, 1);
  assert.strictEqual(row.name, 'Wang, Zhong Lin');
  assert.strictEqual(row.citations, 100000);

  // Secondary fields packed into details
  assert.strictEqual(row.details.nps, 10);
  assert.strictEqual(row.details.ncs, 20);
  assert.strictEqual(row.details["sm-field"], 'Field X');
  assert.strictEqual(row.details.top_cntry_career, 'USA');

  // Core keys are all accounted for
  assert.ok(CORE_SCIENTIST_KEYS.has('rank'));
  assert.ok(CORE_SCIENTIST_KEYS.has('name'));
  assert.ok(CORE_SCIENTIST_KEYS.has('citations'));
  assert.ok(!CORE_SCIENTIST_KEYS.has('nps'));
  assert.ok(!CORE_SCIENTIST_KEYS.has("sm-field"));
});

test('database mapping round-trips the public Scientist JSON shape and numeric values', () => {
  const row = toDatabaseRow(sampleScientist, 'career', 42);
  const mapped = mapDatabaseRow(row);

  assert.strictEqual(mapped.id, 42);
  assert.strictEqual(mapped.rank, 1);
  assert.strictEqual(mapped.name, 'Wang, Zhong Lin');
  assert.strictEqual(mapped.citations, 100000);
  assert.strictEqual(mapped.hmIndex, 120.5);
  assert.strictEqual(mapped.compositeScore, 95.5);
  assert.strictEqual(mapped.nps, 10);
  assert.strictEqual(mapped["sm-field"], 'Field X');
  assert.strictEqual(mapped.top_cntry_career, 'USA');
});

test('batched inserts use deterministic ids, bounded parameters, and JSONB details', () => {
  const rows = [
    toDatabaseRow(sampleScientist, 'singleyr', 1),
    toDatabaseRow({ ...sampleScientist, rank: 2 }, 'singleyr', 2),
  ];

  const { text, values } = buildScientistInsert(rows);

  // 24 params per row (23 typed + 1 jsonb details)
  assert.strictEqual(values.length, 48);
  assert.ok(text.includes('INSERT INTO scientists'));
  assert.ok(text.includes('$1::jsonb') || text.includes('VALUES'));

  // Deterministic IDs
  assert.strictEqual(values[0], 1);
  assert.strictEqual(values[24], 2);
});

test('buildScientistInsert throws on empty rows', () => {
  let threw = false;
  try {
    buildScientistInsert([]);
  } catch {
    threw = true;
  }
  assert.ok(threw, 'should throw on empty rows');
});

test('sort fields are allowlisted and secondary numeric sorts read JSONB safely', () => {
  assert.strictEqual(getScientistSortExpression('rank'), 'rank');
  assert.strictEqual(getScientistSortExpression('citations'), 'citations');
  assert.strictEqual(getScientistSortExpression('name'), 'name');
  assert.strictEqual(getScientistSortExpression('nps'), "NULLIF(details ->> 'nps', '')::numeric");
  assert.strictEqual(
    getScientistSortExpression('citationRatio'),
    "NULLIF(details ->> 'citationRatio', '')::numeric",
  );
  assert.strictEqual(
    getScientistSortExpression('sm-field'),
    "details ->> 'sm-field'",
  );
  assert.strictEqual(
    getScientistSortExpression('top_cntry_career'),
    "details ->> 'top_cntry_career'",
  );

  // Unknown/injection falls back to 'rank'
  assert.strictEqual(getScientistSortExpression("rank; DROP TABLE scientists"), 'rank');
  assert.strictEqual(getScientistSortExpression(''), 'rank');
  assert.strictEqual(getScientistSortExpression(undefined as unknown as string), 'rank');
});

test('DETAIL_NUMERIC_SORT_FIELDS contains expected secondary numeric fields', () => {
  assert.ok(DETAIL_NUMERIC_SORT_FIELDS.has('nps'));
  assert.ok(DETAIL_NUMERIC_SORT_FIELDS.has('cpsf'));
  assert.ok(DETAIL_NUMERIC_SORT_FIELDS.has('rankInSubfield2'));
  assert.ok(!DETAIL_NUMERIC_SORT_FIELDS.has('rank'));
  assert.ok(!DETAIL_NUMERIC_SORT_FIELDS.has('name'));
});

test('DETAIL_TEXT_SORT_FIELDS contains expected secondary text fields', () => {
  assert.ok(DETAIL_TEXT_SORT_FIELDS.has('sm-field'));
  assert.ok(DETAIL_TEXT_SORT_FIELDS.has('top_cntry_career'));
  assert.ok(DETAIL_TEXT_SORT_FIELDS.has('cntry_10pct'));
  assert.ok(!DETAIL_TEXT_SORT_FIELDS.has('name'));
});

test('mapDatabaseRow handles null and undefined gracefully', () => {
  const row: any = {
    id: 99,
    dataset: 'singleyr',
    rank: 5,
    rank_ns: null,
    name: 'Test, Person',
    institution: null,
    country: null,
    field: null,
    subfield: null,
    "sm-subfield-2": null,
    citations: null,
    h_index: null,
    hm_index: null,
    composite_score: null,
    papers: null,
    first_year: null,
    last_year: null,
    self_citation_pct: null,
    distinct_citing_papers: null,
    citation_ratio: null,
    rank_in_subfield: null,
    rank_in_subfield_ns: null,
    cosmo_score: null,
    details: {},
  };

  const mapped = mapDatabaseRow(row);
  assert.strictEqual(mapped.id, 99);
  assert.strictEqual(mapped.rank, 5);
  assert.strictEqual(mapped.name, 'Test, Person');
  assert.strictEqual(mapped.institution, undefined);
  assert.strictEqual(mapped.citations, 0);
  assert.strictEqual(mapped.hIndex, 0);
  assert.strictEqual(mapped.nps, undefined);
});

test('mapDatabaseRow coerces pg string returns for numeric columns', () => {
  const row: any = {
    id: 1,
    dataset: 'singleyr',
    rank: '1',
    rank_ns: '2',
    name: 'Test, Person',
    institution: 'Inst',
    country: 'US',
    field: 'Field',
    subfield: 'Sub',
    "sm-subfield-2": 'Sub2',
    citations: '100',
    h_index: '10',
    hm_index: '10.5',
    composite_score: '90.5',
    papers: '50',
    first_year: '1990',
    last_year: '2025',
    self_citation_pct: '5',
    distinct_citing_papers: '80',
    citation_ratio: '1.25',
    rank_in_subfield: '3',
    rank_in_subfield_ns: '4',
    cosmo_score: '88',
    details: {},
  };

  const mapped = mapDatabaseRow(row);
  assert.strictEqual(mapped.rank, 1);
  assert.strictEqual(mapped.citations, 100);
  assert.strictEqual(mapped.hmIndex, 10.5);
  assert.strictEqual(mapped.compositeScore, 90.5);
  assert.strictEqual(mapped.rankNs, 2);
});
