
import React, { useEffect, useState } from 'react';
import { User } from '../types';
import radarLogo from '../assets/Radar.png';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
  title?: string;
  subtitle?: string;
  variant?: 'full' | 'compact';
  closeLabel?: string;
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

export const AdminLogin: React.FC<AdminLoginProps> = ({ isOpen, onClose, onLogin, title = "Welcome Back!", subtitle = "a f", variant = 'full', closeLabel = 'Browse inventory' }) => {
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [step, setStep] = useState<'EMAIL' | 'OTP'>('EMAIL');
    const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
    const [infoMsg, setInfoMsg] = useState('');
    const [registerForm, setRegisterForm] = useState<RegisterForm>(initialRegisterForm);

    const [error, setError] = useState('');


    const [loading, setLoading] = useState(false);
    const [resendDelay, setResendDelay] = useState(0);

    useEffect(() => {
      if (resendDelay <= 0) return;
      const timer = window.setTimeout(() => setResendDelay((seconds) => seconds - 1), 1000);
      return () => window.clearTimeout(timer);
    }, [resendDelay]);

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

        setInfoMsg('Login code sent. It usually arrives within 30 seconds. Check spam or resend if it does not.');
        setStep('OTP');
        setOtp('');
        setResendDelay(30);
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

  if (!isOpen) return null;

  const isCompact = variant === 'compact';
  const rootClass = isCompact
    ? 'fixed inset-0 z-[5000] flex items-start justify-center overflow-y-auto bg-slate-950/45 px-4 py-8 pt-24 backdrop-blur-md'
    : 'fixed inset-0 z-[5000] bg-black flex overflow-hidden';
  const shellClass = isCompact
    ? `relative w-full ${mode === 'REGISTER' ? 'max-w-2xl' : 'max-w-xl'} overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950 shadow-2xl shadow-black/40 ring-1 ring-emerald-300/10`
    : 'w-full h-full flex flex-col lg:flex-row';
  const formPanelClass = isCompact
    ? 'w-full flex flex-col items-center justify-center p-6 sm:p-8 bg-slate-950 relative overflow-y-auto'
    : 'w-full lg:w-[50%] flex flex-col items-center justify-center p-8 md:p-12 bg-black relative overflow-y-auto';

  return (
    <div className={rootClass}>
      <div className={shellClass}>

        {!isCompact && (
        <div className="flex lg:w-[50%] flex-col items-center justify-center relative bg-black overflow-hidden border-r border-white/5">
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
               style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: 'px 40px' }} />

          <div className="relative z-10">
            <img
              src={radarLogo}
              alt="Mozaic Logo"
              className="w-[580px] max-w-full h-auto drop-shadow-[0_25px_50px_rgba(0,0,0,0.1)] select-none rounded-2xl"
            />
          </div>
        </div>
        )}

        <div className={formPanelClass} >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-slate-300 transition hover:bg-white/10 hover:text-white sm:right-6 sm:top-6"
          >
            {closeLabel}
          </button>
          {mode === 'LOGIN' ? (
            <div className="w-full max-w-[320px] animate-slide-up">
              {isCompact && (
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.24em] text-emerald-200">
                  Sign-in required
                </div>
              )}
              <div className={isCompact ? 'mb-7' : 'mb-12'}>
                <div className="flex items-center gap-3 mb-2">
                  {/*<div className="h-8 w-px bg-slate-200"></div>*/}
                  <h2 className={`${isCompact ? 'text-2xl' : 'text-3xl'} font-serif font-black text-white tracking-tight leading-none`}>
                    {title}
                  </h2>
                </div>
                {/*<p className="text-slate-400 font-medium text-sm leading-6">*/}
                {/*  {subtitle}*/}
                {/*</p>*/}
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
                  {loading ? 'Please wait…' : step === 'EMAIL' ? 'Send Login Code' : 'Verify & Sign In'}
                </button>
                {step === 'OTP' && (
                  <button
                    type="button"
                    onClick={requestOTP}
                    disabled={loading || resendDelay > 0}
                    className="w-full text-xs font-bold text-slate-300 transition hover:text-white disabled:cursor-not-allowed disabled:text-slate-600"
                  >
                    {resendDelay > 0 ? `Resend code in ${resendDelay}s` : 'Resend login code'}
                  </button>
                )}
              </form>

              <div className="mt-8 rounded-2xl border-2 border-white/40 bg-red/[0.03] p-4 text-center">
                <p className="base text-slate-400">Do you want to register?</p>
                <button
                  type="button"
                  onClick={() => { setMode('REGISTER'); setError(''); setInfoMsg(''); }}
                  className="mt-2 text-base font-black text-white underline decoration-emerald-400/60 underline-offset-4 transition hover:text-emerald-300"
                >
                  Create a profile and request access
                </button>
              </div>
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

              <div className="mb-6 rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/30">
                <p className="text-[11px] font-black uppercase tracking-[0.28em] text-emerald-300">New profile request</p>
                <h2 className="mt-3 text-3xl font-serif font-black text-white tracking-tight">Create your Radar profile</h2>
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  Submit your profile for administrator approval. You will receive an email confirming your request is awaiting review.
                </p>
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  submitRegistration();
                }}
                className="grid grid-cols-1 gap-4 rounded-[2rem] border border-white/10 bg-white/[0.03] p-5 shadow-2xl shadow-black/20 md:grid-cols-2"
              >
                <Input label="Email *" type="email" value={registerForm.email} onChange={(value) => updateRegisterField('email', value)} />
                <Input label="Full Name *" value={registerForm.fullName} onChange={(value) => updateRegisterField('fullName', value)} />
                <Input
                  label="Phone Number *"
                  type="tel"
                  value={registerForm.phoneNumber}
                  onChange={(value) =>
                    updateRegisterField(
                      'phoneNumber',
                      value.replace(/\D/g, '').slice(0, 10)
                    )
                  }
                />
                  <Input label="Company *" value={registerForm.company} onChange={(value) => updateRegisterField('company', value)} />
                <Select label="Professional Role *" value={registerForm.professionalRole} onChange={(value) => updateRegisterField('professionalRole', value as RegisterForm['professionalRole'])} options={[["Agent", "Agent"], ["Buyer Client", "Buyer Client"], ["Property Builder", "Property Builder"]]} />
                <Select label="Access Role *" value={registerForm.accessRole} onChange={(value) => updateRegisterField('accessRole', value as RegisterForm['accessRole'])} options={[["Agent", "Agent"], ["Builder/Client", "Buyer Client"]]} />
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
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required={label.includes('*')}
      minLength={label.includes('Phone') ? 10 : undefined}
      maxLength={label.includes('Phone') ? 10 : undefined}
      pattern={label.includes('Phone') ? '[0-9]{10}' : undefined}
        onInvalid={(e) => {
    if (label.includes('Phone')) {
      e.currentTarget.setCustomValidity('Please enter a 10 digit phone number');
    }
  }}
  onInput={(e) => {
    e.currentTarget.setCustomValidity('');
  }}
      className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold text-white outline-none transition focus:border-white/30 focus:ring-4 focus:ring-white/5"
    />
  </div>
);

const Select = ({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) => (
  <div className="space-y-2">
    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
      {label}
    </label>

    <select
      value={value || ''}
      onChange={(event) => onChange(event.target.value)}
      required={label.includes('*')}
      className={`w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold outline-none transition focus:border-white/30 focus:ring-4 focus:ring-white/5 ${
        value ? 'text-white' : 'text-slate-500'
      }`}
    >
      <option value="" disabled>
        {label.includes('Professional')
          ? 'Choose Professional Role'
          : 'Choose Access Role'}
      </option>

      {options.map(([valueOption, labelOption]) => (
        <option
          key={valueOption}
          value={valueOption}
          className="bg-slate-900 text-white"
        >
          {labelOption}
        </option>
      ))}
    </select>
  </div>
);
