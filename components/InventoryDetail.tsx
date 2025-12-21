
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Community, InventoryItem } from '../types';
import { REGION_MAPPING } from '../constants';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface InventoryDetailProps {
  community: Community;
  onBack: () => void;
  initialExpandedPropertyId?: string;
  inventoryData: InventoryItem[];
}

// --- Custom Dual Range Slider ---
const DualRangeSlider = ({ min, max, step = 1, value, onChange, formatLabel }: { 
  min: number, 
  max: number, 
  step?: number,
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
          <div ref={range} className="absolute h-1.5 rounded-full bg-emerald-500 z-10" />
       </div>
       <input type="range" min={min} max={max} step={step} value={minVal} onChange={(e) => onChange([Math.min(+e.target.value, maxVal - step), maxVal])} className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none" style={{ height: '0', top: '12px' }} />
       <div className="absolute top-2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5" style={{ left: `${getPercent(minVal)}%` }} />
       <input type="range" min={min} max={max} step={step} value={maxVal} onChange={(e) => onChange([minVal, Math.max(+e.target.value, minVal + step)])} className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none" style={{ height: '0', top: '12px' }} />
       <div className="absolute top-2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5" style={{ left: `${getPercent(maxVal)}%` }} />
       <div className="flex justify-between mt-3 text-[10px] font-bold text-slate-500 dark:text-slate-400"><span>{formatLabel(minVal)}</span><span>{formatLabel(maxVal)}</span></div>
    </div>
  );
};

const BedIcon = () => (
  <svg className="w-3.5 h-3.5 text-slate-400 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" /></svg>
);
const BathIcon = () => (
  <svg className="w-3.5 h-3.5 text-slate-400 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
);
const AreaIcon = () => (
  <svg className="w-3.5 h-3.5 text-slate-400 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
);

const InventoryRow: React.FC<{ item: InventoryItem; index: number; context: string; defaultOpen?: boolean }> = ({ item, index, context, defaultOpen = false }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const rowRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => { if (defaultOpen && rowRef.current) setTimeout(() => rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300); }, [defaultOpen]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Available': return 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/30';
      case 'Pending': return 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-900/30';
      case 'Sold': return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <React.Fragment>
      <tr ref={rowRef} onClick={() => setIsOpen(!isOpen)} className={`group cursor-pointer transition-all duration-200 border-b border-slate-100 dark:border-slate-800 last:border-0 ${isOpen ? 'bg-slate-50 dark:bg-slate-800/20' : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/10'}`}>
        <td className="p-4 w-12">
            <button className={`p-1 rounded transition-all duration-300 ${isOpen ? 'rotate-180 bg-slate-900 text-white' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
            </button>
        </td>
        <td className="p-4 w-28"><span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-widest border ${getStatusColor(item.status)}`}>{item.status}</span></td>
        <td className="p-4"><div className="font-bold text-sm text-slate-900 dark:text-white font-serif tracking-tight">{item.address}</div><div className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{item.blockLot}</div></td>
        <td className="p-4 text-sm font-medium text-slate-700 dark:text-slate-300">{item.model}</td>
        <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tighter">{item.type}</td>
        <td className="p-4 text-sm font-black text-slate-900 dark:text-white">{item.price}</td>
        <td className="p-4">
          <div className="flex gap-3 text-xs font-bold text-slate-500 dark:text-slate-400">
            <span className="flex items-center bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-sm"><BedIcon /> {item.bed}</span>
            <span className="flex items-center bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-sm"><BathIcon /> {item.bath}</span>
            <span className="flex items-center bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-sm"><AreaIcon /> {item.sqft}</span>
          </div>
        </td>
      </tr>
      {isOpen && (
        <tr className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 animate-fade-in">
          <td colSpan={7} className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-emerald-600 mb-2 border-b border-emerald-100 dark:border-emerald-900/30 pb-2">Technical Summary</h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between pb-1.5 border-b border-slate-50 dark:border-slate-800"><span className="text-slate-400 font-bold uppercase tracking-tighter">Interior Style</span><span className="font-bold text-slate-900 dark:text-white">{item.interior}</span></div>
                    <div className="flex justify-between pb-1.5 border-b border-slate-50 dark:border-slate-800"><span className="text-slate-400 font-bold uppercase tracking-tighter">Garage Node</span><span className="font-bold text-slate-900 dark:text-white">{item.garageType}</span></div>
                    <div className="flex justify-between pb-1.5 border-b border-slate-50 dark:border-slate-800"><span className="text-slate-400 font-bold uppercase tracking-tighter">Landscaped</span><span className="font-bold text-slate-900 dark:text-white">{item.landscaped}</span></div>
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Availability Window</h4>
                    <div className="text-xl font-black text-emerald-600 mb-2">{item.possession}</div>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mb-4"><div className="bg-emerald-500 h-full w-2/3"></div></div>
                    <p className="text-[10px] text-slate-500 leading-relaxed font-bold uppercase tracking-tighter">Asset ready for physical occupancy within target timeframe.</p>
                </div>
                <div className="flex flex-col justify-between space-y-4">
                    <button className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-4 rounded-2xl text-[10px] uppercase tracking-[0.2em] shadow-lg hover:shadow-2xl transition-all">Download Documentation</button>
                    <button className="w-full bg-emerald-600 text-white font-bold py-4 rounded-2xl text-[10px] uppercase tracking-[0.2em] shadow-lg hover:bg-emerald-700 transition-all">Submit Node Inquiry</button>
                </div>
            </div>
          </td>
        </tr>
      )}
    </React.Fragment>
  );
};

export const InventoryDetail: React.FC<InventoryDetailProps> = ({ community, onBack, initialExpandedPropertyId, inventoryData }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const filtered = useMemo(() => {
    let res = [...inventoryData];
    if (searchTerm) {
        const low = searchTerm.toLowerCase();
        res = res.filter(i => i.address.toLowerCase().includes(low) || i.model.toLowerCase().includes(low));
    }
    if (statusFilter !== 'All') res = res.filter(i => i.status === statusFilter);
    return res;
  }, [searchTerm, statusFilter, inventoryData]);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-screen pb-12 transition-colors duration-300 animate-fade-in">
      <div className="bg-white/95 backdrop-blur dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 sticky top-16 z-30 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button onClick={onBack} className="mr-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 transition-all shadow-sm"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg></button>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">{community.name} Inventory</h1>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">{REGION_MAPPING[community.name]} Dashboard</p>
                </div>
            </div>
            <div className="flex gap-3 w-full md:w-auto">
                <input type="text" placeholder="Locate address..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="flex-1 px-5 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold outline-none" />
                <button className="bg-slate-900 dark:bg-emerald-600 text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg">Generate Report</button>
            </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl shadow-slate-200/50 border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse min-w-[1000px]">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950/50 border-b-2 border-slate-100 dark:border-slate-800">
                            <th className="p-5 w-12"></th>
                            <th className="p-5 w-28 text-[10px] font-black uppercase text-slate-400 tracking-widest">Node Status</th>
                            <th className="p-5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Asset Location</th>
                            <th className="p-5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Model Identity</th>
                            <th className="p-5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Classification</th>
                            <th className="p-5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Market Value</th>
                            <th className="p-5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Site Specs</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filtered.map((item, idx) => (
                            <InventoryRow key={item.id} item={item} index={idx} context={community.name} defaultOpen={initialExpandedPropertyId === item.id} />
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
    </div>
  );
};
