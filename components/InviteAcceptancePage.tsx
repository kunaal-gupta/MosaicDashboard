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
const [isScopeOpen, setIsScopeOpen] = useState(false);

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

// FIX: This now returns an object that the JSX can read
  const scopeSummary = useMemo(() => {
    if (!invite?.permissions) return [];
    const items: { label: string; list: string }[] = [];
    if (invite.permissions.inventoryAccess) {
      items.push({
        label: 'Inventory',
        list: invite.permissions.inventoryCommunities?.length
          ? invite.permissions.inventoryCommunities.join(', ')
          : 'All communities'
      });
    }
    if (invite.permissions.analyticsAccess) {
      items.push({
        label: 'Analytics',
        list: invite.permissions.analyticsCommunities?.length
          ? invite.permissions.analyticsCommunities.join(', ')
          : 'All communities'
      });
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
<div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 p-6 grid place-items-center">
      <div className="w-full max-w-2xl rounded-[2rem] border border-white/10 bg-slate-900/50 backdrop-blur-xl shadow-2xl p-8 md:p-10">

        <header className="mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-violet-600 mb-4 shadow-lg shadow-blue-500/20">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white bg-clip-text text-transparent bg-gradient-to-b from-white to-slate-400">
            Complete your Radar Invite
          </h1>
          <p className="text-slate-400 mt-2 font-medium">Verify your details to activate your workspace access.</p>
        </header>

        {/* --- UPDATED INVITE CARD SECTION --- */}
        {invite && (
          <div className="mb-8 overflow-hidden rounded-2xl border border-white/5 bg-white/5 transition-all hover:bg-white/[0.07]">
            <div className="p-5 relative">
              <div className="absolute top-0 right-0 p-3 opacity-5 pointer-events-none">
                <svg width="60" height="60" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-6 text-[13px]">
                <div className="flex flex-col">
                  <span className="text-slate-500 font-bold uppercase tracking-widest text-[9px]">Invited By</span>
                  <span className="text-slate-200 font-medium">{invite.inviterFullName || invite.agentName}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-slate-500 font-bold uppercase tracking-widest text-[9px]">Access Role</span>
                  <span className="text-blue-400 font-semibold">{invite.inviteAccessRole}</span>
                </div>
                <div className="flex flex-col md:col-span-2">
                  <span className="text-slate-500 font-bold uppercase tracking-widest text-[9px]">Email Destination</span>
                  <span className="text-slate-200">{invite.email}</span>
                </div>
              </div>
            </div>

            {/* COLLAPSIBLE ROW */}
            {scopeSummary.length > 0 && (
              <div className="border-t border-white/5 bg-black/20">
                <button
                  type="button"
                  onClick={() => setIsScopeOpen(!isScopeOpen)}
                  className="w-full flex items-center justify-between px-5 py-3 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 hover:text-white transition-colors"
                >
                  <span>Authorized Scope ({scopeSummary.length} Modules)</span>
                  <svg
                    className={`w-4 h-4 transition-transform duration-500 ${isScopeOpen ? 'rotate-180 text-blue-400' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                <div className={`grid transition-all duration-500 ease-in-out ${isScopeOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                  <div className="overflow-hidden">
                    <div className="px-5 pb-5 pt-1 space-y-3">
                      {scopeSummary.map((item) => (
                        <div key={item.label} className="flex flex-col gap-1">
                          <span className="text-[9px] font-black text-blue-500/80 uppercase">{item.label}</span>
                          <div className="flex flex-wrap gap-1.5">
                            {item.list.split(', ').map((community) => (
                              <span key={community} className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-200 text-[10px] font-medium">
                                {community}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

    <form onSubmit={onSubmit} className="grid gap-5 md:grid-cols-2">
      {/* Input Group: Full Name */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-400 ml-1 uppercase tracking-wide">Full name *</label>
        <input
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. John Doe"
          className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
        />
      </div>

      {/* Input Group: Phone */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-400 ml-1 uppercase tracking-wide">Phone number *</label>
        <input
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="(555) 000-0000"
          className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
        />
      </div>

      {/* Input Group: Location */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-400 ml-1 uppercase tracking-wide">Location *</label>
        <input
          required
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="City, Province"
          className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
        />
      </div>

      {/* Input Group: Professional Role (With unselectable placeholder) */}
      <div className="space-y-1.5 relative">
        <label className="text-[11px] font-bold text-slate-400 ml-1 uppercase tracking-wide">Professional role *</label>
        <div className="relative">
          <select
            required
            value={professionalRole}
            onChange={(e) => setProfessionalRole(e.target.value as any)}
            className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all appearance-none cursor-pointer invalid:text-slate-500"
          >
            <option value="" disabled hidden>Select your role</option>
            {PROFESSIONAL_ROLES.map((role) => (
              <option key={role} value={role} className="bg-slate-900">{role}</option>
            ))}
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
            <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
          </div>
        </div>
      </div>

      {/*<div className="space-y-1.5">*/}
      {/*  <label className="text-[11px] font-bold text-slate-400 ml-1 uppercase tracking-wide">Company</label>*/}
      {/*  <input*/}
      {/*    value={company}*/}
      {/*    onChange={(e) => setCompany(e.target.value)}*/}
      {/*    placeholder="Optional"*/}
      {/*    className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"*/}
      {/*  />*/}
      {/*</div>*/}

      {/* Custom File Input */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-400 ml-1 uppercase tracking-wide">Profile picture *</label>
        <div className="relative group">
          <input
            required
            type="file"
            accept="image/*"
            onChange={(e) => setProfilePhoto(e.target.files?.[0] ?? null)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
          <div className="w-full px-4 py-2.5 rounded-xl bg-slate-800/50 border-2 border-dashed border-slate-700 text-slate-400 group-hover:border-slate-500 group-hover:bg-slate-800 transition-all flex items-center gap-3">
             <div className="p-1.5 rounded-lg bg-slate-700 text-slate-200">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
             </div>
             <span className="text-xs truncate">
                {profilePhoto ? (profilePhoto as File).name : "Click to upload photo"}
             </span>
          </div>
        </div>
      </div>

      <div className="md:col-span-2 pt-6">
        <button
          disabled={!canSubmit || submitting}
          className="group relative w-full py-4 rounded-2xl bg-white text-slate-900 font-bold text-sm shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_25px_rgba(255,255,255,0.2)] active:scale-[0.98] transition-all disabled:opacity-40 overflow-hidden"
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            {submitting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Activating...
              </>
            ) : (
              'Accept Invite & Create Account'
            )}
          </span>
        </button>
      </div>
    </form>

    {/* Toast Notifications */}
    <div className="space-y-3 mt-6">
      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 px-4 py-3 text-xs font-medium animate-in fade-in slide-in-from-top-2">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 px-4 py-3 text-xs font-medium animate-in fade-in slide-in-from-top-2">{success}</div>}
    </div>

    {onDone && (
      <button onClick={onDone} className="mt-8 w-full text-center text-xs text-slate-500 hover:text-slate-300 transition-colors uppercase tracking-widest font-bold">
        ← Back to application
      </button>
    )}
  </div>
</div>  );
};