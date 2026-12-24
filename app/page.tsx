"use client";

import { Suspense, useState, useTransition } from "react";
import {
  KpiCards,
  TopFieldsCard,
  TopCountriesCard,
  TopResearchersCard,
  CareerTimelineCard,
  EarlyCareerResearchersCard,
  TopInstitutionsCard,
  MetricDistributionsCard,
  FieldPercentileLadderCard,
} from "@/components/dashboard";
import { useScientistsIndex, useFieldThresholds, type Dataset } from "@/hooks/useScientists";
import { StatCard } from "@/components/ui/StatCard";
import { cn } from "@/lib/utils";

function DatasetDescription({ dataset }: { dataset: Dataset }) {
  const index = useScientistsIndex(dataset);
  const total = index.metadata.totalScientists;
  return (
    <p className="text-body-sm text-secondary max-w-2xl">
      Explore the world{"'"}s most influential researchers from the Stanford/Elsevier {index.metadata.year + 1} ranking —{" "}
      {total.toLocaleString("en-US")} scientists across {index.fields.length} fields and{" "}
      {index.countries.length} countries.
    </p>
  );
}

function DatasetSwitcher({
  activeDataset,
  onChange,
}: {
  activeDataset: Dataset;
  onChange: (value: Dataset) => void;
}) {
  const index = useScientistsIndex("singleyr");
  const options: { value: Dataset; label: string }[] = [
    { value: "singleyr", label: `Single-Year (${index.metadata.year + 1})` },
    { value: "career", label: "Career Impact" },
  ];
  return (
    <div className="segmented" role="radiogroup" aria-label="Dataset">
      {options.map((d) => (
        <button
          key={d.value}
          type="button"
          role="radio"
          aria-checked={activeDataset === d.value}
          className={cn("segmented__item", activeDataset === d.value && "segmented__item--active")}
          onClick={() => onChange(d.value)}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}

function DashboardKpis({ dataset }: { dataset: Dataset }) {
  const index = useScientistsIndex(dataset);
  return <KpiCards index={index} total={index.metadata.totalScientists} />;
}

function DashboardGrid({ dataset }: { dataset: Dataset }) {
  const index = useScientistsIndex(dataset);
  const total = index.metadata.totalScientists;
  const aggregates = index.aggregates;
  return (
    <>
      <TopFieldsCard items={aggregates?.fieldCounts ?? []} total={total} />
      <TopCountriesCard items={aggregates?.countryCounts ?? []} total={total} />
      <TopResearchersCard scientists={index.topScientists ?? []} dataset={dataset} />
      <div className="col-span-12 flex flex-col gap-4 lg:col-span-4">
        <CareerTimelineCard decadeCounts={aggregates?.decadeCounts} />
        <EarlyCareerResearchersCard risingStars={aggregates?.risingStars ?? []} dataset={dataset} />
      </div>
      <TopInstitutionsCard items={aggregates?.institutionCounts ?? []} total={total} />
      <MetricDistributionsCard aggregates={aggregates} />
    </>
  );
}

function LadderSection() {
  const thresholds = useFieldThresholds();
  return <FieldPercentileLadderCard thresholds={thresholds} />;
}

export default function DashboardPage() {
  const [activeDataset, setActiveDataset] = useState<Dataset>("singleyr");
  const [isPending, startTransition] = useTransition();

  const handleDatasetChange = (value: Dataset) => {
    startTransition(() => {
      setActiveDataset(value);
    });
  };

  return (
    <Suspense
      fallback={
        <div className="container-dashboard py-10">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <StatCard key={i} label="Loading..." value="—" loading />
            ))}
          </div>
        </div>
      }
    >
      <div className="container-dashboard py-10">
        <section className="mb-8" aria-labelledby="dashboard-title">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 id="dashboard-title" className="text-display text-primary mb-1">
                Overview
              </h1>
              <DatasetDescription dataset={activeDataset} />
            </div>
            <div className="segmented" role="radiogroup" aria-label="Dataset">
              <DatasetSwitcher activeDataset={activeDataset} onChange={handleDatasetChange} />
            </div>
          </div>
        </section>

        <div className={cn("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
          <DashboardKpis dataset={activeDataset} />

          <div className="grid-bento mt-6">
            <DashboardGrid dataset={activeDataset} />
            <LadderSection />
          </div>
        </div>
      </div>
    </Suspense>
  );
}
