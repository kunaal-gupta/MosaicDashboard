
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Community, SalesItem } from '../types';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
}

// --- Sorting Types ---
type SalesSortKey = 'address' | 'soldPrice' | 'dom' | 'sqft' | 'buildingType' | 'beds';
interface SalesSortConfig {
  key: SalesSortKey;
  direction: 'asc' | 'desc';
}

// --- Icons ---
const BedIcon = () => (
    <svg className="w-3.5 h-3.5 text-slate-400 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
    </svg>
);
  
const BathIcon = () => (
    <svg className="w-3.5 h-3.5 text-slate-400 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
);
  
const AreaIcon = () => (
    <svg className="w-3.5 h-3.5 text-slate-400 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
    </svg>
);

const SortIcon = ({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) => (
    <svg className={`w-3 h-3 ml-1 transition-all transform ${active ? 'text-pink-600 dark:text-pink-400' : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100'} ${active && direction === 'desc' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
    </svg>
);

// --- Row Component ---
const SalesRow: React.FC<{ item: SalesItem; index: number }> = ({ item, index }) => {
    const [isOpen, setIsOpen] = useState(false);
    const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address}, ${item.community}, AB`)}`;

    return (
        <React.Fragment>
            <tr 
                onClick={() => setIsOpen(!isOpen)}
                className={`group cursor-pointer transition-all duration-200 animate-slide-up ${isOpen ? 'bg-pink-50/50 dark:bg-pink-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800'} border-b border-slate-100 dark:border-slate-800 last:border-0`}
                style={{ animationDelay: `${index * 40}ms` }}
            >
                <td className="p-4">
                    <button className={`p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-transform duration-300 ${isOpen ? 'rotate-180 bg-slate-200 dark:bg-slate-700' : ''}`}>
                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                    </button>
                </td>
                <td className="p-4">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-900 text-white shadow-sm border border-slate-800">SOLD</span>
                </td>
                <td className="p-4">
                    <div className="font-bold text-slate-900 dark:text-white group-hover:text-pink-600 transition-colors">{item.address}</div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{item.community}</div>
                </td>
                <td className="p-4">
                    <div className="font-black text-slate-950 dark:text-white text-base">{item.soldPrice}</div>
                    <div className="text-[10px] text-slate-400 line-through decoration-pink-500/30 font-bold">{item.listPrice}</div>
                </td>
                <td className="p-4">
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-200">{item.dom} <span className="text-[10px] text-slate-400 font-medium">days</span></div>
                </td>
                <td className="p-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {item.buildingType}
                </td>
                <td className="p-4">
                    <div className="flex gap-3 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        <span className="flex items-center bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                            <BedIcon /> {item.beds}
                        </span>
                        <span className="flex items-center bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                            <BathIcon /> {item.baths}
                        </span>
                        <span className="flex items-center bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">
                            <AreaIcon /> {item.sqft}
                        </span>
                    </div>
                </td>
            </tr>

            {isOpen && (
                <tr className="bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-700">
                    <td colSpan={7} className="p-0">
                        <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-8 animate-slide-up">
                            {/* Property Details */}
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-pink-600 mb-2">Historical Features</h4>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1">
                                        <span className="text-slate-500">Home Style</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{item.style}</span>
                                    </div>
                                    <div className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1">
                                        <span className="text-slate-500">Basement</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{item.basement}</span>
                                    </div>
                                    <div className="flex justify-between text-xs border-b border-slate-100 dark:border-slate-800 pb-1">
                                        <span className="text-slate-500">Side Entrance</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{item.separateEntrance || 'No'}</span>
                                    </div>
                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">Den Level</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{item.denLevel || 'None'}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Analytics Card */}
                            <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Market Context</h4>
                                        <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">Pricing Accuracy</p>
                                    </div>
                                    <div className="text-right">
                                        {(() => {
                                            const sold = parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0;
                                            const list = parseInt(item.listPrice.replace(/[^0-9]/g, '')) || 0;
                                            const ratio = ((sold / list) * 100).toFixed(1);
                                            return (
                                                <>
                                                    <div className="text-lg font-black text-pink-600">{ratio}%</div>
                                                    <div className="text-[9px] font-bold text-slate-400 uppercase">Sold/List Ratio</div>
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                                    <div className="bg-pink-500 h-full rounded-full transition-all duration-1000" style={{ width: `${(parseInt(item.soldPrice.replace(/[^0-9]/g, '')) / parseInt(item.listPrice.replace(/[^0-9]/g, ''))) * 100}%` }}></div>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-4 leading-relaxed italic">
                                    This property sold for {item.soldPrice} in {item.dom} days. This represents a high market velocity for the {item.community} area.
                                </p>
                            </div>

                            {/* Actions */}
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Intelligence Tools</h4>
                                <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-bold text-pink-600 hover:underline">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    Verify on Google Maps
                                </a>
                                <button className="w-full mt-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-2 rounded-xl text-xs hover:bg-black transition-colors shadow-lg">
                                    Generate CMA Report
                                </button>
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </React.Fragment>
    );
};

// --- Custom Dual Range Slider ---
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

const StatusPieChart = ({ data }: any) => {
  const total = data.reduce((acc: number, item: any) => acc + item.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;
  return (
    <div className="flex items-center gap-6">
      <div className="relative w-32 h-32 flex-shrink-0">
        <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full drop-shadow-lg">
          {data.map((item: any, index: number) => {
            const strokeDasharray = `${(item.value / total) * circumference} ${circumference}`;
            const strokeDashoffset = -currentOffset;
            currentOffset += (item.value / total) * circumference;
            return <circle key={index} cx="50" cy="50" r={radius} fill="transparent" stroke={item.color} strokeWidth="12" strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} className="animate-fade-in" />;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900 dark:text-white leading-none">{total}</span>
          <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wide">Sold</span>
        </div>
      </div>
      <div className="space-y-2 flex-1">
        {data.map((item: any, index: number) => (
          <div key={index} className="flex items-center text-xs">
            <span className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: item.color }}></span>
            <span className="text-slate-600 dark:text-slate-400 font-medium truncate">{item.label}</span>
            <span className="ml-auto font-bold text-slate-900 dark:text-white">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SalesDetail: React.FC<SalesDetailProps> = ({ community, onBack, salesData }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [priceRange, setPriceRange] = useState<[number, number]>([300000, 1000000]);
  const [sqftRange, setSqftRange] = useState<[number, number]>([500, 4000]);
  const [minBeds, setMinBeds] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [sortConfig, setSortConfig] = useState<SalesSortConfig>({ key: 'soldPrice', direction: 'desc' });

  const handleSort = (key: SalesSortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filteredSales = useMemo(() => {
    let result = salesData.filter(s => {
      if (searchTerm) {
          const lower = searchTerm.toLowerCase();
          if (!s.address.toLowerCase().includes(lower) && !s.community.toLowerCase().includes(lower)) return false;
      }
      const price = parseInt(s.soldPrice.replace(/[^0-9]/g, '')) || 0;
      if (price < priceRange[0] || price > priceRange[1]) return false;
      if (s.sqft < sqftRange[0] || s.sqft > sqftRange[1]) return false;
      if (s.beds < minBeds) return false;
      return true;
    });

    // Sorting Logic
    result = [...result].sort((a, b) => {
        let aVal: any;
        let bVal: any;

        switch (sortConfig.key) {
            case 'soldPrice':
                aVal = parseInt(a.soldPrice.replace(/[^0-9]/g, '')) || 0;
                bVal = parseInt(b.soldPrice.replace(/[^0-9]/g, '')) || 0;
                break;
            case 'address':
                aVal = a.address.toLowerCase();
                bVal = b.address.toLowerCase();
                break;
            case 'dom':
                aVal = a.dom;
                bVal = b.dom;
                break;
            case 'sqft':
                aVal = a.sqft;
                bVal = b.sqft;
                break;
            case 'buildingType':
                aVal = a.buildingType.toLowerCase();
                bVal = b.buildingType.toLowerCase();
                break;
            default:
                aVal = a.beds;
                bVal = b.beds;
        }

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    });

    return result;
  }, [searchTerm, salesData, priceRange, sqftRange, minBeds, sortConfig]);

  const stats = useMemo(() => {
    const total = filteredSales.length;
    const prices = filteredSales.map(s => parseInt(s.soldPrice.replace(/[^0-9]/g, ''))).filter(p => !isNaN(p));
    const avgSold = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
    const doms = filteredSales.map(s => s.dom).filter(d => !isNaN(d));
    const avgDom = doms.length ? Math.round(doms.reduce((a, b) => a + b, 0) / doms.length) : 0;

    const typeCounts: Record<string, number> = {};
    filteredSales.forEach(s => { typeCounts[s.buildingType] = (typeCounts[s.buildingType] || 0) + 1; });
    const typeData = Object.entries(typeCounts).map(([label, value], i) => ({ label, value, color: ['#ec4899', '#3b82f6', '#10b981', '#f59e0b'][i % 4] }));

    return { total, avgSold, avgDom, typeData };
  }, [filteredSales]);

  const handleDownloadPDF = () => {
    setIsGeneratingPdf(true);
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFillColor(236, 72, 153); 
    doc.rect(0, 0, 297, 20, "F"); 
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("MOZAIC MARKET DATA REPORT", 14, 13);
    doc.setTextColor(33, 33, 33);
    doc.text(`${community.name.toUpperCase()} - Historical Sold Records`, 14, 35);
    
    autoTable(doc, {
        startY: 50,
        head: [['Community', 'Address', 'Sold Price', 'DOM', 'Beds', 'Baths', 'SqFt', 'Type', 'Style']],
        body: filteredSales.map(s => [s.community, s.address, s.soldPrice, s.dom, s.beds, s.baths, s.sqft, s.buildingType, s.style]),
        headStyles: { fillColor: [236, 72, 153] }
    });
    doc.save(`${community.name}_Sold_Data.pdf`);
    setIsGeneratingPdf(false);
  };

  const renderSortableHeader = (label: string, key: SalesSortKey) => (
    <th 
        onClick={() => handleSort(key)}
        className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none"
    >
        <div className="flex items-center gap-1">
            <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">{label}</span>
            <SortIcon active={sortConfig.key === key} direction={sortConfig.direction} />
        </div>
    </th>
  );

  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-screen pb-12 transition-colors duration-300 animate-fade-in">
      <div className="bg-white/95 backdrop-blur dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 sticky top-16 z-30">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button onClick={onBack} className="mr-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-all hover:-translate-x-1"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg></button>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-serif text-slate-900 dark:text-white">{community.name} Sold Records</h1>
                    <p className="text-xs text-slate-500">Market Intelligence • {community.type}</p>
                </div>
            </div>
            <div className="flex gap-3 w-full md:w-auto">
                <button onClick={() => setShowFilters(!showFilters)} className={`px-4 py-2 border rounded-lg text-sm font-bold transition-all ${showFilters ? 'bg-pink-50 border-pink-500 text-pink-600' : 'bg-white border-slate-200 text-slate-600'}`}>
                    Filters
                </button>
                <button onClick={handleDownloadPDF} disabled={isGeneratingPdf} className="bg-pink-600 text-white px-6 py-2 rounded-lg text-sm font-bold shadow-lg hover:bg-pink-700 transition-all disabled:opacity-50">
                    {isGeneratingPdf ? 'Working...' : 'Export Data'}
                </button>
            </div>
        </div>
        {showFilters && (
            <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-6 animate-fade-in">
                <div className="max-w-[1400px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Sold Price Range</label>
                        <DualRangeSlider min={300000} max={1200000} value={priceRange} onChange={setPriceRange} formatLabel={v => `$${(v/1000).toFixed(0)}k`} />
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Square Footage</label>
                        <DualRangeSlider min={500} max={4000} value={sqftRange} onChange={setSqftRange} formatLabel={v => `${v} sf`} />
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-3">Min Bedrooms</label>
                        <div className="flex bg-white dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
                            {[0, 1, 2, 3, 4, 5].map(v => (
                                <button key={v} onClick={() => setMinBeds(v)} className={`flex-1 py-1 rounded text-xs font-bold transition-all ${minBeds === v ? 'bg-pink-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}>{v === 0 ? 'Any' : `${v}+`}</button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Keyword Search</label>
                        <input type="text" placeholder="Address..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none" />
                    </div>
                </div>
            </div>
        )}
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-center">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Pricing Analytics</h3>
                <div className="flex items-baseline gap-2 mb-1"><span className="text-4xl font-bold text-slate-900 dark:text-white">${stats.avgSold.toLocaleString()}</span><span className="text-xs text-pink-600 font-bold">Avg Sale</span></div>
                <p className="text-xs text-slate-400">across {stats.total} matching records</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Volume by Type</h3>
                <StatusPieChart data={stats.typeData} />
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-center">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Market Velocity</h3>
                <div className="flex items-baseline gap-2 mb-1"><span className="text-4xl font-bold text-slate-900 dark:text-white">{stats.avgDom}</span><span className="text-xs text-emerald-600 font-bold">Avg DOM</span></div>
                <p className="text-xs text-slate-400">Days on market average</p>
            </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1200px]">
                    <thead>
                        <tr className="bg-[#ccff00] border-b-2 border-slate-900">
                            <th className="p-4 w-12">{/* Expand Toggle */}</th>
                            <th className="p-4 w-20 text-[10px] font-black uppercase text-slate-950 tracking-tighter">Status</th>
                            {renderSortableHeader('Address', 'address')}
                            {renderSortableHeader('Sold / List Price', 'soldPrice')}
                            {renderSortableHeader('Days On Market', 'dom')}
                            {renderSortableHeader('Type', 'buildingType')}
                            {renderSortableHeader('Features', 'sqft')}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredSales.map((item, idx) => (
                            <SalesRow key={item.id} item={item} index={idx} />
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
    </div>
  );
};
