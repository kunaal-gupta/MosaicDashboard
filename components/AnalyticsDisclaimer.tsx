import React from 'react';

interface AnalyticsDisclaimerProps {
  className?: string;
}

export const AnalyticsDisclaimer: React.FC<AnalyticsDisclaimerProps> = ({ className = '' }) => {
  return (
    <p className={`text-xs text-slate-500 dark:text-slate-400 ${className}`.trim()}>
      Disclaimer: Analytics shown reflects the last 90 days of data pulled from Paragon RAE.
    </p>
  );
};
