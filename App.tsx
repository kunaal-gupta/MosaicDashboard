
import React, { useState, useMemo, useEffect } from 'react';
import { ConfigProvider } from './contexts/ConfigContext';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { AgentCard } from './components/AgentCard';
import { InventoryMap } from './components/InventoryMap';
import { InventoryDetail } from './components/InventoryDetail';
import { SearchFilterView } from './components/SearchFilterView';
import { Terms } from './components/Terms';
import { AdminPanel } from './components/AdminPanel';
import { AdminLogin } from './components/AdminLogin';
import { ViewMode, Community, User } from './types';
import { COMMUNITIES, AGENT_DATA, INVENTORY_DATA } from './constants';

// Initial User Data moved here to be shared between Login and Admin Panel
const INITIAL_USERS: User[] = [
    { 
        id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', professionalRole: 'Broker', brokerageName: 'Mozaic Realty Group' 
    },
    { 
        id: '2', username: 'apex_admin', password: 'password', role: 'Agent', partnerId: '1', name: 'David Miller', email: 'david@apexhomes.com', status: 'Active', lastActive: '12 mins ago', phone: '587-555-0102', company: 'Apex Homes', professionalRole: 'Builder / Developer' 
    },
    { 
        id: '3', username: 'apex_sarah', password: 'password', role: 'Agent', partnerId: '1', name: 'Sarah Jenkins', email: 'sarah@apexhomes.com', status: 'Active', lastActive: '4 hours ago', phone: '587-555-0103', company: 'Apex Homes', professionalRole: 'Agent', licenseNumber: 'R123456' 
    },
];

const Dashboard: React.FC = () => {
  // --- Global Auth State ---
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // --- Dashboard State ---
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [filterType, setFilterType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('name');
  
  // State for Navigation
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);
  
  // Admin Panel State
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  // --- Auth Effects ---
  useEffect(() => {
    // Check for existing session
    const storedUser = localStorage.getItem('mozaic_user');
    if (storedUser) {
        setCurrentUser(JSON.parse(storedUser));
    }
  }, []);

  const handleLoginSuccess = (user: User) => {
      setCurrentUser(user);
      localStorage.setItem('mozaic_user', JSON.stringify(user));
  };

  const handleLogout = () => {
      setCurrentUser(null);
      setIsAdminPanelOpen(false);
      localStorage.removeItem('mozaic_user');
  };

  const handleUpdateCurrentUser = (updatedUser: User) => {
      setCurrentUser(updatedUser);
      localStorage.setItem('mozaic_user', JSON.stringify(updatedUser));
  };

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

  // --- 1. Global Gatekeeper: If not logged in, show Login Screen ---
  if (!currentUser) {
      return (
          <div className={isDarkMode ? 'dark' : ''}>
             <AdminLogin 
                isOpen={true} 
                users={users} 
                onClose={() => {}} // Cannot close initial login
                onLogin={handleLoginSuccess} 
             />
          </div>
      );
  }

  // --- 2. Admin Panel Overlay ---
  if (isAdminPanelOpen) {
      return (
        <AdminPanel 
            user={currentUser} 
            users={users}
            setUsers={setUsers}
            onUpdateUser={handleUpdateCurrentUser}
            onLogout={handleLogout}
            onExit={() => setIsAdminPanelOpen(false)} 
        />
      );
  }

  // --- 3. Main Dashboard ---
  const CommunityListItem: React.FC<{ community: Community; index: number }> = ({ community, index }) => {
    const realMinPrice = getDynamicMinPrice(community.id, community.minPrice || '$0');
    return (
      <div 
          className="relative group p-5 mb-4 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 hover:border-brand-accent dark:hover:border-brand-primary hover:shadow-lg hover:shadow-brand-accent/10 transition-all duration-300 cursor-pointer animate-slide-up backdrop-blur-sm" 
          style={{ animationDelay: `${index * 50}ms` }}
          onClick={() => handleSelectCommunity(community)}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-700/50 flex items-center justify-center text-slate-400 group-hover:bg-gradient-to-br group-hover:from-brand-accent group-hover:to-brand-primary group-hover:text-white transition-all duration-300">
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
            </div>
            <div>
              <h4 className="font-bold font-serif text-lg text-slate-800 dark:text-slate-100 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-brand-accent group-hover:to-brand-primary transition-all">{community.name}</h4>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{community.type}</p>
            </div>
          </div>
          <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 border-slate-100 dark:border-slate-700 pt-3 sm:pt-0 mt-2 sm:mt-0">
             <div className="text-right">
                 <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-0.5">Starting From</p>
                 <p className="font-bold text-lg text-slate-900 dark:text-white">{realMinPrice}</p>
             </div>
             <div className="flex items-center gap-3">
                 <div className="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 font-bold px-3 py-1.5 rounded-lg text-sm border border-emerald-100 dark:border-emerald-900/50">{community.inventoryCount} Units</div>
             </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col transition-colors duration-300">
        <Header 
            isDarkMode={isDarkMode} 
            toggleTheme={toggleTheme} 
            onNavigate={handleNavigation}
            user={currentUser}
            onAdminClick={() => setIsAdminPanelOpen(true)}
            onLogout={handleLogout}
        />
        <main className="flex-grow w-full relative">
          
          {viewMode === ViewMode.SEARCH && !selectedCommunity ? (
            <SearchFilterView isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} />
          ) : selectedCommunity ? (
            <InventoryDetail community={selectedCommunity} initialExpandedPropertyId={selectedPropertyId} onBack={handleBackToDashboard} />
          ) : (
            <>
              {/* Modern Hero Section */}
              <Hero onSearchClick={() => setViewMode(ViewMode.SEARCH)} />

              <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 -mt-12 relative z-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  
                  {/* Sidebar (Agent & Info) */}
                  <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24 h-fit animate-slide-up delay-200">
                    <AgentCard user={currentUser} />
                    <Terms />
                  </div>

                  {/* Main Content Area */}
                  <div className="lg:col-span-8 space-y-6 animate-slide-up delay-300">
                     
                     {/* View Toggles */}
                     <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                        <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white px-4">Active Communities</h2>
                        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                            <button onClick={() => setViewMode(ViewMode.MAP)} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all duration-300 ${viewMode === ViewMode.MAP ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>Map</button>
                            <button onClick={() => setViewMode(ViewMode.LIST)} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all duration-300 ${viewMode === ViewMode.LIST ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>List</button>
                        </div>
                     </div>

                     {viewMode === ViewMode.MAP ? (
                         <div className="flex flex-col gap-6">
                             {/* Map Container - Height Fixed to 600px to ensure Leaflet renders correctly */}
                             <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden transition-all duration-300 h-[600px] relative group">
                                  <InventoryMap isDarkMode={isDarkMode} onSelectCommunity={(c) => handleSelectCommunity(c)} />
                             </div>
                             
                             {/* CTA Card with Gradient */}
                             <div className="relative group rounded-[2rem] px-8 py-8 text-white shadow-2xl overflow-hidden cursor-pointer flex flex-col sm:flex-row items-center justify-between bg-slate-900">
                                  {/* Fixed: Use brand-gradient instead of missing mozaic-gradient */}
                                  <div className="absolute inset-0 bg-brand-gradient opacity-90 transition-all duration-500 group-hover:opacity-100"></div>
                                  
                                  {/* Pattern Overlay */}
                                  <svg className="absolute right-0 top-0 h-full w-1/2 opacity-10" viewBox="0 0 100 100" preserveAspectRatio="none">
                                      <path d="M0 100 L50 0 L100 100 Z" fill="white" />
                                  </svg>

                                  <div className="relative z-10 flex items-center gap-6 mb-4 sm:mb-0">
                                      <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur border border-white/30 flex items-center justify-center text-white shrink-0">
                                          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                      </div>
                                      <div>
                                          <h3 className="font-bold font-serif text-2xl leading-none mb-2">Book a VIP Tour</h3>
                                          <p className="text-white/80 text-sm max-w-md">Schedule a private viewing of our show homes with a verified agent.</p>
                                      </div>
                                  </div>
                                  <div className="relative z-10">
                                      <a href={`tel:${AGENT_DATA.phone}`} className="inline-flex items-center justify-center bg-white text-brand-primary font-bold py-4 px-8 rounded-xl hover:bg-slate-50 transition-all shadow-lg transform group-hover:scale-105 active:scale-95">
                                          Call Now
                                      </a>
                                  </div>
                             </div>
                         </div>
                     ) : (
                         <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col min-h-[600px]">
                             <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 backdrop-blur sticky top-0 z-10 flex flex-col md:flex-row justify-between items-center gap-4">
                                  <div className="flex items-center gap-3">
                                      <span className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 text-xs font-bold px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800/50">{filteredCommunities.length} Communities</span>
                                  </div>
                                  <div className="flex items-center gap-3 w-full md:w-auto">
                                      <div className="relative group">
                                          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="appearance-none pl-4 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-primary cursor-pointer"><option value="All">All Types</option><option value="Single Family">Single Family</option><option value="Townhouse">Townhouse</option><option value="Duplex">Duplex</option><option value="Estate">Estate</option></select>
                                          <svg className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                      </div>
                                      <div className="relative group">
                                          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="appearance-none pl-4 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-primary cursor-pointer"><option value="name">Name (A-Z)</option><option value="inventory">Inventory Count</option><option value="price">Starting Price</option></select>
                                          <svg className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                      </div>
                                  </div>
                             </div>
                             <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50/50 dark:bg-slate-900/50 custom-scrollbar">
                                  {filteredCommunities.length > 0 ? filteredCommunities.map((c, idx) => <CommunityListItem key={c.id} community={c} index={idx} />) : <div className="flex flex-col items-center justify-center h-64 text-center text-slate-400"><p>No communities found</p><button onClick={() => {setFilterType('All'); setSortBy('name');}} className="mt-4 text-brand-primary font-bold uppercase tracking-wide text-xs">Clear all filters</button></div>}
                             </div>
                         </div>
                     )}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
        <footer className="bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 mt-0 py-12 transition-colors duration-300">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="flex items-center gap-2 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
                  {/* Small Footer Logo */}
                  <svg width="24" height="20" viewBox="0 0 48 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14 2L22 6.6V15.8L14 20.4L6 15.8V6.6L14 2Z" fill="var(--brand-accent)" />
                    <path d="M24 2L32 6.6V15.8L24 20.4L16 15.8V6.6L24 2Z" fill="var(--brand-primary)" style={{ mixBlendMode: 'multiply' }} />
                    <path d="M34 2L42 6.6V15.8L34 20.4L26 15.8V6.6L34 2Z" fill="var(--brand-primary)" style={{ mixBlendMode: 'multiply' }} />
                  </svg>
                  <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold">© 2025 The Amazing Things Company</p>
              </div>
              <div className="flex gap-8 text-sm font-medium text-slate-500 dark:text-slate-400">
                <a href="#" className="hover:text-brand-primary transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-brand-primary transition-colors">Terms of Service</a>
                <button onClick={() => setIsAdminPanelOpen(true)} className="text-slate-300 dark:text-slate-600 hover:text-white transition-colors uppercase tracking-widest text-xs">Admin</button>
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
