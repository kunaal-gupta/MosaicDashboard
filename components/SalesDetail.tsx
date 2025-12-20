
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Community, SalesItem } from '../types';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface SalesDetailProps {
  community: Community;
  onBack: () => void;
  salesData: SalesItem[];
}

// Reuse charts from logic, making them specialized for Sales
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
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const filteredSales = useMemo(() => {
    if (!searchTerm) return salesData;
    const lower = searchTerm.toLowerCase();
    return salesData.filter(s => 
      s.address.toLowerCase().includes(lower) || 
      s.community.toLowerCase().includes(lower)
    );
  }, [searchTerm, salesData]);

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
    doc.setFillColor(236, 72, 153); // Pink 500 for Sales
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
      {/* Navbar mimic */}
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
                <div className="relative flex-1 md:w-64">
                    <input type="text" placeholder="Search records..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none" />
                    <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
                <button onClick={handleDownloadPDF} disabled={isGeneratingPdf} className="bg-pink-600 text-white px-6 py-2 rounded-lg text-sm font-bold shadow-lg shadow-pink-500/20 hover:bg-pink-700 transition-all">
                    {isGeneratingPdf ? 'Working...' : 'Export Data'}
                </button>
            </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Charts Section mimic */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-center">
                <h3 className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-4">Pricing Analytics</h3>
                <div className="flex items-baseline gap-2 mb-1"><span className="text-4xl font-bold text-slate-900 dark:text-white">${stats.avgSold.toLocaleString()}</span><span className="text-xs text-pink-600 font-bold">Avg Sale</span></div>
                <p className="text-xs text-slate-400">across {stats.total} recent records</p>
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

        {/* Table Section mimic with exact columns from user image */}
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
