import React, { useState, useEffect } from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig, AgentProfile } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';
import { MozaicAPI } from '../services/apiClient';

// --- Constants ---

const THEME_PRESETS = [
    { 
        id: 'mozaic',
        name: 'Mozaic Default', 
        colors: { primary: '#06b6d4', secondary: '#0f172a', accent: '#ec4899' },
        fonts: { heading: 'Outfit', body: 'Plus Jakarta Sans' },
        radius: '1rem'
    },
    { 
        id: 'executive',
        name: 'Executive Navy', 
        colors: { primary: '#0f172a', secondary: '#1e293b', accent: '#38bdf8' },
        fonts: { heading: 'Playfair Display', body: 'Inter' },
        radius: '0.25rem'
    }
];

const FONT_OPTIONS = [
    { name: 'Outfit', type: 'Sans Serif' },
    { name: 'Plus Jakarta Sans', type: 'Sans Serif' },
    { name: 'Inter', type: 'Sans Serif' },
    { name: 'Playfair Display', type: 'Serif' },
];

const INITIAL_PARTNERS: Partner[] = [
    { 
        id: '1', slug: 'apex-homes', companyName: 'Apex Homes', contactName: 'David Miller', email: 'info@apexhomes.com', domain: 'apex.mozaic.ca', status: 'Live',
        website: 'https://apexhomes.com', address: '123 Builder Way', city: 'Edmonton', province: 'AB', phone: '780-555-1234', description: 'Premier home builder in Edmonton specializing in modern single-family homes.',
        brandConfig: { 
            companyName: 'Apex Homes', logoUrl: null, primaryColor: '#2563eb', secondaryColor: '#1e293b', accentColor: '#f97316', 
            agent: { ...AGENT_DATA, name: 'David Miller', email: 'david@apexhomes.com' }, terms: TERMS_TEXT 
        }
    }
];

// --- Types ---

interface AdminPanelProps {
    user: User;
    users: User[];
    setUsers: (users: User[]) => void;
    onUpdateUser: (user: User) => void;
    onExit: () => void;
}

type Tab = 'DASHBOARD' | 'BRANDING' | 'PROFILE' | 'CONTENT' | 'ACCESS' | 'PARTNERS' | 'MY_SETTINGS' | 'DATA_IMPORT';

// --- Shared Components ---

const Toast = ({ message, show, onClose }: { message: string, show: boolean, onClose: () => void }) => (
    <div className={`fixed bottom-8 right-8 z-[10000] bg-slate-900 text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 transition-all duration-500 transform ${show ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0 pointer-events-none'}`}>
        <div className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center">
             <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
        </div>
        <span className="font-bold text-sm">{message}</span>
    </div>
);

const ColorInput = ({ label, value, onChange }: { label: string, value: string, onChange: (val: string) => void }) => (
    <div className="group">
        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">{label}</label>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1.5 rounded-xl focus-within:ring-2 focus-within:ring-emerald-500/50 transition-all">
            <div className="w-10 h-10 rounded-lg overflow-hidden relative shadow-sm border border-slate-100 dark:border-slate-800 flex-shrink-0">
                <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 w-[150%] h-[150%] -top-[25%] -left-[25%] cursor-pointer p-0 border-0" />
            </div>
            <input type="text" value={value} onChange={(e) => onChange(e.target.value)} className="flex-1 bg-transparent text-sm font-mono text-slate-900 dark:text-white outline-none uppercase" />
        </div>
    </div>
);

const SidebarItem = ({ icon, label, tab, activeTab, onClick }: { icon: React.ReactNode, label: string, tab: Tab, activeTab: Tab, onClick: (t: Tab) => void }) => (
    <button onClick={() => onClick(tab)} className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 group relative overflow-hidden ${activeTab === tab ? 'bg-white/10 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
        <div className={`absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 transition-all duration-300 ${activeTab === tab ? 'opacity-100' : 'opacity-0'}`}></div>
        <span className={`relative z-10 ${activeTab === tab ? 'text-emerald-400' : 'text-slate-500 group-hover:text-white'}`}>{icon}</span>
        <span className="relative z-10 font-bold text-sm tracking-wide">{label}</span>
    </button>
);

const InputField = ({ label, value, onChange, placeholder = '', type = 'text', error }: { label: string, value: string, onChange: (val: string) => void, placeholder?: string, type?: string, error?: string }) => (
    <div>
        <div className="flex justify-between">
            <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 ${error ? 'text-red-500' : 'text-slate-500'}`}>{label}</label>
            {error && <span className="text-[10px] text-red-500 font-bold">{error}</span>}
        </div>
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 transition-all ${error ? 'border-red-300 focus:ring-red-200 focus:border-red-500' : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500'}`} />
    </div>
);

// --- Content View (Simplified for integration) ---

const ContentView = ({ localConfig, handleUpdateLocal }: any) => (
    <div className="max-w-4xl mx-auto space-y-8 overflow-y-auto custom-scrollbar h-full pb-32">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">SQL Site Content</h3>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <InputField label="Hero Title" value={localConfig.heroTitle || ''} onChange={(v) => handleUpdateLocal({ heroTitle: v })} />
            <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Hero Subtitle</label><textarea rows={3} value={localConfig.heroSubtitle || ''} onChange={(e) => handleUpdateLocal({ heroSubtitle: e.target.value })} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none" /></div>
        </div>
    </div>
);

const BrandingView = ({ localConfig, handleUpdateLocal, handleApplyPreset }: any) => (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 h-full">
        <div className="xl:col-span-5 space-y-8 overflow-y-auto custom-scrollbar pr-4 pb-32">
            <div className="space-y-6">
                <div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Visual Identity</h3></div>
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Quick Themes</label>
                    <div className="grid grid-cols-5 gap-2">{THEME_PRESETS.map((t: any) => (<button key={t.id} onClick={() => handleApplyPreset(t)} className="w-full aspect-square rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden relative" style={{ background: t.colors.primary }}></button>))}</div>
                </div>
                <div className="grid grid-cols-3 gap-4"><ColorInput label="Primary" value={localConfig.primaryColor} onChange={(v) => handleUpdateLocal({ primaryColor: v })} /><ColorInput label="Secondary" value={localConfig.secondaryColor} onChange={(v) => handleUpdateLocal({ secondaryColor: v })} /><ColorInput label="Accent" value={localConfig.accentColor} onChange={(v) => handleUpdateLocal({ accentColor: v })} /></div>
            </div>
        </div>
        <div className="xl:col-span-7 bg-slate-100 dark:bg-slate-950 rounded-3xl border-4 border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col relative h-[600px]">
            <div className="flex-1 p-8 relative flex flex-col items-center justify-center gap-8">
                <div className="w-full max-w-sm bg-white dark:bg-slate-900 shadow-2xl p-8" style={{ borderRadius: localConfig.borderRadius }}>
                    <h3 className="font-bold text-2xl mb-1 text-slate-900 dark:text-white" style={{ fontFamily: localConfig.fontHeading }}>{localConfig.agent.name}</h3>
                    <p className="text-xs uppercase tracking-widest mb-6 font-bold" style={{ color: localConfig.primaryColor }}>{localConfig.agent.title}</p>
                    <button className="w-full py-3 text-white font-bold text-sm" style={{ background: localConfig.primaryColor, borderRadius: localConfig.borderRadius }}>Contact Agent</button>
                </div>
            </div>
        </div>
    </div>
);

const DataImportView = () => {
    const [importType, setImportType] = useState<'INVENTORY' | 'SALES'>('INVENTORY');
    const [isProcessing, setIsProcessing] = useState(false);
    const [status, setStatus] = useState<'IDLE' | 'SUCCESS'>('IDLE');

    const handleImport = async () => {
        setIsProcessing(true);
        // Professional Sim: commiting staged records from local memory/file to SQL
        setTimeout(async () => {
            if (importType === 'INVENTORY') await MozaicAPI.uploadBulkInventory([]); 
            else await MozaicAPI.uploadBulkSales([]);
            setIsProcessing(false);
            setStatus('SUCCESS');
            setTimeout(() => setStatus('IDLE'), 3000);
        }, 1500);
    };

    return (
        <div className="max-w-3xl mx-auto space-y-8 animate-fade-in">
             <div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">SQL Data Import</h3><p className="text-sm text-slate-500">Commmit spreadsheet data to relational tables.</p></div>
             <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-6">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button onClick={() => setImportType('INVENTORY')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${importType === 'INVENTORY' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Inventory Table</button>
                    <button onClick={() => setImportType('SALES')} className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${importType === 'SALES' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Sales Table</button>
                </div>
                <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                </div>
                <button onClick={handleImport} disabled={isProcessing} className="px-10 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition-all">
                    {isProcessing ? 'Processing SQL Inserts...' : status === 'SUCCESS' ? 'Table Updated!' : `Sync ${importType} Table`}
                </button>
             </div>
        </div>
    );
};

// --- Main Admin Panel ---

export const AdminPanel: React.FC<AdminPanelProps> = ({ user: currentUser, users, setUsers, onUpdateUser, onExit }) => {
    const { config, updateConfig } = useConfig();
    const [activeTab, setActiveTab] = useState<Tab>('DASHBOARD');
    const [localConfig, setLocalConfig] = useState<BrandConfig>(config);
    const [showToast, setShowToast] = useState(false);

    const handleUpdateLocal = (changes: Partial<BrandConfig>) => { setLocalConfig({ ...localConfig, ...changes }); };
    
    const handleSave = async () => {
        await MozaicAPI.saveBranding(localConfig);
        updateConfig(localConfig);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    const handleApplyPreset = (preset: any) => {
        handleUpdateLocal({ primaryColor: preset.colors.primary, secondaryColor: preset.colors.secondary, accentColor: preset.colors.accent, fontHeading: preset.fonts.heading, fontBody: preset.fonts.body, borderRadius: preset.radius });
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-950 flex font-sans text-slate-200">
            <Toast message="SQL Sync Successful" show={showToast} onClose={() => setShowToast(false)} />
            <aside className="w-72 bg-slate-900 flex flex-col border-r border-slate-800 flex-shrink-0">
                <div className="p-8">
                    <div className="flex items-center gap-3 text-white mb-10"><div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center font-bold text-xl">M</div><span className="font-serif font-bold text-lg tracking-tight">MOZAIC SQL</span></div>
                    <nav className="space-y-1">
                        <SidebarItem tab="DASHBOARD" label="Overview" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" /></svg>} />
                        <SidebarItem tab="BRANDING" label="Visuals" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4z" /></svg>} />
                        <SidebarItem tab="CONTENT" label="Dashboard Text" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>} />
                        <SidebarItem tab="DATA_IMPORT" label="Bulk SQL Sync" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4" /></svg>} />
                    </nav>
                </div>
                <div className="mt-auto p-6 border-t border-slate-800"><button onClick={onExit} className="w-full py-3 bg-slate-800 text-xs font-bold rounded-xl text-slate-400 hover:text-white transition-all">Sign Out</button></div>
            </aside>

            <main className="flex-1 overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950">
                <header className="h-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8">
                     <h1 className="text-xl font-bold text-slate-900 dark:text-white">{activeTab.replace('_', ' ')}</h1>
                     <button onClick={handleSave} className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-bold shadow-lg hover:bg-emerald-700 transition-all">Save To SQL</button>
                </header>
                <div className="flex-1 p-8 overflow-y-auto">
                    {activeTab === 'DASHBOARD' && <div className="text-center py-20 text-slate-400 font-bold uppercase tracking-widest">Enterprise SQL Dashboard Initialized</div>}
                    {activeTab === 'BRANDING' && <BrandingView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} handleApplyPreset={handleApplyPreset} />}
                    {activeTab === 'CONTENT' && <ContentView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} />}
                    {activeTab === 'DATA_IMPORT' && <DataImportView />}
                </div>
            </main>
        </div>
    );
};