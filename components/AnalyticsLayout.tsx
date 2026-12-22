import React, { useEffect, useId, useRef, useState } from 'react';
import { BarChart3, MapPin, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export function AnalyticsLayout({
  title,
  sidebar,
  sidebarLabel = 'analytics',
  storageKey = 'radar-analytics-collapsed',
  children
}: {
  title: string;
  sidebar: React.ReactNode;
  sidebarLabel?: string;
  storageKey?: string;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved !== null) return saved === 'true';
    } catch {
      /* Optional preference storage. */
    }
    // Charts stack above the listings on small screens, so start with them
    // closed there and let people reach the homes first.
    return sidebarLabel === 'analytics' && window.matchMedia('(max-width: 1023px)').matches;
  });
  const viewportRef = useRef<HTMLDivElement>(null);
  const mapLayout = sidebarLabel !== 'analytics';
  useEffect(() => {
    if (!mapLayout || !viewportRef.current) return;
    const element = viewportRef.current;
    const resize = () => {
      const height = Math.max(240, window.innerHeight - Math.max(0, element.getBoundingClientRect().top));
      element.style.setProperty('--community-map-height', `${height}px`);
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (element.parentElement) observer.observe(element.parentElement);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', resize, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', resize);
    };
  }, [mapLayout]);
  const id = useId();
  const toggle = () =>
    setCollapsed((value) => {
      try {
        sessionStorage.setItem(storageKey, String(!value));
      } catch {
        /* Optional preference storage. */
      }
      return !value;
    });
  return (
    <div
      ref={viewportRef}
      className={`grid items-start gap-4 ${mapLayout ? 'community-map-viewport lg:h-[var(--community-map-height,75svh)] lg:items-stretch lg:overflow-hidden' : ''} ${collapsed ? 'lg:grid-cols-[44px_minmax(0,1fr)]' : sidebarLabel === 'analytics' ? 'lg:grid-cols-[minmax(240px,20fr)_minmax(0,80fr)]' : 'lg:grid-cols-[minmax(300px,35fr)_minmax(0,65fr)]'}`}
    >
      <aside
        aria-label={title}
        className={`min-w-0 lg:sticky lg:top-24 lg:overflow-y-auto lg:overscroll-contain [scrollbar-width:thin] ${sidebarLabel === 'analytics' ? 'lg:max-h-[calc(100vh-7rem)]' : 'max-h-[280px] overflow-y-auto overscroll-contain lg:static lg:h-full lg:max-h-none'}`}
      >
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls={id}
          aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
          onClick={toggle}
          className={`mb-3 flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${collapsed ? 'lg:flex-col lg:px-2' : ''}`}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          <span className={collapsed ? 'lg:hidden' : 'flex-1 text-left'}>
            {collapsed ? `Show ${sidebarLabel}` : `Hide ${sidebarLabel}`}

          </span>
          {collapsed && (
            <>
              {sidebarLabel === 'analytics' ? <BarChart3 size={16} className="hidden text-emerald-600 lg:block" /> : <MapPin size={16} className="hidden text-emerald-600 lg:block" />}
              <span className="hidden py-2 lg:block [writing-mode:vertical-rl]">{sidebarLabel === 'analytics' ? 'Analytics' : 'Nearby places'}</span>
            </>
          )}
        </button>
        <div id={id} hidden={collapsed}>
          {sidebar}
        </div>
      </aside>
      {children}
    </div>
  );
}
