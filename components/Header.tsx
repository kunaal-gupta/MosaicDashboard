
import React, { useState } from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User } from '../types';

interface HeaderProps {
  isDarkMode: boolean;
  toggleTheme: () => void;
  onNavigate?: (mode: string) => void;
  user: User | null;
  onAdminClick: () => void;
  onLogout: () => void;
  showNav?: boolean;
  currentDashboard?: 'INVENTORY' | 'ANALYTICS' ;
  onSwitchDashboard?: (type: 'INVENTORY' | 'ANALYTICS') => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  isDarkMode, 
  toggleTheme, 
  onNavigate, 
  user, 
  onAdminClick, 
  onLogout, 
  showNav = true,
  currentDashboard,
  onSwitchDashboard
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { config } = useConfig();

  const PlaceholderLogo = () => (
    <svg width="48" height="40" viewBox="0 0 48 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-md">
      <path d="M14 2L22 6.6V15.8L14 20.4L6 15.8V6.6L14 2Z" fill="var(--brand-accent)" fillOpacity="0.9" />
      <path d="M24 2L32 6.6V15.8L24 20.4L16 15.8V6.6L24 2Z" fill="var(--brand-primary)" fillOpacity="0.5" style={{ mixBlendMode: 'multiply' }} />
      <path d="M34 2L42 6.6V15.8L34 20.4L26 15.8V6.6L34 2Z" fill="var(--brand-primary)" fillOpacity="0.9" style={{ mixBlendMode: 'multiply' }} />
    </svg>
  );

  const canAccessAdmin = Boolean(user && user.role !== 'Builder/Client');
  const adminButtonLabel = user?.role === 'Agent' ? 'Invite Clients' : 'Admin';

  return (
<header className="bg-slate-50/80 dark:bg-slate-800/60 backdrop-blur-xl shadow-sm border-b border-slate-200 dark:border-slate-700 sticky top-0 z-50 transition-colors duration-300">    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">

    <div className="flex justify-between h-20">
          <div className="flex items-center cursor-pointer group" onClick={() => onNavigate && onNavigate('HOME')}>
            <div className="flex-shrink-0 flex items-center gap-3">
              {config.logoUrl ? (
                 <img src={config.logoUrl} alt={config.companyName} className="h-16 w-auto object-contain" />
              ) : (
                <div className="relative w-12 h-10 transition-transform group-hover:scale-105 duration-300">
                    <PlaceholderLogo />
                </div>
              )}
              <div>
                {/*<span className="block font-serif font-bold text-2xl tracking-tight text-slate-900 dark:text-white leading-none">*/}
                {/*  {config.companyName.toUpperCase()}*/}
                {/*</span>*/}
                <span className="block text-[10px] uppercase tracking-[0.25em] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                </span>
              </div>
            </div>
          </div>
          
          <div className="hidden md:flex items-center space-x-8">
            {showNav && (
                <nav className="flex gap-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                <button onClick={() => onNavigate && onNavigate('HOME')} className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-brand-primary dark:hover:text-white transition-all">Home</button>
                <button onClick={() => onNavigate && onNavigate('SEARCH')} className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-brand-primary dark:hover:text-white transition-all flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                    {currentDashboard === 'SALES' ? 'Map Search' : 'Map Search'}
                </button>
                <button onClick={() => onNavigate && onNavigate('FAVORITES')} className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-rose-500 dark:hover:text-rose-400 transition-all">
                    My Properties
                </button>
                </nav>
            )}

            <div className={`flex items-center gap-4 ${showNav ? 'pl-6 border-l border-slate-200 dark:border-slate-800' : ''} h-8 my-auto`}>
                {currentDashboard && onSwitchDashboard && (
                    <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1 mr-2">
                        <button
                            onClick={() => onSwitchDashboard('INVENTORY')}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${currentDashboard === 'INVENTORY' ? 'bg-white dark:bg-slate-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                        >
                            Inventory
                        </button>
                        <button
                            onClick={() => onSwitchDashboard('SALES')}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${currentDashboard === 'SALES' ? 'bg-white dark:bg-slate-600 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                        >
                            Analytics
                        </button>
                    </div>
                )}

                <button
                    onClick={toggleTheme}
                    aria-label="Toggle light and dark theme"
                    className="group relative inline-flex items-center gap-2 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-800/80 px-2 py-1 shadow-sm hover:shadow-md transition-all"
                >
                    <div className={`absolute top-1 bottom-1 w-[calc(50%-0.25rem)] rounded-full bg-slate-900 dark:bg-white transition-transform duration-300 ${isDarkMode ? 'translate-x-[calc(100%+0.1rem)]' : 'translate-x-0'}`} />
                    <span className={`relative z-10 inline-flex items-center justify-center w-7 h-7 rounded-full transition-colors ${!isDarkMode ? 'text-white' : 'text-slate-500 dark:text-slate-300'}`}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                    </span>
                    <span className={`relative z-10 inline-flex items-center justify-center w-7 h-7 rounded-full transition-colors ${isDarkMode ? 'text-slate-900' : 'text-slate-400'}`}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                    </span>
                </button>

                {user && (
                    <div className="flex items-center gap-2">
                        {canAccessAdmin && (
                            <button onClick={onAdminClick} className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors">
                                {adminButtonLabel}
                            </button>
                        )}
                        <button onClick={onLogout} className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 p-2 rounded-full transition-colors" title="Logout">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                        </button>
                    </div>
                )}
            </div>
          </div>

          <div className="-mr-2 flex items-center md:hidden gap-4">
             <button 
                onClick={toggleTheme}
                className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {isDarkMode ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                )}
              </button>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="bg-slate-100 dark:bg-slate-800 inline-flex items-center justify-center p-2 rounded-md text-slate-500 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white focus:outline-none"
            >
              <span className="sr-only">Open main menu</span>
              <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={isMenuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 animate-slide-up">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            {showNav && (
                <>
                    <button onClick={() => { onNavigate && onNavigate('HOME'); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800">Home</button>
                    <button onClick={() => { onNavigate && onNavigate('SEARCH'); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800">
                        {currentDashboard === 'SALES' ? 'Market Search' : 'Search'}
                    </button>
                    <button onClick={() => { onNavigate && onNavigate('FAVORITES'); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800">
                        My Properties
                    </button>
                </>
            )}
            
            {currentDashboard && onSwitchDashboard && (
                <div className="px-4 py-2 flex gap-2">
                    <button onClick={() => { onSwitchDashboard('INVENTORY'); setIsMenuOpen(false); }} className={`flex-1 py-2 text-xs font-bold rounded-lg border ${currentDashboard === 'INVENTORY' ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-700 dark:border-slate-700' : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}>Inventory</button>
                    <button onClick={() => { onSwitchDashboard('SALES'); setIsMenuOpen(false); }} className={`flex-1 py-2 text-xs font-bold rounded-lg border ${currentDashboard === 'SALES' ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-700 dark:border-slate-700' : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}>Sales</button>
                </div>
            )}

            {user ? (
               <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                   <div className="px-4 flex items-center gap-3 mb-4">
                       <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs">{user.name.charAt(0)}</div>
                       <div className="text-sm font-bold text-slate-900 dark:text-white">{user.name}</div>
                   </div>
                   {canAccessAdmin && (
                        <button onClick={() => { onAdminClick(); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 mb-2">{user?.role === 'Agent' ? 'Invite Clients' : 'Admin Dashboard'}</button>
                   )}
                   <button onClick={() => { onLogout(); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-sm font-medium text-red-500 hover:bg-slate-50 dark:hover:bg-slate-800">Sign Out</button>
               </div>
            ) : (
               <button className="block w-full text-left px-4 py-3 rounded-lg text-base font-bold text-brand-primary bg-slate-50 dark:bg-slate-800/50 mt-2">Contact Us</button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
