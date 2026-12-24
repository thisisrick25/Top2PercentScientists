import { NextRequest } from "next/server";
import { iterateScientists, resolveDataset } from "@/lib/data-server";
import { scientistCsvChunk, scientistCsvHeader } from "@/lib/scientist-export";
import type { Dataset } from "@/lib/data-server";

export const dynamic = "force-dynamic";
// Vercel Hobby caps functions at 60s; the cursor streams in 1,000-row batches
// so a full 250k-row export typically finishes well inside that window.
export const maxDuration = 60;

const EXPORT_BATCH_SIZE = 1000;

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const dataset: Dataset = resolveDataset(sp.get("dataset"));
  const filterParams = {
    dataset,
    search: sp.get("search") || undefined,
    field: sp.get("field") || undefined,
    country: sp.get("country") || undefined,
    subfield: sp.get("subfield") || undefined,
    subfield2: sp.get("subfield2") || undefined,
    firstYear: parseInt(sp.get("firstYear") || "", 10) || undefined,
    sortBy: sp.get("sortBy") || undefined,
    sortOrder: sp.get("sortOrder") === "desc" ? ("desc" as const) : ("asc" as const),
  };

  const encoder = new TextEncoder();
  const csvStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(scientistCsvHeader()));
        for await (const batch of iterateScientists(filterParams, EXPORT_BATCH_SIZE)) {
          controller.enqueue(encoder.encode(scientistCsvChunk(batch as unknown as Record<string, unknown>[])));
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  return new Response(csvStream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="top2percent-${dataset}.csv"`,
      // Full-dataset exports are heavy; let the CDN serve repeat downloads.
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
