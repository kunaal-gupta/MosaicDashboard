
import React, { useState, useEffect, useMemo } from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig, AgentProfile } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';
import {useUsers} from "./api/useUser";
import { useInventoryData } from './api/useData';

interface AdminPanelProps {
  user: User;
  onExit: () => void;
}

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

type Tab = 'DASHBOARD' | 'BRANDING' | 'PROFILE' | 'CONTENT' | 'ACCESS' | 'PARTNERS' | 'DATA' | 'MY_SETTINGS';

type DataField = {
    key: string;
    label: string;
    type?: 'text' | 'email' | 'select' | 'number' | 'date' | 'textarea';
    options?: string[];
    required?: boolean;
    readOnly?: boolean;
    placeholder?: string;
    defaultValue?: string | number;
};

type DataTable = {
    id: string;
    name: string;
    description: string;
    fields: DataField[];
    rows: Record<string, any>[];
    allowBulkUpload?: boolean;
};

const USER_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'ID', readOnly: true },
    { key: 'name', label: 'Name', required: true, placeholder: 'Full name' },
    { key: 'email', label: 'Email', type: 'email', required: true, placeholder: 'name@company.com' },
    { key: 'role', label: 'Role', type: 'select', options: ['SuperAdmin', 'Agent', 'Builder/Client'], required: true, defaultValue: 'Agent' },
    { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], required: true, defaultValue: 'Active' },
    { key: 'company', label: 'Company', placeholder: 'Company' },
    { key: 'phone', label: 'Phone', placeholder: '+1 (555) 555-5555' },
];

const PARTNER_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'ID', readOnly: true },
    { key: 'companyName', label: 'Company', required: true, placeholder: 'Partner name' },
    { key: 'contactName', label: 'Contact Name', placeholder: 'Primary contact' },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Live', 'Draft'], required: true, defaultValue: 'Draft' },
    { key: 'domain', label: 'Domain', placeholder: 'partner.mozaic.ca' },
    { key: 'website', label: 'Website', placeholder: 'https://' },
    { key: 'phone', label: 'Phone' },
];

const PROPERTY_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'Property ID', readOnly: true },
    { key: 'community', label: 'Community', required: true },
    { key: 'address', label: 'Address', required: true },
    { key: 'propertyBuilder', label: 'Builder' },
    { key: 'buildingType', label: 'Building Type' },
    { key: 'propertyStyle', label: 'Property Style' },
    { key: 'beds', label: 'Beds', type: 'number' },
    { key: 'baths', label: 'Baths', type: 'number' },
    { key: 'size', label: 'Size (sq ft)', type: 'number' },
    { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending', 'Sold', 'Expired'], defaultValue: 'Active' },
    { key: 'listPrice', label: 'List Price', type: 'number' },
    { key: 'soldPrice', label: 'Sold Price', type: 'number' },
    { key: 'soldDate', label: 'Sold Date', type: 'date' },
    { key: 'lastTransactionId', label: 'Last Transaction ID', readOnly: true },
    { key: 'lastTransactionStatus', label: 'Last Transaction Status', readOnly: true },
    { key: 'lastTransactionUpdate', label: 'Last Transaction Updated', readOnly: true },
];

const TRANSACTION_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'Transaction ID', readOnly: true },
    { key: 'propertyId', label: 'Property ID', required: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending', 'Sold', 'Expired'], required: true, defaultValue: 'Active' },
    { key: 'dom', label: 'DOM', type: 'number' },
    { key: 'mlsNumber', label: 'MLS Number' },
    { key: 'mlsSource', label: 'MLS Source' },
    { key: 'listPrice', label: 'List Price', type: 'number' },
    { key: 'soldPrice', label: 'Sold Price', type: 'number' },
    { key: 'soldDate', label: 'Sold Date', type: 'date' },
    { key: 'updatedOn', label: 'Updated On', readOnly: true },
];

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
    const [formData, setFormData] = useState<Omit<User, 'id'>>(user ?? {
        username: '',
        name: '',
        email: '',
        role: 'Agent',
        professionalRole: 'Agent',
        status: 'Active',
        lastActive: '',
        phone: '',
        company: '',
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

        if (formData.phone && !/^\+?[\d\s-()]{10,}$/.test(formData.phone)) {
            newErrors.phone = "Invalid format (min 10 digits)";
        }
        // if (formData.professionalRole === 'Agent' || formData.professionalRole === 'Broker') {
        //     // if (!formData.licenseNumber?.trim()) {
        //     //     newErrors.licenseNumber = "Required for Agents/Brokers";
        //     // }
        //
        // }
        if (formData.notes && formData.notes.length > 500) {
            newErrors.notes = "Max 500 characters";
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSave = () => {
        if (validate()) {
            onSave({ ...formData, username: formData.email } as User);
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
    setFormData(prev => ({
      ...prev,
      profilePhoto: file, // ✅ File object
    }));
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
                                    <img
                                      src={
                                        formData.profilePhoto instanceof File
                                          ? URL.createObjectURL(formData.profilePhoto)
                                          : formData.profilePhoto || '/avatar-placeholder.png'
                                      }
                                      alt="Profile"
                                      className="w-full h-full object-cover"
                                    />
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


                    <div className="grid grid-cols-2 gap-4">
                        <InputField label="Phone Number" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} error={errors.phone} />
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Company</label>
                            <select value={formData.company} onChange={handleCompanyChange} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="The Amazing Things Company">The Amazing Things Company</option>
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
                            <select value={formData.role} defaultValue={'Agent'} onChange={e => setFormData({...formData, role: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="SuperAdmin">Super Admin</option>
                                <option value="Agent">Agents</option>
                                <option value="Builder/Client">Builder / Client</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Professional Role</label>
                            <select value={formData.professionalRole || 'Agent'} defaultValue={"Agent"} onChange={e => setFormData({...formData, professionalRole: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option  value="Agent">Agent</option>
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
                            <InputField label="License Expiry" type="date" value={formData.licenseExpiry || ''} onChange={v => setFormData({...formData, licenseExpiry: v})} />
                            <InputField label="License Number" value={formData.licenseNumber || ''} onChange={v => setFormData({...formData, licenseNumber: v})} error={errors.licenseNumber} placeholder={formData.professionalRole !== 'Builder / Developer' ? "Required" : "Optional"} />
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
                <thead><tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400"><th className="p-4 font-bold">User</th><th className="p-4 font-bold">Access Role</th><th className="p-4 font-bold">Professional Role</th><th className="p-4 font-bold">Status</th><th className="p-4 font-bold text-right">Title</th><th className="p-4 font-bold w-12"></th></tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">{users.map((u) => (<tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group"><td className="p-4"><div className="flex items-center gap-3">{u.profilePhoto ? <img src={u.profilePhoto} alt={u.name} className="w-9 h-9 rounded-full object-cover" /> : <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300">{u.name.charAt(0)}</div>}<div><div className="font-bold text-sm text-slate-900 dark:text-white">{u.name}</div><div className="text-xs text-slate-500">{u.company || u.email}</div></div></div></td><td className="p-4"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${u.role === 'SuperAdmin' ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800' : u.role === 'Builder/Client' ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-800' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>{u.role}</span></td><td className="p-4 text-sm text-slate-600 dark:text-slate-300">{u.professionalRole || 'N/A'}</td><td className="p-4"><span className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400"><span className={`w-2 h-2 rounded-full ${u.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>{u.status}</span></td><td className="p-4 text-right text-sm text-slate-500">{u.title}</td><td className="p-4 text-right"><button onClick={() => onEdit(u)} className="text-slate-400 hover:text-emerald-600 transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button></td></tr>))}</tbody>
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

const DataRowModal = ({
    title,
    fields,
    initialValues,
    onClose,
    onSave,
    isSaving
}: {
    title: string;
    fields: DataField[];
    initialValues: Record<string, any>;
    onClose: () => void;
    onSave: (values: Record<string, any>) => Promise<void> | void;
    isSaving: boolean;
}) => {
    const [formData, setFormData] = useState<Record<string, any>>(initialValues);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const validate = () => {
        const nextErrors: Record<string, string> = {};
        fields.forEach(field => {
            if (field.required && !String(formData[field.key] ?? '').trim()) {
                nextErrors[field.key] = `${field.label} is required`;
            }
        });
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        await onSave(formData);
    };

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in max-h-[90vh] overflow-y-auto custom-scrollbar">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center sticky top-0 bg-white dark:bg-slate-900 z-10">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">{title}</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                    {fields.map(field => (
                        <div key={field.key} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                            <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 ${errors[field.key] ? 'text-red-500' : 'text-slate-500'}`}>
                                {field.label}
                            </label>
                            {field.readOnly ? (
                                <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500">
                                    {formData[field.key] || 'Auto-generated'}
                                </div>
                            ) : field.type === 'select' ? (
                                <select
                                    value={formData[field.key] ?? ''}
                                    onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                >
                                    <option value="">Select...</option>
                                    {field.options?.map(option => (
                                        <option key={option} value={option}>{option}</option>
                                    ))}
                                </select>
                            ) : field.type === 'textarea' ? (
                                <textarea
                                    rows={4}
                                    value={formData[field.key] ?? ''}
                                    onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
                                    placeholder={field.placeholder}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                                />
                            ) : (
                                <input
                                    type={field.type ?? 'text'}
                                    value={formData[field.key] ?? ''}
                                    onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
                                    placeholder={field.placeholder}
                                    className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 transition-all ${errors[field.key] ? 'border-red-300 focus:ring-red-200' : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500'}`}
                                />
                            )}
                            {errors[field.key] && <span className="text-[10px] text-red-500 font-bold">{errors[field.key]}</span>}
                        </div>
                    ))}
                </div>
                <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-900 z-10">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button>
                    <button
                        onClick={handleSubmit}
                        disabled={isSaving}
                        className="px-6 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-lg shadow-emerald-600/20 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>
        </div>
    );
};

const DataManagerView = ({
    tables,
    onCreateRow,
    onUpdateRow,
    onDeleteRow,
    onBulkUpload,
    showToast
}: {
    tables: DataTable[];
    onCreateRow: (tableId: string, row: Record<string, any>) => Promise<void>;
    onUpdateRow: (tableId: string, row: Record<string, any>) => Promise<void>;
    onDeleteRow: (tableId: string, row: Record<string, any>) => Promise<void>;
    onBulkUpload: (tableId: string, rows: Record<string, any>[]) => Promise<{ added: number; skipped: number }>;
    showToast: (msg: string, type: 'success' | 'error') => void;
}) => {
    const [activeTableId, setActiveTableId] = useState(tables[0]?.id ?? '');
    const [search, setSearch] = useState('');
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
    const [page, setPage] = useState(1);
    const [modalState, setModalState] = useState<{ mode: 'create' | 'edit'; row: Record<string, any> } | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    const activeTable = useMemo(() => tables.find(table => table.id === activeTableId) ?? tables[0], [activeTableId, tables]);

    useEffect(() => {
        setPage(1);
    }, [activeTableId, search]);

    const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

    const filteredRows = useMemo(() => {
        if (!activeTable) return [];
        if (!search.trim()) return activeTable.rows;
        const query = search.trim().toLowerCase();
        return activeTable.rows.filter(row =>
            activeTable.fields.some(field => String(row[field.key] ?? '').toLowerCase().includes(query))
        );
    }, [activeTable, search]);

    const sortedRows = useMemo(() => {
        if (!sortConfig) return filteredRows;
        const sorted = [...filteredRows].sort((a, b) => {
            const aValue = a[sortConfig.key];
            const bValue = b[sortConfig.key];
            if (aValue === bValue) return 0;
            if (aValue === null || aValue === undefined) return 1;
            if (bValue === null || bValue === undefined) return -1;
            if (typeof aValue === 'number' && typeof bValue === 'number') {
                return aValue - bValue;
            }
            return String(aValue).localeCompare(String(bValue));
        });
        return sortConfig.direction === 'asc' ? sorted : sorted.reverse();
    }, [filteredRows, sortConfig]);

    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
    const paginatedRows = sortedRows.slice((page - 1) * pageSize, page * pageSize);

    const handleSort = (key: string) => {
        setSortConfig(prev => {
            if (prev?.key === key) {
                return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
            }
            return { key, direction: 'asc' };
        });
    };

    const buildDefaultRow = () =>
        activeTable?.fields.reduce((acc, field) => {
            acc[field.key] = field.defaultValue ?? '';
            return acc;
        }, {} as Record<string, any>) ?? {};

    const handleSaveRow = async (values: Record<string, any>) => {
        if (!activeTable) return;
        setIsSaving(true);
        try {
            if (modalState?.mode === 'create') {
                await onCreateRow(activeTable.id, values);
                showToast(`${activeTable.name} record added`, 'success');
            } else {
                await onUpdateRow(activeTable.id, values);
                showToast(`${activeTable.name} record updated`, 'success');
            }
            setModalState(null);
        } catch (err: any) {
            showToast(err?.message || 'Unable to save record', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (row: Record<string, any>) => {
        if (!activeTable) return;
        const confirmed = window.confirm(`Delete this ${activeTable.name} record? This action cannot be undone.`);
        if (!confirmed) return;
        try {
            await onDeleteRow(activeTable.id, row);
            showToast(`${activeTable.name} record deleted`, 'success');
        } catch (err: any) {
            showToast(err?.message || 'Unable to delete record', 'error');
        }
    };

    const parseCsvText = (text: string) => {
        const rows: string[][] = [];
        let current = '';
        let row: string[] = [];
        let inQuotes = false;

        for (let i = 0; i < text.length; i += 1) {
            const char = text[i];
            const nextChar = text[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    current += '"';
                    i += 1;
                } else {
                    inQuotes = !inQuotes;
                }
                continue;
            }

            if (char === ',' && !inQuotes) {
                row.push(current);
                current = '';
                continue;
            }

            if ((char === '\n' || char === '\r') && !inQuotes) {
                if (char === '\r' && nextChar === '\n') {
                    i += 1;
                }
                row.push(current);
                if (row.some(cell => cell.trim() !== '')) {
                    rows.push(row);
                }
                row = [];
                current = '';
                continue;
            }

            current += char;
        }

        if (current.length > 0 || row.length > 0) {
            row.push(current);
            if (row.some(cell => cell.trim() !== '')) {
                rows.push(row);
            }
        }

        return rows;
    };

    const parseSpreadsheet = async (file: File, fields: DataField[]) => {
        const text = await file.text();
        const rows = parseCsvText(text);
        if (!rows.length) return [];
        const headers = rows[0].map(header => header.trim());
        const dataRows = rows.slice(1);
        const mappedRows = dataRows.map(row => {
            const mapped: Record<string, any> = {};
            row.forEach((value, index) => {
                const header = headers[index];
                const match = fields.find(field =>
                    normalizeKey(field.key) === normalizeKey(header) ||
                    normalizeKey(field.label) === normalizeKey(header)
                );
                if (match) {
                    mapped[match.key] = value;
                }
            });
            return mapped;
        }).filter(row => Object.keys(row).length > 0);
        return mappedRows;
    };

    const handleBulkFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!activeTable) return;
        const file = event.target.files?.[0];
        if (!file) return;
        const extension = file.name.split('.').pop()?.toLowerCase();
        if (extension && extension !== 'csv') {
            showToast('Please export Excel files as CSV before uploading.', 'error');
            event.target.value = '';
            return;
        }
        setIsUploading(true);
        try {
            const rows = await parseSpreadsheet(file, activeTable.fields);
            if (!rows.length) {
                showToast('No rows detected in the upload.', 'error');
                return;
            }
            const result = await onBulkUpload(activeTable.id, rows);
            showToast(`Imported ${result.added} rows${result.skipped ? ` (${result.skipped} skipped)` : ''}.`, 'success');
        } catch (err: any) {
            showToast(err?.message || 'Bulk upload failed', 'error');
        } finally {
            setIsUploading(false);
            event.target.value = '';
        }
    };

    const handleDownloadTemplate = () => {
        if (!activeTable) return;
        const headers = activeTable.fields.map(field => `"${field.label}"`);
        const csvContent = `${headers.join(',')}\n`;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${activeTable.name.replace(/\s+/g, '_')}_template.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    if (!activeTable) {
        return <div className="text-slate-400">No data tables available.</div>;
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Data Administration</h3>
                    <p className="text-sm text-slate-500">Manage core tables, apply edits, and import structured datasets.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {tables.map(table => (
                        <button
                            key={table.id}
                            onClick={() => setActiveTableId(table.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTableId === table.id ? 'bg-slate-900 text-white shadow-lg' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400'}`}
                        >
                            {table.name}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
                <div className="xl:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                        <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activeTable.name}</h4>
                            <p className="text-xs text-slate-500">{activeTable.description}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button onClick={() => setModalState({ mode: 'create', row: buildDefaultRow() })} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all">
                                + Add Record
                            </button>
                            {activeTable.allowBulkUpload && (
                                <label className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${isUploading ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-white dark:bg-slate-900 text-slate-600 border-slate-200 dark:border-slate-700 hover:border-emerald-400'}`}>
                                    {isUploading ? 'Uploading...' : 'Bulk Upload (CSV)'}
                                    <input type="file" className="hidden" accept=".csv" onChange={handleBulkFile} />
                                </label>
                            )}
                            <button onClick={handleDownloadTemplate} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-200 rounded-xl text-xs font-bold">
                                Download Template
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4">
                        <div className="relative flex-1">
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search records..."
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-900 dark:text-white">{sortedRows.length}</span> rows
                        </div>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                        <table className="min-w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase tracking-wider text-slate-500">
                                <tr>
                                    {activeTable.fields.map(field => (
                                        <th key={field.key} className="px-4 py-3 font-bold cursor-pointer" onClick={() => handleSort(field.key)}>
                                            <div className="flex items-center gap-1">
                                                {field.label}
                                                {sortConfig?.key === field.key && (
                                                    <span className="text-[10px]">{sortConfig.direction === 'asc' ? '▲' : '▼'}</span>
                                                )}
                                            </div>
                                        </th>
                                    ))}
                                    <th className="px-4 py-3 font-bold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginatedRows.map((row, idx) => (
                                    <tr key={row.id ?? idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                                        {activeTable.fields.map(field => (
                                            <td key={field.key} className="px-4 py-3 text-sm text-slate-700 dark:text-slate-200">
                                                {String(row[field.key] ?? '-')}
                                            </td>
                                        ))}
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => setModalState({ mode: 'edit', row })}
                                                    className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(row)}
                                                    className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {!paginatedRows.length && (
                                    <tr>
                                        <td colSpan={activeTable.fields.length + 1} className="px-4 py-8 text-center text-sm text-slate-400">
                                            No records match your filters.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 text-xs text-slate-500">
                        <span>Page {page} of {totalPages}</span>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setPage(prev => Math.max(1, prev - 1))}
                                disabled={page === 1}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                            >
                                Previous
                            </button>
                            <button
                                onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
                                disabled={page === totalPages}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-4 shadow-sm">
                    <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Table Insights</h4>
                        <p className="text-xs text-slate-500">Operational summary for the selected dataset.</p>
                    </div>
                    <div className="space-y-3">
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Total Records</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{activeTable.rows.length}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Visible Results</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{filteredRows.length}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Bulk Import</p>
                            <p className="text-sm text-slate-500">Upload CSVs directly or export Excel sheets as CSV before import.</p>
                        </div>
                    </div>
                </div>
            </div>

            {modalState && (
                <DataRowModal
                    title={modalState.mode === 'create' ? `Add ${activeTable.name}` : `Edit ${activeTable.name}`}
                    fields={activeTable.fields}
                    initialValues={modalState.row}
                    onClose={() => setModalState(null)}
                    onSave={handleSaveRow}
                    isSaving={isSaving}
                />
            )}
        </div>
    );
};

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
        updateField('profilePhoto', file); // ✅ File, NOT Base64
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
                            <option value="The Amazing Things Company">The Amazing Things Company</option>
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
                        <InputField label="License Number" value={profileUser.licenseNumber || ''} onChange={(v) => updateField('licenseNumber', v)} placeholder="Required" />
                        <InputField label="License Expiry" type="date" value={profileUser.licenseExpiry || ''} onChange={(v) => updateField('licenseExpiry', v)} />

                    </div>

                    <div className="grid grid-cols-2 gap-4">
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
                    <p>{localConfig.agent.company}</p>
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

const ContentView = ({ localConfig, handleUpdateLocal }: any) => (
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
    </div>
);

const PersonalSettingsView = ({ user, updateUser }: { user: User; updateUser: (u: User) => Promise<void> }) => {
    // Kept for SuperAdmin personal settings
    const [formData, setFormData] = useState<User>(user);
    const handleSave = async () => {await updateUser(formData);};
    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setFormData(prev => ({
          ...prev,
          profilePhoto: file, // ✅
        }));
      }
    };

    return (
        <div className="max-w-3xl mx-auto h-full overflow-y-auto custom-scrollbar pb-32">
             <div className="mb-8"><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">My Settings</h3><p className="text-sm text-slate-500">Manage your personal account details.</p></div>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-8 shadow-sm">
                <div className="flex items-center gap-6 pb-8 border-b border-slate-100 dark:border-slate-800"><div className="relative group w-24 h-24 flex-shrink-0"><label className="block w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 relative cursor-pointer group hover:border-emerald-500 transition-colors">{formData.profilePhoto ? <img src={formData.profilePhoto} alt="Profile" className="w-full h-full object-cover" /> : <div className="flex flex-col items-center justify-center h-full text-slate-400"><span className="text-[9px] font-bold uppercase">Upload</span></div>}<div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span className="text-white text-xs font-bold">Change</span></div><input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} /></label></div><div><h4 className="font-bold text-slate-900 dark:text-white text-lg">{formData.name}</h4><p className="text-sm text-slate-500">{formData.email}</p><p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1 uppercase tracking-wide">{formData.role}</p></div></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="Full Name" value={formData.name} onChange={v => setFormData({...formData, name: v})} /><InputField label="Phone Number" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} /><InputField label="Company" value={formData.company || ''} onChange={v => setFormData({...formData, company: v})} /><div className="opacity-50 pointer-events-none"><InputField label="Email (Username) - Contact Admin to Change" value={formData.email} onChange={() => {}} /></div></div>
                <div className="flex justify-end pt-4"><button onClick={handleSave} className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all">Update Profile</button></div>
            </div>
        </div>
    );
};

// --- Main Component ---

const AdminPanel: React.FC<AdminPanelProps> = ({ user: currentUser, onExit }) => {
    const { config, updateConfig } = useConfig();
    const { users, loading, error, refetch, createUser, updateUser, deleteUser } = useUsers();
    const { analyticsData } = useInventoryData();

    // Access Control
    const isSuperAdmin = currentUser.role === 'SuperAdmin';
    const isClient = currentUser.role === 'Builder/Client';
    const isAgent = currentUser.role === 'Agent';
    const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

    const showToast = (msg: string, type: 'success' | 'error') => {
      setToast({ msg, type });
      setTimeout(() => setToast(null), 3000);
    };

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

    // Initial Data
    const [partners, setPartners] = useState<Partner[]>(INITIAL_PARTNERS);
    const [properties, setProperties] = useState<Record<string, any>[]>([]);
    const [transactions, setTransactions] = useState<Record<string, any>[]>([]);
    const [inventoryInitialized, setInventoryInitialized] = useState(false);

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
                company: currentUser.company || '',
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

    useEffect(() => {
        if (inventoryInitialized || properties.length || transactions.length) return;
        const allItems = Object.values(analyticsData ?? {}).flat();
        if (!allItems.length) return;

        const initialProperties: Record<string, any>[] = [];
        const initialTransactions: Record<string, any>[] = [];
        const seen = new Set<string>();

        const buildTransactionId = (propertyId: string, timestamp?: string | null) => {
            const suffix = timestamp ? String(new Date(timestamp).getTime()).slice(-6) : Math.random().toString(36).slice(2, 7);
            return `T${propertyId.replace(/[^0-9]/g, '').slice(-4)}${suffix}`.toUpperCase();
        };

        allItems.forEach(item => {
            if (!item?.id || seen.has(item.id)) return;
            seen.add(item.id);
            const transactionId = buildTransactionId(item.id, item.lastTransactionUpdate);
            const updatedOn = item.lastTransactionUpdate ?? new Date().toISOString();

            initialTransactions.push({
                id: transactionId,
                propertyId: item.id,
                status: item.status ?? 'Active',
                dom: item.dom ?? null,
                mlsNumber: item.mlsNumber ?? '',
                mlsSource: item.mlsSource ?? '',
                listPrice: item.listPrice ?? null,
                soldPrice: item.soldPrice ?? null,
                soldDate: item.soldDate ?? null,
                updatedOn
            });

            initialProperties.push({
                id: item.id,
                community: item.community ?? '',
                address: item.address ?? '',
                propertyBuilder: item.propertyBuilder ?? '',
                buildingType: item.buildingType ?? '',
                propertyStyle: item.propertyStyle ?? '',
                beds: item.beds ?? null,
                baths: item.baths ?? null,
                size: item.size ?? null,
                status: item.status ?? 'Active',
                listPrice: item.listPrice ?? null,
                soldPrice: item.soldPrice ?? null,
                soldDate: item.soldDate ?? null,
                lastTransactionId: transactionId,
                lastTransactionStatus: item.status ?? 'Active',
                lastTransactionUpdate: updatedOn
            });
        });

        setProperties(initialProperties);
        setTransactions(initialTransactions);
        setInventoryInitialized(true);
    }, [analyticsData, inventoryInitialized, properties.length, transactions.length]);

    const handleUpdateLocal = (changes: Partial<BrandConfig>) => {
        const updated = { ...localConfig, ...changes };
        setLocalConfig(updated);
        // Instant update REMOVED to prevent full app re-renders on keystroke.
        // Sync happens on Save via handleSave.
    };

    const handleSave = async () => {
      // 1. Update Global Config (Home / Branding)
      updateConfig(localConfig);

      // 2. Save Profile changes to DB
      if (activeTab === 'PROFILE' && profileTabUser) {
        const payload = {
          ...profileTabUser,
          email: profileTabUser.email, // keep username/email in sync
        };

        try {
          await updateUser(payload);   // ✅ DB + state update
        } catch (err) {
          console.error('Failed to update profile', err);
          return;
        }
      }

    showToast('Settings saved successfully', 'success');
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

    const handleSaveUser = async (u: User ) => {
      try {
        if (editingUser) {
          await updateUser(u);
          showToast('User updated successfully', 'success');
        } else {
          await createUser(u);
          showToast('User created successfully', 'success');
        }

        setIsUserModalOpen(false);
        setEditingUser(null);
      }
      catch (err: any) {
          console.error('Save user failed:', err);

          if (err?.code === 'EMAIL_EXISTS' || err?.status === 409) {
            showToast('A user with this email already exists.', 'error');
          } else {
            showToast(err?.message || 'Failed to save user', 'error');
          }
        }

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

    const dataTables = useMemo<DataTable[]>(() => ([
        {
            id: 'users',
            name: 'Users',
            description: 'System users with roles, access status, and contact details.',
            fields: USER_TABLE_FIELDS,
            rows: users,
            allowBulkUpload: true
        },
        {
            id: 'partners',
            name: 'Agencies',
            description: 'Partner agencies and white-label customer records.',
            fields: PARTNER_TABLE_FIELDS,
            rows: partners,
            allowBulkUpload: true
        },
        {
            id: 'properties',
            name: 'Properties',
            description: 'Property inventory, metadata, and linked transaction snapshots.',
            fields: PROPERTY_TABLE_FIELDS,
            rows: properties,
            allowBulkUpload: true
        },
        {
            id: 'transactions',
            name: 'Transactions',
            description: 'Transaction history records tied to individual properties.',
            fields: TRANSACTION_TABLE_FIELDS,
            rows: transactions,
            allowBulkUpload: true
        }
    ]), [partners, properties, transactions, users]);

    const normalizeUserRole = (value: string | undefined): User['role'] => {
        if (value === 'SuperAdmin' || value === 'Builder/Client' || value === 'Agent') {
            return value;
        }
        return 'Agent';
    };

    const normalizeUserStatus = (value: string | undefined): User['status'] => {
        return value === 'Inactive' ? 'Inactive' : 'Active';
    };

    const normalizePartnerStatus = (value: string | undefined): Partner['status'] => {
        return value === 'Live' ? 'Live' : 'Draft';
    };

    const normalizeTransactionStatus = (value: string | undefined) => {
        if (value === 'Pending' || value === 'Sold' || value === 'Expired') {
            return value;
        }
        return 'Active';
    };

    const buildPropertyId = () => `P${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
    const buildTransactionId = () => `T${Math.random().toString(36).slice(2, 9).toUpperCase()}`;

    const syncPropertyTransaction = (propertyId: string, transaction: Record<string, any>) => {
        setProperties(prev =>
            prev.map(property =>
                property.id === propertyId
                    ? {
                          ...property,
                          status: normalizeTransactionStatus(transaction.status ?? property.status),
                          listPrice: transaction.listPrice ?? property.listPrice,
                          soldPrice: transaction.soldPrice ?? property.soldPrice,
                          soldDate: transaction.soldDate ?? property.soldDate,
                          lastTransactionId: transaction.id,
                          lastTransactionStatus: normalizeTransactionStatus(transaction.status ?? property.status),
                          lastTransactionUpdate: transaction.updatedOn
                      }
                    : property
            )
        );
    };

    const updatePropertyLastTransaction = (propertyId: string, updatedTransactions: Record<string, any>[]) => {
        const propertyTransactions = updatedTransactions
            .filter(transaction => transaction.propertyId === propertyId)
            .sort((a, b) => new Date(b.updatedOn ?? 0).getTime() - new Date(a.updatedOn ?? 0).getTime());
        const latest = propertyTransactions[0];
        setProperties(prev =>
            prev.map(property =>
                property.id === propertyId
                    ? {
                          ...property,
                          lastTransactionId: latest?.id ?? null,
                          lastTransactionStatus: latest ? normalizeTransactionStatus(latest.status) : null,
                          lastTransactionUpdate: latest?.updatedOn ?? null,
                          status: latest ? normalizeTransactionStatus(latest.status) : property.status,
                          listPrice: latest?.listPrice ?? property.listPrice,
                          soldPrice: latest?.soldPrice ?? property.soldPrice,
                          soldDate: latest?.soldDate ?? property.soldDate
                      }
                    : property
            )
        );
    };

    const handleDataCreate = async (tableId: string, row: Record<string, any>) => {
        if (tableId === 'users') {
            const payload: User = {
                id: row.id ?? '',
                username: row.email ?? '',
                name: row.name ?? '',
                email: row.email ?? '',
                role: normalizeUserRole(row.role),
                status: normalizeUserStatus(row.status),
                lastActive: new Date().toISOString(),
                phone: row.phone ?? '',
                company: row.company ?? '',
                professionalRole: row.professionalRole ?? 'Agent',
                title: row.title ?? '',
                location: row.location ?? '',
                licenseNumber: row.licenseNumber ?? '',
                licenseExpiry: row.licenseExpiry ?? null,
                notes: row.notes ?? ''
            };
            await createUser(payload);
            return;
        }

        if (tableId === 'partners') {
            const slugBase = String(row.companyName ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            const newPartner: Partner = {
                id: row.id ?? Math.random().toString(36).slice(2),
                slug: row.slug ?? (slugBase || `partner-${Date.now()}`),
                companyName: row.companyName ?? '',
                contactName: row.contactName ?? '',
                email: row.email ?? '',
                domain: row.domain ?? '',
                status: normalizePartnerStatus(row.status),
                website: row.website ?? '',
                phone: row.phone ?? '',
                description: row.description ?? '',
                notes: row.notes ?? ''
            };
            setPartners(prev => [...prev, newPartner]);
        }

        if (tableId === 'properties') {
            const newProperty = {
                id: row.id ?? buildPropertyId(),
                community: row.community ?? '',
                address: row.address ?? '',
                propertyBuilder: row.propertyBuilder ?? '',
                buildingType: row.buildingType ?? '',
                propertyStyle: row.propertyStyle ?? '',
                beds: row.beds ?? null,
                baths: row.baths ?? null,
                size: row.size ?? null,
                status: normalizeTransactionStatus(row.status),
                listPrice: row.listPrice ?? null,
                soldPrice: row.soldPrice ?? null,
                soldDate: row.soldDate ?? null,
                lastTransactionId: row.lastTransactionId ?? null,
                lastTransactionStatus: row.lastTransactionStatus ?? null,
                lastTransactionUpdate: row.lastTransactionUpdate ?? null
            };
            setProperties(prev => [...prev, newProperty]);
        }

        if (tableId === 'transactions') {
            if (!row.propertyId) {
                throw new Error('Property ID is required for transactions.');
            }
            const propertyExists = properties.some(property => property.id === row.propertyId);
            if (!propertyExists) {
                throw new Error('Property not found. Create the property first.');
            }
            const transaction = {
                id: row.id ?? buildTransactionId(),
                propertyId: row.propertyId,
                status: normalizeTransactionStatus(row.status),
                dom: row.dom ?? null,
                mlsNumber: row.mlsNumber ?? '',
                mlsSource: row.mlsSource ?? '',
                listPrice: row.listPrice ?? null,
                soldPrice: row.soldPrice ?? null,
                soldDate: row.soldDate ?? null,
                updatedOn: new Date().toISOString()
            };
            setTransactions(prev => [...prev, transaction]);
            syncPropertyTransaction(row.propertyId, transaction);
        }
    };

    const handleDataUpdate = async (tableId: string, row: Record<string, any>) => {
        if (tableId === 'users') {
            const existing = users.find(u => u.id === row.id);
            if (!existing) throw new Error('User not found');
            const payload: User = {
                ...existing,
                ...row,
                username: row.email ?? existing.email,
                role: normalizeUserRole(row.role ?? existing.role),
                status: normalizeUserStatus(row.status ?? existing.status)
            };
            await updateUser(payload);
            return;
        }

        if (tableId === 'partners') {
            setPartners(prev =>
                prev.map(partner =>
                    partner.id === row.id
                        ? { ...partner, ...row, status: normalizePartnerStatus(row.status ?? partner.status) }
                        : partner
                )
            );
        }

        if (tableId === 'properties') {
            setProperties(prev =>
                prev.map(property =>
                    property.id === row.id
                        ? {
                              ...property,
                              ...row,
                              status: normalizeTransactionStatus(row.status ?? property.status)
                          }
                        : property
                )
            );
        }

        if (tableId === 'transactions') {
            if (!row.propertyId) {
                throw new Error('Property ID is required for transactions.');
            }
            const propertyExists = properties.some(property => property.id === row.propertyId);
            if (!propertyExists) {
                throw new Error('Property not found. Create the property first.');
            }
            const transaction = {
                id: buildTransactionId(),
                propertyId: row.propertyId,
                status: normalizeTransactionStatus(row.status),
                dom: row.dom ?? null,
                mlsNumber: row.mlsNumber ?? '',
                mlsSource: row.mlsSource ?? '',
                listPrice: row.listPrice ?? null,
                soldPrice: row.soldPrice ?? null,
                soldDate: row.soldDate ?? null,
                updatedOn: new Date().toISOString()
            };
            setTransactions(prev => [...prev, transaction]);
            syncPropertyTransaction(row.propertyId, transaction);
        }
    };

    const handleDataDelete = async (tableId: string, row: Record<string, any>) => {
        if (tableId === 'users') {
            if (!row.id) throw new Error('Missing user id');
            await deleteUser(row.id);
            return;
        }

        if (tableId === 'partners') {
            setPartners(prev => prev.filter(partner => partner.id !== row.id));
        }

        if (tableId === 'properties') {
            setProperties(prev => prev.filter(property => property.id !== row.id));
            setTransactions(prev => prev.filter(transaction => transaction.propertyId !== row.id));
        }

        if (tableId === 'transactions') {
            setTransactions(prev => {
                const updated = prev.filter(transaction => transaction.id !== row.id);
                if (row.propertyId) {
                    updatePropertyLastTransaction(row.propertyId, updated);
                }
                return updated;
            });
        }
    };

    const handleBulkUpload = async (tableId: string, rows: Record<string, any>[]) => {
        let added = 0;
        let skipped = 0;

        if (tableId === 'users') {
            for (const row of rows) {
                if (!row.email || !row.name) {
                    skipped += 1;
                    continue;
                }
                const payload: User = {
                    id: row.id ?? '',
                    username: row.email,
                    name: row.name,
                    email: row.email,
                    role: normalizeUserRole(row.role),
                    status: normalizeUserStatus(row.status),
                    lastActive: new Date().toISOString(),
                    phone: row.phone ?? '',
                    company: row.company ?? '',
                    professionalRole: row.professionalRole ?? 'Agent',
                    title: row.title ?? '',
                    location: row.location ?? '',
                    licenseNumber: row.licenseNumber ?? '',
                    licenseExpiry: row.licenseExpiry ?? null,
                    notes: row.notes ?? ''
                };
                await createUser(payload);
                added += 1;
            }
        }

        if (tableId === 'partners') {
            const newPartners: Partner[] = [];
            rows.forEach(row => {
                if (!row.companyName || !row.email) {
                    skipped += 1;
                    return;
                }
                const slugBase = String(row.companyName ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                newPartners.push({
                    id: row.id ?? Math.random().toString(36).slice(2),
                    slug: row.slug ?? (slugBase || `partner-${Date.now()}`),
                    companyName: row.companyName,
                    contactName: row.contactName ?? '',
                    email: row.email,
                    domain: row.domain ?? '',
                    status: normalizePartnerStatus(row.status),
                    website: row.website ?? '',
                    phone: row.phone ?? '',
                    description: row.description ?? '',
                    notes: row.notes ?? ''
                });
            });
            if (newPartners.length) {
                setPartners(prev => [...prev, ...newPartners]);
                added = newPartners.length;
            }
        }

        if (tableId === 'properties') {
            const newProperties: Record<string, any>[] = [];
            rows.forEach(row => {
                if (!row.community || !row.address) {
                    skipped += 1;
                    return;
                }
                newProperties.push({
                    id: row.id ?? buildPropertyId(),
                    community: row.community,
                    address: row.address,
                    propertyBuilder: row.propertyBuilder ?? '',
                    buildingType: row.buildingType ?? '',
                    propertyStyle: row.propertyStyle ?? '',
                    beds: row.beds ?? null,
                    baths: row.baths ?? null,
                    size: row.size ?? null,
                    status: normalizeTransactionStatus(row.status),
                    listPrice: row.listPrice ?? null,
                    soldPrice: row.soldPrice ?? null,
                    soldDate: row.soldDate ?? null,
                    lastTransactionId: row.lastTransactionId ?? null,
                    lastTransactionStatus: row.lastTransactionStatus ?? null,
                    lastTransactionUpdate: row.lastTransactionUpdate ?? null
                });
            });
            if (newProperties.length) {
                setProperties(prev => [...prev, ...newProperties]);
                added = newProperties.length;
            }
        }

        if (tableId === 'transactions') {
            const newTransactions: Record<string, any>[] = [];
            rows.forEach(row => {
                if (!row.propertyId) {
                    skipped += 1;
                    return;
                }
                const propertyExists = properties.some(property => property.id === row.propertyId);
                if (!propertyExists) {
                    skipped += 1;
                    return;
                }
                const transaction = {
                    id: row.id ?? buildTransactionId(),
                    propertyId: row.propertyId,
                    status: normalizeTransactionStatus(row.status),
                    dom: row.dom ?? null,
                    mlsNumber: row.mlsNumber ?? '',
                    mlsSource: row.mlsSource ?? '',
                    listPrice: row.listPrice ?? null,
                    soldPrice: row.soldPrice ?? null,
                    soldDate: row.soldDate ?? null,
                    updatedOn: new Date().toISOString()
                };
                newTransactions.push(transaction);
            });
            if (newTransactions.length) {
                setTransactions(prev => [...prev, ...newTransactions]);
                newTransactions.forEach(transaction => syncPropertyTransaction(transaction.propertyId, transaction));
                added = newTransactions.length;
            }
        }

        return { added, skipped };
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-950 flex font-sans text-slate-200">
            {/* Notifications */}
            {toast && (
              <div className={`fixed bottom-6 right-6 z-[10001] px-4 py-2 rounded-lg shadow-lg
                ${toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-green-600 text-white'}`}>
                {toast.msg}
              </div>
)}

            {/* Modals */}
            {isUserModalOpen && <UserModal user={editingUser} partners={partners} onClose={() => setIsUserModalOpen(false)} onSave={handleSaveUser} />}
            {isPartnerModalOpen && <PartnerModal partner={editingPartner} users={users} onClose={() => setIsPartnerModalOpen(false)} onSave={handleSavePartner} />}

            {/* Sidebar */}
            <aside className="w-72 bg-slate-900 flex flex-col border-r border-slate-800 flex-shrink-0 relative">
                <div className="p-8">
                    <div className="flex items-center gap-3 text-white mb-10">
                        <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg shadow-emerald-500/20">R</div>
                        <div>
                            <span className="font-serif font-bold text-lg tracking-tight block leading-none">Radar Real Estate</span>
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
                                
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Settings</div>
                                <SidebarItem tab="ACCESS" label="Users & Roles" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>} />
                                <SidebarItem tab="PARTNERS" label="Agencies" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>} />
                                <SidebarItem tab="DATA" label="Data Manager" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h12a2 2 0 012 2v3a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm0 9a2 2 0 012-2h12a2 2 0 012 2v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3z" /></svg>} />
                            </>
                        )}
                        
                        {(isClient || isSuperAdmin) && (
                            <>
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Personal</div>
                                {/* Clients only see Profile Tab (which is the Site Agent Profile for them) */}
                                {!isSuperAdmin && (
                                    <SidebarItem tab="PROFILE" label="Agent Profile" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                                )}
                                {/*{isSuperAdmin && (*/}
                                {/*    <SidebarItem tab="MY_SETTINGS" label="My Profile" activeTab={activeTab} onClick={setActiveTab} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>} />*/}
                                {/*)}*/}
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
                        Go Back
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 relative">
                  {error && (
                    <div className="mx-8 mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
                      <span>{error}</span>
                      <button
                        onClick={refetch}
                        className="ml-4 text-xs font-semibold text-red-700 underline hover:text-red-900"
                      >
                        Retry
                      </button>
                    </div>
                  )}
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
                    {isSuperAdmin && activeTab === 'BRANDING' && <BrandingView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} handleApplyPreset={handleApplyPreset} />}
                    {isSuperAdmin && activeTab === 'CONTENT' && <ContentView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} />}
                    
                    {/* Profile View - Visible to SuperAdmin AND Client */}
                    {(isSuperAdmin || isClient) && activeTab === 'PROFILE' && <ProfileView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} profileUser={profileTabUser} setProfileUser={setProfileTabUser} partners={partners} />}


                    {/* Restricted Tabs */}
                    {activeTab === 'ACCESS' && isSuperAdmin && (
                      loading ? (
                        <div className="text-slate-400">Loading users…</div>
                      ) : (
                        <AccessView
                          users={users}
                          onEdit={(u) => {setEditingUser(u); setIsUserModalOpen(true);}}
                          onAdd={() => {setEditingUser(null); setIsUserModalOpen(true); }}
                        />
                      )
                    )}
                    {activeTab === 'PARTNERS' && isSuperAdmin && <PartnersView partners={partners} users={users} onEdit={(p) => { setEditingPartner(p); setIsPartnerModalOpen(true); }} onAdd={() => { setEditingPartner(null); setIsPartnerModalOpen(true); }} />}
                    {activeTab === 'DATA' && isSuperAdmin && (
                        <DataManagerView
                            tables={dataTables}
                            onCreateRow={handleDataCreate}
                            onUpdateRow={handleDataUpdate}
                            onDeleteRow={handleDataDelete}
                            onBulkUpload={handleBulkUpload}
                            showToast={showToast}
                        />
                    )}
                    
                    {/* Personal Settings (For everyone inside admin panel, but mostly for non-superadmins who have limited tabs) */}
                    {activeTab === 'MY_SETTINGS' && (
                        <PersonalSettingsView 
                            user={currentUser}
                            updateUser={updateUser}
                        />
                    )}
                </div>
            </main>
        </div>
    );
};
export default AdminPanel
