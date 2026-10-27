import React from 'react';
import { FloorPlanPdf } from './FloorPlanPdf';
import { VirtualTour } from './VirtualTour';

export function ListingMediaViewer({ floorPlanUrl, tourUrl, address, idPrefix = 'property' }: {
  floorPlanUrl?: string | null;
  tourUrl?: string | null;
  address: string;
  idPrefix?: string;
}) {
  return <>
    {floorPlanUrl && <div id={`${idPrefix}-floor-plan`} className="scroll-mt-24"><FloorPlanPdf url={floorPlanUrl} address={address} /></div>}
    {tourUrl && <div id={`${idPrefix}-3d-tour`} className="scroll-mt-24"><VirtualTour url={tourUrl} address={address} /></div>}
  </>;
}
