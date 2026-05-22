
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Community, InventoryItem, PropertyNote, User, CommunitySchoolConfig } from '../types';
import { PropertyNoteIcon, PropertyNotesPanel } from './PropertyNotes';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface InventoryDetailProps {
  community: Community;
  onBack: () => void;
  initialExpandedPropertyId?: string;
  inventoryData: InventoryItem[]; // Changed: specific filtered data passed as prop
  communitySchools: CommunitySchoolConfig[];
  currentUser: User;
  users: User[];
  propertyNotes: PropertyNote[];
  onSavePropertyNote: (propertyId: string, note: string, noteId?: string) => void;
  onDeletePropertyNote: (noteId: string) => void;
}

// --- Custom Dual Range Slider Component ---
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

  // Convert to percentage
  const getPercent = (value: number) => Math.round(((value - min) / (max - min)) * 100);

  // Update the visual range bar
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
       {/* Track Background */}
       <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
          {/* Active Range */}
          <div 
             ref={range}
             className="absolute h-1.5 rounded-full bg-emerald-500 z-10"
          />
       </div>

       {/* Left Thumb Input */}
       <input 
         type="range" 
         min={min} 
         max={max}
         step={step} 
         value={minVal} 
         onChange={(event) => {
           const value = Math.min(+event.target.value, maxVal - step);
           onChange([value, maxVal]);
         }}
         className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none"
         style={{ height: '0', top: '12px' }} 
       />
       {/* Visual Left Thumb */}
       <div 
         className="absolute top-2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5"
         style={{ left: `${getPercent(minVal)}%` }}
       />

       {/* Right Thumb Input */}
       <input 
         type="range" 
         min={min} 
         max={max}
         step={step} 
         value={maxVal} 
         onChange={(event) => {
           const value = Math.max(+event.target.value, minVal + step);
           onChange([minVal, value]);
         }}
         className="absolute top-0 pointer-events-none appearance-none z-20 h-full w-full opacity-0 cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none"
         style={{ height: '0', top: '12px' }}
       />
       {/* Visual Right Thumb */}
       <div 
         className="absolute top-2 w-5 h-5 bg-white border-2 border-emerald-500 rounded-full shadow-md z-30 pointer-events-none -ml-2.5"
         style={{ left: `${getPercent(maxVal)}%` }}
       />

       {/* Labels */}
       <div className="flex justify-between mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">
          <span>{formatLabel(minVal)}</span>
          <span>{formatLabel(maxVal)}</span>
       </div>
    </div>
  );
};

// --- Icons ---
const BedIcon = () => (
  <svg className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
  </svg>
);

const BathIcon = () => (
  <svg className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
  </svg>
);

const AreaIcon = () => (
  <svg className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
  </svg>
);

const SortIcon = ({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) => (
  <svg className={`w-3 h-3 ml-1 transition-all transform ${active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100'} ${active && direction === 'desc' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
  </svg>
);

// --- Animated SVG Pie Chart ---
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
                style={{ 
                    transformOrigin: '50% 50%',
                    opacity: 0,
                    animation: `fadeIn 0.5s ease-out forwards ${index * 0.2}s`
                }}
              />
            );
          })}
        </svg>
        {/* Inner Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-semibold text-slate-900 dark:text-white leading-none animate-scale-in">{total}</span>
          <span className="text-[10px] text-slate-500 uppercase tracking-wide mt-1 animate-fade-in delay-200">Total</span>
        </div>
      </div>
      
      {/* Legend */}
      <div className="space-y-3 flex-1 min-w-0">
        {data.map((item, index) => (
          <div key={index} className="flex items-center text-xs animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
            <span className="w-3 h-3 rounded-full mr-2 shadow-sm flex-shrink-0" style={{ backgroundColor: item.color }}></span>
            <span className="text-slate-600 dark:text-slate-300 font-medium truncate mr-2">{item.label}</span>
            <span className="ml-auto font-semibold text-slate-900 dark:text-white">
              {Math.round((item.value / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Animated Bar Chart ---
const BarChart = ({ data }: { data: { label: string; value: number }[] }) => {
  const max = Math.max(...data.map(d => d.value));
  return (
    <div className="space-y-3 w-full">
      {data.map((item, index) => (
        <div key={index} className="flex items-center text-xs group animate-slide-up" style={{ animationDelay: `${index * 100}ms` }}>
          <span className="w-24 text-slate-500 dark:text-slate-400 font-medium truncate pr-2 group-hover:text-emerald-600 transition-colors">{item.label}</span>
          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div 
              className="h-full bg-emerald-500 dark:bg-emerald-400 rounded-full transition-all duration-1000 ease-out group-hover:bg-emerald-600 relative overflow-hidden"
              style={{ width: `${(item.value / max) * 100}%`, animation: 'widthGrow 1s ease-out forwards' }}
            >
                <div className="absolute inset-0 bg-white/20 skew-x-12 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
            </div>
          </div>
          <span className="w-8 text-right font-semibold text-slate-700 dark:text-slate-200 group-hover:scale-110 transition-transform">{item.value}</span>
        </div>
      ))}
    </div>
  );
};

// --- Responsive Price Histogram ---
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
      // Square root rule for bin count, clamped between 5 and 10 for display
      const binCount = Math.min(10, Math.max(5, Math.ceil(Math.sqrt(data.length)))); 
      const range = max - min;
      const step = range === 0 ? 10000 : range / binCount;
      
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

  if (data.length === 0) return <div className="text-gray-400 text-xs text-center p-12 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">No Data for Histogram</div>;

  const { width, height } = dimensions;
  const padding = { top: 20, right: 10, bottom: 40, left: 30 };
  
  if (width === 0) return <div ref={containerRef} className="w-full h-80 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800" />;

  const maxCount = Math.max(...bins.map(b => b.count));
  const innerWidth = width - padding.left - padding.right;
  const barWidth = (innerWidth / bins.length) * 0.8; // 80% width for spacing
  const barGap = (innerWidth / bins.length) * 0.2;
  const scaleY = (val: number) => (height - padding.bottom) - (val / maxCount) * (height - padding.bottom - padding.top);

  // Y-axis ticks
  const yTicks = Array.from({ length: 5 }, (_, i) => Math.round(maxCount * (i / 4)));

  return (
      <div ref={containerRef} className="w-full h-80 relative font-sans select-none bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
          <svg width={width} height={height} className="w-full h-full">
              {/* Grid Lines */}
              {yTicks.map((val, i) => (
                  <g key={`grid-${i}`}>
                      <line 
                          x1={padding.left} y1={scaleY(val)} 
                          x2={width - padding.right} y2={scaleY(val)} 
                          stroke="currentColor" strokeOpacity={0.1} strokeWidth="1" strokeDasharray="4 4"
                          className="text-slate-400"
                      />
                      <text x={padding.left - 5} y={scaleY(val)} dy="3" textAnchor="end" className="text-[9px] fill-slate-400 font-mono">
                          {val}
                      </text>
                  </g>
              ))}

              {/* Bars */}
              {bins.map((bin, i) => {
                  const x = padding.left + (i * (innerWidth / bins.length)) + barGap / 2;
                  const y = scaleY(bin.count);
                  const h = (height - padding.bottom) - y;
                  
                  return (
                      <g key={i} onMouseEnter={() => setHoveredBin(i)} onMouseLeave={() => setHoveredBin(null)}>
                          <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={h}
                              rx="3"
                              className={`transition-all duration-300 ${hoveredBin === i ? 'fill-emerald-400' : 'fill-emerald-600'} opacity-90`}
                          />
                          {/* X-axis Label (Every other bin if tight) */}
                          <text 
                              x={x + barWidth / 2} 
                              y={height - 15} 
                              textAnchor="middle" 
                              className="text-[9px] fill-slate-500 dark:fill-slate-400 font-medium"
                              style={{ display: width < 400 && i % 2 !== 0 ? 'none' : 'block' }}
                          >
                              ${(bin.min / 1000).toFixed(0)}k
                          </text>
                      </g>
                  );
              })}

              {/* Axis Labels */}
              <text x={width / 2} y={height - 3} textAnchor="middle" className="text-[10px] font-bold fill-slate-500 dark:fill-slate-400 uppercase tracking-widest">Price Range</text>
              <text x={10} y={height / 2} textAnchor="middle" transform={`rotate(-90, 10, ${height / 2})`} className="text-[10px] font-bold fill-slate-500 dark:fill-slate-400 uppercase tracking-widest">Count</text>
          </svg>

          {/* Tooltip */}
          {hoveredBin !== null && bins[hoveredBin] && (
               <div 
                 className="absolute pointer-events-none z-50 bg-slate-900/95 dark:bg-black/95 backdrop-blur text-white text-xs rounded-lg p-2 shadow-xl border border-slate-700 transform -translate-x-1/2 -translate-y-full"
                 style={{ 
                     left: padding.left + (hoveredBin * (innerWidth / bins.length)) + (innerWidth / bins.length) / 2, 
                     top: scaleY(bins[hoveredBin].count) - 10 
                 }}
               >
                   <div className="font-bold text-center mb-1">{bins[hoveredBin].count} Homes</div>
                   <div className="text-[10px] text-slate-400 whitespace-nowrap text-center">
                       ${(bins[hoveredBin].min / 1000).toFixed(0)}k - ${(bins[hoveredBin].max / 1000).toFixed(0)}k
                   </div>
                   <div className="absolute bottom-[-4px] left-1/2 -translate-x-1/2 border-l-4 border-l-transparent border-r-4 border-r-transparent border-t-4 border-t-slate-900/95"></div>
               </div>
           )}
      </div>
  );
};

// --- Responsive Professional Scatter Plot Chart ---
const ScatterPlot = ({ data }: { data: { x: number; y: number; label: string; status: string }[] }) => {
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

  if (data.length === 0) return <div className="text-gray-400 text-xs text-center p-12 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800">No Data for Scatter Plot</div>;

  // 1. Sort Data by X (SqFt) for line connection
  const sortedData = [...data].sort((a, b) => a.x - b.x);

  // 2. Data Analysis & Domain Calculation
  const xValues = data.map(d => d.x);
  const yValues = data.map(d => d.y);
  
  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  const minY = Math.min(...yValues);
  const maxY = Math.max(...yValues);

  // Padding
  const xPaddingVal = (maxX - minX) * 0.1 || 100;
  const yPaddingVal = (maxY - minY) * 0.1 || 50000;

  const domainX = [Math.max(0, minX - xPaddingVal), maxX + xPaddingVal];
  const domainY = [Math.max(0, minY - yPaddingVal), maxY + yPaddingVal];

  const { width, height } = dimensions;
  const padding = { top: 20, right: 40, bottom: 40, left: 60 };

  // Wait for dimensions
  if (width === 0 || height === 0) return <div ref={containerRef} className="w-full h-80 bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800" />;

  // 3. Scale Functions
  const scaleX = (v: number) => padding.left + ((v - domainX[0]) / (domainX[1] - domainX[0])) * (width - padding.left - padding.right);
  const scaleY = (v: number) => (height - padding.bottom) - ((v - domainY[0]) / (domainY[1] - domainY[0])) * (height - padding.bottom - padding.top);

  // 4. Tick Generation
  const generateTicks = (min: number, max: number, count: number) => {
      const step = (max - min) / (count - 1);
      return Array.from({ length: count }, (_, i) => min + step * i);
  };
  const xTickValues = generateTicks(domainX[0], domainX[1], 6);
  const yTickValues = generateTicks(domainY[0], domainY[1], 5);

  // 5. Generate Path
  const linePath = sortedData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.x)} ${scaleY(d.y)}`).join(' ');

  return (
    <div ref={containerRef} className="w-full h-80 relative font-sans select-none bg-slate-50/50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
       <svg width={width} height={height} className="w-full h-full">
          
          {/* Background Grid */}
          <g className="text-slate-200 dark:text-slate-700">
             {/* Horizontal Lines & Y-Axis Labels */}
             {yTickValues.map((val, i) => (
                 <g key={`y-${i}`}>
                     <line 
                        x1={padding.left} y1={scaleY(val)} 
                        x2={width - padding.right} y2={scaleY(val)} 
                        stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" 
                        strokeOpacity={0.5}
                     />
                     <text x={padding.left - 10} y={scaleY(val)} dy="4" textAnchor="end" className="text-[10px] fill-slate-400 font-medium font-mono">
                         ${(val / 1000).toFixed(0)}k
                     </text>
                 </g>
             ))}
             {/* Vertical Lines & X-Axis Labels */}
             {xTickValues.map((val, i) => (
                 <g key={`x-${i}`}>
                     <line 
                        x1={scaleX(val)} y1={padding.top} 
                        x2={scaleX(val)} y2={height - padding.bottom} 
                        stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" 
                        strokeOpacity={0.5}
                     />
                     <text x={scaleX(val)} y={height - padding.bottom + 15} textAnchor="middle" className="text-[10px] fill-slate-400 font-medium font-mono">
                         {Math.round(val)} sqft
                     </text>
                 </g>
             ))}
          </g>

          {/* Connection Line (Sorted by X) */}
          <path 
            d={linePath}
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="2"
            strokeOpacity="0.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Axis Titles */}
          <text x={width / 2} y={height - 5} textAnchor="middle" className="text-[10px] font-bold fill-slate-500 dark:fill-slate-400 uppercase tracking-widest">Square Footage</text>
          <text x={15} y={height / 2} textAnchor="middle" transform={`rotate(-90, 15, ${height / 2})`} className="text-[10px] font-bold fill-slate-500 dark:fill-slate-400 uppercase tracking-widest">Price</text>

          {/* Data Points */}
          {sortedData.map((item, i) => (
              <circle
                key={i}
                cx={scaleX(item.x)}
                cy={scaleY(item.y)}
                r="4"
                className={`transition-all duration-300 cursor-pointer hover:r-6 ${
                    item.status === 'Available' ? 'fill-emerald-500 stroke-white dark:stroke-slate-900 stroke-2' : 
                    item.status === 'Pending' ? 'fill-amber-500 stroke-white dark:stroke-slate-900 stroke-2' : 
                    'fill-slate-400 stroke-white dark:stroke-slate-900 stroke-2'
                }`}
                style={{ filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.1))' }}
                onMouseEnter={() => setHovered({ x: scaleX(item.x), y: scaleY(item.y), data: item })}
                onMouseLeave={() => setHovered(null)}
              />
          ))}
       </svg>

       {/* Tooltip Overlay */}
       {hovered && (
           <div 
             className="absolute pointer-events-none z-50 bg-slate-900/95 dark:bg-black/95 backdrop-blur text-white text-xs rounded-lg p-3 shadow-2xl border border-slate-700 transform -translate-x-1/2 -translate-y-[130%]"
             style={{ left: hovered.x, top: hovered.y }}
           >
               <div className="font-bold text-emerald-400 mb-1">{hovered.data.label}</div>
               <div className="text-slate-300 font-mono text-[10px] whitespace-nowrap">
                   {hovered.data.x} sqft <span className="mx-1 text-slate-600">|</span> ${hovered.data.y.toLocaleString()}
               </div>
               <div className="absolute bottom-[-6px] left-1/2 -translate-x-1/2 border-l-4 border-l-transparent border-r-4 border-r-transparent border-t-[6px] border-t-slate-900/95"></div>
           </div>
       )}
    </div>
  );
};

// --- Collapsible Row with Animations ---
const InventoryRow: React.FC<{ item: InventoryItem; index: number; context: string; defaultOpen?: boolean; currentUser: User; users: User[]; propertyNotes: PropertyNote[]; onSavePropertyNote: (propertyId: string, note: string, noteId?: string) => void; onDeletePropertyNote: (noteId: string) => void }> = ({ item, index, context, defaultOpen = false, currentUser, users, propertyNotes, onSavePropertyNote, onDeletePropertyNote }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [viewFloorPlan, setViewFloorPlan] = useState(false);
  const rowRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    if (defaultOpen && rowRef.current) {
         setTimeout(() => {
            rowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
         }, 300);
    }
  }, [defaultOpen]);

  // Status Badge Colors
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Available': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800';
      case 'Pending': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800';
      case 'Sold': return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.address}, ${context}`)}`;
  const visibleNotes = propertyNotes.filter(note => note.property_id === item.id && (currentUser.role === 'SuperAdmin' || note.user_id === currentUser.id));
  const hasNotes = visibleNotes.length > 0;

  return (
    <React.Fragment>
      <tr 
        ref={rowRef}
        onClick={() => setIsOpen(!isOpen)}
        className={`
          group cursor-pointer transition-all duration-200 animate-slide-up
          ${isOpen ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800 hover:translate-x-1'}
          border-b border-slate-100 dark:border-slate-700 last:border-0
        `}
        style={{ animationDelay: `${index * 50}ms` }}
      >
        <td className="p-4">
            <button className={`p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-transform duration-300 ${isOpen ? 'rotate-180 bg-slate-200 dark:bg-slate-700' : ''}`}>
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
            </button>
        </td>
        <td className="p-4">
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusColor(item.status)} shadow-sm`}>
            {item.status}
          </span>
        </td>
        <td className="p-4">
          <div className="flex items-start gap-3">
            <button type="button" onClick={(event) => { event.stopPropagation(); setIsOpen(true); }} className="mt-0.5 hover:scale-110 transition-transform">
              <PropertyNoteIcon hasNotes={hasNotes} accent="emerald" />
            </button>
            <div>
              <div className="font-semibold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">{item.address}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{item.blockLot}</div>
            </div>
          </div>
        </td>
        <td className="p-4 font-medium text-slate-700 dark:text-slate-200">{item.model}</td>
        <td className="p-4 text-slate-600 dark:text-slate-300">{item.type}</td>
        {/* Garage Type moved to main row */}
        <td className="p-4 text-sm text-slate-600 dark:text-slate-300">{item.garageType}</td>
        <td className="p-4 font-semibold text-slate-900 dark:text-white">{item.price}</td>
        <td className="p-4">
          <div className="flex gap-4 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                <BedIcon /> {item.bed}
            </span>
            <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                <BathIcon /> {item.bath}
            </span>
            <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                <AreaIcon /> {item.sqft}
            </span>
          </div>
        </td>
      </tr>
      
      {/* Expanded Detail Row */}
      {isOpen && (
        <tr className="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-700">
          <td colSpan={8} className="p-0">
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 animate-slide-up">
                {/* Column 1: Property Details */}
                <div className="space-y-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Property Details</h4>
                  <div className="grid grid-cols-2 gap-y-3 text-sm">
                    <div className="text-slate-500 dark:text-slate-400">Interior</div>
                    <div className="font-medium text-slate-900 dark:text-white">{item.interior}</div>
                    
                    <div className="text-slate-500 dark:text-slate-400">Side Entry</div>
                    <div className="font-medium text-slate-900 dark:text-white">{item.sideEntry}</div>
                    
                    <div className="text-slate-500 dark:text-slate-400">Landscaped</div>
                    <div className="font-medium text-slate-900 dark:text-white">{item.landscaped}</div>
                  </div>
                </div>

                {/* Column 2: Status & Possession */}
                <div className="space-y-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Possession & Status</h4>
                  <div className="p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Approx. Possession</div>
                    <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mb-3">{item.possession}</div>
                    <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                        <div className="bg-emerald-500 h-full w-2/3 animate-[widthGrow_1.5s_ease-out_forwards]"></div>
                    </div>
                    <div className="mt-3 text-xs text-slate-400">Construction in progress</div>
                  </div>
                </div>

                {/* Column 3: Actions */}
                <div className="space-y-4 flex flex-col justify-between">
                  <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Quick Actions</h4>
                      <div className="flex flex-col gap-2">
                          <a 
                              href={googleMapsUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center text-sm text-emerald-600 dark:text-emerald-400 hover:underline hover:translate-x-1 transition-transform"
                          >
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                              View on Google Maps
                          </a>
                          <a href="#" className="flex items-center text-sm text-emerald-600 dark:text-emerald-400 hover:underline hover:translate-x-1 transition-transform">
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                              Community Info & Documents
                          </a>
                          <button 
                            onClick={(e) => {
                                e.stopPropagation(); // Prevent row toggle
                                setViewFloorPlan(!viewFloorPlan);
                            }}
                            className="flex items-center text-sm text-emerald-600 dark:text-emerald-400 hover:underline hover:translate-x-1 transition-transform w-full text-left"
                          >
                              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                              {viewFloorPlan ? 'Hide Floor Plan' : 'View Floor Plan & Photos'}
                          </button>
                      </div>
                  </div>
                  <button className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-2 rounded-lg text-sm hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all">
                      Inquire About This Home
                  </button>
                </div>
              </div>

              <PropertyNotesPanel
                propertyId={item.id}
                currentUser={currentUser}
                users={users}
                notes={propertyNotes}
                accent="emerald"
                onSaveNote={onSavePropertyNote}
                onDeleteNote={onDeletePropertyNote}
              />

              {/* Floor Plan Viewer */}
              {viewFloorPlan && (
                  <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 animate-fade-in">
                      <div className="flex justify-between items-center mb-4">
                         <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Floor Plan Preview</h4>
                         <button 
                            onClick={() => setViewFloorPlan(false)}
                            className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white"
                         >
                            Close Preview
                         </button>
                      </div>
                      <div className="relative w-full aspect-video md:aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-inner">
                            <iframe 
                                src="https://drive.google.com/file/d/1cuIttY2NY56NOUiFkQ7O1wbSRnIAqG8x/preview" 
                                className="absolute inset-0 w-full h-full"
                                width="640" 
                                height="480" 
                                allow="autoplay"
                                title="Floor Plan"
                            ></iframe>
                      </div>
                  </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </React.Fragment>
  );
};

// --- Sorting Types ---
type SortKey = 'status' | 'address' | 'model' | 'type' | 'garageType' | 'price' | 'sqft';
interface SortConfig {
  key: SortKey;
  direction: 'asc' | 'desc';
}

export const InventoryDetail: React.FC<InventoryDetailProps> = ({ community, onBack, initialExpandedPropertyId, inventoryData, communitySchools, currentUser, users, propertyNotes, onSavePropertyNote, onDeletePropertyNote }) => {
  // State for Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [garageFilter, setGarageFilter] = useState('All'); // Added Garage Filter
  const [sqftRange, setSqftRange] = useState<[number, number]>([450, 4000]); // Added Sqft Slider Range
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  
  // State for Sorting
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);

  // --- Filtering & Sorting Logic ---
  const filteredInventory = useMemo(() => {
    // USE DATA FROM PROPS INSTEAD OF GLOBAL IMPORT
    let result = inventoryData || []; 

    // 1. Text Search
    if (searchTerm) {
        const lowerTerm = searchTerm.toLowerCase();
        result = result.filter(item => 
            item.address.toLowerCase().includes(lowerTerm) || 
            item.model.toLowerCase().includes(lowerTerm)
        );
    }
    
    // 2. Status Filter
    if (statusFilter !== 'All') {
        result = result.filter(item => item.status === statusFilter);
    }
    
    // 3. Type Filter
    if (typeFilter !== 'All') {
        result = result.filter(item => item.type.includes(typeFilter));
    }

    // 4. Garage Filter
    if (garageFilter !== 'All') {
        const gf = garageFilter.toLowerCase();
        if (gf === 'no garage') {
             result = result.filter(item => 
                item.garageType.toLowerCase().includes('no garage') || 
                item.garageType.toLowerCase().includes('surface') ||
                item.garageType.toLowerCase().includes('pad')
             );
        } else {
             result = result.filter(item => item.garageType.toLowerCase().includes(gf));
        }
    }

    // 5. Sqft Range Filter
    result = result.filter(item => item.sqft >= sqftRange[0] && item.sqft <= sqftRange[1]);

    // 6. Price Range Filter
    if (minPrice) {
        const min = parseInt(minPrice.replace(/\D/g, '')) || 0;
        result = result.filter(item => parseInt(item.price.replace(/\D/g, '')) >= min);
    }
    if (maxPrice) {
        const max = parseInt(maxPrice.replace(/\D/g, '')) || 0;
        result = result.filter(item => parseInt(item.price.replace(/\D/g, '')) <= max);
    }

    // 7. Sorting
    if (sortConfig) {
        result = [...result].sort((a, b) => {
            let aValue: any = '';
            let bValue: any = '';

            // Extract values based on sort key
            switch (sortConfig.key) {
                case 'price':
                    aValue = parseInt(a.price.replace(/[^0-9]/g, '')) || 0;
                    bValue = parseInt(b.price.replace(/[^0-9]/g, '')) || 0;
                    break;
                case 'sqft':
                    aValue = a.sqft;
                    bValue = b.sqft;
                    break;
                case 'status':
                    // Custom order: Available < Pending < Sold
                    const statusOrder = { 'Available': 1, 'Pending': 2, 'Sold': 3 };
                    aValue = statusOrder[a.status as keyof typeof statusOrder] || 99;
                    bValue = statusOrder[b.status as keyof typeof statusOrder] || 99;
                    break;
                case 'address':
                    aValue = a.address.toLowerCase();
                    bValue = b.address.toLowerCase();
                    break;
                case 'model':
                    aValue = a.model.toLowerCase();
                    bValue = b.model.toLowerCase();
                    break;
                case 'type':
                    aValue = a.type.toLowerCase();
                    bValue = b.type.toLowerCase();
                    break;
                case 'garageType':
                    aValue = a.garageType.toLowerCase();
                    bValue = b.garageType.toLowerCase();
                    break;
                default:
                    return 0;
            }

            if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
            if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }

    return result;
  }, [searchTerm, statusFilter, typeFilter, garageFilter, sqftRange, minPrice, maxPrice, sortConfig, inventoryData]);

  // --- Sort Handler ---
  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // --- Summary Statistics Calculation ---
  const stats = useMemo(() => {
    const total = filteredInventory.length;
    const available = filteredInventory.filter(i => i.status === 'Available').length;
    const pending = filteredInventory.filter(i => i.status === 'Pending').length;
    
    // Status Data for Chart
    const statusData = [
        { label: 'Available', value: available, color: '#10b981' }, 
        { label: 'Pending', value: pending, color: '#f59e0b' },   
        { label: 'Sold', value: total - available - pending, color: '#64748b' } 
    ].filter(d => d.value > 0);

    // Type Data for Chart
    const typeCounts: Record<string, number> = {};
    filteredInventory.forEach(item => {
        const t = item.type.split('/')[0].trim(); 
        typeCounts[t] = (typeCounts[t] || 0) + 1;
    });
    const typeData = Object.entries(typeCounts)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);

    // Garage Data for Chart
    const garageCounts: Record<string, number> = {
        'Double': 0,
        'Single': 0,
        'No Garage': 0,
        'Other': 0
    };

    filteredInventory.forEach(item => {
        const gType = (item.garageType || '').toLowerCase();
        if (gType.includes('double')) {
            garageCounts['Double']++;
        } else if (gType.includes('single') && !gType.includes('family')) {
             garageCounts['Single']++;
        } else if (gType.includes('no garage') || gType.includes('surface') || gType.includes('pad') || gType.includes('none')) {
             garageCounts['No Garage']++;
        } else {
             garageCounts['Other']++;
        }
    });

    const garageData = [
        { label: 'Double', value: garageCounts['Double'], color: '#3b82f6' }, 
        { label: 'Single', value: garageCounts['Single'], color: '#8b5cf6' }, 
        { label: 'No Garage', value: garageCounts['No Garage'], color: '#ef4444' }, 
        { label: 'Other', value: garageCounts['Other'], color: '#94a3b8' } 
    ].filter(d => d.value > 0);

    // Scatter Plot Data & Raw Prices for Histogram
    const prices: number[] = [];
    const scatterData = filteredInventory.map(item => {
        const p = parseInt(item.price.replace(/[^0-9]/g, ''));
        if (!isNaN(p)) prices.push(p);
        return {
            x: item.sqft,
            y: p,
            label: item.model,
            status: item.status
        };
    }).filter(d => !isNaN(d.x) && !isNaN(d.y) && d.y > 0);

    const avgPrice = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;

    return { total, available, pending, avgPrice, statusData, typeData, garageData, scatterData, prices };
  }, [filteredInventory]);

  // --- PDF Download Handler ---
  const handleDownloadPDF = () => {
    setIsGeneratingPdf(true);
    
    try {
        const doc = new jsPDF({ orientation: 'landscape' });
        
        // --- Header Section ---
        doc.setFillColor(16, 185, 129); // Emerald 500
        doc.rect(0, 0, 297, 20, "F"); 
        
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("MOZAIC INVENTORY REPORT", 14, 13);
        
        // --- Community Info ---
        doc.setTextColor(33, 33, 33);
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text(community.name.toUpperCase(), 14, 35);
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.text(`${community.type} | Sherwood Park`, 14, 40);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 45);
        
        // --- Summary Stats ---
        doc.setFillColor(248, 250, 252); 
        doc.rect(14, 50, 269, 20, "F");
        doc.setDrawColor(226, 232, 240); 
        doc.rect(14, 50, 269, 20, "S");
        
        doc.setFontSize(10);
        doc.text("TOTAL INVENTORY", 20, 63);
        doc.setFont("helvetica", "bold");
        doc.text(stats.total.toString(), 60, 63);
        
        doc.setFont("helvetica", "normal");
        doc.text("AVAILABLE", 90, 63);
        doc.setTextColor(16, 185, 129);
        doc.setFont("helvetica", "bold");
        doc.text(stats.available.toString(), 115, 63);
        
        doc.setTextColor(33, 33, 33);
        doc.setFont("helvetica", "normal");
        doc.text("AVG PRICE", 145, 63);
        doc.setFont("helvetica", "bold");
        doc.text(`$${stats.avgPrice.toLocaleString()}`, 170, 63);
        
        // --- Table ---
        const tableColumn = [
            "Status", 
            "Address Details", 
            "Model Info", 
            "Features", 
            "Interior", 
            "Garage", 
            "Site Specs", 
            "Price", 
            "Possession"
        ];

        const tableRows = filteredInventory.map(item => [
          item.status,
          `${item.address}\nLot: ${item.blockLot}`,
          `${item.model}\n${item.type}`,
          `${item.bed} Bed | ${item.bath} Bath\n${item.sqft} SqFt`,
          item.interior,
          item.garageType,
          `Side Entry: ${item.sideEntry}\nLandscaped: ${item.landscaped}`,
          item.price,
          item.possession
        ]);

        autoTable(doc, {
          startY: 80,
          head: [tableColumn],
          body: tableRows,
          theme: 'grid',
          headStyles: { 
              fillColor: [16, 185, 129], 
              fontSize: 9,
              fontStyle: 'bold',
              halign: 'left'
          },
          bodyStyles: { 
              fontSize: 8, 
              textColor: [50, 50, 50],
              cellPadding: 3,
              valign: 'middle'
          },
          alternateRowStyles: { 
              fillColor: [248, 250, 252] 
          },
          columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 20 },
            1: { cellWidth: 45 },
            2: { cellWidth: 35 },
            3: { cellWidth: 30 },
            4: { cellWidth: 35 },
            5: { cellWidth: 25 },
            6: { cellWidth: 30 },
            7: { fontStyle: 'bold', halign: 'right', cellWidth: 25 },
            8: { cellWidth: 25 }
          },
          didParseCell: function(data: any) {
              if (data.section === 'body' && data.column.index === 0) {
                  const status = data.cell.raw;
                  if (status === 'Available') {
                      data.cell.styles.textColor = [16, 185, 129];
                  } else if (status === 'Pending') {
                      data.cell.styles.textColor = [245, 158, 11];
                  }
              }
          }
        });
        
        doc.save(`${community.name}_Inventory_Report.pdf`);
    } catch (error) {
        console.error("PDF Generation failed:", error);
        alert("Failed to generate PDF. Please try again.");
    } finally {
        setIsGeneratingPdf(false);
    }
  };

  const renderSortableHeader = (label: string, sortKey: SortKey, alignRight = false) => (
    <th 
        className={`p-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none`}
        onClick={() => handleSort(sortKey)}
    >
        <div className={`flex items-center gap-1 ${alignRight ? 'justify-end' : ''}`}>
            {label}
            <SortIcon 
                active={sortConfig?.key === sortKey} 
                direction={sortConfig?.key === sortKey ? sortConfig.direction : 'asc'} 
            />
        </div>
    </th>
  );

  const schoolConfig = communitySchools.find((item) => item.communityId === community.id);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-screen pb-12 transition-colors duration-300 animate-fade-in">
      {/* Top Navigation Bar */}
      <div className="bg-white/95 backdrop-blur dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 sticky top-16 z-30 transition-all">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button 
                    onClick={onBack}
                    className="mr-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-all hover:-translate-x-1"
                    aria-label="Back"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                </button>
                <div className="animate-slide-up">
                    <h1 className="text-xl md:text-2xl font-medium font-serif text-slate-900 dark:text-white">
                        {community.name}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Sherwood Park • {community.type}</p>
                </div>
            </div>
            
            <div className="flex gap-3 w-full md:w-auto animate-slide-up delay-100">
                <button 
                  onClick={() => setShowFilters(!showFilters)}
                  className={`flex-1 md:flex-none flex items-center justify-center px-4 py-2 border rounded-lg text-sm font-medium transition-all hover:shadow-md active:scale-95 ${showFilters ? 'bg-slate-100 border-slate-300 dark:bg-slate-800 dark:border-slate-500' : 'border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'} text-slate-700 dark:text-slate-200`}
                >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                    Filters
                </button>
                <button 
                    onClick={handleDownloadPDF}
                    disabled={isGeneratingPdf}
                    className="flex-1 md:flex-none flex items-center justify-center bg-slate-900 dark:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 dark:hover:bg-emerald-700 transition-all shadow-lg shadow-slate-900/10 hover:shadow-slate-900/20 active:scale-95 disabled:opacity-50 disabled:cursor-wait"
                >
                    {isGeneratingPdf ? (
                        <>
                           <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                           Generating...
                        </>
                    ) : (
                        <>
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                            Download PDF
                        </>
                    )}
                </button>
            </div>
        </div>
        
        {/* Collapsible Filter Panel */}
        <div className={`overflow-hidden transition-all duration-300 ease-in-out bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 ${showFilters ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {/* Search */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Search</label>
                    <div className="relative">
                        <input 
                            type="text" 
                            placeholder="Address, Model..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-shadow"
                        />
                        <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                </div>
                
                {/* Status */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Status</label>
                    <select 
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                    >
                        <option value="All">All Statuses</option>
                        <option value="Available">Available</option>
                        <option value="Pending">Pending</option>
                        <option value="Sold">Sold</option>
                    </select>
                </div>

                {/* Home Type */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Home Type</label>
                    <select 
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                    >
                        <option value="All">All Types</option>
                        <option value="Single Family">Single Family</option>
                        <option value="Duplex">Duplex</option>
                        <option value="Townhouse">Townhouse</option>
                        <option value="Condo">Condo</option>
                    </select>
                </div>

                {/* Garage Type Filter */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Garage Type</label>
                    <select 
                        value={garageFilter}
                        onChange={(e) => setGarageFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                    >
                        <option value="All">All Garage Types</option>
                        <option value="Double">Double Garage</option>
                        <option value="Single">Single Garage</option>
                        <option value="No Garage">No Garage</option>
                    </select>
                </div>

                {/* Sq Ft Range Slider */}
                <div className="space-y-1 md:col-span-2 lg:col-span-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Square Footage</label>
                    <DualRangeSlider 
                        min={450} 
                        max={4000}
                        step={100}
                        value={sqftRange} 
                        onChange={setSqftRange} 
                        formatLabel={(v) => `${v} sqft`}
                    />
                </div>

                {/* Price Range Filter */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Price Range</label>
                    <div className="flex gap-2">
                        <input
                            type="number"
                            placeholder="Min $"
                            value={minPrice}
                            onChange={(e) => setMinPrice(e.target.value)}
                            className="w-1/2 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                        />
                        <input
                            type="number"
                            placeholder="Max $"
                            value={maxPrice}
                            onChange={(e) => setMaxPrice(e.target.value)}
                            className="w-1/2 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none transition-shadow"
                        />
                    </div>
                </div>
            </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {schoolConfig && (schoolConfig.jrHighSchools.length > 0 || schoolConfig.srHighSchools.length > 0) && (
            <div className="bg-white dark:bg-slate-800 rounded-xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Community School Zones</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                        <p className="font-bold text-slate-900 dark:text-white mb-1">Jr High</p>
                        <p className="text-slate-600 dark:text-slate-300">{schoolConfig.jrHighSchools.join(', ') || 'Not set'}</p>
                    </div>
                    <div>
                        <p className="font-bold text-slate-900 dark:text-white mb-1">Sr High</p>
                        <p className="text-slate-600 dark:text-slate-300">{schoolConfig.srHighSchools.join(', ') || 'Not set'}</p>
                    </div>
                </div>
            </div>
        )}
        
        {/* Dashboard Summary Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {/* Card 1: Key Metrics */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in">
                <div>
                    <h3 className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider mb-4">Market Snapshot</h3>
                    <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-4xl font-semibold font-serif text-slate-900 dark:text-white">{stats.available}</span>
                        <span className="text-sm text-emerald-600 font-medium">Available</span>
                    </div>
                    <p className="text-xs text-slate-400 mb-6">out of {stats.total} total listings</p>
                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Average List Price</p>
                    <p className="text-xl font-semibold text-slate-800 dark:text-slate-100">${stats.avgPrice.toLocaleString()}</p>
                </div>
            </div>

            {/* Card 2: Status Distribution */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in delay-100">
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider mb-4">Inventory Status</h3>
                <StatusPieChart data={stats.statusData} />
            </div>

             {/* Card 3: Type Distribution */}
             <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in delay-200">
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider mb-4">Home Types</h3>
                <BarChart data={stats.typeData} />
            </div>

            {/* Card 4: Garage Distribution */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in delay-300">
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider mb-4">Garage Types</h3>
                <StatusPieChart data={stats.garageData} />
            </div>
        </div>

        {/* Analytics Section - Two Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up delay-200">
            {/* Scatter Plot Card */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                    <div>
                        <h3 className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">Price vs Square Footage</h3>
                        <p className="text-xs text-slate-400 mt-1">Identify value outliers and sizing trends across inventory.</p>
                    </div>
                    {/* Legend */}
                    <div className="flex gap-3">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Available
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <span className="w-2 h-2 rounded-full bg-amber-500"></span> Pending
                        </div>
                    </div>
                </div>
                <ScatterPlot data={stats.scatterData} />
            </div>

            {/* Price Histogram Card */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h3 className="text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">Price Distribution</h3>
                        <p className="text-xs text-slate-400 mt-1">Frequency of homes within price ranges.</p>
                    </div>
                </div>
                <PriceHistogram data={stats.prices} />
            </div>
        </div>

        {/* Results Table */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden animate-slide-up delay-300">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            <th className="p-4 w-12">{/* Expand Toggle */}</th>
                            {renderSortableHeader('Status', 'status')}
                            {renderSortableHeader('Address', 'address')}
                            {renderSortableHeader('Model', 'model')}
                            {renderSortableHeader('Type', 'type')}
                            {renderSortableHeader('Garage', 'garageType')}
                            {renderSortableHeader('Price', 'price')}
                            {renderSortableHeader('Features', 'sqft')}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {filteredInventory.length > 0 ? (
                            filteredInventory.map((item, idx) => (
                                <InventoryRow 
                                    key={item.id} 
                                    item={item} 
                                    index={idx} 
                                    context={`${community.name}, AB`} 
                                    defaultOpen={initialExpandedPropertyId === item.id}
                                    currentUser={currentUser}
                                    users={users}
                                    propertyNotes={propertyNotes}
                                    onSavePropertyNote={onSavePropertyNote}
                                    onDeletePropertyNote={onDeletePropertyNote}
                                />
                            ))
                        ) : (
                            <tr>
                                <td colSpan={8} className="p-8 text-center text-slate-500 dark:text-slate-400">
                                    No inventory matches your filters.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            
            {/* Footer / Pagination Placeholder */}
            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
                <span>Showing {filteredInventory.length} properties</span>
                <div className="flex gap-2">
                    <button disabled className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 opacity-50 cursor-not-allowed">Previous</button>
                    <button disabled className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 opacity-50 cursor-not-allowed">Next</button>
                </div>
            </div>
        </div>

      </div>
    </div>
  );
};
