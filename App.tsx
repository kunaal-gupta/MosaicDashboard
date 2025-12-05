
import React, { useState, useMemo } from 'react';
import { ConfigProvider } from './contexts/ConfigContext';
import { Header } from './components/Header';
import { AgentCard } from './components/AgentCard';
import { InventoryMap } from './components/InventoryMap';
import { InventoryDetail } from './components/InventoryDetail';
import { SearchFilterView } from './components/SearchFilterView';
import { Terms } from './components/Terms';
import { AdminPanel } from './components/AdminPanel';
import { AdminLogin } from './components/AdminLogin';
import { ViewMode, Community, User } from './types';
import { COMMUNITIES, AGENT_DATA, INVENTORY_DATA } from './constants';

const Dashboard: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('name');
  
  // State for Navigation
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);
  
  // Admin Panel State
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  // Helper to calculate accurate minimum price from inventory data
  const getDynamicMinPrice = (communityId: string, fallback: string) => {
    const inventory = INVENTORY_DATA[communityId];
    if (!inventory || inventory.length === 0) return fallback;
    const prices = inventory.map(item => parseInt(item.price.replace(/[^0-9]/g, ''))).filter(p => !isNaN(p));
    if (prices.length === 0) return fallback;
    const min = Math.min(...prices);
    return `$${min.toLocaleString()}`;
  };

  const filteredCommunities = useMemo(() => {
    let result = [...COMMUNITIES];
    if (filterType !== 'All') {
      result = result.filter(c => c.type === filterType);
    }
    result.sort((a, b) => {
      switch (sortBy) {
        case 'name': return a.name.localeCompare(b.name);
        case 'inventory': return b.inventoryCount - a.inventoryCount;
        case 'price':
          const priceA = parseInt(getDynamicMinPrice(a.id, '0').replace(/[^0-9]/g, ''));
          const priceB = parseInt(getDynamicMinPrice(b.id, '0').replace(/[^0-9]/g, ''));
          return priceA - priceB;
        default: return 0;
      }
    });
    return result;
  }, [filterType, sortBy]);

  const handleSelectCommunity = (community: Community, propertyId?: string) => {
    setSelectedCommunity(community);
    setSelectedPropertyId(propertyId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToDashboard = () => {
    setSelectedCommunity(null);
    setSelectedPropertyId(undefined);
  };
  
  const handleNavigation = (mode: string) => {
     if (mode === 'SEARCH') {
        setViewMode(ViewMode.SEARCH);
        setSelectedCommunity(null);
     } else {
        setViewMode(ViewMode.MAP);
        setSelectedCommunity(null);
     }
  };

  const handleLoginSuccess = (user: User) => {
      setCurrentUser(user);
      setIsLoginOpen(false);
      setIsAdminPanelOpen(true);
  };

  const handleLogout = () => {
      setCurrentUser(null);
      setIsAdminPanelOpen(false);
  };

  // --- Render Full Page Admin Panel if Active ---
  if (isAdminPanelOpen && currentUser) {
      return <AdminPanel user={currentUser} onExit={handleLogout} />;
  }

  // --- Main Public Dashboard ---
  const CommunityListItem: React.FC<{ community: Community; index: number }> = ({ community, index }) => {
    const realMinPrice = getDynamicMinPrice(community.id, community.minPrice || '$0');
    return (
      <div 
          className="relative group p-5 mb-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/10 transition-all duration-300 cursor-pointer animate-slide-up" 
          style={{ animationDelay: `${index * 50}ms` }}
          onClick={() => handleSelectCommunity(community)}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-700/50 flex items-center justify-center text-slate-400 group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300">
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
            </div>
            <div>
              <h4 className="font-bold font-serif text-lg text-slate-800 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">{community.name}</h4>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 group-hover:text-slate-500 dark:group-hover:text-slate-400">{community.type}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 border-slate-100 dark:border-slate-700 pt-3 sm:pt-0 mt-2 sm:mt-0">
             <div className="text-right">
                 <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-0.5">Starting From</p>
                 <p className="font-bold text-lg text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">{realMinPrice}</p>
             </div>
             <div className="flex items-center gap-3">
                 <div className="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 font-bold px-3 py-1.5 rounded-lg text-sm border border-emerald-100 dark:border-emerald-900/50">{community.inventoryCount} Units</div>
                 <div className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-400 group-hover:border-emerald-500 group-hover:text-emerald-500 transition-all">
                    <svg className="w-4 h-4 transform group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" /></svg>
                 </div>
             </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-300">
        <Header isDarkMode={isDarkMode} toggleTheme={toggleTheme} onNavigate={handleNavigation} />
        <main className="flex-grow w-full relative">
          <AdminLogin isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} onLogin={handleLoginSuccess} />
          
          {viewMode === ViewMode.SEARCH && !selectedCommunity ? (
            <SearchFilterView isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} />
          ) : selectedCommunity ? (
            <InventoryDetail community={selectedCommunity} initialExpandedPropertyId={selectedPropertyId} onBack={handleBackToDashboard} />
          ) : (
            <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="mb-8 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium text-sm tracking-wider uppercase animate-slide-up">New Construction</span>
                      <h1 className="text-3xl sm:text-4xl font-medium font-serif text-slate-900 dark:text-white mt-1 animate-slide-up delay-100">Available Inventory</h1>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-1 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 inline-flex transition-colors duration-300 animate-scale-in delay-200">
                    <button onClick={() => setViewMode(ViewMode.MAP)} className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-300 ${viewMode === ViewMode.MAP ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md transform scale-105' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}>Map View</button>
                    <button onClick={() => setViewMode(ViewMode.LIST)} className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-300 ${viewMode === ViewMode.LIST ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md transform scale-105' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}>List View</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-4 space-y-6 order-last lg:order-first animate-slide-up delay-300 flex flex-col h-full">
                  <AgentCard />
                  <div className="flex-grow"><Terms /></div>
                </div>
                <div className="lg:col-span-8 space-y-6 animate-slide-up delay-200 flex flex-col h-full">
                   {viewMode === ViewMode.MAP ? (
                       <div className="flex flex-col h-full gap-6">
                           <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden transition-all duration-300 hover:shadow-md flex-[4] min-h-[500px] relative">
                                <InventoryMap isDarkMode={isDarkMode} onSelectCommunity={(c) => handleSelectCommunity(c)} />
                           </div>
                           <div className="flex-[1] min-h-[140px] relative group rounded-[2rem] px-8 py-0 text-white shadow-xl overflow-hidden cursor-pointer flex flex-row items-center justify-between">
                                <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 transition-all duration-500 group-hover:scale-105"></div>
                                <div className="absolute inset-0 bg-white/5 backdrop-blur-[1px] group-hover:bg-white/10 transition-colors"></div>
                                <div className="relative z-10 max-w-[60%] flex items-center gap-6">
                                    <div className="hidden sm:flex items-center justify-center w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 shrink-0"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div>
                                    <div>
                                        <div className="flex items-center gap-2 mb-1"><span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Schedule Viewing</span></div>
                                        <h3 className="font-bold font-serif text-xl sm:text-2xl leading-none mb-1">Book a private tour</h3>
                                        <p className="text-slate-300 text-xs hidden sm:block">Find your dream home today.</p>
                                    </div>
                                </div>
                                <div className="relative z-10">
                                    <a href={`tel:${AGENT_DATA.phone}`} className="inline-flex items-center justify-center bg-white text-slate-900 font-bold py-3 px-6 rounded-xl hover:bg-emerald-50 transition-all shadow-lg shadow-black/20 transform group-hover:translate-x-2 whitespace-nowrap text-sm">Book Now</a>
                                </div>
                           </div>
                       </div>
                   ) : (
                       <div className="h-full flex flex-col">
                           <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex-grow flex flex-col min-h-[600px]">
                               <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-10 flex flex-col md:flex-row justify-between items-center gap-4">
                                    <div className="flex items-center gap-3">
                                        <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">All Communities</h2>
                                        <span className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 text-xs font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50">{filteredCommunities.length} Found</span>
                                    </div>
                                    <div className="flex items-center gap-3 w-full md:w-auto">
                                        <div className="relative group">
                                            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="appearance-none pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer hover:bg-white dark:hover:bg-slate-700 transition-colors"><option value="All">All Types</option><option value="Single Family">Single Family</option><option value="Townhouse">Townhouse</option><option value="Duplex">Duplex</option><option value="Estate">Estate</option></select>
                                        </div>
                                        <div className="relative group">
                                            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="appearance-none pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer hover:bg-white dark:hover:bg-slate-700 transition-colors"><option value="name">Name (A-Z)</option><option value="inventory">Inventory Count</option><option value="price">Starting Price</option></select>
                                        </div>
                                    </div>
                               </div>
                               <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50/50 dark:bg-slate-900/50 custom-scrollbar">
                                    {filteredCommunities.length > 0 ? filteredCommunities.map((c, idx) => <CommunityListItem key={c.id} community={c} index={idx} />) : <div className="flex flex-col items-center justify-center h-64 text-center"><p>No communities found</p><button onClick={() => {setFilterType('All'); setSortBy('name');}} className="mt-4 text-emerald-600 font-bold uppercase tracking-wide">Clear all filters</button></div>}
                               </div>
                           </div>
                       </div>
                   )}
                </div>
              </div>
            </div>
          )}
        </main>
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 mt-12 transition-colors duration-300">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-slate-500 dark:text-slate-400 text-sm">© 2025 {AGENT_DATA.brokerage}. All rights reserved.</p>
              <div className="flex gap-6 text-sm text-slate-500 dark:text-slate-400 items-center">
                <a href="#" className="hover:text-slate-900 dark:hover:text-white transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-slate-900 dark:hover:text-white transition-colors">Terms of Service</a>
                <button onClick={() => setIsLoginOpen(true)} className="ml-4 text-xs font-semibold text-slate-300 dark:text-slate-600 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors uppercase tracking-widest">Admin Access</button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

const App: React.FC = () => {
    return (
        <ConfigProvider>
            <Dashboard />
        </ConfigProvider>
    );
};

export default App;
