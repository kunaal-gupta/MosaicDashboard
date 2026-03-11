import React, { useEffect, useMemo, useState } from 'react';
import { User } from '../../types';
import { COMMUNITIES } from '../../constants';
import { ClientInvite, createClientInvite, fetchClientInvites, InvitePermissions, resendInvite, revokeInvite } from '../api/clientInvites';

type InviteRole = 'Agent' | 'Builder/Client';

type PermissionTarget = 'inventoryCommunities' | 'analyticsCommunities';

const initialPermissions: InvitePermissions = {
  inventoryAccess: true,
  analyticsAccess: false,
  inventoryCommunities: [],
  analyticsCommunities: [],
};

const allCommunities = COMMUNITIES.map((community) => community.name).sort((a, b) => a.localeCompare(b));

const statusClassMap: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  REVOKED: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300',
};

const SectionCard: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm">
    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
      {description && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{description}</p>}
    </div>
    <div className="p-5">{children}</div>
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
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">{title}</p>
        <button
          type="button"
          disabled={!enabled}
          onClick={onToggleAll}
          className="text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
        >
          {allSelected ? 'Clear all' : 'Select all communities'}
        </button>
      </div>
      <div className="max-h-44 overflow-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
        {allCommunities.map((community) => (
          <button
            key={`${title}-${community}`}
            type="button"
            disabled={!enabled}
            onClick={() => onToggleOne(community)}
            className={`text-left px-3 py-2 rounded-lg border text-xs transition ${selected.includes(community)
              ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
              : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800'} disabled:opacity-40`}
          >
            {community}
          </button>
        ))}
      </div>
    </div>
  );
};

export const AgentInviteManager: React.FC<{ user: User }> = ({ user }) => {
  const [invites, setInvites] = useState<ClientInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [inviteAccessRole, setInviteAccessRole] = useState<InviteRole>('Builder/Client');
  const [inviterFullName, setInviterFullName] = useState(user.name || '');
  const [inviterEmail, setInviterEmail] = useState(user.email || '');
  const [permissions, setPermissions] = useState<InvitePermissions>(initialPermissions);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadInvites = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchClientInvites(user.id);
      setInvites(data);
    } catch (err: any) {
      setError(err.message || 'Unable to load invites');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvites();
  }, [user.id]);

  const canSubmit = useMemo(
    () => Boolean(email.trim()) && (permissions.inventoryAccess || permissions.analyticsAccess),
    [email, permissions]
  );

  const toggleCommunity = (target: PermissionTarget, value: string) => {
    setPermissions((prev) => {
      const selected = prev[target];
      const exists = selected.includes(value);
      return {
        ...prev,
        [target]: exists ? selected.filter((item) => item !== value) : [...selected, value],
      };
    });
  };

  const toggleAllCommunities = (target: PermissionTarget) => {
    setPermissions((prev) => ({
      ...prev,
      [target]: prev[target].length === allCommunities.length ? [] : [...allCommunities],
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
        agentId: user.id,
        email,
        clientName,
        company,
        inviteAccessRole,
        inviterFullName,
        inviterEmail,
        permissions,
      });

      setInvites((prev) => [result.invite, ...prev]);
      setClientName('');
      setEmail('');
      setCompany('');
      setInviteAccessRole('Builder/Client');
      setPermissions(initialPermissions);
      setSuccess(`Invite sent successfully: ${result.inviteLink}`);
    } catch (err: any) {
      setError(err.message || 'Failed to send invite');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvite = async (inviteId: string) => {
    try {
      setError(null);
      const result = await resendInvite(inviteId, user.id);
      setSuccess(`Invite resent successfully: ${result.inviteLink}`);
      await loadInvites();
    } catch (err: any) {
      setError(err.message || 'Failed to resend invite');
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    try {
      setError(null);
      await revokeInvite(inviteId, user.id);
      setSuccess('Invite revoked successfully.');
      await loadInvites();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke invite');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Invite Center</h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">Send polished invitations with role-based access and community controls.</p>
      </div>

      <SectionCard title="New Invite" description="Invite one user at a time with clean, role-specific access setup.">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Invited user full name (optional)"
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Invited user email *"
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company"
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <select
              value={inviteAccessRole}
              onChange={(e) => setInviteAccessRole(e.target.value as InviteRole)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="Builder/Client">Access role: Builder/Client</option>
              <option value="Agent">Access role: Agent</option>
            </select>
            <input
              value={inviterFullName}
              onChange={(e) => setInviterFullName(e.target.value)}
              placeholder="Inviter full name (optional)"
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <input
              value={inviterEmail}
              onChange={(e) => setInviterEmail(e.target.value)}
              placeholder="Inviter email (optional)"
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPermissions((prev) => ({ ...prev, inventoryAccess: !prev.inventoryAccess, inventoryCommunities: !prev.inventoryAccess ? prev.inventoryCommunities : [] }))}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${permissions.inventoryAccess ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'}`}
                >
                  {permissions.inventoryAccess ? 'Inventory: Enabled' : 'Enable Inventory'}
                </button>
              </div>
              <CommunityPicker
                enabled={permissions.inventoryAccess}
                title="Inventory Communities"
                selected={permissions.inventoryCommunities}
                onToggleAll={() => toggleAllCommunities('inventoryCommunities')}
                onToggleOne={(community) => toggleCommunity('inventoryCommunities', community)}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPermissions((prev) => ({ ...prev, analyticsAccess: !prev.analyticsAccess, analyticsCommunities: !prev.analyticsAccess ? prev.analyticsCommunities : [] }))}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${permissions.analyticsAccess ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'}`}
                >
                  {permissions.analyticsAccess ? 'Analytics: Enabled' : 'Enable Analytics'}
                </button>
              </div>
              <CommunityPicker
                enabled={permissions.analyticsAccess}
                title="Analytics Communities"
                selected={permissions.analyticsCommunities}
                onToggleAll={() => toggleAllCommunities('analyticsCommunities')}
                onToggleOne={(community) => toggleCommunity('analyticsCommunities', community)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Section 2: Permissions Cards */}
      {/* Section 2: Module Permissions */}
<div className="space-y-6">
  <div className="flex items-center gap-2 mb-1">
    <div className="h-1 w-4 rounded-full bg-emerald-500" />
    <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
      Module Permissions
    </h5>
  </div>

  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
    {/* Inventory Card */}
    <div className={`p-5 rounded-[1.5rem] border transition-all duration-300 ${permissions.inventoryAccess ? 'border-slate-900 dark:border-slate-300 bg-slate-50/50 dark:bg-slate-800/40 shadow-sm' : 'border-slate-200 dark:border-slate-800 opacity-60'}`}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h6 className="text-sm font-bold text-slate-900 dark:text-white">Inventory</h6>
          <p className="text-[10px] text-slate-500 font-medium tracking-tight">Manage stocks and listings</p>
        </div>
        <button
          type="button"
          onClick={() => setPermissions((prev) => ({
            ...prev,
            inventoryAccess: !prev.inventoryAccess,
            inventoryCommunities: !prev.inventoryAccess ? prev.inventoryCommunities : []
          }))}
          className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${permissions.inventoryAccess ? 'bg-slate-900 dark:bg-white' : 'bg-slate-200 dark:bg-slate-700'}`}
        >
          <span className={`inline-block h-3 w-3 transform rounded-full bg-white dark:bg-slate-900 transition-transform ${permissions.inventoryAccess ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>

      <div className={`transition-all duration-300 ${permissions.inventoryAccess ? 'opacity-100' : 'opacity-40 grayscale pointer-events-none'}`}>
        <CommunityPicker
          enabled={permissions.inventoryAccess}
          title="Inventory Scope"
          selected={permissions.inventoryCommunities}
          onToggleAll={() => toggleAllCommunities('inventoryCommunities')}
          onToggleOne={(community) => toggleCommunity('inventoryCommunities', community)}
        />
      </div>
    </div>

    {/* Analytics Card */}
    <div className={`p-5 rounded-[1.5rem] border transition-all duration-300 ${permissions.analyticsAccess ? 'border-slate-900 dark:border-slate-300 bg-slate-50/50 dark:bg-slate-800/40 shadow-sm' : 'border-slate-200 dark:border-slate-800 opacity-60'}`}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h6 className="text-sm font-bold text-slate-900 dark:text-white">Analytics</h6>
          <p className="text-[10px] text-slate-500 font-medium tracking-tight">View performance insights</p>
        </div>
        <button
          type="button"
          onClick={() => setPermissions((prev) => ({
            ...prev,
            analyticsAccess: !prev.analyticsAccess,
            analyticsCommunities: !prev.analyticsAccess ? prev.analyticsCommunities : []
          }))}
          className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${permissions.analyticsAccess ? 'bg-slate-900 dark:bg-white' : 'bg-slate-200 dark:bg-slate-700'}`}
        >
          <span className={`inline-block h-3 w-3 transform rounded-full bg-white dark:bg-slate-900 transition-transform ${permissions.analyticsAccess ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>

      <div className={`transition-all duration-300 ${permissions.analyticsAccess ? 'opacity-100' : 'opacity-40 grayscale pointer-events-none'}`}>
        <CommunityPicker
          enabled={permissions.analyticsAccess}
          title="Analytics Scope"
          selected={permissions.analyticsCommunities}
          onToggleAll={() => toggleAllCommunities('analyticsCommunities')}
          onToggleOne={(community) => toggleCommunity('analyticsCommunities', community)}
        />
      </div>
    </div>
  </div>
</div>

    {/* ... (Keep your existing Permissions Logic here) ... */}

          <div className="flex items-center justify-between gap-4 pt-1">
            <p className="text-xs text-slate-500 dark:text-slate-300">Tip: leave selected communities empty to grant all communities for an enabled module.</p>
            <button
              type="submit"
              disabled={!canSubmit || submitting}
              className="h-10 px-5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? 'Sending invite…' : 'Send Invite'}
            </button>
          </div>
        </form>
      </SectionCard>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-3 text-sm">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 px-4 py-3 text-sm break-all">{success}</div>}

      <SectionCard title="Invite History" description="Track delivery status and invite metadata for all invites.">
        {loading ? (
          <div className="text-sm text-slate-600 dark:text-slate-300">Loading invite history…</div>
        ) : invites.length === 0 ? (
          <div className="text-sm text-slate-600 dark:text-slate-300">No invites yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-300">
                  <th className="py-3 pr-3">User</th>
                  <th className="py-3 pr-3">Company</th>
                  <th className="py-3 pr-3">Role</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3 pr-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invites.map((invite) => (
                  <tr key={invite.inviteId} className="border-b border-slate-100 dark:border-slate-800 align-top">
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900 dark:text-white">{invite.clientName || '—'}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{invite.email}</p>
                    </td>
                    <td className="py-3 pr-3 text-slate-700 dark:text-slate-200">{invite.acceptedClientCompany || invite.company || '—'}</td>
                    <td className="py-3 pr-3 text-slate-700 dark:text-slate-200">{invite.inviteAccessRole}</td>
                    <td className="py-3 pr-3">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${statusClassMap[invite.status] || 'bg-slate-100 text-slate-800'}`}>
                        {invite.status}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleResendInvite(invite.inviteId)}
                          disabled={invite.status !== 'PENDING'}
                          className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 disabled:opacity-40"
                        >
                          Re-send Invite
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(invite.inviteId)}
                          disabled={invite.status === 'REVOKED'}
                          className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 disabled:opacity-40"
                        >
                          Revoke Access
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
};
