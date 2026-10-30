import React, { useEffect, useMemo, useState } from 'react';
import { User } from '../../types';
import { COMMUNITIES } from '../../constants';
import { ClientInvite, createClientInvite, fetchClientInvites, InvitePermissions, resendInvite, revokeInvite } from '../api/clientInvites';

type InviteRole = 'Agent' | 'Builder/Client';
type PermissionTarget = 'inventoryCommunities' | 'analyticsCommunities';

const initialPermissions: InvitePermissions = {
  inventoryAccess: true,
  analyticsAccess: false,
  quickPossessionAccess: true,
  promotionalsAccess: true,
  modelsAccess: true,
  inventoryCommunities: [],
  analyticsCommunities: [],
};

const allCommunities = COMMUNITIES.map((community) => community.name).sort((a, b) => a.localeCompare(b));

const statusClassMap: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 ring-1 ring-amber-200 dark:ring-amber-800/50',
  ACCEPTED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 ring-1 ring-emerald-200 dark:ring-emerald-800/50',
  REVOKED: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400 ring-1 ring-rose-200 dark:ring-rose-800/50',
};

const SectionCard: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
  <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 shadow-sm hover:shadow-md transition-shadow duration-300 overflow-hidden">
    <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800/60 bg-gradient-to-r from-slate-50/50 to-white dark:from-slate-800/30 dark:to-transparent">
        <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400" style={{color: 'black'}}>{title}</h5>
      {description && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">{description}</p>}
    </div>
    <div className="p-8">{children}</div>
  </div>
);

const CommunityPicker = ({
  enabled,
  title,
  selected,
  onToggleAll,
  onToggleOne,
}: {
  enabled: boolean;
  title: string;
  selected: string[];
  onToggleAll: () => void;
  onToggleOne: (community: string) => void;
}) => {
  const allSelected = selected.length === allCommunities.length;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 p-4 transition-colors">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">{title}</p>
        <button
          type="button"
          disabled={!enabled}
          onClick={onToggleAll}
          className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline disabled:no-underline disabled:opacity-40"
        >
          {allSelected ? 'Clear all' : 'Select all'}
        </button>
      </div>
      <div className="max-h-48 overflow-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-2 custom-scrollbar">
        {allCommunities.map((community) => (
          <button
            key={`${title}-${community}`}
            type="button"
            disabled={!enabled}
            onClick={() => onToggleOne(community)}
            className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition-all ${selected.includes(community)
              ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900 shadow-sm'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800/50 hover:border-slate-400 dark:hover:border-slate-500'} disabled:opacity-30`}
          >
            {community}
          </button>
        ))}
      </div>
    </div>
  );
};

export const AgentInviteManager: React.FC<{ user: User; companies: string[] }> = ({ user, companies }) => {
  const [invites, setInvites] = useState<ClientInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [inviteAccessRole, setInviteAccessRole] = useState<InviteRole | ''>('Builder/Client');
  const [permissions, setPermissions] = useState<InvitePermissions>(initialPermissions);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadInvites = async () => {
    try {
      setLoading(true);
      const data = await fetchClientInvites(user.id);
      setInvites(data);
    } catch (err: any) {
      setError(err.message || 'Unable to load invites');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadInvites(); }, [user.id]);

  const canSubmit = useMemo(
    () => Boolean(email.trim()) && Boolean(clientName.trim()) && Boolean(inviteAccessRole) && (permissions.inventoryAccess || permissions.analyticsAccess || permissions.quickPossessionAccess || permissions.promotionalsAccess || permissions.modelsAccess),
    [email, clientName, inviteAccessRole, permissions]
  );

  const toggleCommunity = (target: PermissionTarget, value: string) => {
    setPermissions((prev) => {
      const selected = prev[target];
      const exists = selected.includes(value);
      return { ...prev, [target]: exists ? selected.filter((item) => item !== value) : [...selected, value] };
    });
  };

  const toggleAllCommunities = (target: PermissionTarget) => {
    setPermissions((prev) => ({
      ...prev, [target]: prev[target].length === allCommunities.length ? [] : [...allCommunities],
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    try {
      setSubmitting(true);
      setError(null);
      setSuccess(null);
      const result = await createClientInvite({
        agentId: user.id, email, clientName, company, inviteAccessRole: inviteAccessRole as InviteRole,
        inviterFullName: user.name || '', inviterEmail: user.email || '', permissions,
      });
      setInvites((prev) => [result.invite, ...prev]);
      setClientName(''); setEmail(''); setCompany(''); setInviteAccessRole('Builder/Client'); setPermissions(initialPermissions);
      setSuccess(`Invite sent successfully.`);
    } catch (err: any) {
      setError(err.message || 'Failed to send invite');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (inviteId: string) => {
    try {
      setError(null);
      setSuccess(null);
      await resendInvite(inviteId, user.id);
      await loadInvites();
      setSuccess('Invite has been resent and moved to pending.');
    } catch (err: any) {
      setError(err.message || 'Failed to resend invite');
    }
  };

  const handleRevoke = async (inviteId: string) => {
    try {
      setError(null);
      setSuccess(null);
      await revokeInvite(inviteId, user.id);
      await loadInvites();
      setSuccess('Invite has been revoked.');
    } catch (err: any) {
      setError(err.message || 'Failed to revoke invite');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Invite Center</h3>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Manage external access and community permissions.</p>
        </div>
      </div>

      {(error || success) && (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 animate-in fade-in slide-in-from-top-2 ${error ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-900/20 dark:border-rose-800 dark:text-rose-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-300'}`}>
          <div className={`h-2 w-2 rounded-full shrink-0 ${error ? 'bg-rose-500' : 'bg-emerald-500'}`} />
          <p className="text-sm font-medium">{error || success}</p>
        </div>
      )}

      <SectionCard title="Create Invitation" description="Configure recipient details and module-level access.">
        <form onSubmit={handleSubmit} className="space-y-10">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 dark:bg-white text-[10px] font-bold text-white dark:text-slate-900">1</span>
              <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400" style={{color: 'black'}}>Recipient Information</h5>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Full Name */}
              <input
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Full Name *"
                className="w-full px-4 py-3 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all outline-none"
              />

              {/* Email Address */}
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address *"
                className="w-full px-4 py-3 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all outline-none"
              />

              {/* Company */}
              <div className="relative group">
                <select
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full px-4 py-3 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all outline-none appearance-none cursor-pointer"
                >
                  <option value="">Independent</option>
                  {companies.map((companyName) => (
                    <option key={companyName} value={companyName}>{companyName}</option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-focus-within:text-blue-500 transition-colors">
                  <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path d="m6 9 6 6 6-6"/>
                  </svg>
                </div>
              </div>

              {/* Access Role Select */}
              <div className="relative group">
                <select
                  required
                  value={inviteAccessRole}
                  onChange={(e) => setInviteAccessRole(e.target.value as InviteRole)}
                  className="w-full px-4 py-3 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all outline-none appearance-none cursor-pointer"
                >
                  <option value="Builder/Client">Buyer Client</option>
                  <option value="Agent">Agent</option>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-focus-within:text-blue-500 transition-colors">
                  <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path d="m6 9 6 6 6-6"/>
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 dark:bg-white text-[10px] font-bold text-white dark:text-slate-900">2</span>
              <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400" style={{color: 'black'}}>Module Permissions</h5>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[
                { key: 'inventory' as const, label: 'Inventory', sub: 'Manage stocks & listings', access: permissions.inventoryAccess, target: 'inventoryCommunities' as const },
                { key: 'analytics' as const, label: 'Analytics', sub: 'View performance insights', access: permissions.analyticsAccess, target: 'analyticsCommunities' as const }
              ].map((mod) => (
                <div key={mod.key} className={`p-6 rounded-3xl border transition-all duration-300 ${mod.access ? 'border-slate-900 dark:border-slate-200 bg-slate-50/30 dark:bg-slate-800/20 shadow-sm' : 'border-slate-100 dark:border-slate-800 opacity-60'}`}>
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h6 className="text-sm font-bold text-slate-900 dark:text-white">{mod.label}</h6>
                      <p className="text-[11px] text-slate-500 font-medium">{mod.sub}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPermissions(prev => ({ ...prev, [`${mod.key}Access`]: !mod.access, [mod.target]: !mod.access ? prev[mod.target] : [] }))}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${mod.access ? 'bg-slate-900 dark:bg-white' : 'bg-slate-200 dark:bg-slate-700'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full transition-transform ${mod.access ? 'translate-x-6 bg-white dark:bg-slate-900' : 'translate-x-1 bg-white dark:bg-slate-400'}`} />
                    </button>
                  </div>
                  <CommunityPicker
                    enabled={mod.access} title={`${mod.label} Scope`} selected={permissions[mod.target]}
                    onToggleAll={() => toggleAllCommunities(mod.target)} onToggleOne={(comm) => toggleCommunity(mod.target, comm)}
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {([{key:'quickPossessionAccess',label:'Quick Possession',description:'Browse homes available for quick possession.'},{key:'promotionalsAccess',label:'Promotionals',description:'Browse promotional listings and price reductions.'},{key:'modelsAccess',label:'Models',description:'Browse models, floor plans and their listings.'}] as const).map(module => <div key={module.key} className={`p-6 rounded-3xl border transition-all duration-300 ${permissions[module.key] ? 'border-slate-900 dark:border-slate-200 bg-slate-50/30 dark:bg-slate-800/20 shadow-sm' : 'border-slate-100 dark:border-slate-800 opacity-60'}`}><div className="flex items-center justify-between gap-3"><div><h6 className="text-sm font-bold text-slate-900 dark:text-white">{module.label}</h6><p className="text-[11px] text-slate-500 font-medium">{module.description}</p></div><button type="button" role="switch" aria-label={`${module.label} access`} aria-checked={Boolean(permissions[module.key])} onClick={()=>setPermissions(previous=>({...previous,[module.key]:!previous[module.key]}))} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full ${permissions[module.key] ? 'bg-slate-900 dark:bg-white' : 'bg-slate-200 dark:bg-slate-700'}`}><span className={`h-4 w-4 rounded-full transition-transform ${permissions[module.key] ? 'translate-x-6 bg-white dark:bg-slate-900' : 'translate-x-1 bg-white dark:bg-slate-400'}`} /></button></div></div>)}
            </div>
          </div>

          <div className="pt-8 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-6">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">Please verify email address before sending. Access is granted instantly upon acceptance.</p>
            <button
              type="submit" disabled={!canSubmit || submitting}
              className="w-full sm:w-auto px-10 py-4 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-bold shadow-lg shadow-slate-200 dark:shadow-none hover:translate-y-[-2px] active:translate-y-0 transition-all disabled:opacity-20 disabled:translate-y-0"
            >
              {submitting ? 'Processing...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </SectionCard>
              {/*<h5 className="text-xs font-bold uppercase tracking-widest text-slate-400" style={{color: 'black'}}>Module Permissions</h5>*/}

        <SectionCard title="Invite History" description="Recent invitations and their current status.">
          {loading ? (
            <div className="py-12 flex justify-center text-sm font-medium text-slate-400 animate-pulse">Loading records...</div>
          ) : invites.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl text-sm font-medium text-slate-400">No invitation history found.</div>
          ) : (
            <div className="overflow-x-auto -mx-2">
              {/* Scroll Container: Limits height to roughly 5 records */}
              <div className="max-h-[400px] overflow-y-auto px-2">
                <table className="min-w-full text-left border-separate border-spacing-0">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-widest text-slate-400 font-black">
                      {/* Sticky headers stay at the top during scroll */}
                      <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-4 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Recipient</th>
                      <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-4 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Role</th>
                      <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-4 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Status</th>
                      <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-4 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Created At</th>
                      <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-4 whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Updated At</th>

                      <th className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-4 py-4 text-right whitespace-nowrap border-b border-slate-100 dark:border-slate-800">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                    {invites.map((invite) => (
                      <tr key={invite.inviteId} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="px-4 py-4">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{invite.clientName || 'Unnamed User'}</p>
                          <p className="text-xs text-slate-500 font-medium">{invite.email}</p>
                          <p className="text-xs text-slate-500 font-medium">{invite.company}</p>

                        </td>
                        <td className="px-4 py-4 text-sm text-slate-600 dark:text-slate-300 font-medium">{invite.inviteAccessRole}</td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${statusClassMap[invite.status] || ''}`}>
                            {invite.status}
                          </span>
                        </td>
                          <td className="px-4 py-4">
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                            {new Date(invite.createdAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true
                            })}
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                            {new Date(invite.updatedAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true
                            })}
                          </p>
                        </td>

                        <td className="px-4 py-4 text-right">
                          <div className="flex justify-end items-center gap-2">
                            <button
                              onClick={() => handleResend(invite.inviteId)}
                              disabled={!['PENDING', 'REVOKED'].includes(invite.status)}
                              className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg
                                bg-blue-50 text-blue-700 ring-1 ring-blue-200
                                hover:bg-blue-600 hover:text-white hover:ring-blue-600
                                dark:bg-blue-900/30 dark:text-blue-400 dark:ring-blue-800/50
                                dark:hover:bg-blue-500 dark:hover:text-white
                                transition-all disabled:opacity-30 disabled:grayscale disabled:hover:bg-blue-50 disabled:hover:text-blue-700"
                            >
                              Resend
                            </button>
                            <button
                              onClick={() => handleRevoke(invite.inviteId)}
                              disabled={invite.status === 'REVOKED'}
                              className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg
                                bg-rose-50 text-rose-700 ring-1 ring-rose-200
                                hover:bg-rose-600 hover:text-white hover:ring-rose-600
                                dark:bg-rose-900/30 dark:text-rose-400 dark:ring-rose-800/50
                                dark:hover:bg-rose-500 dark:hover:text-white
                                transition-all disabled:opacity-30 disabled:grayscale disabled:hover:bg-rose-50 disabled:hover:text-rose-700"
                            >
                              Revoke
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </SectionCard>
    </div>
  );
};
