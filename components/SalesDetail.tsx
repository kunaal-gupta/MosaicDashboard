
import React, { useState, useMemo } from 'react';
import { Community, SalesItem } from '../types';

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
}

type SalesSortKey = 'address' | 'soldPrice' | 'dom' | 'sqft' | 'buildingType' | 'beds';
interface SalesSortConfig {
  key: SalesSortKey;
  direction: 'asc' | 'desc';
}

// Region mapping logic based on sub-market regions
const getRegion = (communityName: string): string => {
    const name = communityName.toLowerCase();
    if (name.includes('sherwood') || name.includes('cambrian') || name.includes('hearthstone')) return 'Sherwood Park';
    if (name.includes('beaumont') || name.includes('elan')) return 'Beaumont';
    if (name.includes('charlesworth') || name.includes('alces') || name.includes('aster') || name.includes('mattson') || name.includes('walker') || name.includes('laurel')) return 'South East Edmonton';
    if (name.includes('keswick') || name.includes('glenridding') || name.includes('stillwater') || name.includes('ambleside')) return 'South West Edmonton';
    if (name.includes('edgemont') || name.includes('kinglet') || name.includes('cherot') || name.includes('copperhaven')) return 'West Edmonton';
    return 'Other Regions';
};

const BedIcon = () => (
    <svg className="w-3.5 h-3.5 text-slate-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
    </svg>
);
  
const BathIcon = () => (
    <svg className="w-3.5 h-3.5 text-slate-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
);
  
const AreaIcon = () => (
    <svg className="w-3.5 h-3.5 text-slate-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
    </svg>
);

const SortIcon = ({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) => (
    <svg className={`w-3 h-3 ml-1.5 transition-all transform ${active ? 'text-slate-950 opacity-100' : 'text-slate-400 opacity-20'} ${active && direction === 'desc' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 15l7-7 7 7" />
    </svg>
);

const SalesRow: React.FC<{ item: SalesItem; index: number }> = ({ item, index }) => {
    const [isOpen, setIsOpen] = useState(false);
    const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address}, ${item.community}, AB`)}`;

    return (
        <React.Fragment>
            <tr 
                onClick={() => setIsOpen(!isOpen)}
                className={`group cursor-pointer transition-all duration-200 border-b border-slate-100 dark:border-slate-800 last:border-0 ${isOpen ? 'bg-pink-50/40 dark:bg-pink-900/10' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'}`}
            >
                <td className="p-4 w-12 text-center">
                    <div className={`inline-flex p-2 rounded-lg transition-all duration-300 ${isOpen ? 'rotate-180 bg-pink-600 text-white' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                    </div>
                </td>
                <td className="p-4 w-24">
                    <span className="inline-block px-2.5 py-1 rounded bg-slate-950 text-white text-[10px] font-black tracking-widest">SOLD</span>
                </td>
                <td className="p-4 text-sm font-bold text-slate-900 dark:text-white group-hover:text-pink-600 transition-colors">
                    {item.address}
                </td>
                <td className="p-4 text-sm font-bold text-slate-950 dark:text-white text-right">
                    ${(parseInt(item.soldPrice.replace(/\D/g, ''))/1000).toFixed(0)}k
                </td>
                <td className="p-4 text-sm font-medium text-slate-900 dark:text-slate-100 text-center">
                    {item.dom} <span className="text-[10px] text-slate-400 uppercase font-bold ml-1">Days</span>
                </td>
                <td className="p-4 text-sm text-slate-600 dark:text-slate-300">
                    {item.buildingType.replace('Detached ', '')}
                </td>
                <td className="p-4">
                    <div className="flex items-center gap-3 text-sm font-bold text-slate-500">
                        <span className="flex items-center bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-sm"><BedIcon /> {item.beds}</span>
                        <span className="flex items-center bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-sm"><BathIcon /> {item.baths}</span>
                        <span className="flex items-center bg-white dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 shadow-sm"><AreaIcon /> {item.sqft}</span>
                    </div>
                </td>
            </tr>

            {isOpen && (
                <tr className="bg-white/50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800">
                    <td colSpan={7} className="p-0">
                        <div className="p-8 grid grid-cols-1 md:grid-cols-12 gap-10 animate-fade-in">
                            <div className="md:col-span-3 space-y-5">
                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-pink-600 mb-2 border-b border-pink-100 dark:border-pink-900/30 pb-2">Record Spec</h4>
                                <div className="space-y-3">
                                    {[
                                        { label: 'Sub-Market', val: item.community },
                                        { label: 'Style', val: item.style },
                                        { label: 'Basement', val: item.basement },
                                        { label: 'Side Entry', val: item.separateEntrance || 'N/A' }
                                    ].map((spec, i) => (
                                        <div key={i} className="flex justify-between items-center text-sm pb-1.5 border-b border-slate-100 dark:border-slate-900">
                                            <span className="text-slate-400 font-medium uppercase text-[10px] tracking-tight">{spec.label}</span>
                                            <span className="font-bold text-slate-900 dark:text-white">{spec.val}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="md:col-span-6 bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 shadow-xl">
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em]">Listing Accuracy</h4>
                                        <p className="text-lg font-bold text-slate-900 dark:text-white">Price Retention</p>
                                    </div>
                                    <div className="text-right">
                                        {(() => {
                                            const sold = parseInt(item.soldPrice.replace(/\D/g, '')) || 0;
                                            const list = parseInt(item.listPrice.replace(/\D/g, '')) || 1;
                                            const ratio = ((sold / list) * 100).toFixed(1);
                                            return <div className="text-3xl font-black text-slate-950 dark:text-white tracking-tighter">{ratio}%</div>;
                                        })()}
                                        <div className="text-[9px] font-black text-pink-600 uppercase tracking-widest">Sold vs List</div>
                                    </div>
                                </div>
                                <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden shadow-inner">
                                    <div 
                                        className="h-full bg-gradient-to-r from-pink-600 to-pink-400 transition-all duration-1000 ease-out" 
                                        style={{ width: `${Math.min(100, (parseInt(item.soldPrice.replace(/\D/g, '')) / parseInt(item.listPrice.replace(/\D/g, ''))) * 100)}%` }}
                                    ></div>
                                </div>
                                <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-sm text-slate-500 italic">
                                    Historical closing data extracted from sub-market cluster {getRegion(item.community)}.
                                </div>
                            </div>

                            <div className="md:col-span-3 flex flex-col justify-between">
                                <div>
                                    <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 border-b border-slate-100 dark:border-slate-800 pb-2">Verification</h4>
                                    <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-pink-600 hover:text-white hover:bg-pink-600 transition-all py-4 px-5 bg-pink-50 dark:bg-pink-900/20 rounded-2xl border border-pink-100 dark:border-pink-900/30">
                                        Inspect Map Location
                                    </a>
                                </div>
                                <button className="w-full mt-4 bg-slate-950 dark:bg-white text-white dark:text-slate-900 font-bold py-4 rounded-2xl text-[10px] uppercase tracking-[0.2em] hover:shadow-lg active:scale-[0.98] transition-all">
                                    Export CMA Data
                                </button>
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </React.Fragment>
    );
};

export const SalesDetail: React.FC<SalesDetailProps> = ({ community, onBack, salesData }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<SalesSortConfig>({ key: 'soldPrice', direction: 'desc' });

  const handleSort = (key: SalesSortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const groupedSales = useMemo(() => {
    let result = salesData.filter(s => {
      if (!searchTerm) return true;
      const lower = searchTerm.toLowerCase();
      return s.address.toLowerCase().includes(lower) || s.community.toLowerCase().includes(lower);
    });

    result = [...result].sort((a, b) => {
        let aVal: any, bVal: any;
        switch (sortConfig.key) {
            case 'soldPrice': aVal = parseInt(a.soldPrice.replace(/\D/g, '')); bVal = parseInt(b.soldPrice.replace(/\D/g, '')); break;
            case 'address': aVal = a.address.toLowerCase(); bVal = b.address.toLowerCase(); break;
            case 'dom': aVal = a.dom; bVal = b.dom; break;
            case 'sqft': aVal = a.sqft; bVal = b.sqft; break;
            case 'buildingType': aVal = a.buildingType.toLowerCase(); bVal = b.buildingType.toLowerCase(); break;
            default: aVal = a.beds; bVal = b.beds;
        }
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    });

    const groups: Record<string, SalesItem[]> = {
        'South East Edmonton': [],
        'South West Edmonton': [],
        'West Edmonton': [],
        'Sherwood Park': [],
        'Beaumont': []
    };

    result.forEach(item => {
        const region = getRegion(item.community);
        if (groups[region]) {
            groups[region].push(item);
        } else {
            if (!groups['Other Regions']) groups['Other Regions'] = [];
            groups['Other Regions'].push(item);
        }
    });

    return Object.entries(groups).filter(([_, items]) => items.length > 0);
  }, [searchTerm, salesData, sortConfig]);

  const renderSortableHeader = (label: string, key: SalesSortKey, align: 'left' | 'center' | 'right' = 'left') => (
    <th onClick={() => handleSort(key)} className={`p-5 cursor-pointer hover:bg-black/10 transition-colors group select-none ${align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left'}`}>
        <div className={`flex items-center gap-1 ${align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start'}`}>
            <span className="text-[11px] font-black uppercase text-slate-950 tracking-[0.15em]">{label}</span>
            <SortIcon active={sortConfig.key === key} direction={sortConfig.direction} />
        </div>
    </th>
  );

  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-screen pb-12 transition-colors duration-300 animate-fade-in">
      <div className="bg-white/95 backdrop-blur dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 sticky top-16 z-30 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button onClick={onBack} className="mr-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 transition-all hover:-translate-x-1 shadow-sm"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg></button>
                <div><h1 className="text-xl md:text-2xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">{community.name} Sold Log</h1><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Market Intelligence Snapshot</p></div>
            </div>
            <div className="relative w-full md:w-80">
                <input type="text" placeholder="Locate address in cluster..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-pink-500 transition-all" />
                <svg className="w-4 h-4 text-slate-400 absolute right-5 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        <div className="bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse min-w-[1100px]">
                    <thead>
                        <tr className="bg-[#ccff00] border-b-4 border-slate-950">
                            <th className="p-5 w-12">{/* Detail Toggle */}</th>
                            <th className="p-5 w-24 text-[11px] font-black uppercase text-slate-950 tracking-[0.2em]">Tag</th>
                            {renderSortableHeader('Asset Detail', 'address')}
                            {renderSortableHeader('Final Value', 'soldPrice', 'right')}
                            {renderSortableHeader('Mkt Cycle', 'dom', 'center')}
                            {renderSortableHeader('Class', 'buildingType')}
                            {renderSortableHeader('Specs', 'sqft')}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {groupedSales.map(([region, items]) => (
                            <React.Fragment key={region}>
                                <tr className="bg-slate-100/50 dark:bg-slate-800/80 border-y border-slate-200 dark:border-slate-700">
                                    <td colSpan={7} className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <span className="w-1.5 h-6 bg-slate-950 dark:bg-white rounded-full"></span>
                                            <span className="text-[12px] font-black uppercase tracking-[0.3em] text-slate-950 dark:text-white">{region}</span>
                                            <span className="px-3 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-500 uppercase">{items.length} Transactions</span>
                                        </div>
                                    </td>
                                </tr>
                                {items.map((item, idx) => (
                                    <SalesRow key={item.id} item={item} index={idx} />
                                ))}
                            </React.Fragment>
                        ))}
                        {groupedSales.length === 0 && (
                            <tr>
                                <td colSpan={7} className="p-32 text-center text-slate-400 font-bold uppercase tracking-widest text-sm bg-slate-50 dark:bg-slate-950/50">
                                    No records match your query in this sector.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
    </div>
  );
};
