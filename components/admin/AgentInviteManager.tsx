import React, { useEffect, useMemo, useState } from 'react';
import { User } from '../../types';
import { COMMUNITIES } from '../../constants';
import { ClientInvite, createClientInvite, fetchClientInvites, InvitePermissions } from '../api/clientInvites';

const initialPermissions: InvitePermissions = {
  inventoryAccess: true,
  analyticsAccess: false,
  inventoryCommunities: [],
  analyticsCommunities: [],
};

const communityOptions = COMMUNITIES.map((community) => community.name).sort((a, b) => a.localeCompare(b));

export const AgentInviteManager: React.FC<{ user: User }> = ({ user }) => {
  const [invites, setInvites] = useState<ClientInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [permissions, setPermissions] = useState<InvitePermissions>(initialPermissions);
  const [submitting, setSubmitting] = useState(false);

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

  const canSubmit = useMemo(() => {
    return Boolean(email.trim()) && (permissions.inventoryAccess || permissions.analyticsAccess);
  }, [email, permissions]);

  const toggleCommunity = (target: 'inventoryCommunities' | 'analyticsCommunities', communityName: string) => {
    setPermissions((prev) => {
      const exists = prev[target].includes(communityName);
      return {
        ...prev,
        [target]: exists
          ? prev[target].filter((item) => item !== communityName)
          : [...prev[target], communityName],
      };
    });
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
        expiresInDays,
        permissions,
      });

      setInvites((prev) => [result.invite, ...prev]);
      setClientName('');
      setEmail('');
      setExpiresInDays(7);
      setPermissions(initialPermissions);
      setSuccess(`Invite sent successfully. Link: ${result.inviteLink}`);
    } catch (err: any) {
      setError(err.message || 'Failed to send invite');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Client Access Invitations</h3>
        <p className="text-sm text-slate-500">Invite clients, define exactly what they can access, and track invite status in one place.</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 md:p-6 space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client name (optional)" className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@email.com" className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
          <input type="number" min={1} max={30} value={expiresInDays} onChange={(e) => setExpiresInDays(Number(e.target.value || 7))} className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <label className="flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-100">
              <span>Inventory access</span>
              <input type="checkbox" checked={permissions.inventoryAccess} onChange={(e) => setPermissions((prev) => ({ ...prev, inventoryAccess: e.target.checked, inventoryCommunities: e.target.checked ? prev.inventoryCommunities : [] }))} />
            </label>
            <div className="mt-3 max-h-40 overflow-auto space-y-2 pr-1">
              {communityOptions.map((community) => (
                <label key={`inventory-${community}`} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    disabled={!permissions.inventoryAccess}
                    checked={permissions.inventoryCommunities.includes(community)}
                    onChange={() => toggleCommunity('inventoryCommunities', community)}
                  />
                  {community}
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
            <label className="flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-100">
              <span>Analytics access</span>
              <input type="checkbox" checked={permissions.analyticsAccess} onChange={(e) => setPermissions((prev) => ({ ...prev, analyticsAccess: e.target.checked, analyticsCommunities: e.target.checked ? prev.analyticsCommunities : [] }))} />
            </label>
            <div className="mt-3 max-h-40 overflow-auto space-y-2 pr-1">
              {communityOptions.map((community) => (
                <label key={`analytics-${community}`} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    disabled={!permissions.analyticsAccess}
                    checked={permissions.analyticsCommunities.includes(community)}
                    onChange={() => toggleCommunity('analyticsCommunities', community)}
                  />
                  {community}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500">Leave community lists empty to grant all communities in that enabled module.</p>
          <button disabled={!canSubmit || submitting} className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold disabled:opacity-50">
            {submitting ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      </form>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 px-4 py-3 text-sm break-all">{success}</div>}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h4 className="font-semibold text-slate-900 dark:text-white">Invite history</h4>
          <button onClick={loadInvites} className="text-xs text-slate-500 hover:text-slate-800">Refresh</button>
        </div>
        {loading ? (
          <div className="p-5 text-sm text-slate-500">Loading invites…</div>
        ) : invites.length === 0 ? (
          <div className="p-5 text-sm text-slate-500">No invites yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {invites.map((invite) => (
              <div key={invite.inviteId} className="px-5 py-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{invite.clientName || invite.email}</p>
                    <p className="text-slate-500">{invite.email}</p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">{invite.status}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">Expires {new Date(invite.expiresAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
