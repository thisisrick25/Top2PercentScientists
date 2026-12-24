import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ScientistDetail } from "@/components/table/ScientistDetail";
import { ProfileSkeleton } from "@/components/ui";
import { GoBackButton } from "@/components/scientist/GoBackButton";
import { getScientist, getDatasetMeta, resolveDataset, type Dataset } from "@/lib/data-server";
import { SITE_URL } from "@/lib/site";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function parseRoute(params: PageProps["params"], searchParams: PageProps["searchParams"]) {
  return (async () => {
    const { id: idParam } = await params;
    const sp = await searchParams;
    const id = parseInt(idParam, 10);
    const dataset = resolveDataset(typeof sp.dataset === "string" ? sp.dataset : null);
    return { id, dataset, valid: Number.isFinite(id) && id > 0 };
  })();
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { id, dataset, valid } = await parseRoute(params, searchParams);
  const scientist = valid ? await getScientist(id, dataset) : null;
  if (!scientist) {
    return { title: "Scientist Not Found" };
  }

  const title = `${scientist.name} — Rank #${scientist.rank.toLocaleString("en-US")}`;
  const description = `${scientist.name} ranks #${scientist.rank.toLocaleString("en-US")} among the top 2% of scientists (${scientist.field}${scientist.subfield ? ` / ${scientist.subfield}` : ""}) at ${scientist.institution}, ${scientist.country}. ${scientist.citations.toLocaleString("en-US")} citations, h-index ${scientist.hIndex}.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/scientists/${id}`,
    },
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/scientists/${id}`,
    },
  };
}

function jsonLdScript(data: object) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export default async function ScientistProfilePage({ params, searchParams }: PageProps) {
  // Resolve existence BEFORE the response starts streaming: notFound() inside
  // the Suspense boundary would stream a 200 shell first and could never emit
  // a real 404 status (soft-404 = bad for crawlers). The lookup hits the same
  // in-process cache the streamed content uses, so this is cheap — and the
  // result feeds the static shell below (JSON-LD, breadcrumb, card frame).
  const { id, dataset, valid } = await parseRoute(params, searchParams);
  if (!valid) notFound();
  const scientist = await getScientist(id, dataset);
  if (!scientist) notFound();

  const profileUrl = `${SITE_URL}/scientists/${id}`;

  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: scientist.name,
    url: profileUrl,
    affiliation: {
      "@type": "Organization",
      name: scientist.institution,
      address: { "@type": "PostalAddress", addressCountry: scientist.country },
    },
    knowsAbout: [scientist.field, scientist.subfield].filter(Boolean),
    additionalProperty: [
      { "@type": "PropertyValue", name: "Rank", value: scientist.rank },
      { "@type": "PropertyValue", name: "Field", value: scientist.field },
      { "@type": "PropertyValue", name: "Citations", value: scientist.citations },
      { "@type": "PropertyValue", name: "h-index", value: scientist.hIndex },
      { "@type": "PropertyValue", name: "Composite score", value: scientist.compositeScore },
    ],
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Scientists", item: `${SITE_URL}/scientists` },
      { "@type": "ListItem", position: 3, name: scientist.name, item: profileUrl },
    ],
  };

  return (
    <div className="container-table py-8">
      {jsonLdScript(personLd)}
      {jsonLdScript(breadcrumbLd)}

      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link href="/" className="transition-colors hover:text-foreground">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              href={`/scientists?dataset=${dataset}`}
              className="transition-colors hover:text-foreground"
            >
              Scientists
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-foreground">
            {scientist.name}
          </li>
        </ol>
      </nav>

      {/* Stable card frame — the components inside this div stream in under
          the boundary; the frame itself never flashes. */}
      <div className="rounded-lg border border-border bg-card">
        <Suspense fallback={<ProfileSkeleton />}>
          <ProfileContent id={id} dataset={dataset} />
        </Suspense>
      </div>

      <div className="mt-4">
        <GoBackButton />
      </div>
    </div>
  );
}

async function ProfileContent({ id, dataset }: { id: number; dataset: Dataset }) {
  const scientist = await getScientist(id, dataset); // in-process cache hit
  if (!scientist) {
    notFound();
  }

  const meta = await getDatasetMeta(dataset);
  const displayYear = meta.year + 1;

  return (
    <>
      <ScientistDetail scientist={scientist} dataset={dataset} />
      <p className="sr-only">
        Stanford/Elsevier top 2% scientists ranking, {displayYear} edition ({dataset} dataset).
      </p>
    </>
  );
}
