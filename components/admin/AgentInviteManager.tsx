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

type InviteRole = 'Agent' | 'Builder/Client';

type BulkInviteRow = {
  email: string;
  clientName?: string;
  inviteAccessRole: InviteRole;
  inviterFullName?: string;
  inviterEmail?: string;
  expiresInDays?: number;
};

const communityOptions = COMMUNITIES.map((community) => community.name).sort((a, b) => a.localeCompare(b));

const parseCsv = (raw: string): BulkInviteRow[] => {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length <= 1) return [];

  const dataLines = lines.slice(1);
  const rows: BulkInviteRow[] = [];

  dataLines.forEach((line) => {
    const [email, clientName, inviteAccessRoleRaw, inviterFullName, inviterEmail, expiresInDaysRaw] = line.split(',').map((cell) => cell.trim());
    if (!email) return;

    const inviteAccessRole = inviteAccessRoleRaw === 'Agent' ? 'Agent' : 'Builder/Client';
    const expiresInDays = Number(expiresInDaysRaw || 7);

    rows.push({
      email,
      clientName,
      inviteAccessRole,
      inviterFullName,
      inviterEmail,
      expiresInDays: Number.isFinite(expiresInDays) ? expiresInDays : 7,
    });
  });

  return rows;
};

export const AgentInviteManager: React.FC<{ user: User }> = ({ user }) => {
  const [invites, setInvites] = useState<ClientInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [inviteAccessRole, setInviteAccessRole] = useState<InviteRole>('Builder/Client');
  const [inviterFullName, setInviterFullName] = useState(user.name || '');
  const [inviterEmail, setInviterEmail] = useState(user.email || '');
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [permissions, setPermissions] = useState<InvitePermissions>(initialPermissions);
  const [submitting, setSubmitting] = useState(false);

  const [bulkCsv, setBulkCsv] = useState('email,clientName,inviteAccessRole,inviterFullName,inviterEmail,expiresInDays\n');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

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
        inviteAccessRole,
        inviterFullName,
        inviterEmail,
        expiresInDays,
        permissions,
      });

      setInvites((prev) => [result.invite, ...prev]);
      setClientName('');
      setEmail('');
      setInviteAccessRole('Builder/Client');
      setExpiresInDays(7);
      setPermissions(initialPermissions);
      setSuccess(`Invite sent successfully. Link: ${result.inviteLink}`);
    } catch (err: any) {
      setError(err.message || 'Failed to send invite');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadTemplate = () => {
    const csv = 'email,clientName,inviteAccessRole,inviterFullName,inviterEmail,expiresInDays\nclient1@example.com,Ramu,Builder/Client,Kunaal Gupta,kunaal@example.com,7\nagent2@example.com,Alex,Agent,Kunaal Gupta,kunaal@example.com,7';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'radar-invite-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBulkUploadFile = async (file: File) => {
    const raw = await file.text();
    setBulkCsv(raw);
  };

  const sendBulkInvites = async () => {
    const parsed = parseCsv(bulkCsv);
    if (!parsed.length) {
      setError('No valid rows found in CSV.');
      return;
    }

    try {
      setBulkSubmitting(true);
      setError(null);
      setSuccess(null);

      let sent = 0;
      for (const row of parsed) {
        await createClientInvite({
          agentId: user.id,
          email: row.email,
          clientName: row.clientName,
          inviteAccessRole: row.inviteAccessRole,
          inviterFullName: row.inviterFullName || inviterFullName,
          inviterEmail: row.inviterEmail || inviterEmail,
          expiresInDays: row.expiresInDays ?? 7,
          permissions,
        });
        sent += 1;
      }

      setSuccess(`Bulk invite complete. Sent ${sent} invite(s).`);
      await loadInvites();
    } catch (err: any) {
      setError(err.message || 'Bulk invite failed');
    } finally {
      setBulkSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Invite Center</h3>
        <p className="text-sm text-slate-700 dark:text-slate-300">Invite one or many users with precise role and community access controls.</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 md:p-6 space-y-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3">
          <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Invited user's full name (optional)" className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Invited user's email" className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500" />
          <select value={inviteAccessRole} onChange={(e) => setInviteAccessRole(e.target.value as InviteRole)} className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
            <option value="Builder/Client">Access Role: Builder/Client</option>
            <option value="Agent">Access Role: Agent</option>
          </select>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <input value={inviterFullName} onChange={(e) => setInviterFullName(e.target.value)} placeholder="Inviter full name (optional)" className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500" />
          <input value={inviterEmail} onChange={(e) => setInviterEmail(e.target.value)} placeholder="Inviter email (optional)" className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500" />
          <input type="number" min={1} max={30} value={expiresInDays} onChange={(e) => setExpiresInDays(Number(e.target.value || 7))} className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100" />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-900/60">
            <label className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>Inventory access</span>
              <input type="checkbox" checked={permissions.inventoryAccess} onChange={(e) => setPermissions((prev) => ({ ...prev, inventoryAccess: e.target.checked, inventoryCommunities: e.target.checked ? prev.inventoryCommunities : [] }))} />
            </label>
            <div className="mt-3 max-h-48 overflow-auto space-y-2 pr-1">
              {communityOptions.map((community) => (
                <label key={`inventory-${community}`} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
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

          <div className="rounded-xl border border-slate-300 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-900/60">
            <label className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span>Analytics access</span>
              <input type="checkbox" checked={permissions.analyticsAccess} onChange={(e) => setPermissions((prev) => ({ ...prev, analyticsAccess: e.target.checked, analyticsCommunities: e.target.checked ? prev.analyticsCommunities : [] }))} />
            </label>
            <div className="mt-3 max-h-48 overflow-auto space-y-2 pr-1">
              {communityOptions.map((community) => (
                <label key={`analytics-${community}`} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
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
          <p className="text-xs text-slate-700 dark:text-slate-300">Leave community lists empty to grant all communities in that enabled module.</p>
          <button disabled={!canSubmit || submitting} className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold disabled:opacity-50">
            {submitting ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-slate-900 dark:text-white">Bulk invite upload</h4>
          <button onClick={downloadTemplate} className="text-xs font-semibold text-slate-700 dark:text-slate-200 underline">Download template</button>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <label className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer text-slate-800 dark:text-slate-100">
            Upload CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleBulkUploadFile(file);
              }}
            />
          </label>
          <button onClick={sendBulkInvites} disabled={bulkSubmitting} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-60">
            {bulkSubmitting ? 'Sending batch…' : 'Send bulk invites'}
          </button>
        </div>

        <textarea
          rows={6}
          value={bulkCsv}
          onChange={(e) => setBulkCsv(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      {error && <div className="rounded-xl border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 px-4 py-3 text-sm break-all">{success}</div>}

      <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h4 className="font-semibold text-slate-900 dark:text-white">Invite history</h4>
          <button onClick={loadInvites} className="text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900">Refresh</button>
        </div>
        {loading ? (
          <div className="p-5 text-sm text-slate-700 dark:text-slate-300">Loading invites…</div>
        ) : invites.length === 0 ? (
          <div className="p-5 text-sm text-slate-700 dark:text-slate-300">No invites yet.</div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {invites.map((invite) => (
              <div key={invite.inviteId} className="px-5 py-4 text-sm text-slate-900 dark:text-slate-100">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{invite.clientName || invite.email}</p>
                    <p className="text-slate-700 dark:text-slate-300">{invite.email} • {invite.inviteAccessRole}</p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300">{invite.status}</span>
                </div>
                <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">Expires {new Date(invite.expiresAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
