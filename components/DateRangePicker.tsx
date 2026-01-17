import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import {useEffect, useRef, useState} from "react";

type DateRange = {
  from?: Date;
  to?: Date;
};

export const DateRangePicker = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: DateRange;
  onChange: (v: DateRange) => void;
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // ✅ Outside click handler (SAFE)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const format = (d?: Date) =>
    d ? d.toLocaleDateString('en-CA') : '—';

  return (
    <div ref={ref} className="relative">
      <label className="block text-[11px] uppercase tracking-widest text-slate-400 mb-2">
        {label}
      </label>

      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="
          w-full h-11 px-4
          flex items-center justify-between
          rounded-lg
          bg-slate-800
          border border-slate-700
          text-sm text-white
          hover:border-pink-500
          focus:outline-none focus:ring-2 focus:ring-pink-500/40
        "
      >
        <span className="truncate">
          {value.from || value.to
            ? `${format(value.from)} → ${format(value.to)}`
            : 'Select date range'}
        </span>

        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </button>

      {/* Calendar */}
      {open && (
        <div className="
          absolute z-50 mt-2 p-4
          rounded-2xl
          bg-slate-900
          border border-slate-700
          shadow-2xl
        ">
          <DayPicker
            mode="range"
            selected={value}
            onSelect={onChange}
            numberOfMonths={2}
            className="text-slate-200"
            classNames={{
              months: 'flex gap-6',
              month: 'space-y-4',
              caption: 'flex justify-center text-sm font-bold text-white',
              nav_button: 'text-slate-400 hover:text-white',
              table: 'w-full border-collapse',
              head_cell: 'text-[10px] uppercase text-slate-500',
              cell: 'text-center',
              day: 'w-9 h-9 rounded-md hover:bg-slate-700',
              day_selected: 'bg-pink-600 text-white',
              day_range_middle: 'bg-pink-600/20',
              day_today: 'border border-pink-500',
            }}
          />

          {/* Footer */}
          <div className="flex justify-between items-center mt-4">
            <button
              onClick={() => onChange({})}
              className="text-xs text-pink-400 hover:underline"
            >
              Clear dates
            </button>

            <button
              onClick={() => setOpen(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
