
import React, { useState, useMemo } from 'react';
import { SALES_DATA, COMMUNITIES } from '../constants';
import { Community } from '../types';

export const SalesSearchFilterView: React.FC<{ onSelectCommunity: (c: Community) => void }> = ({ onSelectCommunity }) => {
    const [searchTerm, setSearchTerm] = useState('');
    
    const allSales = useMemo(() => {
        return Object.values(SALES_DATA).flat();
    }, []);

    const filtered = useMemo(() => {
        if (!searchTerm) return allSales;
        const lower = searchTerm.toLowerCase();
        return allSales.filter(s => s.address.toLowerCase().includes(lower) || s.community.toLowerCase().includes(lower));
    }, [searchTerm, allSales]);

    return (
        <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-50 dark:bg-slate-950 overflow-hidden animate-fade-in relative">
            <div className="w-full lg:w-[420px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-10">
                <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-20">
                    <h2 className="text-xl font-black font-serif text-slate-900 dark:text-white mb-4">Search Sold Records</h2>
                    <div className="relative">
                        <input 
                            type="text" 
                            placeholder="Search by address or community..." 
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-[#ccff00] outline-none"
                        />
                        <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {filtered.map(item => (
                        <div key={item.id} onClick={() => {
                            const c = COMMUNITIES.find(comm => comm.name === item.community);
                            if (c) onSelectCommunity(c);
                        }} className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm cursor-pointer hover:border-[#ccff00] transition-all">
                            <div className="flex justify-between mb-2"><span className="text-[10px] font-black uppercase text-emerald-600">{item.community}</span><span className="text-[10px] font-black uppercase bg-slate-900 text-white px-2 py-0.5 rounded">SOLD</span></div>
                            <h4 className="font-bold text-slate-900 dark:text-white">{item.address}</h4>
                            <div className="flex justify-between items-end mt-4"><span className="text-xs text-slate-400 font-bold line-through">{item.listPrice}</span><span className="text-lg font-black text-slate-950 dark:text-white">{item.soldPrice}</span></div>
                        </div>
                    ))}
                </div>
            </div>
            <div className="hidden lg:block flex-1 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-400 italic">
                Select a sold record to view community intelligence.
            </div>
        </div>
    );
};
