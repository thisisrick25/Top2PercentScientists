"use client";

import { Suspense, useState, useCallback, useRef, useTransition } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Download } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar } from "@/components/filters/FilterBar";
import { Button } from "@/components/ui/Button";
import { useScientists, useScientistsIndex } from "@/hooks/useScientists";
import { TableFilters } from "@/types";
import { buildQueryString } from "@/lib/utils";
import {
  ErrorBoundary,
  ErrorNotice,
  FilterBarSkeleton,
  PageSkeleton,
  Skeleton,
  TableSkeleton,
} from "@/components/ui";

const DEFAULT_FILTERS: TableFilters = {
  search: "",
  field: "",
  country: "",
  subfield: "",
  subfield2: "",
  firstYear: "",
  dataset: "singleyr",
  density: "comfortable",
  sortBy: "rank",
  sortOrder: "asc",
  page: 0,
  pageSize: 50,
};

function HeaderDescription({ filters }: { filters: TableFilters }) {
  const { totalCount } = useScientists(filters);
  const index = useScientistsIndex(filters.dataset);
  return (
    <p className="text-body text-secondary">
      Browse and filter {totalCount.toLocaleString("en-US")} scientists from the{" "}
      {filters.dataset === "singleyr" ? `Single-Year (${index.metadata.year + 1})` : "Career"} ranking.
    </p>
  );
}

function ScientistsFilterBar({
  filters,
  onFiltersChange,
}: {
  filters: TableFilters;
  onFiltersChange: (filters: Partial<TableFilters>) => void;
}) {
  const index = useScientistsIndex(filters.dataset);
  return (
    <FilterBar
      filters={filters}
      onFiltersChange={onFiltersChange}
      fields={index.fields}
      countries={index.countries}
      subfields={index.subfields}
    />
  );
}

function TableSection({
  filters,
  pending,
  updateFilters,
}: {
  filters: TableFilters;
  pending: boolean;
  updateFilters: (filters: Partial<TableFilters>) => void;
}) {
  const { scientists, totalCount } = useScientists(filters);
  return (
    <DataTable
      data={scientists}
      totalCount={totalCount}
      page={filters.page}
      pageSize={filters.pageSize}
      sortId={filters.sortBy || "rank"}
      sortDesc={filters.sortOrder === "desc"}
      loading={pending}
      dataset={filters.dataset}
      density={filters.density}
      className="h-[calc(100vh-400px)] min-h-[500px]"
      onPageChange={(p) => updateFilters({ page: p })}
      onPageSizeChange={(size) => updateFilters({ pageSize: size, page: 0 })}
      onSortChange={(id, desc) => updateFilters({ sortBy: id, sortOrder: desc ? "desc" : "asc", page: 0 })}
      onDensityChange={(d) => updateFilters({ density: d })}
    />
  );
}

/** Values that change when a different data request is in flight — error boundaries reset on these. */
function fetchResetKeys(f: TableFilters): unknown[] {
  return [
    f.dataset,
    f.search,
    f.field,
    f.country,
    f.subfield,
    f.subfield2,
    f.firstYear,
    f.sortBy,
    f.sortOrder,
    f.page,
    f.pageSize,
  ];
}

function ScientistsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  // Initialize filters from URL
  const [filters, setFilters] = useState<TableFilters>(() => ({
    ...DEFAULT_FILTERS,
    search: searchParams.get("search") || "",
    field: searchParams.get("field") || "",
    country: searchParams.get("country") || "",
    subfield: searchParams.get("subfield") || "",
    subfield2: searchParams.get("subfield2") || "",
    firstYear: searchParams.get("firstYear") || "",
    dataset: (searchParams.get("dataset") as "singleyr" | "career") || "singleyr",
    density: (searchParams.get("density") as "comfortable" | "compact") || DEFAULT_FILTERS.density,
    sortBy: searchParams.get("sortBy") || "rank",
    sortOrder: (searchParams.get("sortOrder") as "asc" | "desc") || "asc",
    page: parseInt(searchParams.get("page") || "0", 10),
    pageSize: parseInt(searchParams.get("pageSize") || "50", 10),
  }));

  // Update URL when filters change (never call router inside the state updater —
  // updaters run during render, which would setState on Router mid-render).
  // The update runs as a transition so the current table stays visible (dimmed
  // via `pending`) until the new data arrives, instead of flashing a skeleton.
  // Merges onto the latest queued filters (not the render-time state, which
  // stays stale until the transition commits) so rapid successive changes
  // don't drop each other mid-fetch.
  const pendingFiltersRef = useRef(filters);
  const updateFilters = useCallback(
    (newFilters: Partial<TableFilters>) => {
      const updated = { ...pendingFiltersRef.current, ...newFilters };
      pendingFiltersRef.current = updated;
      startTransition(() => {
        setFilters(updated);
        router.push(`${pathname}?${buildQueryString(updated)}`, { scroll: false });
      });
    },
    [pathname, router, startTransition]
  );

  // Export to CSV (server-side, applies current filters)
  const handleExport = useCallback(() => {
    const params = new URLSearchParams({
      dataset: filters.dataset,
      sortBy: filters.sortBy || "rank",
      sortOrder: filters.sortOrder || "asc",
    });
    if (filters.search) params.set("search", filters.search);
    if (filters.field) params.set("field", filters.field);
    if (filters.country) params.set("country", filters.country);
    if (filters.subfield) params.set("subfield", filters.subfield);
    if (filters.subfield2) params.set("subfield2", filters.subfield2);
    if (filters.firstYear) params.set("firstYear", filters.firstYear);
    window.open(`/api/scientists/export?${params.toString()}`, "_blank");
  }, [filters]);

  return (
    <div className="container-table py-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-8">
        <div>
          <h1 className="text-h1 text-primary mb-2">Scientists Explorer</h1>
          <ErrorBoundary
            fallback={({ error, retry }) => <ErrorNotice error={error} onRetry={retry} compact />}
            resetKeys={fetchResetKeys(filters)}
          >
            <Suspense fallback={<Skeleton className="h-4 w-96" />}>
              <HeaderDescription filters={filters} />
            </Suspense>
          </ErrorBoundary>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={handleExport} disabled={isPending}>
            <Download className="w-4 h-4 mr-2" aria-hidden="true" />
            Export Data
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <ErrorBoundary
        fallback={({ error, retry }) => <ErrorNotice error={error} onRetry={retry} />}
        resetKeys={[filters.dataset]}
      >
        <Suspense fallback={<FilterBarSkeleton />}>
          <ScientistsFilterBar filters={filters} onFiltersChange={updateFilters} />
        </Suspense>
      </ErrorBoundary>

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          <ErrorBoundary fallback={({ error, retry }) => <ErrorNotice error={error} onRetry={retry} />} resetKeys={fetchResetKeys(filters)}>
            <Suspense fallback={<TableSkeleton />}>
              <TableSection filters={filters} pending={isPending} updateFilters={updateFilters} />
            </Suspense>
          </ErrorBoundary>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ScientistsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScientistsContent />
    </Suspense>
  );
}
