
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';

// --- Mock Database (Simulating Backend Persistence) ---
const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now', phone: '587-555-0101', company: 'Mozaic Realty', persona: 'Agent' },
    { id: '2', username: 'apex_admin', role: 'PartnerAdmin', partnerId: '1', name: 'David Miller', email: 'david@apexhomes.com', status: 'Active', lastActive: '12 mins ago', phone: '587-555-0102', company: 'Apex Homes', persona: 'Builder' },
    { id: '3', username: 'apex_sarah', role: 'Agent', partnerId: '1', name: 'Sarah Jenkins', email: 'sarah@apexhomes.com', status: 'Active', lastActive: '4 hours ago', phone: '587-555-0103', company: 'Apex Homes', persona: 'Agent' },
    { id: '4', username: 'bluesky_jen', role: 'PartnerAdmin', partnerId: '2', name: 'Jennifer Wu', email: 'jen@bluesky.com', status: 'Active', lastActive: '2 days ago', phone: '587-555-0104', company: 'BlueSky Realty', persona: 'Agent' },
    { id: '5', username: 'bluesky_tom', role: 'Agent', partnerId: '2', name: 'Tom Ford', email: 'tom@bluesky.com', status: 'Inactive', lastActive: '1 week ago', phone: '587-555-0105', company: 'BlueSky Realty', persona: 'Agent' },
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
        id: '2', slug: 'bluesky', companyName: 'BlueSky Realty', contactName: 'Jennifer Wu', email: 'office@bluesky.com', domain: 'bluesky.mozaic.ca', status: 'Draft',
        website: 'https://blueskyrealty.ca', address: '456 Sky High Blvd', city: 'Calgary', province: 'AB', phone: '403-555-9876', description: 'Innovative real estate agency focused on sustainable living.',
        brandConfig: {
            companyName: 'BlueSky', logoUrl: null, primaryColor: '#0ea5e9', secondaryColor: '#0f172a', accentColor: '#ec4899',
            agent: { ...AGENT_DATA, name: 'Jennifer Wu', email: 'jen@bluesky.com' }, terms: TERMS_TEXT 
        }
    },
];

// Mock Activity Log for "Monitoring All Activities"
const MOCK_ACTIVITY_LOG = [
    { id: 1, type: 'LOGIN', user: 'apex_admin', agency: 'Apex Homes', time: '12 mins ago', details: 'Successful login from IP 192.168.1.1' },
    { id: 2, type: 'UPDATE', user: 'bluesky_jen', agency: 'BlueSky Realty', time: '2 hours ago', details: 'Updated brand color palette' },
    { id: 3, type: 'CREATE', user: 'apex_admin', agency: 'Apex Homes', time: '5 hours ago', details: 'Created new user account: Sarah Jenkins' },
    { id: 4, type: 'LISTING', user: 'apex_sarah', agency: 'Apex Homes', time: '1 day ago', details: 'Marked Lot 44 as PENDING' },
    { id: 5, type: 'SYSTEM', user: 'System', agency: 'Global', time: '1 day ago', details: 'Weekly backup completed' },
];

interface AdminPanelProps {
    user: User; // The logged-in user
    onExit: () => void;
}

type Tab = 'DASHBOARD' | 'BRANDING' | 'TEAM' | 'PARTNERS';

// --- Reusable Modal Components ---

interface ModalProps {
    isOpen: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}

const BaseModal: React.FC<ModalProps> = ({ isOpen, title, onClose, children }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="relative bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg shadow-2xl animate-scale-in border border-slate-100 dark:border-slate-800 flex flex-col max-h-[90vh]">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                    <h3 className="text-xl font-bold font-serif text-slate-900 dark:text-white">{title}</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                <div className="p-6 overflow-y-auto custom-scrollbar">
                    {children}
                </div>
            </div>
        </div>
    );
};

// --- User Management Modal ---

interface UserModalProps {
    isOpen: boolean;
    user?: User | null;
    currentUserRole: string; 
    partnerId?: string; 
    existingCompanies: string[];
    onClose: () => void;
    onSave: (user: User) => void;
    onCreatePartner: () => void;
}

const UserModal: React.FC<UserModalProps> = ({ isOpen, user, currentUserRole, partnerId, existingCompanies, onClose, onSave, onCreatePartner }) => {
    const [formData, setFormData] = useState<Partial<User>>({
        name: '', username: '', password: '', email: '', role: 'Agent', status: 'Active',
        phone: '', company: '', persona: 'Agent'
    });
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (user) {
            setFormData(user);
        } else {
            setFormData({ 
                name: '', username: '', password: '', email: '', 
                role: currentUserRole === 'SuperAdmin' && !partnerId ? 'PartnerAdmin' : 'Agent', 
                status: 'Active',
                phone: '', company: partnerId ? existingCompanies.find(c => c.includes(partnerId)) || '' : '', persona: 'Agent'
            });
        }
        setErrors({});
    }, [user, isOpen, currentUserRole, partnerId]);

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/; // Basic phone validation

        if (!formData.name) newErrors.name = 'Full Name is required';
        
        if (!formData.email) {
            newErrors.email = 'Email is required';
        } else if (!emailRegex.test(formData.email)) {
            newErrors.email = 'Invalid email format';
        }

        if (!formData.phone) {
            newErrors.phone = 'Phone number is required';
        } else if (!phoneRegex.test(formData.phone)) {
            newErrors.phone = 'Invalid phone number format';
        }

        // Company is OPTIONAL
        
        if (!formData.username) newErrors.username = 'Username is required';
        if (!formData.password) newErrors.password = 'Password is required';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleEmailChange = (val: string) => {
        setFormData(prev => ({
            ...prev,
            email: val,
            username: val // Auto-populate username with email
        }));
        if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
        if (errors.username) setErrors(prev => ({ ...prev, username: '' }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (validateForm()) {
            onSave({ 
                id: user?.id || Date.now().toString(),
                lastActive: user?.lastActive || 'Never',
                partnerId: partnerId || user?.partnerId, 
                ...formData 
            } as User);
        }
    };

    return (
        <BaseModal isOpen={isOpen} title={user ? "Edit Team Member" : "Add Team Member"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-4">
                
                {/* Access Role & Persona */}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                         <label className="block text-xs font-semibold text-slate-500 mb-1.5">System Access Role</label>
                         <select 
                            disabled={currentUserRole !== 'SuperAdmin'}
                            value={formData.role} 
                            onChange={e => setFormData({...formData, role: e.target.value as any})} 
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                        >
                            <option value="Agent">Agent</option>
                            <option value="PartnerAdmin">Partner Admin</option>
                            {currentUserRole === 'SuperAdmin' && <option value="SuperAdmin">Super Admin</option>}
                        </select>
                    </div>
                     <div>
                         <label className="block text-xs font-semibold text-slate-500 mb-1.5">Primary Role (Persona)</label>
                         <select 
                            value={formData.persona} 
                            onChange={e => setFormData({...formData, persona: e.target.value as any})} 
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            <option value="Buyer">Buyer</option>
                            <option value="Seller">Seller</option>
                            <option value="Agent">Agent</option>
                            <option value="Investor">Investor</option>
                            <option value="Builder">Builder</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                </div>

                {/* Personal Details */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Full Name <span className="text-red-500">*</span></label>
                        <input 
                            type="text" 
                            value={formData.name} 
                            onChange={e => {
                                setFormData({...formData, name: e.target.value});
                                if (errors.name) setErrors({...errors, name: ''});
                            }} 
                            className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 ${errors.name ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'}`} 
                            placeholder="e.g. Jane Doe" 
                        />
                        {errors.name && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.name}</p>}
                    </div>
                    <div className="col-span-2">
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email Address <span className="text-red-500">*</span></label>
                        <input 
                            type="email" 
                            value={formData.email} 
                            onChange={e => handleEmailChange(e.target.value)} 
                            className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 ${errors.email ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'}`} 
                            placeholder="jane@company.com" 
                        />
                        {errors.email && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.email}</p>}
                    </div>
                     <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Phone Number <span className="text-red-500">*</span></label>
                        <input 
                            type="tel" 
                            value={formData.phone} 
                            onChange={e => {
                                setFormData({...formData, phone: e.target.value});
                                if (errors.phone) setErrors({...errors, phone: ''});
                            }} 
                            className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 ${errors.phone ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'}`} 
                            placeholder="(555) 123-4567" 
                        />
                        {errors.phone && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.phone}</p>}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company / Brokerage</label>
                        <div className="relative">
                            <select
                                value={formData.company}
                                onChange={(e) => {
                                    if (e.target.value === 'CREATE_NEW_PARTNER') {
                                        onCreatePartner();
                                    } else {
                                        setFormData({...formData, company: e.target.value});
                                        if (errors.company) setErrors({...errors, company: ''});
                                    }
                                }}
                                className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 appearance-none ${errors.company ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'}`}
                            >
                                <option value="">Select Company...</option>
                                {existingCompanies.map((company, index) => (
                                    <option key={index} value={company}>{company}</option>
                                ))}
                                {currentUserRole === 'SuperAdmin' && (
                                    <option value="CREATE_NEW_PARTNER" className="font-bold text-emerald-600 bg-emerald-50">
                                        + Create New Partner Agency
                                    </option>
                                )}
                            </select>
                            <svg className="w-4 h-4 text-slate-400 absolute right-3 top-3.5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                        </div>
                        {errors.company && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.company}</p>}
                    </div>
                </div>
                
                {/* Credentials */}
                <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-xl space-y-4">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Login Credentials</p>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Username <span className="text-red-500">*</span></label>
                            <input 
                                type="text" 
                                value={formData.username} 
                                onChange={e => {
                                    setFormData({...formData, username: e.target.value});
                                    if (errors.username) setErrors({...errors, username: ''});
                                }} 
                                className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 ${errors.username ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'}`}
                            />
                            {errors.username && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.username}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Password <span className="text-red-500">*</span></label>
                            <input 
                                type="text" 
                                value={formData.password} 
                                onChange={e => {
                                    setFormData({...formData, password: e.target.value});
                                    if (errors.password) setErrors({...errors, password: ''});
                                }} 
                                className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 ${errors.password ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'}`}
                            />
                            {errors.password && <p className="text-red-500 text-[10px] mt-1 ml-1">{errors.password}</p>}
                        </div>
                    </div>
                </div>
                
                 <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">Account Status</label>
                    <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500">
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                </div>
                
                <div className="pt-4 flex justify-end gap-3">
                    <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors">Cancel</button>
                    <button type="submit" className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20 transition-all">Save Member</button>
                </div>
            </form>
        </BaseModal>
    );
};

// --- Partner Management Modal ---

interface PartnerModalProps {
    isOpen: boolean;
    partner?: Partner | null;
    existingUsers: User[];
    onClose: () => void;
    onSave: (partner: Partner) => void;
}

const PartnerModal: React.FC<PartnerModalProps> = ({ isOpen, partner, existingUsers, onClose, onSave }) => {
    const [formData, setFormData] = useState<Partial<Partner>>({
        companyName: '', contactName: '', email: '', domain: '', slug: '', status: 'Draft',
        website: '', address: '', city: '', province: '', phone: '', description: ''
    });

    useEffect(() => {
        if (partner) {
            setFormData(partner);
        } else {
            setFormData({ 
                companyName: '', contactName: '', email: '', domain: '', slug: '', status: 'Draft',
                website: '', address: '', city: '', province: '', phone: '', description: ''
            });
        }
    }, [partner, isOpen]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({ 
            id: partner?.id || Date.now().toString(),
            ...formData 
        } as Partner);
    };

    // Find selected user ID based on contactName (if available in existing users)
    const selectedUserId = existingUsers.find(u => u.name === formData.contactName)?.id || "";

    return (
        <BaseModal isOpen={isOpen} title={partner ? "Edit Partner Agency" : "New Partner Agency"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-6">
                
                {/* Section 1: Agency Profile */}
                <div className="space-y-4">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2">Agency Profile</h4>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company Name</label>
                        <input required type="text" value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g, '-')})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="e.g. Summit Realty" />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">URL Slug</label>
                            <div className="flex">
                                <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs">{window.location.host}/</span>
                                <input required type="text" value={formData.slug} onChange={e => setFormData({...formData, slug: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-r-xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm" />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company Bio</label>
                        <textarea 
                            rows={3}
                            value={formData.description} 
                            onChange={e => setFormData({...formData, description: e.target.value})} 
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 resize-none text-sm" 
                            placeholder="Brief description about the agency..." 
                        />
                    </div>
                </div>

                {/* Section 2: Location & Contact */}
                <div className="space-y-4">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2">Location & Contact</h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Office Address</label>
                            <input type="text" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Street Address" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">City</label>
                            <input type="text" value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="City" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Province</label>
                            <input type="text" value={formData.province} onChange={e => setFormData({...formData, province: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Prov" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company Website</label>
                            <input type="url" value={formData.website} onChange={e => setFormData({...formData, website: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="https://" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company Phone</label>
                            <input type="tel" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="(555) 123-4567" />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company Email</label>
                            <input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="office@agency.com" />
                        </div>
                    </div>
                </div>

                {/* Section 3: Administrator */}
                <div className="space-y-4">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2">Administration</h4>
                    
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Agency Administrator (POC)</label>
                        <select 
                            value={selectedUserId}
                            onChange={(e) => {
                                const u = existingUsers.find(user => user.id === e.target.value);
                                if (u) {
                                    setFormData({
                                        ...formData,
                                        contactName: u.name,
                                    });
                                }
                            }}
                            className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 appearance-none"
                        >
                            <option value="">Select Administrator...</option>
                            {existingUsers.map(u => (
                                <option key={u.id} value={u.id}>{u.name} — {u.role}</option>
                            ))}
                        </select>
                        <div className="mt-2 flex items-center gap-2">
                            <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">Assigned:</span>
                            <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{formData.contactName || 'No Admin Selected'}</span>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Account Status</label>
                        <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500">
                            <option value="Live">Live</option>
                            <option value="Draft">Draft</option>
                        </select>
                    </div>
                </div>

                <div className="pt-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 mt-6">
                    <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors">Cancel</button>
                    <button type="submit" className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20 transition-all">Save Partner</button>
                </div>
            </form>
        </BaseModal>
    );
};


// --- Main Admin Panel Component ---

export const AdminPanel: React.FC<AdminPanelProps> = ({ user: currentUser, onExit }) => {
    const { config, updateConfig } = useConfig();
    const [activeTab, setActiveTab] = useState<Tab>('DASHBOARD');
    
    // Database State
    const [users, setUsers] = useState<User[]>(INITIAL_USERS);
    const [partners, setPartners] = useState<Partner[]>(INITIAL_PARTNERS);
    const [filterPartnerId, setFilterPartnerId] = useState<string>('ALL');

    // Calculate unique companies for dropdown suggestions
    const existingCompanies = useMemo(() => {
        const companies = new Set<string>();
        partners.forEach(p => companies.add(p.companyName));
        users.forEach(u => { if (u.company) companies.add(u.company); });
        return Array.from(companies).sort();
    }, [partners, users]);

    // Filtered Data based on RBAC (Role Based Access Control)
    const viewableUsers = currentUser.role === 'SuperAdmin' 
        ? (filterPartnerId === 'ALL' ? users : users.filter(u => u.partnerId === filterPartnerId))
        : users.filter(u => u.partnerId === currentUser.partnerId);

    const currentPartner = currentUser.partnerId 
        ? partners.find(p => p.id === currentUser.partnerId) 
        : null;

    const [activeBrandConfig, setActiveBrandConfig] = useState<BrandConfig>(
        currentPartner?.brandConfig || config
    );

    // --- Modal States ---
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
    const [editingPartner, setEditingPartner] = useState<Partner | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const agentPhotoRef = useRef<HTMLInputElement>(null);

    // --- Handlers ---
    
    const handleUpdateBrand = (newConfig: Partial<BrandConfig>) => {
        const updated = { ...activeBrandConfig, ...newConfig };
        setActiveBrandConfig(updated);
        
        if (currentUser.role === 'SuperAdmin' && !currentUser.partnerId) {
            updateConfig(newConfig);
        } else if (currentPartner) {
            setPartners(partners.map(p => 
                p.id === currentPartner.id 
                ? { ...p, brandConfig: updated } 
                : p
            ));
            updateConfig(newConfig); 
        }
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => handleUpdateBrand({ logoUrl: reader.result as string });
            reader.readAsDataURL(file);
        }
    };
    
    const handleAgentPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => handleUpdateBrand({ agent: { ...activeBrandConfig.agent, imageUrl: reader.result as string } });
            reader.readAsDataURL(file);
        }
    };

    // User CRUD
    const handleAddUser = () => { setEditingUser(null); setIsUserModalOpen(true); };
    const handleEditUser = (user: User) => { setEditingUser(user); setIsUserModalOpen(true); };
    const handleSaveUser = (user: User) => {
        if (editingUser) {
            setUsers(users.map(u => u.id === user.id ? user : u));
        } else {
            setUsers([...users, user]);
        }
        setIsUserModalOpen(false);
    };
    const handleDeleteUser = (id: string) => {
        if (window.confirm("Are you sure you want to remove this user?")) {
            setUsers(users.filter(u => u.id !== id));
        }
    };

    // Partner CRUD
    const handleAddPartner = () => { setEditingPartner(null); setIsPartnerModalOpen(true); };
    const handleEditPartner = (partner: Partner) => { setEditingPartner(partner); setIsPartnerModalOpen(true); };
    const handleSavePartner = (partner: Partner) => {
        if (editingPartner) {
            setPartners(partners.map(p => p.id === partner.id ? partner : p));
        } else {
            setPartners([...partners, partner]);
        }
        setIsPartnerModalOpen(false);
    };
    const handleDeletePartner = (id: string) => {
         if (window.confirm("Are you sure you want to delete this partner?")) {
            setPartners(partners.filter(p => p.id !== id));
        }
    };

    // Special Handler: Redirect from User Modal to Partner Modal
    const handleCreatePartnerFromUser = () => {
        setIsUserModalOpen(false);
        // Small timeout to allow state to clear before opening next modal
        setTimeout(() => {
            handleAddPartner();
        }, 100);
    };

    // --- Sub-Components ---
    
    const SidebarItem = ({ icon, label, tab }: { icon: React.ReactNode, label: string, tab: Tab }) => (
        <button 
            onClick={() => setActiveTab(tab)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${activeTab === tab ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
            {icon}
            <span className="font-medium text-sm tracking-wide">{label}</span>
        </button>
    );

    const StatCard = ({ title, value, change, icon, highlight }: any) => (
        <div className={`p-6 rounded-2xl border shadow-sm ${highlight ? 'bg-gradient-to-br from-slate-900 to-slate-800 text-white border-slate-700' : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'}`}>
            <div className="flex justify-between items-start mb-4">
                <div className={`p-3 rounded-xl ${highlight ? 'bg-white/10 text-emerald-400' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400'}`}>
                    {icon}
                </div>
                {change && <span className={`text-xs font-bold px-2 py-1 rounded-full ${highlight ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600'}`}>+{change}%</span>}
            </div>
            <h3 className={`text-3xl font-bold mb-1 ${highlight ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{value}</h3>
            <p className={`text-xs uppercase tracking-wider font-semibold ${highlight ? 'text-slate-400' : 'text-slate-500'}`}>{title}</p>
        </div>
    );

    // --- Views ---

    const DashboardView = () => {
        // Filter activity log based on role
        const relevantActivity = currentUser.role === 'SuperAdmin' 
            ? MOCK_ACTIVITY_LOG 
            : MOCK_ACTIVITY_LOG.filter(log => log.agency === currentPartner?.companyName);

        return (
            <div className="space-y-8 animate-fade-in">
                <div className="flex justify-between items-end">
                    <div>
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-serif">
                            {currentUser.role === 'SuperAdmin' ? 'Central Command Center' : `${currentPartner?.companyName} Dashboard`}
                        </h2>
                        <p className="text-slate-500 text-sm">
                            {currentUser.role === 'SuperAdmin' ? 'Monitoring global system activity.' : `Welcome back, ${currentUser.name}.`}
                        </p>
                    </div>
                    {currentUser.role === 'SuperAdmin' && (
                        <div className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                            SUPER ADMIN MODE
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <StatCard 
                        title={currentUser.role === 'SuperAdmin' ? "Total Agencies" : "My Listings"} 
                        value={currentUser.role === 'SuperAdmin' ? partners.length.toString() : "142"} 
                        change="4" 
                        icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>} 
                    />
                    <StatCard 
                        title="Total Users" 
                        value={viewableUsers.length.toString()} 
                        change="2" 
                        icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>} 
                    />
                    <StatCard 
                        highlight={true}
                        title="System Status" 
                        value="Healthy" 
                        icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} 
                    />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Activity Feed */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col h-full">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="font-bold text-lg text-slate-900 dark:text-white">Recent Activity</h3>
                            <button className="text-xs text-emerald-600 font-bold hover:underline">View All</button>
                        </div>
                        <div className="flex-1 space-y-6">
                            {relevantActivity.map(log => (
                                <div key={log.id} className="flex gap-4">
                                    <div className="mt-1">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${log.type === 'LOGIN' ? 'bg-blue-100 text-blue-600' : log.type === 'CREATE' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-600'}`}>
                                            {log.type.charAt(0)}
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                                            <span className="font-bold">{log.user}</span> <span className="text-slate-500 font-normal">({log.agency})</span>
                                        </p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{log.details}</p>
                                        <p className="text-[10px] text-slate-400 mt-1">{log.time}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Super Admin: Agency Performance Table */}
                    {currentUser.role === 'SuperAdmin' ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Agency Performance</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-100 dark:border-slate-700 text-slate-500">
                                            <th className="pb-3 font-semibold">Agency</th>
                                            <th className="pb-3 font-semibold">Status</th>
                                            <th className="pb-3 font-semibold text-right">Users</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                        {partners.map(p => (
                                            <tr key={p.id}>
                                                <td className="py-3 font-medium text-slate-900 dark:text-white">{p.companyName}</td>
                                                <td className="py-3">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${p.status === 'Live' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{p.status}</span>
                                                </td>
                                                <td className="py-3 text-right text-slate-500">
                                                    {users.filter(u => u.partnerId === p.id).length}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        // Partner Admin: Quick Actions or Info
                        <div className="bg-slate-100 dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                            <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4">Your Agency URLs</h4>
                            <div className="space-y-4">
                                <div className="flex items-center gap-4">
                                    <span className="text-sm font-semibold w-24">Main:</span>
                                    <code className="bg-white dark:bg-slate-950 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-emerald-600 font-mono text-sm flex-1">
                                        {window.location.host}/{currentPartner?.slug}
                                    </code>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="text-sm font-semibold w-24">Agent:</span>
                                    <code className="bg-white dark:bg-slate-950 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 font-mono text-sm flex-1">
                                        {window.location.host}/{currentPartner?.slug}/[agent-name]
                                    </code>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const BrandingView = () => (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in h-full">
            {/* Settings Column */}
            <div className="lg:col-span-5 space-y-6 overflow-y-auto custom-scrollbar pr-2">
                
                {/* Identity Card */}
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
                                    <button onClick={() => fileInputRef.current?.click()} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold hover:bg-slate-200 transition-colors">Upload New</button>
                                    <p className="text-[10px] text-slate-400 mt-2">Recommended: 512x512 PNG</p>
                                </div>
                                <input ref={fileInputRef} type="file" className="hidden" onChange={handleLogoUpload} accept="image/*" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Colors Card */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-700 pb-2">Color Palette</h3>
                    
                    <div className="space-y-6">
                        {/* Primary */}
                        <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">Primary Brand</h4>
                                <p className="text-xs text-slate-400">Main actions, headers, active states.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-mono text-slate-500">{activeBrandConfig.primaryColor}</span>
                                <input type="color" value={activeBrandConfig.primaryColor} onChange={(e) => handleUpdateBrand({ primaryColor: e.target.value })} className="w-10 h-10 rounded-lg border-0 cursor-pointer" />
                            </div>
                        </div>

                         {/* Secondary */}
                         <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">Secondary / Dark</h4>
                                <p className="text-xs text-slate-400">Sidebar backgrounds, footers, text.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-mono text-slate-500">{activeBrandConfig.secondaryColor}</span>
                                <input type="color" value={activeBrandConfig.secondaryColor} onChange={(e) => handleUpdateBrand({ secondaryColor: e.target.value })} className="w-10 h-10 rounded-lg border-0 cursor-pointer" />
                            </div>
                        </div>

                         {/* Accent */}
                         <div className="flex items-center justify-between">
                            <div>
                                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">Accent / Warning</h4>
                                <p className="text-xs text-slate-400">Badges, alerts, highlights.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-mono text-slate-500">{activeBrandConfig.accentColor}</span>
                                <input type="color" value={activeBrandConfig.accentColor} onChange={(e) => handleUpdateBrand({ accentColor: e.target.value })} className="w-10 h-10 rounded-lg border-0 cursor-pointer" />
                            </div>
                        </div>
                    </div>
                </div>

                 {/* Agent Details */}
                 <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-6 border-b border-slate-100 dark:border-slate-700 pb-2">Primary Agent Profile</h3>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <input type="text" placeholder="Full Name" value={activeBrandConfig.agent.name} onChange={(e) => handleUpdateBrand({ agent: { ...activeBrandConfig.agent, name: e.target.value }})} className="input-std" />
                        <input type="text" placeholder="Title" value={activeBrandConfig.agent.title} onChange={(e) => handleUpdateBrand({ agent: { ...activeBrandConfig.agent, title: e.target.value }})} className="input-std" />
                        <input type="text" placeholder="Email" value={activeBrandConfig.agent.email} onChange={(e) => handleUpdateBrand({ agent: { ...activeBrandConfig.agent, email: e.target.value }})} className="input-std" />
                        <input type="text" placeholder="Phone" value={activeBrandConfig.agent.phone} onChange={(e) => handleUpdateBrand({ agent: { ...activeBrandConfig.agent, phone: e.target.value }})} className="input-std" />
                    </div>
                    <button onClick={() => agentPhotoRef.current?.click()} className="text-xs font-bold text-emerald-600 hover:underline">Update Headshot</button>
                    <input ref={agentPhotoRef} type="file" className="hidden" accept="image/*" onChange={handleAgentPhotoUpload} />
                 </div>
            </div>

            {/* Preview Column */}
            <div className="lg:col-span-7 bg-slate-100 dark:bg-slate-950 rounded-2xl border-[6px] border-slate-200 dark:border-slate-800 overflow-hidden shadow-inner flex flex-col">
                <div className="bg-slate-200 dark:bg-slate-800 px-4 py-2 flex items-center justify-between border-b border-slate-300 dark:border-slate-700">
                    <span className="text-[10px] font-bold uppercase text-slate-500">Live Component Preview</span>
                    <div className="flex gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-400"></div>
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-400"></div>
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400"></div>
                    </div>
                </div>
                
                {/* Mock UI utilizing the CSS Variables */}
                <div className="flex-1 p-8 overflow-y-auto flex flex-col gap-6 items-center justify-center">
                    
                    {/* Mock Header */}
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-lg shadow-lg p-4 flex items-center justify-between border-b-4" style={{ borderColor: activeBrandConfig.primaryColor }}>
                        <div className="flex items-center gap-2">
                             {activeBrandConfig.logoUrl ? <img src={activeBrandConfig.logoUrl} className="h-8" /> : <div className="w-8 h-8 rounded" style={{backgroundColor: activeBrandConfig.primaryColor}}></div>}
                             <span className="font-bold font-serif">{activeBrandConfig.companyName}</span>
                        </div>
                        <button className="px-3 py-1 rounded text-xs font-bold text-white" style={{ backgroundColor: activeBrandConfig.secondaryColor }}>Contact</button>
                    </div>

                    {/* Mock Card */}
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl overflow-hidden">
                        <div className="h-24 bg-slate-800 relative" style={{ backgroundColor: activeBrandConfig.secondaryColor }}>
                            <div className="absolute -bottom-6 left-6 w-16 h-16 rounded-lg border-4 border-white dark:border-slate-900 bg-slate-200 overflow-hidden">
                                <img src={activeBrandConfig.agent.imageUrl} className="w-full h-full object-cover" />
                            </div>
                        </div>
                        <div className="pt-8 px-6 pb-6">
                            <h3 className="font-bold text-lg">{activeBrandConfig.agent.name}</h3>
                            <p className="text-xs text-slate-500 uppercase tracking-wide mb-4">{activeBrandConfig.agent.title}</p>
                            <div className="flex gap-2">
                                <button className="flex-1 py-2 rounded-lg text-white font-bold text-xs" style={{ backgroundColor: activeBrandConfig.primaryColor }}>Call</button>
                                <button className="flex-1 py-2 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs">Email</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    const TeamView = () => {
        const [searchTerm, setSearchTerm] = useState('');
        const rolesOrder = ['SuperAdmin', 'PartnerAdmin', 'Agent'];
        const roleLabels: Record<string, string> = {
            'SuperAdmin': 'Super Administrators',
            'PartnerAdmin': 'Partner Agency Admins',
            'Agent': 'Sales Agents'
        };

        const getAvatarGradient = (name: string) => {
            const gradients = [
                'from-blue-400 to-indigo-500',
                'from-emerald-400 to-teal-500',
                'from-orange-400 to-pink-500',
                'from-purple-400 to-fuchsia-500',
                'from-cyan-400 to-blue-500'
            ];
            const index = name.length % gradients.length;
            return gradients[index];
        };

        const filteredList = viewableUsers.filter(u => 
            u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            u.email.toLowerCase().includes(searchTerm.toLowerCase())
        );

        return (
            <div className="animate-fade-in space-y-8 max-w-7xl mx-auto h-full flex flex-col">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                        <h2 className="text-4xl font-bold font-serif text-slate-900 dark:text-white tracking-tight">Team & Access</h2>
                        <p className="text-slate-500 mt-2 text-sm max-w-2xl leading-relaxed">
                            Manage user permissions, roles, and profiles for {currentUser.role === 'SuperAdmin' ? 'the entire platform' : `${currentPartner?.companyName || 'your agency'}`}.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Search Bar */}
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg className="h-5 w-5 text-slate-400 group-focus-within:text-emerald-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <input
                                type="text"
                                className="block w-full pl-10 pr-3 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl leading-5 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm transition-all shadow-sm hover:shadow-md"
                                placeholder="Search members..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        {currentUser.role === 'SuperAdmin' && (
                            <div className="relative group">
                                <select 
                                    value={filterPartnerId} 
                                    onChange={(e) => setFilterPartnerId(e.target.value)}
                                    className="appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-medium pr-10 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all hover:border-emerald-500/50 shadow-sm"
                                >
                                    <option value="ALL">All Agencies</option>
                                    {partners.map(p => (
                                        <option key={p.id} value={p.id}>{p.companyName}</option>
                                    ))}
                                </select>
                                <svg className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                            </div>
                        )}
                        <button 
                            onClick={handleAddUser} 
                            className="bg-emerald-600 hover:bg-emerald-700 text-white pl-4 pr-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 hover:shadow-emerald-600/40 hover:-translate-y-0.5 transition-all flex items-center gap-2 active:scale-95"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                            Add Member
                        </button>
                    </div>
                </div>

                {/* Floating List Container */}
                <div className="flex-1 overflow-auto custom-scrollbar -mx-4 px-4 pb-4">
                    <table className="w-full text-left border-separate border-spacing-y-3">
                        <thead>
                            <tr className="text-slate-400 dark:text-slate-500">
                                <th className="py-2 px-6 text-[10px] font-bold uppercase tracking-widest">User Profile</th>
                                <th className="py-2 px-6 text-[10px] font-bold uppercase tracking-widest">Access Role</th>
                                {currentUser.role === 'SuperAdmin' && <th className="py-2 px-6 text-[10px] font-bold uppercase tracking-widest">Agency</th>}
                                <th className="py-2 px-6 text-[10px] font-bold uppercase tracking-widest">Contact</th>
                                <th className="py-2 px-6 text-[10px] font-bold uppercase tracking-widest">Status</th>
                                <th className="py-2 px-6 text-[10px] font-bold uppercase tracking-widest text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rolesOrder.map(roleKey => {
                                const roleUsers = filteredList.filter(u => u.role === roleKey);
                                if (roleUsers.length === 0) return null;

                                return (
                                    <React.Fragment key={roleKey}>
                                        <tr className="pointer-events-none">
                                            <td colSpan={currentUser.role === 'SuperAdmin' ? 6 : 5} className="pt-6 pb-2 px-2">
                                                <div className="flex items-center gap-3">
                                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{roleLabels[roleKey]}</span>
                                                    <div className="h-px bg-slate-200 dark:bg-slate-800 flex-1"></div>
                                                </div>
                                            </td>
                                        </tr>
                                        {roleUsers.map((user, index) => {
                                            const userPartner = partners.find(p => p.id === user.partnerId);
                                            return (
                                                <tr 
                                                    key={user.id} 
                                                    className="group bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 hover:shadow-md hover:border-emerald-500/30 dark:hover:border-emerald-500/30 transition-all duration-200 hover:scale-[1.005] animate-slide-up"
                                                    style={{ animationDelay: `${index * 50}ms` }}
                                                >
                                                    {/* User Profile */}
                                                    <td className="p-4 rounded-l-2xl border-l-4 border-transparent group-hover:border-emerald-500 transition-all">
                                                        <div className="flex items-center gap-4">
                                                            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${getAvatarGradient(user.name)} flex items-center justify-center text-white font-bold font-serif text-lg shadow-lg`}>
                                                                {user.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                                                            </div>
                                                            <div>
                                                                <div className="font-bold text-slate-900 dark:text-white text-base font-serif">{user.name}</div>
                                                                <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                                    {user.username}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Access Role */}
                                                    <td className="p-4">
                                                        <div className="flex flex-col items-start gap-1.5">
                                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border shadow-sm ${
                                                                user.role === 'SuperAdmin' 
                                                                ? 'bg-purple-50 text-purple-700 border-purple-100 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800' 
                                                                : user.role === 'PartnerAdmin' 
                                                                ? 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800' 
                                                                : 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800'
                                                            }`}>
                                                                {user.role === 'PartnerAdmin' && <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>}
                                                                {user.role === 'SuperAdmin' && <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>}
                                                                {user.role === 'Agent' && <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
                                                                {user.role === 'PartnerAdmin' ? 'Partner Admin' : user.role === 'SuperAdmin' ? 'Super Admin' : 'Agent'}
                                                            </span>
                                                            {user.persona && (
                                                                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider pl-1">
                                                                    {user.persona}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Agency */}
                                                    {currentUser.role === 'SuperAdmin' && (
                                                        <td className="p-4 text-sm font-medium">
                                                            {userPartner ? (
                                                                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                                                    <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
                                                                        {userPartner.companyName[0]}
                                                                    </div>
                                                                    {userPartner.companyName}
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-400 italic text-xs">Global System</span>
                                                            )}
                                                        </td>
                                                    )}

                                                    {/* Contact */}
                                                    <td className="p-4">
                                                        <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                                                            <div className="flex items-center gap-2 group/link cursor-pointer hover:text-emerald-600 transition-colors">
                                                                <svg className="w-3.5 h-3.5 text-slate-400 group-hover/link:text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                                                {user.email}
                                                            </div>
                                                            {user.phone && (
                                                                <div className="flex items-center gap-2">
                                                                    <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                                                                    {user.phone}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Status */}
                                                    <td className="p-4">
                                                        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${user.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-900/20 dark:border-emerald-900/50' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700'}`}>
                                                            <span className={`relative flex h-2 w-2`}>
                                                              {user.status === 'Active' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
                                                              <span className={`relative inline-flex rounded-full h-2 w-2 ${user.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                                                            </span>
                                                            {user.status}
                                                        </div>
                                                    </td>

                                                    {/* Actions */}
                                                    <td className="p-4 text-right rounded-r-2xl">
                                                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-2 group-hover:translate-x-0">
                                                            <button onClick={() => handleEditUser(user)} className="p-2 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all shadow-sm hover:shadow" title="Edit User">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                            </button>
                                                            <button onClick={() => handleDeleteUser(user.id)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all shadow-sm hover:shadow" title="Delete User">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </React.Fragment>
                                );
                            })}
                            {filteredList.length === 0 && (
                                <tr>
                                    <td colSpan={currentUser.role === 'SuperAdmin' ? 6 : 5} className="p-12 text-center">
                                        <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
                                            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                        </div>
                                        <h3 className="text-slate-900 dark:text-white font-bold text-lg mb-1">No team members found</h3>
                                        <p className="text-slate-500 text-sm max-w-xs mx-auto">Try adjusting your search terms or add a new member to get started.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    const PartnersView = () => (
        <div className="animate-fade-in space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">Partner Agencies</h2>
                    <p className="text-sm text-slate-500">Configure white-label settings for external partners.</p>
                </div>
                <button onClick={handleAddPartner} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all">
                    + New Partner
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {partners.map(partner => (
                    <div key={partner.id} className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all group relative">
                        {/* Delete Action for Card */}
                        <button onClick={(e) => { e.stopPropagation(); handleDeletePartner(partner.id); }} className="absolute top-4 right-4 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all p-1">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>

                        <div className="flex justify-between items-start mb-4">
                            <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center font-bold text-slate-500 text-xl">
                                {partner.companyName.charAt(0)}
                            </div>
                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${partner.status === 'Live' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                {partner.status}
                            </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{partner.companyName}</h3>
                        <a href={`https://${partner.domain}`} target="_blank" className="text-xs text-emerald-600 hover:underline mb-4 block">/{partner.slug}</a>
                        
                        <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-700 mt-4">
                            <div className="text-xs text-slate-500">
                                <span className="block font-semibold text-slate-700 dark:text-slate-300">Admin</span>
                                {partner.contactName}
                            </div>
                            <button onClick={() => handleEditPartner(partner)} className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors">Configure</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-50 dark:bg-slate-950 flex font-sans">
            
            {/* Modal Instances */}
            <UserModal 
                isOpen={isUserModalOpen} 
                user={editingUser} 
                currentUserRole={currentUser.role}
                partnerId={currentUser.partnerId}
                existingCompanies={existingCompanies}
                onClose={() => setIsUserModalOpen(false)} 
                onSave={handleSaveUser} 
                onCreatePartner={handleCreatePartnerFromUser}
            />
            <PartnerModal isOpen={isPartnerModalOpen} partner={editingPartner} existingUsers={users} onClose={() => setIsPartnerModalOpen(false)} onSave={handleSavePartner} />

            {/* Sidebar */}
            <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800">
                <div className="p-6">
                    <div className="flex items-center gap-3 text-white mb-8">
                        <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center font-bold">M</div>
                        <span className="font-serif font-bold text-lg tracking-tight">MOZAIC<span className="text-emerald-500">ADMIN</span></span>
                    </div>
                    
                    <nav className="space-y-2">
                        <SidebarItem 
                            tab="DASHBOARD" 
                            label="Overview" 
                            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>} 
                        />
                        <SidebarItem 
                            tab="BRANDING" 
                            label="Branding & Identity" 
                            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>} 
                        />
                        <SidebarItem 
                            tab="TEAM" 
                            label="Team & Access" 
                            icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>} 
                        />
                         {/* RESTRICTED: Partners Tab only for SuperAdmin */}
                         {currentUser.role === 'SuperAdmin' && (
                            <SidebarItem 
                                tab="PARTNERS" 
                                label="Partner Agencies" 
                                icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>} 
                            />
                         )}
                    </nav>
                </div>
                
                <div className="mt-auto p-6 border-t border-slate-800">
                    <div className="mb-4 px-2">
                        <p className="text-xs text-slate-500 uppercase font-bold">Logged in as</p>
                        <p className="text-sm font-semibold text-white">{currentUser.username}</p>
                    </div>
                    <button onClick={onExit} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors w-full">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                        <span className="text-sm font-bold">Exit to Dashboard</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col">
                <header className="bg-white dark:bg-slate-900 h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8">
                     <h1 className="text-sm font-bold text-slate-400 uppercase tracking-widest">{activeTab.replace('_', ' ')}</h1>
                     <div className="flex items-center gap-4">
                         <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold">
                            {currentUser.name.charAt(0)}
                         </div>
                     </div>
                </header>

                <div className="flex-1 overflow-auto p-8 bg-slate-50 dark:bg-slate-950">
                    {activeTab === 'DASHBOARD' && <DashboardView />}
                    {activeTab === 'BRANDING' && <BrandingView />}
                    {activeTab === 'TEAM' && <TeamView />}
                    {activeTab === 'PARTNERS' && currentUser.role === 'SuperAdmin' && <PartnersView />}
                </div>
            </main>
        </div>
    );
};
