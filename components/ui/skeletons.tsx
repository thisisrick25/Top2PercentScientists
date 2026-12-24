"use client";

import { Skeleton } from "./Skeleton";

export function KpiGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" role="region" aria-label="Key metrics">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="relative flex flex-col gap-2">
          <div className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-secondary">
            <Skeleton variant="circular" className="h-4 w-4" />
          </div>
          <Skeleton variant="text" className="h-4 w-24" />
          <Skeleton variant="text" className="h-5 w-full" />
          <Skeleton variant="text" className="h-4 w-32" />
        </div>
      ))}
    </div>
  );
}

export function DashboardGridSkeleton() {
  return (
    <div className="grid-bento mt-6">
      {/* Top row: Top Fields + Top Countries */}
      <div className="lg:col-span-6">
        <div className="flex h-[340px] flex-col gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
          <Skeleton variant="text" className="h-4 w-48 mb-2" />
          <div className="flex-1 space-y-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton variant="circular" className="h-3 w-3 shrink-0" />
                <Skeleton variant="text" className="h-4 w-3/4" />
                <Skeleton variant="text" className="h-4 w-1/4 text-right" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right column: Career Timeline + Early Career */}
      <div className="col-span-12 flex flex-col gap-4 lg:col-span-4">
        <div className="flex h-[200px] flex-col gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
          <Skeleton variant="text" className="h-4 w-32 mb-2" />
          <div className="flex-1 flex gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full flex-1 items-end">
                  <Skeleton variant="rectangular" className="w-full rounded-t-sm h-24" />
                </div>
                <Skeleton variant="text" className="h-4 w-full text-center" />
              </div>
            ))}
          </div>
        </div>

        <div className="flex h-[160px] flex-col gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
          <Skeleton variant="text" className="h-4 w-40 mb-2" />
          <div className="flex-1 space-y-2.5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <Skeleton variant="text" className="min-w-0 truncate h-4 w-3/4" />
                <Skeleton variant="text" className="shrink-0 h-4 w-1/4 text-right" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Researchers */}
      <div className="col-span-12 lg:col-span-8">
        <div className="flex h-[420px] flex-col gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
          <Skeleton variant="text" className="h-4 w-24" />
          <Skeleton variant="text" className="h-4 w-full text-right" />
          <div className="flex-1">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <Skeleton variant="rectangular" className="h-4 w-16" />
                    <Skeleton variant="rectangular" className="h-4 w-full" />
                    <Skeleton variant="rectangular" className="h-4 w-48 hidden md:table-cell" />
                    <Skeleton variant="rectangular" className="h-4 w-32 hidden lg:table-cell" />
                    <Skeleton variant="rectangular" className="h-4 w-24" />
                    <Skeleton variant="rectangular" className="h-4 w-20" />
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                    <tr key={i} className="data-table-row">
                      <Skeleton variant="rectangular" className="h-4 w-16" />
                      <Skeleton variant="rectangular" className="h-4 w-full max-w-[180px]" />
                      <Skeleton variant="rectangular" className="h-4 w-220px hidden md:table-cell" />
                      <Skeleton variant="rectangular" className="h-4 w-180px hidden lg:table-cell" />
                      <Skeleton variant="rectangular" className="h-4 w-24 text-right" />
                      <Skeleton variant="rectangular" className="h-4 w-20 text-right" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom row: Top Institutions + Metric Distributions */}
      <div className="col-span-12 lg:col-span-6">
        <div className="flex h-[340px] flex-col gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
          <Skeleton variant="text" className="h-4 w-48" />
          <Skeleton variant="text" className="h-4 w-full text-right" />
          <div className="flex-1">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <Skeleton variant="rectangular" className="h-4 w-16" />
                    <Skeleton variant="rectangular" className="h-4 w-full" />
                    <Skeleton variant="rectangular" className="h-4 w-28" />
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                    <tr key={i}>
                      <Skeleton variant="rectangular" className="h-4 w-16" />
                      <Skeleton variant="rectangular" className="h-4 w-full max-w-[280px]" />
                      <Skeleton variant="rectangular" className="h-4 w-28 text-right" />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-6">
        <div className="flex h-[240px] flex-col gap-2">
          <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
          <Skeleton variant="text" className="h-4 w-24" />
          <div className="flex-1 space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton variant="text" className="h-4 w-full" />
                <Skeleton variant="text" className="h-4 w-24 text-right" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LadderSkeleton() {
  return (
    <div className="col-span-12">
      <div className="flex h-[480px] flex-col gap-2">
        <Skeleton variant="rectangular" className="h-10 w-full rounded-none" />
        <Skeleton variant="text" className="h-4 w-full" />
        <Skeleton variant="text" className="h-4 w-64" />
        <div className="flex-1">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <Skeleton variant="rectangular" className="h-4 w-full" />
                  <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                  <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                  <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                  <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                  <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                </tr>
              </thead>
              <tbody>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                  <tr key={i}>
                    <Skeleton variant="rectangular" className="h-4 w-full max-w-[240px]" />
                    <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                    <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                    <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                    <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                    <Skeleton variant="rectangular" className="h-4 w-32 text-right" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SegmentedSkeleton() {
  return (
    <div className="segmented" role="radiogroup" aria-label="Dataset">
      <Skeleton variant="rectangular" className="h-10 w-48 shrink-0" />
      <Skeleton variant="rectangular" className="h-10 w-64 shrink-0" />
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div className="h-80 animate-pulse bg-surface-secondary rounded" />
  );
}

export function ProfileSkeleton() {
  return (
    <div className="h-64 animate-pulse bg-surface-secondary rounded" />
  );
}

export function PageSkeleton() {
  return (
    <div className="min-h-screen animate-pulse bg-surface-secondary" />
  );
}

export function BenchmarksSkeleton() {
  return (
    <div className="h-48 animate-pulse bg-surface-secondary rounded" />
  );
}

export function FilterBarSkeleton() {
  return (
    <div className="h-12 animate-pulse bg-surface-secondary rounded" />
  );
}
