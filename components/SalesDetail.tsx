import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Community, PropertyNote, SalesItem, User } from '../types';
import { PropertyNoteIcon, PropertyNotesPanel } from './PropertyNotes';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
  currentUser: User;
  users: User[];
  propertyNotes: PropertyNote[];
  onSavePropertyNote: (propertyId: string, note: string, noteId?: string) => void;
  onDeletePropertyNote: (noteId: string) => void;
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

// --- Advanced Chart Components ---

const StatusPieChart = ({ data }: { data: { label: string; value: number; color: string }[] }) => {
  const total = data.reduce((acc, item) => acc + item.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  if (total === 0) return <div className="text-gray-400 text-xs text-center p-4">No Data</div>;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-32 h-32 group flex-shrink-0">
        <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full drop-shadow-lg">
          {data.map((item, index) => {
            const strokeDasharray = `${(item.value / total) * circumference} ${circumference}`;
            const strokeDashoffset = -currentOffset;
            currentOffset += (item.value / total) * circumference;
            return (
              <circle
                key={index} cx="50" cy="50" r={radius} fill="transparent" stroke={item.color} strokeWidth="12"
                strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700 ease-out hover:stroke-[14] cursor-pointer"
                style={{ transformOrigin: '50% 50%', opacity: 0, animation: `fadeIn 0.5s ease-out forwards ${index * 0.2}s` }}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-semibold text-slate-900 dark:text-white leading-none">{total}</span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wide mt-1">Volume</span>
        </div>
      </div>
      <div className="space-y-2 flex-1 min-w-0">
        {data.map((item, index) => (
          <div key={index} className="flex items-center text-xs animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
            <span className="w-3 h-3 rounded-full mr-2 flex-shrink-0" style={{ backgroundColor: item.color }}></span>
            <span className="text-slate-600 dark:text-slate-300 font-medium truncate mr-2">{item.label}</span>
            <span className="ml-auto font-semibold text-slate-900 dark:text-white">{Math.round((item.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const BarChart = ({ data }: { data: { label: string; value: number }[] }) => {
  const max = Math.max(...data.map(d => d.value));
  return (
    <div className="space-y-3 w-full">
      {data.map((item, index) => (
        <div key={index} className="flex items-center text-xs group animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
          <span className="w-24 text-slate-500 dark:text-slate-400 font-medium truncate pr-2">{item.label}</span>
          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-pink-500 dark:bg-pink-400 rounded-full transition-all duration-1000 ease-out" style={{ width: `${(item.value / max) * 100}%` }}></div>
          </div>
          <span className="w-8 text-right font-semibold text-slate-700 dark:text-slate-200">{item.value}</span>
        </div>
      ))}
    </div>
  );
};

const PriceHistogram = ({ data }: { data: number[] }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [hoveredBin, setHoveredBin] = useState<number | null>(null);

    useEffect(() => {
      if (!containerRef.current) return;
      const resizeObserver = new ResizeObserver((entries) => {
          if (!entries || entries.length === 0) return;
          const { width, height } = entries[0].contentRect;
          setDimensions({ width, height });
      });
      resizeObserver.observe(containerRef.current);
      return () => resizeObserver.disconnect();
    }, []);

    const bins = useMemo(() => {
        if (data.length === 0) return [];
        const min = Math.min(...data);
        const max = Math.max(...data);
        const binCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(data.length)))); 
        const range = max - min;
        const step = range === 0 ? 10000 : range / binCount;
        const result = Array.from({ length: binCount }).map((_, i) => ({ min: min + (i * step), max: min + ((i + 1) * step), count: 0 }));
        data.forEach(p => { let idx = Math.floor((p - min) / step); if (idx >= binCount) idx = binCount - 1; result[idx].count++; });
        return result;
    }, [data]);

    if (data.length === 0) return <div className="text-gray-400 text-xs text-center p-12 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl">No Data for Histogram</div>;
    const { width, height } = dimensions;
    const padding = { top: 20, right: 10, bottom: 40, left: 30 };
    if (width === 0) return <div ref={containerRef} className="w-full h-80 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl" />;
    const maxCount = Math.max(...bins.map(b => b.count));
    const innerWidth = width - padding.left - padding.right;
    const barWidth = (innerWidth / bins.length) * 0.8;
    const barGap = (innerWidth / bins.length) * 0.2;
    const scaleY = (val: number) => (height - padding.bottom) - (val / maxCount) * (height - padding.bottom - padding.top);
    const yTicks = Array.from({ length: 5 }, (_, i) => Math.round(maxCount * (i / 4)));

    return (
        <div ref={containerRef} className="w-full h-80 relative font-sans select-none bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
            <svg width={width} height={height} className="w-full h-full">
                {yTicks.map((val, i) => (
                    <g key={`grid-${i}`}>
                        <line x1={padding.left} y1={scaleY(val)} x2={width - padding.right} y2={scaleY(val)} stroke="currentColor" strokeOpacity={0.1} strokeWidth="1" strokeDasharray="4 4" className="text-slate-400"/>
                        <text x={padding.left - 5} y={scaleY(val)} dy="3" textAnchor="end" className="text-[9px] fill-slate-400 font-mono">{val}</text>
                    </g>
                ))}
                {bins.map((bin, i) => {
                    const x = padding.left + (i * (innerWidth / bins.length)) + barGap / 2;
                    const y = scaleY(bin.count);
                    const h = (height - padding.bottom) - y;
                    return (
                        <g key={i} onMouseEnter={() => setHoveredBin(i)} onMouseLeave={() => setHoveredBin(null)}>
                            <rect x={x} y={y} width={barWidth} height={h} rx="3" className={`transition-all duration-300 ${hoveredBin === i ? 'fill-pink-400' : 'fill-pink-600'} opacity-90`} />
                            <text x={x + barWidth / 2} y={height - 15} textAnchor="middle" className="text-[9px] fill-slate-500 dark:fill-slate-400 font-medium" style={{ display: width < 400 && i % 2 !== 0 ? 'none' : 'block' }}>${(bin.min / 1000).toFixed(0)}k</text>
                        </g>
                    );
                })}
            </svg>
            {hoveredBin !== null && bins[hoveredBin] && (
                 <div className="absolute pointer-events-none z-50 bg-slate-900/95 backdrop-blur text-white text-xs rounded-lg p-2 shadow-xl transform -translate-x-1/2 -translate-y-full" style={{ left: padding.left + (hoveredBin * (innerWidth / bins.length)) + (innerWidth / bins.length) / 2, top: scaleY(bins[hoveredBin].count) - 10 }}>
                     <div className="font-bold text-center mb-1">{bins[hoveredBin].count} Sold</div>
                     <div className="text-[10px] text-slate-400 whitespace-nowrap text-center">${(bins[hoveredBin].min / 1000).toFixed(0)}k - ${(bins[hoveredBin].max / 1000).toFixed(0)}k</div>
                 </div>
             )}
        </div>
    );
};

const ScatterPlot = ({ data }: { data: { x: number; y: number; label: string }[] }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [hovered, setHovered] = useState<{ x: number, y: number, data: any } | null>(null);
  
    useEffect(() => {
      if (!containerRef.current) return;
      const resizeObserver = new ResizeObserver((entries) => {
          if (!entries || entries.length === 0) return;
          const { width, height } = entries[0].contentRect;
          setDimensions({ width, height });
      });
      resizeObserver.observe(containerRef.current);
      return () => resizeObserver.disconnect();
    }, []);
  
    if (data.length === 0) return <div className="text-gray-400 text-xs text-center p-12 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl">No Data for Scatter Plot</div>;
    const sortedData = [...data].sort((a, b) => a.x - b.x);
    const xValues = data.map(d => d.x);
    const yValues = data.map(d => d.y);
    const minX = Math.min(...xValues);
    const maxX = Math.max(...xValues);
    const minY = Math.min(...yValues);
    const maxY = Math.max(...yValues);
    const xPaddingVal = (maxX - minX) * 0.1 || 100;
    const yPaddingVal = (maxY - minY) * 0.1 || 50000;
    const domainX = [Math.max(0, minX - xPaddingVal), maxX + xPaddingVal];
    const domainY = [Math.max(0, minY - yPaddingVal), maxY + yPaddingVal];
    const { width, height } = dimensions;
    const padding = { top: 20, right: 40, bottom: 40, left: 60 };
    if (width === 0 || height === 0) return <div ref={containerRef} className="w-full h-80 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl" />;
    const scaleX = (v: number) => padding.left + ((v - domainX[0]) / (domainX[1] - domainX[0])) * (width - padding.left - padding.right);
    const scaleY = (v: number) => (height - padding.bottom) - ((v - domainY[0]) / (domainY[1] - domainY[0])) * (height - padding.bottom - padding.top);
    const linePath = sortedData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.x)} ${scaleY(d.y)}`).join(' ');
  
    return (
      <div ref={containerRef} className="w-full h-80 relative font-sans select-none bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
         <svg width={width} height={height} className="w-full h-full">
            <path d={linePath} fill="none" stroke="#ec4899" strokeWidth="2" strokeOpacity="0.4" strokeLinejoin="round" strokeLinecap="round" />
            {sortedData.map((item, i) => (
                <circle
                  key={i} cx={scaleX(item.x)} cy={scaleY(item.y)} r="4" className="fill-pink-600 stroke-white dark:stroke-slate-900 stroke-2 transition-all cursor-pointer hover:r-6"
                  onMouseEnter={() => setHovered({ x: scaleX(item.x), y: scaleY(item.y), data: item })}
                  onMouseLeave={() => setHovered(null)}
                />
            ))}
         </svg>
         {hovered && (
             <div className="absolute pointer-events-none z-50 bg-slate-900/95 backdrop-blur text-white text-xs rounded-lg p-3 shadow-2xl transform -translate-x-1/2 -translate-y-[130%]" style={{ left: hovered.x, top: hovered.y }}>
                 <div className="font-bold text-pink-400 mb-1">{hovered.data.label}</div>
                 <div className="text-slate-300 font-mono text-[10px] whitespace-nowrap">{hovered.data.x} sqft | ${hovered.data.y.toLocaleString()}</div>
             </div>
         )}
      </div>
    );
};

// --- Row Component ---
const SalesRow: React.FC<{ item: SalesItem; index: number; currentUser: User; users: User[]; propertyNotes: PropertyNote[]; onSavePropertyNote: (propertyId: string, note: string, noteId?: string) => void; onDeletePropertyNote: (noteId: string) => void }> = ({ item, index, currentUser, users, propertyNotes, onSavePropertyNote, onDeletePropertyNote }) => {
    const [isOpen, setIsOpen] = useState(false);
    const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address}, ${item.community}, AB`)}`;
    const visibleNotes = propertyNotes.filter(note => note.property_id === item.id && (currentUser.role === 'SuperAdmin' || note.user_id === currentUser.id));
    const hasNotes = visibleNotes.length > 0;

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
                    <div className="flex items-start gap-3">
                        <button type="button" onClick={(event) => { event.stopPropagation(); setIsOpen(true); }} className="mt-0.5 hover:scale-110 transition-transform">
                            <PropertyNoteIcon hasNotes={hasNotes} accent="pink" />
                        </button>
                        <div>
                            <div className="font-bold text-slate-900 dark:text-white group-hover:text-pink-600 transition-colors">{item.address}</div>
                            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{item.community}</div>
                        </div>
                    </div>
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
                <tr className="bg-slate-50/50 dark:bg-pink-900/5 border-b border-slate-100 dark:border-slate-700">
                    <td colSpan={7} className="p-0">
                        <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-8 animate-slide-up">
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
                                    <div className="flex justify-between text-xs">
                                        <span className="text-slate-500">Side Entrance</span>
                                        <span className="font-bold text-slate-900 dark:text-white">{item.separateEntrance || 'No'}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
                                <div className="flex justify-between items-start mb-4">
                                    <div><h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Market Context</h4><p className="text-sm font-bold text-slate-900 dark:text-white mt-1">Pricing Accuracy</p></div>
                                    <div className="text-right">
                                        {(() => {
                                            const sold = parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0;
                                            const list = parseInt(item.listPrice.replace(/[^0-9]/g, '')) || 1;
                                            const ratio = ((sold / list) * 100).toFixed(1);
                                            return <><div className="text-lg font-black text-pink-600">{ratio}%</div><div className="text-[9px] font-bold text-slate-400 uppercase">Sold/List Ratio</div></>;
                                        })()}
                                    </div>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                                    <div className="bg-pink-500 h-full rounded-full" style={{ width: `${Math.min(100, (parseInt(item.soldPrice.replace(/[^0-9]/g, '')) / parseInt(item.listPrice.replace(/[^0-9]/g, ''))) * 100)}%` }}></div>
                                </div>
                                <p className="text-[10px] text-slate-400 mt-4 italic leading-relaxed">Recorded as sold in {item.dom} days within the {item.community} community cluster.</p>
                            </div>
                            <div className="space-y-3">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Tools</h4>
                                <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-bold text-pink-600 hover:underline"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>Map View</a>
                                <button className="w-full mt-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-2 rounded-xl text-xs shadow-lg">CMA Report</button>
                            </div>
                        </div>
                        <div className="px-6 pb-6">
                            <PropertyNotesPanel
                                propertyId={item.id}
                                currentUser={currentUser}
                                users={users}
                                notes={propertyNotes}
                                accent="pink"
                                onSaveNote={onSavePropertyNote}
                                onDeleteNote={onDeletePropertyNote}
                            />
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

export const SalesDetail: React.FC<SalesDetailProps> = ({ community, onBack, salesData, currentUser, users, propertyNotes, onSavePropertyNote, onDeletePropertyNote }) => {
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

    result = [...result].sort((a, b) => {
        let aVal: any; let bVal: any;
        switch (sortConfig.key) {
            case 'soldPrice': aVal = parseInt(a.soldPrice.replace(/[^0-9]/g, '')) || 0; bVal = parseInt(b.soldPrice.replace(/[^0-9]/g, '')) || 0; break;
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
    
    const simpleTypeData = Object.entries(typeCounts).map(([label, value]) => ({ label, value }));

    const scatterData = filteredSales.map(s => ({
        x: s.sqft,
        y: parseInt(s.soldPrice.replace(/[^0-9]/g, '')) || 0,
        label: s.address
    })).filter(d => d.y > 0);

    return { total, avgSold, avgDom, typeData, simpleTypeData, scatterData, prices };
  }, [filteredSales]);

  const handleDownloadPDF = () => {
    setIsGeneratingPdf(true);
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFillColor(236, 72, 153); 
    doc.rect(0, 0, 297, 20, "F"); 
    doc.setTextColor(255, 255, 255); doc.setFontSize(18); doc.text("MOZAIC MARKET DATA REPORT", 14, 13);
    doc.setTextColor(33, 33, 33); doc.text(`${community.name.toUpperCase()} - Historical Sold Records`, 14, 35);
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
    <th onClick={() => handleSort(key)} className="p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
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
                <button onClick={() => setShowFilters(!showFilters)} className={`px-4 py-2 border rounded-lg text-sm font-bold transition-all ${showFilters ? 'bg-pink-50 border-pink-500 text-pink-600' : 'bg-white border-slate-200 text-slate-600'}`}>Filters</button>
                <button onClick={handleDownloadPDF} disabled={isGeneratingPdf} className="bg-pink-600 text-white px-6 py-2 rounded-lg text-sm font-bold shadow-lg hover:bg-pink-700 transition-all disabled:opacity-50">{isGeneratingPdf ? 'Working...' : 'Export Data'}</button>
            </div>
        </div>
        {showFilters && (
            <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-6 animate-fade-in">
                <div className="max-w-[1400px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
                    <div><label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Sold Price Range</label><DualRangeSlider min={300000} max={1200000} value={priceRange} onChange={setPriceRange} formatLabel={v => `$${(v/1000).toFixed(0)}k`} /></div>
                    <div><label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Square Footage</label><DualRangeSlider min={500} max={4000} value={sqftRange} onChange={setSqftRange} formatLabel={v => `${v} sf`} /></div>
                    <div><label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-3">Min Bedrooms</label><div className="flex bg-white dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700">{[0, 1, 2, 3, 4, 5].map(v => (<button key={v} onClick={() => setMinBeds(v)} className={`flex-1 py-1 rounded text-xs font-bold transition-all ${minBeds === v ? 'bg-pink-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}>{v === 0 ? 'Any' : `${v}+`}</button>))}</div></div>
                    <div><label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Keyword Search</label><input type="text" placeholder="Address..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none" /></div>
                </div>
            </div>
        )}
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* 4 Card Summary Layout like InventoryDetail */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between transition-all hover:shadow-lg animate-scale-in">
                <div>
                    <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Historical Records</h3>
                    <div className="flex items-baseline gap-2 mb-1"><span className="text-4xl font-bold text-slate-900 dark:text-white">{stats.total}</span><span className="text-xs text-pink-600 font-bold">Sold</span></div>
                    <p className="text-xs text-slate-400">matching current filters</p>
                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                    <p className="text-xs text-slate-500 mb-1">Average Sale Price</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-slate-100">${stats.avgSold.toLocaleString()}</p>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg animate-scale-in delay-100">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Volume by Type</h3>
                <StatusPieChart data={stats.typeData} />
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg animate-scale-in delay-200">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Market Types</h3>
                <BarChart data={stats.simpleTypeData} />
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg animate-scale-in delay-300">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Market Velocity</h3>
                <div className="flex flex-col items-center justify-center h-full pb-6">
                    <div className="text-5xl font-black text-slate-900 dark:text-white mb-2">{stats.avgDom}</div>
                    <div className="text-[10px] font-black uppercase text-pink-600 tracking-widest bg-pink-50 px-3 py-1 rounded-full">Avg Days On Mkt</div>
                </div>
            </div>
        </div>

        {/* Analytics Section - Two Columns like InventoryDetail */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up delay-200">
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-6">
                    <div><h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Sale Price vs Area</h3><p className="text-xs text-slate-400 mt-1">Correlation between square footage and historical sold price.</p></div>
                </div>
                <ScatterPlot data={stats.scatterData} />
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-6">
                    <div><h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Pricing Distribution</h3><p className="text-xs text-slate-400 mt-1">Frequency of sold properties within various price brackets.</p></div>
                </div>
                <PriceHistogram data={stats.prices} />
            </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-slide-up delay-300">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1200px]">
                    <thead>
                        <tr className="bg-[#ccff00] border-b-2 border-slate-900">
                            <th className="p-4 w-12"></th>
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
                            <SalesRow
                                key={item.id}
                                item={item}
                                index={idx}
                                currentUser={currentUser}
                                users={users}
                                propertyNotes={propertyNotes}
                                onSavePropertyNote={onSavePropertyNote}
                                onDeletePropertyNote={onDeletePropertyNote}
                            />
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
    </div>
  );
};