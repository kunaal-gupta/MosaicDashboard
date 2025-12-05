
import React, { useState } from 'react';
import { User } from '../types';

// Mock Auth Database (In a real app, this is backend logic)
export const MOCK_AUTH_DB: User[] = [
    { 
        id: '1', username: 'admin', password: 'password', role: 'SuperAdmin', 
        name: 'George Fahmy', email: 'g.fahmy@mozaic.ca', status: 'Active', lastActive: 'Now' 
    },
    { 
        id: '2', username: 'apex_admin', password: 'password', role: 'PartnerAdmin', partnerId: '1',
        name: 'David Miller', email: 'david@apexhomes.com', status: 'Active', lastActive: '1 hour ago' 
    },
    { 
        id: '3', username: 'apex_agent', password: 'password', role: 'Agent', partnerId: '1',
        name: 'Sarah Jenkins', email: 'sarah@apexhomes.com', status: 'Active', lastActive: '5 hours ago' 
    }
];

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Find user
    const user = MOCK_AUTH_DB.find(u => u.username === username && u.password === password);

    if (user) { 
      onLogin(user);
      setError('');
      setUsername('');
      setPassword('');
    } else {
      setError('Invalid Username or Password');
    }
  };

  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl w-full max-w-sm p-8 shadow-2xl animate-scale-in border border-slate-100 dark:border-slate-800">
        <div className="flex flex-col items-center mb-6">
            <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4 text-slate-600 dark:text-slate-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            </div>
            <h2 className="text-xl font-bold font-serif text-slate-900 dark:text-white text-center">Portal Access</h2>
            <p className="text-xs text-slate-500 text-center mt-1">Enter your credentials to continue.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 ml-1">USERNAME</label>
                <input 
                    type="text" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                    placeholder="Enter username"
                    autoFocus
                />
            </div>
            <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 ml-1">PASSWORD</label>
                <input 
                    type="password" 
                    value={password}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        setError('');
                    }}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                    placeholder="••••••••"
                />
            </div>
            {error && <p className="text-red-500 text-xs mt-2 font-medium text-center bg-red-50 dark:bg-red-900/20 py-2 rounded">{error}</p>}
            
            <button type="submit" className="w-full bg-slate-900 dark:bg-emerald-600 text-white font-bold py-3 rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-slate-900/20">
                Login
            </button>
        </form>
        <button onClick={onClose} className="w-full text-center text-xs text-slate-400 mt-6 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">Return to Dashboard</button>
        
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 text-center">
            Demo Logins:<br/>
            Super Admin: admin / password<br/>
            Partner: apex_admin / password
        </div>
      </div>
    </div>
  );
};
