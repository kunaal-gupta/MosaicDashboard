import React, { useState, useMemo, useEffect, useRef } from 'react';
import { COMMUNITIES } from '../constants';
import { Community, SalesItem } from '../types';

import { loadGoogleMaps } from './googleMaps';

interface ExtendedSalesItem extends SalesItem {
    lat: number;
    lng: number;
    communityId: string;
}

// Algorithm to check if point is in polygon (Ray casting)
const isPointInPolygon = (point: { lat: number, lng: number }, vs: { lat: number, lng: number }[]) => {
  const x = point.lat, y = point.lng;
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].lat, yi = vs[i].lng;
    const xj = vs[j].lat, yj = vs[j].lng;
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

// --- Custom Dual Range Slider Component ---
const DualRangeSlider = ({ min, max, value, onChange, formatLabel }: { 
  min: number, 
  max: number, 
  value: [number, number], 
  onChange: (val: [number, number]) => void, 
  formatLabel: (v: number) => string 
}) => {
  const [minVal, maxVal] = value;
  const range = useRef<HTMLDivElement>(null);
  const getPercent = (value: number) => Math.round(((value - min) / (max - min)) * 100);

  useEffect(() => {
    if (range.current) {
      const minPercent = getPercent(minVal);
      const maxPercent = getPercent(maxVal);
      range.current.style.left = `${minPercent}%`;
      range.current.style.width = `${maxPercent - minPercent}%`;
    }
  }, [minVal, maxVal, min, max]);

  return (
    <div className="relative w-full py-5 select-none">
       <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
          <div ref={range} className="absolute h-1.5 rounded-full bg-pink-500 z-10" />
       </div>
       <input type="range" min={min} max={max} value={minVal} onChange={(e) => onChange([Math.min(+e.target.value, maxVal - 1), maxVal])} className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none" style={{ height: '0', top: '12px' }} />
       <div className="absolute top-2 w-5 h-5 bg-white border-2 border-pink-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5" style={{ left: `${getPercent(minVal)}%` }} />
       <input type="range" min={min} max={max} value={maxVal} onChange={(e) => onChange([minVal, Math.max(+e.target.value, minVal + 1)])} className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none" style={{ height: '0', top: '12px' }} />
       <div className="absolute top-2 w-5 h-5 bg-white border-2 border-pink-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5" style={{ left: `${getPercent(maxVal)}%` }} />
       <div className="flex justify-between mt-3 text-xs font-bold text-slate-500 dark:text-slate-400"><span>{formatLabel(minVal)}</span><span>{formatLabel(maxVal)}</span></div>
    </div>
  );
};

// --- Illustrative Icons ---
const IllustrationSingleFamily = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M32 4L6 20H10V36H54V20H58L32 4Z" />
    <path d="M26 36V24H38V36" />
    <path d="M36 14H42V18" />
    <rect x="28" y="26" width="8" height="10" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <path d="M16 24H20V28H16V24Z" /> 
    <path d="M44 24H48V28H44V24Z" />
  </svg>
);

const IllustrationDuplex = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M32 4L4 20H8V36H56V20H60L32 4Z" />
    <path d="M32 4V36" />
    <path d="M14 36V26H22V36" />
    <path d="M42 36V26H50V36" />
    <rect x="14" y="26" width="8" height="10" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="42" y="26" width="8" height="10" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <path d="M14 16H22" />
    <path d="M42 16H50" />
  </svg>
);

const IllustrationTownhouse = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 36V16L2 22H4V36H12ZM12 36H20M12 36V16L22 10L32 16V36M32 36H20M32 36V16L42 10L52 16V36M52 36H60V22H62L52 16M52 36H32" />
    <path d="M16 36V26" />
    <path d="M26 36V26" />
    <path d="M38 36V26" />
    <rect x="25" y="28" width="4" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="37" y="28" width="4" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <rect x="15" y="28" width="4" height="8" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
  </svg>
);

const IllustrationBungalow = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 64 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 22L32 6L60 22" />
    <path d="M8 22V36H56V22" />
    <path d="M42 6V12" />
    <path d="M24 36V24H32" />
    <rect x="24" y="24" width="8" height="12" className={accentClass} stroke="none" fill="currentColor" fillOpacity="0.2"/>
    <path d="M12 24H18V28H12V24Z" />
    <path d="M46 24H52V28H46V24Z" />
  </svg>
);

const IconBedLarge = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 24H28" /><path d="M4 14V24" /><path d="M28 14V24" /><path d="M4 16H28V20H4V16Z" /><path d="M6 16V12C6 9.79086 7.79086 8 10 8H13C14.6569 8 16 9.34315 16 11V16" /><rect x="8" y="10" width="6" height="4" className={accentClass} stroke="none" fill="currentColor" />
  </svg>
);

const IconBathLarge = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
  <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 18H28C28 23.5228 23.5228 28 18 28H14C8.47715 28 4 23.5228 4 18Z" /><path d="M24 18V8" /><path d="M24 8L20 10" /><path d="M8 18V16" /><rect x="6" y="18" width="6" height="6" className={accentClass} stroke="none" fill="currentColor" /><path d="M20 13L19 15" className={accentClass} /><path d="M22 14L21 16" className={accentClass} />
  </svg>
);

const IconDoor = ({ className, accentClass }: { className?: string, accentClass?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 22H5V4H19V10" /><path d="M19 16L22 19L19 22" /><path d="M11 22V4" /><path d="M13 4H5" /><circle cx="16" cy="14" r="1" className={accentClass} fill="currentColor" stroke="none" /><path d="M15 19H22" />
    </svg>
);

const SECTION_LABEL_CLASS = "text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3 block";

export const SalesSearchFilterView: React.FC<{ onSelectCommunity: (c: Community, propertyId?: string) => void, salesData: Record<string, SalesItem[]> }> = ({ onSelectCommunity, salesData }) => {
    // --- UI State ---
    const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const [mapInstance, setMapInstance] = useState<any>(null);
    const markersRef = useRef<any[]>([]);
    const drawingManagerRef = useRef<any>(null);
    const drawingShapeRef = useRef<any>(null);

    // --- Filter States ---
    const [priceRange, setPriceRange] = useState<[number, number]>([300000, 1000000]);
    const [sqftRange, setSqftRange] = useState<[number, number]>([500, 4000]);
    const [minBeds, setMinBeds] = useState(0);
    const [minBaths, setMinBaths] = useState(0);
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [separateEntranceFilter, setSeparateEntranceFilter] = useState<string>('Any');
    const [searchArea, setSearchArea] = useState<{ lat: number, lng: number }[] | null>(null);

    const allSales: ExtendedSalesItem[] = useMemo(() => {
        let items: ExtendedSalesItem[] = [];
        Object.entries(salesData).forEach(([commId, commSales]) => {
            const typedSales = commSales as SalesItem[];
            const community = COMMUNITIES.find(c => c.id === commId);
            if (!community) return;
            typedSales.forEach((item) => {
                const latOffset = (Math.random() - 0.5) * 0.015;
                const lngOffset = (Math.random() - 0.5) * 0.015;
                items.push({
                    ...item,
                    communityId: commId,
                    lat: community.lat + latOffset,
                    lng: community.lng + lngOffset
                });
            });
        });
        return items;
    }, []);

    const filtered = useMemo(() => {
        return allSales.filter(item => {
            if (searchTerm) {
                const lower = searchTerm.toLowerCase();
                if (!item.address.toLowerCase().includes(lower) && !item.community.toLowerCase().includes(lower)) return false;
            }
            const price = parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0;
            if (price < priceRange[0] || price > priceRange[1]) return false;
            if (item.sqft < sqftRange[0] || item.sqft > sqftRange[1]) return false;
            if (item.beds < minBeds) return false;
            
            const bathsNum = parseInt(item.baths.split('.')[0]) || 0;
            if (bathsNum < minBaths) return false;

            if (selectedTypes.length > 0) {
                const matchesType = selectedTypes.some(t => item.buildingType.toLowerCase().includes(t.toLowerCase()));
                if (!matchesType) return false;
            }

            if (separateEntranceFilter !== 'Any') {
                if (separateEntranceFilter === 'Yes' && item.separateEntrance !== 'Yes') return false;
                if (separateEntranceFilter === 'No' && item.separateEntrance === 'Yes') return false;
            }

            if (searchArea && !isPointInPolygon({ lat: item.lat, lng: item.lng }, searchArea)) return false;
            return true;
        });
    }, [searchTerm, allSales, priceRange, sqftRange, minBeds, minBaths, selectedTypes, separateEntranceFilter, searchArea]);

    const resetFilters = () => {
        setSearchTerm('');
        setPriceRange([300000, 1200000]);
        setSqftRange([500, 4000]);
        setMinBeds(0);
        setMinBaths(0);
        setSelectedTypes([]);
        setSeparateEntranceFilter('Any');
        setSearchArea(null);
        if (drawingShapeRef.current) { drawingShapeRef.current.setMap(null); drawingShapeRef.current = null; }
    };

    const toggleType = (type: string) => {
        if (selectedTypes.includes(type)) { setSelectedTypes(selectedTypes.filter(t => t !== type)); } 
        else { setSelectedTypes([...selectedTypes, type]); }
    };

    const renderPropertyTypeCard = (type: string, Icon: React.ElementType) => {
        const isSelected = selectedTypes.includes(type);
        return (
          <button onClick={() => toggleType(type)} className={`w-full flex items-center justify-between p-2 rounded-lg border transition-all duration-200 ${isSelected ? 'border-pink-500 bg-pink-50 dark:bg-pink-900/20 shadow-sm' : 'border-slate-200 dark:border-slate-700 hover:border-pink-300 bg-white dark:bg-slate-800'}`}>
            <div className="flex items-center gap-3">
                <div className={`w-10 h-8 flex items-center justify-center rounded ${isSelected ? 'bg-white/80 dark:bg-slate-800' : 'bg-slate-100 dark:bg-slate-700/50'}`}>
                    <Icon className={`w-6 h-6 ${isSelected ? 'text-pink-600 dark:text-pink-400' : 'text-slate-500 dark:text-slate-400'}`} accentClass={isSelected ? 'text-pink-400' : 'text-emerald-400'} />
                </div>
                <span className={`font-medium text-xs ${isSelected ? 'text-pink-900 dark:text-pink-100' : 'text-slate-700 dark:text-slate-200'}`}>{type}</span>
            </div>
          </button>
        );
    };

    const renderCounter = (label: string, value: number, onChange: (val: number) => void, Icon: React.ElementType) => (
        <div className="flex-1">
            <label className={SECTION_LABEL_CLASS}>{label}</label>
            <div className="flex items-center gap-2">
                <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm"><Icon className="w-6 h-6" accentClass="text-pink-400" /></div>
                <div className="flex-grow flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden p-1">
                    <button onClick={() => onChange(Math.max(0, value - 1))} className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 rounded text-slate-500 hover:text-pink-600">-</button>
                    <div className="flex-1 flex items-center justify-center font-bold text-sm text-slate-800 dark:text-white">{value === 0 ? 'Any' : `${value}+`}</div>
                    <button onClick={() => onChange(value + 1)} className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-700 rounded text-slate-500 hover:text-pink-600">+</button>
                </div>
            </div>
        </div>
    );

    const renderIconToggle = (label: string, value: string, onChange: (val: string) => void, Icon: React.ElementType) => (
        <div>
            <label className={SECTION_LABEL_CLASS}>{label}</label>
            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1 gap-1">
                {['Any', 'Yes', 'No'].map((opt) => (
                    <button key={opt} onClick={() => onChange(opt)} className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all ${value === opt ? 'bg-white dark:bg-slate-700 text-pink-600 dark:text-pink-400 shadow-sm ring-1 ring-pink-500/20' : 'text-slate-500 dark:text-slate-400'}`}>
                        {opt === 'Yes' && <Icon className="w-3 h-3" accentClass="text-pink-400" />}{opt}
                    </button>
                ))}
            </div>
        </div>
    );

    useEffect(() => {
        if (!mapContainerRef.current) return;
        let map: any;
        let resizeObserver: ResizeObserver | null = null;

        loadGoogleMaps().then((maps) => {
            if (!mapContainerRef.current) return;
            map = new maps.Map(mapContainerRef.current, { center: { lat: 53.5, lng: -113.55 }, zoom: 10, mapTypeControl: false, streetViewControl: false, fullscreenControl: false });

            (window as any).selectSalesProperty = (communityId: string, propertyId?: string) => {
                const community = COMMUNITIES.find(c => c.id === communityId);
                if (community) onSelectCommunity(community, propertyId);
            };

            const drawingManager = new maps.drawing.DrawingManager({
                drawingMode: null,
                drawingControl: true,
                drawingControlOptions: { position: maps.ControlPosition.TOP_RIGHT, drawingModes: ['polygon', 'rectangle'] },
                polygonOptions: { fillColor: '#ec4899', fillOpacity: 0.4, strokeColor: '#ec4899', strokeWeight: 3, editable: true, draggable: false },
                rectangleOptions: { fillColor: '#ec4899', fillOpacity: 0.4, strokeColor: '#ec4899', strokeWeight: 3, editable: true, draggable: false }
            });
            drawingManager.setMap(map);
            drawingManagerRef.current = drawingManager;

            maps.event.addListener(drawingManager, 'overlaycomplete', (event: any) => {
                if (drawingShapeRef.current) drawingShapeRef.current.setMap(null);
                drawingShapeRef.current = event.overlay;
                drawingManager.setDrawingMode(null);

                const updateArea = () => {
                    if (!drawingShapeRef.current) return setSearchArea(null);
                    if (event.type === 'polygon') {
                        const path = drawingShapeRef.current.getPath().getArray().map((p: any) => ({ lat: p.lat(), lng: p.lng() }));
                        setSearchArea(path);
                    } else {
                        const b = drawingShapeRef.current.getBounds();
                        const ne = b.getNorthEast(); const sw = b.getSouthWest();
                        setSearchArea([{ lat: ne.lat(), lng: ne.lng() }, { lat: ne.lat(), lng: sw.lng() }, { lat: sw.lat(), lng: sw.lng() }, { lat: sw.lat(), lng: ne.lng() }]);
                    }
                };

                updateArea();
                if (event.type === 'polygon') maps.event.addListener(drawingShapeRef.current.getPath(), 'set_at', updateArea);
                if (event.type === 'polygon') maps.event.addListener(drawingShapeRef.current.getPath(), 'insert_at', updateArea);
                if (event.type === 'rectangle') maps.event.addListener(drawingShapeRef.current, 'bounds_changed', updateArea);
            });

            setMapInstance(map);
            resizeObserver = new ResizeObserver(() => maps.event.trigger(map, 'resize'));
            resizeObserver.observe(mapContainerRef.current);
        });

        return () => {
            resizeObserver?.disconnect();
            markersRef.current.forEach((m: any) => m.setMap(null));
            if (drawingShapeRef.current) drawingShapeRef.current.setMap(null);
            if (drawingManagerRef.current) drawingManagerRef.current.setMap(null);
            setMapInstance(null);
        };
    }, [onSelectCommunity]);

    useEffect(() => {
        if (!mapInstance) return;
        markersRef.current.forEach(m => m.setMap(null));
        markersRef.current = [];

        filtered.forEach(item => {
            
            const popupContent = `
                <div class="bg-white dark:bg-slate-800 rounded-lg overflow-hidden min-w-[200px]">
                    <div class="bg-slate-900 text-white p-3"><h4 class="font-semibold text-sm font-serif">${item.address}</h4><p class="text-[10px] text-pink-400 font-bold uppercase tracking-wider">SOLD RECORD</p></div>
                    <div class="p-3 bg-white dark:bg-slate-800">
                        <div class="flex justify-between items-center mb-2">
                            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500">${item.community}</span>
                            <span class="font-bold text-slate-900 dark:text-white">${item.soldPrice}</span>
                        </div>
                        <button onclick="window.selectSalesProperty('${item.communityId}', '${item.id}')" class="w-full bg-pink-600 hover:bg-pink-700 text-white font-semibold py-2 rounded text-xs transition-colors shadow-sm">View Intelligence</button>
                    </div>
                </div>`;
            const marker = new (window as any).google.maps.Marker({
                position: { lat: item.lat, lng: item.lng },
                map: mapInstance,
                icon: { path: (window as any).google.maps.SymbolPath.CIRCLE, fillColor: '#ec4899', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2, scale: 7 }
            });
            const infoWindow = new (window as any).google.maps.InfoWindow({ content: popupContent });
            marker.addListener('click', () => infoWindow.open({ anchor: marker, map: mapInstance }));
            markersRef.current.push(marker);
        });
    }, [filtered, mapInstance]);

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-50 dark:bg-slate-950 overflow-hidden animate-fade-in relative">
            <div className="w-full lg:w-[420px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-10">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-slate-900 sticky top-0 z-20">
                     <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">Sold Records</h2>
                     <span className="text-xs font-medium bg-pink-100 dark:bg-pink-900 text-pink-700 dark:text-pink-300 px-2 py-0.5 rounded-full">{filtered.length} results</span>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-slate-50 dark:bg-slate-900/50">
                    <div className="space-y-4">
                        {filtered.map(item => (
                            <div 
                                key={item.id} 
                                onClick={() => {
                                    (window as any).selectSalesProperty(item.communityId, item.id);
                                }}
                                className="group relative bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:shadow-pink-900/5 hover:border-pink-500/50 transition-all duration-300 cursor-pointer"
                            >
                                <div className="flex justify-between items-start mb-1">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-pink-600 dark:text-pink-400 mb-2 block">
                                        {item.community}
                                    </span>
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border bg-slate-900 text-white border-slate-800">
                                        SOLD
                                    </span>
                                </div>
                                
                                <h4 className="font-serif font-bold text-lg text-slate-900 dark:text-white mb-1 group-hover:text-pink-600 transition-colors">
                                    {item.address}
                                </h4>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-5">
                                    {item.style} • {item.buildingType}
                                </p>

                                <div className="flex items-end justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                            <IconBedLarge className="w-3.5 h-3.5 text-slate-400" />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.beds}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                            <IconBathLarge className="w-3.5 h-3.5 text-slate-400" />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.baths}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase">SqFt</span>
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.sqft}</span>
                                        </div>
                                    </div>
                                    
                                    <div className="text-right">
                                        <span className="block text-xs text-slate-400 font-bold line-through mb-1 opacity-60 decoration-pink-500/50">{item.listPrice}</span>
                                        <span className="block text-lg font-bold text-slate-900 dark:text-white tracking-tight">{item.soldPrice}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                        {filtered.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                                <svg className="w-12 h-12 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                <p className="text-sm">No sold records found matching your criteria.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="hidden lg:block flex-1 relative bg-slate-100 dark:bg-slate-900">
                <div ref={mapContainerRef} className="absolute inset-0 z-0" />
                <div className="absolute top-4 right-4 z-[400] bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-700 p-3 rounded-xl shadow-lg">
                    <div className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-pink-600 shadow-sm"></div>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">Market History</span>
                    </div>
                </div>
                {!searchArea && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[400] bg-slate-900/80 backdrop-blur text-white px-6 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                        <svg className="w-4 h-4 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        Use drawing tools to encircle an area
                    </div>
                )}
            </div>

            <button 
                onClick={() => setIsFilterModalOpen(true)}
                className="absolute bottom-10 right-10 z-[500] w-16 h-16 bg-pink-600 text-white rounded-full shadow-2xl hover:scale-110 hover:shadow-pink-500/20 active:scale-95 transition-all flex items-center justify-center group"
            >
                <svg className="w-7 h-7 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
            </button>

            {isFilterModalOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsFilterModalOpen(false)}></div>
                    <div className="relative bg-white dark:bg-slate-900 rounded-3xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl animate-scale-in border border-slate-200 dark:border-slate-800">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">Market History Filters</h2>
                            <button onClick={resetFilters} className="text-xs font-bold text-pink-600 hover:text-pink-700 uppercase tracking-widest bg-pink-50 dark:bg-pink-900/30 px-3 py-1.5 rounded-full transition-colors">Reset</button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-8">
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Keywords</label>
                                        <div className="relative">
                                            <input type="text" placeholder="Search Address, Community..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-pink-500 outline-none transition-shadow" />
                                            <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                        </div>
                                    </div>
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Property Type</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            {renderPropertyTypeCard('Detached', IllustrationSingleFamily)}
                                            {renderPropertyTypeCard('Duplex', IllustrationDuplex)}
                                            {renderPropertyTypeCard('Townhouse', IllustrationTownhouse)}
                                            {renderPropertyTypeCard('Bungalow', IllustrationBungalow)}
                                        </div>
                                    </div>
                                    <div>
                                        <label className={SECTION_LABEL_CLASS}>Features</label>
                                        <div className="grid grid-cols-1 gap-4">
                                            {renderIconToggle("Separate Entrance", separateEntranceFilter, setSeparateEntranceFilter, IconDoor)}
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-8">
                                    <div className="space-y-6">
                                        <div><label className={SECTION_LABEL_CLASS}>Sold Price Range</label><DualRangeSlider min={300000} max={1200000} value={priceRange} onChange={setPriceRange} formatLabel={(v) => `$${(v/1000).toFixed(0)}k`} /></div>
                                        <div><label className={SECTION_LABEL_CLASS}>Square Footage</label><DualRangeSlider min={500} max={4000} value={sqftRange} onChange={setSqftRange} formatLabel={(v) => `${v} sf`} /></div>
                                    </div>
                                    <div className="space-y-4">
                                        {renderCounter("Bedrooms", minBeds, setMinBeds, IconBedLarge)}
                                        {renderCounter("Bathrooms", minBaths, setMinBaths, IconBathLarge)}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-900/50 rounded-b-3xl">
                            <button onClick={() => setIsFilterModalOpen(false)} className="bg-pink-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:shadow-pink-500/20 active:scale-95 transition-all">Show {filtered.length} Results</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};