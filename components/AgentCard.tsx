import React from 'react';
import { AGENT_DATA } from '../constants';

export const AgentCard: React.FC = () => {
  return (
    <div className="group bg-white dark:bg-slate-800 rounded-xl shadow-md border border-slate-100 dark:border-slate-700 overflow-hidden transition-all duration-500 hover:shadow-2xl hover:shadow-emerald-900/10 hover:-translate-y-2">
      <div className="h-24 bg-gradient-to-r from-slate-800 to-slate-900 dark:from-black dark:to-slate-900 relative overflow-hidden">
        {/* Subtle shimmer effect on background */}
        <div className="absolute inset-0 bg-white/5 skew-x-12 -translate-x-full group-hover:animate-[shimmer_2s_infinite]"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-white dark:bg-slate-800 rounded-t-3xl transition-colors duration-300"></div>
      </div>
      <div className="px-6 pb-6 -mt-12 relative text-center">
        <div className="relative inline-block">
          <div className="w-24 h-24 rounded-full overflow-hidden ring-4 ring-white dark:ring-slate-700 shadow-lg mx-auto bg-slate-200 transition-transform duration-500 group-hover:scale-105">
            <img 
              src={AGENT_DATA.imageUrl} 
              alt={AGENT_DATA.name} 
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
          </div>
          <div className="absolute bottom-1 right-1 bg-emerald-500 text-white p-1 rounded-full ring-2 ring-white dark:ring-slate-800 animate-bounce" style={{ animationDuration: '3s' }} title="Verified Agent">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
            </svg>
          </div>
        </div>
        
        <h2 className="mt-3 text-xl font-semibold font-serif text-slate-900 dark:text-white">{AGENT_DATA.name}</h2>
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide mt-1">{AGENT_DATA.title}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">{AGENT_DATA.brokerage}</p>
        <p className="text-sm text-slate-400 dark:text-slate-500">{AGENT_DATA.location}</p>
        
        <div className="mt-6 space-y-3">
          <a 
            href={`tel:${AGENT_DATA.phone}`}
            className="flex items-center justify-center w-full px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-sm font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
            {AGENT_DATA.phone}
          </a>
          <a 
            href={`mailto:${AGENT_DATA.email}`}
            className="flex items-center justify-center w-full px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-all shadow-lg shadow-slate-900/10 hover:shadow-slate-900/20 hover:scale-[1.02] active:scale-[0.98]"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Email Agent
          </a>
        </div>
      </div>
    </div>
  );
};