import { ActiveUsers } from './admin/ActiveUsers';

import React from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User } from '../types';

interface LandingPageProps {
    user: User | null;
    onSelectDashboard: (type: 'INVENTORY' | 'ANALYTICS') => void;
    inventoryCommunityCount: number;
    inventoryPropertyCount: number;
    search?: React.ReactNode;
}

export const LandingPage: React.FC<LandingPageProps> = ({ user, onSelectDashboard, inventoryCommunityCount, inventoryPropertyCount, search }) => {
    const { config } = useConfig();
const firstName = user?.name?.trim().split(' ')[0] || 'there';
const isGuest = !user;
const LockIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M16 11V7a4 4 0 00-8 0v4M6 11h12a1 1 0 011 1v8a1 1 0 01-1 1H6a1 1 0 01-1-1v-8a1 1 0 011-1z" />
    </svg>
);
const InfoTooltip = ({ label, children, accentClass = 'text-slate-500', mobileAlign = 'right-0' }: { label: string; children: React.ReactNode; accentClass?: string; mobileAlign?: 'left-0' | 'right-0' }) => (
    <span className="relative inline-flex" onClick={(event) => event.stopPropagation()}>
        <span
            className={`peer inline-flex h-7 w-7 items-center justify-center rounded-full border border-current/25 bg-white/80 dark:bg-slate-950/80 ${accentClass} shadow-sm transition-transform hover:scale-110`}
            aria-label={label}
        >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M12 21a9 9 0 100-18 9 9 0 000 18z" />
            </svg>
        </span>
        <span className={`pointer-events-none absolute ${mobileAlign} top-full z-30 mt-3 w-56 md:left-1/2 md:right-auto md:-translate-x-1/2 rounded-2xl border border-slate-200 bg-white p-4 text-left text-xs font-semibold normal-case tracking-normal text-slate-600 opacity-0 shadow-2xl transition-all duration-200 peer-hover:opacity-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300`}>
            {children}
        </span>
    </span>
);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center relative overflow-visible p-6">
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] bg-brand-primary opacity-10 rounded-full blur-[120px] animate-pulse-slow"></div>
                <div className="absolute bottom-[-20%] right-[-10%] w-[800px] h-[800px] bg-brand-accent opacity-10 rounded-full blur-[120px] animate-pulse-slow delay-100"></div>
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03]"></div>
            </div>

            {user?.role === 'SuperAdmin' && <aside className="relative z-20 mb-6 w-full self-end sm:w-80 xl:w-56 xl:absolute xl:right-6 xl:top-6 xl:mb-0"><ActiveUsers compact /></aside>}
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
                        <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/5 to-transparent rounded-[2.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                        {/* Top Right Info */}
                        <div className="absolute top-5 right-5 z-20">
                            <InfoTooltip label="Inventory summary" accentClass="text-brand-primary">
                                <span className="mt-2 block">
                                    Total {inventoryPropertyCount.toLocaleString()} properties
                                </span>
                            </InfoTooltip>
                        </div>

                        <div className="relative z-10 flex flex-col h-full">
                            <div className="mb-6">
                                <div className="w-16 h-16 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center group-hover:scale-110 transition-transform duration-500">
                                    <svg
                                        className="w-8 h-8"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="1.5"
                                            d="M3 10.5l9-7 9 7M5 10v9a1 1 0 001 1h4v-5h4v5h4a1 1 0 001-1v-9M8 21h8"
                                        />
                                    </svg>
                                </div>
                            </div>

                            <h3 className="mb-2 font-serif text-2xl font-bold text-slate-900 dark:text-white">
                                INVENTORY
                            </h3>

                            <p className="mb-8 text-sm text-slate-500 dark:text-slate-400">
                                Browse the listings on sale with price drop &amp; promo
                            </p>

                            <div className="mt-auto flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-brand-primary transition-all group-hover:gap-4">
                                Access Inventory <span className="text-lg">→</span>
                            </div>
                        </div>
                    </button>

                    {/* Sales Dashboard Button */}
                    <button
                    onClick={() => onSelectDashboard('ANALYTICS')}
                    className="group relative rounded-[2.5rem] border border-slate-200 bg-white p-8 text-left shadow-2xl transition-all duration-500 hover:-translate-y-2 hover:border-brand-accent/50 hover:shadow-brand-accent/20 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-accent/50"
                    >
                        <div className="absolute inset-0 rounded-[2.5rem] bg-gradient-to-br from-brand-accent/5 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                        {/* Top Right */}
                        <div className="absolute top-5 right-5 z-20 flex items-center gap-3">
                            <InfoTooltip label="Analytics summary" accentClass="text-brand-accent" mobileAlign={isGuest ? "left-0" : "right-0"}>
                                <span className="block font-black uppercase tracking-widest text-brand-accent">
                                    Analytics
                                </span>
                                <span className="mt-2 block">
                                    Includes the last 90 days of market analytics.
                                </span>
                            </InfoTooltip>

                            {isGuest && (
                                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300/60 bg-amber-300/20 px-4 py-2 text-[11px] font-black uppercase tracking-[0.22em] text-amber-600 dark:text-amber-200">
                                    <LockIcon className="h-5 w-5" />
                                    Sign-in required
                                </div>
                            )}
                        </div>

                        <div className="relative z-10 flex h-full flex-col">
                            <div className="mb-6">
                                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-accent/10 text-brand-accent transition-transform duration-500 group-hover:scale-110">
                                    <svg
                                        className="h-8 w-8"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth="1.5"
                                            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                                        />
                                    </svg>
                                </div>
                            </div>

                            <h3 className="mb-2 font-serif text-2xl font-bold text-slate-900 dark:text-white">
                                ANALYTICS
                            </h3>

                            <p className="mb-8 text-sm text-slate-500 dark:text-slate-400">
                                Analyze sold data, identify market trends, and review historical performance.
                            </p>

                            <div className="mt-auto flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-brand-accent transition-all group-hover:gap-4">
                                {isGuest && <LockIcon className="h-6 w-6" />}
                                {isGuest ? "Unlock Analytics" : "Access Analytics"}
                                <span className="text-lg">→</span>
                        </div>
                    </div>
                </button>
                </div>

                {search && <section aria-label="Home property search" className="relative z-30 mx-auto w-full max-w-3xl text-left">{search}</section>}
                <div className="text-xs text-slate-600 dark:text-slate-300 font-medium tracking-wide">
                    {user ? `Authorized Access: ${user.role} Level` : 'Public inventory access is open. Account required for analytics, saved properties, and reports.'}
                </div>
            </div>
        </div>
    );
};
