
import React, { useState } from 'react';
import { User } from '../types';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ isOpen, onClose, onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch('http://localhost:3001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: username,
          password,
        }),
      });

      if (!res.ok) {
        setError('Invalid Email or Password');
        return;
      }

      const data = await res.json();

      // 🔑 store JWT
      localStorage.setItem('mozaic_token', data.token);

      onLogin(data.user);

      setUsername('');
      setPassword('');
    } catch (err) {
      setError('Unable to connect to server');
    }
  };

  return (
    <div className="fixed inset-0 z-[5000] bg-white flex overflow-hidden">
      <div className="w-full h-full flex flex-col lg:flex-row">

        {/* ================= LEFT BRAND PANEL (70%) ================= */}
        <div className="hidden lg:flex lg:w-[60%] flex-col items-center justify-center relative bg-white overflow-hidden border-r border-slate-100">
          {/* Professional Background Elements */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
               style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

          <div className="relative z-10 animate-scale-in">
            <img
              src="/assets/Radar.jpeg"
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
        <div className="w-full lg:w-[40%] flex flex-col items-center justify-center p-8 md:p-12 bg-white relative">

          <div className="w-full max-w-[360px] animate-slide-up">
            {/* Form Header */}
            <div className="mb-12">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-slate-200">
                  <span className="font-serif font-black text-xl">R</span>
                </div>
                <div className="h-8 w-px bg-slate-200"></div>
                <h2 className="text-3xl font-serif font-black text-slate-900 tracking-tight leading-none">
                  Portal Login
                </h2>
              </div>
              <p className="text-slate-500 font-medium text-sm">
                Enter secure credentials to access your analytics dashboard.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
                  Username
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-300 group-focus-within:text-slate-900 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.206" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 transition-all text-slate-900 font-bold placeholder-slate-300"
                    placeholder="email@domain.ca"
                    autoFocus
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center ml-1">
                  <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest">
                    Security Key
                  </label>

                </div>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-300 group-focus-within:text-slate-900 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-slate-900/5 focus:border-slate-900 transition-all text-slate-900 font-bold placeholder-slate-300"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-3 bg-red-50 p-4 rounded-xl border border-red-100 animate-shake">
                  <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-red-600 text-[10px] font-black uppercase tracking-tight">{error}</p>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-slate-900 text-white font-black py-4 rounded-2xl shadow-2xl shadow-slate-900/10 hover:bg-black hover:-translate-y-0.5 active:scale-95 transition-all text-lg tracking-tight"
              >
                Sign In to Radar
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
