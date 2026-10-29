import React from "react";
import { FloorPlanPdf } from "./FloorPlanPdf";
import { VirtualTour } from "./VirtualTour";

export function ListingMediaViewer({
  floorPlanUrl,
  tourUrl,
  address,
  idPrefix = "property",
}: {
  floorPlanUrl?: string | null;
  tourUrl?: string | null;
  address: string;
  idPrefix?: string;
}) {
  if (!floorPlanUrl && !tourUrl) return null;
  const paired = Boolean(floorPlanUrl && tourUrl);
  return (
    <div
      aria-label="Listing floor plan and 3D tour"
      className={`grid min-w-0 grid-cols-1 items-stretch gap-6 [&_iframe]:!h-[min(70vh,720px)] [&_section]:h-full ${paired ? "md:grid-cols-2" : ""}`}
    >
      {floorPlanUrl && (
        <div id={`${idPrefix}-floor-plan`} className="min-w-0 scroll-mt-24">
          <FloorPlanPdf url={floorPlanUrl} address={address} />
        </div>
      )}
      {tourUrl && (
        <div id={`${idPrefix}-3d-tour`} className="min-w-0 scroll-mt-24">
          <VirtualTour url={tourUrl} address={address} />
        </div>
      )}
    </div>
  );
}
