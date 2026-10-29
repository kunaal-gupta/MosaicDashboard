import { AdminNotifications } from './admin/AdminNotifications';
import { ActiveUsers, useAdminOverview } from './admin/ActiveUsers';

import React, { useState, useEffect, useMemo } from 'react';
import { FloorPlanInteriorsEditor } from './admin/FloorPlanInteriorsEditor';
import { FloorPlanPreview } from './FloorPlanPreview';
import { useConfig } from '../contexts/ConfigContext';
import { User, Partner, BrandConfig, AgentProfile } from '../types';
import { AGENT_DATA, COMMUNITIES, TERMS_TEXT, getCommunityClusterName, resolveCommunityIdByName } from '../constants';
import {useUsers} from "./api/useUser";
import { useProperties } from './api/useProperties';
import { useTransactions } from './api/useTransactions';
import { AccessRequestRecord, ModelDefaultsSyncRow, NheApiActivity, applyBuildbaseInventorySync, approveAccessRequest, bulkUploadPropertyTransactions, fetchAccessRequests, fetchBuildbaseSyncActivity, fetchBuildbaseSyncSchedule, fetchCommunitySchools, fetchNheApiActivity, fetchTable, applyModelDefaultsSync, insertRow, previewBuildbaseInventorySync, previewModelDefaultsSync, previewNheApiInventory, rejectAccessRequest, rollbackLatestBuildbaseSync, setListingVisibility, updateBuildbaseSyncSchedule as updateBuildbaseSyncScheduleRequest, updateCommunitySchools, updateRow as updateAdminRow, deleteRow as deleteAdminRow, uploadFloorPlanPhotos } from './api/adminData';
import { fetchReportDownloads } from './api/reportDownloads';
import { AgentInviteManager } from './admin/AgentInviteManager';
import { deleteInventoryInquiry, fetchInquiryEmailSettings, fetchInventoryInquiries, InquiryEmailSettings, InventoryInquiry, updateInquiryEmailSettings } from './api/inquirySettings';
import { ChevronDown, Search, Trash2 } from "lucide-react";
import { AnnouncementManager } from './admin/AnnouncementManager';

interface AdminPanelProps {
  user: User;
  onExit: () => void;
  onUpdateUser?: (user: User) => void;
  initialSection?: string;
  onSectionChange?: (section: string) => void;
}

// --- Constants ---


const formatGarageTypeLabel = (garageType?: string | null) => {
    if (!garageType) return null;
    return garageType.replace(/\bgarage\b/gi, ' ').replace(/\s+/g, ' ').trim();
};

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
        id: '1', slug: 'apex-homes', companyName: 'Apdex Homes', email: 'info@apexhomes.com', domain: 'apex.mozaic.ca', status: 'Live',
        website: 'https://apexhomes.com', address: '123 Builder Way', city: 'Edmonton', province: 'AB', phone: '780-555-1234', description: 'Premier home builder in Edmonton specializing in modern single-family homes.',
        brandConfig: {
            companyName: 'Apex Homes', logoUrl: null, primaryColor: '#2563eb', secondaryColor: '#1e293b', accentColor: '#f97316',
            agent: { ...AGENT_DATA, name: 'David Miller', email: 'david@apexhomes.com' }, terms: TERMS_TEXT
        }
    },
    {
        id: '2', slug: 'landmark-legacy', companyName: 'Landmark Legacy', email: 'hello@landmark.ca', domain: 'landmark.mozaic.ca', status: 'Draft',
        website: 'https://landmarklegacy.ca', address: '456 Legacy Drive', city: 'Calgary', province: 'AB', phone: '403-555-9988', description: 'Building legacy homes for future generations.',
    },
];

// --- Types ---

type Tab = 'FLOOR_PLANS' | 'DASHBOARD' | 'BRANDING' | 'PROFILE' | 'CONTENT' | 'ANNOUNCEMENTS' | 'INQUIRIES' | 'INQUIRY_EMAILS' | 'ACCESS' | 'INVITES' | 'PARTNERS' | 'DATA' | 'MODEL_DEFAULTS' | 'BUILDBASE' | 'NHE_API' | 'SCHOOLS' | 'MY_SETTINGS';

type DataField = {
    key: string;
    label: string;
    type?: 'text' | 'email' | 'select' | 'number' | 'date' | 'textarea' | 'file' | 'interiors';
    options?: string[];
    required?: boolean;
    readOnly?: boolean;
    readOnlyOnEdit?: boolean;
    placeholder?: string;
    defaultValue?: string | number;
    accept?: string;
    multiple?: boolean;
};

type DataTable = {
    id: string;
    name: string;
    description: string;
    fields: DataField[];
    rows: Record<string, any>[];
    allowBulkUpload?: boolean;
    hiddenFromTabs?: boolean;
};

type ValidationResult = {
    isValid: boolean;
    errors: Record<string, string>;
    rowErrors: string[];
};

type BulkPreviewRow = {
    row: Record<string, any>;
    rowNumber: number;
};

const USER_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'ID', readOnly: true },
    { key: 'name', label: 'Name', required: true, placeholder: 'Full name' },
    { key: 'email', label: 'Email', type: 'email', required: true, placeholder: 'name@company.com' },
    { key: 'role', label: 'Role', type: 'select', options: ['SuperAdmin', 'Agent', 'Builder/Client'], required: true, defaultValue: 'Agent' },
    { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], required: true, defaultValue: 'Active' },
    { key: 'company', label: 'Company', placeholder: 'Company' },
    { key: 'phone', label: 'Phone', placeholder: '+1 (555) 555-5555' },
    { key: 'profilePhoto', label: 'Profile Photo', type: 'file' },
    { key: 'companyBanner', label: 'Company Banner', type: 'file' },
];

const PARTNER_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'ID', readOnly: true },
    { key: 'companyName', label: 'Company', required: true, placeholder: 'Partner name' },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Live', 'Draft'], required: true, defaultValue: 'Draft' },
    { key: 'domain', label: 'Domain', placeholder: 'partner.mozaic.ca' },
    { key: 'website', label: 'Website', placeholder: 'https://' },
    { key: 'phone', label: 'Phone' },
];

const COMMUNITY_OPTIONS = COMMUNITIES.map(community => community.name).sort((a, b) => a.localeCompare(b));

const MODEL_TYPE_OPTIONS = [
    'Fen',
    'Hudson',
    'Birch',
    'Luminoso',
    'Sydney',
    'Sicily',
    'Cedar',
    'Lozano',
    'Cooper',
    'Dallas',
    'Maison',
    'Lusso',
    'Easton',
    'Willow',
    'Landon',
    'Grayson',
    'Bergen',
    'Cali',
    'Ferrera',
    'Jasper',
    'Parker',
    'Premio',
    'Talo'
];

const GARAGE_TYPE_OPTIONS = [
    'Double Attached',
    'Double Detached',
    'Single Attached',
    'Single Detached',
    'Triple Attached',
    'Triple Detached',
    'Stall',
    'Parking Pad'
];

const DEN_LEVEL_OPTIONS = ['Upper', 'Lower', 'Main'];

const PROPERTY_CLASS_OPTIONS = ['Condo', 'Single Family'];

const BUILDING_TYPE_OPTIONS = [
    'Townhouse',
    'Detached Single Family',
    'Residential Attached',
    'Half Duplex'
];

const PROPERTY_STYLE_OPTIONS = [
    '2 Storey Split',
    'Bi-Level',
    '3 Storey',
    '3 Level Split',
    '2.5 Storey',
    '5 Level Split',
    '2 Storey',
    'Bungalow',
    '4 Level Split'
];

const BASEMENT_OPTIONS = ['Full', 'None', 'Part'];

const BOOLEAN_OPTIONS = ['True', 'False'];

const nullableSelectValue = (value: any) =>
    value === 'null' || value === '' || value === undefined ? null : value;

const PROPERTY_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'Property ID', readOnly: true },
    { key: 'community', label: 'Community', type: 'select', options: COMMUNITY_OPTIONS, required: true },
    { key: 'address', label: 'Address', required: true },
    { key: 'propertyBuilder', label: 'Builder' },
    { key: 'yearBuilt', label: 'Year Built', type: 'number' },
    { key: 'propertyClass', label: 'Property Class', type: 'select', options: PROPERTY_CLASS_OPTIONS },
    { key: 'buildingType', label: 'Building Type', type: 'select', options: BUILDING_TYPE_OPTIONS },
    { key: 'propertyStyle', label: 'Property Type', type: 'select', options: PROPERTY_STYLE_OPTIONS },
    { key: 'model', label: 'Model', type: 'select', options: MODEL_TYPE_OPTIONS },
    { key: 'blockLot', label: 'Block/Lot', required: true },
    { key: 'legalPlan', label: 'Legal Plan' },
    { key: 'occupancy', label: 'Occupancy' },
    { key: 'condoFees', label: 'Condo Fees', type: 'number' },
    { key: 'cDom', label: 'C-DOM', type: 'number' },
    { key: 'dom', label: 'DOM', type: 'number' },
    { key: 'flooring', label: 'Flooring' },
    { key: 'interiors', label: 'Interiors' },
    { key: 'appliancesIncluded', label: 'Appliances Included', type: 'select', options: ['true', 'false'] },
    { key: 'jrHighSchool', label: 'Jr High School' },
    { key: 'srHighSchool', label: 'Sr High School' },
    { key: 'garageType', label: 'Garage Type' },
    { key: 'beds', label: 'Beds', type: 'number' },
    { key: 'baths', label: 'Baths', type: 'number' },
    { key: 'size', label: 'Size (sq ft)', type: 'number' },
    { key: 'floors', label: 'Floors', type: 'number' },
    { key: 'basement', label: 'Basement' },
    { key: 'basementDevelopment', label: 'Basement Development' },
    { key: 'separateEntrance', label: 'Separate Entrance', type: 'select', options: ['true', 'false'] },
    { key: 'possession', label: 'Possession' },
    { key: 'landscaped', label: 'Landscaped', type: 'select', options: ['true', 'false'] },
    { key: 'denLevel', label: 'Den Level' },
    { key: 'zeroLotLine', label: 'Zero Lot Line', type: 'select', options: ['true', 'false'] },
    { key: 'floorPlanUrl', label: 'Floor Plan URL' },
    { key: 'addedDate', label: 'Added Date', type: 'date', readOnly: true },
    { key: 'isOurInventory', label: 'Is Our Inventory', type: 'select', options: ['true', 'false'] }
];


const FLOOR_PLAN_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'ID', readOnly: true },
    { key: 'modelType', label: 'Model Type', type: 'select', options: MODEL_TYPE_OPTIONS, required: true, placeholder: 'Fen' },
    { key: 'beds', label: 'Beds', type: 'number' },
    { key: 'baths', label: 'Bath', type: 'number' },
    { key: 'size', label: 'Size', type: 'number' },
    { key: 'flooring', label: 'Flooring', defaultValue: 'Carpet, Vinyl Plank' },
    { key: 'condoFees', label: 'Condo Fees', type: 'number' },
    { key: 'garageType', label: 'Garage', type: 'select', options: GARAGE_TYPE_OPTIONS },
    { key: 'propertyClass', label: 'Property Class', type: 'select', options: PROPERTY_CLASS_OPTIONS },
    { key: 'buildingType', label: 'Building Type', type: 'select', options: BUILDING_TYPE_OPTIONS },
    { key: 'propertyStyle', label: 'Property Style', type: 'select', options: PROPERTY_STYLE_OPTIONS },
    { key: 'denLevel', label: 'Den Level', type: 'select', options: DEN_LEVEL_OPTIONS },
    { key: 'sideEntry', label: 'Side Entry', type: 'select', options: BOOLEAN_OPTIONS },
    { key: 'landscaped', label: 'Landscaped', type: 'select', options: BOOLEAN_OPTIONS },
    { key: 'zeroLotLine', label: 'Zero Lot Line', type: 'select', options: BOOLEAN_OPTIONS },
    { key: 'basement', label: 'Basement', type: 'select', options: BASEMENT_OPTIONS },
    { key: 'startingPrice', label: 'Starting Price', type: 'number', placeholder: '450000' },
    { key: 'floorPlanUrl', label: 'Floor Plan URL', placeholder: 'https://drive.google.com/file/d/...' },
    { key: 'tour3dUrl', label: '3D Tour URL', placeholder: 'https://my.matterport.com/show/...' },
    { key: 'interiors', label: 'Model Interiors', type: 'interiors', defaultValue: [] },
    { key: 'photos', label: 'Floor Plan Photos', type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true }
];

const TRANSACTION_TABLE_FIELDS: DataField[] = [
    { key: 'id', label: 'Transaction ID', readOnly: true },
    { key: 'propertyId', label: 'Property ID', required: true },
    { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending', 'Sold', 'Expired'], required: true, defaultValue: 'Active' },
    { key: 'dom', label: 'DOM', type: 'number' },
    { key: 'mlsNumber', label: 'MLS Number' },
    { key: 'mlsSource', label: 'MLS Source', type: 'select', options: ['Paragon RAE', 'Rohit Buildbase API', 'Happy Planet Data'] },
    { key: 'listPrice', label: 'List Price', type: 'number' },
    { key: 'soldPrice', label: 'Sold Price', type: 'number' },
    { key: 'soldDate', label: 'Sold Date', type: 'date' },
    { key: 'updatedOn', label: 'Updated On', readOnly: true },
];


type UserActivitySummary = {
    user: User;
    presence: { isActive: boolean; lastSeenAt?: string; activeSessionCount: number };
    sessions: {
        sessionId: string; loginAt: string; lastSeenAt: string; expiresAt: string;
        logoutAt?: string; logoutReason?: string; ipAddress?: string; userAgent?: string; isActive: boolean;
        status: 'ACTIVE' | 'IDLE' | 'INACTIVE' | 'LOGGED_OUT' | 'EXPIRED'; durationSeconds: number;
    }[];
    communitiesViewed: string[];
    reportDownloads: {
        happenedAt: string;
        reportType: string;
        fileName: string;
        community?: string;
        propertyCount: number;
        propertyIds: string[];
        details: Record<string, any>;
    }[];
};

const REPORT_DOWNLOAD_LOG_FIELDS: DataField[] = [
    { key: 'downloadedAt', label: 'Downloaded At', readOnly: true },
    { key: 'userName', label: 'User', readOnly: true },
    { key: 'userEmail', label: 'Email', readOnly: true },
    { key: 'userRole', label: 'Role', readOnly: true },
    { key: 'reportType', label: 'Report Type', readOnly: true },
    { key: 'community', label: 'Community', readOnly: true },
    { key: 'fileName', label: 'File Name', readOnly: true },
    { key: 'propertyCount', label: 'Properties', readOnly: true },
    { key: 'propertyIds', label: 'Property IDs', readOnly: true },
    { key: 'details', label: 'Details', readOnly: true }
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

const SidebarItem = ({ icon, label, tab, activeTab, onClick, count }: { icon: React.ReactNode, label: string, tab: Tab, activeTab: Tab, onClick: (t: Tab) => void, count?: number }) => (
    <button
        onClick={() => onClick(tab)}
        aria-label={count !== undefined ? `${label} (${count})` : label}
        className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-200 group relative overflow-hidden ${activeTab === tab ? 'bg-white/10 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
    >
        <div className={`absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 transition-all duration-300 ${activeTab === tab ? 'opacity-100' : 'opacity-0'}`}></div>
        <span className={`relative z-10 ${activeTab === tab ? 'text-emerald-400' : 'text-slate-500 group-hover:text-white'}`}>{icon}</span>
        <span className="relative z-10 font-bold text-sm tracking-wide">{label}</span>
        {count !== undefined && <span className="relative z-10 ml-auto rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold">{count}</span>}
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
        company: 'Independent',
        licenseNumber: '',
        licenseExpiry: '',
        profilePhoto: '',
        companyBanner: '',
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

    const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setFormData(prev => ({
          ...prev,
          companyBanner: file,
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
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Company Banner Logo</label>
                        <div className="flex items-center gap-4">
                            <div className="h-16 w-40 rounded-xl overflow-hidden border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                {formData.companyBanner ? (
                                    <img
                                      src={
                                        formData.companyBanner instanceof File
                                          ? URL.createObjectURL(formData.companyBanner)
                                          : formData.companyBanner || '/avatar-placeholder.png'
                                      }
                                      alt="Company banner"
                                      className="w-full h-full object-contain"
                                    />
                                ) : (
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Upload</span>
                                )}
                            </div>
                            <label className="inline-flex items-center px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold cursor-pointer transition-colors">
                                Change
                                <input type="file" className="hidden" accept="image/*" onChange={handleBannerUpload} />
                            </label>
                        </div>
                    </div>


                    <div className="grid grid-cols-2 gap-4">
                        <InputField label="Phone Number" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} error={errors.phone} />
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Company</label>
                            <select value={formData.company} onChange={handleCompanyChange} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Independent">Independent</option>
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
                                <option value="Builder/Client">Buyer Client</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Professional Role</label>
                            <select value={formData.professionalRole || 'Agent'} defaultValue={"Agent"} onChange={e => setFormData({...formData, professionalRole: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option  value="Agent">Agent</option>
                                <option value="Buyer Client">Buyer Client</option>
                                <option value="Property Builder">Property Builder</option>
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
                            <InputField label="License Number" value={formData.licenseNumber || ''} onChange={v => setFormData({...formData, licenseNumber: v})} error={errors.licenseNumber} placeholder={formData.professionalRole !== 'Property Builder' ? "Required" : "Optional"} />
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

const PartnerModal = ({ partner, onClose, onSave }: { partner: Partner | null, onClose: () => void, onSave: (p: Partner) => void }) => {
    // ... (PartnerModal implementation same as before)
    const [formData, setFormData] = useState<Partner>(partner || { id: Math.random().toString(36).substr(2, 9), slug: '', companyName: '', website: '', phone: '', domain: '', email: '', status: 'Draft', notes: '' });
    const [errors, setErrors] = useState<Record<string, string>>({});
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
                    <InputField label="Agency Email" value={formData.email} onChange={v => setFormData({ ...formData, email: v })} error={errors.email} placeholder="agency@company.com" />
                    <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Status</label><select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"><option value="Live">Live</option><option value="Draft">Draft</option></select></div>
                    <div><label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Internal Notes (Optional)</label><textarea rows={3} value={formData.notes || ''} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500 resize-none" /></div>
                </div>
                <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3"><button onClick={onClose} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button><button onClick={handleSave} className="px-6 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-lg shadow-emerald-600/20">Save Agency</button></div>
            </div>
        </div>
    );
};

const formatActivityDateTime = (value?: string | null) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

const formatChartDate = (value?: string | null) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const getDeviceLabel = (userAgent?: string) => {
    if (!userAgent) return 'Unknown device';
    const browser = userAgent.includes('Edg/') ? 'Edge' : userAgent.includes('Chrome/') ? 'Chrome' : userAgent.includes('Firefox/') ? 'Firefox' : userAgent.includes('Safari/') ? 'Safari' : 'Browser';
    const platform = userAgent.includes('Windows') ? 'Windows' : userAgent.includes('Mac OS') ? 'macOS' : userAgent.includes('Android') ? 'Android' : /iPhone|iPad/.test(userAgent) ? 'iOS' : 'Unknown OS';
    return `${browser} on ${platform}`;
};

const formatSessionDuration = (seconds?: number) => {
    const totalMinutes = Math.max(0, Math.floor((seconds ?? 0) / 60));
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;
    return [days ? `${days}d` : '', hours ? `${hours}h` : '', `${minutes}m`].filter(Boolean).join(' ');
};

const SessionAnalytics = ({ sessions }: { sessions: UserActivitySummary['sessions'] }) => {
    const statuses: UserActivitySummary['sessions'][number]['status'][] = ['ACTIVE', 'IDLE', 'INACTIVE', 'LOGGED_OUT', 'EXPIRED'];
    const statusCounts = statuses.map(status => ({ status, count: sessions.filter(session => session.status === status).length }));
    const recentSessions = sessions.slice(0, 10).reverse();
    const longestDuration = Math.max(1, ...recentSessions.map(session => session.durationSeconds));
    const averageDuration = sessions.length ? Math.round(sessions.reduce((total, session) => total + session.durationSeconds, 0) / sessions.length) : 0;
    const statusStyles: Record<UserActivitySummary['sessions'][number]['status'], { bar: string; dot: string }> = {
        ACTIVE: { bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
        IDLE: { bar: 'bg-amber-500', dot: 'bg-amber-500' },
        INACTIVE: { bar: 'bg-slate-400', dot: 'bg-slate-400' },
        LOGGED_OUT: { bar: 'bg-sky-500', dot: 'bg-sky-500' },
        EXPIRED: { bar: 'bg-rose-500', dot: 'bg-rose-500' },
    };

    return <div className="grid grid-cols-1 gap-6 xl:col-span-2 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-5 flex items-start justify-between gap-4"><div><h4 className="text-sm font-bold uppercase tracking-wider text-slate-500">Session status mix</h4><p className="mt-1 text-xs text-slate-400">Number and share of all retained sessions</p></div><div className="text-right"><p className="text-lg font-black text-slate-700 dark:text-white">{sessions.length}</p><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total sessions</p></div></div>
            <div className="space-y-3" aria-label="Session counts grouped by status">{statusCounts.map(({ status, count }) => {
                const percentage = sessions.length ? Math.round((count / sessions.length) * 100) : 0;
                return <div key={status} className="grid grid-cols-[104px_1fr_68px] items-center gap-3"><span className="flex items-center gap-2 text-[10px] font-bold text-slate-600 dark:text-slate-300"><span className={`h-2.5 w-2.5 rounded-full ${statusStyles[status].dot}`} />{status.replace('_', ' ')}</span><div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" title={`${percentage}% of sessions`}><div className={`h-full rounded-full ${statusStyles[status].bar}`} style={{ width: `${percentage}%` }} /></div><span className="text-right text-xs font-bold text-slate-600 dark:text-slate-300">{count} <span className="font-normal text-slate-400">({percentage}%)</span></span></div>;
            })}</div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-4 flex items-start justify-between gap-4"><div><h4 className="text-sm font-bold uppercase tracking-wider text-slate-500">Recent session duration</h4><p className="mt-1 text-xs text-slate-400">Latest 10 sessions, ordered oldest to newest</p></div><div className="text-right"><p className="text-lg font-black text-slate-800 dark:text-white">{formatSessionDuration(averageDuration)}</p><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Overall average</p></div></div>
            <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />Bar height = session duration</div>
            <div className="mt-3 grid grid-cols-[42px_1fr] gap-2">
                <div className="flex h-36 flex-col justify-between pb-6 text-right text-[9px] text-slate-400"><span>{formatSessionDuration(longestDuration)}</span><span>{formatSessionDuration(Math.round(longestDuration / 2))}</span><span>0m</span></div>
                <div><div className="relative flex h-[120px] items-end gap-2 border-b border-slate-300 bg-[linear-gradient(to_bottom,transparent_49%,rgb(226_232_240)_50%,transparent_51%)] px-1 dark:border-slate-600 dark:bg-[linear-gradient(to_bottom,transparent_49%,rgb(51_65_85)_50%,transparent_51%)]">{recentSessions.length === 0 && <p className="m-auto text-xs text-slate-500">No session data available.</p>}{recentSessions.map((session) => <div key={session.sessionId} className="group relative flex h-full min-w-0 flex-1 items-end"><div className="w-full rounded-t-md bg-gradient-to-t from-indigo-600 to-sky-400" style={{ height: `${Math.max(6, (session.durationSeconds / longestDuration) * 100)}%` }} /><span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-950 px-2 py-1 text-[10px] text-white group-hover:block">{formatActivityDateTime(session.loginAt)} · {formatSessionDuration(session.durationSeconds)}</span></div>)}</div><div className="mt-2 flex justify-between text-[9px] text-slate-400"><span>{recentSessions[0] ? formatChartDate(recentSessions[0].loginAt) : 'Oldest'}</span><span>Login date →</span><span>{recentSessions.length ? formatChartDate(recentSessions[recentSessions.length - 1].loginAt) : 'Newest'}</span></div></div>
            </div>
        </section>
    </div>;
};

const AccessRequestsPanel = ({ requests, onApprove, onReject }: { requests: AccessRequestRecord[]; onApprove: (id: string) => void; onReject: (id: string) => void }) => {
    const [showArchive, setShowArchive] = useState(false);
    const pending = requests.filter((request) => request.status === 'Pending');
    const archived = requests.filter((request) => request.status === 'Rejected');
    const visibleRequests = showArchive ? archived : pending;

    return (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 shadow-sm dark:border-amber-500/20 dark:bg-amber-500/10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-300">Access Requests</p>
                    <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Profiles awaiting administrator approval</h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Pending requests show by default. Rejected requests are kept in the archive.</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-amber-700 shadow-sm dark:bg-slate-900 dark:text-amber-300">{pending.length} pending</span>
                    <button
                        onClick={() => setShowArchive(prev => !prev)}
                        className={`rounded-full px-3 py-1 text-xs font-bold shadow-sm transition ${showArchive ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'}`}
                    >
                        {showArchive ? 'Show pending' : `Rejected Archive (${archived.length})`}
                    </button>
                </div>
            </div>

            {visibleRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-200 bg-white/70 p-5 text-sm font-semibold text-slate-500 dark:border-amber-500/20 dark:bg-slate-900/40 dark:text-slate-300">
                    {showArchive ? 'No rejected access requests yet.' : 'No pending profile requests.'}
                </div>
            ) : (
                <div className="responsive-table-shell max-h-[430px] overflow-auto rounded-xl border border-amber-100 bg-white dark:border-amber-500/20 dark:bg-slate-900/80">
                    <table className="mobile-card-table w-full text-left border-collapse">
                        <thead>
                            <tr className="sticky top-0 z-10 bg-amber-50/95 text-xs uppercase tracking-wider text-amber-700 dark:bg-slate-900 dark:text-amber-300">
                                <th className="p-4 font-bold">Applicant</th>
                                <th className="p-4 font-bold">Company</th>
                                <th className="p-4 font-bold">Roles</th>
                                <th className="p-4 font-bold">Location</th>
                                <th className="p-4 font-bold">Status</th>
                                <th className="p-4 font-bold text-right">Review</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-100 dark:divide-slate-700">
                            {visibleRequests.map((request) => (
                                <tr key={request.id} className="hover:bg-amber-50/60 dark:hover:bg-slate-800">
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            {request.profilePhoto ? <img src={request.profilePhoto} alt={request.fullName} className="h-10 w-10 rounded-full object-cover" /> : <div className="h-10 w-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-sm font-black">{request.fullName.charAt(0)}</div>}
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 dark:text-white">{request.fullName}</p>
                                                <p className="text-xs text-slate-500">{request.email} · {request.phoneNumber}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-4 text-sm font-semibold text-slate-700 dark:text-slate-200">{request.company}</td>
                                    <td className="p-4 text-sm text-slate-600 dark:text-slate-300">
                                        <div className="font-bold">{request.accessRole === 'Builder/Client' ? 'Buyer Client' : request.accessRole}</div>
                                        <div className="text-xs text-slate-400">{request.professionalRole}</div>
                                    </td>
                                    <td className="p-4 text-sm text-slate-600 dark:text-slate-300">{request.location || '—'}</td>
                                    <td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${request.status === 'Pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'}`}>{request.status}</span></td>
                                    <td className="p-4 text-right">
                                        {request.status === 'Pending' ? (
                                            <div className="inline-flex gap-2">
                                                <button onClick={() => onReject(request.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10">Reject</button>
                                                <button onClick={() => onApprove(request.id)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700">Approve</button>
                                            </div>
                                        ) : (
                                            <span className="text-xs font-semibold text-slate-400">Reviewed</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
};

const AccessView = ({ users, requests, onEdit, onAdd, onDeleteUser, onOpenInsights, onApproveRequest, onRejectRequest }: { users: User[], requests: AccessRequestRecord[], onEdit: (u: User) => void, onAdd: () => void, onDeleteUser: (u: User) => void, onOpenInsights: (u: User) => void, onApproveRequest: (id: string) => void, onRejectRequest: (id: string) => void }) => (
    <div className="space-y-6">
        <AccessRequestsPanel requests={requests} onApprove={onApproveRequest} onReject={onRejectRequest} />
        <div className="flex justify-between items-center"><div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">User Management</h3><p className="text-sm text-slate-500">Manage agents, clients, builders, and administrators.</p></div><button onClick={onAdd} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>Add User</button></div>
        <div className="responsive-table-shell bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-sm">
            <table className="mobile-card-table w-full text-left border-collapse">
                <thead><tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400"><th className="p-4 font-bold">User</th><th className="p-4 font-bold">Access Role</th><th className="p-4 font-bold">Professional Role</th><th className="p-4 font-bold">Status</th><th className="p-4 font-bold">Last Active</th><th className="p-4 font-bold text-right">Title</th><th className="p-4 font-bold text-right w-32">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">{users.map((u) => (<tr key={u.id} onClick={() => onOpenInsights(u)} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group cursor-pointer"><td className="p-4"><div className="flex items-center gap-3">{u.profilePhoto ? <img src={u.profilePhoto} alt={u.name} className="w-9 h-9 rounded-full object-cover" /> : <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300">{u.name.charAt(0)}</div>}<div><div className="font-bold text-sm text-slate-900 dark:text-white">{u.name}</div><div className="text-xs text-slate-500">{u.company || u.email}</div></div></div></td><td className="p-4"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${u.role === 'SuperAdmin' ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-800' : u.role === 'Builder/Client' ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-800' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>{u.role === 'Builder/Client' ? 'Buyer Client' : u.role}</span></td><td className="p-4 text-sm text-slate-600 dark:text-slate-300">{u.professionalRole || 'N/A'}</td><td className="p-4"><span className={`flex items-center gap-2 text-xs font-bold ${u.status === 'Active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}><span className={`w-1.5 h-1.5 rounded-full ${u.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>{u.status}</span></td><td className="p-4 text-sm text-slate-500"><div className={`inline-flex items-center gap-2 font-semibold ${u.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}><span className={`h-2 w-2 rounded-full ${u.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-600'}`} />{u.isActive ? 'Active now' : formatActivityDateTime(u.lastActive)}</div></td><td className="p-4 text-right text-sm text-slate-600 dark:text-slate-400">{u.title || '—'}</td><td className="p-4"><div className="flex justify-end gap-2"><button onClick={(e) => {e.stopPropagation(); onEdit(u);}} className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Edit user"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></button><button onClick={(e) => {e.stopPropagation(); onDeleteUser(u);}} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete user"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7h6m2 0H7m3-3h4a1 1 0 011 1v2H9V5a1 1 0 011-1z" /></svg></button></div></td></tr>))}</tbody>
            </table>
        </div>
    </div>
);

const UserInsightsView = ({ user, onBack }: { user: User; onBack: () => void }) => {
    const [summary, setSummary] = useState<UserActivitySummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            try {
                setLoading(true);
                const token = localStorage.getItem('mozaic_token');
                const response = await fetch(`/api/users/${user.id}/activity-summary`, {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                if (!response.ok) throw new Error('Failed to load user activity summary');
                const data = await response.json();
                if (!mounted) return;
                setSummary(data);
                setError(null);
            } catch (err: any) {
                if (!mounted) return;
                setError(err.message ?? 'Unable to load user insights');
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => {
            mounted = false;
        };
    }, [user.id]);

    const resolved = summary?.user ?? user;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" /></svg>
                    Back to users
                </button>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">CRM Insights</span>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {resolved.profilePhoto ? <img src={resolved.profilePhoto} alt={resolved.name} className="w-16 h-16 rounded-2xl object-cover ring-2 ring-white/20" /> : <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center text-xl font-bold">{resolved.name.charAt(0)}</div>}
                    <div>
                        <h3 className="text-2xl font-bold">{resolved.name}</h3>
                        <p className="text-sm text-slate-300">{resolved.role} • {resolved.company || resolved.email}</p>
                        <p className="text-xs text-slate-400 mt-1">Last active: {formatActivityDateTime(summary?.presence.lastSeenAt ?? resolved.lastActive)}</p>
                    </div>
                  </div>
                  {summary && <div className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${summary.presence.isActive ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30' : 'bg-white/10 text-slate-300 ring-1 ring-white/10'}`}><span className={`h-2.5 w-2.5 rounded-full ${summary.presence.isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />{summary.presence.isActive ? `Active now${summary.presence.activeSessionCount > 1 ? ` · ${summary.presence.activeSessionCount} sessions` : ''}` : 'Offline'}</div>}
                </div>
            </div>

            {loading && <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 text-sm text-slate-500">Loading user activity timeline…</div>}
            {error && <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 p-5 text-sm text-red-600 dark:text-red-300">{error}</div>}

            {!loading && !error && summary && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <SessionAnalytics sessions={summary.sessions} />
                    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 xl:col-span-2">
                        <div>
                            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-500">Session History</h4>
                            <p className="mt-1 text-xs text-slate-400">IP addresses are masked for privacy. Sessions without an explicit logout use last activity to estimate duration.</p>
                        </div>
                        <div className="max-h-[520px] overflow-auto [scrollbar-gutter:stable]" aria-label="Scrollable session history">
                            <table className="w-full min-w-[960px] text-left text-xs">
                                <thead className="sticky top-0 z-10 bg-white shadow-sm dark:bg-slate-900"><tr className="h-10 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-700"><th className="pr-3">Last login</th><th className="pr-3">Last activity</th><th className="pr-3">Logout</th><th className="pr-3">Duration</th><th className="pr-3">Device / browser</th><th className="pr-3">IP</th><th className="pr-3">Reason</th><th>Status</th></tr></thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {summary.sessions.length === 0 && <tr><td colSpan={8} className="py-4 text-slate-500">No retained sessions available.</td></tr>}
                                    {summary.sessions.map((session) => (
                                        <tr key={session.sessionId} className="h-12 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                            <td className="py-3 pr-3">{formatActivityDateTime(session.loginAt)}</td>
                                            <td className="py-3 pr-3">{formatActivityDateTime(session.lastSeenAt)}</td>
                                            <td className="py-3 pr-3">{session.logoutAt ? formatActivityDateTime(session.logoutAt) : 'Approx. at last activity'}</td>
                                            <td className="py-3 pr-3 font-semibold">{formatSessionDuration(session.durationSeconds)}</td>
                                            <td className="py-3 pr-3">{getDeviceLabel(session.userAgent)}</td>
                                            <td className="py-3 pr-3 font-mono">{session.ipAddress || 'Unavailable'}</td>
                                            <td className="py-3 pr-3">{session.logoutReason || '—'}</td>
                                            <td className="py-3"><span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${session.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : session.status === 'IDLE' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{session.status.replace('_', ' ')}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-4">Communities being explored</h4>
                        <div className="flex flex-wrap gap-2">
                            {summary.communitiesViewed.length === 0 && <p className="text-sm text-slate-500">No community exploration captured.</p>}
                            {summary.communitiesViewed.map((community) => <span key={community} className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">{community}</span>)}
                        </div>
                    </section>

                </div>
            )}
        </div>
    );
};

const PartnersView = ({ partners, onEdit, onAdd, onDelete }: { partners: Partner[], onEdit: (p: Partner) => void, onAdd: () => void, onDelete: (p: Partner) => void }) => (
    <div className="space-y-6">
        <div className="flex justify-between items-center"><div><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">Partner Agencies</h3><p className="text-sm text-slate-500">Manage white-label partners and configurations.</p></div><button onClick={onAdd} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>Add Partner</button></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {partners.map((p) => (
                <div key={p.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group">
                    <div className="flex justify-between items-start mb-4"><div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-lg font-bold text-slate-400 border border-slate-200 dark:border-slate-700">{p.companyName.charAt(0)}</div><span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${p.status === 'Live' ? 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-900/50' : 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-900/50'}`}>{p.status}</span></div>
                    <h4 className="font-bold text-lg text-slate-900 dark:text-white mb-1">{p.companyName}</h4><p className="text-xs text-slate-500 mb-4">{p.domain}</p>
                    <div className="mt-auto space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-xs text-slate-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>{p.email}</div>
                        {p.phone && (
                            <div className="flex items-center gap-2 text-xs text-slate-500"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5h2l3 7-1.5 1.5a16 16 0 006.5 6.5L15 18l7 3v2a2 2 0 01-2 2C9.82 25 1 16.18 1 6a2 2 0 012-2z" /></svg>{p.phone}</div>
                        )}
                    </div>
                    <div className="flex gap-2 mt-6">
                        <button onClick={() => onEdit(p)} className="flex-1 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700">Edit</button>
                        <button onClick={() => onDelete(p)} className="px-3 py-2 text-xs font-bold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20">Delete</button>
                    </div>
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
    isSaving,
    customValidation,
    onDelete,
    isDeleting = false
}: {
    title: string;
    fields: DataField[];
    initialValues: Record<string, any>;
    onClose: () => void;
    onSave: (values: Record<string, any>) => Promise<void> | void;
    isSaving: boolean;
    customValidation?: (values: Record<string, any>) => Record<string, string>;
    onDelete?: () => Promise<void>;
    isDeleting?: boolean;
}) => {
    const [formData, setFormData] = useState<Record<string, any>>(initialValues);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const validate = () => {
        const nextErrors: Record<string, string> = {};
        fields.forEach(field => {
            if (field.required && !String(formData[field.key] ?? '').trim()) {
                nextErrors[field.key] = `${field.label} is required`;
            }
            if (field.type === 'interiors') {
                const interiors = formData[field.key] || [];
                if (interiors.length > 50 || interiors.some((item: any) => item.photos.length > 500)) nextErrors[field.key] = 'Use up to 50 interiors with up to 500 photos each.';
                const names = interiors.map((item: any) => String(item.name || '').trim().toLowerCase());
                if (names.some((name: string) => !name) || new Set(names).size !== names.length) nextErrors[field.key] = 'Give every interior a unique name.';
            }
            if (field.type === 'number' && formData[field.key]) {
                const numericValue = Number(formData[field.key]);
                if (Number.isNaN(numericValue)) {
                    nextErrors[field.key] = `${field.label} must be a valid number`;
                }
            }
            if (field.type === 'date' && formData[field.key]) {
                const dateValue = new Date(formData[field.key]);
                if (Number.isNaN(dateValue.getTime())) {
                    nextErrors[field.key] = `${field.label} must be a valid date`;
                }
            }
        });
        if (customValidation) {
            Object.assign(nextErrors, customValidation(formData));
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validate()) return;
        await onSave(formData);
    };

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div role="dialog" aria-modal="true" aria-label={title} className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in max-h-[90vh] overflow-y-auto custom-scrollbar">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center sticky top-0 bg-white dark:bg-slate-900 z-10">
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">{title}</h3>
                    <button onClick={onClose} disabled={isSaving || isDeleting} aria-label="Close record" className="text-slate-400 hover:text-slate-600">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                    {fields.map(field => {
                        const isReadOnly = field.readOnly || (field.readOnlyOnEdit && initialValues?.id);
                        const currentSelectValue = String(formData[field.key] ?? '').trim();
                        const selectOptions = field.type === 'select'
                            ? [...new Set([...(field.options ?? []), ...(currentSelectValue ? [currentSelectValue] : [])])]
                            : [];
                        return (
                        <div key={field.key} className={field.type === 'textarea' || field.type === 'interiors' ? 'md:col-span-2' : ''}>
                            <label className={`block text-[10px] font-bold uppercase tracking-widest mb-1.5 ${errors[field.key] ? 'text-red-500' : 'text-slate-500'}`}>
                                {field.label}
                                {field.required && <span className="ml-1 text-red-500" aria-label="required">*</span>}
                            </label>
                            {isReadOnly ? (
                                <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500">
                                    {formData[field.key] || 'System generated'}
                                </div>
                            ) : field.type === 'interiors' ? (
                                <div className="space-y-2">{errors[field.key] && <p role="alert" className="text-sm text-red-600">{errors[field.key]}</p>}<FloorPlanInteriorsEditor value={formData[field.key] || []} disabled={isSaving || isDeleting} onChange={value => setFormData(prev => ({ ...prev, [field.key]: value }))} /></div>
                            ) : field.type === 'file' ? (
                                <div className="space-y-2">
                                    {field.multiple && Array.isArray(formData[field.key]) ? (
                                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                            {formData[field.key].map((photo: string | File, index: number) => {
                                                const source = photo instanceof File ? URL.createObjectURL(photo) : photo;
                                                return (
                                                    <div key={`${photo instanceof File ? photo.name : photo}-${index}`} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                                                        <img src={source} alt={`Floor plan photo ${index + 1}`} className="h-24 w-full object-cover" />
                                                        <button
                                                            type="button"
                                                            onClick={() => setFormData(prev => ({
                                                                ...prev,
                                                                [field.key]: (prev[field.key] ?? []).filter((_: unknown, itemIndex: number) => itemIndex !== index)
                                                            }))}
                                                            className="absolute right-1.5 top-1.5 rounded-full bg-slate-950/75 px-2 py-1 text-[10px] font-bold text-white opacity-90 transition hover:bg-red-600"
                                                            aria-label={`Remove floor plan photo ${index + 1}`}
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : typeof formData[field.key] === 'string' && formData[field.key] && (
                                        <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                            {field.accept?.includes('pdf') ? (
                                                <a
                                                    href={formData[field.key]}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-emerald-600 hover:underline"
                                                >
                                                    View current PDF
                                                </a>
                                            ) : (
                                                <>
                                                    <img
                                                        src={formData[field.key]}
                                                        alt={`${field.label} preview`}
                                                        className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                                    />
                                                    <span className="truncate">{formData[field.key]}</span>
                                                </>
                                            )}
                                        </div>
                                    )}
                                    <input
                                        type="file"
                                        accept={field.accept}
                                        multiple={field.multiple}
                                        onChange={(e) => {
                                            const selectedFiles = Array.from(e.target.files ?? []);
                                            setFormData(prev => ({
                                                ...prev,
                                                [field.key]: field.multiple
                                                    ? [...(Array.isArray(prev[field.key]) ? prev[field.key] : []), ...selectedFiles]
                                                    : selectedFiles[0] ?? prev[field.key]
                                            }));
                                            e.target.value = '';
                                        }}
                                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                    {field.multiple && <p className="text-[10px] text-slate-500">Upload up to 20 JPG, PNG, WebP, or GIF images. Maximum 10 MB each.</p>}
                                </div>
                            ) : field.type === 'select' ? (
                                <select
                                    value={formData[field.key] ?? ''}
                                    onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                >
                                    <option value="">Select...</option>
                                    {selectOptions.map(option => (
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
                    )})}
                </div>
                <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 sticky bottom-0 bg-white dark:bg-slate-900 z-10">
                    {onDelete && <button type="button" onClick={onDelete} disabled={isSaving || isDeleting} className="mr-auto rounded-lg bg-red-50 px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-100 disabled:opacity-60 dark:bg-red-900/20">{isDeleting ? 'Deleting…' : 'Delete floor plan'}</button>}
                    <button onClick={onClose} disabled={isSaving || isDeleting} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button>
                    <button
                        onClick={handleSubmit}
                        disabled={isSaving || isDeleting}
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
    onSetListingVisibility,
    onBulkUpload,
    showToast,
    onModelDefaultsApplied
}: {
    tables: DataTable[];
    onCreateRow: (tableId: string, row: Record<string, any>) => Promise<void>;
    onUpdateRow: (tableId: string, row: Record<string, any>) => Promise<void>;
    onDeleteRow: (tableId: string, row: Record<string, any>) => Promise<void>;
    onSetListingVisibility: (row: Record<string, any>, hidden: boolean) => Promise<void>;
    onBulkUpload: (tableId: string, rows: Record<string, any>[]) => Promise<{ added: number; skipped: number }>;
    showToast: (msg: string, type: 'success' | 'error') => void;
    onModelDefaultsApplied?: () => Promise<void>;
}) => {
    const [activeTableId, setActiveTableId] = useState(tables[0]?.id ?? '');
    const [isTablePending, startTableTransition] = React.useTransition();
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
    const [filtersByTable, setFiltersByTable] = useState<Record<string, Record<string, { value?: string; min?: string; max?: string }>>>({});
    const [modalState, setModalState] = useState<{ mode: 'create' | 'edit'; row: Record<string, any> } | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [bulkPreview, setBulkPreview] = useState<{
        table: DataTable;
        validRows: BulkPreviewRow[];
        invalidRows: { row: Record<string, any>; errors: string[]; rowNumber: number }[];
        fileName: string;
        totalRows: number;
        detectedColumns: string[];
    } | null>(null);
    const [selectedPreviewRows, setSelectedPreviewRows] = useState<number[]>([]);
    const [tableZoom, setTableZoom] = useState(1);
    const [selectedProperty, setSelectedProperty] = useState<Record<string, any> | null>(null);
    const [transactionModal, setTransactionModal] = useState<{ mode: 'create' | 'edit'; row: Record<string, any> } | null>(null);
    const [modelSyncPreview, setModelSyncPreview] = useState<ModelDefaultsSyncRow[] | null>(null);
    const [isModelSyncing, setIsModelSyncing] = useState(false);
    const [visibilityPendingId, setVisibilityPendingId] = useState<string | null>(null);

    const activeTable = useMemo(() => tables.find(table => table.id === activeTableId) ?? tables[0], [activeTableId, tables]);
    const isPropertyTable = activeTable?.id.startsWith('properties-') ?? false;
    const hiddenListingCount = isPropertyTable
        ? activeTable.rows.filter(row => row.isHidden === true).length
        : 0;

    const handleVisibilityChange = async (row: Record<string, any>) => {
        const hidden = row.isHidden !== true;
        try {
            setVisibilityPendingId(String(row.id));
            await onSetListingVisibility(row, hidden);
            showToast(`Listing ${hidden ? 'hidden' : 'unhidden'} successfully`, 'success');
        } catch (err: any) {
            showToast(err?.message || `Failed to ${hidden ? 'hide' : 'unhide'} listing`, 'error');
        } finally {
            setVisibilityPendingId(null);
        }
    };

    const normalizeKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
    const propertyIdPattern = /^(P\d{7}|[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
    const normalizeIdentifier = (value: unknown) => String(value ?? '').trim().toLowerCase();
    const propertyExists = (propertyId: unknown) => {
        const normalizedPropertyId = normalizeIdentifier(propertyId);
        return Boolean(normalizedPropertyId) && tables.some(table =>
            table.id.startsWith('properties') &&
            table.rows.some(property => normalizeIdentifier(property.id) === normalizedPropertyId)
        );
    };
    const transactionsTable = useMemo(() => tables.find(table => table.id === 'transactions'), [tables]);

    const filteredRows = useMemo(() => {
        if (!activeTable) return [];
        const filters = filtersByTable[activeTable.id] ?? {};
        const query = search.trim().toLowerCase();
        return activeTable.rows.filter(row => {
            const matchesSearch = !query
                ? true
                : activeTable.fields.some(field =>
                      (field.type === 'interiors' ? JSON.stringify(row[field.key] || []) : String(row[field.key] ?? '')).toLowerCase().includes(query)
                  );
            const matchesFilters = Object.entries(filters).every(([key, filter]) => {
                const field = activeTable.fields.find(item => item.key === key);
                if (!field) return true;
                const rawValue = row[key];
                if (field.type === 'number' || field.type === 'date') {
                    if (!filter.min && !filter.max) return true;
                    const comparator =
                        field.type === 'date'
                            ? new Date(rawValue).getTime()
                            : Number(rawValue);
                    if (Number.isNaN(comparator)) return false;
                    if (filter.min) {
                        const minValue =
                            field.type === 'date'
                                ? new Date(filter.min).getTime()
                                : Number(filter.min);
                        if (!Number.isNaN(minValue) && comparator < minValue) return false;
                    }
                    if (filter.max) {
                        const maxValue =
                            field.type === 'date'
                                ? new Date(filter.max).getTime()
                                : Number(filter.max);
                        if (!Number.isNaN(maxValue) && comparator > maxValue) return false;
                    }
                    return true;
                }
                if (field.type === 'select') {
                    if (!filter.value) return true;
                    return String(rawValue ?? '').toLowerCase() === filter.value.toLowerCase();
                }
                if (!filter.value) return true;
                return (field.type === 'interiors' ? JSON.stringify(rawValue || []) : String(rawValue ?? '')).toLowerCase().includes(filter.value.toLowerCase());
            });
            return matchesSearch && matchesFilters;
        });
    }, [activeTable, filtersByTable, search]);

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

    const pageSize = 50;
    const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
    const visiblePage = Math.min(currentPage, pageCount);
    const paginatedRows = useMemo(
        () => sortedRows.slice((visiblePage - 1) * pageSize, visiblePage * pageSize),
        [sortedRows, visiblePage]
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [activeTableId, search, filtersByTable]);

    const activeFilterCount = useMemo(() => {
        if (!activeTable) return 0;
        const filters = filtersByTable[activeTable.id] ?? {};
        return Object.values(filters).reduce((count, filter) => {
            if (filter.value || filter.min || filter.max) {
                return count + 1;
            }
            return count;
        }, 0);
    }, [activeTable, filtersByTable]);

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

    const validateRow = (table: DataTable, row: Record<string, any>): ValidationResult => {
        const errors: Record<string, string> = {};
        const rowErrors: string[] = [];

        table.fields.forEach(field => {
            if (field.type === 'interiors' && row[field.key] !== undefined && !Array.isArray(row[field.key])) {
                errors[field.key] = 'Manage interior packages and photos in the model editor.';
            }
            if (field.required && !String(row[field.key] ?? '').trim()) {
                errors[field.key] = `${field.label} is required`;
            }
            if (field.type === 'number' && row[field.key]) {
                if (Number.isNaN(Number(row[field.key]))) {
                    errors[field.key] = `${field.label} must be a valid number`;
                }
            }
            if (field.type === 'date' && row[field.key]) {
                const dateValue = new Date(row[field.key]);
                if (Number.isNaN(dateValue.getTime())) {
                    errors[field.key] = `${field.label} must be a valid date`;
                }
            }
        });

        if (table.id === 'properties-analytics' || table.id === 'properties-inventory') {
            if (!String(row.community ?? '').trim()) {
                errors.community = 'Community is required for matching';
            }
            const blockLot = String(row.blockLot ?? '').trim();
            if (!blockLot) {
                errors.blockLot = 'Block/Lot is required for matching';
            }
            if (String(row.id ?? '').trim()) {
                errors.id = 'Property ID must not be provided in bulk upload';
            }
            if (String(row.transactionId ?? '').trim()) {
                errors.transactionId = 'Transaction ID must not be provided in bulk upload';
            }
        } else if (table.id.startsWith('properties') && row.id) {
            const normalizedId = String(row.id).trim().toUpperCase();
            if (!propertyIdPattern.test(normalizedId)) {
                errors.id = 'Property ID must be a valid system-generated ID';
            }
        }

        if (table.id === 'floor-plans' && !String(row.modelType ?? '').trim()) {
            errors.modelType = 'Model Type is required';
        }

        if (table.id === 'transactions') {
            if (!row.propertyId) {
                errors.propertyId = 'Property ID is required';
            }
            if (row.propertyId && !propertyExists(row.propertyId)) {
                errors.propertyId = 'Property ID does not exist';
            }
        }

        rowErrors.push(...Object.values(errors));

        return {
            isValid: Object.keys(errors).length === 0,
            errors,
            rowErrors
        };
    };

    const handleSaveRow = async (values: Record<string, any>) => {
        if (!activeTable) return;
        const validation = validateRow(activeTable, values);
        if (!validation.isValid) {
            showToast('Please resolve validation errors before saving.', 'error');
            return;
        }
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
            showToast(err?.message || err?.error || 'Unable to save record', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const getPropertyTransactions = (propertyId: string) => {
        if (!transactionsTable) return [];
        return transactionsTable.rows
            .filter(row => row.propertyId === propertyId)
            .sort((a, b) => {
                const aTime = new Date(a.updatedOn ?? a.soldDate ?? 0).getTime();
                const bTime = new Date(b.updatedOn ?? b.soldDate ?? 0).getTime();
                return bTime - aTime;
            });
    };
    const selectedPropertyTransactions = selectedProperty
        ? getPropertyTransactions(selectedProperty.id)
        : [];

    const handleDelete = async (row: Record<string, any>) => {
        if (!activeTable) return;
        const confirmed = window.confirm(`Delete this ${activeTable.name} record? This action cannot be undone.`);
        if (!confirmed) return;
        try {
            await onDeleteRow(activeTable.id, row);
            showToast(`${activeTable.name} record deleted`, 'success');
            return true;
        } catch (err: any) {
            showToast(err?.message || err?.error || 'Unable to delete record', 'error');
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

    const loadXlsx = async () => {
        const existing = (window as any).XLSX;
        if (existing) return existing;
        return await new Promise<any>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
            script.async = true;
            script.onload = () => resolve((window as any).XLSX);
            script.onerror = () => reject(new Error('Failed to load Excel parser.'));
            document.head.appendChild(script);
        });
    };

    const buildHeaderMap = (fields: DataField[], tableId: string) => {
        const map = new Map<string, string>();
        fields.forEach(field => {
            map.set(normalizeKey(field.key), field.key);
            map.set(normalizeKey(field.label), field.key);
        });
        const addAlias = (alias: string, key: string) => map.set(normalizeKey(alias), key);
        if (tableId.startsWith('properties')) {
            addAlias('is_inventory', 'isOurInventory');
            addAlias('isinventory', 'isOurInventory');
            addAlias('is_our_inventory', 'isOurInventory');
            addAlias('status', 'status');
            addAlias('dom', 'dom');
            addAlias('doms', 'dom');
            addAlias('mls_number', 'mlsNumber');
            addAlias('mls_source', 'mlsSource');
            addAlias('sold_date', 'soldDate');
            addAlias('list_price', 'listPrice');
            addAlias('sold_price', 'soldPrice');
            addAlias('updated_on', 'updatedOn');
        }
        if (tableId === 'transactions') {
            addAlias('transaction_id', 'id');
            addAlias('transactionid', 'id');
            addAlias('property_id', 'propertyId');
        }
        if (tableId === 'floor-plans') {
            addAlias('model', 'modelType');
            addAlias('model_type', 'modelType');
            addAlias('size_sqft', 'size');
            addAlias('condo_fees', 'condoFees');
            addAlias('garage_type', 'garageType');
            addAlias('property_class', 'propertyClass');
            addAlias('building_type', 'buildingType');
            addAlias('property_style', 'propertyStyle');
            addAlias('den_level', 'denLevel');
            addAlias('side_entry', 'sideEntry');
            addAlias('zero_lot_line', 'zeroLotLine');
            addAlias('starting_price', 'startingPrice');
            addAlias('price', 'startingPrice');
            addAlias('floor_plan_url', 'floorPlanUrl');
            addAlias('pdf_url', 'floorPlanUrl');
            addAlias('tour_3d_url', 'tour3dUrl');
            addAlias('tour_url', 'tour3dUrl');
        }
        return map;
    };

    const parseSpreadsheet = async (file: File, fields: DataField[], tableId: string) => {
        const extension = file.name.split('.').pop()?.toLowerCase();
        let rows: string[][] = [];
        if (extension === 'xlsx' || extension === 'xls') {
            const data = await file.arrayBuffer();
            const xlsx = await loadXlsx();
            const workbook = xlsx.read(data, { type: 'array' });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as string[][];
        } else {
            const text = await file.text();
            rows = parseCsvText(text);
        }
        if (!rows.length) return { rows: [], headers: [] as string[] };
        const headers = rows[0].map(header => header.trim());
        const dataRows = rows.slice(1);
        const headerMap = buildHeaderMap(fields, tableId);
        const mappedRows = dataRows.map(row => {
            const mapped: Record<string, any> = {};
            row.forEach((value, index) => {
                const header = headers[index];
                const normalizedHeader = normalizeKey(header);
                const targetKey = headerMap.get(normalizedHeader);
                if (targetKey) {
                    mapped[targetKey] = value;
                }
                if (normalizedHeader === 'propertyid' || normalizedHeader === 'property_id' || normalizedHeader === 'id') {
                    mapped.id = value;
                }
                if (normalizedHeader === 'transactionid' || normalizedHeader === 'transaction_id') {
                    mapped.transactionId = value;
                }
            });
            return mapped;
        }).filter(row => Object.keys(row).length > 0);
        return { rows: mappedRows, headers };
    };

    const handleBulkFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        if (!activeTable) return;
        const file = event.target.files?.[0];
        if (!file) return;
        setIsUploading(true);
        try {
            const extension = file.name.split('.').pop()?.toLowerCase();
            if (extension && !['csv', 'xlsx', 'xls'].includes(extension)) {
                showToast('Please upload CSV or Excel files only.', 'error');
                event.target.value = '';
                return;
            }
            const parsed = await parseSpreadsheet(file, activeTable.fields, activeTable.id);
            if (!parsed.rows.length) {
                showToast('No rows detected in the upload.', 'error');
                return;
            }
            const invalidRows: { row: Record<string, any>; errors: string[]; rowNumber: number }[] = [];
            const validRows: BulkPreviewRow[] = [];
            parsed.rows.forEach((row, index) => {
                const validation = validateRow(activeTable, row);
                if (validation.isValid) {
                    validRows.push({ row, rowNumber: index + 2 });
                } else {
                    invalidRows.push({
                        row,
                        errors: validation.rowErrors.length ? validation.rowErrors : Object.values(validation.errors),
                        rowNumber: index + 2
                    });
                }
            });
            setBulkPreview({
                table: activeTable,
                validRows,
                invalidRows,
                fileName: file.name,
                totalRows: parsed.rows.length,
                detectedColumns: parsed.headers.filter(Boolean)
            });
            setSelectedPreviewRows(validRows.map(item => item.rowNumber));
        } catch (err: any) {
            showToast(err?.message || err?.error || 'Bulk upload failed', 'error');
        } finally {
            setIsUploading(false);
            event.target.value = '';
        }
    };

    const handleDownloadTemplate = () => {
        if (!activeTable) return;
        const templateFields = activeTable.id === 'floor-plans'
            ? activeTable.fields.filter(field => !field.readOnly && field.key !== 'photos' && field.type !== 'interiors')
            : activeTable.fields;
        const headers = templateFields.map(field => `"${field.label}"`);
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

    const handleExportCsv = () => {
        if (!activeTable) return;
        const escapeCsvValue = (value: unknown) => {
            const normalized = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
            return `"${normalized.replace(/"/g, '""')}"`;
        };
        const headers = activeTable.fields.map(field => escapeCsvValue(field.label));
        const rows = sortedRows.map(row =>
            activeTable.fields.map(field => escapeCsvValue(row[field.key])).join(',')
        );
        const csvContent = `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute(
            'download',
            `${activeTable.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`
        );
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast(`Exported ${sortedRows.length} ${activeTable.name} records`, 'success');
    };


    const handlePreviewModelDefaultsSync = async () => {
        setIsModelSyncing(true);
        try {
            const payload = await previewModelDefaultsSync();
            setModelSyncPreview(payload.rows ?? []);
            showToast(`Found ${payload.total ?? 0} properties to sync from floor plan defaults`, 'success');
        } catch (err: any) {
            showToast(err?.message || 'Failed to preview floor plan defaults sync', 'error');
        } finally {
            setIsModelSyncing(false);
        }
    };

    const handleApplyModelDefaultsSync = async () => {
        if (!modelSyncPreview?.length) return;
        const confirmed = window.confirm(`Apply floor plan defaults to ${modelSyncPreview.length} properties? This updates the shared property records used by both analytics and inventory.`);
        if (!confirmed) return;
        setIsModelSyncing(true);
        try {
            const payload = await applyModelDefaultsSync();
            showToast(`Updated ${payload.updated ?? 0} properties from floor plan defaults`, 'success');
            setModelSyncPreview(null);
            await onModelDefaultsApplied?.();
        } catch (err: any) {
            showToast(err?.message || 'Failed to apply floor plan defaults sync', 'error');
        } finally {
            setIsModelSyncing(false);
        }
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
                    {tables.filter(table => !table.hiddenFromTabs).map(table => (
                        <button
                            key={table.id}
                            onClick={() => startTableTransition(() => setActiveTableId(table.id))}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTableId === table.id ? 'bg-slate-900 text-white shadow-lg' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400'}`}
                        >
                            {table.name}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 sm:p-6 shadow-sm space-y-6">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                        <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activeTable.name}</h4>
                            <p className="text-xs text-slate-500">{activeTable.description}</p>
                            {isTablePending && (
                                <p className="text-[10px] text-emerald-600 font-semibold mt-1">Switching table…</p>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {activeTable.id === 'floor-plans' && (
                                <button
                                    onClick={handlePreviewModelDefaultsSync}
                                    disabled={isModelSyncing}
                                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-cyan-600/20 transition-all disabled:opacity-60"
                                >
                                    {isModelSyncing ? 'Checking…' : 'Sync Properties'}
                                </button>
                            )}
                            <button onClick={() => setModalState({ mode: 'create', row: buildDefaultRow() })} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all">
                                + Add Record
                            </button>
                            {activeTable.allowBulkUpload && (
                                <label className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${isUploading ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-white dark:bg-slate-900 text-slate-600 border-slate-200 dark:border-slate-700 hover:border-emerald-400'}`}>
                                    {isUploading ? 'Reading file...' : activeTable.id === 'floor-plans' ? 'Bulk Upload Floor Plans' : 'Bulk Upload Combined CSV/XLSX'}
                                    <input type="file" className="hidden" accept=".csv,.xlsx,.xls" onChange={handleBulkFile} />
                                </label>
                            )}
                            <button onClick={handleDownloadTemplate} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-200 rounded-xl text-xs font-bold">
                                Download Template
                            </button>
                            <button onClick={handleExportCsv} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/20 transition-all">
                                Export CSV ({sortedRows.length})
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Total Records</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{activeTable.rows.length}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Visible Results</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{filteredRows.length}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">{isPropertyTable ? 'Hidden Listings' : 'Bulk Import'}</p>
                            {isPropertyTable ? (
                                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{hiddenListingCount}</p>
                            ) : (
                                <p className="text-sm text-slate-500">{activeTable.id === 'floor-plans' ? 'Upload CSV/Excel floor-plan data. IDs are generated automatically; add image files after import.' : 'Upload one CSV/Excel file containing both property and transaction fields. IDs are auto-generated.'}</p>
                            )}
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
                        <button
                            onClick={() => setFiltersByTable(prev => ({ ...prev, [activeTable.id]: {} }))}
                            className="px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl"
                        >
                            Clear Filters
                        </button>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className={`font-semibold ${activeFilterCount ? 'text-emerald-600' : 'text-slate-400'}`}>
                                {activeFilterCount}
                            </span>
                            active filters
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2">
                            <button
                                onClick={() => setTableZoom(prev => Math.max(0.8, Number((prev - 0.1).toFixed(2))))}
                                className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                            >
                                -
                            </button>
                            <input
                                type="range"
                                min="0.8"
                                max="1.3"
                                step="0.05"
                                value={tableZoom}
                                onChange={(e) => setTableZoom(Number(e.target.value))}
                                className="accent-emerald-600"
                            />
                            <button
                                onClick={() => setTableZoom(prev => Math.min(1.3, Number((prev + 0.1).toFixed(2))))}
                                className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                            >
                                +
                            </button>
                            <span className="text-[10px] font-semibold text-slate-500">{Math.round(tableZoom * 100)}%</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-900 dark:text-white">{sortedRows.length}</span> rows
                        </div>
                    </div>

                    <div className="responsive-table-shell overflow-auto border border-slate-200 dark:border-slate-800 rounded-xl max-h-[min(560px,70svh)]">
                        <div style={{ transform: `scale(${tableZoom})`, transformOrigin: 'top left', width: `${100 / tableZoom}%` }}>
                        <table className="min-w-full text-left table-auto">
                            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs uppercase tracking-wider text-slate-500 sticky top-0 z-10">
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
                                <tr>
                                    {activeTable.fields.map(field => (
                                        <th key={`${field.key}-filter`} className="px-4 py-2">
                                            {field.type === 'select' ? (
                                                <select
                                                    value={filtersByTable[activeTable.id]?.[field.key]?.value ?? ''}
                                                    onChange={(e) =>
                                                        setFiltersByTable(prev => ({
                                                            ...prev,
                                                            [activeTable.id]: {
                                                                ...(prev[activeTable.id] ?? {}),
                                                                [field.key]: { value: e.target.value }
                                                            }
                                                        }))
                                                    }
                                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-200"
                                                >
                                                    <option value="">All</option>
                                                    {field.options?.map(option => (
                                                        <option key={option} value={option}>{option}</option>
                                                    ))}
                                                </select>
                                            ) : field.type === 'number' || field.type === 'date' ? (
                                                <div className="flex gap-1">
                                                    <input
                                                        type={field.type}
                                                        value={filtersByTable[activeTable.id]?.[field.key]?.min ?? ''}
                                                        onChange={(e) =>
                                                            setFiltersByTable(prev => ({
                                                                ...prev,
                                                                [activeTable.id]: {
                                                                    ...(prev[activeTable.id] ?? {}),
                                                                    [field.key]: {
                                                                        ...(prev[activeTable.id]?.[field.key] ?? {}),
                                                                        min: e.target.value
                                                                    }
                                                                }
                                                            }))
                                                        }
                                                        placeholder="Min"
                                                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-200"
                                                    />
                                                    <input
                                                        type={field.type}
                                                        value={filtersByTable[activeTable.id]?.[field.key]?.max ?? ''}
                                                        onChange={(e) =>
                                                            setFiltersByTable(prev => ({
                                                                ...prev,
                                                                [activeTable.id]: {
                                                                    ...(prev[activeTable.id] ?? {}),
                                                                    [field.key]: {
                                                                        ...(prev[activeTable.id]?.[field.key] ?? {}),
                                                                        max: e.target.value
                                                                    }
                                                                }
                                                            }))
                                                        }
                                                        placeholder="Max"
                                                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-200"
                                                    />
                                                </div>
                                            ) : (
                                                <input
                                                    value={filtersByTable[activeTable.id]?.[field.key]?.value ?? ''}
                                                    onChange={(e) =>
                                                        setFiltersByTable(prev => ({
                                                            ...prev,
                                                            [activeTable.id]: {
                                                                ...(prev[activeTable.id] ?? {}),
                                                                [field.key]: {
                                                                    ...(prev[activeTable.id]?.[field.key] ?? {}),
                                                                    value: e.target.value
                                                                }
                                                            }
                                                        }))
                                                    }
                                                    placeholder={`Filter ${field.label}`}
                                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-200"
                                                />
                                            )}
                                        </th>
                                    ))}
                                    <th />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {paginatedRows.map((row, idx) => (
                                    <tr
                                        key={row.id ?? (visiblePage - 1) * pageSize + idx}
                                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${activeTable.id.startsWith('properties-') || activeTable.id === 'floor-plans' ? 'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500' : ''}`}
                                        tabIndex={activeTable.id === 'floor-plans' ? 0 : undefined}
                                        aria-label={activeTable.id === 'floor-plans' ? `Open floor plan ${row.modelType || row.id}` : undefined}
                                        onKeyDown={(event) => {
                                            if (activeTable.id !== 'floor-plans' || event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return;
                                            event.preventDefault();
                                            setModalState({ mode: 'edit', row });
                                        }}
                                        onClick={() => {
                                            if (activeTable.id === 'floor-plans') { setModalState({ mode: 'edit', row }); return; }
                                            if (!activeTable.id.startsWith('properties-')) return;
                                            setSelectedProperty(row);
                                        }}
                                    >
                                        {activeTable.fields.map(field => (
                                            <td key={field.key} data-label={field.label} className="px-4 py-3 text-sm text-slate-700 dark:text-slate-200">
                                                {field.type === 'interiors' ? <div className="min-w-40 max-w-xs"><span className="font-semibold">{(row[field.key] || []).length} interiors</span><p className="mt-1 text-xs text-slate-500">{(row[field.key] || []).map((item: any) => `${item.name} (${item.photos?.length || 0} photos)`).join(' · ') || 'No design packages added'}</p></div> : String(row[field.key] ?? '-')}
                                            </td>
                                        ))}
                                        <td data-label="Actions" className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-start gap-2 sm:justify-end">
                                                <button
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setModalState({ mode: 'edit', row });
                                                    }}
                                                    className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg"
                                                >
                                                    Edit
                                                </button>
                                                {isPropertyTable && (
                                                    <button
                                                        type="button"
                                                        disabled={visibilityPendingId === String(row.id)}
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            void handleVisibilityChange(row);
                                                        }}
                                                        className={`px-3 py-1.5 text-xs font-bold rounded-lg disabled:cursor-wait disabled:opacity-60 ${row.isHidden === true ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-900/20' : 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-900/20'}`}
                                                    >
                                                        {visibilityPendingId === String(row.id)
                                                            ? 'Saving…'
                                                            : row.isHidden === true ? 'Unhide' : 'Hide'}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        handleDelete(row);
                                                    }}
                                                    className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {!sortedRows.length && (
                                    <tr>
                                        <td colSpan={activeTable.fields.length + 1} className="px-4 py-8 text-center text-sm text-slate-400">
                                            No records match your filters.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                        </div>
                    </div>
                    {sortedRows.length > pageSize && (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs font-medium text-slate-500">
                                Showing {(visiblePage - 1) * pageSize + 1}–{Math.min(visiblePage * pageSize, sortedRows.length)} of {sortedRows.length} records
                            </p>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                                    disabled={visiblePage === 1}
                                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                                >
                                    Previous
                                </button>
                                <span className="min-w-24 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    Page {visiblePage} of {pageCount}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(page => Math.min(pageCount, page + 1))}
                                    disabled={visiblePage === pageCount}
                                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
            </div>

            {modalState && (
                <DataRowModal
                    title={modalState.mode === 'create' ? `Add ${activeTable.name}` : `Edit ${activeTable.name}`}
                    fields={activeTable.fields}
                    initialValues={modalState.row}
                    onClose={() => setModalState(null)}
                    onSave={handleSaveRow}
                    isDeleting={isDeleting}
                    onDelete={activeTable.id === 'floor-plans' && modalState.mode === 'edit' ? async () => {
                        setIsDeleting(true);
                        try {
                            if (await handleDelete(modalState.row)) setModalState(null);
                        } finally {
                            setIsDeleting(false);
                        }
                    } : undefined}
                    isSaving={isSaving}
                    customValidation={(values) => validateRow(activeTable, values).errors}
                />
            )}

            {modelSyncPreview && (
                <div className="fixed inset-0 z-[10002] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-6xl max-h-[85vh] bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
                        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Floor Plans Sync Preview</h3>
                                <p className="text-sm text-slate-500">Properties below have missing or different model-controlled fields. Approving updates the shared property records used by both analytics and inventory views.</p>
                            </div>
                            <button onClick={() => setModelSyncPreview(null)} className="text-slate-400 hover:text-slate-600">✕</button>
                        </div>
                        <div className="responsive-table-shell overflow-auto p-4 custom-scrollbar sm:p-6">
                            {modelSyncPreview.length === 0 ? (
                                <div className="text-center py-12 text-slate-500">All properties already match their configured floor plan defaults.</div>
                            ) : (
                                <table className="min-w-[720px] w-full text-left text-xs">
                                    <thead className="text-[10px] uppercase tracking-widest text-slate-400 bg-slate-50 dark:bg-slate-900 sticky top-0">
                                        <tr>
                                            <th className="px-3 py-2">Property</th>
                                            <th className="px-3 py-2">Community</th>
                                            <th className="px-3 py-2">Model</th>
                                            <th className="px-3 py-2">Inventory</th>
                                            <th className="px-3 py-2">Changes</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {modelSyncPreview.map(row => (
                                            <tr key={row.propertyId}>
                                                <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100">{row.address}<br /><span className="text-[10px] text-slate-400">{row.propertyId}</span></td>
                                                <td className="px-3 py-3 text-slate-500">{row.community}</td>
                                                <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-200">{row.model}</td>
                                                <td className="px-3 py-3 text-slate-500">{row.isOurInventory ? 'Yes' : 'No'}</td>
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {row.differences.map(diff => (
                                                            <span key={`${row.propertyId}-${diff.field}`} className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                                                                {diff.field}: {String(diff.currentValue ?? '—')} → {String(diff.defaultValue ?? '—')}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:justify-end sm:p-6">
                            <button onClick={() => setModelSyncPreview(null)} className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Cancel</button>
                            <button onClick={handleApplyModelDefaultsSync} disabled={isModelSyncing || modelSyncPreview.length === 0} className="px-6 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-60">
                                {isModelSyncing ? 'Applying…' : `Approve & Update ${modelSyncPreview.length}`}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedProperty && transactionsTable && (
                <div className="fixed inset-0 z-[10000] flex justify-end bg-black/30">
                    <div className="h-full w-full max-w-xl bg-white dark:bg-slate-950 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex min-w-0 flex-col">
                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-6">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Transaction Timeline</h3>
                                <p className="text-xs text-slate-500">
                                    {selectedProperty.address} • {selectedProperty.id}
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedProperty(null)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-6 flex-1 overflow-y-auto custom-scrollbar space-y-4">
                            <button
                                onClick={() =>
                                    setTransactionModal({
                                        mode: 'create',
                                        row: { propertyId: selectedProperty.id, status: 'Active' }
                                    })
                                }
                                className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all"
                            >
                                + Add Transaction
                            </button>
                            {selectedPropertyTransactions.length > 0 && (
                                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                                    <span className="font-bold text-slate-700 dark:text-slate-200">Newest updates appear first</span>
                                    <span className="text-slate-400">
                                        {selectedPropertyTransactions.length} timeline {selectedPropertyTransactions.length === 1 ? 'entry' : 'entries'}
                                    </span>
                                </div>
                            )}
                            {selectedPropertyTransactions.length === 0 && (
                                <div className="text-center text-sm text-slate-400 py-10">
                                    No transactions found for this property.
                                </div>
                            )}
                            {selectedPropertyTransactions.map((transaction, index, transactions) => (
                                <div key={transaction.id ?? index} className={`relative border rounded-xl p-4 bg-slate-50 dark:bg-slate-900/40 ${index === 0 ? 'border-emerald-400 ring-1 ring-emerald-200 dark:border-emerald-600 dark:ring-emerald-900' : 'border-slate-200 dark:border-slate-800'}`}>
                                    <div className="mb-3 flex items-center gap-2">
                                        <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                            #{transactions.length - index} of {transactions.length}
                                        </span>
                                        {index === 0 && (
                                            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                Latest
                                            </span>
                                        )}
                                        {index === transactions.length - 1 && transactions.length > 1 && (
                                            <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                                Oldest
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between mb-3">
                                        <div>
                                            <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">Status</p>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{transaction.status}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs text-slate-400">Updated date</p>
                                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                {transaction.updatedOn
                                                    ? new Date(transaction.updatedOn).toLocaleString(undefined, {
                                                          year: 'numeric',
                                                          month: 'short',
                                                          day: 'numeric',
                                                          hour: 'numeric',
                                                          minute: '2-digit'
                                                      })
                                                    : '—'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
                                        <div>
                                            <p className="text-[10px] uppercase tracking-widest text-slate-400">List Price</p>
                                            <p>{transaction.listPrice ?? '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase tracking-widest text-slate-400">Sold Price</p>
                                            <p>{transaction.soldPrice ?? '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase tracking-widest text-slate-400">MLS Number</p>
                                            <p>{transaction.mlsNumber ?? '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] uppercase tracking-widest text-slate-400">DOM</p>
                                            <p>{transaction.dom ?? '—'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-end gap-2 mt-4">
                                        <button
                                            onClick={() =>
                                                setTransactionModal({
                                                    mode: 'edit',
                                                    row: transaction
                                                })
                                            }
                                            className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-800 rounded-lg"
                                        >
                                            Update
                                        </button>
                                        <button
                                            onClick={async () => {
                                                try {
                                                    await onDeleteRow('transactions', transaction);
                                                    showToast('Transaction deleted', 'success');
                                                } catch (err: any) {
                                                    showToast(err?.message || err?.error || 'Unable to delete transaction', 'error');
                                                }
                                            }}
                                            className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {transactionModal && transactionsTable && (
                <DataRowModal
                    title={
                        transactionModal.mode === 'create'
                            ? 'Add Transaction'
                            : 'Update Transaction'
                    }
                    fields={transactionsTable.fields.map(field =>
                        field.key === 'propertyId' ? { ...field, readOnly: true } : field
                    )}
                    initialValues={transactionModal.row}
                    onClose={() => setTransactionModal(null)}
                    onSave={async (values) => {
                        setIsSaving(true);
                        try {
                            if (transactionModal.mode === 'create') {
                                await onCreateRow('transactions', values);
                                showToast('Transaction added', 'success');
                            } else {
                                await onUpdateRow('transactions', values);
                                showToast('Transaction updated', 'success');
                            }
                            setTransactionModal(null);
                        } catch (err: any) {
                            showToast(err?.message || err?.error || 'Unable to save transaction', 'error');
                        } finally {
                            setIsSaving(false);
                        }
                    }}
                    isSaving={isSaving}
                    customValidation={(values) => validateRow(transactionsTable, values).errors}
                />
            )}

            {bulkPreview && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-5xl shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Bulk Upload Preview</h3>
                                <p className="text-xs text-slate-500">
                                    {bulkPreview.fileName} • {bulkPreview.table.name}
                                </p>
                                <p className="text-[10px] text-slate-400 mt-1">
                                    Total rows: {bulkPreview.totalRows} • Valid: {bulkPreview.validRows.length} • Invalid: {bulkPreview.invalidRows.length} • Selected: {selectedPreviewRows.length}
                                </p>
                                <p className="text-[10px] text-slate-400 mt-1">Detected columns: {bulkPreview.detectedColumns.join(', ') || 'None'}</p>
                            </div>
                            <button
                                onClick={() => setBulkPreview(null)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-y-auto">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Valid Records</h4>
                                    <span className="text-xs text-emerald-600 font-semibold">{bulkPreview.validRows.length}</span>
                                </div>
                                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-auto max-h-[360px]">
                                    <table className="min-w-full text-left text-xs">
                                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                                            <tr>
                                                <th className="px-3 py-2 font-bold">Row <button onClick={() => setSelectedPreviewRows(bulkPreview.validRows.map(item => item.rowNumber))} className="ml-2 text-[9px] text-emerald-600">All</button> <button onClick={() => setSelectedPreviewRows([])} className="ml-1 text-[9px] text-slate-500">None</button></th>
                                                {bulkPreview.table.fields.map(field => (
                                                    <th key={field.key} className="px-3 py-2 font-bold">{field.label}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {bulkPreview.validRows.map((item, idx) => (
                                                <tr key={idx}>
                                                    <td className="px-3 py-2 text-slate-500 font-mono">
                                                        <input
                                                            type="checkbox"
                                                            className="mr-2 accent-emerald-600"
                                                            checked={selectedPreviewRows.includes(item.rowNumber)}
                                                            onChange={() => setSelectedPreviewRows(prev => prev.includes(item.rowNumber) ? prev.filter(num => num !== item.rowNumber) : [...prev, item.rowNumber])}
                                                        />
                                                        {item.rowNumber}
                                                    </td>
                                                    {bulkPreview.table.fields.map(field => (
                                                        <td key={field.key} className="px-3 py-2 text-slate-600 dark:text-slate-200">
                                                            {String(item.row[field.key] ?? '-')}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                            {!bulkPreview.validRows.length && (
                                                <tr>
                                                    <td colSpan={bulkPreview.table.fields.length + 1} className="px-3 py-6 text-center text-slate-400">No valid rows found.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Invalid Records</h4>
                                    <span className="text-xs text-red-600 font-semibold">{bulkPreview.invalidRows.length}</span>
                                </div>
                                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-auto max-h-[360px]">
                                    <table className="min-w-full text-left text-xs">
                                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px]">
                                            <tr>
                                                <th className="px-3 py-2 font-bold">Row</th>
                                                {bulkPreview.table.fields.map(field => (
                                                    <th key={field.key} className="px-3 py-2 font-bold">{field.label}</th>
                                                ))}
                                                <th className="px-3 py-2 font-bold">Issues</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {bulkPreview.invalidRows.map((item, idx) => (
                                                <tr key={idx}>
                                                    <td className="px-3 py-2 text-slate-600 dark:text-slate-200">
                                                        {item.rowNumber}
                                                    </td>
                                                    {bulkPreview.table.fields.map(field => (
                                                        <td key={field.key} className="px-3 py-2 text-slate-600 dark:text-slate-200">
                                                            {String(item.row[field.key] ?? '-')}
                                                        </td>
                                                    ))}
                                                    <td className="px-3 py-2 text-red-500">
                                                        {item.errors.join(', ')}
                                                    </td>
                                                </tr>
                                            ))}
                                            {!bulkPreview.invalidRows.length && (
                                                <tr>
                                                    <td colSpan={bulkPreview.table.fields.length + 2} className="px-3 py-6 text-center text-slate-400">No invalid rows detected.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <p className="text-xs text-slate-500">Only valid rows will be uploaded. Fix invalid rows and re-upload to include them.</p>
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setBulkPreview(null)}
                                    className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={async () => {
                                        if (!bulkPreview.validRows.length || !selectedPreviewRows.length) return;
                                        setIsUploading(true);
                                        try {
                                            const rowsToUpload = bulkPreview.validRows.filter(item => selectedPreviewRows.includes(item.rowNumber)).map(item => item.row);
                                            const result = await onBulkUpload(bulkPreview.table.id, rowsToUpload);
                                            showToast(`Imported ${result.added} rows${result.skipped ? ` (${result.skipped} skipped)` : ''}.`, 'success');
                                            setBulkPreview(null);
                                        } catch (err: any) {
                                            showToast(err?.message || err?.error || 'Bulk upload failed', 'error');
                                        } finally {
                                            setIsUploading(false);
                                        }
                                    }}
                                    disabled={!bulkPreview.validRows.length || !selectedPreviewRows.length || isUploading}
                                    className="px-6 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-lg shadow-emerald-600/20 disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {isUploading ? 'Uploading...' : `Upload Selected Records (${selectedPreviewRows.length})`}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};


const BuildbaseSyncView = ({ showToast, onApplied }: { showToast: (msg: string, type: 'success' | 'error') => void; onApplied: () => Promise<void>; }) => {
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [applying, setApplying] = useState(false);
    const [rollingBack, setRollingBack] = useState(false);
    const [loadingActivity, setLoadingActivity] = useState(false);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [showOnlyUpdates, setShowOnlyUpdates] = useState(false);
    const [includeZeroListPrice, setIncludeZeroListPrice] = useState(false);
    const [preview, setPreview] = useState<any | null>(null);
    const [rows, setRows] = useState<any[]>([]);
    const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
    const [activity, setActivity] = useState<any>({ events: [], batches: [] });
    const [visibleActivity, setVisibleActivity] = useState(50);
    const [schedule, setSchedule] = useState<any>(null);
    const [scheduleSaving, setScheduleSaving] = useState(false);

    const SectionCard: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
      <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800/60 bg-gradient-to-r from-slate-50/50 to-white dark:from-slate-800/30 dark:to-transparent">
            <h5 className="text-xs font-bold uppercase tracking-widest text-slate-800 dark:text-slate-100">{title}</h5>
          {description && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">{description}</p>}
        </div>
        <div className="p-8">{children}</div>
      </div>
    );

    const loadSchedule = async () => {
        try {
            const payload = await fetchBuildbaseSyncSchedule();
            setSchedule(payload?.schedule ?? null);
        } catch (error: any) {
            showToast(error?.message || 'Failed to load BuildBase schedule', 'error');
        }
    };

    const loadActivity = async () => {
        try {
            setLoadingActivity(true);
            const payload = await fetchBuildbaseSyncActivity();
            setActivity(payload);
        } catch (error: any) {
            showToast(error?.message || 'Failed to load BuildBase activity logs', 'error');
        } finally {
            setLoadingActivity(false);
        }
    };

    useEffect(() => {
        loadActivity();
        loadSchedule();
        const refreshTimer = window.setInterval(() => {
            loadActivity();
            loadSchedule();
        }, 30_000);

        return () => window.clearInterval(refreshTimer);
    }, []);

    const saveSchedule = async (updates: { enabled?: boolean; runAtTime?: string; timezone?: string }) => {
        try {
            setScheduleSaving(true);
            const payload = await updateBuildbaseSyncScheduleRequest(updates);
            setSchedule(payload?.schedule ?? null);
            showToast('BuildBase schedule updated.', 'success');
        } catch (error: any) {
            showToast(error?.message || 'Failed to update BuildBase schedule', 'error');
        } finally {
            setScheduleSaving(false);
        }
    };

    const loadPreview = async () => {
        try {
            setLoadingPreview(true);
            const payload = await previewBuildbaseInventorySync();
            setPreview(payload);
            const previewRows = payload?.rows ?? [];
            setRows(previewRows);
            setSelectedRowIds(previewRows.map((r: any) => r.rowId));
            loadActivity();
            showToast('Buildbase preview loaded.', 'success');
        } catch (error: any) {
            showToast(error?.message || 'Failed to load preview', 'error');
        } finally {
            setLoadingPreview(false);
        }
    };

    const filteredRows = useMemo(() => {
        const query = search.trim().toLowerCase();
        return rows.filter((row) => {
            if (statusFilter !== 'All' && row?.transaction?.status !== statusFilter) return false;
            if (showOnlyUpdates && !row?.wouldUpdate) return false;
            const listPrice = Number(row?.transaction?.list_price ?? 0);
            if (!includeZeroListPrice && (!Number.isFinite(listPrice) || listPrice <= 0)) return false;
            if (!query) return true;
            const haystack = [
                row?.property?.community,
                row?.property?.address,
                row?.property?.block_lot,
                row?.property?.model,
                row?.property?.building_type,
                row?.property?.property_class,
                row?.property?.garage_type,
                row?.property?.interiors,
                row?.transaction?.status
            ].join(' ').toLowerCase();
            return haystack.includes(query);
        });
    }, [rows, search, statusFilter, showOnlyUpdates, includeZeroListPrice]);

    const selectedRows = useMemo(() => {
        const selectedSet = new Set(selectedRowIds);
        return filteredRows.filter((row) => selectedSet.has(row.rowId));
    }, [filteredRows, selectedRowIds]);

    const selectAllRows = () => {
        setSelectedRowIds(filteredRows.map((row) => row.rowId));
    };

    const clearAllRows = () => {
        setSelectedRowIds([]);
    };

    const setRowField = (rowId: string, section: 'property' | 'transaction', field: string, value: any) => {
        setRows((prev) => prev.map((row) => row.rowId !== rowId ? row : ({
            ...row,
            [section]: {
                ...row[section],
                [field]: value
            }
        })));
    };

    const setRowBool = (rowId: string, section: 'property' | 'transaction', field: string, value: string) => {
        setRowField(rowId, section, field, value === 'true');
    };

    const previewFieldClass = (row: any, section: 'property' | 'transaction', field: string) =>
        row?.differences?.some((difference: any) =>
            difference.section === section && difference.field === field
        )
            ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-200 dark:border-amber-400 dark:bg-amber-950/40 dark:ring-amber-900'
            : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800';

    const toggleRow = (rowId: string) => {
        setSelectedRowIds((prev) => prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId]);
    };

    const toggleSelectAllFiltered = () => {
        const filteredIds = filteredRows.map((r) => r.rowId);
        const allSelected = filteredIds.every((id) => selectedRowIds.includes(id));
        if (allSelected) {
            setSelectedRowIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
        } else {
            setSelectedRowIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
        }
    };

    const applyToDb = async () => {
        try {
            setApplying(true);
            const payload = await applyBuildbaseInventorySync(selectedRows);
            showToast(`Saved ${payload?.summary?.processedRows ?? 0} selected rows to DB.`, 'success');
            await Promise.all([onApplied(), loadActivity()]);
        } catch (error: any) {
            showToast(error?.message || 'Failed to save preview rows', 'error');
        } finally {
            setApplying(false);
        }
    };

    const rollbackLastPush = async () => {
        try {
            setRollingBack(true);
            const payload = await rollbackLatestBuildbaseSync();
            showToast(`Rolled back BuildBase batch ${payload?.batchId ?? ''}.`, 'success');
            await Promise.all([onApplied(), loadActivity()]);
        } catch (error: any) {
            showToast(error?.message || 'Failed to rollback latest push', 'error');
        } finally {
            setRollingBack(false);
        }
    };

    const metrics = preview?.metrics;

    const activityFeed = useMemo(() => {
        const feed: any[] = [];

        (activity?.events ?? []).forEach((event: any) => {
            const eventType = String(event?.event_type ?? '').toLowerCase();
            const eventStatus = String(event?.event_status ?? '').toLowerCase();

            let actionType: 'sync' | 'saved' | 'rolledback' | 'cancelled' | 'activity' = 'activity';
            if (eventType === 'preview' && eventStatus === 'completed') actionType = 'sync';
            else if (eventType === 'apply' && eventStatus === 'completed') actionType = 'saved';
            else if (eventType === 'rollback' && eventStatus === 'completed') actionType = 'rolledback';
            else if (eventStatus === 'failed' || eventStatus === 'cancelled') actionType = 'cancelled';

            const actionLabelMap: Record<string, string> = {
                sync: 'Sync DB',
                saved: 'Saved DB',
                rolledback: 'Rolled Back',
                cancelled: 'Cancelled',
                activity: `${event?.event_type ?? 'Activity'} · ${event?.event_status ?? ''}`.trim()
            };

            feed.push({
                id: `event-${event.event_id}`,
                at: event.created_at,
                userName: event.user_name || 'System',
                userRole: event.user_role || 'Unknown Role',
                userTitle: event.user_title || '',
                source: 'event',
                actionType,
                actionLabel: actionLabelMap[actionType],
                meta: event?.details
            });
        });

        (activity?.batches ?? []).forEach((batch: any) => {
            // Completed applies already appear in buildbase_sync_events. Batches
            // are only used here for legacy rollback entries to avoid showing the
            // same database save twice in the activity timeline.
            if (batch.rolled_back_at) {
                feed.push({
                    id: `batch-rollback-${batch.batch_id}`,
                    at: batch.rolled_back_at,
                    userName: batch.applied_by_name || 'Unknown',
                    userRole: batch.applied_by_role || 'Unknown Role',
                    userTitle: batch.applied_by_title || '',
                    source: 'batch',
                    actionType: 'rolledback',
                    actionLabel: 'Rolled Back',
                    meta: {
                        ...batch?.summary,
                        batchId: batch.batch_id
                    }
                });
            }
        });

        const scheduledDailyActions = new Set<string>();
        return feed
            .filter((entry) => entry.at)
            .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
            .filter((entry) => {
                const isCompletedScheduledAction =
                    entry.userName === 'system@scheduled.buildbase' &&
                    (entry.actionType === 'sync' || entry.actionType === 'saved');
                if (!isCompletedScheduledAction) return true;

                const day = new Date(entry.at).toLocaleDateString('en-CA', {
                    timeZone: schedule?.timezone || 'America/Edmonton'
                });
                const dailyActionKey = `${entry.actionType}-${day}`;
                if (scheduledDailyActions.has(dailyActionKey)) return false;
                scheduledDailyActions.add(dailyActionKey);
                return true;
            });
    }, [activity, schedule?.timezone]);


    return (
        <div className="space-y-6 relative">
            {(loadingPreview || applying || rollingBack) && (
                <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl px-8 py-7 shadow-2xl text-center">
                        <div className="mx-auto w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                        <p className="mt-4 font-bold text-slate-900 dark:text-white">{loadingPreview ? 'Fetching latest BuildBase inventory preview...' : applying ? 'Saving selected rows to database...' : 'Rolling back last BuildBase push...'}</p>
                        <p className="text-sm mt-1 text-slate-600 dark:text-slate-300">Please wait, this may take a moment.</p>
                    </div>
                </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Buildbase API Sync Center</h3>
                        <p className="text-sm text-slate-700 dark:text-slate-300">Preview first, edit any field, select rows, then push to DB. Rollback is available for the latest push.</p>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                        <button onClick={loadPreview} disabled={loadingPreview} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold disabled:opacity-60 transition-colors">{loadingPreview ? 'Fetching Preview...' : 'Sync Buildbase Inventory'}</button>
                        <button onClick={applyToDb} disabled={applying || selectedRows.length === 0} className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold disabled:opacity-60 transition-colors">{applying ? 'Saving...' : `Save Selected (${selectedRows.length})`}</button>
                        <button onClick={rollbackLastPush} disabled={rollingBack} className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold disabled:opacity-60 transition-colors">{rollingBack ? 'Recalling...' : 'Recall Last Push'}</button>
                    </div>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="p-5">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              {/* Primary Toggle Section */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={Boolean(schedule?.enabled)}
                  onChange={(e) => saveSchedule({ enabled: e.target.checked })}
                  disabled={scheduleSaving}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Daily Auto Sync</p>
                  <p className="text-xs text-slate-500">Automatically synchronize your data every 24 hours.</p>
                </div>
              </div>

              {/* Configuration Section */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Run Time</label>
                  <input
                    type="time"
                    value={schedule?.runAtTime ?? '02:00'}
                    onChange={(e) => saveSchedule({ runAtTime: e.target.value })}
                    disabled={scheduleSaving || !schedule?.enabled}
                    className="block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm transition-colors focus:border-black focus:outline-none focus:ring-1 focus:ring-black disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-white dark:focus:ring-white"                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Timezone</label>
                  <input
                    type="text"
                    value={schedule?.timezone ?? 'America/Edmonton'}
                    onBlur={(e) => {
                      const nextValue = e.target.value.trim();
                      if (nextValue && nextValue !== schedule?.timezone) {
                        saveSchedule({ timezone: nextValue });
                      }
                    }}
                    disabled={scheduleSaving || !schedule?.enabled}
                    className="block min-w-[200px] rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-800 dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Status Footer */}
          <div className="bg-slate-50 px-5 py-2.5 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <div className={`h-1.5 w-1.5 rounded-full ${schedule?.lastStatus === 'Completed' ? 'bg-emerald-500' : schedule?.lastStatus === 'Failed' ? 'bg-red-500' : 'bg-slate-300'}`} />
              <span>Last Run:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {schedule?.lastRunAt ? new Date(schedule.lastRunAt).toLocaleString() : 'Never'}
              </span>
              {schedule?.lastStatus && (
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold dark:bg-slate-800">
                  {schedule.lastStatus.toUpperCase()}
                </span>
              )}
            </div>
          </div>
        </div>

            {preview && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4"><p className="text-xs text-slate-600 dark:text-slate-400">Last Preview</p><p className="text-sm font-bold text-slate-900 dark:text-white">{new Date(preview.fetchedAt).toLocaleString()}</p></div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4"><p className="text-xs text-slate-600 dark:text-slate-400">Total Fetched</p><p className="text-2xl font-bold text-slate-900 dark:text-white">{metrics?.totalFetched ?? 0}</p></div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4"><p className="text-xs text-slate-600 dark:text-slate-400">New Properties</p><p className="text-2xl font-bold text-emerald-600">{metrics?.newProperties ?? 0}</p></div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4"><p className="text-xs text-slate-600 dark:text-slate-400">Will Update</p><p className="text-2xl font-bold text-amber-600">{metrics?.updates ?? 0}</p></div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4"><p className="text-xs text-slate-600 dark:text-slate-400">Unchanged</p><p className="text-2xl font-bold text-slate-500">{metrics?.unchanged ?? 0}</p></div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4"><p className="text-xs text-slate-600 dark:text-slate-400">Selected for Save</p><p className="text-2xl font-bold text-indigo-600">{selectedRows.length}</p></div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm">
                        <div className="flex flex-wrap gap-2 items-center">
                            <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search by community, address, model, class, interiors..." className="flex-1 min-w-[260px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100" />
                            <select value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100">
                                <option>All</option>
                                <option>Active</option><option>Pending</option>
                            </select>
                            <label className="text-xs text-slate-800 dark:text-slate-200 flex items-center gap-2"><input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" checked={showOnlyUpdates} onChange={(e)=>setShowOnlyUpdates(e.target.checked)} />Show only matching existing records</label>
                            <label className="text-xs text-slate-800 dark:text-slate-200 flex items-center gap-2"><input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" checked={includeZeroListPrice} onChange={(e)=>setIncludeZeroListPrice(e.target.checked)} />Include properties with 0 list price</label>
                            <button onClick={toggleSelectAllFiltered} className="text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold">Toggle Visible</button>
                            <button onClick={selectAllRows} className="text-xs px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-200 font-semibold">Select All</button>
                            <button onClick={clearAllRows} className="text-xs px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-700 bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-200 font-semibold">Clear Selection</button>
                            <span className="text-xs text-slate-700 dark:text-slate-300">Showing {filteredRows.length} rows</span>
                                                    </div>

                        <div className="overflow-auto max-h-[60vh] border border-slate-200 dark:border-slate-700 rounded-xl">
                            <table className="min-w-[2350px] w-full text-xs text-slate-900 dark:text-slate-100">
                                <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0">
                                    <tr>
                                        <th className="p-2 text-left">Select</th><th className="p-2 text-left">Match</th><th className="p-2 text-left">Changed Fields</th><th className="p-2 text-left">Community</th><th className="p-2 text-left">Address</th><th className="p-2 text-left">BlockLot</th><th className="p-2 text-left">Model</th><th className="p-2 text-left">Property Class</th><th className="p-2 text-left">Building Type</th><th className="p-2 text-left">Garage Type</th><th className="p-2 text-left">Interiors</th><th className="p-2 text-left">Beds</th><th className="p-2 text-left">Baths</th><th className="p-2 text-left">Size</th><th className="p-2 text-left">Possession</th><th className="p-2 text-left">Zero Lot Line</th><th className="p-2 text-left">Status</th><th className="p-2 text-left">List Price</th><th className="p-2 text-left">Existing Tx Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredRows.map((row) => {
                                        const isSelected = selectedRowIds.includes(row.rowId);
                                        return (
                                        <tr key={row.rowId} className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                                            <td className="p-2"><input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" checked={isSelected} onChange={() => toggleRow(row.rowId)} /></td>
                                            <td className="p-2 font-semibold">{row.previewAction ?? (row.wouldUpdate ? 'Update' : 'New')}</td>
                                            <td className="p-2 min-w-[220px]"><div className="flex flex-wrap gap-1">{(row.differences ?? []).map((difference: any) => <span key={`${difference.section}-${difference.field}`} title={`${difference.existingValue ?? '—'} → ${difference.newValue ?? '—'}`} className="rounded-md bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">{difference.label}</span>)}</div></td>
                                            <td className="p-2"><input value={row.property.community ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'community', e.target.value)} className="w-full px-2 py-1 border rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"/></td>
                                            <td className="p-2"><input value={row.property.address ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'address', e.target.value)} className={`w-full px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'address')}`}/></td>
                                            <td className="p-2"><input value={row.property.block_lot ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'block_lot', e.target.value)} className="w-full px-2 py-1 border rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"/></td>
                                            <td className="p-2"><input value={row.property.model ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'model', e.target.value)} className={`w-full px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'model')}`}/></td>
                                            <td className="p-2"><input value={row.property.property_class ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'property_class', e.target.value)} className={`w-full px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'property_class')}`}/></td>
                                            <td className="p-2"><input value={row.property.building_type ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'building_type', e.target.value)} className={`w-full px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'building_type')}`}/></td>
                                            <td className="p-2"><input value={row.property.garage_type ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'garage_type', e.target.value)} className={`w-full px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'garage_type')}`}/></td>
                                            <td className="p-2"><input value={row.property.interiors ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'interiors', e.target.value)} className={`w-40 px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'interiors')}`}/></td>
                                            <td className="p-2"><input type="number" value={row.property.beds ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'beds', e.target.value === '' ? null : Number(e.target.value))} className={`w-24 px-2 py-1 border rounded ${previewFieldClass(row, 'property', 'beds')}`}/></td>
                                            <td className="p-2"><input type="number" step="0.5" value={row.property.baths ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'baths', e.target.value === '' ? null : Number(e.target.value))} className="w-24 px-2 py-1 border rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"/></td>
                                            <td className="p-2"><input type="number" value={row.property.size ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'size', e.target.value === '' ? null : Number(e.target.value))} className="w-24 px-2 py-1 border rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"/></td>
                                            <td className="p-2"><input value={row.property.possession ?? ''} onChange={(e)=>setRowField(row.rowId, 'property', 'possession', e.target.value)} className="w-full px-2 py-1 border rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"/></td>
                                            <td className="p-2"><select value={String(row.property.zero_lot_line ?? false)} onChange={(e)=>setRowBool(row.rowId, 'property', 'zero_lot_line', e.target.value)} className="w-28 px-2 py-1 border rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"><option value="true">true</option><option value="false">false</option></select></td>
                                            <td className="p-2"><select value={row.transaction.status} onChange={(e)=>setRowField(row.rowId, 'transaction', 'status', e.target.value)} className={`w-28 px-2 py-1 border rounded ${previewFieldClass(row, 'transaction', 'status')}`}><option>Active</option><option>Pending</option></select></td>
                                            <td className="p-2"><input type="number" value={row.transaction.list_price ?? ''} onChange={(e)=>setRowField(row.rowId, 'transaction', 'list_price', e.target.value === '' ? null : Number(e.target.value))} className={`w-32 px-2 py-1 border rounded ${previewFieldClass(row, 'transaction', 'list_price')}`}/></td>
                                            <td className="p-2">{row.existingLastStatus ?? '-'}</td>
                                        </tr>
                                    )})}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            <SectionCard
  title="API Activity Timeline"
  description="All available sync, save, rollback and cancellation activity. Scroll to browse the full retained timeline."
  /* Optional: If SectionCard has an action prop, put the button there to save even more space */
>
  {/* Positioned absolute or flex-end with negative margin to sit closer to the header */}
  <div className="flex justify-end mb-2 -mt-10">
    <button
      onClick={loadActivity}
      disabled={loadingActivity}
      className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-300 bg-white text-black hover:bg-slate-50 transition-all disabled:opacity-30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
    >
      {loadingActivity ? 'Refreshing...' : 'Refresh Logs'}
    </button>
  </div>

  <div className="mb-4 grid gap-3 sm:grid-cols-2">
    <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800"><strong>Last sync attempt</strong><p className="mt-1">{activity.lastSync ? `${new Date(activity.lastSync.created_at).toLocaleString()} · ${activity.lastSync.event_status}` : 'No sync recorded'}</p></div>
    <div className="rounded-xl bg-emerald-50 p-4 text-sm dark:bg-emerald-950"><strong>Last successful sync</strong><p className="mt-1">{activity.lastSuccessfulSync ? new Date(activity.lastSuccessfulSync.created_at).toLocaleString() : 'No successful sync recorded'}</p></div>
  </div>
  <p className="mb-3 text-xs text-slate-500">All available history · {activityFeed.length} entries. History is preserved going forward.</p>
  {visibleActivity < activityFeed.length && <button type="button" onClick={() => setVisibleActivity(count => count + 50)} className="mb-3 rounded-lg border border-emerald-600 px-4 py-2 text-sm font-bold text-emerald-700">Show more history ({Math.min(visibleActivity, activityFeed.length)} of {activityFeed.length})</button>}
  {activityFeed.length === 0 ? (
    <div className="py-12 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl text-sm font-medium text-slate-400">
      No activity history found.
    </div>
  ) : (
    <div className="overflow-x-auto -mx-2 mt-2">
      {/* max-h-[320px] targets ~5 rows specifically */}
      <div className="max-h-[320px] overflow-y-auto px-2 scrollbar-thin">
        <table className="min-w-full text-left border-separate border-spacing-0">
          <thead>
            <tr className="text-[10px] uppercase tracking-widest text-black dark:text-white font-black">
              {/* Added border-t to the sticky header to clearly define the start of the scroll area */}
              <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-3 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Action</th>
              <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-3 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">User</th>
              <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-3 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Role / Title</th>
              <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-3 text-right whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
            {activityFeed.slice(0, visibleActivity).map((item) => {
              const statusClasses = {
                saved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:ring-emerald-800/50',
                sync: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:ring-blue-800/50',
                rolledback: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:ring-amber-800/50',
                cancelled: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:ring-rose-800/50',
              }[item.actionType] || 'bg-slate-50 text-slate-700 ring-1 ring-slate-200';

              return (
                <tr key={item.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${statusClasses}`}>
                      {item.actionLabel}
                    </span>
                    {item.meta && <details className="mt-2 text-xs"><summary className="cursor-pointer text-slate-500">View details</summary><pre className="mt-2 max-h-48 max-w-sm overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 dark:bg-slate-800">{JSON.stringify(item.meta, null, 2)}</pre></details>}
                  </td>
                  <td className="px-4 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
                    {item.userName}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-xs text-slate-500 font-medium">{item.userRole}</p>
                    {item.userTitle && <p className="text-[9px] text-slate-400 uppercase tracking-tight">{item.userTitle}</p>}
                  </td>
                  <td className="px-4 py-3.5 text-right text-sm font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                    {new Date(item.at).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                        year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  )}
</SectionCard>
            </div>
        );
    };


const isNheQuickPossession = (possession: unknown, referenceDate: Date) => {
    if (typeof possession !== 'string' || !possession.trim()) return false;
    const value = possession.trim();
    const normalized = value.toLowerCase();
    if (/\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|ready\s+now)\b/.test(normalized)) return true;

    const relative = normalized.match(/(?:<|less than|under|within)?\s*(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(day|days|wk|wks|week|weeks|mo|mos|month|months)\b/);
    if (relative) {
        const amount = Number(relative[2] || relative[1]);
        const unit = relative[3];
        const days = unit.startsWith('d') ? amount : unit.startsWith('w') ? amount * 7 : amount * 30;
        return days <= 90;
    }

    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.getTime() <= referenceDate.getTime() + 90 * 24 * 60 * 60 * 1000;
};

const NheApiView = ({ showToast }: { showToast: (message: string, type: 'success' | 'error') => void }) => {
    const [activity, setActivity] = useState<NheApiActivity | null>(null);
    const [loading, setLoading] = useState(true);
    const [previewing, setPreviewing] = useState(false);
    const [testPreview, setTestPreview] = useState<{ generatedAt: string; count: number; data: Record<string, any>[] } | null>(null);
    const [search, setSearch] = useState('');
    const [communityFilters, setCommunityFilters] = useState<string[]>([]);
    const [possessionFilters, setPossessionFilters] = useState<string[]>([]);
    const [statusFilters, setStatusFilters] = useState<string[]>([]);
    const [builderFilters, setBuilderFilters] = useState<string[]>([]);

    const loadActivity = async () => {
        setLoading(true);
        try {
            setActivity(await fetchNheApiActivity());
        } catch (error: any) {
            showToast(error?.message || 'Failed to load NHE API activity', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { void loadActivity(); }, []);

    const runTestPreview = async () => {
        setPreviewing(true);
        try {
            const result = await previewNheApiInventory();
            setTestPreview(result);
            showToast(`Preview generated with ${result.count} units`, 'success');
        } catch (error: any) {
            showToast(error?.message || 'Failed to preview NHE API response', 'error');
        } finally {
            setPreviewing(false);
        }
    };

    const snapshot = activity?.lastResponse;
    const previewDateValue = testPreview?.generatedAt || snapshot?.requestedAt;
    const snapshotDate = previewDateValue ? new Date(previewDateValue) : new Date();
    const preview = testPreview?.data ?? (Array.isArray(snapshot?.data) ? snapshot.data : []);
    const isPromotionalItem = (item: Record<string, any>) => typeof item.isPromotional === 'boolean' ? item.isPromotional : Number(item.promotion_price_delta) < 0;
    const isQuickPossessionItem = (item: Record<string, any>) => {
        if (typeof item.isQuickPossesion === 'boolean') return item.isQuickPossesion;
        const isRohit = String(item.property_builder ?? '').trim().toLowerCase().includes('rohit');
        if (isRohit) return isNheQuickPossession(item.possession, snapshotDate);

        const possession = String(item.possession ?? '').trim();
        if (!possession) return false;
        if (/\b(ready(?:\s+(?:for|to))?\s+possession|possession\s+ready|immediate(?:ly)?|available\s+now|move[- ]?in ready|ready\s+now)\b/i.test(possession)) return true;
        const relativeDays = possession.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*days?\b/i);
        if (relativeDays) return Number(relativeDays[2] || relativeDays[1]) <= 90;
        const date = new Date(possession);
        return !Number.isNaN(date.getTime()) && date.getTime() <= snapshotDate.getTime() + 90 * 24 * 60 * 60 * 1000;
    };
    const activeCount = preview.filter(item => String(item.status).trim().toLowerCase() === 'active').length;
    const pendingCount = preview.filter(item => String(item.status).trim().toLowerCase() === 'pending').length;
    const uniqueValues = (field: string): string[] => Array.from(new Set<string>(preview.map(item => String(item[field] ?? '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    const communityOptions = uniqueValues('community');
    const possessionOptions = uniqueValues('possession');
    const statusOptions = uniqueValues('status');
    const builderOptions = uniqueValues('property_builder');
    const filteredPreview = useMemo(() => {
        const query = search.trim().toLowerCase();
        return preview.filter(item => {
            if (query && ![item.address, item.block_lot, item.model, item.property_id, item.community, item.property_builder].some(value => String(value ?? '').toLowerCase().includes(query))) return false;
            if (communityFilters.length && !communityFilters.includes(String(item.community ?? '').trim())) return false;
            if (possessionFilters.length && !possessionFilters.includes(String(item.possession ?? '').trim())) return false;
            if (statusFilters.length && !statusFilters.includes(String(item.status ?? '').trim())) return false;
            if (builderFilters.length && !builderFilters.includes(String(item.property_builder ?? '').trim())) return false;
            return true;
        });
    }, [preview, search, communityFilters, possessionFilters, statusFilters, builderFilters]);
    const toggleFilter = (value: string, values: string[], setter: React.Dispatch<React.SetStateAction<string[]>>) => setter(values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
    const filterDropdown = (label: string, options: string[], values: string[], setter: React.Dispatch<React.SetStateAction<string[]>>) => (
        <details className="group relative">
            <summary className="flex min-w-36 cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 shadow-sm transition hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"><span>{label}{values.length ? ` (${values.length})` : ''}</span><ChevronDown size={15} className="text-slate-400 transition group-open:rotate-180" /></summary>
            <div className="absolute left-0 top-full z-30 mt-2 max-h-64 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">{options.map(option => <label key={option} className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"><input type="checkbox" checked={values.includes(option)} onChange={() => toggleFilter(option, values, setter)} className="h-4 w-4 rounded accent-emerald-600"/><span className="truncate">{option}</span></label>)}{!options.length && <p className="px-2 py-3 text-xs text-slate-400">No options</p>}</div>
        </details>
    );
    const money = (value: unknown) => {
        const amount = Number(value);
        return Number.isFinite(amount) ? `$${amount.toLocaleString('en-CA')}` : '—';
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
                <div>
                    <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-600">External inventory feed</p>
                    <h2 className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">NHE Listing Export</h2>
                    <p className="mt-1 text-sm text-slate-500">Preview the Active and Pending property listings shared with NHE, and review each API request.</p>
                    <code className="mt-3 inline-block rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">GET /api/nhe/inventory</code>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => void runTestPreview()} disabled={previewing} className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-700 disabled:opacity-50">
                        {previewing ? 'Running test…' : 'Preview test run'}
                    </button>
                    <button type="button" onClick={() => void loadActivity()} disabled={loading} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-50">
                        {loading ? 'Refreshing…' : 'Refresh activity'}
                    </button>
                </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                    ['Returned units', preview.length, 'text-slate-950 dark:text-white'],
                    ['Active', activeCount, 'text-emerald-600'],
                    ['Pending', pendingCount, 'text-amber-600'],
                    ['Builders', builderOptions.length, 'text-violet-600']
                ].map(([label, value, color]) => (
                    <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
                        <p className={`mt-2 text-3xl font-black ${color}`}>{value}</p>
                    </div>
                ))}
            </div>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-950 dark:text-white">{testPreview ? 'Test-run preview' : 'Latest response preview'}</h3>{testPreview && <span className="rounded-full bg-violet-100 px-2.5 py-1 text-[10px] font-black uppercase text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">Not sent or logged</span>}</div>
                    <p className="mt-1 text-xs text-slate-500">{testPreview ? `${new Date(testPreview.generatedAt).toLocaleString()} · Current live calculation` : snapshot ? `${new Date(snapshot.requestedAt).toLocaleString()} · Call ${snapshot.callId}` : 'No successful API response has been recorded yet.'}</p>
                    {testPreview && <button type="button" onClick={() => setTestPreview(null)} className="mt-2 text-xs font-bold text-violet-600 hover:underline">Return to last actual response</button>}
                    <div className="mt-4 flex flex-col gap-2 xl:flex-row xl:items-center">
                        <div className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search address, model, community, builder…" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></div>
                        <div className="flex flex-wrap gap-2">{filterDropdown('Community', communityOptions, communityFilters, setCommunityFilters)}{filterDropdown('Possession', possessionOptions, possessionFilters, setPossessionFilters)}{filterDropdown('Status', statusOptions, statusFilters, setStatusFilters)}{filterDropdown('Builder', builderOptions, builderFilters, setBuilderFilters)}</div>
                        {(search || communityFilters.length || possessionFilters.length || statusFilters.length || builderFilters.length) && <button type="button" onClick={() => { setSearch(''); setCommunityFilters([]); setPossessionFilters([]); setStatusFilters([]); setBuilderFilters([]); }} className="px-3 py-2 text-xs font-bold text-rose-600 hover:underline">Clear filters</button>}
                    </div>
                    <p className="mt-2 text-[11px] font-semibold text-slate-400">Showing {filteredPreview.length.toLocaleString()} of {preview.length.toLocaleString()} units</p>
                </div>
                <div className="max-h-[34rem] overflow-auto">
                    <table className="min-w-full text-left text-sm">
                        <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-800">
                            <tr><th className="px-4 py-3">Unit</th><th className="px-4 py-3">Builder</th><th className="px-4 py-3">Community</th><th className="px-4 py-3">Possession</th><th className="px-4 py-3">List price</th><th className="px-4 py-3">Promotion delta</th><th className="px-4 py-3">Classification</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredPreview.map(item => {
                                const promotion = isPromotionalItem(item);
                                const quick = isQuickPossessionItem(item);
                                return (
                                    <tr key={String(item.property_id)} className={promotion && quick ? 'bg-violet-50/70 dark:bg-violet-950/20' : promotion ? 'bg-orange-50/60 dark:bg-orange-950/10' : 'bg-sky-50/50 dark:bg-sky-950/10'}>
                                        <td className="px-4 py-3"><p className="font-bold text-slate-900 dark:text-white">{item.address || item.block_lot || 'Unnamed unit'}</p><p className="text-xs text-slate-400">{item.model || item.property_id}</p></td>
                                        <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-200">{item.property_builder || '—'}</td>
                                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.community || '—'}</td>
                                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.possession || '—'}</td>
                                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{money(item.list_price)}</td>
                                        <td className="px-4 py-3 font-bold text-orange-600">{promotion ? money(item.promotion_price_delta) : '—'}</td>
                                        <td className="px-4 py-3"><div className="flex flex-wrap gap-1.5"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${String(item.status).toLowerCase() === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'}`}>{item.status || 'Unknown'}</span>{promotion && <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[10px] font-black uppercase text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">Promotion</span>}{quick && <span className="rounded-full bg-sky-100 px-2.5 py-1 text-[10px] font-black uppercase text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">Quick possession</span>}</div></td>
                                    </tr>
                                );
                            })}
                            {!loading && filteredPreview.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-slate-400">{preview.length ? 'No units match the selected filters.' : 'No response data available.'}</td></tr>}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700"><h3 className="font-bold text-slate-950 dark:text-white">All API calls</h3><p className="mt-1 text-xs text-slate-500">Includes successful, unauthorized, and failed requests. API keys are never stored.</p></div>
                <div className="max-h-96 overflow-auto">
                    <table className="min-w-full text-left text-sm">
                        <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-800"><tr><th className="px-4 py-3">Requested</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Units</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Caller</th><th className="px-4 py-3">Client / error</th></tr></thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {(activity?.logs ?? []).map(log => <tr key={log.callId}><td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">{new Date(log.requestedAt).toLocaleString()}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${log.statusCode === 200 ? 'bg-emerald-100 text-emerald-700' : log.statusCode === 401 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{log.statusCode}</span></td><td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{log.responseCount ?? '—'}</td><td className="px-4 py-3 text-slate-500">{log.durationMs} ms</td><td className="px-4 py-3 font-mono text-xs text-slate-500">{log.callerIp || '—'}</td><td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500" title={log.errorMessage || log.userAgent || ''}>{log.errorMessage || log.userAgent || '—'}</td></tr>)}
                            {!loading && !(activity?.logs?.length) && <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">No API calls recorded yet.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </section>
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
                    <div className="h-32 relative" style={{ backgroundColor: localConfig.secondaryColor }}>
                        <div className="absolute inset-0 opacity-20" style={{ background: `linear-gradient(135deg, ${localConfig.accentColor}, ${localConfig.primaryColor})` }}></div>
                        {(localConfig.agent.companyBanner || localConfig.logoUrl) && (
                            <div className="absolute top-3 left-3 bg-white/80 dark:bg-slate-900/70 backdrop-blur-sm rounded-lg px-2.5 py-1.5 shadow-lg border border-white/40 dark:border-slate-800">
                                <img
                                    src={
                                        localConfig.agent.companyBanner instanceof File
                                            ? URL.createObjectURL(localConfig.agent.companyBanner)
                                            : localConfig.agent.companyBanner || localConfig.logoUrl
                                    }
                                    className="h-5 w-auto object-contain"
                                />
                            </div>
                        )}
                        <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-24 h-24 border-4 border-white dark:border-slate-900 bg-slate-200 overflow-hidden shadow-lg rounded-full"><img src={localConfig.agent.imageUrl} className="w-full h-full object-cover" /></div>
                    </div>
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
        if (field === 'companyBanner') agentUpdate.companyBanner = value;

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

    const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        updateField('companyBanner', file);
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
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Company Banner Logo</label>
                    <div className="flex items-center gap-4">
                        <div className="h-16 w-48 rounded-xl overflow-hidden border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            {profileUser.companyBanner ? (
                                <img
                                  src={
                                    profileUser.companyBanner instanceof File
                                      ? URL.createObjectURL(profileUser.companyBanner)
                                      : profileUser.companyBanner
                                  }
                                  alt="Company banner"
                                  className="w-full h-full object-contain"
                                />
                            ) : (
                                <span className="text-[10px] font-bold uppercase text-slate-400">Upload</span>
                            )}
                        </div>
                        <label className="inline-flex items-center px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold cursor-pointer transition-colors">
                            Change
                            <input type="file" className="hidden" accept="image/*" onChange={handleBannerUpload} />
                        </label>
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
                            <option value="Independent">Independent</option>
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
                                <option value="Builder/Client">Buyer Client</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Professional Role</label>
                            <select value={profileUser.professionalRole || 'Agent'} onChange={e => updateField('professionalRole', e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500">
                                <option value="Agent">Agent</option>
                                <option value="Buyer Client">Buyer Client</option>
                                <option value="Property Builder">Property Builder</option>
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
                <div className="relative h-16 rounded-xl overflow-hidden bg-slate-900 mb-6 border border-slate-100 dark:border-slate-800">
                    <div className="absolute inset-0 bg-brand-gradient opacity-80"></div>
                    {(profileUser.companyBanner || localConfig.logoUrl) && (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <img
                                src={
                                  profileUser.companyBanner instanceof File
                                    ? URL.createObjectURL(profileUser.companyBanner)
                                    : profileUser.companyBanner || localConfig.logoUrl
                                }
                                className="h-6 w-auto object-contain"
                            />
                        </div>
                    )}
                </div>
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

const InquiriesView = ({ showToast }: { showToast: (message: string, type: 'success' | 'error') => void }) => {
    const [inquiries, setInquiries] = useState<InventoryInquiry[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [selected, setSelected] = useState<InventoryInquiry | null>(null);
    const [deletingInquiryId, setDeletingInquiryId] = useState<string | null>(null);

    const loadInquiries = async () => {
        try {
            setLoading(true);
            const result = await fetchInventoryInquiries();
            setInquiries(result.inquiries);
        } catch (error: any) {
            showToast(error?.message || 'Unable to load inquiries', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadInquiries(); }, []);

    const filteredInquiries = useMemo(() => {
        const term = search.trim().toLowerCase();
        return inquiries.filter(inquiry => {
            if (statusFilter !== 'All' && inquiry.emailDeliveryStatus !== statusFilter) return false;
            if (!term) return true;
            return [inquiry.fullName, inquiry.email, inquiry.phone, inquiry.propertyAddress, inquiry.propertyCommunity, inquiry.propertyModel]
                .some(value => String(value ?? '').toLowerCase().includes(term));
        });
    }, [inquiries, search, statusFilter]);

    const statusClasses: Record<InventoryInquiry['emailDeliveryStatus'], string> = {
        Sent: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/25 dark:text-emerald-300',
        Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/25 dark:text-amber-300',
        Failed: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/25 dark:text-red-300',
    };

    const handleDeleteInquiry = async (inquiry: InventoryInquiry) => {
        const confirmed = window.confirm(`Delete the inquiry from ${inquiry.fullName}? This cannot be undone.`);
        if (!confirmed) return;

        try {
            setDeletingInquiryId(inquiry.inquiryId);
            await deleteInventoryInquiry(inquiry.inquiryId);
            setInquiries(current => current.filter(item => item.inquiryId !== inquiry.inquiryId));
            setSelected(current => current?.inquiryId === inquiry.inquiryId ? null : current);
            showToast('Inquiry deleted successfully.', 'success');
        } catch (error: any) {
            showToast(error?.message || 'Unable to delete inquiry', 'error');
        } finally {
            setDeletingInquiryId(null);
        }
    };
    const formatDate = (value: string) => new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
    const formatPrice = (value?: string | number | null) => value ? new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(Number(value)) : '—';

    return (
        <div className="space-y-5 animate-fade-in">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total inquiries</p><p className="mt-2 text-3xl font-bold text-slate-950 dark:text-white">{inquiries.length}</p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Delivered</p><p className="mt-2 text-3xl font-bold text-emerald-600">{inquiries.filter(item => item.emailDeliveryStatus === 'Sent').length}</p></div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Needs attention</p><p className="mt-2 text-3xl font-bold text-red-600">{inquiries.filter(item => item.emailDeliveryStatus === 'Failed').length}</p></div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-700 lg:flex-row lg:items-center lg:justify-between">
                    <div><h2 className="text-xl font-bold text-slate-950 dark:text-white">Inventory inquiries</h2><p className="mt-1 text-sm text-slate-500">Every inquiry submitted from an inventory property.</p></div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative"><svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m21 21-4.35-4.35m2.35-5.65a8 8 0 11-16 0 8 8 0 0116 0z" /></svg><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search inquiries…" className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white sm:w-64" /></div>
                        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"><option>All</option><option>Sent</option><option>Pending</option><option>Failed</option></select>
                        <button onClick={loadInquiries} disabled={loading} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">Refresh</button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full min-w-[980px] text-left">
                        <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-800/60"><tr><th className="px-5 py-3.5">Submitted</th><th className="px-5 py-3.5">Client</th><th className="px-5 py-3.5">Property</th><th className="px-5 py-3.5">Contact preference</th><th className="px-5 py-3.5">Email</th><th className="px-5 py-3.5 text-right">Details</th></tr></thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? <tr><td colSpan={6} className="px-5 py-16 text-center text-sm text-slate-500">Loading inquiries…</td></tr> : filteredInquiries.length === 0 ? <tr><td colSpan={6} className="px-5 py-16 text-center text-sm text-slate-500">No inquiries match your filters.</td></tr> : filteredInquiries.map(inquiry => (
                                <tr key={inquiry.inquiryId} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600 dark:text-slate-300">{formatDate(inquiry.submittedAt)}</td>
                                    <td className="px-5 py-4"><p className="font-bold text-slate-950 dark:text-white">{inquiry.fullName}</p><a href={`mailto:${inquiry.email}`} className="text-xs text-emerald-600 hover:underline">{inquiry.email}</a><p className="text-xs text-slate-500">{inquiry.phone}</p></td>
                                    <td className="px-5 py-4"><p className="max-w-xs truncate font-semibold text-slate-900 dark:text-slate-100">{inquiry.propertyAddress}</p><p className="text-xs text-slate-500">{[inquiry.propertyCommunity, inquiry.propertyModel].filter(Boolean).join(' • ') || '—'} · {formatPrice(inquiry.propertyListPrice)}</p></td>
                                    <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300"><p>{inquiry.preferredContact}</p><p className="text-xs text-slate-500">{inquiry.timeline}</p></td>
                                    <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${statusClasses[inquiry.emailDeliveryStatus]}`}>{inquiry.emailDeliveryStatus}</span></td>
                                    <td className="px-5 py-4 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => setSelected(inquiry)} className="rounded-lg px-3 py-2 text-sm font-bold text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/20">View inquiry</button>
                                            <button onClick={() => handleDeleteInquiry(inquiry)} disabled={deletingInquiryId === inquiry.inquiryId} className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-900/20" title="Delete" aria-label="Delete">{deletingInquiryId === inquiry.inquiryId ? 'Deleting…' : <Trash2 className="h-4 w-4" />}</button>                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {selected && <div className="fixed inset-0 z-[2100] flex justify-end bg-slate-950/60 backdrop-blur-sm" onClick={() => setSelected(null)}><aside className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl dark:bg-slate-900" onClick={event => event.stopPropagation()}><div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-5 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-600">Inquiry details</p><h3 className="mt-1 text-xl font-bold text-slate-950 dark:text-white">{selected.fullName}</h3></div><div className="flex items-center gap-2"><button onClick={() => handleDeleteInquiry(selected)} disabled={deletingInquiryId === selected.inquiryId} className="rounded-xl px-3 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-900/20">{deletingInquiryId === selected.inquiryId ? 'Deleting…' : 'Delete'}</button><button onClick={() => setSelected(null)} aria-label="Close inquiry details" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18 18 6M6 6l12 12" /></svg></button></div></div><div className="space-y-6 p-6"><div className="rounded-2xl bg-slate-50 p-5 dark:bg-slate-800"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Property</p><p className="mt-2 text-lg font-bold text-slate-950 dark:text-white">{selected.propertyAddress}</p><p className="mt-1 text-sm text-slate-500">{[selected.propertyCommunity, selected.propertyModel, selected.propertyBuildingType].filter(Boolean).join(' • ')}</p><p className="mt-3 text-xl font-bold text-emerald-600">{formatPrice(selected.propertyListPrice)}</p></div><div className="grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs font-bold uppercase text-slate-500">Email</p><a href={`mailto:${selected.email}`} className="mt-1 block break-all text-emerald-600 hover:underline">{selected.email}</a></div><div><p className="text-xs font-bold uppercase text-slate-500">Phone</p><a href={`tel:${selected.phone}`} className="mt-1 block text-slate-900 dark:text-white">{selected.phone}</a></div><div><p className="text-xs font-bold uppercase text-slate-500">Preferred contact</p><p className="mt-1 text-slate-900 dark:text-white">{selected.preferredContact}</p></div><div><p className="text-xs font-bold uppercase text-slate-500">Timeline</p><p className="mt-1 text-slate-900 dark:text-white">{selected.timeline}</p></div><div><p className="text-xs font-bold uppercase text-slate-500">Home type</p><p className="mt-1 text-slate-900 dark:text-white">{selected.homeType}</p></div><div><p className="text-xs font-bold uppercase text-slate-500">Submitted</p><p className="mt-1 text-slate-900 dark:text-white">{formatDate(selected.submittedAt)}</p></div></div><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Message</p><p className="mt-2 whitespace-pre-wrap rounded-2xl border border-slate-200 p-5 text-sm leading-7 text-slate-700 dark:border-slate-700 dark:text-slate-200">{selected.message}</p></div>{selected.emailDeliveryStatus === 'Failed' && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300"><p className="font-bold">Email delivery failed</p><p className="mt-1 break-words text-xs">{selected.emailDeliveryError || 'No error details were recorded.'}</p></div>}</div></aside></div>}
        </div>
    );
};

const InquiryEmailSettingsView = ({ showToast }: { showToast: (message: string, type: 'success' | 'error') => void }) => {
    const [settings, setSettings] = useState<InquiryEmailSettings>({ to: [], cc: [], bcc: [] });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchInquiryEmailSettings()
            .then(setSettings)
            .catch((error) => showToast(error.message, 'error'))
            .finally(() => setLoading(false));
    }, []);

    const setRecipients = (field: 'to' | 'cc' | 'bcc', value: string) => {
        setSettings(prev => ({
            ...prev,
            [field]: value.split(/[\n,;]/).map(email => email.trim()).filter(Boolean),
        }));
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            setSaving(true);
            const saved = await updateInquiryEmailSettings(settings);
            setSettings(saved);
            showToast('Inquiry email recipients saved', 'success');
        } catch (error: any) {
            showToast(error?.message || 'Unable to save inquiry email recipients', 'error');
        } finally {
            setSaving(false);
        }
    };

    const sendTest=async()=>{
      setSaving(true);
      try {const saved=await updateInquiryEmailSettings(settings);setSettings(saved);
        const response=await fetch('/api/inquiries/settings/test',{method:'POST',headers:{Authorization:`Bearer ${localStorage.getItem('mozaic_token') || ''}`}});
        const result=await response.json();if(!response.ok)throw new Error(result.error);showToast(result.message,'success');
      }catch(error:any){showToast(error?.message || 'Unable to send test email','error');}finally{setSaving(false);}
    };
    const fields: Array<{ key: 'to' | 'cc' | 'bcc'; label: string; help: string; required?: boolean }> = [
        { key: 'to', label: 'To', help: 'Primary team inboxes that receive every new inquiry.', required: true },
        { key: 'cc', label: 'CC', help: 'Recipients visible to everyone on the internal inquiry email.' },
        { key: 'bcc', label: 'BCC', help: 'Recipients hidden from all other recipients.' },
    ];

    return (
        <form onSubmit={handleSubmit} className="w-full space-y-6 animate-fade-in">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
                <div className="mb-7 flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m-18 8V8a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Inquiry email delivery</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Choose the internal recipients for every inventory inquiry. The client will still receive their separate confirmation email.</p>
                    </div>
                </div>

                {loading ? (
                    <div className="py-12 text-center text-sm text-slate-500">Loading email settings…</div>
                ) : (
                    <div className="grid gap-5 md:grid-cols-3">
                        {fields.map(field => (
                            <div key={field.key}>
                                <label htmlFor={`inquiry-${field.key}`} className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-200">
                                    {field.label}{field.required && <span className="ml-1 text-red-500">*</span>}
                                </label>
                                <textarea
                                    id={`inquiry-${field.key}`}
                                    rows={field.key === 'to' ? 3 : 2}
                                    required={field.required}
                                    value={settings[field.key].join('\n')}
                                    onChange={event => setRecipients(field.key, event.target.value)}
                                    placeholder="email@example.com"
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                                />
                                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{field.help} Enter one address per line, or separate addresses with commas.</p>
                            </div>
                        ))}
                        <div className="flex flex-wrap justify-end gap-3 md:col-span-3 border-t border-slate-200 pt-6 dark:border-slate-700">
                            <button type="button" onClick={sendTest} disabled={saving} className="rounded-xl border border-emerald-700 px-5 py-3 text-sm font-bold text-emerald-800 disabled:opacity-60 dark:border-emerald-400 dark:text-emerald-200">Save & send routing test</button>
                            <button type="submit" disabled={saving} className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">
                                {saving ? 'Saving…' : 'Save email recipients'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </form>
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

    const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        setFormData(prev => ({
          ...prev,
          companyBanner: file,
        }));
      }
    };

    return (
        <div className="max-w-3xl mx-auto h-full overflow-y-auto custom-scrollbar pb-32">
             <div className="mb-8"><h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">My Settings</h3><p className="text-sm text-slate-500">Manage your personal account details.</p></div>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 space-y-8 shadow-sm">
                <div className="flex items-center gap-6 pb-8 border-b border-slate-100 dark:border-slate-800"><div className="relative group w-24 h-24 flex-shrink-0"><label className="block w-full h-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 relative cursor-pointer group hover:border-emerald-500 transition-colors">{formData.profilePhoto ? <img src={formData.profilePhoto} alt="Profile" className="w-full h-full object-cover" /> : <div className="flex flex-col items-center justify-center h-full text-slate-400"><span className="text-[9px] font-bold uppercase">Upload</span></div>}<div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span className="text-white text-xs font-bold">Change</span></div><input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} /></label></div><div><h4 className="font-bold text-slate-900 dark:text-white text-lg">{formData.name}</h4><p className="text-sm text-slate-500">{formData.email}</p><p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1 uppercase tracking-wide">{formData.role}</p></div></div>
                <div className="flex items-center gap-6 pb-8 border-b border-slate-100 dark:border-slate-800">
                    <div className="h-16 w-48 rounded-xl overflow-hidden border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        {formData.companyBanner ? (
                            <img
                              src={
                                formData.companyBanner instanceof File
                                  ? URL.createObjectURL(formData.companyBanner)
                                  : formData.companyBanner
                              }
                              alt="Company banner"
                              className="w-full h-full object-contain"
                            />
                        ) : (
                            <span className="text-[9px] font-bold uppercase text-slate-400">Upload</span>
                        )}
                    </div>
                    <div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-lg">Company Banner Logo</h4>
                        <label className="inline-flex items-center mt-2 px-4 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-bold cursor-pointer transition-colors">
                            Change
                            <input type="file" className="hidden" accept="image/*" onChange={handleBannerUpload} />
                        </label>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="Full Name" value={formData.name} onChange={v => setFormData({...formData, name: v})} /><InputField label="Phone Number" value={formData.phone || ''} onChange={v => setFormData({...formData, phone: v})} /><InputField label="Company" value={formData.company || ''} onChange={v => setFormData({...formData, company: v})} /><div className="opacity-50 pointer-events-none"><InputField label="Email (Username) - Contact Admin to Change" value={formData.email} onChange={() => {}} /></div></div>
                <div className="flex justify-end pt-4"><button onClick={handleSave} className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all">Update Profile</button></div>
            </div>
        </div>
    );
};

// --- Main Component ---

const AdminPanel: React.FC<AdminPanelProps> = ({ user: currentUser, onExit, initialSection, onSectionChange }) => {
    const { config, updateConfig } = useConfig();
    const { users, loading, error, refetch, createUser, updateUser, deleteUser } = useUsers();
    const {
        properties,
        loading: propertiesLoading,
        error: propertiesError,
        refetch: refetchProperties,
        createProperty,
        updateProperty,
        deleteProperty
    } = useProperties(true);
    const {
        transactions,
        loading: transactionsLoading,
        error: transactionsError,
        refetch: refetchTransactions,
        createTransaction,
        updateTransaction,
        deleteTransaction
    } = useTransactions();

    const normalizeIdentifier = (value: unknown) => String(value ?? '').trim().toLowerCase();
    const propertyExists = (propertyId: unknown) => {
        const normalizedPropertyId = normalizeIdentifier(propertyId);
        return Boolean(normalizedPropertyId) && properties.some(property => normalizeIdentifier(property.id) === normalizedPropertyId);
    };

    // Access Control
    const isSuperAdmin = currentUser.role === 'SuperAdmin';
    const overview = useAdminOverview(isSuperAdmin);
    const isClient = currentUser.role === 'Builder/Client';
    const isAgent = currentUser.role === 'Agent';
    const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

    const showToast = (msg: string, type: 'success' | 'error') => {
      setToast({ msg, type });
      setTimeout(() => setToast(null), 3000);
    };

    // Default tab logic
    const defaultTab = isClient ? 'PROFILE' : isAgent ? 'INVITES' : 'DASHBOARD';
    const tabSlugs: Record<Tab, string> = {
        FLOOR_PLANS: 'nhe-floor-plans', DASHBOARD: 'overview', BRANDING: 'visual-style', PROFILE: 'profile', CONTENT: 'site-content', ANNOUNCEMENTS: 'announcements',
        INQUIRIES: 'inquiries', INQUIRY_EMAILS: 'inquiry-emails', ACCESS: 'users-roles', INVITES: 'invite-center', PARTNERS: 'agencies',
        DATA: 'data-manager', MODEL_DEFAULTS: 'floor-plans', BUILDBASE: 'buildbase', NHE_API: 'nhe-api', SCHOOLS: 'community-schools', MY_SETTINGS: 'my-settings'
    };
    const allowedTabs: Tab[] = isSuperAdmin
        ? ['FLOOR_PLANS', 'DASHBOARD', 'BRANDING', 'PROFILE', 'CONTENT', 'ANNOUNCEMENTS', 'INQUIRIES', 'INQUIRY_EMAILS', 'ACCESS', 'INVITES', 'PARTNERS', 'DATA', 'MODEL_DEFAULTS', 'BUILDBASE', 'NHE_API', 'SCHOOLS', 'MY_SETTINGS']
        : isAgent ? ['INVITES', 'PROFILE'] : ['PROFILE'];
    const sectionTab = allowedTabs.find(tab => tabSlugs[tab] === initialSection);
    const [activeTab, setActiveTab] = useState<Tab>(sectionTab || defaultTab);
    useEffect(() => {
        const requestedTab = allowedTabs.find(tab => tabSlugs[tab] === initialSection);
        const resolvedTab = requestedTab || defaultTab;
        setActiveTab(resolvedTab);

        // Give the default section (and invalid/disallowed section fallbacks) a
        // canonical, shareable URL too.
        if (initialSection !== tabSlugs[resolvedTab]) {
            onSectionChange?.(tabSlugs[resolvedTab]);
        }
    }, [initialSection, defaultTab, onSectionChange]);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const handleTabChange = (tab: Tab) => {
        setActiveTab(tab);
        onSectionChange?.(tabSlugs[tab]);
        setIsMobileMenuOpen(false);
    };

    const [localConfig, setLocalConfig] = useState<BrandConfig>(config);

    // Initial Data
    const [partners, setPartners] = useState<Partner[]>([]);
    const [reportDownloadLogs, setReportDownloadLogs] = useState<Record<string, any>[]>([]);
    const [modelDefaults, setModelDefaults] = useState<Record<string, any>[]>([]);
    const [accessRequests, setAccessRequests] = useState<AccessRequestRecord[]>([]);
    const [communitySchools, setCommunitySchools] = useState<Record<string, { jrHighSchools: string[]; srHighSchools: string[] }>>({});
    const [schoolsSearch, setSchoolsSearch] = useState('');
    const [savingCommunity, setSavingCommunity] = useState<string | null>(null);

    // Modal States
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [selectedAccessUser, setSelectedAccessUser] = useState<User | null>(null);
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
                companyBanner: currentUser.companyBanner || config.agent.companyBanner || '',
                licenseNumber: currentUser.licenseNumber || ''
            };

            setLocalConfig(prev => ({
                ...prev,
                agent: userAsAgent
            }));
        }
    }, [currentUser]); // Removed config dependency from here

    const dataLoading = loading || propertiesLoading || transactionsLoading;
    const dataError = error || propertiesError || transactionsError;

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


    const handleSavePartner = async (p: Partner) => {
        const slugBase = slugify(p.companyName ?? '');
        const partnerPayload: Partner = {
            ...p,
            id: p.id || Math.random().toString(36).slice(2),
            slug: p.slug || (slugBase || `partner-${Date.now()}`),
            status: normalizePartnerStatus(p.status)
        };

        try {
            if (editingPartner) {
                const payload = buildAgencyPayload(partnerPayload, false);
                const updated = assertAdminResponse(await updateAdminRow('agencies', partnerPayload.id, payload));
                const normalized = mapAgencyToPartner(updated);
                setPartners(prev => prev.map(partner => partner.id === normalized.id ? normalized : partner));
                showToast('Agency updated successfully', 'success');
            } else {
                const payload = buildAgencyPayload(partnerPayload, true);
                const created = assertAdminResponse(await insertRow('agencies', payload));
                const normalized = mapAgencyToPartner(created);
                setPartners(prev => [normalized, ...prev]);
                showToast('Agency created successfully', 'success');
            }
            setIsPartnerModalOpen(false);
            setEditingPartner(null);
        } catch (err: any) {
            showToast(err?.message || 'Failed to save agency', 'error');
        }
    };

    const handleDeletePartner = async (partner: Partner) => {
        const confirmed = window.confirm(`Delete ${partner.companyName}? This action cannot be undone.`);
        if (!confirmed) return;
        try {
            const response = await deleteAdminRow('agencies', partner.id);
            if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                throw new Error(payload?.error || 'Failed to delete agency');
            }
            setPartners(prev => prev.filter(item => item.id !== partner.id));
            showToast('Agency deleted successfully', 'success');
        } catch (err: any) {
            showToast(err?.message || 'Failed to delete agency', 'error');
        }
    };

    const propertyAnalyticsRows = properties.filter(
        property => property.isOurInventory !== true
    );
    const inventoryStatuses = new Set(['Active', 'Pending']);
    const propertyInventoryRows = properties.filter(
        property =>
            property.isOurInventory === true &&
            inventoryStatuses.has(property.lastTransactionStatus ?? '')
    );

    const dataTables = useMemo<DataTable[]>(() => ([
        {
            id: 'properties-analytics',
            name: 'Properties (Analytics)',
            description: 'Full property analytics dataset from the database.',
            fields: PROPERTY_TABLE_FIELDS,
            rows: propertyAnalyticsRows,
            allowBulkUpload: true
        },
        {
            id: 'properties-inventory',
            name: 'Properties (Inventory)',
            description: 'Inventory-only properties flagged as our inventory.',
            fields: PROPERTY_TABLE_FIELDS,
            rows: propertyInventoryRows,
            allowBulkUpload: true
        },
        {
            id: 'floor-plans',
            name: 'Floor Plans',
            description: 'Floor plan specifications, starting prices, 3D tours, photos, and property defaults by model.',
            fields: FLOOR_PLAN_TABLE_FIELDS,
            rows: modelDefaults,
            allowBulkUpload: false,
            hiddenFromTabs: true
        },
        {
            id: 'transactions',
            name: 'Transactions',
            description: 'Transaction history records tied to individual properties.',
            fields: TRANSACTION_TABLE_FIELDS,
            rows: transactions,
            allowBulkUpload: false,
            hiddenFromTabs: true
        },
        {
            id: 'report-download-logs',
            name: 'PDF Download Logs',
            description: 'Tracks which user downloaded which report, time, and filter/property details.',
            fields: REPORT_DOWNLOAD_LOG_FIELDS,
            rows: reportDownloadLogs,
            allowBulkUpload: false,
            hiddenFromTabs: true
        }
    ]), [modelDefaults, partners, propertyAnalyticsRows, propertyInventoryRows, reportDownloadLogs, transactions, users]);


    const modelDefaultsTables = useMemo<DataTable[]>(() => ([
        {
            id: 'floor-plans',
            name: 'Floor Plans',
            description: 'Manage models, interior design packages, photos, pricing and tours, then sync matching property defaults.',
            fields: FLOOR_PLAN_TABLE_FIELDS,
            rows: modelDefaults,
            allowBulkUpload: true
        }
    ]), [modelDefaults]);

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

    const normalizeBoolean = (value: any) => {
        if (value === true) return true;
        if (value === false) return false;
        const normalized = String(value ?? '').trim().toLowerCase();
        if (normalized === 'true') return true;
        if (normalized === 'false') return false;
        return null;
    };

    const normalizeNumber = (value: any) => {
        if (value === '' || value === undefined || value === null) return null;
        const parsed = Number(value);
        return Number.isNaN(parsed) ? null : parsed;
    };

    const slugify = (value: string) =>
        value
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');

    const mapAgencyToPartner = (agency: Record<string, any>): Partner => {
        const companyName = agency.company_name ?? agency.companyName ?? '';
        const slugBase = slugify(companyName);
        return {
            id: agency.agency_id ?? agency.id ?? Math.random().toString(36).slice(2),
            slug: agency.slug ?? (slugBase || `partner-${Date.now()}`),
            companyName,
            email: agency.email ?? '',
            domain: agency.custom_domain ?? agency.domain ?? '',
            status: normalizePartnerStatus(agency.status),
            website: agency.website ?? '',
            phone: agency.company_phone ?? agency.phone ?? '',
            notes: agency.internal_notes ?? agency.notes ?? ''
        };
    };

    const buildAgencyPayload = (partner: Partner, includeId: boolean) => ({
        ...(includeId ? { agency_id: partner.id } : {}),
        company_name: partner.companyName,
        email: partner.email ?? null,
        website: partner.website ?? null,
        company_phone: partner.phone ?? null,
        custom_domain: partner.domain ?? null,
        status: normalizePartnerStatus(partner.status),
        internal_notes: partner.notes ?? null
    });

    const assertAdminResponse = (response: any) => {
        if (response?.error) {
            throw new Error(response.error);
        }
        return response;
    };

    const loadAgencies = async () => {
        try {
            const data = assertAdminResponse(await fetchTable('agencies'));
            setPartners(data.map(mapAgencyToPartner));
        } catch (err: any) {
            showToast(err?.message || 'Failed to load partner agencies', 'error');
            if (!partners.length) {
                setPartners(INITIAL_PARTNERS);
            }
        }
    };



    const normalizeStoredPhotos = (value: unknown): string[] => {
        if (Array.isArray(value)) {
            return value.map(item => String(item).trim()).filter(Boolean);
        }
        if (typeof value !== 'string' || !value.trim()) return [];
        try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
                return parsed.map(item => String(item).trim()).filter(Boolean);
            }
        } catch {
            // The editor accepts a friendly newline/comma-separated list as well as JSON.
        }
        return [];
    };

    const uploadPendingFloorPlanPhotos = async (row: Record<string, any>) => {
        const upload = async (photos: (string | File)[] = []) => {
            const stored = photos.filter((photo): photo is string => typeof photo === 'string');
            const pending = photos.filter((photo): photo is File => photo instanceof File);
            if (!pending.length) return stored;
            const uploaded = await uploadFloorPlanPhotos(pending);
            return [...stored, ...uploaded.photos];
        };
        const photos = await upload(Array.isArray(row.photos) ? row.photos : []);
        const interiors = [];
        for (const interior of row.interiors || []) {
            interiors.push({ ...interior, photos: await upload(interior.photos) });
        }
        return { ...row, photos, interiors };
    };

    const mapModelDefaultRow = (row: Record<string, any>) => ({
        id: row.floor_plan_id ?? row.id,
        modelType: row.model_type ?? row.modelType ?? '',
        beds: row.beds ?? '',
        baths: row.baths ?? '',
        size: row.size ?? '',
        flooring: row.flooring ?? 'Carpet, Vinyl Plank',
        condoFees: row.condo_fees ?? row.condoFees ?? '',
        garageType: row.garage_type ?? row.garageType ?? '',
        propertyClass: row.property_class ?? row.propertyClass ?? '',
        buildingType: row.building_type ?? row.buildingType ?? '',
        propertyStyle: row.property_style ?? row.propertyStyle ?? '',
        denLevel: row.den_level ?? row.denLevel ?? '',
        sideEntry: row.side_entry === null || row.side_entry === undefined ? (row.sideEntry ?? '') : (row.side_entry ? 'True' : 'False'),
        landscaped: row.landscaped === null || row.landscaped === undefined ? '' : (row.landscaped ? 'True' : 'False'),
        zeroLotLine: row.zero_lot_line === null || row.zero_lot_line === undefined ? '' : (row.zero_lot_line ? 'True' : 'False'),
        basement: row.basement ?? '',
        floorPlanUrl: row.floor_plan_url ?? row.floorPlanUrl ?? '',
        startingPrice: row.starting_price ?? row.startingPrice ?? '',
        tour3dUrl: row.tour_3d_url ?? row.tour3dUrl ?? '',
        photos: normalizeStoredPhotos(row.photo_paths),
        interiors: (Array.isArray(row.interiors) ? row.interiors : []).map((interior: any) => ({ id: interior.id, name: interior.name, photos: normalizeStoredPhotos(interior.photo_paths) }))
    });

    const buildModelDefaultPayload = (row: Record<string, any>) => ({
        model_type: row.modelType ?? '',
        beds: normalizeNumber(row.beds),
        baths: normalizeNumber(row.baths),
        size: normalizeNumber(row.size),
        flooring: row.flooring || 'Carpet, Vinyl Plank',
        condo_fees: normalizeNumber(row.condoFees),
        garage_type: row.garageType || null,
        property_class: row.propertyClass || null,
        building_type: row.buildingType || null,
        property_style: row.propertyStyle || null,
        den_level: nullableSelectValue(row.denLevel),
        side_entry: normalizeBoolean(row.sideEntry),
        landscaped: normalizeBoolean(row.landscaped),
        zero_lot_line: normalizeBoolean(row.zeroLotLine),
        basement: row.basement || null,
        floor_plan_url: row.floorPlanUrl || null,
        starting_price: normalizeNumber(row.startingPrice),
        tour_3d_url: row.tour3dUrl || null,
        photo_paths: JSON.stringify(normalizeStoredPhotos(row.photos)),
        interiors: (row.interiors || []).map((interior: any) => ({ id: interior.id, name: interior.name, photo_paths: normalizeStoredPhotos(interior.photos) }))
    });


    const loadModelDefaults = async () => {
        try {
            const data = assertAdminResponse(await fetchTable('floor_plans'));
            setModelDefaults(Array.isArray(data) ? data.map(mapModelDefaultRow) : []);
        } catch (err: any) {
            showToast(err?.message || 'Failed to load floor plans', 'error');
        }
    };

    const loadReportDownloadLogs = async () => {
        try {
            const data = await fetchReportDownloads();
            const normalized = Array.isArray(data)
                ? data.map((item: any) => ({
                    id: item.log_id,
                    downloadedAt: item.downloaded_at ? new Date(item.downloaded_at).toLocaleString() : '—',
                    userName: item.user_name ?? 'Unknown',
                    userEmail: item.user_email ?? '—',
                    userRole: item.user_role ?? '—',
                    reportType: item.report_type ?? '—',
                    community: item.community ?? '—',
                    fileName: item.file_name ?? '—',
                    propertyCount: item.property_count ?? 0,
                    propertyIds: Array.isArray(item.property_ids) ? item.property_ids.join(', ') : '—',
                    details: item.details ? JSON.stringify(item.details) : '{}'
                }))
                : [];
            setReportDownloadLogs(normalized);
        } catch (err: any) {
            showToast(err?.message || 'Failed to load report download logs', 'error');
        }
    };

    const loadAccessRequests = async () => {
        try {
            const data = await fetchAccessRequests(true);
            setAccessRequests(Array.isArray(data) ? data : []);
        } catch (err: any) {
            showToast(err?.message || 'Failed to load access requests', 'error');
        }
    };
    const ensureSchoolShape = (value?: { jrHighSchools?: string[]; srHighSchools?: string[] }) => ({
        jrHighSchools: Array.isArray(value?.jrHighSchools) ? value!.jrHighSchools : [],
        srHighSchools: Array.isArray(value?.srHighSchools) ? value!.srHighSchools : []
    });

    const allCommunityNames = useMemo(() => {
        const fromConstants = COMMUNITIES.map((community) => community.name);
        const fromProperties = properties.map((property) => String(property.community ?? '').trim()).filter(Boolean);
        return [...new Set([...fromConstants, ...fromProperties])].sort((a, b) => a.localeCompare(b));
    }, [properties]);
    const filteredCommunityEntries = useMemo(
        () =>
            Object.entries(communitySchools).filter(([community]) =>
                community.toLowerCase().includes(schoolsSearch.trim().toLowerCase())
            ),
        [communitySchools, schoolsSearch]
    );
    const clusteredCommunityEntries = useMemo(() => {
        const grouped = new Map<string, Array<[string, { jrHighSchools: string[]; srHighSchools: string[] }]>>();
        for (const [community, schoolSet] of filteredCommunityEntries) {
            const communityId = resolveCommunityIdByName(community) ?? '';
            const clusterName = getCommunityClusterName(communityId);
            if (!grouped.has(clusterName)) grouped.set(clusterName, []);
            grouped.get(clusterName)!.push([community, schoolSet]);
        }
        return Array.from(grouped.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    }, [filteredCommunityEntries]);

    const loadCommunitySchools = async () => {
        try {
            const payload = await fetchCommunitySchools();
            const grouped: Record<string, { jrHighSchools: string[]; srHighSchools: string[] }> = {};
            for (const row of payload?.rows ?? []) {
                const community = String(row.community ?? '').trim();
                if (!community) continue;
                grouped[community] = grouped[community] ?? { jrHighSchools: [], srHighSchools: [] };
                if (row.school_type === 'jr_high') grouped[community].jrHighSchools.push(row.school_name);
                if (row.school_type === 'sr_high') grouped[community].srHighSchools.push(row.school_name);
            }
            setCommunitySchools((prev) => {
                const merged: Record<string, { jrHighSchools: string[]; srHighSchools: string[] }> = {};
                for (const community of allCommunityNames) {
                    merged[community] = ensureSchoolShape(grouped[community] ?? prev[community]);
                }
                for (const [community, values] of Object.entries(grouped)) {
                    if (!merged[community]) merged[community] = ensureSchoolShape(values);
                }
                return merged;
            });
        } catch (err: any) {
            showToast(err?.message || 'Failed to load community schools', 'error');
        }
    };

    useEffect(() => {
        if (!isSuperAdmin) return;
        loadAgencies();
        loadReportDownloadLogs();
        loadAccessRequests();
        loadCommunitySchools();
        loadModelDefaults();
    }, [isSuperAdmin, allCommunityNames]);

    const handleApproveAccessRequest = async (id: string) => {
        try {
            await approveAccessRequest(id);
            showToast('Access request approved and user profile created', 'success');
            await Promise.all([loadAccessRequests(), refetch(), loadAgencies()]);
        } catch (err: any) {
            showToast(err?.message || 'Failed to approve access request', 'error');
        }
    };

    const handleRejectAccessRequest = async (id: string) => {
        try {
            await rejectAccessRequest(id);
            showToast('Access request rejected', 'success');
            await loadAccessRequests();
        } catch (err: any) {
            showToast(err?.message || 'Failed to reject access request', 'error');
        }
    };

    const handleAccessUserDelete = async (user: User) => {
        const confirmed = window.confirm(`Delete ${user.name}? This action cannot be undone.`);
        if (!confirmed) return;
        try {
            await deleteUser(user.id);
            showToast('User deleted successfully', 'success');
            if (selectedAccessUser?.id === user.id) {
                setSelectedAccessUser(null);
            }
            await refetch();
        } catch (err: any) {
            showToast(err?.message || 'Failed to delete user', 'error');
        }
    };

    const isPropertiesTable = (tableId: string) => tableId.startsWith('properties');

    const buildPropertyPayload = (row: Record<string, any>, tableId?: string) => {
        const normalizedInventory = normalizeBoolean(row.isOurInventory);
        return {
            propertyId: row.id ? String(row.id).trim() : undefined,
            community: row.community ?? '',
            address: row.address ?? '',
            propertyBuilder: row.propertyBuilder ?? '',
            yearBuilt: normalizeNumber(row.yearBuilt),
            propertyClass: row.propertyClass ?? '',
            buildingType: row.buildingType ?? '',
            propertyStyle: row.propertyStyle ?? '',
            model: row.model ?? '',
            blockLot: row.blockLot ?? '',
            legalPlan: row.legalPlan ?? '',
            occupancy: row.occupancy ?? '',
            condoFees: normalizeNumber(row.condoFees),
            cDom: normalizeNumber(row.cDom),
            dom: normalizeNumber(row.dom),
            flooring: row.flooring ?? '',
            interiors: row.interiors ?? '',
            appliancesIncluded: normalizeBoolean(row.appliancesIncluded),
            jrHighSchool: row.jrHighSchool ?? '',
            srHighSchool: row.srHighSchool ?? '',
            garageType: row.garageType ?? '',
            beds: normalizeNumber(row.beds),
            baths: normalizeNumber(row.baths),
            size: normalizeNumber(row.size),
            floors: normalizeNumber(row.floors),
            basement: row.basement ?? '',
            basementDevelopment: row.basementDevelopment ?? '',
            separateEntrance: normalizeBoolean(row.separateEntrance),
            possession: row.possession ?? '',
            landscaped: row.landscaped ?? '',
            denLevel: row.denLevel ?? '',
            zeroLotLine: normalizeBoolean(row.zeroLotLine),
            floorPlanUrl: row.floorPlanUrl ?? '',
            isOurInventory:
                tableId === 'properties-inventory'
                    ? true
                    : tableId === 'properties-analytics'
                        ? false
                        : normalizedInventory,
            addedDate: row.addedDate ?? null
        };
    };

    const handleDataCreate = async (tableId: string, row: Record<string, any>) => {
        if (tableId === 'report-download-logs') {
            throw new Error('PDF download logs are read-only.');
        }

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
            const slugBase = slugify(String(row.companyName ?? ''));
            const newPartner: Partner = {
                id: row.id ?? Math.random().toString(36).slice(2),
                slug: row.slug ?? (slugBase || `partner-${Date.now()}`),
                companyName: row.companyName ?? '',
                email: row.email ?? '',
                domain: row.domain ?? '',
                status: normalizePartnerStatus(row.status),
                website: row.website ?? '',
                phone: row.phone ?? '',
                description: row.description ?? '',
                notes: row.notes ?? ''
            };
            const payload = buildAgencyPayload(newPartner, true);
            const created = assertAdminResponse(await insertRow('agencies', payload));
            const normalized = mapAgencyToPartner(created);
            setPartners(prev => [normalized, ...prev]);
            return;
        }

        if (isPropertiesTable(tableId)) {
            await createProperty(buildPropertyPayload(row, tableId));
            return;
        }

        if (tableId === 'floor-plans') {
            const rowWithPhotos = await uploadPendingFloorPlanPhotos(row);
            const created = assertAdminResponse(await insertRow('floor_plans', buildModelDefaultPayload(rowWithPhotos)));
            const normalized = mapModelDefaultRow(created);
            setModelDefaults(prev => [normalized, ...prev]);
            return;
        }

        if (tableId === 'transactions') {
            if (!row.propertyId) {
                throw new Error('Property ID is required for transactions.');
            }
            if (!propertyExists(row.propertyId)) {
                throw new Error('Property ID does not exist.');
            }
            await createTransaction({
                transactionId: row.id ?? undefined,
                propertyId: row.propertyId,
                status: normalizeTransactionStatus(row.status),
                dom: normalizeNumber(row.dom),
                mlsNumber: row.mlsNumber ?? '',
                mlsSource: row.mlsSource ?? '',
                listPrice: normalizeNumber(row.listPrice),
                soldPrice: normalizeNumber(row.soldPrice),
                soldDate: row.soldDate ?? null
            });
            await refetchProperties();
        }
    };

    const handleDataUpdate = async (tableId: string, row: Record<string, any>) => {
        if (tableId === 'report-download-logs') {
            throw new Error('PDF download logs are read-only.');
        }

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
            const existing = partners.find(partner => partner.id === row.id);
            if (!existing) throw new Error('Agency not found');
            const updatedPartner: Partner = {
                ...existing,
                ...row,
                status: normalizePartnerStatus(row.status ?? existing.status)
            };
            const payload = buildAgencyPayload(updatedPartner, false);
            const updated = assertAdminResponse(await updateAdminRow('agencies', updatedPartner.id, payload));
            const normalized = mapAgencyToPartner(updated);
            setPartners(prev =>
                prev.map(partner =>
                    partner.id === normalized.id ? normalized : partner
                )
            );
            return;
        }

        if (isPropertiesTable(tableId)) {
            await updateProperty(row.id, buildPropertyPayload(row, tableId));
            return;
        }

        if (tableId === 'floor-plans') {
            const rowWithPhotos = await uploadPendingFloorPlanPhotos(row);
            const updated = assertAdminResponse(await updateAdminRow('floor_plans', row.id, buildModelDefaultPayload(rowWithPhotos)));
            const normalized = mapModelDefaultRow(updated);
            setModelDefaults(prev => prev.map(item => item.id === normalized.id ? normalized : item));
            return;
        }

        if (tableId === 'transactions') {
            if (!row.propertyId) {
                throw new Error('Property ID is required for transactions.');
            }
            if (!propertyExists(row.propertyId)) {
                throw new Error('Property ID does not exist.');
            }
            await updateTransaction(row.id, {
                propertyId: row.propertyId,
                status: normalizeTransactionStatus(row.status),
                dom: normalizeNumber(row.dom),
                mlsNumber: row.mlsNumber ?? '',
                mlsSource: row.mlsSource ?? '',
                listPrice: normalizeNumber(row.listPrice),
                soldPrice: normalizeNumber(row.soldPrice),
                soldDate: row.soldDate ?? null
            });
            await refetchProperties();
        }
    };

    const handleDataDelete = async (tableId: string, row: Record<string, any>) => {
        if (tableId === 'report-download-logs') {
            throw new Error('PDF download logs are read-only.');
        }

        if (tableId === 'users') {
            if (!row.id) throw new Error('Missing user id');
            await deleteUser(row.id);
            return;
        }

        if (tableId === 'partners') {
            if (!row.id) throw new Error('Missing agency id');
            const response = await deleteAdminRow('agencies', row.id);
            if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                throw new Error(payload?.error || 'Failed to delete agency');
            }
            setPartners(prev => prev.filter(partner => partner.id !== row.id));
            return;
        }

        if (tableId === 'floor-plans') {
            if (!row.id) throw new Error('Missing floor plan id');
            const response = await deleteAdminRow('floor_plans', row.id);
            if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                throw new Error(payload?.error || 'Failed to delete floor plan');
            }
            setModelDefaults(prev => prev.filter(item => item.id !== row.id));
            return;
        }

        if (isPropertiesTable(tableId)) {
            await deleteProperty(row.id);
            await refetchTransactions();
            return;
        }

        if (tableId === 'transactions') {
            await deleteTransaction(row.id);
            await refetchProperties();
        }
    };

    const processInBatches = async <T,>(
        items: T[],
        batchSize: number,
        handler: (item: T) => Promise<void>
    ) => {
        let addedCount = 0;
        let skippedCount = 0;
        for (let i = 0; i < items.length; i += batchSize) {
            const chunk = items.slice(i, i + batchSize);
            const results = await Promise.allSettled(chunk.map(item => handler(item)));
            results.forEach(result => {
                if (result.status === 'fulfilled') {
                    addedCount += 1;
                } else {
                    skippedCount += 1;
                }
            });
        }
        return { addedCount, skippedCount };
    };


    const handleBulkUpload = async (tableId: string, rows: Record<string, any>[]) => {
        if (tableId === 'report-download-logs') {
            throw new Error('PDF download logs are read-only.');
        }

        let added = 0;
        let skipped = 0;

        if (tableId === 'users') {
            const results = await processInBatches(
                rows.filter(row => row.email && row.name),
                10,
                async row => {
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
                        notes: row.notes ?? '',
                        profilePhoto: row.profilePhoto ?? ''
                    };
                    await createUser(payload);
                }
            );
            added += results.addedCount;
            skipped += results.skippedCount + rows.filter(row => !row.email || !row.name).length;
        }

        if (tableId === 'partners') {
            const results = await processInBatches(
                rows.filter(row => row.companyName && row.email),
                10,
                async row => {
                    const slugBase = slugify(String(row.companyName ?? ''));
                    const newPartner: Partner = {
                        id: row.id ?? Math.random().toString(36).slice(2),
                        slug: row.slug ?? (slugBase || `partner-${Date.now()}`),
                        companyName: row.companyName,
                        email: row.email,
                        domain: row.domain ?? '',
                        status: normalizePartnerStatus(row.status),
                        website: row.website ?? '',
                        phone: row.phone ?? '',
                        description: row.description ?? '',
                        notes: row.notes ?? ''
                    };
                    const payload = buildAgencyPayload(newPartner, true);
                    const created = assertAdminResponse(await insertRow('agencies', payload));
                    setPartners(prev => [mapAgencyToPartner(created), ...prev]);
                }
            );
            added += results.addedCount;
            skipped += results.skippedCount + rows.filter(row => !row.companyName || !row.email).length;
        }

        if (tableId === 'properties-analytics' || tableId === 'properties-inventory') {
            const validRows = rows.filter(row => row.community && row.blockLot);
            const uploadedAt = new Date().toISOString();
            const isInventoryUpload = tableId === 'properties-inventory';
            const chunkSize = 500;
            for (let i = 0; i < validRows.length; i += chunkSize) {
                const chunk = validRows.slice(i, i + chunkSize);
                const result = await bulkUploadPropertyTransactions(chunk, uploadedAt, isInventoryUpload);
                added += result.insertedTransactions ?? chunk.length;
            }
            skipped += rows.length - validRows.length;
            if (validRows.length) {
                await Promise.all([refetchProperties(), refetchTransactions()]);
            }
        } else if (isPropertiesTable(tableId)) {
            const validRows = rows.filter(row => row.community && row.address);
            const results = await processInBatches(
                validRows,
                20,
                async row => {
                    await createProperty(buildPropertyPayload(row, tableId));
                }
            );
            added += results.addedCount;
            skipped += results.skippedCount + (rows.length - validRows.length);
            if (results.addedCount) {
                await refetchProperties();
            }
        }

        if (tableId === 'transactions') {
            const validRows = rows.filter(row => row.propertyId && propertyExists(row.propertyId));
            const results = await processInBatches(
                validRows,
                20,
                async row => {
                    await createTransaction({
                        transactionId: row.id ?? undefined,
                        propertyId: row.propertyId,
                        status: normalizeTransactionStatus(row.status),
                        dom: normalizeNumber(row.dom),
                        mlsNumber: row.mlsNumber ?? '',
                        mlsSource: row.mlsSource ?? '',
                        listPrice: normalizeNumber(row.listPrice),
                        soldPrice: normalizeNumber(row.soldPrice),
                        soldDate: row.soldDate ?? null
                    });
                }
            );
            added += results.addedCount;
            skipped += results.skippedCount + (rows.length - validRows.length);
            if (results.addedCount) {
                await refetchProperties();
            }
        }

        if (tableId === 'floor-plans') {
            const validRows = rows.filter(row => String(row.modelType ?? '').trim());
            const results = await processInBatches(
                validRows,
                10,
                async row => {
                    const created = assertAdminResponse(await insertRow('floor_plans', buildModelDefaultPayload(row)));
                    const normalized = mapModelDefaultRow(created);
                    setModelDefaults(previous => [normalized, ...previous]);
                }
            );
            added += results.addedCount;
            skipped += results.skippedCount + (rows.length - validRows.length);
        }

        return { added, skipped };
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-950 flex font-sans text-slate-200 overflow-hidden">
            {/* Notifications */}
            {toast && (
              <div className={`fixed bottom-4 inset-x-4 sm:bottom-6 sm:left-auto sm:right-6 z-[10001] px-4 py-2 rounded-lg shadow-lg
                ${toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-green-600 text-white'}`}>
                {toast.msg}
              </div>
)}

            {/* Modals */}
            {isUserModalOpen && <UserModal user={editingUser} partners={partners} onClose={() => setIsUserModalOpen(false)} onSave={handleSaveUser} />}
            {isPartnerModalOpen && <PartnerModal partner={editingPartner} onClose={() => setIsPartnerModalOpen(false)} onSave={handleSavePartner} />}

            {/* Sidebar */}
            {isMobileMenuOpen && (
                <button
                    type="button"
                    aria-label="Close admin navigation"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
                />
            )}
            <aside className={`fixed inset-y-0 left-0 z-50 h-full w-[min(18rem,88vw)] bg-slate-900 flex flex-col border-r border-slate-800 flex-shrink-0 transition-transform duration-200 lg:static lg:w-72 lg:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="flex-shrink-0 p-6 pb-4">
                    <button onClick={onExit} className="mb-6 inline-flex items-center gap-2 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 px-3 py-2 rounded-xl transition-all text-xs font-bold uppercase tracking-wide">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                        Back
                    </button>
                    <div className="flex items-center gap-3 text-white">
                        <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg shadow-emerald-500/20">R</div>
                        <div>
                            <span className="font-serif font-bold text-lg tracking-tight block leading-none">Radar Real Estate</span>
                            <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold">Admin Suite</span>
                        </div>
                    </div>
                </div>

                <nav className="flex-1 overflow-y-auto px-6 pb-6 space-y-1 custom-scrollbar">
                        {isSuperAdmin && <SidebarItem tab="DASHBOARD" label="Overview" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>} />}

                        {(isSuperAdmin || isAgent) && (
                            <>
                                {isSuperAdmin && (
                                  <>
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Design & Content</div>
                                <SidebarItem tab="BRANDING" label="Visual Style" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>} />
                                <SidebarItem tab="PROFILE" label="Agent Profile (Site)" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                                <SidebarItem tab="CONTENT" label="Site Content" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>} />
                                <SidebarItem tab="ANNOUNCEMENTS" label="Announcements" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5L6 9H3v6h3l5 4V5zm4 4a4 4 0 010 6m2-9a8 8 0 010 12" /></svg>} />

                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Settings</div>
                                <SidebarItem count={overview.data?.counts.inquiries} tab="INQUIRIES" label="Inquiries" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>} />
                                <SidebarItem tab="INQUIRY_EMAILS" label="Notifications & Email" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m-18 8V8a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>} />
                                <SidebarItem count={overview.data?.counts.agencies} tab="PARTNERS" label="Agencies" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>} />
                                <SidebarItem tab="DATA" label="Data Manager" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h12a2 2 0 012 2v3a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm0 9a2 2 0 012-2h12a2 2 0 012 2v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3z" /></svg>} />
                                <SidebarItem count={overview.data?.counts.floorPlans} tab="MODEL_DEFAULTS" label="Floor Plans" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3h6l1 4h4l-3 5 2 7H5l2-7-3-5h4l1-4zm1 8h4m-5 4h6" /></svg>} />
                                <SidebarItem tab="SCHOOLS" label="Community Schools" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6l-8 4 8 4 8-4-8-4zm0 8v6m-5-3h10" /></svg>} />
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-500">API Integrations</div>
                                <SidebarItem tab="BUILDBASE" label="Buildbase API" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 9l4-4 4 4m0 6l-4 4-4-4" /></svg>} />
                                <SidebarItem tab="NHE_API" label="NHE Listing Export" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 9h8M8 15h8M5 5h14v14H5z" /></svg>} />
                                <SidebarItem tab="FLOOR_PLANS" label="NHE Floor Plan Import" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v12m-4-4l4 4 4-4M5 17v4h14v-4" /></svg>} />
                                  </>
                                )}

                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Client Access</div>
                                <SidebarItem tab="INVITES" label="Invite Center" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 12H8m0 0l3-3m-3 3l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                                {isSuperAdmin && <SidebarItem tab="ACCESS" label="Users & Roles" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>} />}
                            </>
                        )}

                        {(isClient || isSuperAdmin || isAgent) && (
                            <>
                                <div className="pt-6 pb-2 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">Personal</div>
                                {/* Clients only see Profile Tab (which is the Site Agent Profile for them) */}
                                {!isSuperAdmin && (
                                    <SidebarItem tab="PROFILE" label="Agent Profile" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                                )}
                                {/*{isSuperAdmin && (*/}
                                {/*    <SidebarItem tab="MY_SETTINGS" label="My Profile" activeTab={activeTab} onClick={handleTabChange} icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>} />*/}
                                {/*)}*/}
                            </>
                        )}
                </nav>

                <div className="flex-shrink-0 p-6 border-t border-slate-800 bg-black/20">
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
            <main className="min-w-0 flex-1 overflow-y-auto flex flex-col bg-slate-50 dark:bg-slate-950 relative custom-scrollbar">
                  {dataError && (
                    <div className="mx-8 mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
                      <span>{dataError}</span>
                      <button
                        onClick={() => {
                            refetch();
                            refetchProperties();
                            refetchTransactions();
                        }}
                        className="ml-4 text-xs font-semibold text-red-700 underline hover:text-red-900"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-slate-200 dark:border-slate-800 min-h-16 sm:h-20 flex items-center justify-between gap-3 px-4 sm:px-8 z-10 sticky top-0">
                     <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            aria-label="Open admin navigation"
                            onClick={() => setIsMobileMenuOpen(true)}
                            className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
                        </button>
                        <div className="min-w-0">
                        <h1 className="truncate text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">{({ FLOOR_PLANS: 'NHE Floor Plan Import', NHE_API: 'NHE Listing Export', BUILDBASE: 'Buildbase API', MODEL_DEFAULTS: 'Floor Plans' } as Partial<Record<Tab, string>>)[activeTab] || activeTab.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</h1>
                        <p className="hidden text-xs text-slate-500 sm:block">Welcome back, {currentUser.name}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-4">
                         {(activeTab === 'BRANDING' || activeTab === 'CONTENT' || activeTab === 'PROFILE') && (
                             <button onClick={handleSave} className="flex items-center gap-2 px-3 sm:px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all hover:scale-105 active:scale-95">
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                                 <span className="hidden sm:inline">Save Site Config</span><span className="sm:hidden">Save</span>
                             </button>
                         )}
                     </div>
                </header>

                <div className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-8 min-h-0 custom-scrollbar text-slate-900 dark:text-slate-100">
                    {activeTab === 'DASHBOARD' && (
                      <div className="space-y-6 animate-fade-in">
                        <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">Radar administration</p><h2 className="mt-2 text-3xl font-bold text-slate-950 dark:text-white">Overview</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Monitor team activity and manage your workspace.</p></div><button onClick={()=>handleTabChange('BRANDING')} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-white">Workspace settings</button></header>
                        {isSuperAdmin&&<><div className="grid gap-4 sm:grid-cols-3">{[{label:'Inquiries',count:overview.data?.counts.inquiries,tab:'INQUIRIES' as Tab},{label:'Floor plans',count:overview.data?.counts.floorPlans,tab:'MODEL_DEFAULTS' as Tab},{label:'Agencies',count:overview.data?.counts.agencies,tab:'PARTNERS' as Tab}].map(item=><button key={item.tab} onClick={()=>handleTabChange(item.tab)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"><span className="text-sm font-semibold text-slate-600 dark:text-slate-300">{item.label}</span><strong className="mt-2 block text-3xl text-slate-950 dark:text-white">{item.count??'—'}</strong><span className="mt-2 block text-xs font-bold text-emerald-700 dark:text-emerald-300">Manage {item.label.toLowerCase()} →</span></button>)}</div><ActiveUsers overview={overview}/></>}
                      </div>
                    )}

                    {/* Public Views (Only for SuperAdmin in this setup) */}
                    {isSuperAdmin && activeTab === 'FLOOR_PLANS' && <FloorPlanPreview />}
                    {isSuperAdmin && activeTab === 'BRANDING' && <BrandingView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} handleApplyPreset={handleApplyPreset} />}
                    {isSuperAdmin && activeTab === 'CONTENT' && <ContentView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} />}
                    {isSuperAdmin && activeTab === 'ANNOUNCEMENTS' && <AnnouncementManager showToast={showToast} />}
                    {isSuperAdmin && activeTab === 'INQUIRIES' && <InquiriesView showToast={showToast} />}
                    {isSuperAdmin && activeTab === 'INQUIRY_EMAILS' && <div className="space-y-6"><AdminNotifications /><InquiryEmailSettingsView showToast={showToast} /></div>}

                    {/* Profile View - Visible to SuperAdmin AND Client */}
                    {(isSuperAdmin || isClient) && activeTab === 'PROFILE' && <ProfileView localConfig={localConfig} handleUpdateLocal={handleUpdateLocal} profileUser={profileTabUser} setProfileUser={setProfileTabUser} partners={partners} />}


                    {/* Restricted Tabs */}
                    {activeTab === 'INVITES' && (isSuperAdmin || isAgent) && <AgentInviteManager user={currentUser} companies={partners.map((p) => p.companyName)} />}

                    {activeTab === 'ACCESS' && isSuperAdmin && (
                      dataLoading ? (
                        <div className="text-slate-500 dark:text-slate-400">Loading users…</div>
                      ) : selectedAccessUser ? (
                        <UserInsightsView
                          user={selectedAccessUser}
                          onBack={() => setSelectedAccessUser(null)}
                        />
                      ) : (
                        <AccessView
                          users={users}
                          requests={accessRequests}
                          onEdit={(u) => {setEditingUser(u); setIsUserModalOpen(true);}}
                          onAdd={() => {setEditingUser(null); setIsUserModalOpen(true); }}
                          onDeleteUser={handleAccessUserDelete}
                          onOpenInsights={setSelectedAccessUser}
                          onApproveRequest={handleApproveAccessRequest}
                          onRejectRequest={handleRejectAccessRequest}
                        />
                      )
                    )}
                    {activeTab === 'PARTNERS' && isSuperAdmin && <PartnersView partners={partners} onEdit={(p) => { setEditingPartner(p); setIsPartnerModalOpen(true); }} onAdd={() => { setEditingPartner(null); setIsPartnerModalOpen(true); }} onDelete={handleDeletePartner} />}
                    {activeTab === 'DATA' && isSuperAdmin && (
                        <DataManagerView
                            tables={dataTables}
                            onCreateRow={handleDataCreate}
                            onUpdateRow={handleDataUpdate}
                            onDeleteRow={handleDataDelete}
                            onSetListingVisibility={async (row, hidden) => {
                                await setListingVisibility(String(row.id), hidden);
                                await refetchProperties();
                            }}
                            onBulkUpload={handleBulkUpload}
                            showToast={showToast}
                            onModelDefaultsApplied={async () => { await Promise.all([refetchProperties(), loadModelDefaults()]); }}
                        />
                    )}
                    {activeTab === 'MODEL_DEFAULTS' && isSuperAdmin && (
                        <DataManagerView
                            tables={modelDefaultsTables}
                            onCreateRow={handleDataCreate}
                            onUpdateRow={handleDataUpdate}
                            onDeleteRow={handleDataDelete}
                            onSetListingVisibility={async (row, hidden) => {
                                await setListingVisibility(String(row.id), hidden);
                                await refetchProperties();
                            }}
                            onBulkUpload={handleBulkUpload}
                            showToast={showToast}
                            onModelDefaultsApplied={async () => { await Promise.all([refetchProperties(), loadModelDefaults()]); }}
                        />
                    )}
                    {activeTab === 'BUILDBASE' && isSuperAdmin && (
                        <BuildbaseSyncView showToast={showToast} onApplied={async () => { await Promise.all([refetchProperties(), refetchTransactions()]); }} />
                    )}
                    {activeTab === 'NHE_API' && isSuperAdmin && <NheApiView showToast={showToast} />}
                    {activeTab === 'SCHOOLS' && isSuperAdmin && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800 p-4 shadow-md shadow-slate-200/50 dark:shadow-slate-900/30">
                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                    <div>
                                        <h3 className="text-xl font-bold text-slate-950 dark:text-slate-100">Community School Directory</h3>
                                        <p className="text-sm text-slate-700 dark:text-slate-300">Manage Jr High and Sr High schools by community. Saved data auto-populates inventory school fields on frontend listings.</p>
                                    </div>
                                    <div className="text-xs font-semibold px-3 py-1.5 rounded-full bg-cyan-100 text-cyan-900 dark:bg-cyan-900/30 dark:text-cyan-200">
                                        {Object.keys(communitySchools).length} communities
                                    </div>
                                </div>
                                <div className="mt-3 flex flex-col md:flex-row gap-2.5">
                                    <input
                                        value={schoolsSearch}
                                        onChange={(e) => setSchoolsSearch(e.target.value)}
                                        placeholder="Search community…"
                                        className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                                    />
                                </div>
                            </div>
                            {Object.keys(communitySchools).length === 0 && (
                                <div className="rounded-xl border border-slate-200 p-4 bg-white dark:bg-slate-900 dark:border-slate-700 text-sm text-slate-500">
                                    No communities found yet. Add properties first, or verify community constants are loaded.
                                </div>
                            )}
                            {clusteredCommunityEntries.map(([clusterName, entries]) => (
                                <div key={clusterName} className="space-y-2">
                                    <div className="px-1 text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-800 dark:text-cyan-200">{clusterName}</div>
                                    {entries.map(([community, schoolSet]) => (
                                <details key={community} className="group rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm" open={schoolsSearch.trim().length > 0}>
                                    <summary className="list-none cursor-pointer select-none px-4 py-3 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold group-open:rotate-90 transition-transform">›</span>
                                            <h3 className="font-semibold text-slate-950 dark:text-slate-100">{community}</h3>
                                        </div>
                                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{(schoolSet.jrHighSchools?.length ?? 0) + (schoolSet.srHighSchools?.length ?? 0)} schools</span>
                                    </summary>
                                    <div className="px-4 pb-4 border-t border-slate-100 dark:border-slate-800">
                                    <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">Jr High Schools</label>
                                            <div className="space-y-2">
                                                {(schoolSet.jrHighSchools.length ? schoolSet.jrHighSchools : ['']).map((school, idx) => (
                                                    <div key={`jr-${community}-${idx}`} className="flex gap-2">
                                                        <input
                                                            value={school}
                                                            onChange={(e) => setCommunitySchools(prev => ({ ...prev, [community]: { ...prev[community], jrHighSchools: ((prev[community]?.jrHighSchools?.length ?? 0) ? (prev[community]?.jrHighSchools ?? []) : ['']).map((name, i) => i === idx ? e.target.value : name) } }))}
                                                            placeholder={`Jr High School ${idx + 1}`}
                                                            className="w-full px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                                                        />
                                                        {(schoolSet.jrHighSchools?.length ?? 0) > 1 && (
                                                            <button className="px-3 rounded-lg border border-slate-300 text-slate-800 dark:text-slate-100 dark:border-slate-600 text-sm" onClick={() => setCommunitySchools(prev => ({ ...prev, [community]: { ...prev[community], jrHighSchools: (prev[community]?.jrHighSchools ?? []).filter((_, i) => i !== idx) } }))}>Remove</button>
                                                        )}
                                                    </div>
                                                ))}
                                                <button className="px-3 py-1.5 rounded-lg border border-cyan-300 text-cyan-800 dark:text-cyan-200 dark:border-cyan-700 text-xs font-semibold" onClick={() => setCommunitySchools(prev => ({ ...prev, [community]: { ...prev[community], jrHighSchools: [...(prev[community]?.jrHighSchools ?? []), ''] } }))}>+ Add Jr High School</button>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">Sr High Schools</label>
                                            <div className="space-y-2">
                                                {(schoolSet.srHighSchools.length ? schoolSet.srHighSchools : ['']).map((school, idx) => (
                                                    <div key={`sr-${community}-${idx}`} className="flex gap-2">
                                                        <input
                                                            value={school}
                                                            onChange={(e) => setCommunitySchools(prev => ({ ...prev, [community]: { ...prev[community], srHighSchools: ((prev[community]?.srHighSchools?.length ?? 0) ? (prev[community]?.srHighSchools ?? []) : ['']).map((name, i) => i === idx ? e.target.value : name) } }))}
                                                            placeholder={`Sr High School ${idx + 1}`}
                                                            className="w-full px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                                                        />
                                                        {(schoolSet.srHighSchools?.length ?? 0) > 1 && (
                                                            <button className="px-3 rounded-lg border border-slate-300 text-slate-800 dark:text-slate-100 dark:border-slate-600 text-sm" onClick={() => setCommunitySchools(prev => ({ ...prev, [community]: { ...prev[community], srHighSchools: (prev[community]?.srHighSchools ?? []).filter((_, i) => i !== idx) } }))}>Remove</button>
                                                        )}
                                                    </div>
                                                ))}
                                                <button className="px-3 py-1.5 rounded-lg border border-cyan-300 text-cyan-800 dark:text-cyan-200 dark:border-cyan-700 text-xs font-semibold" onClick={() => setCommunitySchools(prev => ({ ...prev, [community]: { ...prev[community], srHighSchools: [...(prev[community]?.srHighSchools ?? []), ''] } }))}>+ Add Sr High School</button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-center gap-2">
                                        <button className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60" disabled={savingCommunity === community} onClick={async () => { try { setSavingCommunity(community); const sanitizedSchoolSet = { jrHighSchools: schoolSet.jrHighSchools.map(v => v.trim()).filter(Boolean), srHighSchools: schoolSet.srHighSchools.map(v => v.trim()).filter(Boolean) }; setCommunitySchools(prev => ({ ...prev, [community]: sanitizedSchoolSet })); await updateCommunitySchools(community, sanitizedSchoolSet); showToast(`Saved schools for ${community}`, 'success'); await Promise.all([loadCommunitySchools(), refetchProperties()]); } catch (err: any) { showToast(err?.message || 'Failed to save schools', 'error'); } finally { setSavingCommunity(null); } }}>{savingCommunity === community ? 'Saving…' : 'Save Changes'}</button>
                                        <button className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm" onClick={() => setCommunitySchools(prev => ({ ...prev, [community]: { jrHighSchools: [], srHighSchools: [] } }))}>Clear</button>
                                    </div>
                                    </div>
                                </details>
                                    ))}
                                </div>
                            ))}
                            {filteredCommunityEntries.length === 0 && Object.keys(communitySchools).length > 0 && (
                                <div className="rounded-xl border border-slate-200 p-4 bg-white dark:bg-slate-900 dark:border-slate-700 text-sm text-slate-500">
                                    No matching communities for your search.
                                </div>
                            )}
                        </div>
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
