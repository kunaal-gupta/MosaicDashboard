
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';

// --- Mock Database ---
const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', persona: 'Agent' },
    // ... additional users
];

const INITIAL_PARTNERS: Partner[] = [
    { 
        id: '1', slug: 'apex-homes', companyName: 'Apex Homes', contactName: 'David Miller', email: 'info@apexhomes.com', domain: 'apex.mozaic.ca', status: 'Live',
        brandConfig: { 
            companyName: 'Apex Homes', logoUrl: null, primaryColor: '#2563eb', secondaryColor: '#1e293b', accentColor: '#f97316', 
            fontHeading: 'Montserrat', fontBody: 'Open Sans', borderRadius: '4px',
            agent: { ...AGENT_DATA, name: 'David Miller', email: 'david@apexhomes.com' }, terms: TERMS_TEXT 
        }
    },
    // ... additional partners
];

interface AdminPanelProps {
    user: User;
    onExit: () => void;
}

type Tab = 'DASHBOARD' | 'BRANDING' | 'TEAM' | 'PARTNERS';

const FONT_OPTIONS = [
    { name: 'Outfit', type: 'Sans Serif' },
    { name: 'Plus Jakarta Sans', type: 'Sans Serif' },
    { name: 'Inter', type: 'Sans Serif' },
    { name: 'Roboto', type: 'Sans Serif' },
    { name: 'Open Sans', type: 'Sans Serif' },
    { name: 'Lato', type: 'Sans Serif' },
    { name: 'Montserrat', type: 'Sans Serif' },
    { name: 'Playfair Display', type: 'Serif' },
    { name: 'Merriweather', type: 'Serif' },
    { name: 'Roboto Slab', type: 'Serif' },
];

const RADIUS_OPTIONS = [
    { label: 'Square', value: '0px' },
    { label: 'Slight', value: '0.25rem' }, // 4px
    { label: 'Rounded', value: '0.5rem' }, // 8px
    { label: 'Soft', value: '1rem' }, // 16px
    { label: 'Super', value: '1.5rem' }, // 24px
];

export const AdminPanel: React.FC<AdminPanelProps> = ({ user: currentUser, onExit }) => {
    const { config, updateConfig } = useConfig();
    const [activeTab, setActiveTab] = useState<Tab>('DASHBOARD');
    
    const [users, setUsers] = useState<User[]>(INITIAL_USERS);
    const [partners, setPartners] = useState<Partner[]>(INITIAL_PARTNERS);

    const currentPartner = currentUser.partnerId ? partners.find(p => p.id === currentUser.partnerId) : null;

    const [activeBrandConfig, setActiveBrandConfig] = useState<BrandConfig>(
        currentPartner?.brandConfig || config
    );
    
    const handleUpdateBrand = (newConfig: Partial<BrandConfig>) => {
        const updated = { ...activeBrandConfig, ...newConfig };
        setActiveBrandConfig(updated);
        updateConfig(newConfig); // Live update context
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => handleUpdateBrand({ logoUrl: reader.result as string });
            reader.readAsDataURL(file);
        }
    };

    const BrandingView = () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in h-full">
            <div className="lg:col-span-5 space-y-6 overflow-y-auto custom-scrollbar pr-2 h-full pb-20">
                
                {/* 1. Brand Identity */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-700 pb-2">Brand Identity</h3>
                    <div className="space-y-5">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-2">Organization Name</label>
                            <input 
                                type="text" 
                                value={activeBrandConfig.companyName} 
                                onChange={(e) => handleUpdateBrand({ companyName: e.target.value })} 
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-2">Primary Logo</label>
                            <div className="flex items-center gap-4">
                                <div className="w-20 h-20 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center p-2">
                                    {activeBrandConfig.logoUrl ? <img src={activeBrandConfig.logoUrl} className="max-w-full max-h-full object-contain" /> : <span className="text-xs text-slate-400">No Logo</span>}
                                </div>
                                <div>
                                    <button className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold hover:bg-slate-200 transition-colors relative overflow-hidden">
                                        <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={handleLogoUpload} accept="image/*" />
                                        Upload New
                                    </button>
                                    <p className="text-[10px] text-slate-400 mt-2">Recommended: 512x512 PNG</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2. Color Palette */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-700 pb-2">Color Palette</h3>
                    <div className="space-y-6">
                        {[
                            { label: 'Primary Brand', desc: 'Main actions, headers, active states.', key: 'primaryColor' },
                            { label: 'Secondary / Dark', desc: 'Sidebar backgrounds, footers, text.', key: 'secondaryColor' },
                            { label: 'Accent / Warning', desc: 'Badges, alerts, highlights.', key: 'accentColor' }
                        ].map((item: any) => (
                            <div key={item.key} className="flex items-center justify-between">
                                <div>
                                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">{item.label}</h4>
                                    <p className="text-xs text-slate-400">{item.desc}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-mono text-slate-500">{(activeBrandConfig as any)[item.key]}</span>
                                    <input type="color" value={(activeBrandConfig as any)[item.key]} onChange={(e) => handleUpdateBrand({ [item.key]: e.target.value })} className="w-10 h-10 rounded-lg border-0 cursor-pointer" />
                                </div>
                            </div>
                        ))}
                        
                        {/* Gradient Preview */}
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                            <label className="block text-xs font-semibold text-slate-500 mb-2">Gradient Preview</label>
                            <div 
                                className="h-12 w-full rounded-xl flex items-center justify-center text-white text-xs font-bold shadow-inner"
                                style={{ background: `linear-gradient(135deg, ${activeBrandConfig.accentColor} 0%, ${activeBrandConfig.primaryColor} 100%)` }}
                            >
                                BRAND GRADIENT
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. Typography & Styling */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-700 pb-2">Interface Styling</h3>
                    
                    <div className="space-y-6">
                        {/* Fonts */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Headings Font</label>
                                <select 
                                    value={activeBrandConfig.fontHeading || 'Outfit'} 
                                    onChange={(e) => handleUpdateBrand({ fontHeading: e.target.value })}
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:border-emerald-500"
                                >
                                    {FONT_OPTIONS.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Body Font</label>
                                <select 
                                    value={activeBrandConfig.fontBody || 'Plus Jakarta Sans'} 
                                    onChange={(e) => handleUpdateBrand({ fontBody: e.target.value })}
                                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:border-emerald-500"
                                >
                                    {FONT_OPTIONS.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Corner Radius */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-3">Corner Roundness</label>
                            <div className="flex gap-2">
                                {RADIUS_OPTIONS.map((opt) => (
                                    <button 
                                        key={opt.value}
                                        onClick={() => handleUpdateBrand({ borderRadius: opt.value })}
                                        className={`flex-1 py-2 text-xs font-bold border transition-all ${activeBrandConfig.borderRadius === opt.value ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-md' : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-slate-400'}`}
                                        style={{ borderRadius: opt.value === '0px' ? '4px' : opt.value }}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Live Preview */}
            <div className="lg:col-span-7 bg-slate-100 dark:bg-slate-950 rounded-2xl border-[6px] border-slate-200 dark:border-slate-800 overflow-hidden shadow-inner flex flex-col relative">
                <div className="bg-slate-200 dark:bg-slate-800 px-4 py-2 flex items-center justify-between border-b border-slate-300 dark:border-slate-700">
                    <span className="text-[10px] font-bold uppercase text-slate-500">Live Component Preview</span>
                    <div className="flex gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-red-400"></div><div className="w-2.5 h-2.5 rounded-full bg-amber-400"></div><div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div></div>
                </div>
                
                <div className="flex-1 p-8 overflow-y-auto flex flex-col gap-8 items-center justify-center relative">
                    {/* Background Pattern */}
                    <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: `radial-gradient(${activeBrandConfig.primaryColor} 1px, transparent 1px)`, backgroundSize: '20px 20px' }}></div>

                    {/* Mock Header */}
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 shadow-xl border border-slate-100 dark:border-slate-700 p-4 flex items-center justify-between" style={{ borderRadius: activeBrandConfig.borderRadius }}>
                        <div className="flex items-center gap-3">
                             <div className="w-10 h-10 flex items-center justify-center text-white font-bold" style={{ borderRadius: `calc(${activeBrandConfig.borderRadius || '1rem'} * 0.5)`, background: `linear-gradient(135deg, ${activeBrandConfig.accentColor}, ${activeBrandConfig.primaryColor})` }}>
                                 {activeBrandConfig.companyName.charAt(0)}
                             </div>
                             <span className="font-bold text-lg" style={{ fontFamily: activeBrandConfig.fontHeading }}>{activeBrandConfig.companyName}</span>
                        </div>
                        <button className="px-4 py-1.5 text-xs font-bold text-white shadow-lg transform hover:-translate-y-0.5 transition-transform" style={{ backgroundColor: activeBrandConfig.primaryColor, borderRadius: activeBrandConfig.borderRadius, fontFamily: activeBrandConfig.fontBody }}>
                            Contact Us
                        </button>
                    </div>

                    {/* Mock Card */}
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" style={{ borderRadius: activeBrandConfig.borderRadius }}>
                        <div className="h-28 relative" style={{ backgroundColor: activeBrandConfig.secondaryColor }}>
                            <div className="absolute inset-0 opacity-20" style={{ background: `linear-gradient(135deg, ${activeBrandConfig.accentColor}, ${activeBrandConfig.primaryColor})` }}></div>
                            <div className="absolute -bottom-8 left-6 w-20 h-20 border-4 border-white dark:border-slate-900 bg-slate-200 overflow-hidden shadow-md" style={{ borderRadius: `calc(${activeBrandConfig.borderRadius || '1rem'} * 0.75)` }}>
                                <img src={activeBrandConfig.agent.imageUrl} className="w-full h-full object-cover" />
                            </div>
                        </div>
                        <div className="pt-10 px-6 pb-6">
                            <h3 className="font-bold text-xl text-slate-900 dark:text-white" style={{ fontFamily: activeBrandConfig.fontHeading }}>{activeBrandConfig.agent.name}</h3>
                            <p className="text-xs text-slate-500 uppercase tracking-wide mb-6" style={{ fontFamily: activeBrandConfig.fontBody }}>{activeBrandConfig.agent.title}</p>
                            
                            <div className="space-y-3">
                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full w-2/3" style={{ backgroundColor: activeBrandConfig.accentColor }}></div>
                                </div>
                                <div className="flex justify-between text-xs text-slate-400">
                                    <span>Response Rate</span>
                                    <span style={{ color: activeBrandConfig.primaryColor, fontWeight: 'bold' }}>98%</span>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button className="flex-1 py-3 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all" style={{ background: `linear-gradient(135deg, ${activeBrandConfig.accentColor} 0%, ${activeBrandConfig.primaryColor} 100%)`, borderRadius: activeBrandConfig.borderRadius, fontFamily: activeBrandConfig.fontBody }}>Call Now</button>
                                <button className="flex-1 py-3 bg-slate-50 text-slate-700 font-bold text-sm border border-slate-200 hover:bg-slate-100 transition-all" style={{ borderRadius: activeBrandConfig.borderRadius, fontFamily: activeBrandConfig.fontBody }}>Message</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    const SidebarItem = ({ icon, label, tab }: any) => (
        <button onClick={() => setActiveTab(tab)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${activeTab === tab ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>{icon}<span className="font-medium text-sm tracking-wide">{label}</span></button>
    );

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-50 dark:bg-slate-950 flex font-sans">
            <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800">
                <div className="p-6">
                    <div className="flex items-center gap-3 text-white mb-8">
                        <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center font-bold">M</div>
                        <span className="font-serif font-bold text-lg tracking-tight">MOZAIC<span className="text-emerald-500">ADMIN</span></span>
                    </div>
                    <nav className="space-y-2">
                        <SidebarItem tab="DASHBOARD" label="Overview" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>} />
                        <SidebarItem tab="BRANDING" label="Branding & Identity" icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>} />
                    </nav>
                </div>
                <div className="mt-auto p-6 border-t border-slate-800">
                    <button onClick={onExit} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors w-full">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                        <span className="text-sm font-bold">Exit to Dashboard</span>
                    </button>
                </div>
            </aside>
            <main className="flex-1 overflow-hidden flex flex-col">
                <header className="bg-white dark:bg-slate-900 h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8">
                     <h1 className="text-sm font-bold text-slate-400 uppercase tracking-widest">{activeTab.replace('_', ' ')}</h1>
                     <div className="flex items-center gap-4"><div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold">{currentUser.name.charAt(0)}</div></div>
                </header>
                <div className="flex-1 overflow-auto p-8 bg-slate-50 dark:bg-slate-950">
                    {activeTab === 'DASHBOARD' && <div className="text-center p-10 text-slate-500">Dashboard View</div>}
                    {activeTab === 'BRANDING' && <BrandingView />}
                </div>
            </main>
        </div>
    );
};
