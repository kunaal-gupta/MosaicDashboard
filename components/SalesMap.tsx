import React, { useEffect, useMemo, useRef } from 'react';
import { Community } from '../types';
import { getCommunityClusterName } from '../constants';

declare const L: any;

interface SalesMapProps {
  onSelectCommunity: (community: Community) => void;
  communities: Community[];
}

const MAP_STYLES = `
  .leaflet-pane { z-index: 10; }
  .leaflet-top, .leaflet-bottom { z-index: 50; }
  .custom-sales-marker { background: transparent; border: none; }
`;

export const SalesMap: React.FC<SalesMapProps> = ({
  onSelectCommunity,
  communities
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  // 1️⃣ Init map ONCE
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
    ).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // 2️⃣ Build / rebuild markers when data changes
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    communities.forEach(c => {
      if (!c.soldCount) return;

      const icon = L.divIcon({
        className: 'custom-sales-marker',
        html: `
          <div class="relative group cursor-pointer">
            <div class="w-12 h-12 rounded-full bg-pink-600 text-white flex items-center justify-center shadow-xl border-[3px] border-white font-bold text-sm">
              ${c.soldCount}
            </div>
          </div>
        `,
        iconSize: [48, 48],
        iconAnchor: [24, 48]
      });

      const marker = L.marker([c.lat, c.lng], { icon }).addTo(
        mapInstanceRef.current
      );

      marker.bindTooltip(
        `
        <div class="p-4 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border min-w-[260px]">
          <h3 class="font-serif font-semibold text-2xl">${c.name}</h3>
          <p class="text-[11px] uppercase tracking-widest text-slate-400 mb-2">
            Historical Sold Performance
          </p>
          <div class="text-2xl font-bold">${c.avgSoldPrice}</div>
          <div class="text-xs text-rose-600 mt-1">
            ${c.soldCount} verified sales
          </div>
        </div>
        `,
        {
          direction: 'top',
          offset: [0, -50],
          className: 'bg-transparent border-0 shadow-none p-0',
          opacity: 1
        }
      );

      marker.on('click', () => onSelectCommunity(c));
      markersRef.current.push(marker);
    });
  }, [communities]);

  const clusteredCommunities = useMemo(() => {
    const grouped = new Map<string, Community[]>();
    communities
      .filter((community) => community.soldCount)
      .forEach((community) => {
        const clusterName = getCommunityClusterName(community.id);
        if (!grouped.has(clusterName)) grouped.set(clusterName, []);
        grouped.get(clusterName)!.push(community);
      });

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([clusterName, members]) => ({
        clusterName,
        members: members.sort((a, b) => a.name.localeCompare(b.name))
      }));
  }, [communities]);

  return (
    <div className="relative w-full h-full bg-slate-100 overflow-hidden rounded-[2rem]">
      <style>{MAP_STYLES}</style>
      <div ref={mapContainerRef} className="absolute inset-0 z-0" />
      <div className="absolute top-4 left-4 right-4 z-[1000] max-h-[38%] overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-xl backdrop-blur-md dark:border-slate-700/60 dark:bg-slate-900/85">
        <div className="space-y-3">
          {clusteredCommunities.map(({ clusterName, members }) => (
            <div key={clusterName}>
              <h4 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-300">
                {clusterName}
              </h4>
              <div className="flex flex-wrap gap-2">
                {members.map((community) => (
                  <button
                    key={community.id}
                    onClick={() => onSelectCommunity(community)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-pink-400 hover:text-pink-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {community.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

//
// import React, { useEffect, useRef } from 'react';
// import { Community } from '../types';
//
// declare const google: any;
//
// interface SalesMapProps {
//   onSelectCommunity: (community: Community) => void;
//   communities: Community[];
// }
//
// export const SalesMap: React.FC<SalesMapProps> = ({
//   onSelectCommunity,
//   communities
// }) => {
//   const mapRef = useRef<HTMLDivElement>(null);
//   const mapInstance = useRef<any>(null);
//   const markersRef = useRef<any[]>([]);
//
//   // 1️⃣ Init map once
//   useEffect(() => {
//     if (!mapRef.current || mapInstance.current) return;
//
//     mapInstance.current = new google.maps.Map(mapRef.current, {
//       center: { lat: 53.50, lng: -113.55 },
//       zoom: 10,
//       disableDefaultUI: true,
//       zoomControl: true
//     });
//   }, []);
//
//   // 2️⃣ Markers
//   useEffect(() => {
//     if (!mapInstance.current) return;
//
//     // Clear old markers
//     markersRef.current.forEach(m => m.setMap(null));
//     markersRef.current = [];
//
//     communities.forEach(c => {
//       if (!c.soldCount) return;
//
//       const marker = new google.maps.Marker({
//         position: { lat: c.lat, lng: c.lng },
//         map: mapInstance.current,
//         label: {
//           text: String(c.soldCount),
//           color: 'white',
//           fontWeight: 'bold'
//         },
//         icon: {
//           path: google.maps.SymbolPath.CIRCLE,
//           scale: 24,
//           fillColor: '#db2777',
//           fillOpacity: 1,
//           strokeColor: '#ffffff',
//           strokeWeight: 3
//         }
//       });
//
//       const info = new google.maps.InfoWindow({
//         content: `
//           <div style="padding:12px; min-width:260px">
//             <h3 style="font-size:20px; margin:0">${c.name}</h3>
//             <div style="font-size:11px; letter-spacing:1px; color:#888">
//               HISTORICAL SOLD PERFORMANCE
//             </div>
//             <div style="font-size:22px; font-weight:bold">
//               ${c.avgSoldPrice}
//             </div>
//             <div style="color:#e11d48; font-size:12px; margin-top:4px">
//               ${c.soldCount} verified sales
//             </div>
//           </div>
//         `
//       });
//
//       marker.addListener('mouseover', () =>
//         info.open(mapInstance.current, marker)
//       );
//
//       marker.addListener('mouseout', () => info.close());
//
//       marker.addListener('click', () => onSelectCommunity(c));
//
//       markersRef.current.push(marker);
//     });
//   }, [communities]);
//
//   return (
//     <div className="relative w-full h-full rounded-[2rem] overflow-hidden">
//       <div ref={mapRef} className="absolute inset-0" />
//     </div>
//   );
// };
