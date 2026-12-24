export const CSV_COLUMNS: [string, (s: Record<string, unknown>) => string | number][] = [
  ['rank', (s) => Number(s.rank ?? 0)],
  ['name', (s) => String(s.name ?? '')],
  ['institution', (s) => String(s.institution ?? '')],
  ['country', (s) => String(s.country ?? '')],
  ['field', (s) => String(s.field ?? '')],
  ['subfield', (s) => String(s.subfield ?? '')],
  ['subfield2', (s) => String(s["sm-subfield-2"] ?? '')],
  ['citations', (s) => Number(s.citations ?? 0)],
  ['hIndex', (s) => Number(s.hIndex ?? 0)],
  ['hmIndex', (s) => Number(s.hmIndex ?? 0)],
  ['compositeScore', (s) => Number(s.compositeScore ?? 0)],
  ['papers', (s) => Number(s.papers ?? 0)],
  ['firstYear', (s) => Number(s.firstYear ?? 0)],
  ['lastYear', (s) => Number(s.lastYear ?? 0)],
  ['selfCitationPct', (s) => Number(s.selfCitationPct ?? 0)],
  ['citationRatio', (s) => Number(s.citationRatio ?? 0)],
  ['rankNs', (s) => Number(s.rankNs ?? 0)],
];

export function scientistCsvHeader(): string {
  return CSV_COLUMNS.map(([name]) => name).join(',') + '\r\n';
}

export function scientistCsvChunk(rows: Record<string, unknown>[]): string {
  const lines = rows.map((row) =>
    CSV_COLUMNS.map(([, get]) => escapeCsv(get(row))).join(','),
  );
  return lines.join('\r\n') + (lines.length > 0 ? '\r\n' : '');
}

function escapeCsv(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}
