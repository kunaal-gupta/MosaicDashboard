import { useAnonymousUsage } from "./components/api/useAnonymousUsage";
import {canAccessInviteModule, type InviteModule} from './backend/shared/invitePermissions';
import { trackClientView } from './components/api/clientActivity';
import { ModelsCatalogue } from './components/ModelsCatalogue';
import React, {useState, useMemo, useEffect, useRef, useCallback} from 'react';
import { ConfigProvider, useConfig } from './contexts/ConfigContext';
import { InvalidUrl } from './components/InvalidUrl';
import { Header } from './components/Header';
import { PropertySearchBar, propertyMatchesQuery } from './components/PropertySearchBar';
import { AgentCard } from './components/AgentCard';
import { InventoryMap } from './components/InventoryMap';
import { CommunityInsights } from './components/CommunityInsights';
import { InventoryDetail } from './components/InventoryDetail';
import { SearchFilterView } from './components/SearchFilterView';
import { LegalFooter } from './components/LegalFooter';
import AdminPanel from './components/AdminPanel';
import { AdminLogin } from './components/AdminLogin';
import { LandingPage } from './components/LandingPage';
import { SalesMap } from './components/SalesMap';
import { SalesDetail } from './components/SalesDetail';
import { SalesSearchFilterView } from './components/SalesSearchFilterView';
import { InviteAcceptancePage } from './components/InviteAcceptancePage';
import { ViewMode, Community, User, InventoryItem, SalesItem } from './types';
import { useFavorites } from './components/api/useFavorites';
import { FavoritesView, MyPropertyRecord } from './components/FavoritesView';
import { AGENT_DATA, COMMUNITIES, getCommunityClusterName } from './constants';
import { useInventoryData } from "./components/api/useData";
import { usePropertyNotes } from './components/api/usePropertyNotes';
import { useHotlist } from './components/api/useHotlist';
import { AnnouncementCenter } from './components/AnnouncementCenter';

const getSeasonStartDate = (value: string): Date | null => {
  const match = value.match(/\b(spring|summer|fall|autumn|winter)\s+(20\d{2})\b/i);
  if (!match) return null;

  const year = Number(match[2]);
  const monthBySeason: Record<string, number> = {
    spring: 2,
    summer: 5,
    fall: 8,
    autumn: 8,
    winter: 11,
  };
  return new Date(year, monthBySeason[match[1].toLowerCase()], 1);
};

const isRohitQuickPossession = (possession?: string | null, referenceDate = new Date()): boolean => {
  const value = possession?.trim();
  if (/^Quick Possession: Stage (?:1[5-9]|20)$/i.test(value || '')) return true;
  if (!value) return false;

  const normalized = value.toLowerCase();

  // Some Rohit/BuildBase records provide the quick-possession group label as
  // the possession value instead of a specific date.
  if (/quick\s+possessions?[^a-z0-9]+homes?\s+ready\s+immediately\s+or\s+within\s+6\s+months/.test(normalized)) {
    return true;
  }

  if (/(?:<|less than|under)\s*6\s*(?:mo|mos|month|months)\b/.test(normalized)) {
    return true;
  }

  // A stated timeline takes precedence over words such as "ready". This keeps
  // values like "ready in 6-12 months" out of the quick-possession list.
  const relativeMonths = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:mo|mos|month|months)\b/);
  if (relativeMonths) {
    const latestMonth = Number(relativeMonths[2] || relativeMonths[1]);
    return latestMonth <= 6;
  }

  const relativeWeeks = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:wk|wks|week|weeks)\b/);
  if (relativeWeeks) {
    const latestWeek = Number(relativeWeeks[2] || relativeWeeks[1]);
    return latestWeek <= 26;
  }

  if (normalized === 'ready' || /\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|now)\b/.test(normalized)) {
    return true;
  }

  const seasonalDate = getSeasonStartDate(value);
  const possessionDate = seasonalDate ?? new Date(value);
  if (Number.isNaN(possessionDate.getTime())) return false;

  const sixMonthsFromReference = new Date(referenceDate);
  sixMonthsFromReference.setMonth(sixMonthsFromReference.getMonth() + 6);
  // A past possession date describes a home that should already be ready, so
  // it remains part of the quick-possession inventory.
  return possessionDate <= sixMonthsFromReference;
};

const isPossessionWithin90Days = (possession?: string | null, referenceDate = new Date()): boolean => {
  const value = possession?.trim();
  if (/^Quick Possession: Stage (?:1[5-9]|20)$/i.test(value || '')) return true;
  if (!value) return false;

  const normalized = value.toLowerCase();
  const relativeDays = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:day|days)\b/);
  if (relativeDays) return Number(relativeDays[2] || relativeDays[1]) <= 90;

  const relativeWeeks = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:wk|wks|week|weeks)\b/);
  if (relativeWeeks) return Number(relativeWeeks[2] || relativeWeeks[1]) * 7 <= 90;

  const relativeMonths = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(?:mo|mos|month|months)\b/);
  if (relativeMonths) return Number(relativeMonths[2] || relativeMonths[1]) * 30 <= 90;

  if (/\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|ready\s+now)\b/.test(normalized)) return true;

  const possessionDate = getSeasonStartDate(value) ?? new Date(value);
  if (Number.isNaN(possessionDate.getTime())) return false;
  return possessionDate.getTime() <= referenceDate.getTime() + 90 * 24 * 60 * 60 * 1000;
};

const isQuickPossession = (
  possession?: string | null,
  propertyBuilder?: string | null,
  referenceDate = new Date()
): boolean => String(propertyBuilder ?? '').trim().toLowerCase().includes('rohit')
  ? isRohitQuickPossession(possession, referenceDate)
  : isPossessionWithin90Days(possession, referenceDate);

const Dashboard: React.FC = () => {

  const { config, updateConfig } = useConfig();
  const wrapInDesktopScale = (content: React.ReactNode) => (
    <div className="desktop-zoom-shell">{content}</div>
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [navigationMode, setNavigationMode] = useState<'HOME' | 'SEARCH' | 'FAVORITES' | 'QUICK_POSSESSION' | 'PRICE_DROPS' | 'HOTLIST' | 'MODELS'>('HOME');
  const [dashboardType, setDashboardType] = useState<'INVENTORY' | 'ANALYTICS'>('INVENTORY');
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.MAP);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => localStorage.getItem('mozaic_theme_guest') === 'dark');
  const themeStorageKey = currentUser ? `mozaic_theme_${currentUser.id}` : 'mozaic_theme_guest';
  const [filterType, setFilterType] = useState<string>('All');
  const [sortBy, setSortBy] = useState<string>('name');
  
  const [selectedCommunity, setSelectedCommunity] = useState<Community | null>(null);
  const [selectedClusterName, setSelectedClusterName] = useState<string | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | undefined>(undefined);
  const [searchDetailInventoryData, setSearchDetailInventoryData] = useState<InventoryItem[] | null>(null);
  const [searchDetailSalesData, setSearchDetailSalesData] = useState<SalesItem[] | null>(null);
  const [matchedResultsQuery, setMatchedResultsQuery] = useState('');
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const { favorites, favoriteKeySet, toggleFavorite } = useFavorites();
  const { hotlistKeySet: hotlistPropertyIdSet, toggleHotlist: toggleHotlistProperty } = useHotlist();
  const { notesByPropertyId, notePropertyIdSet, addNote, updateNote, deleteNote } = usePropertyNotes();
  const authToken = currentUser ? localStorage.getItem('mozaic_token') : null;
  const { analyticsData, inventoryData, communitiesWithInventory, communitiesWithAnalytics, inventoryLoading, inventoryError, analyticsLoading, analyticsError } = useInventoryData(authToken);
  type AppRoute = { page: 'NOT_FOUND' | 'LANDING' | 'DASHBOARD' | 'SEARCH' | 'FAVORITES' | 'QUICK_POSSESSION' | 'PRICE_DROPS' | 'HOTLIST' | 'SHARED_HOTLIST' | 'MODELS' | 'ACTIVE_HOMES' | 'SOLD_HOMES' | 'ADMIN' | 'INVITE'; dashboardType?: 'INVENTORY' | 'ANALYTICS'; token?: string; community?: string; communityProfile?: boolean; propertyId?: string; view?: 'list' | 'tiles' | 'map'; adminSection?: string; model?: string; query?: string };

  const parseRoute = useCallback((): AppRoute => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const params = new URLSearchParams(window.location.search);
    const requestedView = params.get('view');
    const view = requestedView === 'list' || requestedView === 'tiles' || requestedView === 'map' ? requestedView : undefined;
    if (requestedView && !view) return {page:'NOT_FOUND'};
    if (['property','community','model'].some(key=>params.has(key)&&!params.get(key)?.trim())) return {page:'NOT_FOUND'};
    if (params.has('profile')&&!['0','1'].includes(params.get('profile')!))return {page:'NOT_FOUND'};
    const collectionDetail = { propertyId: params.get('property') || undefined, view };
    const invite = params.get('invite');

    if ((invite && path === '/') || path === '/invite') {
      const token=invite || params.get('token');return token?{page:'INVITE',token}:{page:'NOT_FOUND'};
    }
    if(path==='/admin'||path.startsWith('/admin/')){
      const parts=path.split('/');const section=parts[2];
      const sections=['overview','client-inquiries','my-clients','nhe-floor-plans','visual-style','profile','site-content','announcements','inquiries','inquiry-emails','users-roles','invite-center','agencies','data-manager','floor-plans','construction-stages','buildbase','nhe-api','community-schools','my-settings'];
      return parts.length>3||(section&&!sections.includes(section))?{page:'NOT_FOUND'}:{page:'ADMIN',adminSection:section};
    }
    if (path === '/my-properties') return { page: 'FAVORITES' };
    if (path === '/quick-possession') return { page: 'QUICK_POSSESSION', dashboardType: 'INVENTORY', ...collectionDetail };
    if (path === '/price-drops') return { page: 'PRICE_DROPS', dashboardType: 'INVENTORY', ...collectionDetail };
    if (path === '/models') return { page: 'MODELS', dashboardType: 'INVENTORY', model: params.get('model') || undefined };
    if (path === '/hotlist') return { page: 'HOTLIST', dashboardType: 'INVENTORY', ...collectionDetail };
    if (/^\/shared-hotlist\/[^/]+$/.test(path)) return { page: 'SHARED_HOTLIST', dashboardType: 'INVENTORY', token: path.split('/')[2] || undefined };
    if (path === '/view-active-homes') return { page: 'ACTIVE_HOMES', dashboardType: 'INVENTORY' };
    if (path === '/view-sold-homes') return { page: 'SOLD_HOMES', dashboardType: 'ANALYTICS' };
    if (path === '/search' && params.has('dashboard') && !['inventory','analytics'].includes(params.get('dashboard')!)) return {page:'NOT_FOUND'};
    if (path === '/search') {
      return {
        page: 'SEARCH',
        dashboardType: params.get('dashboard') === 'analytics' ? 'ANALYTICS' : 'INVENTORY',
      };
    }
    if (path === '/analytics') return { communityProfile: params.get('profile') === '1', page: 'DASHBOARD', dashboardType: 'ANALYTICS', community: params.get('community') || undefined, propertyId: params.get('property') || undefined, query: params.get('q') || undefined, view };
    if (path === '/inventory') return { communityProfile: params.get('profile') === '1', page: 'DASHBOARD', dashboardType: 'INVENTORY', community: params.get('community') || undefined, propertyId: params.get('property') || undefined, query: params.get('q') || undefined, view };

    return { page: path === '/' ? 'LANDING' : 'NOT_FOUND' };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const sendHeartbeat = () => {
      const token = localStorage.getItem('mozaic_token');
      if (!token || document.visibilityState === 'hidden') return;
      fetch('/api/auth/heartbeat', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    };
    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 60_000);
    document.addEventListener('visibilitychange', sendHeartbeat);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sendHeartbeat);
    };
  }, [currentUser]);

  const [route, setRoute] = useState<AppRoute>(() => parseRoute());
  useAnonymousUsage({ready:authChecked && (Boolean(currentUser) || (route.dashboardType!=='ANALYTICS' && (!route.propertyId || (!inventoryLoading && !inventoryError)))),user:currentUser,view:{page:route.page,community:route.community,propertyId:route.propertyId && Object.values(inventoryData).some(rows=>rows.some(row=>row.id===route.propertyId)) ? route.propertyId : undefined,model:route.model,searchText:route.query}});
  const [modelCount,setModelCount]=useState<number|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/models/count',{signal:controller.signal,cache:'no-store'}).then(async response=>{
      if(!response.ok)return;
      const data=await response.json();
      if(Number.isInteger(data.count)&&data.count>=0)setModelCount(data.count);
    }).catch(()=>{});
    return ()=>controller.abort();
  },[route.page]);
  const [sharedHotlist, setSharedHotlist] = useState<{ propertyIds: Set<string>; ownerId?: string; loading: boolean; error?: string }>({ propertyIds: new Set(), loading: false });
  const [authPrompt, setAuthPrompt] = useState<{ returnPath?: string } | null>(null);

  const navigateTo = useCallback((path: string, options?: { replace?: boolean }) => {
    const nextUrl = new URL(path, window.location.origin);
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    if (`${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}` !== currentUrl) {
      window.history[options?.replace ? 'replaceState' : 'pushState']({}, '', nextUrl);
    }

    setRoute(parseRoute());
  }, [parseRoute]);

  useEffect(() => {
    if (route.page !== 'SHARED_HOTLIST' || !route.token) return;
    setSharedHotlist({ propertyIds: new Set(), loading: true });
    fetch(`/api/hotlist/shared/${encodeURIComponent(route.token)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('This shared hotlist is unavailable or has been replaced.');
        return response.json();
      })
      .then((data) => {
        const owner = data.owner || {};
        updateConfig({ agent: {
          name: owner.name || 'Real Estate Professional', title: owner.title || 'Real Estate Professional',
          company: owner.company || '', location: owner.location || '', phone: owner.phone || '', email: owner.email || '',
          imageUrl: owner.imageUrl || AGENT_DATA.imageUrl, companyBanner: owner.companyBanner || AGENT_DATA.companyBanner || '',
          licenseNumber: owner.licenseNumber || ''
        }});
        setSharedHotlist({
          propertyIds: new Set((data.properties || []).map((item: { propertyId: string }) => item.propertyId)),
          ownerId: owner.userId,
          loading: false,
        });
      })
      .catch((error) => setSharedHotlist({ propertyIds: new Set(), loading: false, error: error.message }));
  }, [route.page, route.token]);


  const buildDashboardPath = useCallback((type: 'INVENTORY' | 'ANALYTICS', community?: string, propertyId?: string, view?: 'list' | 'tiles' | 'map', preserveFilters = false) => {
    const params = new URLSearchParams();
    if (preserveFilters && typeof window !== 'undefined') {
      if (new URLSearchParams(window.location.search).get('profile') === '1') params.set('profile', '1');
      new URLSearchParams(window.location.search).forEach((value, key) => {
        if (key.startsWith('filter.')) params.append(key, value);
      });
    }
    if (community) params.set('community', community);
    if (propertyId) params.set('property', propertyId);
    if (view) params.set('view', view);
    const query = params.toString();
    return `${type === 'ANALYTICS' ? '/analytics' : '/inventory'}${query ? `?${query}` : ''}`;
  }, []);

  const buildSearchPath = useCallback((type: 'INVENTORY' | 'ANALYTICS') => (
    `/search?dashboard=${type === 'ANALYTICS' ? 'analytics' : 'inventory'}`
  ), []);

  const handleAdminSectionChange = useCallback((section: string) => {
    navigateTo(`/admin/${section}`);
  }, [navigateTo]);

  const handleSwitchDashboard = useCallback((type: 'INVENTORY' | 'ANALYTICS') => {
    const currentLayout = route.view || 'tiles';
    const targetPath = navigationMode === 'SEARCH'
      ? buildSearchPath(type)
      : selectedCommunity && !selectedCommunity.id.startsWith('filtered-')
        ? buildDashboardPath(type, selectedCommunity.name, selectedPropertyId, currentLayout)
        : buildDashboardPath(type, undefined, undefined, currentLayout);

    if (type === 'ANALYTICS' && !currentUser) {
      setAuthPrompt({
        returnPath: targetPath,
      });
      return;
    }

    if (type === dashboardType) return;

    navigateTo(targetPath);
  }, [buildDashboardPath, buildSearchPath, currentUser, dashboardType, navigateTo, navigationMode, selectedCommunity, selectedPropertyId, route.view, viewMode]);

  useEffect(() => {
    const handlePopState = () => setRoute(parseRoute());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [parseRoute]);
  console.log('Inventory Data:', inventoryData);
  // console.log('Analytics Data:', analyticsData);
  // console.log('Communities with Inventory:', communitiesWithInventory);


  // console.log('Communities with Analytics:', communitiesWithAnalytics);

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



  // 2️⃣ ADD JWT-based session restore
  useEffect(() => {
  const token = localStorage.getItem('mozaic_token');
  if (!token) {
    setAuthChecked(true);
    return;
  }

  fetch('/api/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
    .then(res => (res.ok ? res.json() : null))
    .then(user => {
      if (user) {
        setCurrentUser(user);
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


    const agentSyncedRef = useRef(false);
    const dashboardContentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      if (!currentUser || agentSyncedRef.current) return;

      agentSyncedRef.current = true;

      updateConfig({
        agent: {
          name: currentUser.name,
          title:
            currentUser.jobTitle,
          company: currentUser.company || "",
          location: currentUser.location || "",
          phone: currentUser.phone || "",
          email: currentUser.email,
          imageUrl: currentUser.profilePhoto
            ? currentUser.profilePhoto.startsWith("http")
              ? currentUser.profilePhoto
              : currentUser.profilePhoto
            : AGENT_DATA.imageUrl,
          companyBanner: currentUser.companyBanner || AGENT_DATA.companyBanner || "",
          licenseNumber: currentUser.licenseNumber || ""
        }
      });
    }, [currentUser]); // ✅ ONLY currentUser


  useEffect(() => {
    const savedTheme = localStorage.getItem(themeStorageKey);

    if (savedTheme === 'dark') {
      setIsDarkMode(true);
      return;
    }

    if (savedTheme === 'light') {
      setIsDarkMode(false);
      return;
    }

    setIsDarkMode(false);
  }, [themeStorageKey]);


  const handleLogout = () => {
      const token = localStorage.getItem('mozaic_token');
      if (token) {
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          keepalive: true,
        }).catch(() => undefined);
      }
      setCurrentUser(null);
      setIsAdminPanelOpen(false);
      localStorage.removeItem('mozaic_token'); // ✅ only token
      navigateTo('/', { replace: true });
    };

  const toggleTheme = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    localStorage.setItem(themeStorageKey, next ? 'dark' : 'light');
  };

const handleSearchByCommunity = () => {
  setNavigationMode('SEARCH');

  // Always open in List View
  setViewMode(ViewMode.LIST);

  // Clear current selection
  setSelectedCommunity(null);
  setSelectedClusterName(null);
  setSearchDetailInventoryData(null);
  setSearchDetailSalesData(null);

  // Scroll to results
  requestAnimationFrame(() => {
    dashboardContentRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  });
};

  const handleSearchByProperty = () => {
    navigateTo(`/search?dashboard=${dashboardType === 'ANALYTICS' ? 'analytics' : 'inventory'}`);
    setNavigationMode('SEARCH');
    setSelectedCommunity(null);
    setSelectedClusterName(null);
    setSearchDetailInventoryData(null);
    setSearchDetailSalesData(null);
    setViewMode(ViewMode.SEARCH);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

    const scopedCommunities = useMemo(() => {
      if (!currentUser?.accessScope?.permissions) {
        return {
          inventory: communitiesWithInventory,
          analytics: communitiesWithAnalytics,
        };
      }

      const perms = currentUser.accessScope.permissions;
      const inventory = perms.inventoryAccess
        ? communitiesWithInventory.filter((community) =>
            perms.inventoryCommunities.length === 0 || perms.inventoryCommunities.includes(community.name)
          )
        : [];

      const analytics = perms.analyticsAccess
        ? communitiesWithAnalytics.filter((community) =>
            perms.analyticsCommunities.length === 0 || perms.analyticsCommunities.includes(community.name)
          )
        : [];

      return { inventory, analytics };
    }, [currentUser, communitiesWithInventory, communitiesWithAnalytics]);

    const filteredCommunities = useMemo(() => {
      let result = dashboardType === 'INVENTORY'
        ? scopedCommunities.inventory
            .filter(c => c.inventoryCount + (c.pendingCount || 0) > 0)
            .map(c => ({ ...c, count: c.inventoryCount + (c.pendingCount || 0) }))
        : scopedCommunities.analytics
            .map(c => ({ ...c, count: c.soldCount, total: c.totalCount }))

        .filter(c => c.count > 0);

      if (filterType !== 'All') {
        result = result.filter(c => c.type === filterType);
      }

      result.sort((a, b) =>
        sortBy === 'name'
          ? a.name.localeCompare(b.name)
          : b.count - a.count
      );

      return result;
    }, [
      scopedCommunities,
      filterType,
      sortBy,
      dashboardType,
      analyticsData
    ]);

    const clusteredListCommunities = useMemo(() => {
      const grouped = new Map<string, (Community & { count: number; total?: number })[]>();

      filteredCommunities.forEach((community) => {
        const clusterName = getCommunityClusterName(community.id);
        if (!grouped.has(clusterName)) grouped.set(clusterName, []);
        grouped.get(clusterName)!.push(community);
      });

      return Array.from(grouped.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([clusterName, members]) => ({
          clusterName,
          members
        }));
    }, [filteredCommunities]);

    const dashboardCommunities = useMemo<(Community & { count: number; total?: number })[]>(() => (
      dashboardType === 'INVENTORY'
        ? scopedCommunities.inventory
            .filter((community) => community.inventoryCount + (community.pendingCount || 0) > 0)
            .map((community) => ({ ...community, count: community.inventoryCount + (community.pendingCount || 0) }))
        : scopedCommunities.analytics
            .filter((community) => community.soldCount > 0)
            .map((community) => ({ ...community, count: community.soldCount, total: community.totalCount }))
    ), [dashboardType, scopedCommunities]);

    const priceDropsInventoryProperties = useMemo<InventoryItem[]>(() => {
      const scope = currentUser?.accessScope?.permissions.inventoryCommunities;
      const allowedCommunities = new Set(communitiesWithInventory.filter(community => !scope?.length || scope.includes(community.name)).map(community=>community.name));

      return Object.values(inventoryData)
        .flat()
        .filter((item) => {
          const listPrice = Number(item.listPrice);
          const previousListPrice = Number(item.previousListPrice);

          return (
            allowedCommunities.has(item.community) &&
            Number.isFinite(listPrice) &&
            Number.isFinite(previousListPrice) &&
            previousListPrice > listPrice
          );
        })
        .sort((a, b) => {
          const aDrop = Number(a.previousListPrice) - Number(a.listPrice);
          const bDrop = Number(b.previousListPrice) - Number(b.listPrice);
          return bDrop - aDrop;
        });
    }, [inventoryData, communitiesWithInventory, currentUser?.accessScope?.permissions.inventoryCommunities]);

    const allInventoryProperties = useMemo<InventoryItem[]>(() => Object.values(inventoryData).flat(), [inventoryData]);

    const quickPossessionInventoryProperties = useMemo<InventoryItem[]>(() => (
      allInventoryProperties.filter((property) => isQuickPossession(property.possession, property.propertyBuilder) && (!currentUser?.accessScope?.permissions.inventoryCommunities?.length || currentUser.accessScope.permissions.inventoryCommunities.includes(property.community)))
    ), [allInventoryProperties, currentUser?.accessScope?.permissions.inventoryCommunities]);

    const hotlistInventoryProperties = useMemo<InventoryItem[]>(() => (
      allInventoryProperties.filter((property) => hotlistPropertyIdSet.has(property.id))
    ), [allInventoryProperties, hotlistPropertyIdSet]);

    const sharedHotlistInventoryProperties = useMemo<InventoryItem[]>(() => (
      allInventoryProperties.filter((property) => sharedHotlist.propertyIds.has(property.id))
    ), [allInventoryProperties, sharedHotlist.propertyIds]);

    const priceDropsCommunity = useMemo<Community>(() => {
      const validPrices = priceDropsInventoryProperties
        .map((property) => Number(property.listPrice || 0))
        .filter((price) => price > 0);

      return {
        id: 'hotlist-price-drops',
        name: 'Price Drops',
        inventoryCount: priceDropsInventoryProperties.filter((property) => property.status === 'Active').length,
        pendingCount: priceDropsInventoryProperties.filter((property) => property.status === 'Pending').length,
        soldCount: 0,
        lat: 0,
        lng: 0,
        minPrice: validPrices.length ? Math.min(...validPrices).toString() : undefined,
        type: 'Single Family'
      };
    }, [priceDropsInventoryProperties]);

    const savedHotlistCommunity = useMemo<Community>(() => ({
      ...priceDropsCommunity,
      id: 'hotlist',
      name: 'Hotlist',
      inventoryCount: hotlistInventoryProperties.filter((property) => property.status === 'Active').length,
      pendingCount: hotlistInventoryProperties.filter((property) => property.status === 'Pending').length,
    }), [hotlistInventoryProperties, priceDropsCommunity]);

    const quickPossessionCommunity = useMemo<Community>(() => ({
      ...priceDropsCommunity,
      id: 'quick-possession',
      name: 'Quick Possession',
      inventoryCount: quickPossessionInventoryProperties.filter((property) => property.status === 'Active').length,
      pendingCount: quickPossessionInventoryProperties.filter((property) => property.status === 'Pending').length,
    }), [priceDropsCommunity, quickPossessionInventoryProperties]);

    const sharedHotlistCommunity = useMemo<Community>(() => ({
      ...savedHotlistCommunity,
      id: 'hotlist',
      name: `${config.agent.name}'s Hotlist`,
      inventoryCount: sharedHotlistInventoryProperties.filter((property) => property.status === 'Active').length,
      pendingCount: sharedHotlistInventoryProperties.filter((property) => property.status === 'Pending').length,
    }), [config.agent.name, savedHotlistCommunity, sharedHotlistInventoryProperties]);

    // The advisor card is recipient-facing content. A valid generated share must
    // have an owner, and that owner must not be the currently signed-in user.
    const isExternalSharedHotlist = route.page === 'SHARED_HOTLIST'
      && Boolean(sharedHotlist.ownerId)
      && sharedHotlist.ownerId !== currentUser?.id;

  useEffect(() => {
    if (!currentUser?.accessScope?.permissions) return;
    const permissions = currentUser.accessScope.permissions;

    if (dashboardType === 'INVENTORY' && !permissions.inventoryAccess && permissions.analyticsAccess) {
      setDashboardType('ANALYTICS');
    }

    if (dashboardType === 'ANALYTICS' && !permissions.analyticsAccess && permissions.inventoryAccess) {
      setDashboardType('INVENTORY');
    }
  }, [currentUser, dashboardType]);

    const selectedClusterCommunityNames = useMemo(() => {
      if (!selectedClusterName) return new Set<string>();

      return new Set(
        COMMUNITIES
          .filter((community) => getCommunityClusterName(community.id) === selectedClusterName)
          .map((community) => community.name)
      );
    }, [selectedClusterName]);

    const selectedClusterProperties = useMemo<(InventoryItem | SalesItem)[]>(() => {
      if (!selectedClusterName || selectedClusterCommunityNames.size === 0) return [];

      const sourceData = dashboardType === 'INVENTORY' ? inventoryData : analyticsData;
      const clusterToken = selectedClusterName.toLowerCase();

      return Object.entries(sourceData)
        .filter(([communityName]) => {
          const key = communityName.toLowerCase();
          return selectedClusterCommunityNames.has(communityName) || key.includes(clusterToken);
        })
        .flatMap(([, properties]) => properties);
    }, [selectedClusterName, selectedClusterCommunityNames, dashboardType, inventoryData, analyticsData]);

    const detailInventoryData = useMemo(() => {
      if (!selectedCommunity) return [];
      if (searchDetailInventoryData) return searchDetailInventoryData;
      return selectedClusterName ? selectedClusterProperties as InventoryItem[] : (inventoryData[selectedCommunity.name] || []);
    }, [selectedCommunity, selectedClusterName, selectedClusterProperties, inventoryData, searchDetailInventoryData]);

  const detailSalesData = useMemo(() => {
      if (!selectedCommunity) return [];
      if (searchDetailSalesData) return searchDetailSalesData;
      return selectedClusterName ? selectedClusterProperties as SalesItem[] : (analyticsData[selectedCommunity.name] || []);
  }, [selectedCommunity, selectedClusterName, selectedClusterProperties, analyticsData, searchDetailSalesData]);

  const inventoryById = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    Object.values(inventoryData).flat().forEach((item) => map.set(item.id, item));
    return map;
  }, [inventoryData]);

  const analyticsById = useMemo(() => {
    const map = new Map<string, SalesItem>();
    Object.values(analyticsData).flat().forEach((item) => map.set(item.id, item));
    return map;
  }, [analyticsData]);


  const myInventoryProperties = useMemo<MyPropertyRecord[]>(() => {
    const favoriteMap = new Map(
      favorites
        .filter((item) => item.dashboardType === 'INVENTORY')
        .map((item) => [item.propertyId, item])
    );
    const propertyIds = new Set<string>([...favoriteMap.keys()]);
    notePropertyIdSet.forEach((propertyId) => {
      if (inventoryById.has(propertyId)) propertyIds.add(propertyId);
    });

    return [...propertyIds].map((propertyId) => {
      const favorite = favoriteMap.get(propertyId);
      const property = inventoryById.get(propertyId);
      return {
        id: propertyId,
        propertyId,
        dashboardType: 'INVENTORY' as const,
        favoritedAt: favorite?.favoritedAt ?? '',
        community: favorite?.community ?? property?.community ?? '',
        address: favorite?.address ?? property?.address ?? '',
        propertyStyle: favorite?.propertyStyle ?? property?.propertyStyle ?? null,
        buildingType: favorite?.buildingType ?? property?.buildingType ?? null,
        model: property?.model ?? null,
        yearBuilt: property?.yearBuilt ?? null,
        garageType: property?.garageType ?? null,
        condoFees: property?.condoFees ?? null,
        dom: property?.dom ?? null,
        cDom: property?.cDom ?? null,
        beds: favorite?.beds ?? property?.beds ?? null,
        baths: favorite?.baths ?? property?.baths ?? null,
        size: favorite?.size ?? property?.size ?? null,
        status: favorite?.status ?? property?.status ?? null,
        listPrice: favorite?.listPrice ?? property?.listPrice ?? null,
        previousListPrice: favorite?.previousListPrice ?? property?.previousListPrice ?? null,
        soldPrice: favorite?.soldPrice ?? property?.soldPrice ?? null,
        soldDate: property?.soldDate ?? null,
        soldDateLabel: property?.soldDateLabel ?? null,
        isFavorite: Boolean(favorite),
        hasNotes: notePropertyIdSet.has(propertyId),
        noteCount: notesByPropertyId[propertyId]?.length ?? 0,
      };
    });
  }, [favorites, inventoryById, notePropertyIdSet, notesByPropertyId]);

  const myAnalyticsProperties = useMemo<MyPropertyRecord[]>(() => {
    const favoriteMap = new Map(
      favorites
        .filter((item) => item.dashboardType === 'ANALYTICS')
        .map((item) => [item.propertyId, item])
    );
    const propertyIds = new Set<string>([...favoriteMap.keys()]);
    notePropertyIdSet.forEach((propertyId) => {
      if (analyticsById.has(propertyId)) propertyIds.add(propertyId);
    });

    return [...propertyIds].map((propertyId) => {
      const favorite = favoriteMap.get(propertyId);
      const property = analyticsById.get(propertyId);
      return {
        id: propertyId,
        propertyId,
        dashboardType: 'ANALYTICS' as const,
        favoritedAt: favorite?.favoritedAt ?? '',
        community: favorite?.community ?? property?.community ?? '',
        address: favorite?.address ?? property?.address ?? '',
        propertyStyle: favorite?.propertyStyle ?? property?.propertyStyle ?? null,
        buildingType: favorite?.buildingType ?? property?.buildingType ?? null,
        model: property?.model ?? null,
        yearBuilt: property?.yearBuilt ?? null,
        garageType: property?.garageType ?? null,
        condoFees: property?.condoFees ?? null,
        dom: property?.dom ?? null,
        cDom: property?.cDom ?? null,
        beds: favorite?.beds ?? property?.beds ?? null,
        baths: favorite?.baths ?? property?.baths ?? null,
        size: favorite?.size ?? property?.size ?? null,
        status: favorite?.status ?? property?.status ?? null,
        listPrice: favorite?.listPrice ?? property?.listPrice ?? null,
        previousListPrice: favorite?.previousListPrice ?? property?.previousListPrice ?? null,
        soldPrice: favorite?.soldPrice ?? property?.soldPrice ?? null,
        soldDate: property?.soldDate ?? null,
        soldDateLabel: property?.soldDateLabel ?? null,
        isFavorite: Boolean(favorite),
        hasNotes: notePropertyIdSet.has(propertyId),
        noteCount: notesByPropertyId[propertyId]?.length ?? 0,
      };
    });
  }, [analyticsById, favorites, notePropertyIdSet, notesByPropertyId]);

  const requireAccount = useCallback((title: string, message: string, returnPath?: string) => {
    setAuthPrompt({ title, message, returnPath });
  }, []);

  const handleToggleHotlist = useCallback((propertyId: string) => {
    if (!currentUser) {
      requireAccount(
        'Log in to unlock your hotlist',
        'Log in to unlock more features, bookmark properties, and add them to your personal hotlist.',
        window.location.pathname + window.location.search
      );
      return;
    }
    return toggleHotlistProperty(propertyId);
  }, [currentUser, requireAccount, toggleHotlistProperty]);

  const handleToggleFavorite = useCallback((propertyId: string, type: 'INVENTORY' | 'ANALYTICS') => {
    if (!currentUser) {
      requireAccount(
        'Sign in to save this property',
        'Create an account to save favorites, build your property shortlist, and return to your picks anytime.',
        window.location.pathname + window.location.search
      );
      return;
    }

    toggleFavorite(propertyId, type);
  }, [currentUser, requireAccount, toggleFavorite]);

  const handleOpenFavoriteDetailedList = (targetDashboardType: 'INVENTORY' | 'ANALYTICS') => {
    if (targetDashboardType === 'INVENTORY') {
      const properties = myInventoryProperties
        .map((item) => inventoryById.get(item.propertyId))
        .filter((item): item is InventoryItem => Boolean(item));

      setDashboardType('INVENTORY');
      navigateTo('/search?dashboard=inventory');
      setNavigationMode('SEARCH');
      handleOpenFilteredInventoryList(properties);
      return;
    }

    const properties = myAnalyticsProperties
      .map((item) => analyticsById.get(item.propertyId))
      .filter((item): item is SalesItem => Boolean(item));

    setDashboardType('ANALYTICS');
    navigateTo('/search?dashboard=analytics');
    setNavigationMode('SEARCH');
    handleOpenFilteredSalesList(properties);
  };

    const handleSelectCluster = (clusterName: string) => {
      const clusterCommunityNames = new Set(
        COMMUNITIES
          .filter((community) => getCommunityClusterName(community.id) === clusterName)
          .map((community) => community.name)
      );
      const members = dashboardCommunities.filter((community) => clusterCommunityNames.has(community.name));
      const seed = members[0];

      if (!seed) return;

      setSelectedPropertyId(undefined);
      setSearchDetailInventoryData(null);
      setSearchDetailSalesData(null);
      setSelectedClusterName(clusterName);
      setSelectedCommunity({
        ...seed,
        id: `cluster-${clusterName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` ,
        name: `${clusterName} Cluster`,
        inventoryCount: members.reduce((sum, member) => sum + (member.inventoryCount || 0), 0),
        pendingCount: members.reduce((sum, member) => sum + (member.pendingCount || 0), 0),
        soldCount: members.reduce((sum, member) => sum + (member.soldCount || 0), 0)
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };



  const handleSelectCommunity = (community: Community, propertyId?: string) => {
    setSearchDetailInventoryData(null);
    setSearchDetailSalesData(null);
    setSelectedClusterName(null);
    setSelectedCommunity(community);
    setSelectedPropertyId(propertyId);
    navigateTo(buildDashboardPath(dashboardType, community.name, propertyId, 'tiles'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };




  const handleGlobalPropertySelect = (property: InventoryItem | SalesItem) => {
    const communities = dashboardType === 'INVENTORY' ? communitiesWithInventory : communitiesWithAnalytics;
    const community = communities.find((item) => item.name.toLowerCase() === property.community.toLowerCase());
    if (community) handleSelectCommunity(community, property.id);
  };

  const globalSearchProperties = dashboardType === 'INVENTORY'
    ? Object.values(inventoryData).flat()
    : Object.values(analyticsData).flat();

  const handlePropertyLink = useCallback((propertyId: string) => {
    if (!selectedCommunity) return;
    setSelectedPropertyId(propertyId);

    const isVirtualDetailList = selectedCommunity.id.startsWith('filtered-') || selectedCommunity.id.startsWith('matched-') || selectedCommunity.id.startsWith('cluster-');
    if (isVirtualDetailList) return;

    navigateTo(buildDashboardPath(dashboardType, selectedCommunity.name, propertyId, route.view || 'list', true));
  }, [buildDashboardPath, dashboardType, navigateTo, route.view, selectedCommunity]);

  const handleCollectionPropertyLink = useCallback((propertyId?: string, layout?: 'list' | 'tiles' | 'map') => {
    const params = new URLSearchParams(window.location.search);
    if (propertyId) params.set('property', propertyId);
    else params.delete('property');
    if (layout) params.set('view', layout);
    const query = params.toString();
    navigateTo(`${window.location.pathname}${query ? `?${query}` : ''}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [navigateTo]);

  const handleDetailResultsLayoutChange = (layout: 'list' | 'tiles' | 'map') => {
    if (!selectedCommunity) return;
    const isVirtualDetailList = selectedCommunity.id.startsWith('filtered-') || selectedCommunity.id.startsWith('matched-') || selectedCommunity.id.startsWith('cluster-');
    if (isVirtualDetailList) return;
    navigateTo(buildDashboardPath(dashboardType, selectedCommunity.name, selectedPropertyId, layout, true), { replace: true });
  };


  const handleOpenFilteredInventoryList = (properties: InventoryItem[]) => {
    setSelectedClusterName(null);
    setSelectedPropertyId(undefined);
    setSearchDetailSalesData(null);
    setSearchDetailInventoryData(properties);
    setSelectedCommunity({
      id: 'filtered-inventory-results',
      name: 'Filtered Inventory Results',
      inventoryCount: properties.filter((property) => property.status === 'Active').length,
      pendingCount: properties.filter((property) => property.status === 'Pending').length,
      soldCount: 0,
      lat: 0,
      lng: 0,
      type: 'Single Family'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenFilteredSalesList = (properties: SalesItem[]) => {
    setSelectedClusterName(null);
    setSelectedPropertyId(undefined);
    setSearchDetailInventoryData(null);
    setSearchDetailSalesData(properties);
    setSelectedCommunity({
      id: 'filtered-sales-results',
      name: 'Filtered Sold Results',
      inventoryCount: 0,
      soldCount: properties.length,
      lat: 0,
      lng: 0,
      type: 'Single Family'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAvailableInventory = () => {
    navigateTo('/view-active-homes');
    const activeInventory = Object.values(inventoryData)
      .flat()
      .filter((property) => property.status === 'Active');
    handleOpenFilteredInventoryList(activeInventory);
    setSelectedCommunity((community) => community ? {
      ...community,
      id: 'filtered-active-inventory',
      name: `Available Inventory (${activeInventory.length.toLocaleString()})`
    } : community);
  };

  const handleOpenSoldProperties = () => {
    navigateTo('/view-sold-homes');
    const soldProperties = Object.values(analyticsData)
      .flat()
      .filter((property) => property.status === 'Sold');
    handleOpenFilteredSalesList(soldProperties);
    setSelectedCommunity((community) => community ? {
      ...community,
      id: 'filtered-sold-properties',
      name: `Sold Properties (${soldProperties.length.toLocaleString()})`
    } : community);
  };

  const handleOpenMatchedResults = (properties: Array<InventoryItem | SalesItem>, query: string) => {
    setMatchedResultsQuery(query);
    if (dashboardType === 'INVENTORY') {
      handleOpenFilteredInventoryList(properties as InventoryItem[]);
      setSelectedCommunity((community) => community ? {
        ...community,
        id: 'matched-inventory-results',
        name: `Matched Results (${properties.length.toLocaleString()})`
      } : community);
    } else {
      handleOpenFilteredSalesList(properties as SalesItem[]);
      setSelectedCommunity((community) => community ? {
        ...community,
        id: 'matched-sales-results',
        name: `Matched Results (${properties.length.toLocaleString()})`
      } : community);
    }
  };


  useEffect(() => {
    // Do not treat an authenticated deep link as a guest route while the saved
    // session is still being restored.
    if (!authChecked) return;

    if (route.dashboardType && route.dashboardType !== dashboardType) {
      setDashboardType(route.dashboardType);
    }

    if (route.page === 'SEARCH') {
      if (route.dashboardType === 'ANALYTICS' && !currentUser) {
        setAuthPrompt({
          title: '',
          message: '',
          returnPath: '/search?dashboard=analytics',
        });
        navigateTo('/search?dashboard=inventory', { replace: true });
        return;
      }

      setNavigationMode('SEARCH');
      setViewMode(ViewMode.SEARCH);
      setSelectedCommunity(null);
      setSelectedClusterName(null);
      setSearchDetailInventoryData(null);
      setSearchDetailSalesData(null);
      return;
    }

    if (route.page === 'FAVORITES') {
      if (!currentUser) {
        setAuthPrompt({
          title: '',
          message: '',
          returnPath: '/my-properties',
        });
        navigateTo('/inventory', { replace: true });
        return;
      }

      setNavigationMode('FAVORITES');
      setSelectedCommunity(null);
      setSelectedClusterName(null);
      return;
    }

    if (route.page === 'MODELS') {
      setNavigationMode('MODELS');
      setDashboardType('INVENTORY');
      setSelectedCommunity(null);
      setSelectedPropertyId(undefined);
      setSelectedClusterName(null);
      return;
    }

    if (route.page === 'QUICK_POSSESSION' || route.page === 'PRICE_DROPS' || route.page === 'HOTLIST') {
      setNavigationMode(route.page);
      setDashboardType('INVENTORY');
      setSelectedCommunity(null);
      setSelectedClusterName(null);
      setSearchDetailInventoryData(null);
      setSearchDetailSalesData(null);
      setSelectedPropertyId(undefined);
      return;
    }

    if (route.page === 'ACTIVE_HOMES') {
      setNavigationMode('HOME');
      setDashboardType('INVENTORY');
      const properties = Object.values(inventoryData).flat().filter((property) => property.status === 'Active' || property.status === 'Pending');
      const activeCount = properties.filter((property) => property.status === 'Active').length;
      handleOpenFilteredInventoryList(properties);
      setSelectedCommunity((community) => community ? { ...community, id: 'filtered-active-inventory', name: `Available Inventory (${activeCount.toLocaleString()} active)` } : community);
      return;
    }

    if (route.page === 'SOLD_HOMES') {
      if (!currentUser) {
        setAuthPrompt({ title: '', message: '', returnPath: '/view-sold-homes' });
        navigateTo('/inventory', { replace: true });
        return;
      }
      setNavigationMode('HOME');
      setDashboardType('ANALYTICS');
      const properties = Object.values(analyticsData).flat().filter((property) => property.status === 'Sold');
      handleOpenFilteredSalesList(properties);
      setSelectedCommunity((community) => community ? { ...community, id: 'filtered-sold-properties', name: `Sold Properties (${properties.length.toLocaleString()})` } : community);
      return;
    }

    if (route.page === 'DASHBOARD') {
      // Community summaries are public even when linked from analytics.
      if (route.dashboardType === 'ANALYTICS' && !currentUser && route.communityProfile && route.community && !route.propertyId) {
        const publicProfile = new URLSearchParams({ community: route.community, profile: '1', view: route.view || 'tiles' });
        navigateTo(`/inventory?${publicProfile}`, { replace: true });
        return;
      }
      if (route.dashboardType === 'ANALYTICS' && !currentUser) {
        setAuthPrompt({
          title: '',
          message: '',
          returnPath: `${window.location.pathname}${window.location.search}`,
        });
        navigateTo('/inventory', { replace: true });
        return;
      }

      if (route.query) {
        const source = route.dashboardType === 'ANALYTICS' ? Object.values(analyticsData).flat() : Object.values(inventoryData).flat();
        const matches = source.filter(property => propertyMatchesQuery(property, route.query!.trim().toLowerCase()));
        setNavigationMode('HOME');
        handleOpenMatchedResults(matches, route.query);
        return;
      }
      setNavigationMode('HOME');
      setViewMode(route.view === 'list' ? ViewMode.LIST : ViewMode.MAP);
      setSelectedClusterName(null);
      setSearchDetailInventoryData(null);
      setSearchDetailSalesData(null);

      // A property-only URL is used when opening a listing from a model.
      // Resolve its community after inventory arrives instead of dropping the ID.
      if (route.dashboardType === 'INVENTORY' && route.propertyId) {
        const entry = Object.entries(inventoryData).find(([, properties]) =>
          properties.some(property => property.id === route.propertyId));
        if (entry) {
          const [communityName, properties] = entry;
          const community = scopedCommunities.inventory.find(candidate =>
            candidate.name.toLowerCase() === communityName.toLowerCase());
          setSelectedCommunity(community || {
            id: `property-${route.propertyId}`,
            name: communityName,
            inventoryCount: properties.filter(property => property.status === 'Active').length,
            pendingCount: properties.filter(property => property.status === 'Pending').length,
            soldCount: 0,
            lat: 0,
            lng: 0,
            type: 'Single Family',
          });
          setSearchDetailInventoryData(properties);
          setSelectedPropertyId(route.propertyId);
          return;
        }
      }

      if (route.community) {
        const communities = route.dashboardType === 'ANALYTICS' ? scopedCommunities.analytics : scopedCommunities.inventory;
        const matchingCommunity = communities.find((community) => community.name.toLowerCase() === route.community!.toLowerCase());
        if (matchingCommunity) {
          setSelectedCommunity(matchingCommunity);
          setSelectedPropertyId(route.propertyId);
          return;
        }
      }

      setSelectedCommunity(null);
      setSelectedPropertyId(undefined);
      return;
    }

    if (route.page === 'LANDING') {
      setNavigationMode('HOME');
      setSelectedCommunity(null);
      setSelectedClusterName(null);
      setSearchDetailInventoryData(null);
      setSearchDetailSalesData(null);
    }
  }, [route, dashboardType, scopedCommunities.analytics, scopedCommunities.inventory, authChecked, currentUser, navigateTo, inventoryData, analyticsData]);

  useEffect(() => {
    if (!authChecked || currentUser?.role !== 'Builder/Client') return;
    const module = ({QUICK_POSSESSION:'quickPossession',PRICE_DROPS:'promotionals',MODELS:'models'} as Record<string,InviteModule>)[route.page];
    if (module && !canAccessInviteModule(currentUser.accessScope?.permissions,module)) return;
    const propertyId = route.propertyId || selectedPropertyId;
    const property = propertyId ? inventoryById.get(propertyId) || analyticsById.get(propertyId) : undefined;
    const community = property?.community || route.community || (selectedCommunity && !/^(filtered-|matched-|cluster-)/.test(selectedCommunity.id) ? selectedCommunity.name : undefined);
    if (propertyId) trackClientView({ kind:'PROPERTY_VIEW',propertyId,label:property?.address,community,dashboardType:route.dashboardType || dashboardType });
    else if (route.model) trackClientView({ kind:'MODEL_VIEW',label:route.model });
    else if (community) trackClientView({ kind:'COMMUNITY_VIEW',community,label:community,dashboardType:route.dashboardType || dashboardType });
    else if (['QUICK_POSSESSION','PRICE_DROPS','HOTLIST','MODELS','ACTIVE_HOMES','SOLD_HOMES','SEARCH'].includes(route.page)) trackClientView({ kind:'PAGE_VIEW',label:route.page,dashboardType:route.dashboardType || dashboardType });
  }, [authChecked,currentUser?.id,currentUser?.role,route,selectedPropertyId,selectedCommunity?.id,selectedCommunity?.name,inventoryById,analyticsById,dashboardType]);

  const mainStats = useMemo(() => {
      const allSales: SalesItem[] = Object.values(analyticsData).flat();

      const soldPrices = allSales
        .map(s => Number(s.soldPrice))
        .filter(v => !isNaN(v) && v > 0);

      const listPrices = allSales
        .map(s => Number(s.listPrice))
        .filter(v => !isNaN(v) && v > 0);

      const doms = allSales
        .map(s => Number(s.dom))
        .filter(v => !isNaN(v) && v >= 0);

      const avgSoldPrice =
        soldPrices.length > 0
          ? soldPrices.reduce((a, b) => a + b, 0) / soldPrices.length
          : 0;

      const avgDom =
        doms.length > 0
          ? doms.reduce((a, b) => a + b, 0) / doms.length
          : 0;

      const listSoldRatio =
        soldPrices.length && listPrices.length
          ? (soldPrices.reduce((a, b) => a + b, 0) /
             listPrices.reduce((a, b) => a + b, 0)) * 100
          : 0;

        const soldCount = allSales.filter((property) => property.status === 'Sold').length;


      if (dashboardType === 'INVENTORY') {
          // @ts-ignore
          // @ts-ignore
          return [
              { label: 'Homes Available', val: Object.values(inventoryData).flat().filter(item => item["status"] === 'Active').length },
              { label: 'Communities', val: filteredCommunities.length },
              { label: 'Last Updated every (days)', val: 1, static: true, },
              { label: 'New Homes Solds', val: 1000, suffix: "+"  }
          ];
      } else {
          return [
              { label: 'Sold Properties', val: soldCount},
              { label: 'Avg Sold Price', val: avgSoldPrice, prefix: '$' },
              { label: 'Avg DOM', val: avgDom },
              { label: 'List/Sold Ratio', val: listSoldRatio, suffix: '%', decimals: 1 }
          ];
      }
  }, [dashboardType, inventoryData, analyticsData, filteredCommunities]);

    if (!authChecked) {
      return (
        <div className="desktop-zoom-shell h-screen flex items-center justify-center">
          Loading…
        </div>
      );
    }

  const routeSource=route.dashboardType==='ANALYTICS'?analyticsData:inventoryData;
  const routeLoading=route.dashboardType==='ANALYTICS'?analyticsLoading:inventoryLoading;
  const routeFetchError=route.dashboardType==='ANALYTICS'?analyticsError:inventoryError;
  const linkedProperty=route.propertyId?Object.values(routeSource).flat().find(p=>p.id===route.propertyId):undefined;
  const invalidCommunity=route.page==='DASHBOARD'&&route.community&&!routeLoading&&!routeFetchError&&!COMMUNITIES.some(c=>c.name.toLowerCase()===route.community!.toLowerCase())&&!Object.keys(routeSource).some(name=>name.toLowerCase()===route.community!.toLowerCase());
  const invalidProperty=route.page==='DASHBOARD'&&route.propertyId&&!routeLoading&&!routeFetchError&&(!linkedProperty||(route.community&&linkedProperty.community.toLowerCase()!==route.community.toLowerCase()));
  if(route.page==='NOT_FOUND'||invalidCommunity||invalidProperty){return wrapInDesktopScale(<div className={`mozaic-app-theme ${isDarkMode?'dark':'light'}`}><InvalidUrl message={invalidProperty?'This property link does not match an available listing. It may have been removed or is unavailable to this account.':invalidCommunity?'This community link does not match a community in Radar. Check the community name and try again.':undefined} onHome={()=>navigateTo('/')} onBrowse={()=>navigateTo('/inventory')}/><LegalFooter isDarkMode={isDarkMode}/></div>);}
  if(route.page==='DASHBOARD'&&(route.propertyId||route.community)&&routeLoading){return <main className="p-10 text-center text-slate-600" role="status">Loading listing…</main>;}
  if(route.page==='DASHBOARD'&&(route.propertyId||route.community)&&routeFetchError){return <main className="p-10 text-center" role="alert">The listing could not be loaded. Please try again. <button type="button" onClick={()=>window.location.reload()} className="underline">Retry</button></main>;}

  if (route.page === 'INVITE' && route.token) {
    return <InviteAcceptancePage token={route.token} onDone={() => navigateTo('/', { replace: true })} />;
  }

  const loginOverlay = authPrompt ? (
    <AdminLogin
      isOpen={true}
      onClose={() => setAuthPrompt(null)}
      title={authPrompt.title}
      subtitle={authPrompt.message}
      variant="compact"
      closeLabel="X"
      onLogin={u => {
        const returnPath = authPrompt.returnPath;
        setCurrentUser(u);
        setAuthPrompt(null);
        navigateTo(returnPath || '/', { replace: true });
      }}
    />
  ) : null;

  const restrictedModule = ({QUICK_POSSESSION:'quickPossession',PRICE_DROPS:'promotionals',MODELS:'models'} as Record<string,InviteModule>)[route.page];
  if (restrictedModule && currentUser?.accessScope?.permissions && !canAccessInviteModule(currentUser.accessScope.permissions,restrictedModule)) {
    return wrapInDesktopScale(<div className={`mozaic-app-theme ${isDarkMode ? 'dark' : 'light'}`}><main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950"><section className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"><h1 className="text-xl font-bold">Module access required</h1><p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Your invitation does not include access to this module. Contact your agent to request access.</p><button type="button" onClick={()=>navigateTo('/')} className="mt-5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Back to home</button></section></main></div>);
  }

  if ((route.page === 'ADMIN' || isAdminPanelOpen) && !currentUser) {
    return wrapInDesktopScale(<div className={`mozaic-app-theme ${isDarkMode ? 'dark' : 'light'}`}>
      <AdminLogin
        isOpen={true}
        onClose={() => navigateTo('/inventory', { replace: true })}
        onLogin={u => {
          setCurrentUser(u);
          navigateTo(route.adminSection ? `/admin/${route.adminSection}` : '/admin', { replace: true });
        }}
      />
      <LegalFooter isDarkMode={isDarkMode} />
    </div>);
  }

  if ((route.page === 'ADMIN' || isAdminPanelOpen) && currentUser?.role === 'Builder/Client') {
    navigateTo('/', { replace: true });
    return null;
  }
  if ((route.page === 'ADMIN' || isAdminPanelOpen) && currentUser) return wrapInDesktopScale(<div className={`mozaic-app-theme ${isDarkMode ? 'dark' : 'light'}`}><AdminPanel user={currentUser} initialSection={route.adminSection} onSectionChange={handleAdminSectionChange} onUpdateUser={u => { setCurrentUser(u) }} onExit={() => { setIsAdminPanelOpen(false); navigateTo('/'); }} /><LegalFooter isDarkMode={isDarkMode} />{loginOverlay}</div>);
  if (route.page === 'LANDING') return wrapInDesktopScale(<div className={`mozaic-app-theme ${isDarkMode ? 'dark' : 'light'}`}><div className="min-h-screen bg-slate-200 dark:bg-slate-900 flex flex-col"><Header communities={(dashboardType === 'ANALYTICS' ? scopedCommunities.analytics : scopedCommunities.inventory).map(item=>({name:item.name,count:dashboardType === 'ANALYTICS' ? item.soldCount : item.inventoryCount + (item.pendingCount || 0)}))} onCommunitySelect={name=>navigateTo(`${buildDashboardPath(dashboardType, name, undefined, route.view || 'tiles')}&profile=1`)} modelCount={modelCount} isDarkMode={isDarkMode} toggleTheme={toggleTheme} user={currentUser} onAdminClick={() => navigateTo('/admin')} onLogin={() => requireAccount('', '', window.location.pathname + window.location.search)} onLogout={handleLogout} showNav={true} currentDashboard={dashboardType} onSwitchDashboard={handleSwitchDashboard} hotlistCount={hotlistInventoryProperties.length} quickPossessionCount={quickPossessionInventoryProperties.length} priceDropsCount={priceDropsInventoryProperties.length} onNavigate={m => {
        if(m==='HOME')navigateTo('/');
        if(m==='SEARCH')navigateTo(buildSearchPath(dashboardType));
        if(m==='FAVORITES')navigateTo('/my-properties');
        if(m==='QUICK_POSSESSION')navigateTo('/quick-possession');
        if(m==='PRICE_DROPS')navigateTo('/price-drops');
        if(m==='HOTLIST')navigateTo('/hotlist');
        if(m==='MODELS')navigateTo('/models');
      }} activePath={route.page} />
      <AnnouncementCenter path={window.location.pathname} />
      <LandingPage search={<PropertySearchBar properties={globalSearchProperties} onSelect={handleGlobalPropertySelect} onViewAll={(_matches,query)=>navigateTo(`${dashboardType === 'ANALYTICS' ? '/analytics' : '/inventory'}?${new URLSearchParams({q:query,view:'tiles'})}`)}/>} user={currentUser} inventoryCommunityCount={communitiesWithInventory.length} inventoryPropertyCount={Object.values(inventoryData).flat().length}
                   onSelectDashboard={type => type === 'ANALYTICS' && !currentUser ? requireAccount('', '', '/analytics') :
                       navigateTo(type === 'ANALYTICS' ? '/analytics' : '/inventory')} />
      <LegalFooter isDarkMode={isDarkMode} />
      {loginOverlay}
  </div></div>);

  return wrapInDesktopScale(
    <div className={`mozaic-app-theme ${isDarkMode ? 'dark' : 'light'}`}>
      <div className="min-h-screen bg-slate-200 dark:bg-slate-900 flex flex-col transition-colors duration-300">
        <Header
            communities={(dashboardType === 'ANALYTICS' ? scopedCommunities.analytics : scopedCommunities.inventory).map(item=>({name:item.name,count:dashboardType === 'ANALYTICS' ? item.soldCount : item.inventoryCount + (item.pendingCount || 0)}))}
            onCommunitySelect={name=>navigateTo(`${buildDashboardPath(dashboardType, name, undefined, route.view || 'tiles')}&profile=1`)}
            modelCount={modelCount}
            isDarkMode={isDarkMode} toggleTheme={toggleTheme} user={currentUser} 
            onAdminClick={() => navigateTo('/admin')} onLogin={() => requireAccount('', '', window.location.pathname + window.location.search)} onLogout={handleLogout}
            showNav={route.page !== 'SHARED_HOTLIST'} currentDashboard={dashboardType} onSwitchDashboard={handleSwitchDashboard}
            activePath={route.page}

            hotlistCount={hotlistInventoryProperties.length}
            quickPossessionCount={quickPossessionInventoryProperties.length}
            priceDropsCount={priceDropsInventoryProperties.length}
            onNavigate={m => {
              if (m === 'HOME') navigateTo('/');
              if (m === 'SEARCH') navigateTo(buildSearchPath(dashboardType));
              if (m === 'FAVORITES') navigateTo('/my-properties');
              if (m === 'QUICK_POSSESSION') navigateTo('/quick-possession');
              if (m === 'PRICE_DROPS') navigateTo('/price-drops');
              if (m === 'HOTLIST') navigateTo('/hotlist');
              if (m === 'MODELS') navigateTo('/models');
            }}
        />
        <AnnouncementCenter path={window.location.pathname} />
        <main className="flex-grow w-full relative">
          {route.page === 'MODELS' ? (
            <ModelsCatalogue
              inventoryActions={{favoriteKeySet,hotlistKeySet:hotlistPropertyIdSet,onToggleFavorite:handleToggleFavorite,onToggleHotlist:handleToggleHotlist}}
              inventoryItems={allInventoryProperties}
              currentUser={currentUser}
              selectedModel={route.model}
              onSelectModel={model => navigateTo(model ? `/models?${new URLSearchParams({ model })}` : '/models')}
            />
          ) : route.page === 'SHARED_HOTLIST' ? (
            sharedHotlist.loading ? (
              <div className="mx-auto mt-24 max-w-lg rounded-3xl bg-white p-10 text-center shadow-xl dark:bg-slate-800 dark:text-white">Loading shared hotlist…</div>
            ) : sharedHotlist.error ? (
              <div className="mx-auto mt-24 max-w-lg rounded-3xl border border-rose-100 bg-white p-10 text-center shadow-xl dark:border-rose-900/40 dark:bg-slate-800">
                <h1 className="text-xl font-black text-slate-900 dark:text-white">Link unavailable</h1>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">{sharedHotlist.error}</p>
              </div>
            ) : (
              <InventoryDetail
                community={sharedHotlistCommunity}
                onBack={() => undefined}
                inventoryData={sharedHotlistInventoryProperties}
                readOnlyShared
                hotlistKeySet={hotlistPropertyIdSet}
                onToggleHotlist={handleToggleHotlist}
                currentUser={null}
                allowMapView={false}
                showSharedHotlistProfessionalCard={isExternalSharedHotlist}
              />
            )
          ) : route.page === 'QUICK_POSSESSION' || route.page === 'PRICE_DROPS' || route.page === 'HOTLIST' ? (
            <InventoryDetail
              community={route.page === 'HOTLIST' ? savedHotlistCommunity : route.page === 'QUICK_POSSESSION' ? quickPossessionCommunity : priceDropsCommunity}
              onBack={() => navigateTo(dashboardType === 'ANALYTICS' ? '/analytics' : '/inventory')}
              inventoryData={route.page === 'HOTLIST' ? hotlistInventoryProperties : route.page === 'QUICK_POSSESSION' ? quickPossessionInventoryProperties : priceDropsInventoryProperties}
              currentUser={currentUser}
              favoriteKeySet={favoriteKeySet}
              hotlistKeySet={hotlistPropertyIdSet}
              onToggleHotlist={handleToggleHotlist}
              onToggleFavorite={handleToggleFavorite}
              initialExpandedPropertyId={route.propertyId}
              initialResultsLayout={route.view}
              onPropertyLink={handleCollectionPropertyLink}
              onCloseProperty={() => handleCollectionPropertyLink()}
              onResultsLayoutChange={layout => handleCollectionPropertyLink(route.propertyId, layout)}
              allowMapView={false}
              onShareHotlist={route.page === 'HOTLIST' && ['Agent', 'SuperAdmin'].includes(currentUser?.role || '') ? async (regenerate = false) => {
                const token = localStorage.getItem('mozaic_token');
                const response = await fetch('/api/hotlist/share', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ regenerate }),
                });
                if (!response.ok) throw new Error('Unable to create share link');
                const data = await response.json();
                return `${window.location.origin}/shared-hotlist/${data.shareToken}`;
              } : undefined}
              onEmailHotlist={route.page === 'HOTLIST' && ['Agent', 'SuperAdmin'].includes(currentUser?.role || '') ? async (url, to, note) => {
                const token = localStorage.getItem('mozaic_token');
                const shareToken = url.split('/shared-hotlist/')[1];
                const response = await fetch('/api/hotlist/share/email', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ to, note, shareToken, origin: window.location.origin }),
                });
                const responseText = await response.text();
                let data: { error?: string } = {};
                try { data = responseText ? JSON.parse(responseText) : {}; } catch { /* The API may return a proxy-generated non-JSON response. */ }
                if (!response.ok) {
                  const fallback = response.status === 404
                    ? 'Hotlist email service is unavailable. Please refresh and try again, or copy the link.'
                    : 'Radar could not send the email. Please try again, or copy the link.';
                  throw new Error(data.error || fallback);
                }
              } : undefined}
            />
          ) : navigationMode === 'FAVORITES' ? (
            <FavoritesView
              inventoryProperties={myInventoryProperties}
              analyticsProperties={myAnalyticsProperties}
              user={currentUser}
              notesByPropertyId={notesByPropertyId}
              onToggleFavorite={handleToggleFavorite}
              onOpenDetailedListView={handleOpenFavoriteDetailedList}
              onAddNote={addNote}
              onUpdateNote={updateNote}
              onDeleteNote={deleteNote}
            />
          ) : viewMode === ViewMode.SEARCH && !selectedCommunity ? (
            dashboardType === 'INVENTORY' ? (
              <SearchFilterView
                isDarkMode={isDarkMode}
                onSelectCommunity={handleSelectCommunity}
                onOpenFilteredList={handleOpenFilteredInventoryList}
                favoriteKeySet={favoriteKeySet}
                onToggleFavorite={handleToggleFavorite}
              />
            ) : (
              <SalesSearchFilterView
                analyticsData={analyticsData}
                onSelectCommunity={handleSelectCommunity}
                onOpenFilteredList={handleOpenFilteredSalesList}
                favoriteKeySet={favoriteKeySet}
                onToggleFavorite={handleToggleFavorite}
              />
            )
          ) : selectedCommunity ? (
            <div className={route.communityProfile && !selectedPropertyId ? 'community-profile-content bg-[#f7f8f9] dark:bg-slate-950' : undefined}>
            {route.communityProfile && !selectedPropertyId && !/^(filtered-|matched-|cluster-)/.test(selectedCommunity.id) && <CommunityInsights onBack={()=>navigateTo(dashboardType==='ANALYTICS'?'/analytics':'/inventory')} onPropertyLink={handlePropertyLink} community={selectedCommunity} inventory={scopedCommunities.inventory.some(c=>c.name===selectedCommunity.name) ? inventoryData[selectedCommunity.name] || [] : []} sales={scopedCommunities.analytics.some(c=>c.name===selectedCommunity.name) ? analyticsData[selectedCommunity.name] || [] : []} />}
            <div id="community-listings" className={route.communityProfile && !selectedPropertyId && !/^(filtered-|matched-|cluster-)/.test(selectedCommunity.id) ? "community-embedded-listings mx-3 mb-8 scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:mx-6 lg:mx-auto lg:w-[calc(100%-3rem)] lg:max-w-[1232px] dark:border-slate-700 dark:bg-slate-900" : "scroll-mt-24"}>{dashboardType === 'INVENTORY' ?
                <InventoryDetail
                    community={selectedCommunity}
                    onBack={() => { setSelectedCommunity(null); setSelectedClusterName(null); setSearchDetailInventoryData(null); setSearchDetailSalesData(null); setSelectedPropertyId(undefined); navigateTo(dashboardType === 'ANALYTICS' ? '/analytics' : '/inventory'); }}
                    inventoryData={detailInventoryData}
                    currentUser={currentUser}
                    initialExpandedPropertyId={selectedPropertyId}
                    favoriteKeySet={favoriteKeySet}
                    hotlistKeySet={hotlistPropertyIdSet}
                    onToggleHotlist={handleToggleHotlist}
                    onToggleFavorite={handleToggleFavorite}
                    tilesOnly={Boolean(route.communityProfile && !selectedPropertyId)}
                     initialResultsLayout={route.communityProfile && !selectedPropertyId ? 'tiles' : route.view}
                    initialStatusFilter={route.page === 'ACTIVE_HOMES' ? ['Active'] : undefined}
                    onResultsLayoutChange={handleDetailResultsLayoutChange}
                    highlightQuery={selectedCommunity.id.startsWith('matched-') ? matchedResultsQuery : undefined}
                    onCloseProperty={() => {
                      setSelectedPropertyId(undefined);
                      const isVirtualDetailList = selectedCommunity.id.startsWith('filtered-') || selectedCommunity.id.startsWith('matched-') || selectedCommunity.id.startsWith('cluster-');
                      if (!isVirtualDetailList) navigateTo(buildDashboardPath('INVENTORY', selectedCommunity.name, undefined, route.view || 'list', true));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onPropertyLink={handlePropertyLink} /> :
                <SalesDetail community={selectedCommunity}
                     onBack={() => { setSelectedCommunity(null); setSelectedClusterName(null); setSearchDetailInventoryData(null); setSearchDetailSalesData(null); setSelectedPropertyId(undefined); navigateTo(dashboardType === 'ANALYTICS' ? '/analytics' : '/inventory'); }}
                     salesData={detailSalesData}
                     currentUser={currentUser}
                     favoriteKeySet={favoriteKeySet}
                     onToggleFavorite={handleToggleFavorite}
                     tilesOnly={Boolean(route.communityProfile && !selectedPropertyId)}
                     initialResultsLayout={route.communityProfile && !selectedPropertyId ? 'tiles' : route.view}
                     onResultsLayoutChange={handleDetailResultsLayoutChange}
                     highlightQuery={selectedCommunity.id.startsWith('matched-') ? matchedResultsQuery : undefined}
                     onPropertyLink={handlePropertyLink} />}</div></div>
          ) : (
            <>
              {/* Specialized Hero Content */}
              <div className={`relative z-30 overflow-visible rounded-b-[3rem] shadow-2xl mb-8 transition-colors duration-300 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gradient-to-br from-slate-300 via-stone-200 to-zinc-300 text-slate-900 border-b border-slate-400'}`}>
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className={`absolute top-[-20%] left-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-brand-primary' : 'bg-[#ccff00]'} opacity-10 rounded-full blur-[100px] animate-pulse-slow`}></div>
                  <div className={`absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] ${dashboardType === 'INVENTORY' ? 'bg-brand-accent' : 'bg-emerald-500'} opacity-10 rounded-full blur-[100px] animate-pulse-slow delay-100`}></div>

                </div>


  <div className="relative max-w-[1400px] mx-auto px-6 pt-8 pb-20 sm:pt-10 lg:pt-12 lg:pb-28 flex flex-col items-center text-center z-10">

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
        <span className={isDarkMode ? "text-[#ccff00]" : "text-emerald-700"}>
          Estate Intelligence,
        </span>
        <br />
        That Turns Data Into Clarity.
      </>
    )}
  </h1>

  <p className={`text-lg md:text-xl max-w-2xl mb-10 leading-relaxed ${isDarkMode ? 'text-slate-400' : 'text-slate-700'}`}>
    {dashboardType === 'INVENTORY'
      ? config.heroSubtitle ||
        "Explore curated new construction inventory. Compare floor plans, analyze availability, and book private tours with confidence."
      : "Analyze trends, regional performance, and market velocity."}
  </p>


            <div className="flex items-center gap-2">
                <button
                  onClick={handleSearchByCommunity}
                  className={`${
                    dashboardType === 'INVENTORY'
                      ? isDarkMode
                        ? 'bg-white text-slate-950'
                        : 'bg-slate-800 text-white'
                      : isDarkMode
                        ? 'bg-[#ccff00] text-slate-950'
                        : 'bg-teal-700 text-white'
                  } px-4 py-3 rounded-xl text-sm font-bold whitespace-nowrap
                    transition-all duration-300 ease-out
                    hover:opacity-90 hover:-translate-y-1 hover:scale-105 hover:shadow-xl
                    active:scale-95`}
                >
                  Search by Community
                </button>
              <button
                  onClick={handleSearchByProperty}
                  className={`px-4 py-3 rounded-xl text-sm font-bold whitespace-nowrap
                    transition-all duration-300 ease-out
                    hover:-translate-y-1 hover:scale-105 hover:shadow-xl
                    active:scale-95
                    ${
                      isDarkMode
                        ? 'bg-slate-900/60 text-white border border-white/20 hover:bg-slate-900/80'
                        : 'bg-white text-slate-900 hover:bg-slate-400'
                    }`}
                >
                  Search by Map View
                </button>
            </div>

<PropertySearchBar
  properties={globalSearchProperties}
  onSelect={handleGlobalPropertySelect}
  onViewAll={handleOpenMatchedResults}
/>

<div className={`grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-12 mt-8 pt-12 w-full max-w-4xl ${isDarkMode ? 'border-t border-white/10' : 'border-t border-slate-400/60'}`}>
  {mainStats.map((s, i) => {
    const isAvailableInventory = dashboardType === 'INVENTORY' && s.label === 'Homes Available';
    const isSoldProperties = dashboardType === 'ANALYTICS' && s.label === 'Sold Properties';
    const isActionable = isAvailableInventory || isSoldProperties;
    const content = <>
      <p className={`text-3xl font-bold font-serif ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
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
                Number(
                  s.decimals ? v.toFixed(s.decimals) : Math.round(v)
                ).toLocaleString()
              }
            />
            {s.suffix}
          </>
        )}
      </p>

      <p className={`text-[10px] uppercase tracking-widest font-bold mt-1 ${isDarkMode ? 'text-slate-500' : 'text-slate-500/80'}`}>
        {s.label}
      </p>
      {isActionable ? <span className={`mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${isSoldProperties ? (isDarkMode ? 'text-[#ccff00]' : 'text-teal-700') : (isDarkMode ? 'text-emerald-300' : 'text-emerald-700')}`}>{isSoldProperties ? 'View sold properties' : 'View active homes'} <span aria-hidden="true">→</span></span> : null}
    </>;

    return isActionable ? (
      <button key={i} type="button" onClick={isSoldProperties ? handleOpenSoldProperties : handleOpenAvailableInventory} aria-label={isSoldProperties ? `View all ${s.val.toLocaleString()} sold properties` : `View all ${s.val.toLocaleString()} available active homes`} className={`group -m-3 rounded-2xl p-3 text-center transition-all duration-200 hover:-translate-y-1 hover:bg-white/10 hover:shadow-xl focus:outline-none focus:ring-4 active:translate-y-0 ${isSoldProperties ? 'focus:ring-[#ccff00]/30' : 'focus:ring-emerald-400/30'}`}>
        {content}
      </button>
    ) : <div key={i}>{content}</div>;
  })}
</div>

</div>

              </div>

              <div ref={dashboardContentRef} className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 -mt-12 relative z-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24 h-fit animate-slide-up delay-200"><AgentCard /></div>
                  <div className="lg:col-span-8 space-y-6 animate-slide-up delay-300">
                     <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
                        <div className="px-4"><h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">{dashboardType === 'INVENTORY' ? 'Active Inventory' : 'Analytics Snapshot'}</h2></div>
                        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
                            <button onClick={() => { setViewMode(ViewMode.MAP); navigateTo(buildDashboardPath(dashboardType, undefined, undefined, 'map')); }} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'MAP' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>Map</button>
                            <button onClick={() => { setViewMode(ViewMode.LIST); navigateTo(buildDashboardPath(dashboardType, undefined, undefined, 'list')); }} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'LIST' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}>List</button>
                        </div>
                     </div>
                     {viewMode === ViewMode.MAP ? (
                         <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden h-[600px] relative">
                              {dashboardType === 'INVENTORY' ? <InventoryMap onSelectCommunity={handleSelectCommunity} communities={communitiesWithInventory}/> :
                                  <SalesMap onSelectCommunity={handleSelectCommunity} communities={communitiesWithAnalytics} />}

                         </div>
                     ) : (
                         <div className="relative bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl rounded-[2.25rem]
                            shadow-[0_20px_60px_-20px_rgba(0,0,0,0.15)]
                            border border-slate-200/70 dark:border-slate-700/60
                            overflow-hidden flex flex-col min-h-[600px]">

                      {/* Header */}
                      <div className="px-7 py-5 border-b border-slate-200/60 dark:border-slate-700/60
                                      flex justify-between items-center gap-4">

                        <span className="inline-flex items-center gap-2
                                         bg-emerald-50 dark:bg-emerald-900/30
                                         text-emerald-700 dark:text-emerald-400
                                         text-xs font-extrabold tracking-wide
                                         px-4 py-1.5 rounded-full">
                          {filteredCommunities.length}
                          <span className="opacity-70">Communities</span>
                        </span>

                        <div className="flex items-center gap-3">

                          <select
                            value={sortBy}
                            onChange={e => setSortBy(e.target.value)}
                            className="px-4 py-2.5 rounded-xl text-sm font-semibold
                                       bg-slate-100/70 white:bg-slate-800/70
                                       border border-slate-200 dark:border-slate-700
                                       focus:ring-2 focus:ring-emerald-400/40 outline-none transition"
                          >
                            <option value="name">Name</option>
                            <option value="count">Units</option>
                          </select>
                        </div>
                      </div>

                      {/* List */}
                      <div className="flex-1 overflow-y-auto px-6 py-6
                                      bg-slate-50/50 dark:bg-slate-900/40
                                      space-y-4">

                        {clusteredListCommunities.map(({ clusterName, members }) => (
                          <div key={clusterName} className="space-y-3">
                            <div className="px-1 flex items-center justify-between gap-2">
                              <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-300">
                                {clusterName}
                              </h4>
                              <button
                                onClick={() => handleSelectCluster(clusterName)}
                                className="text-[11px] font-bold uppercase tracking-widest text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                              >
                                View Cluster ({members.length})
                              </button>
                            </div>
                            {members.map((c) => (
                              <div
                                key={c.id}
                                onClick={() => handleSelectCommunity(c)}
                                className="group relative p-5 rounded-2xl
                                       bg-white dark:bg-slate-800/80
                                       border border-slate-200/70 dark:border-slate-700/60
                                       hover:border-emerald-400
                                       hover:shadow-lg hover:-translate-y-[1px]
                                       transition-all cursor-pointer flex justify-between items-center"
                              >
                                {/* Accent bar */}
                                <div className="absolute left-0 top-4 bottom-4 w-1 rounded-full
                                            bg-emerald-400 opacity-0 group-hover:opacity-100 transition" />

                                <div className="pl-2">
                                  <h4 className="font-bold text-lg text-slate-900 dark:text-white leading-tight">
                                    {c.name}
                                  </h4>
                                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                                    {clusterName}
                                  </p>
                                </div>

                               <div className="text-right">
                                  <p
                                    className="text-[10px] font-bold uppercase tracking-wider
                                           text-slate-400"
                                  >
                                    {dashboardType === 'INVENTORY'
                                      ? 'Active / Pending Units'
                                      : 'Sold / Total Units'}
                                  </p>

                                  <p className="font-black text-2xl text-slate-900 dark:text-white">
                                    {dashboardType === 'INVENTORY' ? (
                                      <>
                                        {c.inventoryCount}
                                        <span className="text-base text-slate-500 dark:text-slate-500">
                                          {" "} / {c.pendingCount ?? 0}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        {c.count}
                                        <span className="text-base  text-slate-500 dark:text-slate-500">
                                          {" "} / {c.totalCount}
                                        </span>
                                      </>
                                    )}
                                  </p>
                                </div>

                              </div>
                            ))}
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
        <LegalFooter isDarkMode={isDarkMode} />
        {loginOverlay}
      </div>
    </div>
  );
};

const App: React.FC = () => <ConfigProvider><Dashboard /></ConfigProvider>;
export default App;
