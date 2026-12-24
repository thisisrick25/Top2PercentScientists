import { test } from 'node:test';
import assert from 'node:assert';
import {
  CSV_COLUMNS,
  scientistCsvHeader,
  scientistCsvChunk,
} from '../lib/scientist-export';

test('CSV export keeps the existing 17-column header', () => {
  const header = scientistCsvHeader();

  assert.ok(header.startsWith('rank,name,institution,country,field,subfield,'));
  assert.ok(header.includes('citations,hIndex,hmIndex,compositeScore,'));
  assert.ok(header.includes('papers,firstYear,lastYear,'));
  assert.ok(header.includes('selfCitationPct,citationRatio,rankNs'));

  // 17 columns + CRLF
  const columns = header.trimEnd().split(',');
  assert.strictEqual(columns.length, 17);
  assert.ok(header.endsWith('\r\n'));
});

test('CSV chunks escape commas, quotes, and newlines without buffering other rows', () => {
  const rows = [
    {
      rank: 1,
      name: 'Smith, John',
      institution: 'Univ "X"',
      country: 'USA',
      field: 'Physics',
      subfield: 'Quantum',
      "sm-subfield-2": 'Sub',
      citations: 100,
      hIndex: 10,
      hmIndex: 9.5,
      compositeScore: 85,
      papers: 50,
      firstYear: 1990,
      lastYear: 2025,
      selfCitationPct: 5,
      citationRatio: 1.25,
      rankNs: 2,
    },
    {
      rank: 2,
      name: 'Line\nBreak',
      institution: 'Normal',
      country: 'UK',
      field: 'Chem',
      subfield: 'Organic',
      "sm-subfield-2": '',
      citations: 50,
      hIndex: 5,
      hmIndex: 4.5,
      compositeScore: 70,
      papers: 30,
      firstYear: 1995,
      lastYear: 2024,
      selfCitationPct: 3,
      citationRatio: 1.1,
      rankNs: 1,
    },
  ];

  const chunk = scientistCsvChunk(rows);
  const lines = chunk.split('\r\n').filter((l) => l.length > 0);

  assert.strictEqual(lines.length, 2);

  // First row: name has comma, institution has quotes
  assert.ok(lines[0].includes('"Smith, John"'));
  assert.ok(lines[0].includes('"Univ ""X"""'));

  // Second row: name has newline
  assert.ok(lines[1].includes('"Line\nBreak"'));
});

test('scientistCsvChunk handles empty array', () => {
  const chunk = scientistCsvChunk([]);
  assert.strictEqual(chunk, '');
});

test('CSV_COLUMNS has exactly 17 entries', () => {
  assert.strictEqual(CSV_COLUMNS.length, 17);

  const names = CSV_COLUMNS.map(([n]) => n);
  assert.ok(names.includes('rank'));
  assert.ok(names.includes('name'));
  assert.ok(names.includes('institution'));
  assert.ok(names.includes('citations'));
  assert.ok(names.includes('rankNs'));
});
