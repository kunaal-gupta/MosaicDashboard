import React from 'react';

type PropertySearchDetailsProps = {
  property: {
    zeroLotLine?: boolean | null;
    denLevel?: string | null;
    separateEntrance?: boolean | null;
    landscaped?: string | boolean | null;
    yearBuilt?: number | null;
    basement?: string | null;
    basementDevelopment?: string | null;
    propertyStyle?: string | null;
    buildingType?: string | null;
    propertyClass?: string | null;
  };
  compact?: boolean;
};

const displayValue = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  return String(value);
};

const displayBoolean = (value: boolean | string | null | undefined) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  const normalized = value.trim().toLowerCase();
  if (['true', 'yes', 'y', '1'].includes(normalized)) return 'Yes';
  if (['false', 'no', 'n', '0'].includes(normalized)) return 'No';
  return value;
};

const displayBasement = (basement?: string | null, development?: string | null) => {
  const values = [basement, development]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));

  return values.length ? values.join(' • ') : '—';
};

export const PropertySearchDetails: React.FC<PropertySearchDetailsProps> = ({ property, compact = false }) => {
  const details = [
    ['Zero Lot Line', displayBoolean(property.zeroLotLine)],
    ['Den Level', displayValue(property.denLevel)],
    ['Side Entry', displayBoolean(property.separateEntrance)],
    ['Landscaped', displayBoolean(property.landscaped)],
    ['Year Built', displayValue(property.yearBuilt)],
    ['Basement', displayBasement(property.basement, property.basementDevelopment)],
    ['Property Style', displayValue(property.propertyStyle)],
    ['Building Type', displayValue(property.buildingType)],
    ['Property Class', displayValue(property.propertyClass)],
  ];

  return (
    <dl className={`grid grid-cols-2 gap-x-3 ${compact ? 'gap-y-1.5' : 'gap-y-2 border-y border-slate-100 py-3 dark:border-slate-700/70'}`}>
      {details.map(([label, value]) => (
        <div key={label} className={label === 'Basement' ? 'col-span-2' : undefined}>
          <dt className={`${compact ? 'text-[8px]' : 'text-[9px]'} font-black uppercase tracking-wider text-slate-400`}>{label}</dt>
          <dd className={`${compact ? 'text-[10px]' : 'text-xs'} mt-0.5 font-semibold text-slate-700 dark:text-slate-200`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
};
