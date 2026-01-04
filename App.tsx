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
import { ViewMode, Community, User, InventoryItem, SalesItem } from './types';
import { COMMUNITIES, AGENT_DATA } from './constants';


const Dashboard: React.FC = () => {
  const { config, updateConfig } = useConfig();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [currentView, setCurrentView] = useState<'LANDING' | 'DASHBOARD'>('LANDING');
  const [dashboardType, setDashboardType] = useState<'INVENTORY' | 'ANALYTICS'>('INVENTORY');
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [filterType, setFilterType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('name');


  const [inventoryData, setInventoryData] = useState<Record<string, InventoryItem[]>>({});
  const [salesData, setSalesData] = useState<Record<string, InventoryItem[]>>({});
  
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);


    type CountUpProps = {
      value: number;
      duration?: number; // ms
      formatter?: (v: number) => string;
    };

    const CountUp = ({
      value,
      duration = 900,
      formatter = (v) => Math.round(v).toString(),
    }: CountUpProps) => {
      const [display, setDisplay] = useState(0);

      useEffect(() => {
        let start = 0;
        const startTime = performance.now();

        const animate = (now: number) => {
          const progress = Math.min((now - startTime) / duration, 1);
          const current = start + (value - start) * progress;
          setDisplay(current);

          if (progress < 1) {
            requestAnimationFrame(animate);
          }
        };

        requestAnimationFrame(animate);
      }, [value, duration]);

      return <>{formatter(display)}</>;
    };

const normalizeInventory = (
  raw: Record<string, any[]>
): Record<string, InventoryItem[]> => {
  const result: Record<string, InventoryItem[]> = {};

  Object.entries(raw).forEach(([community, items]) => {
    result[community] = items.map(r => ({
      id: r.id,
      propertyBuilder: r.propertybuilder ?? null,
      community: r.community,
      address: r.address,

      beds: Number(r.beds),
      baths: Number(r.baths),
      size: Number(r.size),

      model: r.propertybuilder ?? null,
      buildingType: r.buildingtype ?? null,
      floors: r.floors ? Number(r.floors) : null,
      basement: r.basement ?? null,

      separateEntrance: r.separateentrance ?? null,
      landscaped:
        r.landscaped === null
          ? null
          : r.landscaped
          ? 'Yes'
          : 'No',

      garageType: r.separateentrance ? 'Attached' : 'None',
      possession: r.possession ?? null,
      denLevel: r.denlevel ?? null,

      status: r.status,
      listPrice: Number(r.listprice),
      soldPrice: r.soldprice ? Number(r.soldprice) : null
    }));
  });

  return result;
};


useEffect(() => {
  fetch('http://localhost:3001/api/inventory')
    .then(res => res.json())
    .then(data => {
        console.log(data)
      const normalized = normalizeInventory(data);
      console.log('🟢 NORMALIZED INVENTORY:', normalized);
      setInventoryData(normalized);
    })
    .catch(err => console.error(err));
}, []);




  // 2️⃣ ADD JWT-based session restore
  useEffect(() => {
  const token = localStorage.getItem('mozaic_token');
  if (!token) {
    setAuthChecked(true);
    return;
  }

  fetch('http://localhost:3001/api/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
    .then(res => (res.ok ? res.json() : null))
    .then(user => {
      if (user) {
        setCurrentUser(user);
        setCurrentView('LANDING');
      } else {
        localStorage.removeItem('mozaic_token');
        setCurrentUser(null);
      }
      setAuthChecked(true);
    })
    .catch(() => {
      localStorage.removeItem('mozaic_token');
      setCurrentUser(null);
      setAuthChecked(true);
    });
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

  const handleLogout = () => {
      setCurrentUser(null);
      setIsAdminPanelOpen(false);
      setCurrentView('LANDING');
      localStorage.removeItem('mozaic_token'); // ✅ only token
    };

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const filteredCommunities = useMemo(() => {
    let result = COMMUNITIES.map(c => ({
        ...c,
        count: dashboardType === 'INVENTORY' ? (inventoryData[c.id]?.length || 0) : (salesData[c.id]?.length || 0)
    })).filter(c => c.count > 0);

    if (filterType !== 'All') result = result.filter(c => c.type === filterType);
    result.sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : b.count - a.count);
    return result;
  }, [filterType, sortBy, dashboardType, inventoryData, salesData]);

  const handleSelectCommunity = (community: Community, propertyId?: string) => {
    setSelectedCommunity(community);
    setSelectedPropertyId(propertyId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mainStats = useMemo(() => {
      if (dashboardType === 'INVENTORY') {
          return [
              { label: 'Homes Available', val: Object.values(inventoryData).flat().length },
              { label: 'Communities', val: filteredCommunities.length },
              { label: 'Last Updated', val: 2, suffix: ' days ago', static: true, },
              { label: 'Agent Rating', val: 5.0, decimals: 1}
          ];
      } else {
          return [
              { label: 'Sold Properties', val: Object.values(salesData).flat().length },
              { label: 'Avg Sold Price', val: 542, prefix: '$', suffix: 'k' },
              { label: 'Avg DOM', val: 42 },
              { label: 'List/Sold Ratio', val: 99.2, suffix: '%', decimals: 1 }
          ];
      }
  }, [dashboardType, inventoryData, salesData, filteredCommunities]);

    if (!authChecked) {
      return (
        <div className="h-screen flex items-center justify-center">
          Loading…
        </div>
      );
    }

  if (!currentUser) return <div className={isDarkMode ? 'dark' : ''}>
      <AdminLogin
          isOpen={true}
          onClose={() => {}}
          onLogin={u => {
            setCurrentUser(u);
            setCurrentView('LANDING');
          }}
        />
    </div>;
  if (isAdminPanelOpen) return <AdminPanel user={currentUser}  onUpdateUser={u => { setCurrentUser(u) }} onExit={() => setIsAdminPanelOpen(false)} />;
  if (currentView === 'LANDING') return <div className={isDarkMode ? 'dark' : ''}><Header isDarkMode={isDarkMode} toggleTheme={toggleTheme} user={currentUser} onAdminClick={() => setIsAdminPanelOpen(true)} onLogout={handleLogout} showNav={false} />
      <LandingPage user={currentUser} onSelectDashboard={type => { setDashboardType(type); setCurrentView('DASHBOARD'); }} />
  </div>;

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
            dashboardType === 'INVENTORY' ?
                <InventoryDetail
                    community={selectedCommunity}
                    onBack={() => setSelectedCommunity(null)}
                    inventoryData={inventoryData[selectedCommunity.id] || []}
                    initialExpandedPropertyId={selectedPropertyId} /> :
                <SalesDetail community={selectedCommunity}
                     onBack={() => setSelectedCommunity(null)}
                     salesData={salesData[selectedCommunity.id] || []} />
          ) : (
            <>
              {/* Specialized Hero Content */}
              <div className="relative overflow-hidden bg-slate-950 text-white rounded-b-[3rem] shadow-2xl mb-8">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className={`absolute top-[-20%] left-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-brand-primary' : 'bg-[#ccff00]'} opacity-10 rounded-full blur-[100px] animate-pulse-slow`}></div>
                  <div className={`absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-brand-accent' : 'bg-emerald-500'} opacity-10 rounded-full blur-[100px] animate-pulse-slow delay-100`}></div>

                </div>


  <div className="relative max-w-[1400px] mx-auto px-6 py-20 lg:py-28 flex flex-col items-center text-center z-10">

  <h1 className="text-5xl md:text-7xl font-bold font-serif tracking-tight leading-[1.1] mb-6">
    {dashboardType === 'INVENTORY' ? (
      <>
        Discover{" "}
        <span className="text-transparent bg-clip-text bg-brand-gradient">
          Real Estate Simplified
        </span>
        <br />
        Right at Your Fingertips
      </>
    ) : (
      <>
        Real{" "}
        <span className="text-[#ccff00]">
          Estate Intelligence,
        </span>
        <br />
        That Turns Data Into Clarity.
      </>
    )}
  </h1>

  <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed">
    {dashboardType === 'INVENTORY'
      ? config.heroSubtitle ||
        "Explore curated new construction inventory. Compare floor plans, analyze availability, and book private tours with confidence."
      : "Professional visibility into historical and real-time sold property data. Analyze trends, regional performance, and market velocity."}
  </p>

<div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-12 mt-8 border-t border-white/10 pt-12 w-full max-w-4xl">
  {mainStats.map((s, i) => (
    <div key={i}>
      <p className="text-3xl font-bold font-serif text-white">
        {s.static ? (
          <>
            {s.val}
            {s.suffix}
          </>
        ) : (
          <>
            {s.prefix}
            <CountUp
              value={s.val}
              formatter={(v) =>
                s.decimals ? v.toFixed(s.decimals) : Math.round(v).toString()
              }
            />
            {s.suffix}
          </>
        )}
      </p>

      <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mt-1">
        {s.label}
      </p>
    </div>
  ))}
</div>

  <div className="w-full max-w-xl bg-white/5 backdrop-blur-md border border-white/10 p-2 rounded-2xl flex items-center gap-2 shadow-2xl mt-14">
    <div className="flex-1 px-4 flex items-center gap-3">
      <svg
        className="w-6 h-6 text-slate-400"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>

      <input
        type="text"
        placeholder={
          dashboardType === 'INVENTORY'
            ? "Search communities, models, or builders..."
            : "Search historical sold records..."
        }
        className="w-full bg-transparent border-none outline-none text-white placeholder-slate-500 h-10"
        onClick={() => setViewMode(ViewMode.SEARCH)}
      />
    </div>

    <button
      onClick={() => setViewMode(ViewMode.SEARCH)}
      className={`${
        dashboardType === 'INVENTORY'
          ? 'bg-white text-slate-950'
          : 'bg-[#ccff00] text-slate-950'
      } px-8 py-3 rounded-xl font-bold hover:opacity-90 transition-all`}
    >
      Explore
    </button>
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
                              {dashboardType === 'INVENTORY' ? <InventoryMap isDarkMode={isDarkMode} onSelectCommunity={handleSelectCommunity} /> : <SalesMap onSelectCommunity={handleSelectCommunity} />}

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
                                              <p className="font-black text-xl text-slate-900 dark:text-white">{c.count}</p>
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