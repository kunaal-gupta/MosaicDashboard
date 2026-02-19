import React, { useEffect, useMemo, useState } from 'react';

interface AnalyticsDisclaimerProps {
  storageKey: string;
  className?: string;
}

const DISCLAIMER_COPY =
  'This dashboard displays listing activity from the past 90 days, sourced from Paragon RAE. Data is updated periodically and is subject to change.';

export const AnalyticsDisclaimer: React.FC<AnalyticsDisclaimerProps> = ({ storageKey, className = '' }) => {
  const [isVisible, setIsVisible] = useState(false);

  const localStorageKey = useMemo(() => `analytics-disclaimer:${storageKey}`, [storageKey]);

  useEffect(() => {
    const alreadySeen = localStorage.getItem(localStorageKey) === 'seen';
    if (!alreadySeen) {
      setIsVisible(true);
    }
  }, [localStorageKey]);

  useEffect(() => {
    if (!isVisible) return;

    const timer = window.setTimeout(() => {
      setIsVisible(false);
      localStorage.setItem(localStorageKey, 'seen');
    }, 7000);

    return () => window.clearTimeout(timer);
  }, [isVisible, localStorageKey]);

  const closeDisclaimer = () => {
    setIsVisible(false);
    localStorage.setItem(localStorageKey, 'seen');
  };

  if (!isVisible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative overflow-hidden rounded-xl border border-sky-300/70 bg-gradient-to-r from-sky-50 to-indigo-50 px-4 py-3 pr-10 text-sm text-slate-800 shadow-md dark:border-sky-500/40 dark:from-sky-950/60 dark:to-indigo-950/40 dark:text-slate-100 ${className}`.trim()}
    >
      <p className="leading-relaxed">
        <span className="font-extrabold tracking-wide text-sky-800 dark:text-sky-300">Data Disclaimer:</span>{' '}
        {DISCLAIMER_COPY}
      </p>
      <button
        type="button"
        onClick={closeDisclaimer}
        aria-label="Close data disclaimer"
        className="absolute right-3 top-3 rounded-full p-1 text-slate-500 transition hover:bg-white/80 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        ✕
      </button>
    </div>
  );
};
