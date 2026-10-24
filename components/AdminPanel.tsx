
import React, { useState, useEffect } from 'react';
import { FloorPlanPreview } from './FloorPlanPreview';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig, AgentProfile, CommunitySchoolConfig, InventoryItem, SalesItem, ModelPropertyDefault, ModelSyncIssue } from '../types';
import { AGENT_DATA, TERMS_TEXT, COMMUNITIES } from '../constants';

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
    },
    { 
        id: 'luxury',
        name: 'Luxury Gold', 
        colors: { primary: '#d97706', secondary: '#18181b', accent: '#78350f' },
        fonts: { heading: 'Merriweather', body: 'Lato' },
        radius: '0px'
    },
    { 
        id: 'forest',
        name: 'Eco Forest', 
        colors: { primary: '#059669', secondary: '#064e3b', accent: '#f59e0b' },
        fonts: { heading: 'Montserrat', body: 'Open Sans' },
        radius: '0.75rem'
    },
    { 
        id: 'berry',
        name: 'Berry Burst', 
        colors: { primary: '#be185d', secondary: '#881337', accent: '#f472b6' },
        fonts: { heading: 'Outfit', body: 'Roboto' },
        radius: '1.5rem'
    },
];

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

const INITIAL_PARTNERS: Partner[] = [
    { 
        id: '1', slug: 'apex-homes', companyName: 'Apex Homes', contactName: 'David Miller', email: 'info@apexhomes.com', domain: 'apex.mozaic.ca', status: 'Live',
        website: 'https://apexhomes.com', address: '123 Builder Way', city: 'Edmonton', province: 'AB', phone: '780-555-1234', description: 'Premier home builder in Edmonton specializing in modern single-family homes.',
        brandConfig: { 
            companyName: 'Apex Homes', logoUrl: null, primaryColor: '#2563eb', secondaryColor: '#1e293b', accentColor: '#f97316', 
            agent: { ...AGENT_DATA, name: 'David Miller', email: 'david@apexhomes.com' }, terms: TERMS_TEXT 
        }
    },
    { 
        id: '2', slug: 'landmark-legacy', companyName: 'Landmark Legacy', contactName: 'Sarah Smith', email: 'hello@landmark.ca', domain: 'landmark.mozaic.ca', status: 'Draft',
        website: 'https://landmarklegacy.ca', address: '456 Legacy Drive', city: 'Calgary', province: 'AB', phone: '403-555-9988', description: 'Building legacy homes for future generations.',
    },
];

// --- Types ---

interface AdminPanelProps {
    user: User;
    users: User[];
    setUsers: (users: User[]) => void;
    communitySchools: CommunitySchoolConfig[];
    setCommunitySchools: (schools: CommunitySchoolConfig[]) => void;
    modelDefaults: ModelPropertyDefault[];
    setModelDefaults: (defaults: ModelPropertyDefault[]) => void;
    inventoryData: Record<string, InventoryItem[]>;
    setInventoryData: (data: Record<string, InventoryItem[]>) => void;
    salesData: Record<string, SalesItem[]>;
    setSalesData: (data: Record<string, SalesItem[]>) => void;
    onUpdateUser: (user: User) => void;
    onExit: () => void;
}

type Tab = 'FLOOR_PLANS' | 'DASHBOARD' | 'BRANDING' | 'PROFILE' | 'CONTENT' | 'MODEL_DEFAULTS' | 'ACCESS' | 'PARTNERS' | 'MY_SETTINGS';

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
                <input 
                    type="color" 
                    value={value} 
                    onChange={(e) => onChange(e.target.value)} 
                    className="absolute inset-0 w-[150%] h-[150%] -top-[25%] -left-[25%] cursor-pointer p-0 border-0" 
                />
            </div>
            <input 
                type="text" 
                value={value} 
                onChange={(e) => onChange(e.target.value)}
                className="flex-1 bg-transparent text-sm font-mono text-slate-900 dark:text-white outline-none uppercase"
            />
        </div>
    </div>
);

const SidebarItem = ({ icon, label, tab, activeTab, onClick }: { icon: React.ReactNode, label: string, tab: Tab, activeTab: Tab, onClick: (t: Tab) => void }) => (
    <button 
        onClick={() => onClick(tab)} 
        className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 group relative overflow-hidden ${activeTab === tab ? 'bg-white/10 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
    >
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
        <input 
            type={type} 
            value={value} 
            onChange={(e) => onChange(e.target.value)} 
            placeholder={placeholder}
            className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 placeholder-slate-400 transition-all ${error ? 'border-red-300 focus:ring-red-200 focus:border-red-500' : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500 focus:border-emerald-500'}`} 
        />
    </div>
);

// --- Modals ---

const UserModal = ({ user, partners, onClose, onSave }: { user: User | null, partners: Partner[], onClose: () => void, onSave: (u: User) => void }) => {
    const [formData, setFormData] = useState<User>(user || {
        id: Math.random().toString(36).substr(2, 9),
        username: '',
        password: '',
        name: '',
        email: '',
        role: 'Agent',
        professionalRole: 'Agent',
        status: 'Active',
        lastActive: 'Never',
        phone: '',
        company: 'Mozaic Realty',
        brokerageName: '',
        licenseNumber: '',
        licenseExpiry: '',
        profilePhoto: '',
        notes: ''
    });

    const [errors, setErrors] = useState<Record<string, string>>({});

    const validate = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.name.trim()) newErrors.name = "Required";
        else if (formData.name.length < 2) newErrors.name = "Min 2 chars";
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!formData.email.trim()) newErrors.email = "Required";
        else if (!emailRegex.test(formData.email)) newErrors.email = "Invalid format";
        if (!user && !formData.password?.trim()) {
            newErrors.password = "Required for new users";
        }
        if (formData.phone && !/^\+?[\d\s-()]{10,}$/.test(formData.phone)) {
            newErrors.phone = "Invalid format (min 10 digits)";
        }
        if (formData.professionalRole === 'Agent' || formData.professionalRole === 'Broker') {
            if (!formData.licenseNumber?.trim()) {
                newErrors.licenseNumber = "Required for Agents/Brokers";
            }
            if (!formData.brokerageName?.trim()) {
                newErrors.brokerageName = "Brokerage Name is required";
            }
        }
        if (formData.notes && formData.notes.length > 500) {
            newErrors.notes = "Max 500 characters";
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSave = () => {
        if (validate()) {
            const finalData = { ...formData, username: formData.email };
            onSave(finalData);
        }
    };

    const handleCompanyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const val = e.target.value;
        const partner = partners.find(p => p.companyName === val);
        setFormData({
            ...formData,
            company: val,
            partnerId: partner ? partner.id : undefined
        });
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setFormData({ ...formData, profilePhoto: reader.result as string });
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in max-h-[90vh] overflow-y-auto custom-scrollbar">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center sticky top-0 bg-white dark:bg-slate-900 z-10">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">{user ? 'Edit User' : 'Add New User'}</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
                </div>
                
                <div className="p-6 space-y-6">
                    <div className="flex gap-6">
                        <div className="w-24 h-24 flex-shrink-0">
                            <label className="block w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 relative cursor-pointer group hover:border-emerald-500 transition-colors">
                                {formData.profilePhoto ? (
                                    <img src={formData.profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-slate-400">
                                        <svg className="w-8 h-8 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                                        <span className="text-[9px] font-bold uppercase">Upload</span>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="text-white text-xs font-bold">Change</span>
                                </div>
                                <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                            </label>
                        </div>
                        <div className="flex-1 space-y-4">
                            <InputField label="Full Name" value={formData.name} onChange={v => setFormData({...formData, name: v})} error={errors.name} />
                            <InputField label="Email Address (Login Username)" value={formData.email} onChange={v => setFormData({...formData, email: v})} error={errors.email} />
                        </div>
                    </div>

                    <div>
                        <InputField 
                            label="Password" 
                            type="text" 
                            value={formData.password || ''} 
                            onChange={v => setFormData({...formData, password: v})} 
                            error={errors.password}
                            placeholder={user ? "Leave blank to keep unchanged" : "Set login password"} 
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <InputField label="Phone Number" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} error={errors.phone} />
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Company</label>
                            <select value={formData.company} onChange={handleCompanyChange} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Mozaic Realty">Mozaic Realty</option>
                                <option value="No Company (Independent)">No Company (Independent)</option>
                                <optgroup label="Partner Agencies">
                                    {partners.map(p => (
                                        <option key={p.id} value={p.companyName}>{p.companyName}</option>
                                    ))}
                                </optgroup>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Access Role</label>
                            <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="SuperAdmin">Super Admin</option>
                                <option value="Agent">Agents</option>
                                <option value="Builder/Client">Builder / Client</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Professional Role</label>
                            <select value={formData.professionalRole || 'Agent'} onChange={e => setFormData({...formData, professionalRole: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Agent">Agent</option>
                                <option value="Broker">Broker</option>
                                <option value="Builder / Developer">Builder / Developer</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Status</label>
                            <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                    </div>

                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-4 border border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2 mb-2">
                            <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Professional Details</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <InputField label="Title / Job" value={formData.title || ''} onChange={v => setFormData({...formData, title: v})} placeholder="e.g. Senior Associate" />
                            <InputField label="Location" value={formData.location || ''} onChange={v => setFormData({...formData, location: v})} placeholder="e.g. Edmonton, AB" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <InputField label="Brokerage Name" value={formData.brokerageName || ''} onChange={v => setFormData({...formData, brokerageName: v})} error={errors.brokerageName} />
                            <InputField label="License Number" value={formData.licenseNumber || ''} onChange={v => setFormData({...formData, licenseNumber: v})} error={errors.licenseNumber} placeholder={formData.professionalRole !== 'Builder / Developer' ? "Required" : "Optional"} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <InputField label="License Expiry" type="date" value={formData.licenseExpiry || ''} onChange={v => setFormData({...formData, licenseExpiry: v})} />
                        </div>
                    </div>

                    <div>
                        <div className="flex justify-between mb-1.5">
                            <label className={`block text-[10px] font-bold uppercase tracking-widest ${errors.notes ? 'text-red-500' : 'text-slate-500'}`}>Internal Notes (Optional)</label>
                            <span className={`text-[10px] ${formData.notes && formData.notes.length > 500 ? 'text-red-500 font-bold' : 'text-slate-400'}`}>{formData.notes?.length || 0}/500</span>
                        </div>
                        <textarea 
                            rows={3}
                            value={formData.notes || ''} 
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none transition-all ${errors.notes ? 'border-red-300 focus:ring-red-200 focus:border-red-500' : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500'}`}
                        />
                    </div>
                </div>

                <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-900 z-10">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button>
                    <button onClick={handleSave} className="px-6 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-lg shadow-emerald-600/20">Save User</button>
                </div>
            </div>
        </div>
    );
};

// ... (PartnerModal, AccessView, PartnersView, BrandingView - No Logic Changes, just keeping existing structure)

const PartnerModal = ({ partner, users, onClose, onSave }: { partner: Partner | null, users: User[], onClose: () => void, onSave: (p: Partner) => void }) => {
    // ... (PartnerModal implementation same as before)
    const [formData, setFormData] = useState<Partner>(partner || { id: Math.random().toString(36).substr(2, 9), slug: '', companyName: '', website: '', phone: '', domain: '', contactName: '', email: '', status: 'Draft', notes: '' });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const handleUserChange = (e: React.ChangeEvent<HTMLSelectElement>) => { const selectedUser = users.find(u => u.email === e.target.value); if (selectedUser) setFormData({ ...formData, contactName: selectedUser.name, email: selectedUser.email }); };
    const validate = () => { const newErrors: Record<string, string> = {}; if (!formData.companyName.trim()) newErrors.companyName = "Required"; if (!formData.email.trim()) newErrors.email = "Required"; setErrors(newErrors); return Object.keys(newErrors).length === 0; };
    const handleSave = () => { if (validate()) onSave(formData); };
    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center"><h3 className="font-bold text-lg text-slate-900 dark:text-white">{partner ? 'Edit Agency' : 'Add New Agency'}</h3><button onClick={onClose} className="text-slate-400 hover:text-slate-600"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button></div>
                <div className="p-6 space-y-4">
                    <InputField label="Company Name" value={formData.companyName} onChange={v => setFormData({...formData, companyName: v})} error={errors.companyName} />
                    <div className="grid grid-cols-2 gap-4"><InputField label="Website (Optional)" value={formData.website || ''} onChange={v => setFormData({...formData, website: v})} placeholder="https://" /><InputField label="Company Phone" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} /></div>
                    <InputField label="Custom Domain / Subdomain" value={formData.domain} onChange={v => setFormData({...formData, domain: v})} placeholder="e.g., apex.mozaic.ca" />
                    <div>
                        <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 ${errors.email ? 'text-red-500' : 'text-slate-500'}`}>Point of Contact (POC)</label>
                        <select value={formData.email} onChange={handleUserChange} className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 ${errors.email ? 'border-red-300 focus:border-red-500' : 'border-slate-200 dark:border-slate-700'}`}><option value="">Select a user...</option>{users.map(u => (<option key={u.id} value={u.email}>{u.name} ({u.email})</option>))}</select>
                        {errors.email && <span className="text-[10px] text-red-500 font-bold mt-1 block">{errors.email}</span>}
                    </div>
                    <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Status</label><select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"><option value="Live">Live</option><option value="Draft">Draft</option></select></div>
                    <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Internal Notes (Optional)</label><textarea rows={3} value={formData.notes || ''} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none" /></div>
                </div>
                <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3"><button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button><button onClick={handleSave} className="px-6 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-lg shadow-emerald-600/20">Save Agency</button></div>
            </div>
        </div>
    );
};

const AccessView = ({ users, onEdit, onAdd }: { users: User[], onEdit: (u: User) => void, onAdd: () => void }) => (
    <div className="space-y-6">
        <div className="flex justify-between items-center"><div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">User Management</h3><p className="text-sm text-slate-500">Manage agents and administrators.</p></div><button onClick={onAdd} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>Add User</button></div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse">
                <thead><tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400"><th className="p-4 font-bold">User</th><th className="p-4 font-bold">Access Role</th><th className="p-4 font-bold">Prof. Role</th><th className="p-4 font-bold">Status</th><th className="p-4 font-bold text-right">Last Active</th><th className="p-4 font-bold w-12"></th></tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">{users.map((u) => (<tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group"><td className="p-4"><div className="flex items-center gap-3">{u.profilePhoto ? <img src={u.profilePhoto} alt={u.name} className="w-9 h-9 rounded-full object-cover" /> : <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300">{u.name.charAt(0)}</div>}<div><div className="font-bold text-sm text-slate-900 dark:text-white">{u.name}</div><div className="text-xs text-slate-500">{u.company || u.email}</div></div></div></td><td className="p-4"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${u.role === 'SuperAdmin' ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800' : u.role === 'Builder/Client' ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-800' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>{u.role}</span></td><td className="p-4 text-sm text-slate-600 dark:text-slate-300">{u.professionalRole || 'N/A'}</td><td className="p-4"><span className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400"><span className={`w-2 h-2 rounded-full ${u.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>{u.status}</span></td><td className="p-4 text-right text-sm text-slate-500">{u.lastActive}</td><td className="p-4 text-right"><button onClick={() => onEdit(u)} className="text-slate-400 hover:text-emerald-600 transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button></td></tr>))}</tbody>
            </table>
        </div>
    </div>
);

const PartnersView = ({ partners, users, onEdit, onAdd }: { partners: Partner[], users: User[], onEdit: (p: Partner) => void, onAdd: () => void }) => (
    <div className="space-y-6">
        <div className="flex justify-between items-center"><div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Partner Agencies</h3><p className="text-sm text-slate-500">Manage white-label partners and configurations.</p></div><button onClick={onAdd} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>Add Partner</button></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {partners.map((p) => (
                <div key={p.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group">
                    <div className="flex justify-between items-start mb-4"><div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-lg font-bold text-slate-400 border border-slate-200 dark:border-slate-700">{p.companyName.charAt(0)}</div><span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${p.status === 'Live' ? 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/50' : 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-900/50'}`}>{p.status}</span></div>
                    <h4 className="font-bold text-lg text-slate-900 dark:text-white mb-1">{p.companyName}</h4><p className="text-xs text-slate-500 mb-4">{p.domain}</p>
                    <div className="mt-auto space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-xs text-slate-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>{p.contactName}</div>
                        <div className="flex items-center gap-2 text-xs text-slate-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>{p.email}</div>
                    </div>
                    <div className="flex gap-2 mt-6"><button onClick={() => onEdit(p)} className="flex-1 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">Edit</button></div>
                </div>
            ))}
             <button onClick={onAdd} className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center text-slate-400 hover:text-emerald-500 hover:border-emerald-500/50 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 transition-all group h-[280px]">
                <div className="w-12 h-12 rounded-full bg-white dark:bg-slate-800 flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg></div><span className="font-bold text-sm">Add New Partner</span>
            </button>
        </div>
    </div>
);

const BrandingView = ({ localConfig, handleUpdateLocal, handleApplyPreset }: any) => (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 h-full">
        {/* Editor */}
        <div className="xl:col-span-5 space-y-8 overflow-y-auto custom-scrollbar pr-4 pb-32">
            <div className="space-y-6">
                <div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Visual Identity</h3><p className="text-sm text-slate-500">Customize your brand colors, typography and styles.</p></div>
                <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Quick Themes</label>
                    <div className="grid grid-cols-5 gap-2">{THEME_PRESETS.map((t: any) => (<button key={t.id} onClick={() => handleApplyPreset(t)} className="group flex flex-col items-center gap-2" title={t.name}><div className="w-full aspect-square rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden relative transition-transform group-hover:scale-105 group-active:scale-95"><div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${t.colors.primary}, ${t.colors.secondary})` }}></div><div className="absolute bottom-0 right-0 w-1/2 h-1/2 bg-white/20 backdrop-blur-sm"></div></div><span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate w-full text-center">{t.name.split(' ')[0]}</span></button>))}</div>
                </div>
                <div className="grid grid-cols-3 gap-4"><ColorInput label="Primary" value={localConfig.primaryColor} onChange={(v) => handleUpdateLocal({ primaryColor: v })} /><ColorInput label="Secondary" value={localConfig.secondaryColor} onChange={(v) => handleUpdateLocal({ secondaryColor: v })} /><ColorInput label="Accent" value={localConfig.accentColor} onChange={(v) => handleUpdateLocal({ accentColor: v })} /></div>
                <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Headings</label><select value={localConfig.fontHeading} onChange={(e) => handleUpdateLocal({ fontHeading: e.target.value })} className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">{FONT_OPTIONS.map(f => <option key={f.name} value={f.name} style={{ fontFamily: f.name }}>{f.name}</option>)}</select></div>
                    <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Body Text</label><select value={localConfig.fontBody} onChange={(e) => handleUpdateLocal({ fontBody: e.target.value })} className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">{FONT_OPTIONS.map(f => <option key={f.name} value={f.name} style={{ fontFamily: f.name }}>{f.name}</option>)}</select></div>
                </div>
                <div>
                        <div className="flex justify-between mb-2"><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Border Radius</label><span className="text-[10px] font-mono text-slate-400">{localConfig.borderRadius}</span></div>
                        <input type="range" min="0" max="32" step="4" value={parseInt(localConfig.borderRadius?.replace('px', '').replace('rem', '') || '16') * (localConfig.borderRadius?.includes('rem') ? 16 : 1)} onChange={(e) => handleUpdateLocal({ borderRadius: `${e.target.value}px` })} className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
                        <div className="flex justify-between mt-1 text-[10px] text-slate-400"><span>Sharp</span><span>Round</span></div>
                </div>
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                    <div className="w-16 h-16 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-100 dark:border-slate-800 flex items-center justify-center relative overflow-hidden">{localConfig.logoUrl ? <img src={localConfig.logoUrl} className="max-w-full max-h-full object-contain" /> : <span className="text-[10px] text-slate-400">None</span>}</div>
                    <div className="flex-1"><h4 className="text-sm font-bold text-slate-900 dark:text-white">Brand Logo</h4><p className="text-xs text-slate-500 mb-3">Recommended: 512x512 PNG transparent</p><label className="inline-block px-4 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold cursor-pointer transition-colors">Upload New<input type="file" className="hidden" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) { const reader = new FileReader(); reader.onloadend = () => handleUpdateLocal({ logoUrl: reader.result as string }); reader.readAsDataURL(file); } }} /></label></div>
                </div>
            </div>
        </div>
        <div className="xl:col-span-7 bg-slate-100 dark:bg-slate-950 rounded-3xl border-4 border-slate-200 dark:border-slate-800 overflow-hidden shadow-inner flex flex-col relative h-[600px] xl:h-auto">
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg z-20 pointer-events-none">Live Component Preview</div>
            <div className="flex-1 overflow-y-auto p-8 relative flex flex-col items-center justify-center gap-8">
                    <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: `radial-gradient(${localConfig.primaryColor} 1px, transparent 1px)`, backgroundSize: '20px 20px' }}></div>
                    <div className="w-full max-w-sm bg-white dark:bg-slate-900 shadow-2xl overflow-hidden transition-all duration-300" style={{ borderRadius: localConfig.borderRadius }}>
                    <div className="h-32 relative" style={{ backgroundColor: localConfig.secondaryColor }}><div className="absolute inset-0 opacity-20" style={{ background: `linear-gradient(135deg, ${localConfig.accentColor}, ${localConfig.primaryColor})` }}></div><div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-24 h-24 border-4 border-white dark:border-slate-900 bg-slate-200 overflow-hidden shadow-lg rounded-full"><img src={localConfig.agent.imageUrl} className="w-full h-full object-cover" /></div></div>
                    <div className="pt-12 px-6 pb-8 text-center"><h3 className="font-bold text-2xl mb-1 text-slate-900 dark:text-white" style={{ fontFamily: localConfig.fontHeading }}>{localConfig.agent.name}</h3><p className="text-xs uppercase tracking-widest mb-6 font-bold" style={{ fontFamily: localConfig.fontBody, color: localConfig.primaryColor }}>{localConfig.agent.title}</p><button className="w-full py-3 text-white font-bold text-sm shadow-lg hover:shadow-xl transition-all" style={{ background: localConfig.primaryColor, borderRadius: localConfig.borderRadius, fontFamily: localConfig.fontBody }}>Contact Agent</button></div>
                    </div>
                    <div className="w-full max-w-sm bg-white dark:bg-slate-900 p-4 shadow-lg flex items-center justify-between" style={{ borderRadius: localConfig.borderRadius }}><div className="flex items-center gap-3"><div className="w-8 h-8 rounded bg-slate-200" style={{ backgroundColor: localConfig.primaryColor }}></div><span className="font-bold" style={{ fontFamily: localConfig.fontHeading }}>{localConfig.companyName}</span></div><div className="w-20 h-2 rounded-full bg-slate-100"><div className="h-full w-2/3 rounded-full" style={{ backgroundColor: localConfig.accentColor }}></div></div></div>
            </div>
        </div>
    </div>
);

const ProfileView = ({ localConfig, handleUpdateLocal, profileUser, setProfileUser, partners }: any) => {
    // This View edits the `profileUser` state which is initialized from current user.
    // It also keeps `localConfig.agent` in sync for visual preview.

    const updateField = (field: keyof User, value: any) => {
        const updatedUser = { ...profileUser, [field]: value };
        setProfileUser(updatedUser);
        
        // Sync visual fields to localConfig for preview
        const agentUpdate: Partial<AgentProfile> = {};
        if (field === 'name') agentUpdate.name = value;
        if (field === 'title') agentUpdate.title = value;
        if (field === 'brokerageName') agentUpdate.brokerage = value;
        if (field === 'location') agentUpdate.location = value;
        if (field === 'phone') agentUpdate.phone = value;
        if (field === 'email') agentUpdate.email = value;
        if (field === 'licenseNumber') agentUpdate.licenseNumber = value;
        if (field === 'profilePhoto') agentUpdate.imageUrl = value;

        // Update localConfig only (for preview), do NOT push to global context to avoid re-renders
        if (Object.keys(agentUpdate).length > 0) {
             handleUpdateLocal({ agent: { ...localConfig.agent, ...agentUpdate } });
        }
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => updateField('profilePhoto', reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 h-full">
        <div className="space-y-6 overflow-y-auto custom-scrollbar pr-2 pb-20">
            <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Agent Profile (Public)</h3>
                <p className="text-sm text-slate-500">Manage your complete profile settings and public persona.</p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-6">
                {/* Photo & Basic Info */}
                <div className="flex gap-6">
                    <div className="w-24 h-24 flex-shrink-0">
                        <div className="relative group w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:border-emerald-500 transition-colors">
                                <img src={profileUser.profilePhoto || localConfig.agent.imageUrl} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <span className="text-white text-xs font-bold">Change</span>
                                </div>
                                <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*" onChange={handlePhotoUpload} />
                        </div>
                    </div>
                    <div className="flex-1 space-y-4">
                        <InputField label="Full Name" value={profileUser.name} onChange={(v) => updateField('name', v)} />
                        <InputField label="Email Address (Login Username)" value={profileUser.email} onChange={(v) => updateField('email', v)} />
                    </div>
                </div>
                
                {/* Password */}
                <div>
                    <InputField label="Password" type="text" value={profileUser.password || ''} onChange={(v) => updateField('password', v)} placeholder="Set login password" />
                </div>

                {/* Phone & Company */}
                <div className="grid grid-cols-2 gap-4">
                    <InputField label="Phone Number" value={profileUser.phone || ''} onChange={(v) => updateField('phone', v)} />
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Company</label>
                        <select 
                            value={profileUser.company} 
                            onChange={(e) => {
                                const val = e.target.value;
                                const partner = partners.find((p: Partner) => p.companyName === val);
                                const updatedUser = { ...profileUser, company: val, partnerId: partner ? partner.id : undefined };
                                setProfileUser(updatedUser);
                            }} 
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            <option value="Mozaic Realty">Mozaic Realty</option>
                            <option value="No Company (Independent)">No Company (Independent)</option>
                            <optgroup label="Partner Agencies">
                                {partners.map((p: Partner) => (
                                    <option key={p.id} value={p.companyName}>{p.companyName}</option>
                                ))}
                            </optgroup>
                        </select>
                    </div>
                </div>

                {/* Roles & Status */}
                <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Access Role</label>
                            <select value={profileUser.role} onChange={e => updateField('role', e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="SuperAdmin">Super Admin</option>
                                <option value="Agent">Agents</option>
                                <option value="Builder/Client">Builder / Client</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Professional Role</label>
                            <select value={profileUser.professionalRole || 'Agent'} onChange={e => updateField('professionalRole', e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Agent">Agent</option>
                                <option value="Broker">Broker</option>
                                <option value="Builder / Developer">Builder / Developer</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Status</label>
                            <select value={profileUser.status} onChange={e => updateField('status', e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                </div>

                {/* Professional Details Block */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl space-y-4 border border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 mb-2">
                        <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Professional Details</h4>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                            <InputField label="Title / Job" value={profileUser.title || ''} onChange={(v) => updateField('title', v)} placeholder="e.g. Senior Associate" />
                            <InputField label="Location" value={profileUser.location || ''} onChange={(v) => updateField('location', v)} placeholder="City, Prov" />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <InputField label="Brokerage Name" value={profileUser.brokerageName || ''} onChange={(v) => updateField('brokerageName', v)} />
                        <InputField label="License Number" value={profileUser.licenseNumber || ''} onChange={(v) => updateField('licenseNumber', v)} placeholder="Required" />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <InputField label="License Expiry" type="date" value={profileUser.licenseExpiry || ''} onChange={(v) => updateField('licenseExpiry', v)} />
                    </div>
                </div>

                {/* Notes */}
                <div>
                        <div className="flex justify-between mb-1.5"><label className="block text-[10px] font-bold uppercase tracking-widest text-slate-500">Internal Notes (Optional)</label><span className="text-[10px] text-slate-400">{profileUser.notes?.length || 0}/500</span></div>
                        <textarea rows={3} value={profileUser.notes || ''} onChange={(e) => updateField('notes', e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
                </div>
            </div>
        </div>
        
        {/* Preview Card */}
        <div className="flex items-center justify-center bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 h-fit self-start sticky top-8">
            <div className="bg-white dark:bg-slate-900 shadow-xl rounded-2xl p-6 w-full max-w-sm text-center border border-slate-100 dark:border-slate-800">
                <div className="w-24 h-24 rounded-full mx-auto mb-4 overflow-hidden border-4 border-slate-50 dark:border-slate-800 shadow-inner">
                    <img src={profileUser.profilePhoto || localConfig.agent.imageUrl} className="w-full h-full object-cover" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{localConfig.agent.name}</h3>
                <p className="text-xs font-bold uppercase tracking-widest mt-1 mb-4" style={{ color: localConfig.primaryColor }}>{localConfig.agent.title}</p>
                <div className="text-sm text-slate-500 space-y-1">
                    <p>{localConfig.agent.brokerage}</p>
                    <p>{localConfig.agent.location}</p>
                    {localConfig.agent.licenseNumber && <p className="text-xs text-slate-400 mt-2">Lic: {localConfig.agent.licenseNumber}</p>}
                </div>
                <div className="flex gap-2 mt-6">
                    <button className="flex-1 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold">Call</button>
                    <button className="flex-1 py-2 border border-slate-200 text-slate-600 rounded-lg text-xs font-bold">Email</button>
                </div>
            </div>
        </div>
        </div>
    );
};

const ContentView = ({ localConfig, handleUpdateLocal, communitySchools, setCommunitySchools }: any) => (
    <div className="max-w-4xl mx-auto space-y-8 overflow-y-auto custom-scrollbar h-full pb-32">
            <div className="flex justify-between items-center">
                <div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Site Content</h3><p className="text-sm text-slate-500">Edit text displayed on the dashboard.</p></div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-700 pb-2">Welcome Hero</h4>
                <div className="space-y-4"><InputField label="Hero Title" value={localConfig.heroTitle || ''} onChange={(v) => handleUpdateLocal({ heroTitle: v })} placeholder="Discover Modern Living" /><div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Hero Subtitle</label><textarea rows={3} value={localConfig.heroSubtitle || ''} onChange={(e) => handleUpdateLocal({ heroSubtitle: e.target.value })} placeholder="Exclusive access..." className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none" /></div></div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between items-center mb-6 border-b border-slate-100 dark:border-slate-700 pb-2"><h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Terms & Conditions</h4><button onClick={() => handleUpdateLocal({ terms: [...localConfig.terms, "New condition..."] })} className="text-xs font-bold text-emerald-600 hover:underline">+ Add Row</button></div>
                <div className="space-y-3">{localConfig.terms.map((term: string, idx: number) => (<div key={idx} className="flex gap-3"><div className="w-8 h-10 flex items-center justify-center bg-slate-50 dark:bg-slate-950 rounded-lg text-slate-400 font-mono text-xs font-bold">{idx + 1}</div><input type="text" value={term} onChange={(e) => { const newTerms = [...localConfig.terms]; newTerms[idx] = e.target.value; handleUpdateLocal({ terms: newTerms }); }} className="flex-1 px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500" /><button onClick={() => handleUpdateLocal({ terms: localConfig.terms.filter((_: string, i: number) => i !== idx) })} className="p-2 text-slate-300 hover:text-red-500 transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button></div>))}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Community Schools (Inventory Autofill)</h4>
                <div className="space-y-4">
                    {COMMUNITIES.map((community) => {
                        const existing = communitySchools.find((item: CommunitySchoolConfig) => item.communityId === community.id) || { communityId: community.id, jrHighSchools: [], srHighSchools: [] };
                        return <div key={community.id} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
                            <p className="text-sm font-bold text-slate-900 dark:text-white mb-3">{community.name}</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Jr High Schools (comma separated)</label>
                                    <input className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm" value={existing.jrHighSchools.join(', ')} onChange={(e) => {
                                        const updated = { ...existing, jrHighSchools: e.target.value.split(',').map(v => v.trim()).filter(Boolean) };
                                        setCommunitySchools([...communitySchools.filter((item: CommunitySchoolConfig) => item.communityId !== community.id), updated]);
                                    }} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Sr High Schools (comma separated)</label>
                                    <input className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm" value={existing.srHighSchools.join(', ')} onChange={(e) => {
                                        const updated = { ...existing, srHighSchools: e.target.value.split(',').map(v => v.trim()).filter(Boolean) };
                                        setCommunitySchools([...communitySchools.filter((item: CommunitySchoolConfig) => item.communityId !== community.id), updated]);
                                    }} />
                                </div>
                            </div>
                        </div>;
                    })}
                </div>
            </div>
    </div>
);

const normalizeSyncValue = (value: string | number | undefined | null) => String(value ?? '').trim().toLowerCase();

const buildModelSyncPreview = (
    inventoryData: Record<string, InventoryItem[]>,
    salesData: Record<string, SalesItem[]>,
    modelDefaults: ModelPropertyDefault[]
): ModelSyncIssue[] => {
    const defaultsByModel = new Map(modelDefaults.map(item => [normalizeSyncValue(item.modelType), item]));
    const issues: ModelSyncIssue[] = [];

    Object.entries(inventoryData).forEach(([communityId, properties]) => {
        properties.forEach(property => {
            const defaultValues = defaultsByModel.get(normalizeSyncValue(property.model || 'null'));
            if (!defaultValues) {
                issues.push({ source: 'Inventory', communityId, propertyId: property.id, address: property.address, modelType: property.model || 'null', missingDefault: true, differences: [] });
                return;
            }
            const differences = [
                { field: 'Beds', current: property.bed, expected: defaultValues.beds },
                { field: 'Bath', current: String(property.bath), expected: defaultValues.bath },
                { field: 'Size', current: property.sqft, expected: defaultValues.size },
                { field: 'Garage', current: property.garageType || '', expected: defaultValues.garage },
                { field: 'PropType', current: property.type || '', expected: defaultValues.propType },
                { field: 'Den Level', current: property.denLevel || '', expected: defaultValues.denLevel },
                { field: 'Side Entry', current: property.sideEntry || '', expected: defaultValues.sideEntry },
                { field: 'Landscaped', current: property.landscaped || '', expected: defaultValues.landscaped },
                { field: 'Basement', current: property.basement || '', expected: defaultValues.basement },
            ].filter(diff => normalizeSyncValue(diff.current) !== normalizeSyncValue(diff.expected));

            if (differences.length) {
                issues.push({ source: 'Inventory', communityId, propertyId: property.id, address: property.address, modelType: property.model || 'null', differences });
            }
        });
    });

    Object.entries(salesData).forEach(([communityId, properties]) => {
        properties.forEach(property => {
            const modelType = property.model || '';
            const defaultValues = defaultsByModel.get(normalizeSyncValue(modelType));
            if (!defaultValues) {
                issues.push({ source: 'Analytics', communityId, propertyId: property.id, address: property.address, modelType: modelType || 'Missing model', missingDefault: true, differences: [] });
                return;
            }
            const differences = [
                { field: 'Beds', current: property.beds, expected: defaultValues.beds },
                { field: 'Bath', current: property.baths, expected: defaultValues.bath },
                { field: 'Size', current: property.sqft, expected: defaultValues.size },
                { field: 'Garage', current: property.garageType || '', expected: defaultValues.garage },
                { field: 'PropType', current: property.propertyType || property.buildingType || '', expected: defaultValues.propType },
                { field: 'Den Level', current: property.denLevel || '', expected: defaultValues.denLevel },
                { field: 'Side Entry', current: property.separateEntrance || '', expected: defaultValues.sideEntry },
                { field: 'Landscaped', current: property.landscaped || '', expected: defaultValues.landscaped },
                { field: 'Basement', current: property.basement || '', expected: defaultValues.basement },
            ].filter(diff => normalizeSyncValue(diff.current) !== normalizeSyncValue(diff.expected));

            if (differences.length) {
                issues.push({ source: 'Analytics', communityId, propertyId: property.id, address: property.address, modelType, differences });
            }
        });
    });

    return issues;
};

const ModelDefaultsView = ({ modelDefaults, setModelDefaults, inventoryData, setInventoryData, salesData, setSalesData, onSynced }: {
    modelDefaults: ModelPropertyDefault[];
    setModelDefaults: (defaults: ModelPropertyDefault[]) => void;
    inventoryData: Record<string, InventoryItem[]>;
    setInventoryData: (data: Record<string, InventoryItem[]>) => void;
    salesData: Record<string, SalesItem[]>;
    setSalesData: (data: Record<string, SalesItem[]>) => void;
    onSynced: () => void;
}) => {
    const [previewIssues, setPreviewIssues] = useState<ModelSyncIssue[]>([]);
    const [hasPreview, setHasPreview] = useState(false);

    const updateDefault = (id: string, changes: Partial<ModelPropertyDefault>) => {
        setModelDefaults(modelDefaults.map(item => item.id === id ? { ...item, ...changes } : item));
        setHasPreview(false);
    };

    const addModelDefault = () => {
        const id = `model-${Date.now()}`;
        setModelDefaults([...modelDefaults, { id, modelType: 'New Model', beds: 0, bath: '', size: 0, garage: '', propType: '', denLevel: '', sideEntry: '', landscaped: '', basement: '' }]);
        setHasPreview(false);
    };

    const removeModelDefault = (id: string) => {
        setModelDefaults(modelDefaults.filter(item => item.id !== id));
        setHasPreview(false);
    };

    const handlePreview = () => {
        setPreviewIssues(buildModelSyncPreview(inventoryData, salesData, modelDefaults));
        setHasPreview(true);
    };

    const handleApply = () => {
        const defaultsByModel = new Map(modelDefaults.map(item => [normalizeSyncValue(item.modelType), item]));
        const updatedInventory = Object.fromEntries(Object.entries(inventoryData).map(([communityId, properties]) => [
            communityId,
            properties.map(property => {
                const defaultValues = defaultsByModel.get(normalizeSyncValue(property.model || 'null'));
                if (!defaultValues) return property;
                return {
                    ...property,
                    bed: defaultValues.beds,
                    bath: Number(defaultValues.bath) || property.bath,
                    sqft: defaultValues.size || property.sqft,
                    garageType: defaultValues.garage,
                    type: defaultValues.propType,
                    denLevel: defaultValues.denLevel,
                    sideEntry: defaultValues.sideEntry,
                    landscaped: defaultValues.landscaped,
                    basement: defaultValues.basement
                };
            })
        ]));
        const updatedSales = Object.fromEntries(Object.entries(salesData).map(([communityId, properties]) => [
            communityId,
            properties.map(property => {
                const defaultValues = defaultsByModel.get(normalizeSyncValue(property.model));
                if (!defaultValues) return property;
                return {
                    ...property,
                    beds: defaultValues.beds,
                    baths: defaultValues.bath,
                    sqft: defaultValues.size || property.sqft,
                    garageType: defaultValues.garage,
                    propertyType: defaultValues.propType,
                    buildingType: defaultValues.propType || property.buildingType,
                    denLevel: defaultValues.denLevel,
                    separateEntrance: defaultValues.sideEntry,
                    landscaped: defaultValues.landscaped,
                    basement: defaultValues.basement
                };
            })
        ]));
        setInventoryData(updatedInventory as Record<string, InventoryItem[]>);
        setSalesData(updatedSales as Record<string, SalesItem[]>);
        setPreviewIssues(buildModelSyncPreview(updatedInventory as Record<string, InventoryItem[]>, updatedSales as Record<string, SalesItem[]>, modelDefaults));
        setHasPreview(true);
        onSynced();
    };

    return (
        <div className="max-w-7xl mx-auto h-full overflow-y-auto custom-scrollbar pb-32 space-y-8">
            <div className="flex items-center justify-between gap-4">
                <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Model Property Defaults</h3>
                    <p className="text-sm text-slate-500">This local database table stores default values for model type, beds, bath, size, garage, property type, den level, side entry, landscaping, and basement.</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={addModelDefault} className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-500">+ Add Model</button>
                    <button onClick={handlePreview} className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-bold">Preview Sync</button>
                    <button onClick={handleApply} disabled={!hasPreview} className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed">Approve & Sync</button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[1200px]">
                        <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase tracking-widest text-slate-500">
                            <tr>{['ModelType', 'Beds', 'Bath', 'Size', 'Garage', 'PropType', 'Den Level', 'Side Entry', 'Landscaped', 'Basement', ''].map(header => <th key={header} className="p-3 text-left font-bold">{header}</th>)}</tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {modelDefaults.map(item => (
                                <tr key={item.id}>
                                    <td className="p-2"><input value={item.modelType} onChange={e => updateDefault(item.id, { modelType: e.target.value })} className="w-32 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input type="number" value={item.beds} onChange={e => updateDefault(item.id, { beds: Number(e.target.value) })} className="w-20 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.bath} onChange={e => updateDefault(item.id, { bath: e.target.value })} className="w-20 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input type="number" value={item.size} onChange={e => updateDefault(item.id, { size: Number(e.target.value) })} className="w-24 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.garage} onChange={e => updateDefault(item.id, { garage: e.target.value })} className="w-40 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.propType} onChange={e => updateDefault(item.id, { propType: e.target.value })} className="w-44 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.denLevel} onChange={e => updateDefault(item.id, { denLevel: e.target.value })} className="w-28 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.sideEntry} onChange={e => updateDefault(item.id, { sideEntry: e.target.value })} className="w-28 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.landscaped} onChange={e => updateDefault(item.id, { landscaped: e.target.value })} className="w-28 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><input value={item.basement} onChange={e => updateDefault(item.id, { basement: e.target.value })} className="w-36 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" /></td>
                                    <td className="p-2"><button onClick={() => removeModelDefault(item.id)} className="text-xs font-bold text-red-500 hover:underline">Remove</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                        <h4 className="font-bold text-slate-900 dark:text-white">Sync Preview</h4>
                        <p className="text-xs text-slate-500">Properties missing one or more values, or with values that differ from their model defaults.</p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">{hasPreview ? previewIssues.length : 0} flagged</span>
                </div>
                <div className="overflow-x-auto max-h-[420px]">
                    <table className="w-full text-sm min-w-[900px]">
                        <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase tracking-widest text-slate-500 sticky top-0"><tr><th className="p-3 text-left">Source</th><th className="p-3 text-left">Community</th><th className="p-3 text-left">Property</th><th className="p-3 text-left">Model</th><th className="p-3 text-left">Changes</th></tr></thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {!hasPreview && <tr><td colSpan={5} className="p-8 text-center text-slate-500">Click Preview Sync to review changes before approving.</td></tr>}
                            {hasPreview && previewIssues.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-emerald-600 font-bold">All inventory and analytics properties match model defaults.</td></tr>}
                            {previewIssues.map(issue => (
                                <tr key={`${issue.source}-${issue.communityId}-${issue.propertyId}`}>
                                    <td className="p-3 font-bold text-slate-700 dark:text-slate-200">{issue.source}</td>
                                    <td className="p-3 text-slate-500">{issue.communityId}</td>
                                    <td className="p-3"><div className="font-medium text-slate-900 dark:text-white">{issue.address}</div><div className="text-xs text-slate-500">{issue.propertyId}</div></td>
                                    <td className="p-3 text-slate-700 dark:text-slate-200">{issue.modelType}</td>
                                    <td className="p-3 text-xs text-slate-500">{issue.missingDefault ? 'Missing model default row' : issue.differences.map(diff => `${diff.field}: ${diff.current || 'Blank'} → ${diff.expected || 'Blank'}`).join('; ')}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};


const PersonalSettingsView = ({ user, users, setUsers, onUpdateUser }: { user: User, users: User[], setUsers: (u: User[]) => void, onUpdateUser: (u: User) => void }) => {
    // Kept for SuperAdmin personal settings
    const [formData, setFormData] = useState<User>(user);
    const handleSave = () => { const updatedUsers = users.map(u => u.id === user.id ? formData : u); setUsers(updatedUsers); onUpdateUser(formData); };
    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { const reader = new FileReader(); reader.onloadend = () => setFormData({ ...formData, profilePhoto: reader.result as string }); reader.readAsDataURL(file); } };
    return (
        <div className="max-w-3xl mx-auto h-full overflow-y-auto custom-scrollbar pb-32">
             <div className="mb-8"><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">My Settings</h3><p className="text-sm text-slate-500">Manage your personal account details.</p></div>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-8 shadow-sm">
                <div className="flex items-center gap-6 pb-8 border-b border-slate-100 dark:border-slate-800"><div className="relative group w-24 h-24 flex-shrink-0"><label className="block w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 relative cursor-pointer group hover:border-emerald-500 transition-colors">{formData.profilePhoto ? <img src={formData.profilePhoto} alt="Profile" className="w-full h-full object-cover" /> : <div className="flex flex-col items-center justify-center h-full text-slate-400"><span className="text-[9px] font-bold uppercase">Upload</span></div>}<div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span className="text-white text-xs font-bold">Change</span></div><input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} /></label></div><div><h4 className="font-bold text-slate-900 dark:text-white text-lg">{formData.name}</h4><p className="text-sm text-slate-500">{formData.email}</p><p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1 uppercase tracking-wide">{formData.role}</p></div></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="Full Name" value={formData.name} onChange={v => setFormData({...formData, name: v})} /><InputField label="Phone Number" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} /><InputField label="Company" value={formData.company || ''} onChange={v => setFormData({...formData, company: v})} /><div className="opacity-50 pointer-events-none"><InputField label="Email (Username) - Contact Admin to Change" value={formData.email} onChange={() => {}} /></div></div>
                <div className="pt-6 border-t border-slate-100 dark:border-slate-800"><h4 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Security</h4><div className="grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="New Password" type="password" value={formData.password || ''} onChange={v => setFormData({...formData, password: v})} placeholder="Leave blank to keep current" /></div></div>
                <div className="flex justify-end pt-4"><button onClick={handleSave} className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all">Update Profile</button></div>
            </div>
        </div>
    );
};

// --- Main Component ---

export const AdminPanel: React.FC<AdminPanelProps> = ({ user: currentUser, users, setUsers, communitySchools, setCommunitySchools, modelDefaults, setModelDefaults, inventoryData, setInventoryData, salesData, setSalesData, onUpdateUser, onExit }) => {
    const { config, updateConfig } = useConfig();
    
    // Access Control
    const isSuperAdmin = currentUser.role === 'SuperAdmin';
    const isClient = currentUser.role === 'Builder/Client';
    const isAgent = currentUser.role === 'Agent';

    if (isAgent) {
        return (
            <div className="fixed inset-0 z-[9999] bg-slate-950 flex flex-col items-center justify-center font-sans text-slate-200">
                <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800 text-center shadow-2xl max-w-sm">
                    <div className="w-16 h-16 bg-red-900/30 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">Access Denied</h2>
                    <p className="text-slate-400 text-sm mb-6">You do not have permission to access the administration panel.</p>
                    <button onClick={onExit} className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-sm font-bold transition-all">Close</button>
                </div>
            </div>
        );
    }

    // Default tab logic
    const defaultTab = isClient ? 'PROFILE' : 'DASHBOARD';
    const [activeTab, setActiveTab] = useState<Tab>(defaultTab);
    
    const [localConfig, setLocalConfig] = useState<BrandConfig>(config);
    const [showToast, setShowToast] = useState(false);

    // Initial Data
    const [partners, setPartners] = useState<Partner[]>(INITIAL_PARTNERS);

    // Modal States
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
    const [editingPartner, setEditingPartner] = useState<Partner | null>(null);

    // Local state for the Profile Tab user editing
    const [profileTabUser, setProfileTabUser] = useState<User>(currentUser);

    // Sync when Global Config updates
    useEffect(() => {
        // Only update branding related config, do NOT overwrite agent data from config
        // because we want local state to persist if user is editing profile
        setLocalConfig(prev => ({
            ...prev,
            ...config,
            // Preserve current local agent state unless config change was external 
            // (handled by next effect)
        }));
    }, [config]);

    // Sync when Current User updates
    useEffect(() => {
        if (currentUser) {
            setProfileTabUser(currentUser);
            
            // Only update localConfig agent if currentUser changed significantly or initially
            // This prevents race condition overwrites during save
            const userAsAgent: AgentProfile = {
                name: currentUser.name,
                title: currentUser.title || currentUser.professionalRole || 'Agent',
                brokerage: currentUser.brokerageName || currentUser.company || '',
                location: currentUser.location || 'Edmonton, AB',
                phone: currentUser.phone || '',
                email: currentUser.email,
                imageUrl: currentUser.profilePhoto || config.agent.imageUrl,
                licenseNumber: currentUser.licenseNumber || ''
            };
            
            setLocalConfig(prev => ({
                ...prev,
                agent: userAsAgent
            }));
        }
    }, [currentUser]); // Removed config dependency from here

    const handleUpdateLocal = (changes: Partial<BrandConfig>) => {
        const updated = { ...localConfig, ...changes };
        setLocalConfig(updated);
        // Instant update REMOVED to prevent full app re-renders on keystroke.
        // Sync happens on Save via handleSave.
    };

    const handleSave = () => {
        // 1. Update Global Config (for Home Page)
        updateConfig(localConfig);

        // 2. If the active tab was Profile, we need to save the changes back to the User object
        if (activeTab === 'PROFILE') {
            // Use the full profileTabUser object which contains all fields (password, roles, notes etc)
            // Ensure username syncs with email
            const updatedUser: User = {
                ...profileTabUser,
                username: profileTabUser.email
            };
            
            onUpdateUser(updatedUser);
            
            // Also update the local list of users for the AccessView
            const newUsers = users.map(u => u.id === updatedUser.id ? updatedUser : u);
            setUsers(newUsers);
        }

        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    const handleApplyPreset = (preset: typeof THEME_PRESETS[0]) => {
        handleUpdateLocal({
            primaryColor: preset.colors.primary,
            secondaryColor: preset.colors.secondary,
            accentColor: preset.colors.accent,
            fontHeading: preset.fonts.heading,
            fontBody: preset.fonts.body,
            borderRadius: preset.radius
        });
    };

    // --- CRUD Handlers ---

    const handleSaveUser = (u: User) => {
        let updatedUsers;
        if (editingUser) {
            updatedUsers = users.map(user => user.id === u.id ? u : user);
        } else {
            updatedUsers = [...users, u];
        }
        setUsers(updatedUsers);
        
        // If the user being edited is the current user (or matches the currently displayed agent), update the global config too
        if (u.id === currentUser.id) {
             setProfileTabUser(u); // Sync profile tab state
             const userAsAgent: AgentProfile = {
                name: u.name,
                title: u.title || u.professionalRole || 'Agent',
                brokerage: u.brokerageName || u.company || '',
                location: u.location || 'Edmonton, AB',
                phone: u.phone || '',
                email: u.email,
                imageUrl: u.profilePhoto || config.agent.imageUrl,
                licenseNumber: u.licenseNumber || ''
            };
            updateConfig({ agent: userAsAgent });
            onUpdateUser(u);
        }

        setIsUserModalOpen(false);
        setEditingUser(null);
    };

    const handleSavePartner = (p: Partner) => {
        if (editingPartner) {
            setPartners(partners.map(partner => partner.id === p.id ? p : partner));
        } else {
            setPartners([...partners, p]);
        }
        setIsPartnerModalOpen(false);
        setEditingPartner(null);
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-950 flex font-sans text-slate-200">
            {/* Notifications */}
            <Toast message="Changes Saved Successfully" show={showToast} onClose={() => setShowToast(false)} />

            {/* Modals */}
            {isUserModalOpen && <UserModal user={editingUser} partners={partners} onClose={() => setIsUserModalOpen(false)} onSave={handleSaveUser} />}
            {isPartnerModalOpen && <PartnerModal partner={editingPartner} users={users} onClose={() => setIsPartnerModalOpen(false)} onSave={handleSavePartner} />}

            {/* Sidebar */}
            <aside className="w-72 bg-slate-900 flex flex-col border-r border-slate-800 flex-shrink-0 relative">
                <div className="p-8">
                    <div className="flex items-center gap-3 text-white mb-10">
                        <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg shadow-emerald-500/20">M</div>
                        <div>
                            <span className="font-serif font-bold text-lg tracking-tight block leading-none">MOZAIC</span>
                            <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold">Admin Suite</span>
                        </div>
                    </div>
                    
                    <nav className="space-y-1">
                        {isSuperAdmin && <SidebarItem tab="DASHBOARD" label="Overview" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>} />}
                        
                        {isSuperAdmin && (
                            <>
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Design & Content</div>
                                <SidebarItem tab="BRANDING" label="Visual Style" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>} />
                                <SidebarItem tab="PROFILE" label="Agent Profile (Site)" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                                <SidebarItem tab="CONTENT" label="Site Content" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>} />
                                <SidebarItem tab="FLOOR_PLANS" label="Base44 Floor Plans" activeTab={activeTab} onClick={setActiveTab} icon={<span className="text-lg" aria-hidden="true">▤</span>} />
                                <SidebarItem tab="MODEL_DEFAULTS" label="Model Defaults" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M3 14h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" /></svg>} />
                                
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Settings</div>
                                <SidebarItem tab="ACCESS" label="Users & Roles" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>} />
                                <SidebarItem tab="PARTNERS" label="Agencies" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>} />
                            </>
                        )}
                        
                        {(isClient || isSuperAdmin) && (
                            <>
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Personal</div>
                                {/* Clients only see Profile Tab (which is the Site Agent Profile for them) */}
                                {!isSuperAdmin && (
                                    <SidebarItem tab="PROFILE" label="Agent Profile" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                                )}
                                {isSuperAdmin && (
                                    <SidebarItem tab="MY_SETTINGS" label="My Profile" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>} />
                                )}
                            </>
                        )}
                    </nav>
                </div>
                
                <div className="mt-auto p-6 border-t border-slate-800 bg-black/20">
                     <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold text-sm overflow-hidden">
                            {currentUser.profilePhoto ? <img src={currentUser.profilePhoto} className="w-full h-full object-cover" /> : currentUser.name.charAt(0)}
                        </div>
                        <div className="overflow-hidden">
                            <p className="text-sm font-bold text-white truncate">{currentUser.name}</p>
                            <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                        </div>
                    </div>
                    <button onClick={onExit} className="flex items-center justify-center gap-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 py-3 rounded-xl transition-all w-full text-xs font-bold uppercase tracking-wide">
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 relative">
                <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-slate-200 dark:border-slate-800 h-20 flex items-center justify-between px-8 z-10 sticky top-0">
                     <div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">{activeTab.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</h1>
                        <p className="text-xs text-slate-500">Welcome back, {currentUser.name}</p>
                     </div>
                     <div className="flex items-center gap-4">
                         {(activeTab === 'BRANDING' || activeTab === 'CONTENT' || activeTab === 'PROFILE') && (
                             <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all hover:scale-105 active:scale-95">
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                                 Save Site Config
                             </button>
                         )}
                     </div>
                </header>

                <div className="flex-1 overflow-hidden p-8">
                    {activeTab === 'DASHBOARD' && (
                        <div className="flex flex-col items-center justify-center h-full text-center space-y-4 animate-fade-in">
                             <div className="w-24 h-24 bg-white dark:bg-slate-900 rounded-3xl shadow-xl flex items-center justify-center text-emerald-500 mb-4 animate-scale-in border border-slate-100 dark:border-slate-800">
                                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                             </div>
                             <h2 className="text-3xl font-bold font-serif text-slate-900 dark:text-white">Dashboard Overview</h2>
                             <p className="text-slate-500 max-w-lg mx-auto">
                                {isSuperAdmin 
                                    ? "Welcome to the enhanced configuration suite. Select a module from the left to customize your white-labeled environment." 
                                    : "Manage your profile and account settings."}
                             </p>
                             {isSuperAdmin ? (
                                 <button onClick={() => setActiveTab('BRANDING')} className="mt-4 px-8 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-bold shadow-lg transition-all hover:scale-105">Customize Visuals</button>
                             ) : (
                                 <button onClick={() => setActiveTab('MY_SETTINGS')} className="mt-4 px-8 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-bold shadow-lg transition-all hover:scale-105">My Settings</button>
                             )}
                        </div>
                    )}
                    
                    {/* Public Views (Only for SuperAdmin in this setup) */}
                    {isSuperAdmin && activeTab === 'FLOOR_PLANS' && <FloorPlanPreview />}
                    {isSuperAdmin && activeTab === 'BRANDING' && <BrandingView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} handleApplyPreset={handleApplyPreset} />}
                    {isSuperAdmin && activeTab === 'CONTENT' && <ContentView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} communitySchools={communitySchools} setCommunitySchools={setCommunitySchools} />}
                    {isSuperAdmin && activeTab === 'MODEL_DEFAULTS' && <ModelDefaultsView modelDefaults={modelDefaults} setModelDefaults={setModelDefaults} inventoryData={inventoryData} setInventoryData={setInventoryData} salesData={salesData} setSalesData={setSalesData} onSynced={() => { setShowToast(true); setTimeout(() => setShowToast(false), 3000); }} />}
                    
                    {/* Profile View - Visible to SuperAdmin AND Client */}
                    {(isSuperAdmin || isClient) && activeTab === 'PROFILE' && <ProfileView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} profileUser={profileTabUser} setProfileUser={setProfileTabUser} partners={partners} />}
                    
                    {/* Restricted Tabs */}
                    {activeTab === 'ACCESS' && isSuperAdmin && <AccessView users={users} onEdit={(u) => { setEditingUser(u); setIsUserModalOpen(true); }} onAdd={() => { setEditingUser(null); setIsUserModalOpen(true); }} />}
                    {activeTab === 'PARTNERS' && isSuperAdmin && <PartnersView partners={partners} users={users} onEdit={(p) => { setEditingPartner(p); setIsPartnerModalOpen(true); }} onAdd={() => { setEditingPartner(null); setIsPartnerModalOpen(true); }} />}
                    
                    {/* Personal Settings (For everyone inside admin panel, but mostly for non-superadmins who have limited tabs) */}
                    {activeTab === 'MY_SETTINGS' && (
                        <PersonalSettingsView 
                            user={currentUser} 
                            users={users} 
                            setUsers={setUsers} 
                            onUpdateUser={(updated) => {
                                onUpdateUser(updated);
                                setShowToast(true);
                                setTimeout(() => setShowToast(false), 3000);
                            }} 
                        />
                    )}
                </div>
            </main>
        </div>
    );
};
