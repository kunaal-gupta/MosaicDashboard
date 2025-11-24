import React, { useState } from 'react';
import { Header } from './components/Header';
import { AgentCard } from './components/AgentCard';
import { InventoryMap } from './components/InventoryMap';
import { Terms } from './components/Terms';
import { ViewMode, Community } from './types';
import { COMMUNITIES } from './constants';

const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);

  // Helper for list view
  const CommunityListItem: React.FC<{ community: Community }> = ({ community }) => (
    <div className="flex items-center justify-between p-4 hover:bg-slate-50 border-b border-slate-100 last:border-0 transition-colors group">
      <div>
        <h4 className="font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">{community.name}</h4>
        <p className="text-xs text-slate-500">{community.type}</p>
      </div>
      <div className="flex items-center gap-4">
         <div className="text-right">
             <p className="text-xs text-slate-400">From</p>
             <p className="font-medium text-slate-700">{community.minPrice}</p>
         </div>
         <div className="bg-emerald-50 text-emerald-700 font-bold py-1 px-3 rounded-full text-sm">
            {community.inventoryCount}
         </div>
         <button className="text-slate-300 hover:text-emerald-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
         </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />

      <main className="flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        
        {/* Page Title Section */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
                <span className="text-emerald-600 font-semibold text-sm tracking-wider uppercase">New Construction</span>
                <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-1">Available Inventory</h1>
            </div>
            
            {/* View Toggle */}
            <div className="bg-white p-1 rounded-lg shadow-sm border border-slate-200 inline-flex">
              <button 
                onClick={() => setViewMode(ViewMode.MAP)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === ViewMode.MAP ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                Map View
              </button>
              <button 
                onClick={() => setViewMode(ViewMode.LIST)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${viewMode === ViewMode.LIST ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
              >
                List View
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column (Map/List) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
               {viewMode === ViewMode.MAP ? (
                 <InventoryMap />
               ) : (
                 <div className="divide-y divide-slate-100">
                   <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                      <h3 className="font-semibold text-slate-700">All Communities</h3>
                      <span className="text-xs bg-white border border-slate-200 px-2 py-1 rounded text-slate-500">
                        {COMMUNITIES.reduce((acc, curr) => acc + curr.inventoryCount, 0)} Total Units
                      </span>
                   </div>
                   {COMMUNITIES.map(c => <CommunityListItem key={c.id} community={c} />)}
                 </div>
               )}
            </div>
          </div>

          {/* Right Column (Agent & Terms) */}
          <div className="lg:col-span-4 space-y-6">
            <AgentCard />
            <Terms />
            
            {/* Quick Action Banner */}
            <div className="bg-gradient-to-br from-emerald-600 to-teal-800 rounded-xl p-6 text-white shadow-lg">
              <h3 className="font-bold text-lg mb-2">Ready to view a home?</h3>
              <p className="text-emerald-100 text-sm mb-4">
                Schedule a private viewing with George today.
              </p>
              <button className="w-full bg-white text-emerald-700 font-bold py-3 rounded-lg hover:bg-emerald-50 transition-colors shadow-sm">
                Book Appointment
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
             <p className="text-slate-500 text-sm">© 2025 Mozaic Realty Group. All rights reserved.</p>
             <div className="flex gap-6 text-sm text-slate-500">
               <a href="#" className="hover:text-slate-900">Privacy Policy</a>
               <a href="#" className="hover:text-slate-900">Terms of Service</a>
             </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;