import React, { useState } from 'react';
import { User } from '../types';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ isOpen, users, onClose, onLogin }) => {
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

        // 🔑 store JWT (proof of identity)
        localStorage.setItem('mozaic_token', data.token);

        // UI convenience only
        onLogin(data.user);

        setUsername('');
        setPassword('');
      } catch (err) {
        setError('Unable to connect to server');
      }
    };

  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      {/* Background Gradient Effect */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
         <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-emerald-500/10 dark:bg-emerald-500/5 rounded-full blur-[100px]"></div>
         <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-[100px]"></div>
      </div>

      <div className="relative bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm p-10 shadow-2xl animate-scale-in border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-2xl flex items-center justify-center mb-4 text-white shadow-lg shadow-emerald-500/30">
                <span className="font-serif font-bold text-2xl">M</span>
            </div>
            <h2 className="text-2xl font-bold font-serif text-slate-900 dark:text-white text-center">Mozaic Portal</h2>
            <p className="text-sm text-slate-500 text-center mt-2">Sign in to access your dashboard.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-5">
            <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Email / Username</label>
                <input 
                    type="text" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white"
                    placeholder="name@company.com"
                    autoFocus
                />
            </div>
            <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Password</label>
                <input 
                    type="password" 
                    value={password}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        setError('');
                    }}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white"
                    placeholder="••••••••"
                />
            </div>
            {error && <p className="text-red-500 text-xs mt-2 font-bold text-center bg-red-50 dark:bg-red-900/20 py-3 rounded-xl border border-red-100 dark:border-red-900/50">{error}</p>}
            
            <button type="submit" className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-3.5 rounded-xl hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all">
                Sign In
            </button>
        </form>
        
        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 text-center">
            <p>Protected System. Authorized Access Only.</p>
        </div>
      </div>
    </div>
  );
};
