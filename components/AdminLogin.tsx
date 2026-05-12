
import React, { useState } from 'react';
import { User } from '../types';
import radarLogo from '../assets/Radar.png';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
}
type RegisterForm = {
  email: string;
  fullName: string;
  phoneNumber: string;
  company: string;
  professionalRole: '' | 'Agent' | 'Buyer Client' | 'Property Builder';
  location: string;
  accessRole: '' | 'Agent' | 'Builder/Client';
  profilePhoto: File | null;
};

const initialRegisterForm: RegisterForm = {
  email: '',
  fullName: '',
  phoneNumber: '',
  company: '',
  professionalRole: '',
  location: '',
  accessRole: '',
  profilePhoto: null,
};

export const AdminLogin: React.FC<AdminLoginProps> = ({ isOpen, onClose, onLogin }) => {
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [step, setStep] = useState<'EMAIL' | 'OTP'>('EMAIL');
    const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
    const [infoMsg, setInfoMsg] = useState('');
    const [registerForm, setRegisterForm] = useState<RegisterForm>(initialRegisterForm);

    const [error, setError] = useState('');


    const [loading, setLoading] = useState(false);

    const requestOTP = async () => {
      if (loading) return;
      setLoading(true);

      setError('');
      setInfoMsg('');

      try {
        const res = await fetch('/api/auth/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });

        if (!res.ok) throw new Error();

        setInfoMsg('If you are registered, you will receive an OTP.');
        setStep('OTP');
        setOtp('');
      } catch {
        setError('Something went wrong. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    const verifyOTP = async () => {
      setError('');

      const res = await fetch(`/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });


      if (!res.ok) {
        setError('Invalid or expired code');
        return;
      }

      const data = await res.json();
      localStorage.setItem('mozaic_token', data.token);
      onLogin(data.user);
    };

    const submitRegistration = async () => {
      if (loading) return;
      setLoading(true);
      setError('');
      setInfoMsg('');

      try {
        const formData = new FormData();
        formData.append('email', registerForm.email);
        formData.append('fullName', registerForm.fullName);
        formData.append('phoneNumber', registerForm.phoneNumber);
        formData.append('company', registerForm.company);
        formData.append('professionalRole', registerForm.professionalRole);
        formData.append('location', registerForm.location);
        formData.append('accessRole', registerForm.accessRole);
        if (registerForm.profilePhoto) {
          formData.append('profilePhoto', registerForm.profilePhoto);
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          body: formData,
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload?.error || 'Unable to submit registration');

        setRegisterForm(initialRegisterForm);
        setInfoMsg('Your profile has been created and is awaiting administrator approval. Please check your email for confirmation.');
        setMode('LOGIN');
        setStep('EMAIL');
      } catch (err: any) {
        setError(err.message || 'Unable to submit registration');
      } finally {
        setLoading(false);
      }
    };

    const updateRegisterField = <K extends keyof RegisterForm>(key: K, value: RegisterForm[K]) => {
      setRegisterForm((prev) => ({ ...prev, [key]: value }));
    };

  return (
    <div className="fixed inset-0 z-[5000] bg-black flex overflow-hidden">
      <div className="w-full h-full flex flex-col lg:flex-row">

        <div className="flex lg:w-[50%] flex-col items-center justify-center relative bg-black overflow-hidden border-r border-white/5">
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
               style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

          <div className="relative z-10">
            <img
              src={radarLogo}
              alt="Mozaic Logo"
              className="w-[580px] max-w-full h-auto drop-shadow-[0_25px_50px_rgba(0,0,0,0.1)] select-none rounded-2xl"
            />
          </div>
        </div>

        <div className="w-full lg:w-[50%] flex flex-col items-center justify-center p-8 md:p-12 bg-black relative overflow-y-auto">
          {mode === 'LOGIN' ? (
            <div className="w-full max-w-[360px] animate-slide-up">
              <div className="mb-12">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-8 w-px bg-slate-200"></div>
                  <h2 className="text-3xl font-serif font-black text-white tracking-tight leading-none">
                    Welcome Back!
                  </h2>
                </div>
                <p className="text-slate-400 font-medium text-sm">
                  Enter secure credentials to access your analytics dashboard.
                </p>
              </div>

              <form
                onSubmit={e => {
                  e.preventDefault();
                  step === 'EMAIL' ? requestOTP() : verifyOTP();
                }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
                    Email Address
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-300 group-focus-within:text-slate-900 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                          d="M16 12a4 4 0 10-8 0 4 4 0 008 0z"
                        />
                      </svg>
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 transition-all text-slate-900 font-bold placeholder-slate-300"
                      placeholder="email@domain.ca"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                {step === 'OTP' && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      One-Time Passcode
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                      className="w-full px-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 transition-all text-slate-900 font-bold text-center tracking-[0.5em] placeholder-slate-300"
                      placeholder="000000"
                      required
                    />
                  </div>
                )}

                {infoMsg && <div className="bg-slate-100 text-slate-700 text-xs font-semibold px-4 py-3 rounded-xl">{infoMsg}</div>}
                {error && <div className="bg-red-50 text-red-600 text-xs font-bold px-4 py-3 rounded-xl border border-red-100">{error}</div>}

                <button disabled={loading} className="w-full bg-white text-slate-950 py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-100 transition-all disabled:opacity-50">
                  {loading ? 'Please wait…' : step === 'EMAIL' ? 'Get OTP' : 'Verify & Sign In'}
                </button>
              </form>

                  <button
                      type="button"
                      onClick={() => {
                        setMode('REGISTER');
                        setError('');
                        setInfoMsg('');
                      }}
                      className="mt-4 w-full rounded-2xl bg-emerald-500 py-4 text-sm font-black uppercase tracking-widest text-white transition-all hover:bg-emerald-400 disabled:opacity-50"
                    >
                      Create Account
                      <span className="ml-2 transition-transform duration-300 group-hover:translate-x-1">
                        →
                      </span>
                    </button>
            </div>
          ) : (
            <div className="w-full max-w-[620px] animate-slide-up">
              <button
                type="button"
                onClick={() => { setMode('LOGIN'); setError(''); }}
                className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <span aria-hidden="true">←</span>
                Back to sign in
              </button>
                <div className="mb-6 rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-900/90 to-emerald-950/20 p-5 shadow-2xl backdrop-blur-xl">
                  <div className="inline-flex items-center rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1">
                    <p className="text-[9px] font-black uppercase tracking-[0.28em] text-emerald-300">
                      New Profile Request
                    </p>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    Submit your profile for administrator approval. You’ll receive a confirmation email once reviewed.
                  </p>
                </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitRegistration();
              }}
              className="grid grid-cols-1 gap-4 rounded-[2.25rem] border border-white/10 bg-white/[0.03] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl md:grid-cols-2"
            >
            <input
              type="email"
              required={true}
              placeholder="john@radarre.com"
              value={registerForm.email}
              onChange={(e) => updateRegisterField('email', e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-semibold text-white placeholder:text-white/45 outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
            />

            <input
              placeholder="John Anderson"
              required={true}
              value={registerForm.fullName}
              onChange={(e) => updateRegisterField('fullName', e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-semibold text-white placeholder:text-white/45 outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
            />

            <input
              placeholder="+1  (587) 555-0192"
              value={registerForm.phoneNumber}
              required={true}
              onChange={(e) => updateRegisterField('phoneNumber', e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-semibold text-white placeholder:text-white/45 outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
            />

            <input
              placeholder="Mozaic Realty Group"
              value={registerForm.company}
              required={true}
              onChange={(e) => updateRegisterField('company', e.target.value)}
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-semibold text-white placeholder:text-white/45 outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
            />

            <select
              value={registerForm.professionalRole || ''}
              required
              onChange={(e) =>
                updateRegisterField(
                  'professionalRole',
                  e.target.value as RegisterForm['professionalRole']
                )
              }
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-bold text-white outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
            >
              <option value="" disabled hidden>
                Professional Role *
              </option>
              <option value="Agent" className="bg-slate-950 text-white">Agent</option>
              <option value="Buyer Client" className="bg-slate-950 text-white">Buyer Client</option>
              <option value="Property Builder" className="bg-slate-950 text-white">Property Builder</option>
            </select>

            <select
              required
              value={registerForm.accessRole}
              onChange={(e) =>
                updateRegisterField(
                  'accessRole',
                  e.target.value as RegisterForm['accessRole']
                )
              }
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-bold text-white outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
            >
              <option value="" disabled hidden>
                Access Role *
              </option>
              <option value="Agent" className="bg-slate-950 text-white">
                Agent
              </option>
              <option value="Builder/Client" className="bg-slate-950 text-white">
                Builder/Client
              </option>
            </select>
              <input
                placeholder="Location"
                value={registerForm.location}
                onChange={(e) => updateRegisterField('location', e.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm font-semibold text-white placeholder:text-white/55 outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
              />

              <div className="rounded-2xl border border-dashed border-white/10 bg-black/30 p-3">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    updateRegisterField('profilePhoto', event.target.files?.[0] ?? null)
                  }
                  className="w-full cursor-pointer text-sm font-semibold text-white/60
                  file:mr-4 file:rounded-xl file:border-0 file:bg-cyan-500
                  file:px-4 file:py-2.5 file:text-xs file:font-black
                  file:uppercase file:tracking-wider file:text-white
                  hover:file:bg-cyan-400"
                />
              </div>

              {error && (
                <div className="md:col-span-2 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs font-bold text-red-300">
                  {error}
                </div>
              )}

              <button
                disabled={loading}
                className="md:col-span-2 mt-3 w-full rounded-2xl bg-cyan-500 py-4 text-sm font-black uppercase tracking-[0.2em] text-white shadow-lg shadow-cyan-500/20 transition-all hover:bg-cyan-400 disabled:opacity-50"
              >
                {loading ? 'Submitting…' : 'Create Profile & Request Approval'}
              </button>
            </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Input = ({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) => (
  <div className="space-y-2">
    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
    <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={label.includes('*')} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold text-white outline-none transition focus:border-white/30 focus:ring-4 focus:ring-white/5" />
  </div>
);

const Select = ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) => (
  <div className="space-y-2">
    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
    <select value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold text-white outline-none transition focus:border-white/30 focus:ring-4 focus:ring-white/5">
      {options.map(([valueOption, labelOption]) => <option key={valueOption} value={valueOption}>{labelOption}</option>)}
    </select>
  </div>
);
