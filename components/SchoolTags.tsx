import React from 'react';

export function SchoolTags({ value, category, fallback = 'Not specified' }: {
  value?: string | null;
  category: number;
  fallback?: string;
}) {
  const names = (value || '').split(',').map(name => name.trim()).filter(Boolean);
  const color = category === 0
    ? 'bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200'
    : 'bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-200';
  return <span className="mt-2 flex flex-wrap gap-2">{(names.length ? names : [fallback]).map((name, index) => <span key={`${name}-${index}`} className={`inline-flex rounded-lg px-3 py-1.5 text-sm font-semibold leading-6 ${color}`}>{name}</span>)}</span>;
}
