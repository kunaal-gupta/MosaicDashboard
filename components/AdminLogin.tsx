
import React, { useState } from 'react';
import { User } from '../types';
import radarLogo from '../assets/Radar.png';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ isOpen, onClose, onLogin }) => {
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [step, setStep] = useState<'EMAIL' | 'OTP'>('EMAIL');
    const [infoMsg, setInfoMsg] = useState('');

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

  return (
    <div className="fixed inset-0 z-[5000] bg-black flex overflow-hidden">
      <div className="w-full h-full flex flex-col lg:flex-row">

        {/* ================= LEFT BRAND PANEL (70%) ================= */}
        <div className="flex lg:w-[50%] flex-col items-center justify-center relative bg-black overflow-hidden border-r border-white/5">
          {/* Professional Background Elements */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
               style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

          <div className="relative z-10 animate-scale-in">
            <img
              src={radarLogo}
              alt="Mozaic Logo"
              className="
                w-[580px]
                max-w-full
                h-auto
                drop-shadow-[0_25px_50px_rgba(0,0,0,0.1)]
                select-none
                rounded-2xl
              "
            />
          </div>

        </div>

        {/* ================= RIGHT LOGIN PANEL (30%) ================= */}
        <div className="w-full lg:w-[50%] flex flex-col items-center justify-center p-8 md:p-12 bg-black relative">

          <div className="w-full max-w-[360px] animate-slide-up">
            {/* Form Header */}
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
              {/* EMAIL */}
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

                    {infoMsg && (
                      <div className="bg-slate-100 text-slate-700 text-xs font-semibold px-4 py-3 rounded-xl">
                        {infoMsg}
                      </div>
                    )}
                </div>
              </div>

              {/* OTP (ONLY AFTER EMAIL STEP) */}
              {step === 'OTP' && (
                <div className="space-y-2">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
                    One-Time Passcode
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-300 group-focus-within:text-slate-900 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                    <input
                      type="text"
                      value={otp}
                      onChange={e => setOtp(e.target.value)}
                      className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 transition-all text-slate-900 font-bold placeholder-slate-300 tracking-widest"
                      placeholder="123456"
                      required
                    />
                  </div>
                </div>
              )}

              {/* ERROR */}
              {error && (
                <div className="flex items-center gap-3 bg-red-50 p-4 rounded-xl border border-red-100 animate-shake">
                  <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8v4m0 4h.01" />
                  </svg>
                  <p className="text-red-600 text-[10px] font-black uppercase tracking-tight">
                    {error}
                  </p>
                </div>
              )}

              {/* SUBMIT */}
            <button
              type="submit"
              className="
                w-full
                bg-white
                text-black
                font-black
                py-4
                rounded-2xl
                shadow-2xl shadow-black/30
                hover:bg-slate-200
                hover:-translate-y-0.5
                active:scale-95
                transition-all
                text-lg
                tracking-tight
              "
            >

                {step === 'EMAIL' ? 'Send Login Code' : 'Verify & Sign In'}
              </button>
            </form>

            <div className="mt-12 pt-8 border-t border-slate-50 flex items-center justify-between">
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
