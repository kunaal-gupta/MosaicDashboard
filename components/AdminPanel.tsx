
import React, { useState, useRef, useEffect } from 'react';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';

// --- Mock Database (Simulating Backend Persistence) ---
const INITIAL_USERS: User[] = [
    { id: '1', username: 'admin', role: 'SuperAdmin', name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now' },
    { id: '2', username: 'apex_admin', role: 'PartnerAdmin', partnerId: '1', name: 'David Miller', email: 'david@apexhomes.com', status: 'Active', lastActive: '12 mins ago' },
    { id: '3', username: 'apex_sarah', role: 'Agent', partnerId: '1', name: 'Sarah Jenkins', email: 'sarah@apexhomes.com', status: 'Active', lastActive: '4 hours ago' },
    { id: '4', username: 'bluesky_jen', role: 'PartnerAdmin', partnerId: '2', name: 'Jennifer Wu', email: 'jen@bluesky.com', status: 'Active', lastActive: '2 days ago' },
    { id: '5', username: 'bluesky_tom', role: 'Agent', partnerId: '2', name: 'Tom Ford', email: 'tom@bluesky.com', status: 'Inactive', lastActive: '1 week ago' },
];

const INITIAL_PARTNERS: Partner[] = [
    { 
        id: '1', slug: 'apex-homes', companyName: 'Apex Homes', contactName: 'David Miller', email: 'david@apexhomes.com', domain: 'apex.mozaic.ca', status: 'Live',
        brandConfig: { 
            companyName: 'Apex Homes', logoUrl: null, primaryColor: '#2563eb', secondaryColor: '#1e293b', accentColor: '#f97316', 
            agent: { ...AGENT_DATA, name: 'David Miller', email: 'david@apexhomes.com' }, terms: TERMS_TEXT 
        }
    },
    { 
        id: '2', slug: 'bluesky', companyName: 'BlueSky Realty', contactName: 'Jennifer Wu', email: 'jen@bluesky.com', domain: 'bluesky.mozaic.ca', status: 'Draft',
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
    onClose: () => void;
    onSave: (user: User) => void;
}

const UserModal: React.FC<UserModalProps> = ({ isOpen, user, currentUserRole, partnerId, onClose, onSave }) => {
    const [formData, setFormData] = useState<Partial<User>>({
        name: '', username: '', password: '', email: '', role: 'Agent', status: 'Active'
    });

    useEffect(() => {
        if (user) {
            setFormData(user);
        } else {
            setFormData({ name: '', username: '', password: '', email: '', role: currentUserRole === 'SuperAdmin' && !partnerId ? 'PartnerAdmin' : 'Agent', status: 'Active' });
        }
    }, [user, isOpen, currentUserRole, partnerId]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({ 
            id: user?.id || Date.now().toString(),
            lastActive: user?.lastActive || 'Never',
            partnerId: partnerId || user?.partnerId, 
            ...formData 
        } as User);
    };

    return (
        <BaseModal isOpen={isOpen} title={user ? "Edit Team Member" : "Add Team Member"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Full Name</label>
                        <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="e.g. Jane Doe" />
                    </div>
                    <div>
                         <label className="block text-xs font-semibold text-slate-500 mb-1.5">Role</label>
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
                </div>
                
                <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-xl space-y-4">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Login Credentials</p>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Username</label>
                        <input required type="text" value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Password</label>
                        <input required type="text" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email Address</label>
                    <input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="jane@company.com" />
                </div>
                
                 <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">Status</label>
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
    onClose: () => void;
    onSave: (partner: Partner) => void;
}

const PartnerModal: React.FC<PartnerModalProps> = ({ isOpen, partner, onClose, onSave }) => {
    const [formData, setFormData] = useState<Partial<Partner>>({
        companyName: '', contactName: '', email: '', domain: '', slug: '', status: 'Draft'
    });

    useEffect(() => {
        if (partner) {
            setFormData(partner);
        } else {
            setFormData({ companyName: '', contactName: '', email: '', domain: '', slug: '', status: 'Draft' });
        }
    }, [partner, isOpen]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({ 
            id: partner?.id || Date.now().toString(),
            ...formData 
        } as Partner);
    };

    return (
        <BaseModal isOpen={isOpen} title={partner ? "Edit Partner Agency" : "New Partner Agency"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">Company Name</label>
                    <input required type="text" value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g, '-')})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" placeholder="e.g. Summit Realty" />
                </div>
                 <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">URL Slug (Auto-generated)</label>
                    <div className="flex">
                        <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 text-sm">mozaic.ca/</span>
                        <input required type="text" value={formData.slug} onChange={e => setFormData({...formData, slug: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-r-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Contact Name</label>
                        <input required type="text" value={formData.contactName} onChange={e => setFormData({...formData, contactName: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">Contact Email</label>
                        <input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                    </div>
                </div>
                 <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">Account Status</label>
                    <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500">
                        <option value="Live">Live</option>
                        <option value="Draft">Draft</option>
                    </select>
                </div>
                <div className="pt-4 flex justify-end gap-3">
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
                                        mozaic.ca/{currentPartner?.slug}
                                    </code>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="text-sm font-semibold w-24">Agent:</span>
                                    <code className="bg-white dark:bg-slate-950 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 font-mono text-sm flex-1">
                                        mozaic.ca/{currentPartner?.slug}/[agent-name]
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

    const TeamView = () => (
        <div className="animate-fade-in space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white">Team Management</h2>
                    <p className="text-sm text-slate-500">
                        {currentUser.role === 'SuperAdmin' ? 'Managing all users across the platform.' : `Managing team for ${currentPartner?.companyName || 'your agency'}.`}
                    </p>
                </div>
                <div className="flex gap-4">
                    {currentUser.role === 'SuperAdmin' && (
                        <select 
                            value={filterPartnerId} 
                            onChange={(e) => setFilterPartnerId(e.target.value)}
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2 text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            <option value="ALL">All Agencies</option>
                            {partners.map(p => (
                                <option key={p.id} value={p.id}>{p.companyName}</option>
                            ))}
                        </select>
                    )}
                    <button onClick={handleAddUser} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all">
                        + Add Member
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500">
                            <th className="p-4 font-semibold">User</th>
                            <th className="p-4 font-semibold">Role</th>
                            {currentUser.role === 'SuperAdmin' && <th className="p-4 font-semibold">Agency</th>}
                            <th className="p-4 font-semibold">Login ID</th>
                            <th className="p-4 font-semibold">Status</th>
                            <th className="p-4 font-semibold text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {viewableUsers.map(user => {
                            const userPartner = partners.find(p => p.id === user.partnerId);
                            return (
                                <tr key={user.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <td className="p-4">
                                        <div className="font-bold text-slate-900 dark:text-white">{user.name}</div>
                                        <div className="text-xs text-slate-500">{user.email}</div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-bold ${user.role === 'SuperAdmin' ? 'bg-purple-100 text-purple-700' : user.role === 'PartnerAdmin' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                                            {user.role}
                                        </span>
                                    </td>
                                    {currentUser.role === 'SuperAdmin' && (
                                        <td className="p-4 text-sm font-medium text-slate-600">
                                            {userPartner ? userPartner.companyName : <span className="text-slate-400 italic">Global</span>}
                                        </td>
                                    )}
                                    <td className="p-4 text-sm font-mono text-slate-500 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded w-fit">{user.username}</td>
                                    <td className="p-4">
                                        <span className={`flex items-center gap-1.5 text-xs font-bold ${user.status === 'Active' ? 'text-emerald-600' : 'text-slate-400'}`}>
                                            <div className={`w-2 h-2 rounded-full ${user.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'}`}></div>
                                            {user.status}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => handleEditUser(user)} className="text-slate-400 hover:text-emerald-600 font-medium text-sm transition-colors">Edit</button>
                                            <button onClick={() => handleDeleteUser(user.id)} className="text-slate-400 hover:text-red-500 font-medium text-sm transition-colors">Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );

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
                onClose={() => setIsUserModalOpen(false)} 
                onSave={handleSaveUser} 
            />
            <PartnerModal isOpen={isPartnerModalOpen} partner={editingPartner} onClose={() => setIsPartnerModalOpen(false)} onSave={handleSavePartner} />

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
