import React, { useState, useMemo } from 'react';
import { Header } from './components/Header';
import { AgentCard } from './components/AgentCard';
import { InventoryMap } from './components/InventoryMap';
import { InventoryDetail } from './components/InventoryDetail';
import { SearchFilterView } from './components/SearchFilterView';
import { Terms } from './components/Terms';
import { ViewMode, Community } from './types';
import { COMMUNITIES, AGENT_DATA } from './constants';

const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('name');
  
  // State for Navigation
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  // Filter and Sort Logic for Dashboard
  const filteredCommunities = useMemo(() => {
    let result = [...COMMUNITIES];

    // Filter
    if (filterType !== 'All') {
      result = result.filter(c => c.type === filterType);
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'inventory':
          return b.inventoryCount - a.inventoryCount;
        case 'price':
          // Extract numeric value from strings like "$650k" -> 650
          const priceA = parseInt(a.minPrice?.replace(/[^0-9]/g, '') || '0');
          const priceB = parseInt(b.minPrice?.replace(/[^0-9]/g, '') || '0');
          return priceA - priceB;
        default:
          return 0;
      }
    });

    return result;
  }, [filterType, sortBy]);

  // Handle Community Selection - Updated to accept propertyId
  const handleSelectCommunity = (community: Community, propertyId?: string) => {
    setSelectedCommunity(community);
    setSelectedPropertyId(propertyId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToDashboard = () => {
    setSelectedCommunity(null);
    setSelectedPropertyId(undefined);
  };
  
  // Handle Navigation from Header
  const handleNavigation = (mode: string) => {
     if (mode === 'SEARCH') {
        setViewMode(ViewMode.SEARCH);
        setSelectedCommunity(null);
     } else {
        setViewMode(ViewMode.MAP);
        setSelectedCommunity(null);
     }
  };

  // Helper for list view with staggered animation
  const CommunityListItem: React.FC<{ community: Community; index: number }> = ({ community, index }) => (
    <div 
        className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-700 last:border-0 transition-all duration-200 group cursor-pointer animate-slide-up hover:pl-6" 
        style={{ animationDelay: `${index * 50}ms` }}
        onClick={() => handleSelectCommunity(community)}
    >
      <div>
        <h4 className="font-medium font-serif text-slate-800 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">{community.name}</h4>
        <p className="text-xs text-slate-500 dark:text-slate-400">{community.type}</p>
      </div>
      <div className="flex items-center gap-4">
         <div className="text-right">
             <p className="text-xs text-slate-400 dark:text-slate-500">From</p>
             <p className="font-medium text-slate-700 dark:text-slate-300">{community.minPrice}</p>
         </div>
         <div className="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-semibold py-1 px-3 rounded-full text-sm group-hover:scale-110 transition-transform">
            {community.inventoryCount}
         </div>
         <button className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:translate-x-1 transition-all">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
         </button>
      </div>
    </div>
  );

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-300">
        <Header isDarkMode={isDarkMode} toggleTheme={toggleTheme} onNavigate={handleNavigation} />

        <main className="flex-grow w-full">
          
          {viewMode === ViewMode.SEARCH && !selectedCommunity ? (
            <SearchFilterView isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} />
          ) : selectedCommunity ? (
            <InventoryDetail 
                community={selectedCommunity} 
                initialExpandedPropertyId={selectedPropertyId}
                onBack={handleBackToDashboard} 
            />
          ) : (
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
              {/* Page Title Section */}
              <div className="mb-8 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium text-sm tracking-wider uppercase animate-slide-up">New Construction</span>
                      <h1 className="text-3xl sm:text-4xl font-medium font-serif text-slate-900 dark:text-white mt-1 animate-slide-up delay-100">Available Inventory</h1>
                  </div>
                  
                  {/* View Toggle */}
                  <div className="bg-white dark:bg-slate-800 p-1 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 inline-flex transition-colors duration-300 animate-scale-in delay-200">
                    <button 
                      onClick={() => setViewMode(ViewMode.MAP)}
                      className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-300 ${viewMode === ViewMode.MAP ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md transform scale-105' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                    >
                      Map View
                    </button>
                    <button 
                      onClick={() => setViewMode(ViewMode.LIST)}
                      className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-300 ${viewMode === ViewMode.LIST ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md transform scale-105' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                    >
                      List View
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left Column (Agent & Terms) */}
                <div className="lg:col-span-4 space-y-6 order-last lg:order-first animate-slide-up delay-300 flex flex-col h-full">
                  <AgentCard />
                  <Terms />
                  
                  {/* Quick Action Banner - Pushes to bottom if flex */}
                  <div className="group bg-gradient-to-br from-emerald-600 to-teal-800 rounded-xl p-6 text-white shadow-lg relative overflow-hidden transition-all hover:shadow-2xl hover:scale-[1.02] mt-auto">
                    {/* Abstract decorative circle */}
                    <div className="absolute -top-10 -right-10 w-40 h-40 bg-white opacity-10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                    <div className="absolute inset-0 bg-white/20 skew-x-12 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
                    
                    <h3 className="font-semibold font-serif text-lg mb-2 relative z-10">Ready to view a home?</h3>
                    <p className="text-emerald-100 text-sm mb-4 relative z-10">
                      Schedule a private viewing with George today.
                    </p>
                    <a 
                      href={`tel:${AGENT_DATA.phone}`} 
                      className="block w-full bg-white text-emerald-700 font-bold py-3 rounded-lg hover:bg-emerald-50 transition-colors shadow-sm relative z-10 hover:shadow-md active:scale-95 text-center"
                    >
                      Book Appointment
                    </a>
                  </div>
                </div>

                {/* Right Column (Map/List) */}
                <div className="lg:col-span-8 space-y-6 animate-slide-up delay-200 flex flex-col h-full">
                  <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-all duration-300 hover:shadow-md flex-grow h-full">
                    {viewMode === ViewMode.MAP ? (
                      <InventoryMap isDarkMode={isDarkMode} onSelectCommunity={(c) => handleSelectCommunity(c)} />
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-700">
                        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row justify-between items-center gap-4">
                            <div className="flex items-center gap-4 w-full sm:w-auto">
                                <h3 className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">Communities</h3>
                                <span className="text-xs bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 px-2 py-1 rounded text-slate-500 dark:text-slate-300 whitespace-nowrap">
                                  {filteredCommunities.length} results
                                </span>
                            </div>
                            
                            <div className="flex gap-2 w-full sm:w-auto">
                                <select 
                                    value={filterType}
                                    onChange={(e) => setFilterType(e.target.value)}
                                    className="w-full sm:w-auto text-sm bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md px-3 py-1.5 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-shadow"
                                >
                                    <option value="All">All Types</option>
                                    <option value="Single Family">Single Family</option>
                                    <option value="Townhouse">Townhouse</option>
                                    <option value="Duplex">Duplex</option>
                                    <option value="Estate">Estate</option>
                                </select>
                                
                                <select 
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="w-full sm:w-auto text-sm bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md px-3 py-1.5 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-shadow"
                                >
                                    <option value="name">Name (A-Z)</option>
                                    <option value="inventory">Inventory</option>
                                    <option value="price">Price (Low-High)</option>
                                </select>
                            </div>
                        </div>
                        {filteredCommunities.length > 0 ? (
                            filteredCommunities.map((c, idx) => <CommunityListItem key={c.id} community={c} index={idx} />)
                        ) : (
                            <div className="p-12 text-center">
                                <p className="text-slate-500 dark:text-slate-400">No communities match your filters.</p>
                                <button 
                                    onClick={() => {setFilterType('All'); setSortBy('name');}}
                                    className="mt-2 text-emerald-600 dark:text-emerald-400 text-sm font-medium hover:underline"
                                >
                                    Clear filters
                                </button>
                            </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 mt-12 transition-colors duration-300">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-slate-500 dark:text-slate-400 text-sm">© 2025 Mozaic Realty Group. All rights reserved.</p>
              <div className="flex gap-6 text-sm text-slate-500 dark:text-slate-400">
                <a href="#" className="hover:text-slate-900 dark:hover:text-white transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-slate-900 dark:hover:text-white transition-colors">Terms of Service</a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;