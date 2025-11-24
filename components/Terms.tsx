import React from 'react';
import { TERMS_TEXT } from '../constants';

export const Terms: React.FC = () => {
  return (
    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors duration-300">
      <h3 className="text-sm font-bold font-serif text-slate-900 dark:text-white uppercase tracking-wider mb-4 flex items-center">
        <svg className="w-4 h-4 mr-2 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        Terms & Conditions
      </h3>
      <ul className="space-y-2">
        {TERMS_TEXT.map((term, index) => (
          <li key={index} className="text-sm text-slate-600 dark:text-slate-300 flex items-start">
            <span className="mr-2 text-emerald-400 dark:text-emerald-500">•</span>
            {term}
          </li>
        ))}
      </ul>
      <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 text-xs text-slate-400 dark:text-slate-500">
        Disclaimer: This dashboard is not intended to solicit business from clients already engaged in contract with other real estate agents.
      </div>
    </div>
  );
};