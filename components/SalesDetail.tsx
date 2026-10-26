import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Community, SalesItem, User } from '../types';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { trackReportDownload } from "./api/reportDownloads";
import { usePropertyNotes, PropertyNote } from './api/usePropertyNotes';
import { PropertyNotesPopover } from './PropertyNotesPopover';
import radarLogo from '../assets/Radar.png';
import { getCommunityClusterName } from '../constants';
import { ReportDownloadDialog, ReportGenerationLoader, ReportDataScope, ReportLayout } from './ReportDownloadDialog';
import { preparePdfProfilePhoto } from './pdfProfilePhoto';
      import {Clock3, CalendarDays, Building2, Home, DoorOpen, Trees, Calendar, Hammer, GraduationCap} from "lucide-react";

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
  currentUser?: User | null;
  favoriteKeySet?: Set<string>;
  onToggleFavorite?: (propertyId: string, dashboardType: 'ANALYTICS') => void;
  onPropertyLink?: (propertyId: string) => void;
  initialResultsLayout?: 'list' | 'tiles' | 'map';
  onResultsLayoutChange?: (layout: 'list' | 'tiles' | 'map') => void;
  highlightQuery?: string;
}

// --- Sorting Types ---

type SalesSortKey = 'status' | 'address' | 'dom' | 'type' | 'garageType' | 'soldDate' | 'soldPrice' | 'size' | 'beds' | 'baths';
interface SalesSortConfig {
  key: SalesSortKey;
  direction: 'asc' | 'desc';
}

const analyticsFilterParam = (name: string) => `filter.${name}`;

const readAnalyticsFilterValues = (name: string): string[] => {
  if (typeof window === 'undefined') return [];
  return new URLSearchParams(window.location.search)
    .getAll(analyticsFilterParam(name))
    .map((value) => value.trim())
    .filter(Boolean);
};

const readAnalyticsFilterValue = (name: string): string => readAnalyticsFilterValues(name)[0] ?? '';
const readAnalyticsNumberFilters = (name: string): number[] => readAnalyticsFilterValues(name).map(Number).filter(Number.isFinite);
const readAnalyticsDate = (name: string): Date | undefined => {
  const value = readAnalyticsFilterValue(name);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
};
const formatAnalyticsDate = (date?: Date): string => date
  ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  : '';
const readAnalyticsSort = (): SalesSortConfig => {
  const key = readAnalyticsFilterValue('sort') as SalesSortKey;
  const direction = readAnalyticsFilterValue('direction');
  const keys: SalesSortKey[] = ['status', 'address', 'dom', 'type', 'garageType', 'soldDate', 'soldPrice', 'size', 'beds', 'baths'];
  return keys.includes(key) && (direction === 'asc' || direction === 'desc') ? { key, direction } : { key: 'soldPrice', direction: 'desc' };
};

// --- Icons ---
import { BedDouble, Bath, Heart, Ruler, Layers, StickyNote, RotateCw } from 'lucide-react';
import {DateRangePicker} from "@/components/DateRangePicker.tsx";
import { formatPropertyStatusLabel, propertyStatusBadgeClass } from './utils/propertyStatusStyles';

const BedIcon = () => (
  <BedDouble className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const BathIcon = () => (
  <Bath className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const AreaIcon = () => (
  <Ruler className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const FloorsIcon = () => (
  <Layers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mr-1.5" />
);

const ceilToHalf = (value: number) => Math.ceil(value * 2) / 2;



const CollapsibleChartCard = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden animate-slide-up delay-200">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
        aria-expanded={isOpen}
      >
        <div>
          <p className="text-xs font-black uppercase tracking-widest dark:text-white">{title}</p>
        </div>
        <span className={`text-slate-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>⌄</span>
      </button>
      {isOpen && <div className="space-y-6 border-t border-slate-100 p-4 dark:border-slate-700">{children}</div>}
    </div>
  );
};

const getPropertyClassBadge = (propertyClass?: string | null) => {
  const normalized = String(propertyClass ?? '').trim().toLowerCase();
  if (normalized === 'condo') return { label: 'C', title: 'Condo', className: 'border-sky-300 bg-sky-100 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200' };
  if (normalized === 'single family') return { label: 'SF', title: 'Single Family', className: 'border-emerald-300 bg-emerald-100 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200' };
  return null;
};


const PropertyClassBadge = ({ propertyClass }: { propertyClass?: string | null }) => {
  const badge = getPropertyClassBadge(propertyClass);
  if (!badge) return null;

  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md border px-1.5 text-[10px] font-black uppercase leading-none tracking-wide ${badge.className}`}
      title={badge.title}
      aria-label={badge.title}
    >
      {badge.label}
    </span>
  );
};

const formatBooleanLike = (value?: string | boolean | null) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const normalized = String(value).trim().toLowerCase();
  if (['true', 'yes', 'y', '1'].includes(normalized)) return 'Yes';
  if (['false', 'no', 'n', '0'].includes(normalized)) return 'No';
  return String(value);
};

const SortIcon = ({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) => (
    <svg className={`w-3 h-3 ml-1 transition-all transform ${active ? 'text-pink-600 dark:text-pink-400' : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100'} ${active && direction === 'desc' ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
    </svg>
);

// --- Advanced Chart Components ---

const StatusPieChart = ({ data, onLegendClick, activeLabels = [] }: { data: { label: string; value: number; color: string }[]; onLegendClick?: (label: string) => void; activeLabels?: string[] }) => {
  const total = data.reduce((acc, item) => acc + item.value, 0);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;

  let currentOffset = 0;

  const visibleSlices = data.filter((item) => item.value > 0);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-24 w-24 flex-shrink-0 group">
        <svg viewBox="0 0 100 100" className="transform -rotate-90 w-full h-full drop-shadow-lg">
          {visibleSlices.map((item, index) => {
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
      <div className="w-full min-w-0 space-y-2">
        {data.map((item, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onLegendClick?.(item.label)}
            className={`flex w-full items-center rounded-lg px-2 py-1 text-left text-xs animate-slide-up transition-all ${onLegendClick ? 'cursor-pointer hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500/60 dark:hover:bg-slate-700/70' : ''} ${activeLabels.includes(item.label) ? 'bg-pink-50 ring-1 ring-pink-200 dark:bg-pink-500/10 dark:ring-pink-500/30' : ''}`}
            style={{ animationDelay: `${index * 100}ms` }}
            aria-pressed={activeLabels.includes(item.label)}
            title={onLegendClick ? `Filter by ${item.label}` : undefined}
          >
            <span className="w-3 h-3 rounded-full mr-2 shadow-sm flex-shrink-0" style={{ backgroundColor: item.color }}></span>
            <span className="mr-2 whitespace-nowrap text-[11px] font-medium text-slate-600 dark:text-slate-300">{item.label}</span>
            <span className="ml-auto flex-shrink-0 text-[11px] font-semibold text-slate-900 dark:text-white">
              {total > 0 ? Math.round((item.value / total) * 100) : 0}%
            </span>
          </button>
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
            <span
              className=" min-w-[140px] max-w-[180px] text-slate-500 dark:text-slate-400 font-medium pr-3 whitespace-normal leading-tight group-hover:text-emerald-600 transition-colors">
              {item.label}
            </span>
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
    if (width === 0) return <div ref={containerRef} className="w-full h-[420px] lg:h-[480px] bg-slate-50/50 dark:bg-slate-900/50 rounded-xl" />;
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
                        <text x={padding.left - 5} y={scaleY(val)} dy="3" textAnchor="end" className="text-[11px] lg:text-[12px] fill-slate-400 font-medium font-mono">{val}</text>
                    </g>
                ))}
                {bins.map((bin, i) => {
                    const x = padding.left + (i * (innerWidth / bins.length)) + barGap / 2;
                    const y = scaleY(bin.count);
                    const h = (height - padding.bottom) - y;
                    return (
                        <g key={i} onMouseEnter={() => setHoveredBin(i)} onMouseLeave={() => setHoveredBin(null)}>
                            <rect x={x} y={y} width={barWidth} height={h} rx="3" className={`transition-all duration-300 ${hoveredBin === i ? 'fill-pink-400' : 'fill-pink-600'} opacity-90`} />
                            <text x={x + barWidth / 2} y={height - 15} textAnchor="middle" className="text-[11px] lg:text-[12px] fill-slate-400 font-medium font-mono" style={{ display: width < 400 && i % 2 !== 0 ? 'none' : 'block' }}>${(bin.min / 1000).toFixed(0)}k</text>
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

    const SalesDetailField = ({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) => (
      <div className="flex items-start gap-3 rounded-lg border-slate-700/70 bg-slate-900/45 p-2">
        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-emerald-300 ring-1 ring-slate-700/70">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</p>
          <div className="mt-0.5 text-xs font-semibold text-slate-100">{value}</div>
        </div>
      </div>
    );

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
const padding = { top: 32, right: 48, bottom: 56, left: 72 };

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
                     <text x={padding.left - 10} y={scaleY(val)} dy="4" textAnchor="end" className="text-[11px] lg:text-[12px] fill-slate-400 font-medium font-mono">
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
                     <text x={scaleX(val)} y={height - padding.bottom + 15} textAnchor="middle" className="text-[11px] lg:text-[12px] fill-slate-400 font-medium font-mono">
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
                    item.status === 'Active' ? 'fill-emerald-500 stroke-white dark:stroke-slate-900 stroke-2' : 
                    item.status === 'Pending' ? 'fill-amber-500 stroke-white dark:stroke-slate-900 stroke-2' : 
                    item.status === 'Sold' ? 'fill-red-500 stroke-white dark:stroke-slate-900 stroke-2' :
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


// --- Row Component ---
const SalesRow: React.FC<{ item: SalesItem; index: number; favoriteKeySet?: Set<string>; onToggleFavorite?: (propertyId: string, dashboardType: 'ANALYTICS') => void; onPropertyLink?: (propertyId: string) => void; currentUser?: User | null; hasNotes?: boolean; notes?: PropertyNote[]; onAddNote: (propertyId: string, note: string) => Promise<PropertyNote | null>; onUpdateNote: (noteId: string, note: string) => Promise<PropertyNote | null>; onDeleteNote: (noteId: string) => Promise<void>; }> = ({ item, index, favoriteKeySet, onToggleFavorite, onPropertyLink, currentUser, hasNotes = false, notes = [], onAddNote, onUpdateNote, onDeleteNote }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isNoteOpen, setIsNoteOpen] = useState(false);
    const [noteAnchorTop, setNoteAnchorTop] = useState<number>();
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.address}, ${item.community || 'AB'}`)}`;

    return (
        <React.Fragment>
            <tr
                onClick={() => { onPropertyLink?.(item.id); setIsOpen(!isOpen); }}
                className={`
                  group cursor-pointer transition-all duration-200 animate-slide-up
                  ${isOpen ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800 hover:translate-x-1'}
                  border-b border-slate-100 dark:border-slate-700 last:border-0
                `}
                style={{ animationDelay: `${index * 50}ms` }}
            >
                <td className="w-12 p-1">
                  <button type="button" className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform ${isOpen ? "rotate-180" : ""}`}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                </td>
                <td className="p-4">
                    <span className={propertyStatusBadgeClass(item.status,     'w-20 justify-center py-2 text-xs')}>
                        {formatPropertyStatusLabel(item.status)}
                    </span>
                </td>

                  <td className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white group-hover:text-pink-700 dark:group-hover:text-pink-400 transition-colors"><a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} title="Open this property address in Google Maps (new tab)" className="rounded-sm underline decoration-transparent underline-offset-4 transition hover:text-pink-700 hover:decoration-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500 dark:hover:text-pink-300">{item.address}</a><PropertyClassBadge propertyClass={item.propertyClass} /></div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{item.community || 'Community unavailable'}</div>
                    </div>

                  </div>
                </td>

                <td className="p-4">
                    <div className="text font-bold text-slate-800 dark:text-slate-200">{item.dom} <span className="text-[8px] text-slate-400 font-medium">days</span></div>
                </td>
                <td className="p-4 text-slate-600 dark:text-slate-300">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{item.buildingType ?? 'Type unavailable'}</div>
                    <div className="text-[10px] text-slate-400 font-bold">{item.propertyStyle ?? 'Style unavailable'}</div>
                </td>

                <td className="p-4 text-sm text-slate-600 dark:text-slate-300">{normalizeGarageType(item.garageType)}</td>
                <td className="p-4">
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {item.soldDateLabel ?? '—'}
                </div>

                </td>

                <td className="p-4 font-semibold text-slate-900 dark:text-white">
                    <div className="font-black text-slate-950 dark:text-white text-base">${item.soldPrice?.toLocaleString()}</div>
                    {item.condoFees ? <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Condo ${Number(item.condoFees).toLocaleString()}</div> : null}
                    <div className="text-[10px] text-slate-400 line-through decoration-pink-500/30 font-bold">${item.listPrice?.toLocaleString()}</div>
                </td>

                <td className="p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">

                    {/* Left Section */}
                    <div className="flex items-center gap-4">
                      <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                        <BedIcon /> {ceilToHalf(item.beds)}
                      </span>

                      <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                        <BathIcon /> {ceilToHalf(item.baths)}
                      </span>

                      <span className="flex items-center bg-slate-100 dark:bg-slate-700/50 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-600">
                        <AreaIcon /> {item.size}
                      </span>
                    </div>

                    {/* Right Section - Notes and Heart */}
                    {/*<div className="flex items-center gap-2">*/}
                    {/*  <button*/}
                    {/*    onClick={(event) => {*/}
                    {/*      event.stopPropagation();*/}
                    {/*      setNoteAnchorTop(event.currentTarget.getBoundingClientRect().top);*/}
                    {/*      setIsNoteOpen(true);*/}
                    {/*    }}*/}
                    {/*    className={`relative p-1.5 rounded-full transition-all duration-200 ${hasNotes ? 'bg-fuchsia-100 text-fuchsia-600 shadow-sm ring-1 ring-fuchsia-200 hover:bg-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:ring-fuchsia-500/30' : 'text-slate-400 hover:bg-fuchsia-100 hover:text-fuchsia-500 dark:hover:bg-fuchsia-900/30'}`}*/}
                    {/*    title={hasNotes ? `${notes.length} saved note${notes.length === 1 ? '' : 's'}` : 'Add note'}*/}
                    {/*  >*/}
                    {/*    <StickyNote*/}
                    {/*      strokeWidth={hasNotes ? 2.4 : 1.6}*/}
                    {/*      className={`w-5 h-5 transition-all duration-200 ${hasNotes ? 'fill-fuchsia-200/70 scale-110 dark:fill-fuchsia-400/20' : ''}`}*/}
                    {/*    />*/}
                    {/*    {hasNotes && (*/}
                    {/*      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-fuchsia-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-900">*/}
                    {/*        {Math.min(notes.length, 9)}*/}
                    {/*      </span>*/}
                    {/*    )}*/}
                    {/*  </button>*/}

                    {/*  <button*/}
                    {/*    onClick={(event) => {*/}
                    {/*      event.stopPropagation();*/}
                    {/*      onToggleFavorite?.(item.id, 'ANALYTICS');*/}
                    {/*    }}*/}
                    {/*    className="p-1.5 rounded-full hover:bg-rose-200 dark:hover:bg-rose-900/30 transition-colors"*/}
                    {/*    title="Add to favorites"*/}
                    {/*  >*/}
                    {/*    <Heart*/}
                    {/*      strokeWidth={1.5}*/}
                    {/*      className={`w-5 h-5 transition-all duration-200 ${*/}
                    {/*        favoriteKeySet?.has(`ANALYTICS:${item.id}`)*/}
                    {/*          ? 'text-rose-500 fill-rose-500 scale-110'*/}
                    {/*          : 'text-slate-400 fill-transparent hover:text-rose-400'*/}
                    {/*      }`}*/}
                    {/*    />*/}
                    {/*  </button>*/}
                    {/*</div>*/}

                  </div>
                </td>

            </tr>

            {isOpen && (
                <tr>
                  <td colSpan={9} className="bg-slate-950">
                    <div className="relative mx-4 my-3 rounded-2xl bg-slate-900/70 p-5 shadow-lg animate-expand">

                        {/* Status Accent */}
                          <span
                              className={`absolute left-0 top-5 bottom-5 w-1 rounded-full ${
                                item.status === "Active"
                                  ? "bg-emerald-400"
                                  : item.status === "Pending"
                                  ? "bg-amber-400"
                                  : item.status === "Sold"
                                  ? "bg-red-500"
                                  : "bg-slate-400"
                              }`}
                            />

                        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
                        <div>
                          <h4 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-500">
                            Historical Features
                          </h4>

                          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            <SalesDetailField icon={Building2} label="Zero Lot Line" value={item.zeroLotLine == null ? "—" : item.zeroLotLine ? "Yes" : "No"} />
                            <SalesDetailField icon={Home} label="Den Level" value={item.denLevel ?? "—"} />
                            <SalesDetailField icon={DoorOpen} label="Side Entry" value={item.separateEntrance == null ? "—" : item.separateEntrance ? "Yes" : "No"} />
                            <SalesDetailField icon={Trees} label="Landscaped" value={formatBooleanLike(item.landscaped)} />
                            <SalesDetailField icon={Calendar} label="Year Built" value={item.yearBuilt ?? "—"} />
                            <SalesDetailField icon={Hammer} label="Basement" value={item.basement || item.basementDevelopment ? [item.basement, item.basementDevelopment].filter(Boolean).join(" • ") : "—"} />
                            <SalesDetailField icon={GraduationCap} label="Jr High School" value={item.jrHighSchool ?? "—"} />
                            <SalesDetailField icon={GraduationCap} label="Sr High School" value={item.srHighSchool ?? "—"} />
                          </div>
                        </div>

                        <div>
                          <h4 className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">
                            Market Context
                          </h4>

                          {(() => {
                            const ratioValue = item.listPrice ? (item.soldPrice / item.listPrice) * 100 : 0;
                            const ratio = item.listPrice ? ratioValue.toFixed(1) : "—";
                            const ratioWidth = Math.min(100, ratioValue);

                            return (
                              <>
                                <div className="mt-3 flex items-end justify-between gap-4">
                                  <div>
                                    <p className="text-sm font-semibold text-white">Pricing Accuracy</p>
                                    <p className="mt-1 text-xs text-slate-400">Sold / List Price</p>
                                  </div>

                                  <p className="text-xl font-black text-pink-400">{ratio}%</p>
                                </div>

                                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
                                  <div
                                    className="h-full rounded-full bg-pink-500 transition-all"
                                    style={{ width: `${ratioWidth}%` }}
                                  />
                                </div>

                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
            )}
            {isNoteOpen && (
              <PropertyNotesPopover
                propertyId={item.id}
                address={item.address}
                notes={notes}
                currentUserId={currentUser?.id}
                isSuperAdmin={currentUser?.role === 'SuperAdmin'}
                anchorTop={noteAnchorTop}
                onClose={() => setIsNoteOpen(false)}
                onAddNote={onAddNote}
                onUpdateNote={onUpdateNote}
                onDeleteNote={onDeleteNote}
              />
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
<div className="relative w-full py-4 select-none">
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

    const MultiSelectDropdown = ({
      label, placeholder, options, values,      onChange,   }: {
      label: string;  placeholder: string;
      options: string[];
      values: string[];
      onChange: (vals: string[]) => void;
    }) => {
      const [open, setOpen] = useState(false);
      const ref = useRef<HTMLDivElement>(null);

      // Close on outside click
      useEffect(() => {
        const handler = (e: MouseEvent) => {
          if (ref.current && !ref.current.contains(e.target as Node)) {
            setOpen(false);
          }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
      }, []);

      const toggle = (opt: string) => {
        onChange(
          values.includes(opt)
            ? values.filter(v => v !== opt)
            : [...values, opt]
        );
      };

      const remove = (opt: string) => {
        onChange(values.filter(v => v !== opt));
      };

      const showScrollHint = options.length > 6;

      return (
        <div ref={ref} className="relative">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            {label}
          </label>

          {/* Input */}
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            className="
              w-full h-11
              px-4
              flex items-center gap-2
              rounded-lg
              bg-slate-800
              border border-slate-700
              text-sm text-white
              focus:outline-none
              focus:ring-2 focus:ring-cyan-500/50
              overflow-hidden
            "

          >
            {values.length === 0 && (
              <span className="text-slate-400">{placeholder}</span>
            )}

            {values.map(v => (
              <span
                key={v}
                className="
                  flex items-center gap-1
                    bg-slate-700 text-white
                    px-2 py-0.5 rounded-md text-xs font-medium

                  px-2 py-0.5
                  rounded-full
                  text-xs font-semibold
                "
              >
                {v}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(v);
                  }}
                  className="hover:text-pink-900"
                >
                  ×
                </button>
              </span>
            ))}

<span className="ml-auto flex-shrink-0 text-slate-400">
              <svg className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </span>
          </button>

          {/* Dropdown */}
          {open && (
            <div className="
              absolute z-[80] mt-2 w-full max-h-72 overflow-y-auto overscroll-contain
              rounded-xl
              bg-slate-900
              border border-slate-700
              shadow-2xl ring-1 ring-white/10
            ">
              {showScrollHint && (
                <div className="sticky top-0 z-10 border-b border-slate-700 bg-slate-900/95 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 shadow-sm backdrop-blur">
                  Scroll for more options ↓
                </div>
              )}
              {options.map(opt => (
                <label
                  key={opt}
                  className="
                    flex items-center gap-3
                      px-4 py-2
                      text-sm text-slate-200
                      cursor-pointer
                      hover:bg-slate-800
                  "
                >
                  <input
                    type="checkbox"
                    checked={values.includes(opt)}
                    onChange={() => toggle(opt)}
                    className="accent-pink-500"
                  />
                  <span className="truncate">{opt}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      );
    };




    const normalizeGarageType = (g?: string) => {
  if (!g) return 'None';

  const v = g.toLowerCase();
  const isAttached = v.includes('attach');
  const isDetached = v.includes('detach') || v.includes('detatch');

  if (v.includes('single') && isDetached) return 'Single Detached';
  if (v.includes('single') && isAttached) return 'Single Attached';

  if (v.includes('double') && isDetached) return 'Double Detached';
  if (v.includes('double') && isAttached) return 'Double Attached';

  if (v.includes('triple') && isDetached) return 'Triple Detached';
  if (v.includes('triple') && isAttached) return 'Triple Attached';
  if (v.includes('triple')) return 'Triple';
  if (v.includes('parking pad')) return 'Parking Pad';
  if (v.includes('surface')) return 'Surface';
  if (v.includes('stall')) return 'Stall';

  return 'None';
};


const SalesTile: React.FC<{ item: SalesItem; onPropertyLink?: (propertyId: string) => void }> = ({ item, onPropertyLink }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${item.address}, ${item.community || 'AB'}`)}`;

  const toggleTile = () => {
    onPropertyLink?.(item.id);
    setIsFlipped((flipped) => !flipped);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={toggleTile}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggleTile();
        }
      }}
      className="group cursor-pointer rounded-2xl border border-pink-100/80 bg-gradient-to-br from-white via-pink-50/35 to-sky-50/45 p-5 shadow-[0_14px_35px_rgba(15,23,42,0.08)] ring-1 ring-white/70 transition-all hover:-translate-y-1 hover:border-pink-200 hover:shadow-[0_22px_45px_rgba(236,72,153,0.14)] focus:outline-none focus:ring-2 focus:ring-pink-500 dark:border-slate-700 dark:bg-slate-800 dark:bg-none dark:ring-0"
      aria-pressed={isFlipped}
      aria-label={`${isFlipped ? 'Hide' : 'Show'} more details for ${item.address}`}
    >
      {!isFlipped ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex rounded-full bg-pink-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-pink-700 dark:bg-pink-500/15 dark:text-pink-300">{item.status}</span>
              <h3 className="mt-3 flex items-center gap-2 font-bold text-slate-950 dark:text-white"><a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} title="Open this property address in Google Maps (new tab)" className="rounded-sm underline decoration-transparent underline-offset-4 transition hover:text-pink-700 hover:decoration-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500 dark:hover:text-pink-300">{item.address}</a><PropertyClassBadge propertyClass={item.propertyClass} /></h3>
              {(item.model || item.yearBuilt) && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {item.model && <span>{item.model}</span>}
                  {item.model && item.yearBuilt && <span> • </span>}
                  {item.yearBuilt && <span>Year Built: {item.yearBuilt}</span>}
                </p>
              )}
              {(item.buildingType || item.propertyStyle) && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {item.buildingType && <span>{item.buildingType}</span>}
                  {item.buildingType && item.propertyStyle && <span> • </span>}
                  {item.propertyStyle && <span>{item.propertyStyle}</span>}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Price</p>
              <p className="text-lg font-black text-slate-950 dark:text-white">${Number(item.soldPrice || 0).toLocaleString()}</p>
              <p className="text-xs text-slate-900 dark:text-white">${Number(item.listPrice || 0).toLocaleString()}</p>
              {item.condoFees ? <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Condo ${Number(item.condoFees).toLocaleString()}</p> : null}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center text-sm">
            <div className="rounded-xl border border-pink-100 bg-white/80 p-3 shadow-sm dark:border-0 dark:bg-slate-900"><p className="text-[10px] font-black uppercase tracking-wider text-pink-600 dark:text-slate-400">Beds</p><p className="font-bold text-slate-900 dark:text-white">{item.beds ?? '—'}</p></div>
            <div className="rounded-xl border border-sky-100 bg-white/80 p-3 shadow-sm dark:border-0 dark:bg-slate-900"><p className="text-[10px] font-black uppercase tracking-wider text-sky-600 dark:text-slate-400">Baths</p><p className="font-bold text-slate-900 dark:text-white">{item.baths ?? '—'}</p></div>
            <div className="rounded-xl border border-violet-100 bg-white/80 p-3 shadow-sm dark:border-0 dark:bg-slate-900"><p className="text-[10px] font-black uppercase tracking-wider text-violet-600 dark:text-slate-400">Sqft</p><p className="font-bold text-slate-900 dark:text-white">{item.size ? Number(item.size).toLocaleString() : '—'}</p></div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs">
            {item.dom != null ? <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><Clock3 className="h-3.5 w-3.5" /><span>DOM</span><span className="font-semibold text-slate-900 dark:text-white">{item.dom}</span></span> : <span />}
            {item.soldDateLabel ? <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400"><CalendarDays className="h-3.5 w-3.5" /><span>Sold</span><span className="font-semibold text-slate-900 dark:text-white">{item.soldDateLabel}</span></span> : <span />}
          </div>
          <div className="mt-4 flex items-center justify-end text-[11px] font-black uppercase tracking-wider text-pink-700 dark:text-pink-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-2.5 py-1 ring-1 ring-pink-100 transition group-hover:bg-pink-100 dark:bg-pink-500/10 dark:ring-pink-500/20">
              <RotateCw className="h-3 w-3" aria-hidden="true" /> Tap card for more details
            </span>
          </div>
        </>
      ) : (
        <div>
          <div className="mb-4 flex items-center justify-end text-[11px] font-black uppercase tracking-wider text-pink-700 dark:text-pink-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pink-50 px-2.5 py-1 ring-1 ring-pink-100 dark:bg-pink-500/10 dark:ring-pink-500/20">
              <RotateCw className="h-3 w-3" aria-hidden="true" /> Tap to flip back
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
          {[
            ['Garage', normalizeGarageType(item.garageType)],
            ['Landscaped', formatBooleanLike(item.landscaped)],
            ['Zero Lot Line', formatBooleanLike(item.zeroLotLine)],
            ['Den Level', item.denLevel || '—'],
            ['Basement', [item.basement, item.basementDevelopment].filter(Boolean).join(' — ') || '—'],
            ['Side Entry', formatBooleanLike(item.separateEntrance)],
            ['Jr High School', item.jrHighSchool || '—'],
            ['Sr High School', item.srHighSchool || '—'],
          ].map(([label, value]) => (
            <div key={label} className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">{label}</p>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{value}</p>
            </div>
          ))}
          </div>
        </div>
      )}
    </div>
  );
};


export const SalesDetail: React.FC<SalesDetailProps> = ({ community, onBack, salesData, currentUser, favoriteKeySet, onToggleFavorite, onPropertyLink, initialResultsLayout, onResultsLayoutChange, highlightQuery }) => {
  const [searchTerm, setSearchTerm] = useState(() => readAnalyticsFilterValue('search'));
  const [communityFilter, setCommunityFilter] = useState<string[]>(() => readAnalyticsFilterValues('community'));
  const [minPrice, setMinPrice] = useState(() => readAnalyticsFilterValue('minPrice'));
  const [maxPrice, setMaxPrice] = useState(() => readAnalyticsFilterValue('maxPrice'));
  const [statusFilter, setStatusFilter] = useState<string[]>(() => readAnalyticsFilterValues('status'));
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<string[]>(() => readAnalyticsFilterValues('type'));
  const [garageTypeFilter, setGarageTypeFilter] = useState<string[]>(() => readAnalyticsFilterValues('garage'));
  const [bedFilter, setBedFilter] = useState<number[]>(() => readAnalyticsNumberFilters('beds'));
  const [bathFilter, setBathFilter] = useState<number[]>(() => readAnalyticsNumberFilters('baths'));
  const [sideEntryFilter, setSideEntryFilter] = useState<'Any' | 'Yes' | 'No'>(() => {
    const value = readAnalyticsFilterValue('sideEntry');
    return value === 'Yes' || value === 'No' ? value : 'Any';
  });
  const [areaRange, setAreaRange] = useState<[number, number]>(() => {
    const minimum = Number(readAnalyticsFilterValue('minArea'));
    const maximum = Number(readAnalyticsFilterValue('maxArea'));
    return [Number.isFinite(minimum) && minimum >= 0 ? minimum : 0, Number.isFinite(maximum) && maximum > 0 ? maximum : 5000];
  });
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date; }>(() => ({ from: readAnalyticsDate('soldFrom'), to: readAnalyticsDate('soldTo') }));

  const [showFilters, setShowFilters] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [showDownloadOptions, setShowDownloadOptions] = useState(false);
  const [resultsLayout, setResultsLayout] = useState<'list' | 'tiles'>(() => initialResultsLayout
    ? (initialResultsLayout === 'tiles' ? 'tiles' : 'list')
    : (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches ? 'tiles' : 'list'));
  const changeResultsLayout = (layout: 'list' | 'tiles') => {
    setResultsLayout(layout);
    onResultsLayoutChange?.(layout);
  };
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState<number | 'all'>(25);
  const pageSizeOptions: Array<number | 'all'> = [25, 50, 100, 'all'];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mobileResultsMedia = window.matchMedia('(max-width: 767px)');
    const syncMobileResultsLayout = () => {
      if (mobileResultsMedia.matches && !initialResultsLayout) changeResultsLayout('tiles');
    };
    syncMobileResultsLayout();
    mobileResultsMedia.addEventListener('change', syncMobileResultsLayout);
    return () => mobileResultsMedia.removeEventListener('change', syncMobileResultsLayout);
  }, [initialResultsLayout]);
  useEffect(() => {
    if (initialResultsLayout) setResultsLayout(initialResultsLayout === 'tiles' ? 'tiles' : 'list');
  }, [initialResultsLayout]);
  const { notesByPropertyId, notePropertyIdSet, addNote, updateNote, deleteNote } = usePropertyNotes();
  const [sortConfig, setSortConfig] = useState<SalesSortConfig>(() => readAnalyticsSort());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const names = ['search', 'community', 'minPrice', 'maxPrice', 'status', 'type', 'garage', 'beds', 'baths', 'sideEntry', 'minArea', 'maxArea', 'soldFrom', 'soldTo', 'sort', 'direction'];
    names.forEach((name) => params.delete(analyticsFilterParam(name)));
    const appendValues = (name: string, values: Array<string | number>) => values.forEach((value) => params.append(analyticsFilterParam(name), String(value)));
    if (searchTerm.trim()) params.set(analyticsFilterParam('search'), searchTerm.trim());
    appendValues('community', communityFilter);
    if (minPrice !== '') params.set(analyticsFilterParam('minPrice'), minPrice);
    if (maxPrice !== '') params.set(analyticsFilterParam('maxPrice'), maxPrice);
    appendValues('status', statusFilter);
    appendValues('type', propertyTypeFilter);
    appendValues('garage', garageTypeFilter);
    appendValues('beds', bedFilter);
    appendValues('baths', bathFilter);
    if (sideEntryFilter !== 'Any') params.set(analyticsFilterParam('sideEntry'), sideEntryFilter);
    if (areaRange[0] !== 0) params.set(analyticsFilterParam('minArea'), String(areaRange[0]));
    if (areaRange[1] !== 5000) params.set(analyticsFilterParam('maxArea'), String(areaRange[1]));
    if (dateRange.from) params.set(analyticsFilterParam('soldFrom'), formatAnalyticsDate(dateRange.from));
    if (dateRange.to) params.set(analyticsFilterParam('soldTo'), formatAnalyticsDate(dateRange.to));
    params.set(analyticsFilterParam('sort'), sortConfig.key);
    params.set(analyticsFilterParam('direction'), sortConfig.direction);
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) window.history.replaceState(window.history.state, '', nextUrl);
  }, [searchTerm, communityFilter, minPrice, maxPrice, statusFilter, propertyTypeFilter, garageTypeFilter, bedFilter, bathFilter, sideEntryFilter, areaRange, dateRange, sortConfig, resultsLayout]);

  useEffect(() => {
    const restoreFiltersFromUrl = () => {
      setSearchTerm(readAnalyticsFilterValue('search'));
      setCommunityFilter(readAnalyticsFilterValues('community'));
      setMinPrice(readAnalyticsFilterValue('minPrice'));
      setMaxPrice(readAnalyticsFilterValue('maxPrice'));
      setStatusFilter(readAnalyticsFilterValues('status'));
      setPropertyTypeFilter(readAnalyticsFilterValues('type'));
      setGarageTypeFilter(readAnalyticsFilterValues('garage'));
      setBedFilter(readAnalyticsNumberFilters('beds'));
      setBathFilter(readAnalyticsNumberFilters('baths'));
      const sideEntry = readAnalyticsFilterValue('sideEntry');
      setSideEntryFilter(sideEntry === 'Yes' || sideEntry === 'No' ? sideEntry : 'Any');
      const minimumArea = Number(readAnalyticsFilterValue('minArea'));
      const maximumArea = Number(readAnalyticsFilterValue('maxArea'));
      setAreaRange([Number.isFinite(minimumArea) && minimumArea >= 0 ? minimumArea : 0, Number.isFinite(maximumArea) && maximumArea > 0 ? maximumArea : 5000]);
      setDateRange({ from: readAnalyticsDate('soldFrom'), to: readAnalyticsDate('soldTo') });
      setSortConfig(readAnalyticsSort());
    };
    window.addEventListener('popstate', restoreFiltersFromUrl);
    return () => window.removeEventListener('popstate', restoreFiltersFromUrl);
  }, []);

  const toggleArrayFilter = <T,>(setter: React.Dispatch<React.SetStateAction<T[]>>, value: T) => {
    setter((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const handleSort = (key: SalesSortKey) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const homeTypes = useMemo(
  () => [...new Set(salesData.map(s => s.buildingType).filter(Boolean))],
  [salesData]
);

const communityOptions = useMemo(
  () => [...new Set(salesData.map(item => String(item.community ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
  [salesData]
);

const garageTypes = useMemo(
  () => [...new Set(salesData.map(s => normalizeGarageType(s.garageType)))],
  [salesData]
);

const bedOptions = useMemo(
  () => [...new Set(salesData.map((item) => item.beds).filter((beds): beds is number => beds !== null))].sort((a, b) => a - b),
  [salesData]
);

const bathOptions = useMemo(
  () => [...new Set(salesData.map((item) => item.baths).filter((baths): baths is number => baths !== null))].sort((a, b) => a - b),
  [salesData]
);

const filteredSales = useMemo(() => {
  return salesData.filter(s => {

    // 📅 Sold Date
    if (dateRange.from || dateRange.to) {
      const soldDate = s.soldDate ? new Date(s.soldDate) : null;
      if (!soldDate) return false;

      if (dateRange.from && soldDate < dateRange.from) return false;
      if (dateRange.to && soldDate > dateRange.to) return false;
    }



    // 🔎 Search
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();

      const matchesSearch = [
        s.address,
        s.community,
        s.builder,
        s.model,
        s.status,
        s.possession,
        s.buildingType,
        s.propertyStyle,
        s.garageType,
      ].some(value =>
        String(value ?? '').toLowerCase().includes(q)
      );

      if (!matchesSearch) return false;
    }

    if (communityFilter.length && !communityFilter.includes(s.community)) return false;

    // ✅ Status (multi)
    if (statusFilter.length && !statusFilter.includes(s.status)) return false;

    // 🏠 Property Type (multi)
    if (
      propertyTypeFilter.length &&
      !propertyTypeFilter.includes(s.buildingType)
    ) return false;

    // 🚗 Garage Type (multi)
    const garage = normalizeGarageType(s.garageType);
    if (garageTypeFilter.length && !garageTypeFilter.includes(garage))
      return false;

    // 💰 Price
    const price = parseInt(s.soldPrice) || 0;
    const minPriceValue = minPrice ? Number(minPrice) : null;
    const maxPriceValue = maxPrice ? Number(maxPrice) : null;
    if (minPriceValue !== null && !Number.isNaN(minPriceValue) && price < minPriceValue) return false;
    if (maxPriceValue !== null && !Number.isNaN(maxPriceValue) && price > maxPriceValue) return false;

    const beds = Number(s.beds) || 0;
    const baths = Number(s.baths) || 0;

    if (bedFilter.length && !bedFilter.includes(beds)) return false;
    if (bathFilter.length && !bathFilter.includes(baths)) return false;

    if (sideEntryFilter !== 'Any') {
      if (sideEntryFilter === 'Yes' && s.separateEntrance !== true) return false;
      if (sideEntryFilter === 'No' && s.separateEntrance === true) return false;
    }

     const size = Number(s.size) || 0;
    if (size < areaRange[0] || size > areaRange[1]) return false;

    return true;
  });
}, [
  salesData,
  searchTerm,
  communityFilter,
  statusFilter,
  propertyTypeFilter,
  garageTypeFilter,
  minPrice,
  maxPrice,
  bedFilter,
  bathFilter,
  sideEntryFilter,
  areaRange,
  dateRange,
]);

const hasActiveFilters = useMemo(() => {
  return (
    searchTerm.length > 0 ||
    communityFilter.length > 0 ||
    statusFilter.length > 0 ||
    propertyTypeFilter.length > 0 ||
    garageTypeFilter.length > 0 ||
    Boolean(minPrice) || Boolean(maxPrice) ||
    bedFilter.length > 0 ||
    bathFilter.length > 0 ||
    sideEntryFilter !== 'Any' ||
    areaRange[0] > 0 || areaRange[1] < 5000 ||
    dateRange.from || dateRange.to
  );
}, [
  searchTerm,
  communityFilter,
  statusFilter,
  propertyTypeFilter,
  garageTypeFilter,
  minPrice,
  maxPrice,
  bedFilter,
  bathFilter,
  sideEntryFilter,
  areaRange,
  dateRange,
]);


const sortedSales = useMemo(() => {
  const sorted = [...filteredSales];

  const { key, direction } = sortConfig;
  const factor = direction === 'asc' ? 1 : -1;

  sorted.sort((a, b) => {
    const aVal = a[key];
    const bVal = b[key];

    // Handle null / undefined
    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return 1;
    if (bVal == null) return -1;

    // Numbers
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return (aVal - bVal) * factor;
    }

    // Dates
    if (key === 'soldDate') {
      return (
        (new Date(aVal).getTime() - new Date(bVal).getTime()) * factor
      );
    }

    // Strings
    return aVal.toString().localeCompare(bVal.toString()) * factor;
  });

  return sorted;
}, [filteredSales, sortConfig]);

const effectiveItemsPerPage = itemsPerPage === 'all' ? Math.max(1, sortedSales.length) : itemsPerPage;

const totalPages = itemsPerPage === 'all' ? 1 : Math.max(1, Math.ceil(sortedSales.length / effectiveItemsPerPage));

const paginatedSales = useMemo(() => {
  const start = (currentPage - 1) * effectiveItemsPerPage;
  const end = start + effectiveItemsPerPage;
  return sortedSales.slice(start, end);
}, [currentPage, effectiveItemsPerPage, sortedSales]);

useEffect(() => {
  setCurrentPage(1);
}, [searchTerm, communityFilter, statusFilter, propertyTypeFilter, garageTypeFilter, minPrice, maxPrice, bedFilter, bathFilter, sideEntryFilter, areaRange, dateRange, itemsPerPage]);

useEffect(() => {
  setCurrentPage((page) => Math.min(page, totalPages));
}, [totalPages]);

const renderPaginationControls = () => {
  const startItem = sortedSales.length === 0 ? 0 : (currentPage - 1) * effectiveItemsPerPage + 1;
  const endItem = Math.min(currentPage * effectiveItemsPerPage, sortedSales.length);

  return (
    <div className="bg-slate-50 dark:bg-slate-900/50 p-4 border-y border-slate-200 dark:border-slate-700 flex flex-col gap-3 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
      <span>
        Showing {startItem}–{endItem} of {sortedSales.length} properties
      </span>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
          Properties per page
          <select
            value={itemsPerPage}
            onChange={(event) => setItemsPerPage(event.target.value === 'all' ? 'all' : Number(event.target.value))}
            className="rounded border border-slate-200 bg-white px-2 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>{option === 'all' ? 'All' : option}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-50"
        >
          Previous
        </button>

        <span className="px-2 py-1 font-medium">
          Page {currentPage} of {totalPages}
        </span>

        <button
          type="button"
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
};


  const stats = useMemo(() => {
    const total = filteredSales.length;
    const active = filteredSales.filter(i => i.status === 'Active').length;
    const pending = filteredSales.filter(i => i.status === 'Pending').length;
    const expired = filteredSales.filter(i => i.status === 'Expired').length;
    const sold = filteredSales.filter(i => i.status === 'Sold').length;


    const statusData = [
      { label: 'Active', value: active, color: '#10b981' },
      { label: 'Pending', value: pending, color: '#f59e0b' },
      { label: 'Sold', value: sold, color: '#ef4444' },
      { label: 'Expired', value: expired, color: '#64748b' },
    ];

    const COLOR_PALETTE = [
      '#ec4899', // pink
      '#3b82f6', // blue
      '#10b981', // emerald
      '#f59e0b', // amber
      '#8b5cf6', // violet
      '#ef4444', // red
      '#06b6d4', // cyan
      '#84cc16', // lime
    ];


    const prices = filteredSales.map(s => parseInt(s.soldPrice)).filter(p => !isNaN(p));
    const avgSold = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
    const doms = filteredSales.map(s => s.dom).filter(d => !isNaN(d));
    const avgDom = doms.length ? Math.round(doms.reduce((a, b) => a + b, 0) / doms.length) : 0;



    const garageTypeCounts: Record<string, number> = {};
    filteredSales.forEach(s => {
      const key = normalizeGarageType(s.garageType);
      garageTypeCounts[key] = (garageTypeCounts[key] || 0) + 1;
    });

    const garageLabels = garageTypeFilter.length ? garageTypes : Object.keys(garageTypeCounts);
    const garageTypeData = garageLabels.map((label, i) => ({
      label,
      value: garageTypeCounts[label] || 0,
      color: ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b'][i % 6]
    }));


    const typeCounts: Record<string, number> = {};
    filteredSales.forEach(s => { typeCounts[s.buildingType] = (typeCounts[s.buildingType] || 0) + 1; });
    const typeLabels = propertyTypeFilter.length ? homeTypes : Object.keys(typeCounts);
    const typeData = typeLabels.map((label, i) => ({
      label,
      value: typeCounts[label] || 0,
      color: COLOR_PALETTE[i % COLOR_PALETTE.length],
    }));

    const simpleTypeData = Object.entries(typeCounts).map(([label, value]) => ({
      label,
      value
    }));
    const scatterData = filteredSales.map(s => ({
        x: s.size,
        y: parseInt(s.soldPrice) || 0,
        label: s.address
    })).filter(d => d.y > 0);

    return { total, active, sold, expired, pending, avgSold, avgDom, statusData, typeData, garageTypeData, simpleTypeData, scatterData, prices };
  }, [filteredSales, garageTypeFilter.length, garageTypes, homeTypes, propertyTypeFilter.length]);

const handleDownloadPDF = (scope: ReportDataScope, layout: ReportLayout) => {
  setShowDownloadOptions(false);
  const reportSales = scope === 'all' ? salesData : filteredSales;
  setIsGeneratingPdf(true);
  window.setTimeout(async () => {
  try {

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'legal' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const generatedAt = new Date();
    const generatedTimestamp = generatedAt.toLocaleString('en-CA', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const userName = currentUser?.name || 'Unknown User';
    const userTitle = currentUser?.jobTitle || currentUser?.title || currentUser?.professionalRole || currentUser?.role || 'Agent';
    const profilePhoto = await preparePdfProfilePhoto(currentUser?.profilePhoto);

    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, pageWidth, 28, 'F');

    const logoWidth = 50;
    const imgProps = doc.getImageProperties(radarLogo);
    const logoHeight = (imgProps.height * logoWidth) / imgProps.width;
    doc.addImage(radarLogo, 'PNG', margin, (28 - logoHeight) / 2, logoWidth, logoHeight);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('ANALYTICS REPORT', pageWidth / 2, 16, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const agentTextRight = pageWidth - margin - 22;
    doc.text(userName, agentTextRight, 11, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(userTitle, agentTextRight, 16, { align: 'right' });
    doc.text(`Downloaded: ${generatedTimestamp}`, agentTextRight, 21, { align: 'right' });
    if (profilePhoto) {
      doc.addImage(profilePhoto, 'PNG', pageWidth - margin - 18, 5, 18, 18);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.6);
      doc.circle(pageWidth - margin - 9, 14, 9, 'S');
    } else {
      doc.setFillColor(71, 85, 105);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.6);
      doc.circle(pageWidth - margin - 9, 14, 9, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text(userName.trim().charAt(0).toUpperCase() || 'A', pageWidth - margin - 9, 16.5, { align: 'center' });
    }

    const clusterName = getCommunityClusterName(community.id);

    // // Cluster
    // doc.setFont("helvetica", "bold");
    // doc.setFontSize(11);
    // doc.setTextColor(15, 23, 42); // darker slate instead of plain black
    // doc.text(`Cluster: ${clusterName}`, 14, 40);

    // Community
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105); // softer secondary tone
    doc.text(`Community: ${community.name}`, 14, 47);

    doc.setFillColor(248, 250, 252);
    doc.rect(margin, 54, pageWidth - margin * 2, 20, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, 54, pageWidth - margin * 2, 20, 'S');
    doc.setFontSize(10);

    const yLabel = 63;
    const yValue = 68;

    const numberOfStats = 5;
    const availableWidth = pageWidth - margin * 2;
    const spacing = availableWidth / numberOfStats;

    const centers = Array.from({ length: numberOfStats }, (_, i) =>
      margin + spacing * i + spacing / 2
    );

    const drawStat = (label, value, x, valueColor = [33, 33, 33]) => {
      // Label (bold)
      doc.setTextColor(33, 33, 33);
      doc.setFont('helvetica', 'bold');
      doc.text(label, x, yLabel, { align: 'center' });

      // Value (normal)
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...valueColor);
      doc.text(value, x, yValue, { align: 'center' });
    };

    drawStat('SOLD', stats.sold.toString(), centers[0]);
    drawStat('ACTIVE', stats.active.toString(), centers[1], [16, 185, 129]);
    drawStat('PENDING', `${stats.pending} days`, centers[2]);
    drawStat('AVG SOLD PRICE', `$${stats.avgSold.toLocaleString()}`, centers[3]);
    drawStat('AVG DOM', `${stats.avgDom} days`, centers[4]);


    const drawDonutChart = (
      centerX: number,
      centerY: number,
      radius: number,
      data: { label: string; value: number; color: string }[],
      title: string
    ) => {
      const total = data.reduce((sum, item) => sum + item.value, 0);
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(title, centerX - radius, centerY - radius - 4);

      if (!total) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text('No data', centerX - 7, centerY + 2);
        return;
      }

      let startAngle = -Math.PI / 2;
      data.forEach((slice) => {
        const angle = (slice.value / total) * Math.PI * 2;
        const segments = Math.max(6, Math.ceil((angle * 180) / (Math.PI * 8)));
        const points: [number, number][] = [[centerX, centerY]];
        for (let i = 0; i <= segments; i += 1) {
          const theta = startAngle + (angle * i) / segments;
          points.push([
            centerX + radius * Math.cos(theta),
            centerY + radius * Math.sin(theta),
          ]);
        }
        doc.setFillColor(slice.color);
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.4);
        doc.lines(
          points.slice(1).map(([x, y], idx) => [x - points[idx][0], y - points[idx][1]]),
          points[0][0],
          points[0][1],
          [1, 1],
          'FD',
          false
        );
        startAngle += angle;
      });

      doc.setFillColor(255, 255, 255);
      doc.circle(centerX, centerY, radius * 0.55, 'F');
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(String(total), centerX, centerY + 1, { align: 'center' });

      const legendStartY = centerY + radius + 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      data.slice(0, 3).forEach((slice, idx) => {
        const legendY = legendStartY + idx * 4;
        doc.setFillColor(slice.color);
        doc.rect(centerX - radius, legendY - 2, 2.8, 2.8, 'F');
        doc.setTextColor(71, 85, 105);
        doc.text(`${slice.label}: ${slice.value}`, centerX - radius + 4, legendY);
      });
    };

    const chartRowTop = 0;
    const panelHeight = 66;

    autoTable(doc, {
      startY: chartRowTop + panelHeight + 15,
      margin: { left: margin, right: margin, bottom: 18 },
      theme: 'grid',
      head: [[
        'STATUS', 'ADDRESS', 'SOLD DATE', 'SOLD PRICE', 'LIST PRICE', 'DOM', 'BEDS', 'BATHS', 'SQFT', 'TYPE', 'GARAGE',
      ]],
      body: reportSales.map(s => ([
        { content: s.status, styles: { fontStyle: 'bold', textColor: [16,185,129] } },
        { content: s.address, styles: { fontStyle: 'bold' } },
        s.soldDateLabel ?? '—',
        `$${Number(s.soldPrice).toLocaleString()}`,
        `$${Number(s.listPrice).toLocaleString()}`,
        s.dom,
        s.beds,
        s.baths,
        s.size,
        s.buildingType,
        normalizeGarageType(s.garageType),
      ])),
      styles: {
        fontSize: 8,
        textColor: [50, 50, 50],
        cellPadding: 3,
        valign: 'middle',
        lineColor: [226,232,240],
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: [30,41,59],
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 7,
        cellPadding: 4,
        lineWidth: 0.4,
      },
      alternateRowStyles: { fillColor: [248,250,252] },
      columnStyles: {
        0: { cellWidth: 18 },
        1: { cellWidth: 46 },
        3: { fontStyle: 'bold' },
      },
      didParseCell: function(data: any) {
        if (data.section === 'body' && data.column.index === 0) {
          const status = typeof data.cell.raw === 'object' ? data.cell.raw.content : data.cell.raw;
          if (status === 'Active') data.cell.styles.textColor = [16, 185, 129];
          else if (status === 'Pending') data.cell.styles.textColor = [245, 158, 11];
          else if (status === 'Sold') data.cell.styles.textColor = [239, 68, 68];
          else data.cell.styles.textColor = [100, 116, 139];
        }
      }
    });

    const totalPages = doc.getNumberOfPages();
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      doc.setPage(pageNumber);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100);
      doc.text(
        'Disclaimer: This dashboard displays listing activity from the past 90 days, sourced from Paragon RAE. Data is updated periodically and is subject to change',
        pageWidth / 2,
        pageHeight - 8,
        { align: 'center', maxWidth: pageWidth - margin * 2 }
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Page ${pageNumber} of ${totalPages}`, pageWidth - margin, pageHeight - 4, { align: 'right' });
    }

    const fileName = `RADARR_Market_Report_${community.name.replace(/\s+/g, '_')}.pdf`;
    doc.save(fileName);

    trackReportDownload({
      reportType: 'sales',
      fileName,
      community: community.name,
      propertyCount: reportSales.length,
      propertyIds: reportSales.map(item => item.id),
      filters: {
        searchTerm,
        communityFilter,
        statusFilter,
        propertyTypeFilter,
        garageTypeFilter,
        minPrice,
        maxPrice,
        bedFilter,
        bathFilter,
        sideEntryFilter,
        areaRange,
        dateRange,
      },
      metadata: {
        generatedAt: new Date().toISOString(), scope, layout
      }
    }).catch(() => {
      // Don't block user downloads when activity logging fails.
    });
  } finally {
    setIsGeneratingPdf(false);
  }
  }, 80);
};

    const renderTileSortButton = (label: string, sortKey: SalesSortKey) => (
      <button
        type="button"
        onClick={() => handleSort(sortKey)}
        className={`inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-black uppercase tracking-wider transition ${sortConfig?.key === sortKey ? 'border-pink-500 bg-pink-50 text-pink-700 shadow-sm dark:border-pink-400 dark:bg-pink-500/10 dark:text-pink-200' : 'border-slate-200 bg-white/80 text-slate-500 hover:border-pink-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-pink-500 dark:hover:text-white'}`}
      >
        {label}
        <SortIcon
          active={sortConfig?.key === sortKey}
          direction={sortConfig?.key === sortKey ? sortConfig.direction : 'asc'}
        />
      </button>
    );

    const renderSortableHeader = (
      label: string,
      sortKey: SalesSortKey,
      alignRight = false,
      minWidth?: string
    ) => (
      <th
        className={`
          p-4 cursor-pointer select-none
          hover:bg-slate-100 dark:hover:bg-slate-800
          transition-colors group
          ${minWidth ?? ''}
        `}
        onClick={() => handleSort(sortKey)}
      >
        <div
          className={`flex items-center gap-1 whitespace-nowrap ${
            alignRight ? 'justify-end' : ''
          }`}
        >
          {label}
          <SortIcon
            active={sortConfig?.key === sortKey}
            direction={sortConfig?.key === sortKey ? sortConfig.direction : 'asc'}
          />
        </div>
      </th>
    );

  return (
    <div className="bg-[radial-gradient(circle_at_top_left,rgba(236,72,153,0.13),transparent_30%),radial-gradient(circle_at_top_right,rgba(14,165,233,0.13),transparent_28%),linear-gradient(135deg,#f8fafc_0%,#fff1f7_42%,#eef6ff_100%)] dark:bg-slate-950 dark:bg-none min-h-screen pb-12 transition-colors duration-300 animate-fade-in">
      <ReportDownloadDialog open={showDownloadOptions} filteredCount={filteredSales.length} allCount={salesData.length} accent="pink" onClose={() => setShowDownloadOptions(false)} onDownload={handleDownloadPDF} />
      {isGeneratingPdf && <ReportGenerationLoader label="Building your analytics report…" />}
      <div className="bg-white/90 backdrop-blur-xl dark:bg-slate-900/95 border-b border-pink-100/80 dark:border-slate-800 sticky top-16 z-30 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button onClick={onBack} className="mr-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-all hover:-translate-x-1"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg></button>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-serif text-slate-900 dark:text-white">{community.name} Market Analytics </h1>
                    {highlightQuery ? <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Showing matches for <mark className="rounded-md bg-yellow-300 px-2 py-0.5 font-black text-slate-950 ring-1 ring-yellow-400">{highlightQuery}</mark></p> : null}
                    <p className="text-xs text-slate-500">Sales Trends • Pricing • Inventory Performance </p>
                </div>
            </div>
            <div className="flex-1 flex justify-center px-6">
              <div className="relative w-full max-w-xl">
                <svg className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35m1.1-5.4a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"/>
                </svg>

                <input
                  id="inventory-detail-search"
                  type="search"
                  placeholder="Search address, community, builder, model, status, or possession..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition-shadow placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3 w-full md:w-auto">
                <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-1" aria-label="Analytics results layout">
                  <button type="button" onClick={() => changeResultsLayout('list')} className={`hidden md:inline-flex px-3 py-1.5 rounded-md text-xs font-bold transition ${resultsLayout === 'list' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}>List</button>
                  <button type="button" onClick={() => changeResultsLayout('tiles')} className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${resultsLayout === 'tiles' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}>Tiles</button>
                </div>
                <button
                  onClick={() => setShowFilters(v => !v)}
                  className={`
                    px-4 py-2 border rounded-lg text-sm font-bold transition-all flex items-center gap-2
                    ${hasActiveFilters
                      ? 'bg-pink-50 border-pink-500 text-pink-600 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600'}
                  `}
                >
                  Filters
                  {hasActiveFilters && (
                    <span className="inline-flex items-center justify-center text-[10px] font-black bg-pink-600 text-white rounded-full w-5 h-5">
                      !
                    </span>
                  )}
                </button>
                    <button
                      onClick={() => setShowDownloadOptions(true)}
                      disabled={isGeneratingPdf}
                      className={`
                        relative inline-flex items-center justify-center gap-2
                        px-6 py-2 rounded-lg text-sm font-bold
                        transition-all duration-200
                        ${isGeneratingPdf
                          ? 'bg-pink-400 cursor-not-allowed opacity-70'
                          : 'bg-pink-600 hover:bg-pink-700 shadow-lg'}
                      `}
                    >
                      {isGeneratingPdf && (
                        <svg
                          className="w-4 h-4 animate-spin text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                          />
                        </svg>
                      )}

                      {isGeneratingPdf ? 'Generating PDF…' : 'Export Data'}
                    </button>
            </div>
        </div>
        {showFilters && (
          <div className="border-t border-white/10 bg-slate-900">
            <div className="max-w-[1440px] mx-auto px-8 py-6 space-y-6">
              <div className="grid grid-cols-1 gap-6 items-end md:grid-cols-2 xl:grid-cols-5">
                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">Search</label>
                  <input
                    type="text"
                    placeholder="Address, Style..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full h-11 rounded-lg bg-slate-800 border border-slate-700 text-sm text-white px-4 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                </div>

                <div className="min-w-0">
                  <MultiSelectDropdown
                    label="Community"
                    placeholder="All Communities"
                    options={communityOptions}
                    values={communityFilter}
                    onChange={setCommunityFilter}
                  />
                </div>

                <div className="min-w-0">
                  <MultiSelectDropdown
                    label="Status"
                    placeholder="All Statuses"
                    options={['Sold', 'Pending', 'Expired', 'Active']}
                    values={statusFilter}
                    onChange={setStatusFilter}
                  />
                </div>

                <div className="min-w-0">
                  <MultiSelectDropdown
                    label="Home Type"
                    placeholder="All Types"
                    options={homeTypes}
                    values={propertyTypeFilter}
                    onChange={setPropertyTypeFilter}
                  />
                </div>

                <div className="min-w-0">
                  <MultiSelectDropdown
                    label="Garage Type"
                    placeholder="All Garage Types"
                    options={garageTypes}
                    values={garageTypeFilter}
                    onChange={setGarageTypeFilter}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-6 items-start">
                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">Area Range (Sq Ft)</label>
                  <DualRangeSlider
                    min={0}
                    max={5000}
                    value={areaRange}
                    onChange={setAreaRange}
                    formatLabel={(v) => `${v.toLocaleString()} sqft`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">Beds</label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setBedFilter([])}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bedFilter.length === 0 ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-pink-400'}`}
                    >
                      Any
                    </button>
                    {bedOptions.map((beds) => (
                      <button
                        key={beds}
                        type="button"
                        onClick={() => setBedFilter((prev) => prev.includes(beds) ? prev.filter((v) => v !== beds) : [...prev, beds])}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bedFilter.includes(beds) ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-pink-400'}`}
                      >
                        {beds}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">Baths</label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setBathFilter([])}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bathFilter.length === 0 ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-pink-400'}`}
                    >
                      Any
                    </button>
                    {bathOptions.map((baths) => (
                      <button
                        key={baths}
                        type="button"
                        onClick={() => setBathFilter((prev) => prev.includes(baths) ? prev.filter((v) => v !== baths) : [...prev, baths])}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${bathFilter.includes(baths) ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-pink-400'}`}
                      >
                        {baths}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <DateRangePicker label="Sold Date Range" value={dateRange} onChange={setDateRange} />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">Side Entry</label>
                  <div className="flex flex-wrap gap-2">
                    {(['Any', 'Yes', 'No'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSideEntryFilter(option)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${sideEntryFilter === option ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-pink-400'}`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">Price Range</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Min $"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      className="w-1/2 h-11 px-3 bg-slate-800 border border-slate-700 rounded-md text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    />
                    <input
                      type="number"
                      placeholder="Max $"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      className="w-1/2 h-11 px-3 bg-slate-800 border border-slate-700 rounded-md text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {hasActiveFilters && (
  <div className="w-full px-4 sm:px-6 lg:px-8 mt-3 flex flex-wrap items-center gap-2 text-xs">

    <span className="text-slate-500 font-semibold mr-2">
      Filters Applied:
    </span>

    {searchTerm && (
      <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
        Search: “{searchTerm}”
      </span>
    )}

    {communityFilter.map(communityName => (
      <span key={`community-${communityName}`} className="px-3 py-1 rounded-full bg-sky-100 text-sky-700 font-medium">
        Community: {communityName}
      </span>
    ))}

    {statusFilter.map(s => (
      <span key={s} className={propertyStatusBadgeClass(s, 'px-3 py-1 text-xs')}>
        Status: {formatPropertyStatusLabel(s)}
      </span>
    ))}

    {propertyTypeFilter.map(t => (
      <span key={t} className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">
        Type: {t}
      </span>
    ))}

    {garageTypeFilter.map(g => (
      <span key={g} className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">
        Garage: {g}
      </span>
    ))}

    {(dateRange.from || dateRange.to) && (
      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">
        Date:
        {dateRange.from?.toLocaleDateString() ?? '—'} →
        {dateRange.to?.toLocaleDateString() ?? '—'}
      </span>
    )}

    {bedFilter.map((beds) => (
      <span key={`bed-${beds}`} className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 font-medium">
        Beds: {beds}
      </span>
    ))}

    {bathFilter.map((baths) => (
      <span key={`bath-${baths}`} className="px-3 py-1 rounded-full bg-violet-100 text-violet-700 font-medium">
        Baths: {baths}
      </span>
    ))}

    {sideEntryFilter !== 'Any' && (
      <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-700 font-medium">
        Side Entry: {sideEntryFilter}
      </span>
    )}

    {(minPrice || maxPrice) && (
      <span className="px-3 py-1 rounded-full bg-cyan-100 text-cyan-700 font-medium">
        Price: {minPrice ? `$${Number(minPrice).toLocaleString()}` : 'Any'} → {maxPrice ? `$${Number(maxPrice).toLocaleString()}` : 'Any'}
      </span>
    )}

    {/* Clear All */}
    <button
      onClick={() => {
        setSearchTerm('');
        setCommunityFilter([]);
        setStatusFilter([]);
        setPropertyTypeFilter([]);
        setGarageTypeFilter([]);
        setMinPrice('');
        setMaxPrice('');
        setBedFilter([]);
        setBathFilter([]);
        setSideEntryFilter('Any');
        setAreaRange([0, 5000]);
        setDateRange({});
      }}
      className="ml-auto text-pink-600 font-bold hover:underline"
    >
      Clear all
    </button>
  </div>
)}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,20fr)_minmax(0,80fr)]">
          <aside className="lg:sticky lg:top-40 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-2 [scrollbar-width:thin] [scrollbar-color:rgb(148_163_184)_transparent]">
        <CollapsibleChartCard title="Charts & sales analytics">
        {/* 4 Card Summary Layout like InventoryDetail */}
        <div className="grid grid-cols-1 gap-4">
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in">
                <div>
                    <h3 className="relative text-slate-700 dark:text-slate-200 text-sm font-bold uppercase tracking-wider tracking-wider mb-4">Historical Record</h3>
                    <button type="button" onClick={() => toggleArrayFilter(setStatusFilter, 'Sold')} className={`mb-1 flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left transition hover:bg-pink-50 focus:outline-none focus:ring-2 focus:ring-pink-500/60 dark:hover:bg-pink-500/10 ${statusFilter.includes('Sold') ? 'bg-pink-50 ring-1 ring-pink-200 dark:bg-pink-500/10 dark:ring-pink-500/30' : ''}`} aria-pressed={statusFilter.includes('Sold')}>
                        <span className="text-sm text-emerald-600 font-medium">Sold: </span>
                        <span className="text-1xl font-semibold font-serif text-slate-900 dark:text-white">{stats.sold}</span>
                    </button>
                    <button type="button" onClick={() => toggleArrayFilter(setStatusFilter, 'Active')} className={`mb-1 flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left transition hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 dark:hover:bg-emerald-500/10 ${statusFilter.includes('Active') ? 'bg-emerald-50 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:ring-emerald-500/30' : ''}`} aria-pressed={statusFilter.includes('Active')}>
                        <span className="text-sm text-emerald-600 font-medium">Active: </span>
                        <span className="text-1xl font-semibold font-serif text-slate-900 dark:text-white">{stats.active}</span>
                    </button>
                     <button type="button" onClick={() => toggleArrayFilter(setStatusFilter, 'Pending')} className={`mb-1 flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left transition hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-500/60 dark:hover:bg-amber-500/10 ${statusFilter.includes('Pending') ? 'bg-amber-50 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:ring-amber-500/30' : ''}`} aria-pressed={statusFilter.includes('Pending')}>
                        <span className="text-sm text-emerald-600 font-medium">Pending: </span>
                        <span className="text-1xl font-semibold font-serif text-slate-900 dark:text-white">{stats.pending}</span>
                    </button>
                    <br/>
                    <p className="text-xs text-slate-400 mb-3">out of {stats.total} total listings</p>

                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                    <p className="text-xs text-slate-500 mb-1">Average Sale Price</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-slate-100">${stats.avgSold.toLocaleString()}</p>
                </div>
            </div>
            <CollapsibleChartCard title="Property Types" className="hover:-translate-y-1 animate-scale-in delay-100">
                <StatusPieChart data={stats.typeData} activeLabels={propertyTypeFilter} onLegendClick={(label) => toggleArrayFilter(setPropertyTypeFilter, label)} />
            </CollapsibleChartCard>
             <CollapsibleChartCard title="Garage Types" className="hover:-translate-y-1 animate-scale-in delay-200">
                <StatusPieChart data={stats.garageTypeData} activeLabels={garageTypeFilter} onLegendClick={(label) => toggleArrayFilter(setGarageTypeFilter, label)} />
            </CollapsibleChartCard>
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 transition-all hover:shadow-lg hover:-translate-y-1 animate-scale-in delay-300">
                                <h3 className="relative text-slate-700 dark:text-slate-200 text-sm font-bold uppercase tracking-wider tracking-wider mb-4">Market Velocity</h3>
                <div className="flex flex-col items-center justify-center h-full pb-6">
                    <div className="text-5xl font-black text-slate-900 dark:text-white mb-2">{stats.avgDom}</div>
                    <div className="text-[10px] font-black uppercase text-pink-600 tracking-widest bg-pink-50 px-3 py-1 rounded-full">Avg Days On Mkt</div>
                </div>
            </div>
        </div>

        {/* Analytics Section - Two Columns like InventoryDetail */}
        {/*<div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up delay-200">*/}
        {/*    <CollapsibleChartCard title="Sale Price vs Size" subtitle="Correlation between square footage and historical sold price.">*/}
        {/*        <ScatterPlot data={stats.scatterData} />*/}
        {/*    </CollapsibleChartCard>*/}
        {/*    <CollapsibleChartCard title="Pricing Distribution" subtitle="Frequency of sold properties within various price brackets.">*/}
        {/*        <PriceHistogram data={stats.prices} />*/}
        {/*    </CollapsibleChartCard>*/}
        {/*</div>*/}

        </CollapsibleChartCard>

          </aside>
          <section className="min-w-0" aria-label="Property results">
        <div className="bg-white/90 dark:bg-slate-800 rounded-2xl shadow-[0_18px_50px_rgba(15,23,42,0.10)] border border-white/80 dark:border-slate-700 overflow-hidden animate-slide-up delay-300 ring-1 ring-pink-100/60 dark:ring-0">
          {renderPaginationControls()}
          {resultsLayout === 'tiles' ? (
              <div className="bg-gradient-to-br from-pink-50/80 via-white to-sky-50/80 dark:from-slate-900/40 dark:via-slate-900/40 dark:to-slate-900/40">
              <div className="flex flex-wrap items-center gap-2 border-b border-pink-100/80 p-4 dark:border-slate-800">
                <span className="mr-1 text-xs font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Sort by</span>
                {renderTileSortButton('Size', 'size')}
                {renderTileSortButton('Price', 'soldPrice')}
                {renderTileSortButton('Beds', 'beds')}
                {renderTileSortButton('Bath', 'baths')}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 p-5">
                {paginatedSales.map((item) => (
                  <SalesTile key={item.id} item={item} onPropertyLink={onPropertyLink} />
                ))}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-gradient-to-r from-slate-900 via-pink-900 to-sky-900 dark:bg-slate-900/50 dark:bg-none border-b border-pink-200/70 dark:border-slate-700 text-xs uppercase tracking-wider text-white/85 dark:text-slate-400">
                            <th className="p-4 w-12">{/* Expand Toggle */}</th>
                            {renderSortableHeader('Status', 'status')}
                            {renderSortableHeader('Address', 'address')}
                            {renderSortableHeader('DOM', 'dom')}
                            {renderSortableHeader('Type', 'type')}
                            {renderSortableHeader('Garage', 'garageType')}
                            {renderSortableHeader('Sold Date', 'soldDate')}

                            {renderSortableHeader('Price', 'soldPrice', true)}
                            {renderSortableHeader('Features', 'size')}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-pink-100/70 bg-white/70 dark:divide-slate-700 dark:bg-transparent">
                        {paginatedSales.map((item, idx) => (
                          <SalesRow
                            key={item.id}
                            item={item}
                            index={idx}
                            favoriteKeySet={favoriteKeySet}
                            onToggleFavorite={onToggleFavorite}
                            currentUser={currentUser}
                            hasNotes={notePropertyIdSet.has(item.id)}
                            notes={notesByPropertyId[item.id] ?? []}
                            onAddNote={addNote}
                            onUpdateNote={updateNote}
                            onDeleteNote={deleteNote}
                            onPropertyLink={onPropertyLink}
                          />
                        ))}
                    </tbody>
                </table>
            </div>
          )}
          {renderPaginationControls()}
        </div>
          </section>
        </div>
      </div>
    </div>
  );
};
