import React, { useState, useMemo } from 'react';
import { Community, InventoryItem } from '../types';
import { MOCK_INVENTORY } from '../constants';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface InventoryDetailProps {
  community: Community;
  onBack: () => void;
}

// --- Helper Components for Charts ---

const DonutChart = ({ data }: { data: { label: string; value: number; color: string }[] }) => {
  const total = data.reduce((acc, item) => acc + item.value, 0);
  let currentAngle = 0;

  if (total === 0) return <div className="text-gray-400 text-xs text-center p-4">No Data</div>;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-32 h-32">
        <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
          {data.map((item, index) => {
            const percentage = (item.value / total) * 100;
            const dashArray = `${percentage} 100`;
            const offset = 100 - currentAngle;
            currentAngle += percentage;
            
            return (
              <circle
                key={index}
                cx="18"
                cy="18"
                r="15.91549430918954"
                fill="transparent"
                stroke={item.color}
                strokeWidth="5"
                strokeDasharray={dashArray}
                strokeDashoffset={offset}
                className="transition-all duration-500 ease-out"
              />
            );
          })}
          {/* Center Text */}
          <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" className="fill-slate-700 dark:fill-white text-[0.4rem] font-bold">
            {total} Units
          </text>
        </svg>
      </div>
      <div className="space-y-2">
        {data.map((item, index) => (
          <div key={index} className="flex items-center text-xs">
            <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.color }}></span>
            <span className="text-slate-600 dark:text-slate-300 font-medium">{item.label}</span>
            <span className="ml-auto pl-4 font-bold text-slate-900 dark:text-white">{item.value}</span>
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
        <div key={index} className="flex items-center text-xs group">
          <span className="w-24 text-slate-500 dark:text-slate-400 font-medium truncate pr-2">{item.label}</span>
          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div 
              className="h-full bg-emerald-500 dark:bg-emerald-400 rounded-full transition-all duration-1000 ease-out group-hover:bg-emerald-600"
              style={{ width: `${(item.value / max) * 100}%` }}
            ></div>
          </div>
          <span className="w-8 text-right font-bold text-slate-700 dark:text-slate-200">{item.value}</span>
        </div>
      ))}
    </div>
  );
};

// --- Helper Component for Collapsible Row ---

const InventoryRow = ({ item }: { item: InventoryItem }) => {
  const [isOpen, setIsOpen] = useState(false);

  // Status Badge Colors
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Available': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800';
      case 'Pending': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800';
      case 'Sold': return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <React.Fragment>
      <tr 
        onClick={() => setIsOpen(!isOpen)}
        className={`
          group cursor-pointer transition-colors duration-200
          ${isOpen ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}
          border-b border-slate-100 dark:border-slate-700 last:border-0
        `}
      >
        <td className="p-4">
            <button className={`p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
            </button>
        </td>
        <td className="p-4">
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusColor(item.status)}`}>
            {item.status}
          </span>
        </td>
        <td className="p-4">
          <div className="font-bold text-slate-900 dark:text-white">{item.address}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{item.blockLot}</div>
        </td>
        <td className="p-4 font-medium text-slate-700 dark:text-slate-200">{item.model}</td>
        <td className="p-4 text-slate-600 dark:text-slate-300">{item.type}</td>
        <td className="p-4 font-bold text-slate-900 dark:text-white">{item.price}</td>
        <td className="p-4">
          <div className="flex gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="flex items-center bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
                <span className="mr-1 opacity-70">🛏</span> {item.bed}
            </span>
            <span className="flex items-center bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
                <span className="mr-1 opacity-70">🚿</span> {item.bath}
            </span>
            <span className="flex items-center bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">
                <span className="mr-1 opacity-70">📐</span> {item.sqft} sqft
            </span>
          </div>
        </td>
      </tr>
      
      {/* Expanded Detail Row */}
      {isOpen && (
        <tr className="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-700">
          <td colSpan={7} className="p-0">
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-8 animate-in fade-in slide-in-from-top-2 duration-200">
              {/* Column 1: Property Details */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Property Details</h4>
                <div className="grid grid-cols-2 gap-y-3 text-sm">
                   <div className="text-slate-500 dark:text-slate-400">Interior</div>
                   <div className="font-medium text-slate-900 dark:text-white">{item.interior}</div>
                   
                   <div className="text-slate-500 dark:text-slate-400">Garage</div>
                   <div className="font-medium text-slate-900 dark:text-white">{item.garageType}</div>
                   
                   <div className="text-slate-500 dark:text-slate-400">Side Entry</div>
                   <div className="font-medium text-slate-900 dark:text-white">{item.sideEntry}</div>
                   
                   <div className="text-slate-500 dark:text-slate-400">Landscaped</div>
                   <div className="font-medium text-slate-900 dark:text-white">{item.landscaped}</div>
                </div>
              </div>

              {/* Column 2: Status & Possession */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Possession & Status</h4>
                <div className="p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                   <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Approx. Possession</div>
                   <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mb-3">{item.possession}</div>
                   <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full w-2/3"></div>
                   </div>
                   <div className="mt-3 text-xs text-slate-400">Construction in progress</div>
                </div>
              </div>

              {/* Column 3: Actions */}
              <div className="space-y-4 flex flex-col justify-between">
                 <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">Quick Actions</h4>
                    <div className="flex flex-col gap-2">
                        <a href="#" className="flex items-center text-sm text-emerald-600 dark:text-emerald-400 hover:underline">
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                            View on Google Maps
                        </a>
                        <a href="#" className="flex items-center text-sm text-emerald-600 dark:text-emerald-400 hover:underline">
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            Community Info & Documents
                        </a>
                        <a href="#" className="flex items-center text-sm text-emerald-600 dark:text-emerald-400 hover:underline">
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            Floor Plan & Photos
                        </a>
                    </div>
                 </div>
                 <button className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-2 rounded-lg text-sm hover:shadow-lg transition-all">
                    Inquire About This Home
                 </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </React.Fragment>
  );
};


export const InventoryDetail: React.FC<InventoryDetailProps> = ({ community, onBack }) => {
  // State for Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [priceSort, setPriceSort] = useState<'asc' | 'desc' | 'none'>('none');
  const [showFilters, setShowFilters] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // --- Filtering Logic ---
  const filteredInventory = useMemo(() => {
    let result = MOCK_INVENTORY; // In real app, filter by community.id

    if (searchTerm) {
        const lowerTerm = searchTerm.toLowerCase();
        result = result.filter(item => 
            item.address.toLowerCase().includes(lowerTerm) || 
            item.model.toLowerCase().includes(lowerTerm)
        );
    }
    if (statusFilter !== 'All') {
        result = result.filter(item => item.status === statusFilter);
    }
    if (typeFilter !== 'All') {
        result = result.filter(item => item.type.includes(typeFilter));
    }
    if (priceSort !== 'none') {
        result = [...result].sort((a, b) => {
            const priceA = parseInt(a.price.replace(/[^0-9]/g, ''));
            const priceB = parseInt(b.price.replace(/[^0-9]/g, ''));
            return priceSort === 'asc' ? priceA - priceB : priceB - priceA;
        });
    }
    return result;
  }, [searchTerm, statusFilter, typeFilter, priceSort]);

  // --- Summary Statistics Calculation ---
  const stats = useMemo(() => {
    const total = filteredInventory.length;
    const available = filteredInventory.filter(i => i.status === 'Available').length;
    const pending = filteredInventory.filter(i => i.status === 'Pending').length;
    
    // Status Data for Chart
    const statusData = [
        { label: 'Available', value: available, color: '#10b981' }, // emerald-500
        { label: 'Pending', value: pending, color: '#f59e0b' },   // amber-500
        { label: 'Sold', value: total - available - pending, color: '#64748b' } // slate-500
    ].filter(d => d.value > 0);

    // Type Data for Chart
    const typeCounts: Record<string, number> = {};
    filteredInventory.forEach(item => {
        const t = item.type.split('/')[0].trim(); // Simplify type name
        typeCounts[t] = (typeCounts[t] || 0) + 1;
    });
    const typeData = Object.entries(typeCounts)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);

    // Price Stats
    const prices = filteredInventory.map(i => parseInt(i.price.replace(/[^0-9]/g, '')));
    const avgPrice = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;

    return { total, available, pending, avgPrice, statusData, typeData };
  }, [filteredInventory]);

  // --- PDF Download Handler ---
  const handleDownloadPDF = () => {
    setIsGeneratingPdf(true);
    
    try {
        // Landscape orientation for more columns
        const doc = new jsPDF({ orientation: 'landscape' });
        
        // --- Header Section ---
        doc.setFillColor(16, 185, 129); // Emerald 500
        doc.rect(0, 0, 297, 20, "F"); // Green top bar (297mm width for landscape)
        
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("MOZAIC INVENTORY REPORT", 14, 13);
        
        // --- Community Info ---
        doc.setTextColor(33, 33, 33); // Dark Gray
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text(community.name.toUpperCase(), 14, 35);
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.text(`${community.type} | Sherwood Park`, 14, 40);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 45);
        
        // --- Summary Stats Section ---
        // Wider box for landscape
        doc.setFillColor(248, 250, 252); // Slate 50
        doc.rect(14, 50, 269, 20, "F");
        doc.setDrawColor(226, 232, 240); // Slate 200
        doc.rect(14, 50, 269, 20, "S");
        
        doc.setFontSize(10);
        
        // Stat 1
        doc.text("TOTAL INVENTORY", 20, 63);
        doc.setFont("helvetica", "bold");
        doc.text(stats.total.toString(), 60, 63);
        
        // Stat 2
        doc.setFont("helvetica", "normal");
        doc.text("AVAILABLE", 90, 63);
        doc.setTextColor(16, 185, 129); // Green text
        doc.setFont("helvetica", "bold");
        doc.text(stats.available.toString(), 115, 63);
        
        // Stat 3
        doc.setTextColor(33, 33, 33);
        doc.setFont("helvetica", "normal");
        doc.text("AVG PRICE", 145, 63);
        doc.setFont("helvetica", "bold");
        doc.text(`$${stats.avgPrice.toLocaleString()}`, 170, 63);
        
        // --- Table ---
        // All details included
        const tableColumn = [
            "Status", 
            "Address Details", 
            "Model Info", 
            "Specs", 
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
            0: { fontStyle: 'bold', cellWidth: 20 }, // Status
            1: { cellWidth: 45 }, // Address
            2: { cellWidth: 35 }, // Model
            3: { cellWidth: 30 }, // Specs
            4: { cellWidth: 35 }, // Interior
            5: { cellWidth: 25 }, // Garage
            6: { cellWidth: 30 }, // Site Specs
            7: { fontStyle: 'bold', halign: 'right', cellWidth: 25 }, // Price
            8: { cellWidth: 25 }  // Possession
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
        
        // --- Footer ---
        const finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text("Disclaimer: Prices and availability subject to change without notice.", 14, finalY);
        doc.text("© 2025 Mozaic Realty Group", 14, finalY + 5);

        doc.save(`${community.name}_Inventory_Report.pdf`);
    } catch (error) {
        console.error("PDF Generation failed:", error);
        alert("Failed to generate PDF. Please try again.");
    } finally {
        setIsGeneratingPdf(false);
    }
  };


  return (
    <div className="bg-slate-50 dark:bg-slate-950 min-h-screen pb-12 transition-colors duration-300">
      {/* Top Navigation Bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center w-full md:w-auto">
                <button 
                    onClick={onBack}
                    className="mr-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
                    aria-label="Back"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                </button>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-serif text-slate-900 dark:text-white">
                        {community.name}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Sherwood Park • {community.type}</p>
                </div>
            </div>
            
            <div className="flex gap-3 w-full md:w-auto">
                <button 
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                    Filters
                </button>
                <button 
                    onClick={handleDownloadPDF}
                    disabled={isGeneratingPdf}
                    className="flex-1 md:flex-none flex items-center justify-center bg-slate-900 dark:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 dark:hover:bg-emerald-700 transition-colors shadow-lg shadow-slate-900/10 disabled:opacity-50 disabled:cursor-wait"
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
        <div className={`overflow-hidden transition-all duration-300 ease-in-out bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 ${showFilters ? 'max-h-60 opacity-100' : 'max-h-0 opacity-0'}`}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* Filter Inputs */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Search</label>
                    <div className="relative">
                        <input 
                            type="text" 
                            placeholder="Address, Model..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                        />
                        <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                </div>
                
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Status</label>
                    <select 
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                        <option value="All">All Statuses</option>
                        <option value="Available">Available</option>
                        <option value="Pending">Pending</option>
                        <option value="Sold">Sold</option>
                    </select>
                </div>

                <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Home Type</label>
                    <select 
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                        <option value="All">All Types</option>
                        <option value="Single Family">Single Family</option>
                        <option value="Duplex">Duplex</option>
                        <option value="Townhouse">Townhouse</option>
                    </select>
                </div>

                 <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Sort Price</label>
                    <div className="flex rounded-md shadow-sm" role="group">
                        <button
                            type="button"
                            onClick={() => setPriceSort('asc')}
                            className={`flex-1 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-l-lg focus:z-10 focus:ring-2 focus:ring-emerald-500 ${priceSort === 'asc' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-500' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                        >
                            Low-High
                        </button>
                        <button
                            type="button"
                            onClick={() => setPriceSort('desc')}
                            className={`flex-1 px-4 py-2 text-sm font-medium border border-l-0 border-slate-300 dark:border-slate-600 rounded-r-lg focus:z-10 focus:ring-2 focus:ring-emerald-500 ${priceSort === 'desc' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-500' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                        >
                            High-Low
                        </button>
                    </div>
                </div>
            </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Dashboard Summary Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Card 1: Key Metrics */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
                <div>
                    <h3 className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-4">Market Snapshot</h3>
                    <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-4xl font-serif font-bold text-slate-900 dark:text-white">{stats.available}</span>
                        <span className="text-sm text-emerald-600 font-medium">Available</span>
                    </div>
                    <p className="text-xs text-slate-400 mb-6">out of {stats.total} total listings</p>
                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Average List Price</p>
                    <p className="text-xl font-bold text-slate-800 dark:text-slate-100">${stats.avgPrice.toLocaleString()}</p>
                </div>
            </div>

            {/* Card 2: Status Distribution */}
            <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-4">Inventory Status</h3>
                <DonutChart data={stats.statusData} />
            </div>

             {/* Card 3: Type Distribution */}
             <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-4">Home Types</h3>
                <BarChart data={stats.typeData} />
            </div>
        </div>

        {/* Results Table */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            <th className="p-4 w-12">{/* Expand Toggle */}</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Address</th>
                            <th className="p-4">Model</th>
                            <th className="p-4">Type</th>
                            <th className="p-4">Price</th>
                            <th className="p-4">Specs</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {filteredInventory.length > 0 ? (
                            filteredInventory.map(item => <InventoryRow key={item.id} item={item} />)
                        ) : (
                            <tr>
                                <td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">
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