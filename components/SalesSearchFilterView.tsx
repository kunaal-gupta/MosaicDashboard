
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { SALES_DATA, COMMUNITIES } from '../constants';
import { Community, SalesItem } from '../types';

declare const L: any;

interface ExtendedSalesItem extends SalesItem {
    lat: number;
    lng: number;
    communityId: string;
}

export const SalesSearchFilterView: React.FC<{ onSelectCommunity: (c: Community, propertyId?: string) => void }> = ({ onSelectCommunity }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const [mapInstance, setMapInstance] = useState<any>(null);
    const markersRef = useRef<any[]>([]);
    
    const allSales: ExtendedSalesItem[] = useMemo(() => {
        let items: ExtendedSalesItem[] = [];
        Object.entries(SALES_DATA).forEach(([commId, commSales]) => {
            const community = COMMUNITIES.find(c => c.id === commId);
            if (!community) return;
            
            commSales.forEach((item) => {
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
        if (!searchTerm) return allSales;
        const lower = searchTerm.toLowerCase();
        return allSales.filter(s => s.address.toLowerCase().includes(lower) || s.community.toLowerCase().includes(lower));
    }, [searchTerm, allSales]);

    // Map Initialization
    useEffect(() => {
        if (!mapContainerRef.current) return;
        const map = L.map(mapContainerRef.current, { center: [53.50, -113.55], zoom: 10, zoomControl: false });
        L.control.zoom({ position: 'topright' }).addTo(map);
        
        const tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
        L.tileLayer(tileUrl, { attribution: '&copy; CARTO', subdomains: 'abcd', maxZoom: 20 }).addTo(map);

        (window as any).selectSalesProperty = (communityId: string, propertyId?: string) => {
            const community = COMMUNITIES.find(c => c.id === communityId);
            if (community) onSelectCommunity(community, propertyId);
        };

        setMapInstance(map);
        const resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(mapContainerRef.current);
        return () => { resizeObserver.disconnect(); map.remove(); };
    }, []);

    // Update Map Markers
    useEffect(() => {
        if (!mapInstance) return;
        markersRef.current.forEach(m => m.remove());
        markersRef.current = [];

        filtered.forEach(item => {
            const markerHtml = `<div style="background-color: #ec4899; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`;
            const icon = L.divIcon({ className: 'custom-dot-marker', html: markerHtml, iconSize: [14, 14], iconAnchor: [7, 7] });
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
            const marker = L.marker([item.lat, item.lng], { icon })
                .bindPopup(popupContent, { closeButton: false, offset: L.point(0, -5) })
                .addTo(mapInstance);
            markersRef.current.push(marker);
        });
    }, [filtered, mapInstance]);

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-50 dark:bg-slate-950 overflow-hidden animate-fade-in relative">
            <div className="w-full lg:w-[420px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-10">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-20">
                    <h2 className="text-xl font-black font-serif text-slate-900 dark:text-white mb-4">Search Sold Records</h2>
                    <div className="relative">
                        <input 
                            type="text" 
                            placeholder="Search by address or community..." 
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-pink-500 outline-none"
                        />
                        <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-slate-50 dark:bg-slate-900/50">
                    {filtered.map(item => (
                        <div key={item.id} onClick={() => {
                            const c = COMMUNITIES.find(comm => comm.id === item.communityId);
                            if (c) onSelectCommunity(c, item.id);
                        }} className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm cursor-pointer hover:border-pink-500 transition-all group">
                            <div className="flex justify-between mb-2"><span className="text-[10px] font-black uppercase text-pink-600">{item.community}</span><span className="text-[10px] font-black uppercase bg-slate-900 text-white px-2 py-0.5 rounded">SOLD</span></div>
                            <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-pink-600 transition-colors">{item.address}</h4>
                            <div className="flex justify-between items-end mt-4"><span className="text-xs text-slate-400 font-bold line-through">{item.listPrice}</span><span className="text-lg font-black text-slate-950 dark:text-white">{item.soldPrice}</span></div>
                        </div>
                    ))}
                    {filtered.length === 0 && (
                        <div className="text-center py-12 text-slate-400 italic">No sold records found matching your search.</div>
                    )}
                </div>
            </div>
            {/* Functional Map Panel */}
            <div className="hidden lg:block flex-1 relative bg-slate-100 dark:bg-slate-900">
                <div ref={mapContainerRef} className="absolute inset-0 z-0" />
                <div className="absolute top-4 right-4 z-[400] bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200 dark:border-slate-700 p-3 rounded-xl shadow-lg">
                    <div className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-pink-600 shadow-sm"></div>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">Market History</span>
                    </div>
                </div>
            </div>
        </div>
    );
};
