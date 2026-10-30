import { canAccessInviteModule } from "../backend/shared/invitePermissions";
import { createPortal } from "react-dom";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useConfig } from "../contexts/ConfigContext";
import { User } from "../types";

interface HeaderProps {
  isDarkMode: boolean;
  toggleTheme: () => void;
  onNavigate?: (mode: string) => void;
  user: User | null;
  onAdminClick: () => void;
  onInviteClient?: () => void;
  onLogin?: () => void;
  onLogout: () => void;
  showNav?: boolean;
  currentDashboard?: "INVENTORY" | "ANALYTICS";
  onSwitchDashboard?: (type: "INVENTORY" | "ANALYTICS") => void;
  activePath?:
    | "LANDING"
    | "DASHBOARD"
    | "SEARCH"
    | "FAVORITES"
    | "QUICK_POSSESSION"
    | "PRICE_DROPS"
    | "HOTLIST"
    | "MODELS"
    | "ADMIN"
    | "INVITE";
  quickPossessionCount?: number;
  hotlistCount?: number;
  priceDropsCount?: number;
  modelCount?: number | null;
  communities?: { name: string; count?: number }[];
  onCommunitySelect?: (name: string) => void;
  onPropertySearch?: (query: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  isDarkMode,
  toggleTheme,
  onNavigate,
  user,
  onAdminClick,
  onInviteClient,
  onLogin,
  onLogout,
  showNav = true,
  currentDashboard,
  onSwitchDashboard,
  activePath,
  quickPossessionCount = 0,
  hotlistCount = 0,
  priceDropsCount = 0,
  modelCount = null,
  communities = [],
  onCommunitySelect,
  onPropertySearch,
}) => {
  const [compactHeader, setCompactHeader] = useState(true);
  const rowRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLDivElement>(null);
  const communityMenu = (mobile = false) =>
    communities.length > 0 && (
      <details
        className={
          mobile ? "rounded-lg text-slate-200" : "relative text-slate-300"
        }
      >
        <summary
          className={
            mobile
              ? "cursor-pointer px-4 py-3 text-base font-medium"
              : "flex shrink-0 cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-800 [&::-webkit-details-marker]:hidden"
          }
        >
          Communities
          <svg
            aria-hidden="true"
            className="inline-block h-3.5 w-3.5 shrink-0"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
          >
            <path strokeWidth="1.5" d="m5 7 5 5 5-5" />
          </svg>
        </summary>
        <div
          className={
            mobile
              ? "mx-3 mb-3 max-h-72 overflow-y-auto rounded-xl bg-slate-800 p-2"
              : "absolute right-0 top-full z-50 mt-2 max-h-80 w-72 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl"
          }
        >
          {[...communities]
            .sort(
              (a, b) =>
                (b.count ?? 0) - (a.count ?? 0) || a.name.localeCompare(b.name),
            )
            .map((community) => (
              <a
                key={community.name}
                href={`/inventory?${new URLSearchParams({ community: community.name, view: "tiles" })}`}
                onClick={(event) => {
                  if (
                    onCommunitySelect &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey
                  ) {
                    event.preventDefault();
                    onCommunitySelect(community.name);
                    setIsMenuOpen(false);
                    event.currentTarget
                      .closest("details")
                      ?.removeAttribute("open");
                  }
                }}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-100 hover:bg-slate-700 focus-visible:bg-slate-700"
              >
                <span>{community.name}</span>
                {community.count != null && (
                  <span className="text-xs text-slate-400">
                    {community.count}
                  </span>
                )}
              </a>
            ))}
        </div>
      </details>
    );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [propertyQuery, setPropertyQuery] = useState("");
  const { config } = useConfig();

  // const submitPropertySearch = (event: React.FormEvent) => {
  //   event.preventDefault();
  //   const query = propertyQuery.trim();
  //   if (!query) return;
  //   onPropertySearch?.(query);
  //   setIsMenuOpen(false);
  // };

  // const PropertySearch = ({ mobile = false }: { mobile?: boolean }) => (
  //   <form onSubmit={submitPropertySearch} className={mobile ? 'w-full px-3 pb-3' : 'w-full max-w-[280px]'} role="search">
  //     <label htmlFor={mobile ? 'mobile-property-search' : 'header-property-search'} className="sr-only">Search for a property</label>
  //     <div className="group relative">
  //       <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35m1.1-5.4a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" /></svg>
  //       <input id={mobile ? 'mobile-property-search' : 'header-property-search'} type="search" value={propertyQuery} onChange={(event) => setPropertyQuery(event.target.value)} placeholder="Search address, model or community" className="h-11 w-full rounded-full border border-slate-700 bg-slate-900/90 pl-10 pr-12 text-sm text-white shadow-inner outline-none transition placeholder:text-slate-500 hover:border-slate-600 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20" />
  //       <button type="submit" aria-label="Search properties" className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-white/60">→</button>
  //     </div>
  //   </form>
  // );

  const PlaceholderLogo = () => (
    <svg
      width="48"
      height="40"
      viewBox="0 0 48 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="drop-shadow-md"
    >
      <path
        d="M14 2L22 6.6V15.8L14 20.4L6 15.8V6.6L14 2Z"
        fill="var(--brand-accent)"
        fillOpacity="0.9"
      />
      <path
        d="M24 2L32 6.6V15.8L24 20.4L16 15.8V6.6L24 2Z"
        fill="var(--brand-primary)"
        fillOpacity="0.5"
        style={{ mixBlendMode: "multiply" }}
      />
      <path
        d="M34 2L42 6.6V15.8L34 20.4L26 15.8V6.6L34 2Z"
        fill="var(--brand-primary)"
        fillOpacity="0.9"
        style={{ mixBlendMode: "multiply" }}
      />
    </svg>
  );

  const canInviteClients = Boolean(
    user && ["Agent", "Admin", "SuperAdmin"].includes(user.role),
  );
  const inviteClient = onInviteClient || onAdminClick;
  const navButtonClass = (path: typeof activePath) =>
    `shrink-0 whitespace-nowrap px-3 py-2 rounded-lg transition-all ${activePath === path ? "bg-white/15 text-white shadow-inner" : "hover:bg-white/10 hover:text-white"}`;
  const isGuest = !user;
  useLayoutEffect(() => {
    const measure = () => {
      const row = rowRef.current,
        logo = logoRef.current,
        desktop = desktopRef.current;
      if (!row || !logo || !desktop) return;
      const previous = desktop.getAttribute("style");
      Object.assign(desktop.style, {
        display: "flex",
        position: "absolute",
        visibility: "hidden",
        width: "max-content",
        minWidth: "max-content",
        flex: "none",
      });
      const required = desktop.scrollWidth + logo.scrollWidth + 24;
      if (previous === null) desktop.removeAttribute("style");
      else desktop.setAttribute("style", previous);
      setCompactHeader(window.innerWidth < 1024 || required > row.clientWidth);
    };
    measure();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    if (rowRef.current) observer?.observe(rowRef.current);
    if (logoRef.current) observer?.observe(logoRef.current);
    window.addEventListener("resize", measure);
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) measure();
    });
    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [
    showNav,
    currentDashboard,
    user?.role,
    user?.accessScope?.permissions,
    config.logoUrl,
    communities.length,
    modelCount,
    hotlistCount,
    quickPossessionCount,
    priceDropsCount,
  ]);
  useEffect(() => {
    if (!compactHeader) setIsMenuOpen(false);
  }, [compactHeader]);
  const LockIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
        d="M16 11V7a4 4 0 00-8 0v4M6 11h12a1 1 0 011 1v8a1 1 0 01-1 1H6a1 1 0 01-1-1v-8a1 1 0 011-1z"
      />
    </svg>
  );
  const CountBadge = ({
    count,
    tone = "emerald",
    exact = false,
  }: {
    count: number;
    tone?: "emerald" | "orange";
    exact?: boolean;
  }) => {
    const toneClass =
      tone === "orange"
        ? "border-orange-300/40 bg-orange-400/15 text-orange-200 shadow-orange-500/10"
        : "border-emerald-300/40 bg-emerald-400/15 text-emerald-200 shadow-emerald-500/10";

    return (
      <span
        className={`inline-flex shrink-0 min-h-5 min-w-5 items-center justify-center rounded-full border px-1.5 text-[10px] font-black leading-none shadow-sm ${toneClass}`}
      >
        {exact ? count.toLocaleString() : count > 99 ? "99+" : count}
      </span>
    );
  };

  return (
    <header className="always-dark-header dark bg-slate-950/95 backdrop-blur-xl shadow-lg shadow-slate-950/20 border-b border-slate-800 sticky top-0 z-50 transition-colors duration-300">
      {" "}
      <div className="w-full px-3 sm:px-4 lg:px-6">
        <div
          ref={rowRef}
          className="relative flex h-16 items-center justify-between gap-4 md:h-20"
        >
          <div
            ref={logoRef}
            className="flex shrink-0 items-center cursor-pointer group"
            onClick={() => onNavigate && onNavigate("HOME")}
          >
            <div className="flex-shrink-0 flex items-center gap-3">
              {config.logoUrl ? (
                <img
                  src={config.logoUrl}
                  alt={config.companyName}
                  className="h-10 max-w-[120px] w-auto object-contain sm:h-12 sm:max-w-[170px]"
                />
              ) : (
                <div className="relative w-12 h-10 transition-transform group-hover:scale-105 duration-300">
                  <PlaceholderLogo />
                </div>
              )}
              <div>
                {/*<span className="block font-serif font-bold text-2xl tracking-tight text-slate-900 dark:text-white leading-none">*/}
                {/*  {config.companyName.toUpperCase()}*/}
                {/*</span>*/}
                <span className="block text-[10px] uppercase tracking-[0.25em] font-semibold text-slate-400 mt-0.5"></span>
              </div>
            </div>
          </div>

          <div
            ref={desktopRef}
            className={`${compactHeader ? "hidden" : "flex"} min-w-0 flex-1 items-center gap-5 pl-3`}
          >
            <div className="flex min-w-max flex-1 items-center justify-center">
              {showNav && (
                <nav
                  aria-label="Main navigation"
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-slate-300"
                >
                  {/*<button onClick={() => onNavigate && onNavigate('HOME')} className={navButtonClass('LANDING')}>Home</button>*/}
                  <button
                    onClick={() => onNavigate && onNavigate("SEARCH")}
                    className={`${navButtonClass("SEARCH")} flex items-center gap-2`}
                  >
                    <svg
                      className="w-4 h-4"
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
                    Map Search
                  </button>
                  {canAccessInviteModule(
                    user?.accessScope?.permissions,
                    "quickPossession",
                  ) && (
                    <button
                      onClick={() =>
                        onNavigate && onNavigate("QUICK_POSSESSION")
                      }
                      className={`${navButtonClass("QUICK_POSSESSION")} flex items-center gap-2`}
                    >
                      Quick Possession{" "}
                      <CountBadge count={quickPossessionCount} />
                    </button>
                  )}
                  <button
                    onClick={() => onNavigate && onNavigate("HOTLIST")}
                    className={`${navButtonClass("HOTLIST")} flex items-center gap-2`}
                  >
                    My Hotlist{" "}
                    {isGuest && <LockIcon className="h-4 w-4 text-amber-300" />}{" "}
                    {!isGuest && <CountBadge count={hotlistCount} />}
                  </button>
                  {canAccessInviteModule(
                    user?.accessScope?.permissions,
                    "promotionals",
                  ) && (
                    <button
                      onClick={() => onNavigate && onNavigate("PRICE_DROPS")}
                      className={`${navButtonClass("PRICE_DROPS")} flex items-center gap-2`}
                    >
                      Promotionals{" "}
                      <CountBadge count={priceDropsCount} tone="orange" />
                    </button>
                  )}
                  {canAccessInviteModule(
                    user?.accessScope?.permissions,
                    "models",
                  ) && (
                    <button
                      aria-label={
                        modelCount == null ? "Models" : `Models (${modelCount})`
                      }
                      onClick={() => onNavigate?.("MODELS")}
                      className={`${navButtonClass("MODELS")} flex items-center gap-2`}
                    >
                      Models{" "}
                      {modelCount != null && (
                        <CountBadge count={modelCount} exact />
                      )}
                    </button>
                  )}
                  {communityMenu()}
                </nav>
              )}
            </div>

            <div
              role="group"
              aria-label="Account controls"
              className={`flex shrink-0 items-center gap-3 whitespace-nowrap ${showNav ? "pl-5 border-l border-slate-800" : ""} my-auto`}
            >
              {currentDashboard && onSwitchDashboard && (
                <div className="flex bg-slate-900 rounded-lg p-1 ring-1 ring-slate-800">
                  <button
                    onClick={() => onSwitchDashboard("INVENTORY")}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${currentDashboard === "INVENTORY" ? "bg-slate-700 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
                  >
                    Inventory
                  </button>
                  <button
                    onClick={() => onSwitchDashboard("ANALYTICS")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all ${currentDashboard === "ANALYTICS" ? "bg-slate-700 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
                    title={
                      isGuest
                        ? "Sign in to unlock analytics and sold data"
                        : undefined
                    }
                  >
                    Analytics{" "}
                    {isGuest && <LockIcon className="h-5 w-5 text-amber-300" />}
                  </button>
                </div>
              )}

              <button
                onClick={toggleTheme}
                aria-label="Toggle light and dark theme"
                className="group relative inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/80 px-2 py-1 shadow-sm hover:shadow-md transition-all"
              >
                <div
                  className={`absolute top-1 bottom-1 w-[calc(50%-0.25rem)] rounded-full bg-white transition-transform duration-300 ${isDarkMode ? "translate-x-[calc(100%+0.1rem)]" : "translate-x-0"}`}
                />
                <span
                  className={`relative z-10 inline-flex items-center justify-center w-7 h-7 rounded-full transition-colors ${!isDarkMode ? "text-slate-950" : "text-slate-300"}`}
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                </span>
                <span
                  className={`relative z-10 inline-flex items-center justify-center w-7 h-7 rounded-full transition-colors ${isDarkMode ? "text-slate-950" : "text-slate-400"}`}
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                    />
                  </svg>
                </span>
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={onLogin}
                  className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Login
                </button>
              )}
              {user && (
                <div className="flex items-center gap-2">
                  {canInviteClients && (
                    <button
                      onClick={inviteClient}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-2 rounded-lg text-xs font-semibold transition-colors"
                    >
                      Invite client
                    </button>
                  )}
                  <button
                    onClick={onLogout}
                    className="text-slate-400 hover:text-red-400 p-2 rounded-full transition-colors"
                    title="Logout"
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                      />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            className={`${compactHeader ? "flex" : "hidden"} shrink-0 items-center gap-1 sm:gap-3`}
          >
            {!user && (
              <button
                type="button"
                onClick={onLogin}
                className="rounded-full bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Login
              </button>
            )}
            {canInviteClients && (
              <button
                type="button"
                onClick={inviteClient}
                className="rounded-full bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Invite client
              </button>
            )}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full text-slate-400 hover:bg-white/10 transition-colors"
            >
              {isDarkMode ? (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  />
                </svg>
              )}
            </button>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="bg-slate-900 inline-flex items-center justify-center p-2 rounded-md text-slate-300 hover:text-white ring-1 ring-slate-800 focus:outline-none"
            >
              <span className="sr-only">Open main menu</span>
              <svg
                className="h-6 w-6"
                stroke="currentColor"
                fill="none"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d={
                    isMenuOpen
                      ? "M6 18L18 6M6 6l12 12"
                      : "M4 6h16M4 12h16M4 18h16"
                  }
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
      {/*<div className="md:hidden"><PropertySearch mobile /></div>*/}
      {/* Mobile Menu */}
      {isMenuOpen && compactHeader && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto bg-slate-950 border-t border-slate-800 animate-slide-up">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            {showNav && (
              <>
                {/*<button onClick={() => { onNavigate && onNavigate('HOME'); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-white hover:bg-slate-800">Home</button>*/}
                <button
                  onClick={() => {
                    onNavigate && onNavigate("SEARCH");
                    setIsMenuOpen(false);
                  }}
                  className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-white hover:bg-slate-800"
                >
                  {currentDashboard === "ANALYTICS"
                    ? "Market Search"
                    : "Search"}
                </button>
                {canAccessInviteModule(
                  user?.accessScope?.permissions,
                  "quickPossession",
                ) && (
                  <button
                    onClick={() => {
                      onNavigate && onNavigate("QUICK_POSSESSION");
                      setIsMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 rounded-lg text-base font-medium text-emerald-300 hover:bg-slate-800"
                  >
                    <span>Quick Possession</span>
                    <CountBadge count={quickPossessionCount} />
                  </button>
                )}
                <button
                  onClick={() => {
                    onNavigate && onNavigate("HOTLIST");
                    setIsMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-4 py-3 rounded-lg text-base font-medium text-orange-300 hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    My Hotlist{" "}
                    {isGuest && <LockIcon className="h-4 w-4 text-amber-300" />}
                  </span>
                  {!isGuest && (
                    <CountBadge count={hotlistCount} tone="orange" />
                  )}
                </button>
                {canAccessInviteModule(
                  user?.accessScope?.permissions,
                  "promotionals",
                ) && (
                  <button
                    onClick={() => {
                      onNavigate && onNavigate("PRICE_DROPS");
                      setIsMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 rounded-lg text-base font-medium text-orange-300 hover:bg-slate-800"
                  >
                    <span>Promotionals</span>
                    <CountBadge count={priceDropsCount} tone="orange" />
                  </button>
                )}
                {canAccessInviteModule(
                  user?.accessScope?.permissions,
                  "models",
                ) && (
                  <button
                    onClick={() => {
                      onNavigate?.("MODELS");
                      setIsMenuOpen(false);
                    }}
                    aria-label={
                      modelCount == null ? "Models" : `Models (${modelCount})`
                    }
                    className="flex w-full items-center justify-between rounded-lg px-4 py-3 text-base font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <span>Models</span>
                    {modelCount != null && (
                      <CountBadge count={modelCount} exact />
                    )}
                  </button>
                )}
                {communityMenu(true)}
              </>
            )}

            {currentDashboard && onSwitchDashboard && (
              <div className="px-4 py-2 flex gap-2">
                <button
                  onClick={() => {
                    onSwitchDashboard("INVENTORY");
                    setIsMenuOpen(false);
                  }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg border ${currentDashboard === "INVENTORY" ? "bg-slate-700 text-white border-slate-700" : "border-slate-700 text-slate-400"}`}
                >
                  Inventory
                </button>
                <button
                  onClick={() => {
                    onSwitchDashboard("ANALYTICS");
                    setIsMenuOpen(false);
                  }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg border ${currentDashboard === "ANALYTICS" ? "bg-slate-700 text-white border-slate-700" : "border-slate-700 text-slate-400"}`}
                >
                  <span className="inline-flex items-center justify-center gap-1">
                    Analytics{" "}
                    {isGuest && <LockIcon className="h-5 w-5 text-amber-300" />}
                  </span>
                </button>
              </div>
            )}

            {user ? (
              <div className="mt-4 pt-4 border-t border-slate-800">
                <div className="px-4 flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs">
                    {user.name.charAt(0)}
                  </div>
                  <div className="text-sm font-bold text-white">
                    {user.name}
                  </div>
                </div>
                {canInviteClients && (
                  <button
                    onClick={() => {
                      inviteClient();
                      setIsMenuOpen(false);
                    }}
                    className="block w-full text-left px-4 py-3 rounded-lg text-sm font-bold text-emerald-300 bg-emerald-900/30 mb-2"
                  >
                    Invite client
                  </button>
                )}
                <button
                  onClick={() => {
                    onLogout();
                    setIsMenuOpen(false);
                  }}
                  className="block w-full text-left px-4 py-3 rounded-lg text-sm font-medium text-red-400 hover:bg-slate-800"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onLogin?.();
                  setIsMenuOpen(false);
                }}
                className="block w-full text-left px-4 py-3 rounded-lg text-base font-bold text-emerald-300 bg-slate-800/50 mt-2"
              >
                Login
              </button>
            )}
          </div>
        </div>
      )}
      {user?.role === "SuperAdmin" &&
        createPortal(
          <button
            type="button"
            onClick={onAdminClick}
            className="fixed bottom-24 right-4 z-40 rounded-full border border-slate-600 bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:bottom-6 lg:right-6"
          >
            Admin
          </button>,
          document.body,
        )}
    </header>
  );
};
