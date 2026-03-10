import React, { useEffect, useMemo, useState } from 'react';
import { acceptInvite, validateInvite } from './api/clientInvites';

export const InviteAcceptancePage: React.FC<{ token: string; onDone?: () => void }> = ({ token, onDone }) => {
  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        const data = await validateInvite(token);
        setInvite(data);
        if (data.clientName) {
          setFullName(data.clientName);
        }
      } catch (err: any) {
        setError(err.message || 'Invite is invalid');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [token]);

  const scopeSummary = useMemo(() => {
    if (!invite?.permissions) return [];
    const items: string[] = [];
    if (invite.permissions.inventoryAccess) {
      items.push(`Inventory: ${invite.permissions.inventoryCommunities?.length ? invite.permissions.inventoryCommunities.join(', ') : 'All communities'}`);
    }
    if (invite.permissions.analyticsAccess) {
      items.push(`Analytics: ${invite.permissions.analyticsCommunities?.length ? invite.permissions.analyticsCommunities.join(', ') : 'All communities'}`);
    }
    return items;
  }, [invite]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setError(null);
      const result = await acceptInvite(token, { fullName, phone, company });
      setSuccess(`Welcome aboard! Your account has been added (${result.email}). You can now sign in with OTP.`);
    } catch (err: any) {
      setError(err.message || 'Could not accept invite');
    }
  };

  if (loading) {
    return <div className="min-h-screen grid place-items-center bg-slate-950 text-slate-200">Validating invite…</div>;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 grid place-items-center">
      <div className="w-full max-w-xl rounded-3xl border border-slate-800 bg-slate-900 p-6 md:p-8">
        <h1 className="text-2xl font-semibold">Join Radar</h1>
        <p className="text-sm text-slate-400 mt-1">Complete your profile to start collaborating with your agent.</p>

        {invite && (
          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm space-y-1">
            <p><span className="text-slate-400">Invited by:</span> {invite.agentName}</p>
            <p><span className="text-slate-400">Email:</span> {invite.email}</p>
            {scopeSummary.map((item: string) => (
              <p key={item}><span className="text-slate-400">Access:</span> {item}</p>
            ))}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-5 space-y-3">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700" />
          <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company (optional)" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700" />
          <button className="w-full py-2.5 rounded-xl bg-white text-slate-900 font-semibold">Accept invite</button>
        </form>

        {error && <div className="mt-4 rounded-xl border border-red-900 bg-red-950/40 text-red-300 px-3 py-2 text-sm">{error}</div>}
        {success && <div className="mt-4 rounded-xl border border-emerald-900 bg-emerald-950/40 text-emerald-300 px-3 py-2 text-sm">{success}</div>}

        {onDone && (
          <button onClick={onDone} className="mt-4 text-xs text-slate-400 underline">Back to app</button>
        )}
      </div>
    </div>
  );
};
