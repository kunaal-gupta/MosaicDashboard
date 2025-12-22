
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Community, SalesItem } from '../types';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
}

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

// --- Analytic Components ---
const StatusPieChart = ({ data }: { data: { label: string; value: number; color: string }[] }) => {
  const total = data.reduce((acc, item) => acc + item.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  if (total === 0) return <div className="text-gray-400 text-xs text-center p-4">No Data</div>;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-32 h-32 flex-shrink-0">
        <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full drop-shadow-lg">
          {data.map((item, index) => {
            const strokeDasharray = `${(item.value / total) * circumference} ${circumference}`;
            const strokeDashoffset = -currentOffset;
            currentOffset += (item.value / total) * circumference;
            return (
              <circle
                key={index}
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth="12"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out hover:stroke-[14] cursor-pointer"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-slate-900 dark:text-white leading-none">{total}</span>
          <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wide mt-1">Total</span>
        </div>
      </div>
      <div className="space-y-2 flex-1 min-w-0">
        {data.map((item, index) => (
          <div key={index} className="flex items-center text-xs">
            <span className="w-2.5 h-2.5 rounded-full mr-2 shadow-sm flex-shrink-0" style={{ backgroundColor: item.color }}></span>
            <span className="text-slate-600 dark:text-slate-400 font-medium truncate mr-2">{item.label}</span>
            <span className="ml-auto font-bold text-slate-900 dark:text-white">
              {Math.round((item.value / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const BarChart = ({ data }: { data: { label: string; value: number }[] }) => {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div className="space-y-3 w-full">
      {data.map((item, index) => (
        <div key={index} className="flex items-center text-xs group">
          <span className="w-24 text-slate-500 dark:text-slate-400 font-medium truncate pr-2">{item.label}</span>
          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div 
              className="h-full bg-pink-500 dark:bg-pink-400 rounded-full transition-all duration-1000 ease-out"
              style={{ width: `${(item.value / max) * 100}%` }}
            ></div>
          </div>
          <span className="w-8 text-right font-bold text-slate-700 dark:text-slate-200">{item.value}</span>
        </div>
      ))}
    </div>
  );
};

const PriceHistogram = ({ data }: { data: number[] }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!containerRef.current) return;
    const resizeObserver = new ResizeObserver((entries) => {
        if (!entries || entries.length === 0) return;
        setDimensions({ width: entries[0].contentRect.width, height: entries[0].contentRect.height });
    });
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  const bins = useMemo(() => {
      if (data.length === 0) return [];
      const min = Math.min(...data);
      const max = Math.max(...data);
      const binCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(data.length)))); 
      const range = max - min || 10000;
      const step = range / binCount;
      const result = Array.from({ length: binCount }).map((_, i) => ({
          min: min + (i * step),
          max: min + ((i + 1) * step),
          count: 0
      }));
      data.forEach(p => {
          let idx = Math.floor((p - min) / step);
          if (idx >= binCount) idx = binCount - 1;
          result[idx].count++;
      });
      return result;
  }, [data]);

  const { width, height } = dimensions;
  const padding = { top: 20, right: 10, bottom: 40, left: 30 };
  if (width === 0) return <div ref={containerRef} className="w-full h-80" />;

  const maxCount = Math.max(...bins.map(b => b.count), 1);
  const innerWidth = width - padding.left - padding.right;
  const barWidth = (innerWidth / bins.length) * 0.8;
  const scaleY = (val: number) => (height - padding.bottom) - (val / maxCount) * (height - padding.bottom - padding.top);

  return (
      <div ref={containerRef} className="w-full h-80 relative font-sans select-none bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <svg width={width} height={height}>
              {bins.map((bin, i) => {
                  const x = padding.left + (i * (innerWidth / bins.length)) + (innerWidth / bins.length) * 0.1;
                  const y = scaleY(bin.count);
                  return (
                      <g key={i}>
                          <rect x={x} y={y} width={barWidth} height={(height - padding.bottom) - y} rx="2" className="fill-pink-500 opacity-90" />
                          <text x={x + barWidth / 2} y={height - 15} textAnchor="middle" className="text-[9px] fill-slate-500 font-mono">
                              ${(bin.min / 1000).toFixed(0)}k
                          </text>
                      </g>
                  );
              })}
              <text x={width / 2} y={height - 3} textAnchor="middle" className="text-[10px] font-bold fill-slate-400 uppercase tracking-widest">Sold Price Range</text>
          </svg>
      </div>
  );
};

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
                <td className="p-4 text-xs font-bold text-slate-600 dark:text-slate-300">{item.buildingType}</td>
                <td className="p-4">
                    <div className="flex gap-3 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">{item.beds} Bed</span>
                        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700">{item.sqft} SF</span>
                    </div>
                </td>
            </tr>

            {isOpen && (
                <tr className="bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-700">
                    <td colSpan={7} className="p-0">
                        <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-8 animate-slide-up">
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-pink-600 mb-2">Historical Features</h4>
                                <div className="space-y-2 text-xs">
                                    <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-1"><span className="text-slate-500">Style</span><span className="font-bold text-slate-900 dark:text-white">{item.style}</span></div>
                                    <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-1"><span className="text-slate-500">Basement</span><span className="font-bold text-slate-900 dark:text-white">{item.basement}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-500">Entrance</span><span className="font-bold text-slate-900 dark:text-white">{item.separateEntrance || 'Standard'}</span></div>
                                </div>
                            </div>
                            <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                                <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-4">Pricing Accuracy</h4>
                                {(() => {
                                    const sold = parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0;
                                    const list = parseInt(item.listPrice.replace(/[^0-9]/g, '')) || 0;
                                    const ratio = ((sold / list) * 100).toFixed(1);
                                    return (
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-baseline"><span className="text-2xl font-black text-pink-600">{ratio}%</span><span className="text-[9px] font-bold text-slate-400 uppercase">Sold/List Ratio</span></div>
                                            <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden"><div className="bg-pink-500 h-full" style={{ width: `${ratio}%` }}></div></div>
                                        </div>
                                    );
                                })()}
                            </div>
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Actions</h4>
                                <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="block w-full bg-slate-900 text-white text-center py-2.5 rounded-xl text-xs font-bold hover:bg-black transition-all">View Location</a>
                                <button className="w-full border border-pink-200 text-pink-600 py-2.5 rounded-xl text-xs font-bold hover:bg-pink-50 transition-all">Generate CMA</button>
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </React.Fragment>
    );
};

type SalesSortKey = 'address' | 'soldPrice' | 'dom' | 'sqft' | 'buildingType';
interface SalesSortConfig { key: SalesSortKey; direction: 'asc' | 'desc'; }

export const SalesDetail: React.FC<SalesDetailProps> = ({ community, onBack, salesData }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [priceRange, setPriceRange] = useState<[number, number]>([300000, 1000000]);
  const [sqftRange, setSqftRange] = useState<[number, number]>([500, 4000]);
  const [showFilters, setShowFilters] = useState(false);
  const [sortConfig, setSortConfig] = useState<SalesSortConfig>({ key: 'soldPrice', direction: 'desc' });

  const filteredSales = useMemo(() => {
    let result = salesData.filter(s => {
      const price = parseInt(s.soldPrice.replace(/[^0-9]/g, '')) || 0;
      if (searchTerm && !s.address.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      if (price < priceRange[0] || price > priceRange[1]) return false;
      if (s.sqft < sqftRange[0] || s.sqft > sqftRange[1]) return false;
      return true;
    });
    result.sort((a, b) => {
        let aVal: any = a[sortConfig.key];
        let bVal: any = b[sortConfig.key];
        if (sortConfig.key === 'soldPrice') {
            aVal = parseInt(a.soldPrice.replace(/[^0-9]/g, ''));
            bVal = parseInt(b.soldPrice.replace(/[^0-9]/g, ''));
        }
        return sortConfig.direction === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
    });
    return result;
  }, [searchTerm, salesData, priceRange, sqftRange, sortConfig]);

  const stats = useMemo(() => {
    const prices = filteredSales.map(s => parseInt(s.soldPrice.replace(/[^0-9]/g, ''))).filter(p => !isNaN(p));
    const avgSold = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
    const avgDom = filteredSales.length ? Math.round(filteredSales.reduce((a, b) => a + b.dom, 0) / filteredSales.length) : 0;
    
    const typeCounts: Record<string, number> = {};
    filteredSales.forEach(s => { typeCounts[s.buildingType] = (typeCounts[s.buildingType] || 0) + 1; });
    const typeData = Object.entries(typeCounts).map(([label, value], i) => ({ label, value