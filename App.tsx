
import React, { useState, useMemo, useEffect } from 'react';
import { ConfigProvider, useConfig } from './contexts/ConfigContext';
import { Header } from './components/Header';
import { AgentCard } from './components/AgentCard';
import { InventoryMap } from './components/InventoryMap';
import { InventoryDetail } from './components/InventoryDetail';
import { SearchFilterView } from './components/SearchFilterView';
import { Terms } from './components/Terms';
import { AdminPanel } from './components/AdminPanel';
import { AdminLogin } from './components/AdminLogin';
import { LandingPage } from './components/LandingPage';
import { SalesMap } from './components/SalesMap';
import { SalesDetail } from './components/SalesDetail';
import { SalesSearchFilterView } from './components/SalesSearchFilterView';
import { ViewMode, Community, User } from './types';
import { COMMUNITIES, AGENT_DATA, INVENTORY_DATA, SALES_DATA, REGION_MAPPING } from './constants';

const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', professionalRole: 'Broker', brokerageName: 'Mozaic Realty Group', title: 'Broker, Team Lead', location: 'Edmonton, AB' },
];

const Dashboard: React.FC = () => {
  const { config, updateConfig } = useConfig();
  const [users, setUsers] = useState<User[]>(() => {
      const savedUsers = localStorage.getItem('mozaic_users');
      return savedUsers ? JSON.parse(savedUsers) : INITIAL_USERS;
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<'LANDING' | 'DASHBOARD'>('LANDING');
  const [dashboardType, setDashboardType] = useState<'INVENTORY' | 'SALES'>('INVENTORY');
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [filterType, setFilterType] = useState<string>('All');
  
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  useEffect(() => { localStorage.setItem('mozaic_users', JSON.stringify(users)); }, [users]);
  useEffect(() => {
    const storedUserJSON = localStorage.getItem('mozaic_user');
    if (storedUserJSON) {
        const storedUser = JSON.parse(storedUserJSON);
        const freshUser = users.find(u => u.id === storedUser.id) || storedUser;
        setCurrentUser(freshUser);
        setCurrentView('LANDING');
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
        updateConfig({
            agent: {
                name: currentUser.name,
                title: currentUser.title || currentUser.professionalRole || 'Agent',
                brokerage: currentUser.brokerageName || currentUser.company || '',
                location: currentUser.location || 'Edmonton, AB',
                phone: currentUser.phone || '',
                email: currentUser.email,
                imageUrl: currentUser.profilePhoto || AGENT_DATA.imageUrl,
                licenseNumber: currentUser.licenseNumber
            }
        });
    }
  }, [currentUser, updateConfig, config.agent.imageUrl]);

  const handleLogout = () => { setCurrentUser(null); setIsAdminPanelOpen(false); setCurrentView('LANDING'); localStorage.removeItem('mozaic_user'); };
  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  // Clustering logic for the Home Dashboard List View
  const groupedListItems = useMemo(() => {
    const list = COMMUNITIES.map(c => ({
        ...c,
        count: dashboardType === 'INVENTORY' ? c.inventoryCount : c.soldCount
    })).filter(c => c.count > 0);

    if (filterType !== 'All') {
        const filtered = list.filter(c => c.type === filterType);
        return { "Filtered Results": filtered };
    }

    const clusters: Record<string, typeof list> = {
        'South East Edmonton': [],
        'South West Edmonton': [],
        'West Edmonton': [],
        'Sherwood Park': [],
        'Beaumont': []
    };

    list.forEach(item => {
        const region = REGION_MAPPING[item.name] || 'Other Regions';
        if (clusters[region]) {
            clusters[region].push(item);
        } else {
            if (!clusters['Other Regions']) clusters['Other Regions'] = [];
            clusters['Other Regions'].push(item);
        }
    });

    // Filter out empty regions
    return Object.fromEntries(Object.entries(clusters).filter(([_, items]) => items.length > 0));
  }, [filterType, dashboardType]);

  const handleSelectCommunity = (community: Community, propertyId?: string) => {
    setSelectedCommunity(community);
    setSelectedPropertyId(propertyId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mainStats = useMemo(() => {
      if (dashboardType === 'INVENTORY') {
          return [
              { label: 'Active Listings', val: '142' },
              { label: 'Communities', val: '10' },
              { label: 'Possession', val: 'Immediate' },
              { label: 'Update Cycle', val: 'Live' }
          ];
      } else {
          return [
              { label: 'Sold Total', val: '842' },
              { label: 'Avg Value', val: '$542k' },
              { label: 'Market Days', val: '42' },
              { label: 'Ratio', val: '99%' }
          ];
      }
  }, [dashboardType]);

  if (!currentUser) return <div className={isDarkMode ? 'dark' : ''}><AdminLogin isOpen={true} users={users} onClose={() => {}} onLogin={u => { setCurrentUser(u); setCurrentView('LANDING'); localStorage.setItem('mozaic_user', JSON.stringify(u)); }} /></div>;
  if (isAdminPanelOpen) return <AdminPanel user={currentUser} users={users} setUsers={setUsers} onUpdateUser={u => { setCurrentUser(u); localStorage.setItem('mozaic_user', JSON.stringify(u)); }} onExit={() => setIsAdminPanelOpen(false)} />;
  if (currentView === 'LANDING') return <div className={isDarkMode ? 'dark' : ''}><Header isDarkMode={isDarkMode} toggleTheme={toggleTheme} user={currentUser} onAdminClick={() => setIsAdminPanelOpen(true)} onLogout={handleLogout} showNav={false} /><LandingPage user={currentUser} onSelectDashboard={type => { setDashboardType(type); setCurrentView('DASHBOARD'); }} /></div>;

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col transition-colors duration-300">
        <Header 
            isDarkMode={isDarkMode} toggleTheme={toggleTheme} user={currentUser} 
            onAdminClick={() => setIsAdminPanelOpen(true)} onLogout={handleLogout}
            showNav={true} currentDashboard={dashboardType} onSwitchDashboard={setDashboardType}
            onNavigate={m => { if(m === 'HOME'){ setCurrentView('DASHBOARD'); setViewMode(ViewMode.MAP); setSelectedCommunity(null); } else if(m === 'SEARCH'){ setViewMode(ViewMode.SEARCH); setSelectedCommunity(null); } }}
        />
        <main className="flex-grow w-full relative">
          {viewMode === ViewMode.SEARCH && !selectedCommunity ? (
            dashboardType === 'INVENTORY' ? <SearchFilterView isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} /> : <SalesSearchFilterView onSelectCommunity={handleSelectCommunity} />
          ) : selectedCommunity ? (
            dashboardType === 'INVENTORY' ? <InventoryDetail community={selectedCommunity} onBack={() => setSelectedCommunity(null)} inventoryData={INVENTORY_DATA[selectedCommunity.id] || []} initialExpandedPropertyId={selectedPropertyId} /> : <SalesDetail community={selectedCommunity} onBack={() => setSelectedCommunity(null)} salesData={SALES_DATA[selectedCommunity.id] || []} />
          ) : (
            <>
              {/* Modern Professional Hero Section */}
              <div className="relative overflow-hidden bg-slate-950 text-white rounded-b-[3rem] shadow-2xl mb-8">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className={`absolute top-[-20%] left-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-emerald-500' : 'bg-[#ccff00]'} opacity-10 rounded-full blur-[100px] animate-pulse-slow`}></div>
                  <div className={`absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-cyan-500' : 'bg-emerald-500'} opacity-10 rounded-full blur-[100px] animate-pulse-slow delay-100`}></div>
                </div>
                <div className="relative max-w-[1400px] mx-auto px-6 py-20 lg:py-28 flex flex-col items-center text-center z-10">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm mb-8">
                      <span className={`w-2 h-2 rounded-full ${dashboardType === 'INVENTORY' ? 'bg-emerald-500' : 'bg-[#ccff00]'} animate-pulse`}></span>
                      <span className="text-xs font-bold uppercase tracking-widest text-slate-300">
                          {dashboardType === 'INVENTORY' ? 'Active Inventory Log' : 'Market Intelligence Suite'}
                      </span>
                  </div>
                  
                  <h1 className="text-5xl md:text-7xl font-bold font-serif tracking-tight leading-[1.1] mb-6">
                    {dashboardType === 'INVENTORY' ? (
                        <>Premium <span className="text-transparent bg-clip-text bg-brand-gradient">Inventory</span><br />Portal by {config.companyName}</>
                    ) : (
                        <>Mozaic <span className="text-[#ccff00]">Performance</span><br />Historical Market Logs</>
                    )}
                  </h1>

                  <div className="w-full max-w-xl bg-white/5 backdrop-blur-md border border-white/10 p-2 rounded-2xl flex items-center gap-2 shadow-2xl mt-4">
                      <div className="flex-1 px-4 flex items-center gap-3">
                          <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                          <input type="text" placeholder={dashboardType === 'INVENTORY' ? "Search regions, models..." : "Locate sold assets..."} className="w-full bg-transparent border-none outline-none text-white placeholder-slate-500 h-10" onClick={() => setViewMode(ViewMode.SEARCH)} />
                      </div>
                      <button onClick={() => setViewMode(ViewMode.SEARCH)} className={`${dashboardType === 'INVENTORY' ? 'bg-white text-slate-950' : 'bg-[#ccff00] text-slate-950'} px-8 py-3 rounded-xl font-bold hover:opacity-90 transition-all`}>Search</button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-12 mt-16 border-t border-white/10 pt-12 w-full max-w-4xl">
                      {mainStats.map((s, i) => (
                          <div key={i}>
                              <p className="text-3xl font-bold font-serif text-white">{s.val}</p>
                              <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500 font-bold mt-1">{s.label}</p>
                          </div>
                      ))}
                  </div>
                </div>
              </div>

              <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 -mt-12 relative z-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24 h-fit animate-slide-up delay-200"><AgentCard /><Terms /></div>
                  <div className="lg:col-span-8 space-y-6 animate-slide-up delay-300">
                     <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                        <div className="px-4"><h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">{dashboardType === 'INVENTORY' ? 'Community Cluster Map' : 'Sales Cluster Map'}</h2></div>
                        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                            <button onClick={() => setViewMode(ViewMode.MAP)} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'MAP' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>Map</button>
                            <button onClick={() => setViewMode(ViewMode.LIST)} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'LIST' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>List View</button>
                        </div>
                     </div>
                     {viewMode === ViewMode.MAP ? (
                         <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden h-[600px] relative">
                              {dashboardType === 'INVENTORY' ? <InventoryMap isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} /> : <SalesMap onSelectCommunity={handleSelectCommunity} />}
                         </div>
                     ) : (
                         <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col min-h-[600px]">
                             <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                                  <div className="flex items-center gap-2">
                                      <span className={`w-2.5 h-2.5 rounded-full ${dashboardType === 'INVENTORY' ? 'bg-emerald-500' : 'bg-[#ccff00]'}`}></span>
                                      <span className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">Regional Data Segments</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                      <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none"><option value="All">All Types</option><option value="Single Family">Single Family</option><option value="Townhouse">Townhouse</option><option value="Duplex">Duplex</option><option value="Estate">Estate</option></select>
                                  </div>
                             </div>
                             <div className="flex-1 overflow-y-auto p-8 space-y-12 bg-white dark:bg-slate-900">
                                  {Object.entries(groupedListItems).map(([region, communities]) => (
                                      <div key={region} className="space-y-6">
                                          <div className="flex items-center gap-4 px-2">
                                              <h3 className="text-sm font-black uppercase tracking-[0.3em] text-slate-900 dark:text-white border-b-2 border-slate-100 dark:border-slate-800 pb-2 flex-grow">{region}</h3>
                                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">{(communities as any[]).length} Nodes</span>
                                          </div>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                              {(communities as any[]).map((c) => (
                                                  <div key={c.id} className="p-6 rounded-[1.5rem] bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700 hover:border-brand-primary cursor-pointer transition-all flex justify-between items-center group shadow-sm hover:shadow-lg" onClick={() => handleSelectCommunity(c)}>
                                                      <div>
                                                          <h4 className="font-bold text-xl text-slate-900 dark:text-white group-hover:text-brand-primary font-serif">{c.name}</h4>
                                                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{c.type}</p>
                                                      </div>
                                                      <div className="text-right">
                                                          <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">{dashboardType === 'INVENTORY' ? 'Available' : 'Sold Cluster'}</p>
                                                          <p className={`font-black text-2xl ${dashboardType === 'INVENTORY' ? 'text-emerald-600' : 'text-slate-900 dark:text-white'}`}>{c.count}</p>
                                                      </div>
                                                  </div>
                                              ))}
                                          </div>
                                      </div>
                                  ))}
                             </div>
                         </div>
                     )}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

const App: React.FC = () => <ConfigProvider><Dashboard /></ConfigProvider>;
export default App;
