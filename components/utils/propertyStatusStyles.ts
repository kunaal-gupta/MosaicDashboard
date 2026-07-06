export const getPropertyStatusBadgeClass = (status?: string | null) => {
  switch (String(status ?? '').trim().toLowerCase()) {
    case 'active':
      return 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/40';
    case 'pending':
      return 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/40';
    case 'sold':
      return 'bg-red-100 text-red-700 border-red-300 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/40';
    case 'expired':
      return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700';
  }
};

export const propertyStatusBadgeClass = (status?: string | null, extraClass = '') =>
  `inline-flex items-center rounded-full border font-bold uppercase tracking-wide shadow-sm ${getPropertyStatusBadgeClass(status)} ${extraClass}`.trim();
