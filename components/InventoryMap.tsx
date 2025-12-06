
import React, { useEffect, useRef, useState } from 'react';
import { COMMUNITIES } from '../constants';
import { Community } from '../types';

declare const L: any;

interface InventoryMapProps {
  isDarkMode: boolean;
  onSelectCommunity: (community: Community) => void;
}

export const InventoryMap: React.FC<InventoryMapProps> = ({ isDarkMode, onSelectCommunity }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  
  // State for Custom Tooltip Position & Data
  const [tooltipData, setTooltipData] = useState<{ c: Community, x: number, y: number } | null>(null);
  const [containerDim, setContainerDim] = useState({ width: 0, height: 0 });

  // Update container dimensions on resize to keep tooltip in bounds
  useEffect(() => {
    if(!mapContainerRef.current) return;
    const updateDim = () => {
        setContainerDim({
            width: mapContainerRef.current?.offsetWidth || 0,
            height: mapContainerRef.current?.offsetHeight || 0
        });
    };
    // Initial measure
    updateDim();
    // Listen for resize
    window.addEventListener('resize', updateDim);
    return () => window.removeEventListener('resize', updateDim);
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Initialize Map centered on Edmonton
    const map = L.map(mapContainerRef.current, {
      center: [53.50, -113.55],
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: false
    });

    L.control.zoom({ position: 'topright' }).addTo(map);
    mapInstanceRef.current = map;

    // Clear tooltip on map interaction to prevent visual detachment
    map.on('movestart', () => setTooltipData(null));
    map.on('zoomstart', () => setTooltipData(null));

    // Add Markers
    COMMUNITIES.forEach((c: Community) => {
      const markerHtml = `
        <div class="marker-pin h-8 w-8 text-xs font-semibold cursor-pointer transition-transform hover:scale-110">
          ${c.inventoryCount}
        </div>
      `;

      const icon = L.divIcon({
        className: 'custom-map-marker',
        html: markerHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker([c.lat, c.lng], { icon: icon }).addTo(map);

      // Mouse Events for Custom Tooltip
      marker.on('mouseover', () => {
        const point = map.latLngToContainerPoint([c.lat, c.lng]);
        setTooltipData({ c, x: point.x, y: point.y });
      });
      
      marker.on('mouseout', () => {
        setTooltipData(null);
      });

      // Navigate on Click
      marker.on('click', () => {
        onSelectCommunity(c);
      });
    });

    // Invalidate size after mount to ensure full fill
    setTimeout(() => {
        map.invalidateSize();
    }, 100);

    // Add ResizeObserver to handle container size changes robustly
    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    });
    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [onSelectCommunity]);

  // Handle Theme Switching for Tiles
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    // Force Light Mode Tiles
    const tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapInstanceRef.current);

  }, []); // Depend on empty array or remove isDarkMode dependency to prevent switching

  // --- Render Smart Tooltip ---
  const renderTooltip = () => {
    if (!tooltipData) return null;
    const { c, x, y } = tooltipData;
    
    // Card Dimensions
    const cardWidth = 260; 
    const cardHeight = 160; 
    const padding = 16; // Minimum padding from edge

    // Initial Position (Centered above marker)
    let left = x - cardWidth / 2;
    let top = y - cardHeight - 16; // 16px offset above

    // Horizontal Logic: Clamp to container bounds
    if (left < padding) left = padding;
    if (left + cardWidth > containerDim.width - padding) left = containerDim.width - cardWidth - padding;

    // Vertical Logic: Flip if too close to top
    if (top < padding) {
        top = y + 30; // Move below marker
    }

    return (
        <div 
            className="absolute z-[2000] pointer-events-none transition-all duration-200 ease-out"
            style={{ left: `${left}px`, top: `${top}px`, width: `${cardWidth}px` }}
        >
            <div className="font-sans bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 animate-fade-in">
                <div className="relative bg-slate-950 p-4 border-b border-slate-800">
                    <div className="flex justify-between items-start">
                    <div>
                        <h4 className="text-lg font-bold text-white font-serif tracking-tight leading-snug mb-1">{c.name}</h4>
                        <div className="flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/10 text-slate-300 border border-white/10">
                            {c.type}
                        </span>
                        </div>
                    </div>
                    </div>
                </div>
                <div className="p-4 bg-white dark:bg-slate-900">
                    <div className="flex justify-between items-end mb-1">
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">Starting From</p>
                        <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-serif leading-none tracking-tight">{c.minPrice}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">Inventory</p>
                        <div className="flex items-baseline justify-end gap-1">
                        <span className="text-xl font-bold text-slate-900 dark:text-white leading-none">{c.inventoryCount}</span>
                        <span className="text-[10px] font-medium text-slate-500">Units</span>
                        </div>
                    </div>
                    </div>
                </div>
            </div>
        </div>
    );
  };

  return (
    <div className="relative w-full h-full bg-slate-100 dark:bg-slate-900 overflow-hidden group">
      <div ref={mapContainerRef} className="absolute inset-0 z-0" style={{ zIndex: 0 }} />
      
      {/* Custom Smart Tooltip Overlay */}
      {renderTooltip()}

      {/* Overlay Legend */}
      <div className="absolute bottom-6 left-6 z-[1000] bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-lg rounded-lg border border-slate-200 dark:border-slate-700 p-3 max-w-xs transition-colors duration-300">
        <h5 className="text-xs font-semibold text-slate-900 dark:text-white mb-2 uppercase tracking-wide">Map Legend</h5>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-800 shadow-sm flex items-center justify-center"></div>
          <span className="text-xs text-slate-600 dark:text-slate-300">Available Properties</span>
        </div>
      </div>
    </div>
  );
};
