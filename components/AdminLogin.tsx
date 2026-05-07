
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
  professionalRole: 'Agent' | 'Buyer Client' | 'Property Builder';
  location: string;
  accessRole: 'Agent' | 'Builder/Client';
  profilePhoto: File | null;
};

const initialRegisterForm: RegisterForm = {
  email: '',
  fullName: '',
  phoneNumber: '',
  company: '',
  professionalRole: 'Agent',
  location: '',
  accessRole: 'Agent',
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
          <div className="w-full max-w-[520px] animate-slide-up">
            <div className="mb-8">
              <div className="inline-flex rounded-2xl border border-white/10 bg-white/5 p-1 text-sm font-bold text-slate-300">
                <button type="button" onClick={() => { setMode('LOGIN'); setError(''); }} className={`rounded-xl px-4 py-2 transition ${mode === 'LOGIN' ? 'bg-white text-slate-950' : 'hover:text-white'}`}>Sign in</button>
                <button type="button" onClick={() => { setMode('REGISTER'); setError(''); }} className={`rounded-xl px-4 py-2 transition ${mode === 'REGISTER' ? 'bg-white text-slate-950' : 'hover:text-white'}`}>Create profile</button>
              </div>
              <h2 className="mt-6 text-3xl font-serif font-black text-white tracking-tight leading-none">
                {mode === 'LOGIN' ? 'Welcome Back!' : 'Request Access'}
              </h2>
              <p className="mt-3 text-slate-400 font-medium text-sm">
                {mode === 'LOGIN' ? 'Enter secure credentials to access your analytics dashboard.' : 'Create your profile and an administrator will review your access request.'}
              </p>
            </div>

            {mode === 'LOGIN' ? (
              <form
                onSubmit={e => {
                  e.preventDefault();
                  step === 'EMAIL' ? requestOTP() : verifyOTP();
                }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full px-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 transition-all text-slate-900 font-bold placeholder-slate-300"
                    placeholder="email@domain.ca"
                    required
                    autoFocus
                  />
                </div>

                {step === 'OTP' && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">One-Time Passcode</label>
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
                  {loading ? 'Please wait…' : step === 'EMAIL' ? 'Send Login Code' : 'Verify & Sign In'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  submitRegistration();
                }}
                className="grid grid-cols-1 gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2"
              >
                <Input label="Email *" type="email" value={registerForm.email} onChange={(value) => updateRegisterField('email', value)} />
                <Input label="Full Name *" value={registerForm.fullName} onChange={(value) => updateRegisterField('fullName', value)} />
                <Input label="Phone Number *" value={registerForm.phoneNumber} onChange={(value) => updateRegisterField('phoneNumber', value)} />
                <Input label="Company *" value={registerForm.company} onChange={(value) => updateRegisterField('company', value)} />
                <Select label="Professional Role *" value={registerForm.professionalRole} onChange={(value) => updateRegisterField('professionalRole', value as RegisterForm['professionalRole'])} options={[['Agent', 'Agent'], ['Buyer Client', 'Buyer Client'], ['Property Builder', 'Property Builder']]} />
                <Select label="Access Role *" value={registerForm.accessRole} onChange={(value) => updateRegisterField('accessRole', value as RegisterForm['accessRole'])} options={[['Agent', 'Agent'], ['Builder/Client', 'Buyer Client']]} />
                <Input label="Location" value={registerForm.location} onChange={(value) => updateRegisterField('location', value)} />
                <div className="space-y-2">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Profile Photo</label>
                  <input type="file" accept="image/*" onChange={(event) => updateRegisterField('profilePhoto', event.target.files?.[0] ?? null)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-semibold text-slate-200 file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-slate-950" />
                </div>
                {error && <div className="md:col-span-2 bg-red-500/10 text-red-300 text-xs font-bold px-4 py-3 rounded-xl border border-red-500/20">{error}</div>}
                <button disabled={loading} className="md:col-span-2 w-full bg-white text-slate-950 py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-100 transition-all disabled:opacity-50">
                  {loading ? 'Submitting…' : 'Create Profile & Request Approval'}
                </button>
              </form>
            )}
          </div>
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
