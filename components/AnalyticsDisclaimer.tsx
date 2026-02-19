import React from 'react';

interface AnalyticsDisclaimerProps {
  className?: string;
}

export const AnalyticsDisclaimer: React.FC<AnalyticsDisclaimerProps> = ({ className = '' }) => {
  return (
    <div
      role="note"
      className={`rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs font-semibold leading-relaxed text-amber-900 shadow-sm dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100 ${className}`.trim()}
    >
      <span className="font-extrabold tracking-wide">Data Disclaimer:</span>{' '}
      This dashboard displays listing activity from the past 90 days, sourced from Paragon RAE. Data is updated periodically and is subject to change.
    </div>
  );
};
