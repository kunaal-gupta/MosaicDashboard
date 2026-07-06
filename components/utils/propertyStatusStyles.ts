export const getPropertyStatusBadgeClass = (status?: string | null) => {
  switch (String(status ?? '').trim().toLowerCase()) {
    case 'active':
      return 'bg-emerald-700 text-white border-emerald-800 dark:bg-emerald-600 dark:text-white dark:border-emerald-500';
    case 'pending':
      return 'bg-amber-600 text-white border-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-400';
    case 'sold':
      return 'bg-red-700 text-white border-red-800 dark:bg-red-600 dark:text-white dark:border-red-500';
    case 'expired':
      return 'bg-slate-700 text-white border-slate-800 dark:bg-slate-600 dark:text-white dark:border-slate-500';
    default:
      return 'bg-slate-700 text-white border-slate-800 dark:bg-slate-600 dark:text-white dark:border-slate-500';
  }
};

export const formatPropertyStatusLabel = (status?: string | null) => {
  const normalized = String(status ?? '').trim().toLowerCase();
  if (!normalized) return '—';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

export const propertyStatusBadgeClass = (status?: string | null, extraClass = '') =>
  `inline-flex items-center rounded-full border font-bold normal-case tracking-normal shadow-sm ${getPropertyStatusBadgeClass(status)} ${extraClass}`.trim();
