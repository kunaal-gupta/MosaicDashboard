
import React, { useState } from 'react';
import { useConfig } from '../contexts/ConfigContext';

interface HeaderProps {
  isDarkMode: boolean;
  toggleTheme: () => void;
  onNavigate?: (mode: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ isDarkMode, toggleTheme, onNavigate }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { config } = useConfig();

  // Custom Logo that adapts to brand colors if no image is uploaded
  const PlaceholderLogo = () => (
    <svg width="48" height="40" viewBox="0 0 48 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-md">
      {/* Left Hexagon - Accent Color */}
      <path d="M14 2L22 6.6V15.8L14 20.4L6 15.8V6.6L14 2Z" fill="var(--brand-accent)" fillOpacity="0.9" />
      {/* Middle Hexagon - Mix/Overlay (Simulated with opacity/blend) */}
      <path d="M24 2L32 6.6V15.8L24 20.4L16 15.8V6.6L24 2Z" fill="var(--brand-primary)" fillOpacity="0.5" style={{ mixBlendMode: 'multiply' }} />
      {/* Right Hexagon - Primary Color */}
      <path d="M34 2L42 6.6V15.8L34 20.4L26 15.8V6.6L34 2Z" fill="var(--brand-primary)" fillOpacity="0.9" style={{ mixBlendMode: 'multiply' }} />
    </svg>
  );

  return (
    <header className="bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl shadow-sm border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 transition-colors duration-300">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20">
          <div className="flex items-center cursor-pointer group" onClick={() => onNavigate && onNavigate('HOME')}>
            <div className="flex-shrink-0 flex items-center gap-3">
              {config.logoUrl ? (
                 <img src={config.logoUrl} alt={config.companyName} className="h-10 w-auto object-contain" />
              ) : (
                <div className="relative w-12 h-10 transition-transform group-hover:scale-105 duration-300">
                    <PlaceholderLogo />
                </div>
              )}
              <div>
                <span className="block font-serif font-bold text-2xl tracking-tight text-slate-900 dark:text-white leading-none">
                  {config.companyName.toUpperCase()}
                </span>
                <span className="block text-[10px] uppercase tracking-[0.25em] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  Realty Group
                </span>
              </div>
            </div>
          </div>
          
          <div className="hidden md:flex items-center space-x-8">
            <nav className="flex gap-1 text-sm font-medium text-slate-600 dark:text-slate-300">
              <button onClick={() => onNavigate && onNavigate('HOME')} className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-brand-primary dark:hover:text-white transition-all">Home</button>
              <button onClick={() => onNavigate && onNavigate('SEARCH')} className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-brand-primary dark:hover:text-white transition-all flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                Inventory Search
              </button>
              <button className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-brand-primary dark:hover:text-white transition-all">Communities</button>
            </nav>

            <div className="flex items-center gap-4 pl-6 border-l border-slate-200 dark:border-slate-800 h-8 my-auto">
                {/* Theme Toggle */}
                <button 
                  onClick={toggleTheme}
                  className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none"
                  aria-label="Toggle Dark Mode"
                >
                  {isDarkMode ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                    </svg>
                  )}
                </button>

                <button className="bg-brand-gradient hover:bg-brand-gradient-hover text-white px-6 py-2.5 rounded-full text-sm font-bold shadow-lg shadow-purple-500/20 transition-all hover:-translate-y-0.5 active:scale-95">
                  Contact Us
                </button>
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
            <button onClick={() => { onNavigate && onNavigate('HOME'); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800">Home</button>
            <button onClick={() => { onNavigate && onNavigate('SEARCH'); setIsMenuOpen(false); }} className="block w-full text-left px-4 py-3 rounded-lg text-base font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800">Search</button>
            <button className="block w-full text-left px-4 py-3 rounded-lg text-base font-bold text-brand-primary bg-slate-50 dark:bg-slate-800/50 mt-2">Contact Us</button>
          </div>
        </div>
      )}
    </header>
  );
};
