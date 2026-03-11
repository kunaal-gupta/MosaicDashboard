import React, { useEffect, useMemo, useState } from 'react';
import { acceptInvite, validateInvite } from './api/clientInvites';

const PROFESSIONAL_ROLES = ['Agent', 'Broker', 'Builder / Developer'] as const;

export const InviteAcceptancePage: React.FC<{ token: string; onDone?: () => void }> = ({ token, onDone }) => {
  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [professionalRole, setProfessionalRole] = useState<typeof PROFESSIONAL_ROLES[number]>('Agent');
  const [company, setCompany] = useState('');
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        const data = await validateInvite(token);
        setInvite(data);
        if (data.clientName) {
          setFullName(data.clientName);
        }
        if (data.inviteAccessRole === 'Builder/Client') {
          setProfessionalRole('Builder / Developer');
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

  const canSubmit = fullName.trim() && phone.trim() && location.trim() && professionalRole && profilePhoto;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profilePhoto) return;

    try {
      setSubmitting(true);
      setError(null);
      const result = await acceptInvite(token, {
        fullName,
        phone,
        location,
        professionalRole,
        company,
        profilePhoto,
      });
      setSuccess(`Welcome aboard! Your account has been added (${result.email}). You can now sign in with OTP.`);
    } catch (err: any) {
      setError(err.message || 'Could not accept invite');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen grid place-items-center bg-slate-950 text-slate-100 font-semibold">Validating invite…</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 p-6 grid place-items-center">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-700/70 bg-slate-900/90 shadow-2xl p-6 md:p-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Complete your Radar Invite</h1>
        <p className="text-sm text-slate-300 mt-2">Set up your profile to activate your account access.</p>

        {invite && (
          <div className="mt-5 rounded-2xl border border-slate-700 bg-slate-950/70 p-4 text-sm space-y-2 text-slate-100">
            <p><span className="text-slate-300">Invited by:</span> {invite.inviterFullName || invite.agentName}</p>
            <p><span className="text-slate-300">Invite email:</span> {invite.email}</p>
            <p><span className="text-slate-300">Access role:</span> {invite.inviteAccessRole}</p>
            {scopeSummary.map((item: string) => (
              <p key={item}><span className="text-slate-300">Scope:</span> {item}</p>
            ))}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 md:grid-cols-2">
          <label className="space-y-1 md:col-span-1">
            <span className="text-xs font-semibold text-slate-200">Full name *</span>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="John Doe" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400" />
          </label>

          <label className="space-y-1 md:col-span-1">
            <span className="text-xs font-semibold text-slate-200">Phone number *</span>
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(555) 123-4567" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400" />
          </label>

          <label className="space-y-1 md:col-span-1">
            <span className="text-xs font-semibold text-slate-200">Location *</span>
            <input required value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Edmonton, AB" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400" />
          </label>

          <label className="space-y-1 md:col-span-1">
            <span className="text-xs font-semibold text-slate-200">Professional role *</span>
            <select
              required
              value={professionalRole}
              onChange={(e) => setProfessionalRole(e.target.value as typeof PROFESSIONAL_ROLES[number])}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-white"
            >
              {PROFESSIONAL_ROLES.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 md:col-span-1">
            <span className="text-xs font-semibold text-slate-200">Company</span>
            <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Optional" className="w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400" />
          </label>

          <label className="space-y-1 md:col-span-1">
            <span className="text-xs font-semibold text-slate-200">Profile picture *</span>
            <input
              required
              type="file"
              accept="image/*"
              onChange={(e) => setProfilePhoto(e.target.files?.[0] ?? null)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-slate-100 file:mr-3 file:px-3 file:py-1 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-900"
            />
          </label>

          <div className="md:col-span-2 pt-2">
            <button disabled={!canSubmit || submitting} className="w-full py-3 rounded-xl bg-white text-slate-900 font-semibold disabled:opacity-50">
              {submitting ? 'Activating account…' : 'Accept Invite & Create Account'}
            </button>
          </div>
        </form>

        {error && <div className="mt-4 rounded-xl border border-red-800 bg-red-950/40 text-red-200 px-3 py-2 text-sm">{error}</div>}
        {success && <div className="mt-4 rounded-xl border border-emerald-800 bg-emerald-950/40 text-emerald-200 px-3 py-2 text-sm">{success}</div>}

        {onDone && (
          <button onClick={onDone} className="mt-4 text-xs text-slate-300 underline">Back to app</button>
        )}
      </div>
    </div>
  );
};
