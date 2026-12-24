-- Scientists table for Top 2% Scientists dataset
-- Supports multiple datasets via 'dataset' column: 'singleyr', 'career', 'v10-singleyr', etc.
-- Secondary metrics are stored in `details JSONB` to keep per-row size slim.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS scientists (
  id                    INTEGER NOT NULL,
  dataset               TEXT NOT NULL,
  rank                  INT NOT NULL,
  rank_ns               INT,
  name                  TEXT NOT NULL,
  institution           TEXT,
  country               TEXT,
  field                 TEXT,
  subfield              TEXT,
  "sm-subfield-2"       TEXT,
  citations             INT,
  h_index               INT,
  hm_index              DOUBLE PRECISION,
  composite_score       DOUBLE PRECISION,
  papers                INT,
  first_year            INT,
  last_year             INT,
  self_citation_pct     DOUBLE PRECISION,
  distinct_citing_papers INT,
  citation_ratio        DOUBLE PRECISION,
  rank_in_subfield      INT,
  rank_in_subfield_ns   INT,
  cosmo_score           DOUBLE PRECISION,
  details               JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (dataset, id)
);

-- Composite indexes for query patterns (dataset + filter + rank for stable pagination)
CREATE INDEX IF NOT EXISTS idx_sci_dataset_rank ON scientists (dataset, rank, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_field ON scientists (dataset, field, rank, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_country ON scientists (dataset, country, rank, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_subfield ON scientists (dataset, subfield, rank, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_sm2 ON scientists (dataset, "sm-subfield-2", rank, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_firstyear ON scientists (dataset, first_year, rank, id);

-- Separate trigram GIN indexes for substring search on name and institution
CREATE INDEX IF NOT EXISTS idx_sci_name_trgm ON scientists USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sci_inst_trgm ON scientists USING GIN (institution gin_trgm_ops);

-- Numeric sort indexes for default table sort columns
CREATE INDEX IF NOT EXISTS idx_sci_dataset_citations ON scientists (dataset, citations DESC, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_h_index ON scientists (dataset, h_index DESC, id);
CREATE INDEX IF NOT EXISTS idx_sci_dataset_composite ON scientists (dataset, composite_score DESC, id);
