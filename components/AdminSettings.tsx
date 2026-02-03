
import React, { useState, useRef } from 'react';
import { useConfig } from '../contexts/ConfigContext';

interface AdminSettingsProps {
    isOpen: boolean;
    onClose: () => void;
}

export const AdminSettings: React.FC<AdminSettingsProps> = ({ isOpen, onClose }) => {
    const { config, updateConfig } = useConfig();
    const [localConfig, setLocalConfig] = useState(config);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const agentPhotoRef = useRef<HTMLInputElement>(null);
    const agentBannerRef = useRef<HTMLInputElement>(null);

    if (!isOpen) return null;

    const handleSave = () => {
        updateConfig(localConfig);
        onClose();
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setLocalConfig(prev => ({ ...prev, logoUrl: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleAgentPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setLocalConfig(prev => ({ 
                    ...prev, 
                    agent: { ...prev.agent, imageUrl: reader.result as string } 
                }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleAgentBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setLocalConfig(prev => ({
                    ...prev,
                    agent: { ...prev.agent, companyBanner: reader.result as string }
                }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleTermsChange = (idx: number, text: string) => {
        const newTerms = [...localConfig.terms];
        newTerms[idx] = text;
        setLocalConfig(prev => ({ ...prev, terms: newTerms }));
    };

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="relative bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-scale-in">
                
                <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800">
                    <div>
                        <h2 className="text-xl font-bold font-serif text-slate-900 dark:text-white">White Label Settings</h2>
                        <p className="text-xs text-slate-500">Customize the dashboard for your brokerage.</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                    
                    {/* Branding Section */}
                    <section>
                        <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-4">Branding</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Company Name</label>
                                <input 
                                    type="text" 
                                    value={localConfig.companyName}
                                    onChange={(e) => setLocalConfig({...localConfig, companyName: e.target.value})}
                                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Primary Brand Color</label>
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="color" 
                                        value={localConfig.primaryColor}
                                        onChange={(e) => setLocalConfig({...localConfig, primaryColor: e.target.value})}
                                        className="h-10 w-20 rounded cursor-pointer border-0 p-0"
                                    />
                                    <span className="text-sm font-mono text-slate-500">{localConfig.primaryColor}</span>
                                </div>
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Company Logo</label>
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 overflow-hidden">
                                        {localConfig.logoUrl ? (
                                            <img src={localConfig.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                                        ) : (
                                            <span className="text-xs text-slate-400">No Logo</span>
                                        )}
                                    </div>
                                    <button 
                                        onClick={() => fileInputRef.current?.click()}
                                        className="text-sm bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-lg transition-colors"
                                    >
                                        Upload Logo
                                    </button>
                                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Agent Section */}
                    <section>
                         <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-4">Agffent Profile</h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input 
                                type="text" placeholder="Name"
                                value={localConfig.agent.name}
                                onChange={(e) => setLocalConfig({...localConfig, agent: {...localConfig.agent, name: e.target.value}})}
                                className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
                            />
                             <input 
                                type="text" placeholder="Title"
                                value={localConfig.agent.title}
                                onChange={(e) => setLocalConfig({...localConfig, agent: {...localConfig.agent, title: e.target.value}})}
                                className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
                            />

                             <input 
                                type="text" placeholder="Phone"
                                value={localConfig.agent.phone}
                                onChange={(e) => setLocalConfig({...localConfig, agent: {...localConfig.agent, phone: e.target.value}})}
                                className="px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
                            />
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Agent Photo</label>
                                <div className="flex items-center gap-4">
                                     <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-200">
                                         <img src={localConfig.agent.imageUrl} className="w-full h-full object-cover" />
                                     </div>
                                     <button 
                                        onClick={() => agentPhotoRef.current?.click()}
                                        className="text-sm text-emerald-600 hover:underline"
                                    >
                                        Change Photo
                                    </button>
                                    <input ref={agentPhotoRef} type="file" accept="image/*" className="hidden" onChange={handleAgentPhotoUpload} />
                                </div>
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-semibold text-slate-500 mb-2">Company Banner Logo</label>
                                <div className="flex items-center gap-4">
                                    <div className="w-24 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center">
                                        {localConfig.agent.companyBanner ? (
                                            <img src={localConfig.agent.companyBanner} className="w-full h-full object-contain" />
                                        ) : (
                                            <span className="text-[10px] text-slate-400">No Logo</span>
                                        )}
                                    </div>
                                    <button
                                        onClick={() => agentBannerRef.current?.click()}
                                        className="text-sm text-emerald-600 hover:underline"
                                    >
                                        Change Logo
                                    </button>
                                    <input ref={agentBannerRef} type="file" accept="image/*" className="hidden" onChange={handleAgentBannerUpload} />
                                </div>
                            </div>
                         </div>
                    </section>

                    {/* Terms Section */}
                    <section>
                        <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-4">Terms & Conditions</h3>
                        <div className="space-y-2">
                            {localConfig.terms.map((term, idx) => (
                                <input 
                                    key={idx}
                                    type="text"
                                    value={term}
                                    onChange={(e) => handleTermsChange(idx, e.target.value)}
                                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm outline-none"
                                />
                            ))}
                        </div>
                    </section>
                </div>

                <div className="p-6 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex justify-end gap-3">
                    <button onClick={onClose} className="px-6 py-2 rounded-xl text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors">Cancel</button>
                    <button onClick={handleSave} className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20 transition-all">Save Changes</button>
                </div>
            </div>
        </div>
    );
};
