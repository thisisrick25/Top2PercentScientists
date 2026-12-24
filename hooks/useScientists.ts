"use client";

import { use } from "react";
import { browser } from "react-dom";
import { Scientist, ScientistIndex, TableFilters, FieldThreshold, SubfieldThreshold } from "@/types";
import { PromiseCache } from "@/lib/resourceCache";

export type Dataset = "singleyr" | "career";

const DATA_URLS: Record<Dataset, string> = {
  singleyr: "/data/singleyr.json",
  career: "/data/career.json",
};

const indexCache = new PromiseCache<ScientistIndex>(2, (key) =>
  loadJson<ScientistIndex>(DATA_URLS[key as Dataset])
);
const fieldThresholdsCache = new PromiseCache<FieldThreshold[]>(1, () =>
  loadJson<FieldThreshold[]>("/data/field-thresholds.json")
);
const subfieldThresholdsCache = new PromiseCache<SubfieldThreshold[]>(1, () =>
  loadJson<SubfieldThreshold[]>("/data/subfield-thresholds.json")
);
const pageCache = new PromiseCache<{ scientists: Scientist[]; totalCount: number }>(60, (key) =>
  fetchScientistsPage(key)
);

async function loadJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url}`);
  return (await response.json()) as T;
}

/** Serializes the subset of filters that affects the /api/scientists query. */
function pageCacheKey(filters: TableFilters): string {
  const params = new URLSearchParams({
    dataset: filters.dataset,
    page: String(filters.page),
    pageSize: String(filters.pageSize),
    sortBy: filters.sortBy || "rank",
    sortOrder: filters.sortOrder || "asc",
  });
  if (filters.search) params.set("search", filters.search);
  if (filters.field) params.set("field", filters.field);
  if (filters.country) params.set("country", filters.country);
  if (filters.subfield) params.set("subfield", filters.subfield);
  if (filters.subfield2) params.set("subfield2", filters.subfield2);
  if (filters.firstYear) params.set("firstYear", filters.firstYear);
  return params.toString();
}

async function fetchScientistsPage(key: string) {
  const response = await fetch(`/api/scientists?${key}`);
  if (!response.ok) throw new Error(`Failed to load scientists data (${response.status})`);
  const data = (await response.json()) as { rows: Scientist[]; total: number };
  return { scientists: data.rows, totalCount: data.total };
}

// --- Resource getters (start or reuse the fetch, return the cached promise) ---

export function getScientistsIndexResource(dataset: Dataset): Promise<ScientistIndex> {
  return indexCache.get(dataset);
}

export function getFieldThresholdsResource(): Promise<FieldThreshold[]> {
  return fieldThresholdsCache.get("all");
}

export function getSubfieldThresholdsResource(): Promise<SubfieldThreshold[]> {
  return subfieldThresholdsCache.get("all");
}

export function getScientistsPageResource(filters: TableFilters) {
  return pageCache.get(pageCacheKey(filters));
}

// --- Suspending hooks ---
//
// Each hook gates on `use(browser(...))` so that during prerendering/SSR the
// component suspends to its closest <Suspense> boundary instead of running a
// relative-URL fetch on the server. In the browser the gate resolves
// immediately and the data promise suspends until the fetch completes.

export function useScientistsIndex(dataset: Dataset): ScientistIndex {
  use(browser("The dataset index is fetched in the browser."));
  return use(getScientistsIndexResource(dataset));
}

export function useFieldThresholds(): FieldThreshold[] {
  use(browser("Field thresholds are fetched in the browser."));
  return use(getFieldThresholdsResource());
}

export function useSubfieldThresholds(): SubfieldThreshold[] {
  use(browser("Subfield thresholds are fetched in the browser."));
  return use(getSubfieldThresholdsResource());
}

export function useScientists(filters: TableFilters): { scientists: Scientist[]; totalCount: number } {
  use(browser("Scientists data is fetched in the browser."));
  return use(getScientistsPageResource(filters));
}
