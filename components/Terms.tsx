
import React from 'react';
import { useConfig } from '../contexts/ConfigContext';

export const Terms: React.FC = () => {
  const { config } = useConfig();
  const terms = config.terms;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-slate-800 flex flex-col h-full">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
        <div>
            <h3 className="text-lg font-serif font-bold text-slate-900 dark:text-white leading-none">Essential Info</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-wide font-medium">Terms & Conditions</p>
        </div>
      </div>

      <div className="flex-1 space-y-5">
        {terms.map((term, index) => (
          <div key={index} className="flex gap-4 group">
            <div className="flex-shrink-0 mt-0.5">
                <div className="w-5 h-5 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center group-hover:border-emerald-500 transition-colors bg-slate-50 dark:bg-slate-800">
                    <svg className="w-2.5 h-2.5 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                {term}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700/50">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
            Disclaimer
          </p>

          <ul className="list-disc pl-5 space-y-1 text-xs text-slate-500 dark:text-slate-400 italic leading-relaxed">
            <li>
              This dashboard is not intended to solicit business from clients currently under contract with another licensed real estate professional.
            </li>
            <li>
              Pricing, possession timelines and property specifications are subject to change and should be independently verified with a licensed real estate professional.
            </li>
            <li>
              Analytics reflect listing activity from the previous 90 days sourced from Paragon RAE and are updated periodically.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
