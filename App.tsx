import React, { useState, useMemo, useEffect } from 'react';
import { ConfigProvider, useConfig } from './contexts/ConfigContext';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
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
import { ViewMode, Community, User, InventoryItem, SalesItem } from './types';
import { COMMUNITIES, AGENT_DATA, INVENTORY_DATA, SALES_DATA } from './constants';

const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', professionalRole: 'Broker', brokerageName: 'Mozaic Realty Group', title: 'Broker, Team Lead', location: 'Edmonton, AB' },
    { id: '2', username: 'apex_admin', password: 'password', role: 'Builder/Client', partnerId: '1', name: 'David Miller', email: 'david@apexhomes.com', status: 'Active', lastActive: '12 mins ago', phone: '587-555-0102', company: 'Apex Homes', professionalRole: 'Builder / Developer', title: 'Sales Manager', location: 'Calgary, AB' },
    { id: '3', username: 'apex_sarah', password: 'password', role: 'Agent', partnerId: '1', name: 'Sarah Jenkins', email: 'sarah@apexhomes.com', status: 'Active', lastActive: '4 hours ago', phone: '587-555-0103', company: 'Apex Homes', professionalRole: 'Agent', licenseNumber: 'R123456', title: 'Sales Associate', location: 'Edmonton, AB' },
];

const Dashboard: React.FC = () => {
  const { config, updateConfig } = useConfig();
  
  // --- Data State ---
  const [users, setUsers] = useState<User[]>(() => {
      const savedUsers = localStorage.getItem('mozaic_users');
      return savedUsers ? JSON.parse(savedUsers) : INITIAL_USERS;
  });
  const [inventoryRecords, setInventoryRecords] = useState<Record<string, InventoryItem[]>>(INVENTORY_DATA);
  const [salesRecords, setSalesRecords] = useState<Record<string, SalesItem[]>>(SALES_DATA);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<'LANDING' | 'DASHBOARD'>('LANDING');
  const [dashboardType, setDashboardType] = useState<'INVENTORY' | 'SALES'>('INVENTORY');
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [filterType, setFilterType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('name');
  
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  // --- Dynamic Communities Calculation ---
  const communities = useMemo(() => {
    return COMMUNITIES.map(c => {
        const inventory = inventoryRecords[c.id] || [];
        const sales = salesRecords[c.id] || [];
        const avgPriceValue = sales.length 
          ? Math.round(sales.reduce((sum, item) => sum + (parseInt(item.soldPrice.replace(/[^0-9]/g, '')) || 0), 0) / sales.length)
          : 0;

        return {
          ...c,
          inventoryCount: inventory.length,
          soldCount: sales.length,
          avgSoldPrice: avgPriceValue ? `$${(avgPriceValue / 1000).toFixed(0)}k` : 'N/A'
        };
    });
  }, [inventoryRecords, salesRecords]);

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
  }, [currentUser]);

  const handleLogout = () => { setCurrentUser(null); setIsAdminPanelOpen(false); setCurrentView('LANDING'); localStorage.removeItem('mozaic_user'); };
  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const filteredCommunities = useMemo(() => {
    let result = communities.map(c => ({
        ...c,
        count: dashboardType === 'INVENTORY' ? c.inventoryCount : c.soldCount
    })).filter(c => c.count > 0);

    if (filterType !== 'All') result = result.filter(c => c.type === filterType);
    result.sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : b.count - a.count);
    return result;
  }, [filterType, sortBy, dashboardType, communities]);

  const handleSelectCommunity = (community: Community, propertyId?: string) => {
    setSelectedCommunity(community);
    setSelectedPropertyId(propertyId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- Bulk Data Upload Handlers ---
  const handleBulkUpload = (type: 'INVENTORY' | 'SALES', flatData: any[]) => {
      const grouped: any = {};
      
      flatData.forEach((item, idx) => {
          // Find matching community ID from names or use a fallback
          const commName = item.Community || item.community || '';
          const matchedComm = COMMUNITIES.find(c => c.name.toLowerCase() === commName.toLowerCase());
          const targetId = matchedComm ? matchedComm.id : 'cherot'; // Default to first if unknown

          if (!grouped[targetId]) grouped[targetId] = [];
          
          if (type === 'INVENTORY') {
              grouped[targetId].push({
                  id: `up-${type}-${idx}`,
                  status: item.Status || item.status || 'Available',
                  address: item.Address || item.address || 'Unknown Address',
                  model: item.Model || item.model || 'Unknown',
                  price: item.Price || item.price || '$0',
                  sqft: parseInt(item.SqFt || item.sqft) || 0,
                  bed: parseInt(item.Bed || item.bed) || 0,
                  bath: parseInt(item.Bath || item.bath) || 0,
                  type: item.Type || item.type || 'Single Family',
                  garageType: item.Garage || item.garageType || 'Double Attached',
                  possession: item.Possession || item.possession || 'TBD',
                  landscaped: item.Landscaped || 'Yes',
                  sideEntry: item.SideEntry || 'No',
                  interior: item.Interior || 'Standard',
                  blockLot: item.BlockLot || item.blockLot || '0-0'
              });
          } else {
              grouped[targetId].push({
                  id: `up-${type}-${idx}`,
                  address: item.Address || item.address || 'Unknown Address',
                  community: commName,
                  soldPrice: item.SoldPrice || item.soldPrice || '$0',
                  listPrice: item.ListPrice || item.listPrice || '$0',
                  dom: parseInt(item.DOM || item.dom) || 0,
                  beds: parseInt(item.Beds || item.beds) || 0,
                  baths: item.Baths || item.baths || '2',
                  sqft: parseInt(item.SqFt || item.sqft) || 0,
                  buildingType: item.Type || item.buildingType || 'Detached',
                  style: item.Style || '2 Storey',
                  basement: item.Basement || 'Unfinished'
              });
          }
      });

      if (type === 'INVENTORY') setInventoryRecords(grouped);
      else setSalesRecords(grouped);
  };

  const mainStats = useMemo(() => {
      const totalInventory = Object.values(inventoryRecords).flat().length;
      const totalSold = Object.values(salesRecords).flat().length;

      if (dashboardType === 'INVENTORY') {
          return [
              { label: 'Homes Available', val: totalInventory.toString() },
              { label: 'Communities', val: communities.filter(c => c.inventoryCount > 0).length.toString() },
              { label: 'Live Updates', val: '24/7' },
              { label: 'Agent Rating', val: '5.0' }
          ];
      } else {
          return [
              { label: 'Properties Sold', val: totalSold.toString() },
              { label: 'Avg Sold Price', val: `$${(Object.values(salesRecords).flat().reduce((acc, s) => acc + (parseInt(s.soldPrice.replace(/\D/g, '')) || 0), 0) / (totalSold || 1) / 1000).toFixed(0)}k` },
              { label: 'Avg Days On Mkt', val: '42' },
              { label: 'List/Sold Ratio', val: '99.2%' }
          ];
      }
  }, [dashboardType, inventoryRecords, salesRecords, communities]);

  if (!currentUser) return <div className={isDarkMode ? 'dark' : ''}><AdminLogin isOpen={true} users={users} onClose={() => {}} onLogin={u => { setCurrentUser(u); setCurrentView('LANDING'); localStorage.setItem('mozaic_user', JSON.stringify(u)); }} /></div>;
  
  if (isAdminPanelOpen) return (
    <AdminPanel 
        user={currentUser} users={users} setUsers={setUsers} 
        onUpdateUser={u => { setCurrentUser(u); localStorage.setItem('mozaic_user', JSON.stringify(u)); }} 
        onExit={() => setIsAdminPanelOpen(false)} 
        onUploadData={handleBulkUpload}
    />
  );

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
            dashboardType === 'INVENTORY' ? <SearchFilterView isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} communities={communities} inventoryRecords={inventoryRecords} /> : <SalesSearchFilterView onSelectCommunity={handleSelectCommunity} communities={communities} salesRecords={salesRecords} />
          ) : selectedCommunity ? (
            dashboardType === 'INVENTORY' ? <InventoryDetail community={selectedCommunity} onBack={() => setSelectedCommunity(null)} inventoryData={inventoryRecords[selectedCommunity.id] || []} initialExpandedPropertyId={selectedPropertyId} /> : <SalesDetail community={selectedCommunity} onBack={() => setSelectedCommunity(null)} salesData={salesRecords[selectedCommunity.id] || []} />
          ) : (
            <>
              <div className="relative overflow-hidden bg-slate-950 text-white rounded-b-[3rem] shadow-2xl mb-8">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className={`absolute top-[-20%] left-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-brand-primary' : 'bg-[#ccff00]'} opacity-10 rounded-full blur-[100px] animate-pulse-slow`}></div>
                  <div className={`absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-brand-accent' : 'bg-emerald-500'} opacity-10 rounded-full blur-[100px] animate-pulse-slow delay-100`}></div>
                </div>
                <div className="relative max-w-[1400px] mx-auto px-6 py-20 lg:py-28 flex flex-col items-center text-center z-10">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm mb-8">
                      <span className={`w-2 h-2 rounded-full ${dashboardType === 'INVENTORY' ? 'bg-emerald-500' : 'bg-[#ccff00]'} animate-pulse`}></span>
                      <span className="text-xs font-bold uppercase tracking-widest text-slate-300">
                          {dashboardType === 'INVENTORY' ? 'New Communities Live' : 'Market Intelligence Dashboard'}
                      </span>
                  </div>
                  
                  <h1 className="text-5xl md:text-7xl font-bold font-serif tracking-tight leading-[1.1] mb-6">
                    {dashboardType === 'INVENTORY' ? (
                        <>Discover <span className="text-transparent bg-clip-text bg-brand-gradient">Modern Living</span><br />with {config.companyName}</>
                    ) : (
                        <>Mozaic <span className="text-[#ccff00]">Market Insights</span><br />Sales Performance Snapshot</>
                    )}
                  </h1>

                  <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed">
                    {dashboardType === 'INVENTORY' 
                        ? config.heroSubtitle || "Exclusive access to the finest new construction homes. Browse inventory, view floor plans, and book your private tour today."
                        : "Professional visibility into historical and real-time sold property data. Analyze trends, regional performance, and market velocity."}
                  </p>
                  
                  <div className="w-full max-w-xl bg-white/5 backdrop-blur-md border border-white/10 p-2 rounded-2xl flex items-center gap-2 shadow-2xl">
                      <div className="flex-1 px-4 flex items-center gap-3">
                          <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                          <input type="text" placeholder={dashboardType === 'INVENTORY' ? "Search communities, models..." : "Search historical sold records..."} className="w-full bg-transparent border-none outline-none text-white placeholder-slate-500 h-10" onClick={() => setViewMode(ViewMode.SEARCH)} />
                      </div>
                      <button onClick={() => setViewMode(ViewMode.SEARCH)} className={`${dashboardType === 'INVENTORY' ? 'bg-white text-slate-950' : 'bg-[#ccff00] text-slate-950'} px-8 py-3 rounded-xl font-bold hover:opacity-90 transition-all`}>Search</button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-12 mt-16 border-t border-white/10 pt-12 w-full max-w-4xl">
                      {mainStats.map((s, i) => (
                          <div key={i}>
                              <p className="text-3xl font-bold font-serif text-white">{s.val}</p>
                              <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mt-1">{s.label}</p>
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
                        <div className="px-4"><h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">{dashboardType === 'INVENTORY' ? 'Active Inventory' : 'Sales Snapshot'}</h2></div>
                        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                            <button onClick={() => setViewMode(ViewMode.MAP)} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'MAP' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>Map</button>
                            <button onClick={() => setViewMode(ViewMode.LIST)} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'LIST' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>List</button>
                        </div>
                     </div>
                     {viewMode === ViewMode.MAP ? (
                         <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden h-[600px] relative">
                              {dashboardType === 'INVENTORY' ? <InventoryMap isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} communities={communities} /> : <SalesMap onSelectCommunity={handleSelectCommunity} communities={communities} />}
                         </div>
                     ) : (
                         <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col min-h-[600px]">
                             <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center gap-4">
                                  <span className="bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-400 text-xs font-bold px-3 py-1 rounded-full">{filteredCommunities.length} Communities</span>
                                  <div className="flex items-center gap-3">
                                      <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none"><option value="All">All Types</option><option value="Single Family">Single Family</option><option value="Townhouse">Townhouse</option><option value="Duplex">Duplex</option><option value="Estate">Estate</option></select>
                                      <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold outline-none"><option value="name">Name</option><option value="count">Volume</option></select>
                                  </div>
                             </div>
                             <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 dark:bg-slate-900/50">
                                  {filteredCommunities.map((c, idx) => (
                                      <div key={c.id} className="p-5 mb-4 rounded-2xl bg-white dark:bg-slate-800 border hover:border-emerald-500 cursor-pointer transition-all flex justify-between items-center group" onClick={() => handleSelectCommunity(c)}>
                                          <div><h4 className="font-bold text-lg">{c.name}</h4><p className="text-xs text-slate-500">{c.type}</p></div>
                                          <div className="text-right">
                                              <p className="text-[10px] font-bold uppercase text-slate-400">{dashboardType === 'INVENTORY' ? 'Available Units' : 'Total Sold'}</p>
                                              <p className="font-black text-xl text-slate-900 dark:text-white">{dashboardType === 'INVENTORY' ? c.inventoryCount : c.soldCount}</p>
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