
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Community, SalesItem } from '../types';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
}

// --- Custom Dual Range Slider Component (Duplicate for local robustness) ---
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

  const filteredSales = useMemo(() => {
    return salesData.filter(s => {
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
  }, [searchTerm, salesData, priceRange, sqftRange, minBeds]);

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
                <table className="w-full text-left border-collapse min-w-[1600px]">
                    <thead>
                        <tr className="bg-[#ccff00] border-b-2 border-slate-900">
                            {['Community', 'Address', 'List Price', 'Sold Price', 'Days On Market', 'Beds', 'Baths', 'Size (sq ft)', 'Building Type', 'Style', 'Basement', 'Separate Entrance', 'Den Level'].map(h => (
                                <th key={h} className="p-4 text-[10px] font-black uppercase text-slate-950 tracking-tighter whitespace-nowrap">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredSales.map((item, idx) => (
                            <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors animate-slide-up" style={{ animationDelay: `${idx * 40}ms` }}>
                                <td className="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{item.community}</td>
                                <td className="p-4 text-xs font-medium text-slate-600 dark:text-slate-400">{item.address}</td>
                                <td className="p-4 text-xs font-bold text-slate-400 line-through decoration-pink-500/50">{item.listPrice}</td>
                                <td className="p-4 text-sm font-black text-slate-950 dark:text-white">{item.soldPrice}</td>
                                <td className="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{item.dom}</td>
                                <td className="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{item.beds}</td>
                                <td className="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{item.baths}</td>
                                <td className="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{item.sqft.toLocaleString()}</td>
                                <td className="p-4 text-xs font-medium text-slate-600 dark:text-slate-400 max-w-[120px] leading-tight">{item.buildingType}</td>
                                <td className="p-4 text-xs font-medium text-slate-600 dark:text-slate-400">{item.style}</td>
                                <td className="p-4 text-xs font-medium text-slate-600 dark:text-slate-400">{item.basement}</td>
                                <td className="p-4 text-xs font-bold text-slate-800 dark:text-slate-200">{item.separateEntrance || '—'}</td>
                                <td className="p-4 text-xs font-medium text-slate-600 dark:text-slate-400">{item.denLevel || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
    </div>
  );
};
