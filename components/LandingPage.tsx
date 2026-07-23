
import React from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User } from '../types';

interface LandingPageProps {
    user: User | null;
    onSelectDashboard: (type: 'INVENTORY' | 'ANALYTICS') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ user, onSelectDashboard }) => {
    const { config } = useConfig();
const firstName = user?.name?.trim().split(' ')[0] || 'there';
const isGuest = !user;
const LockIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M6 11h12a1 1 0 011 1v8a1 1 0 01-1 1H6a1 1 0 01-1-1v-8a1 1 0 011-1z" />
    </svg>
);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden p-6">
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] bg-brand-primary opacity-10 rounded-full blur-[120px] animate-pulse-slow"></div>
                <div className="absolute bottom-[-20%] right-[-10%] w-[800px] h-[800px] bg-brand-accent opacity-10 rounded-full blur-[120px] animate-pulse-slow delay-100"></div>
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03]"></div>
            </div>

            <div className="relative z-10 max-w-10xl w-full text-center space-y-12">
                {/* Header */}
                <div className="space-y-4 animate-fade-in">
                    <h1 className="text-5xl md:text-7xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">
                        {`Welcome, ${firstName}!`}
                    </h1>
                    <p className="text-lg text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                        Explore public inventory instantly, or sign in to unlock analytics and saved property tools.
                    </p>
                </div>

                {/* Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-3xl mx-auto">
                    {/* Inventory Dashboard Button */}
                    <button
                        onClick={() => onSelectDashboard('INVENTORY')}
                        className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-800 shadow-2xl hover:shadow-brand-primary/20 hover:border-brand-primary/50 dark:hover:border-brand-primary/50 transition-all duration-500 text-left hover:-translate-y-2"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 to-transparent rounded-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                        <div className="relative z-10 flex flex-col h-full">
                            <div className="w-16 h-16 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
                                    d="M3 10.5l9-7 9 7M5 10v9a1 1 0 001 1h4v-5h4v5h4a1 1 0 001-1v-9M8 21h8" />
                                </svg>
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2 font-serif">INVENTORY</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">
                                Browse the listings on sale with price drop & promo
                            </p>
                            <div className="mt-auto flex items-center text-sm font-bold text-brand-primary uppercase tracking-widest group-hover:gap-4 gap-2 transition-all">
                                Access Inventory <span className="text-lg">→</span>
                            </div>
                        </div>
                    </button>

                    {/* Sales Dashboard Button */}
                    <button
                        onClick={() => onSelectDashboard('ANALYTICS')}
                        className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-800 shadow-2xl hover:shadow-brand-accent/20 hover:border-brand-accent/50 dark:hover:border-brand-accent/50 transition-all duration-500 text-left hover:-translate-y-2"
                    >
                        {isGuest && (
                            <div className="absolute right-6 top-6 z-20 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.22em] text-amber-600 dark:text-amber-200">
                                <LockIcon className="h-3.5 w-3.5" /> Sign-in required
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-br from-brand-accent/5 to-transparent rounded-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                        <div className="relative z-10 flex flex-col h-full">
                            <div className="w-16 h-16 rounded-2xl bg-brand-accent/10 text-brand-accent flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2 font-serif">ANALYTICS</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">
                                Analyze sold data, track market trends, and review historical performance.
                            </p>
                            <div className="mt-auto flex items-center text-sm font-bold text-brand-accent uppercase tracking-widest group-hover:gap-4 gap-2 transition-all">
                                {isGuest && <LockIcon className="h-4 w-4" />} Unlock Analytics <span className="text-lg">→</span>
                            </div>
                        </div>
                    </button>
                </div>

                <div className="text-xs text-slate-400 dark:text-slate-600 font-medium tracking-wide">
                    {user ? `Authorized Access: ${user.role} Level` : 'Public inventory access is open. Account required for analytics, saved properties, and reports.'}
                </div>
            </div>
        </div>
    );
};
