import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  LayoutGrid,
  List,
  X,
} from 'lucide-react';
import { reportLogos, type ReportLogo } from './reportLogos';

export type ReportDataScope = 'all' | 'filtered';
export type ReportLayout = 'list' | 'tiles';
export type ReportProgress = (percentage: number) => Promise<void>;

interface ReportDownloadDialogProps {
  open: boolean;
  filteredCount: number;
  allCount: number;
  defaultLayout: ReportLayout;
  accent?: 'emerald' | 'pink';
  onClose: () => void;

  onDownload: (
    scope: ReportDataScope,
    layout: ReportLayout,
    logo: ReportLogo,
    reportProgress: ReportProgress
  ) => Promise<void> | void;
}

export const ReportDownloadDialog: React.FC<
  ReportDownloadDialogProps
> = ({
  open,
  filteredCount,
  allCount,
  accent = 'emerald',
  defaultLayout,
  onClose,
  onDownload,
}) => {
  const [scope, setScope] =
    useState<ReportDataScope>('filtered');

  const [layout, setLayout] =
    useState<ReportLayout>(defaultLayout);

  const [logo, setLogo] = useState<ReportLogo>('radar');

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const isGenerating = progress !== null;
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      setLayout(defaultLayout);
      dialog.showModal();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open, defaultLayout]);

  useEffect(() => {
    if (!open) setError('');
  }, [open]);

  const handleDownload = async () => {
    if (isGenerating) return;
    setError('');
    const reportProgress: ReportProgress = async percentage => {
      setProgress(percentage);
      // Let the browser paint the update before synchronous PDF work.
      await new Promise(resolve => window.setTimeout(resolve, 40));
    };

    try {
      await reportProgress(10);
      await onDownload(scope, layout, logo, reportProgress);
      setProgress(100);
      await new Promise(resolve => window.setTimeout(resolve, 350));
      onClose();
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      setError(error instanceof Error && error.message
        ? error.message
        : 'Could not generate the PDF. Please try again.');
    } finally {
      setProgress(null);
    }
  };

  const accentStyles =
    accent === 'pink'
      ? {
          icon:
            'bg-pink-50 text-pink-600 dark:bg-pink-500/10 dark:text-pink-300',

          selected:
            'border-pink-500 bg-pink-50/70 ring-1 ring-pink-500/10 dark:border-pink-500 dark:bg-pink-500/10',

          check:
            'bg-pink-600 text-white',

          button:
            'bg-pink-600 hover:bg-pink-700 focus:ring-pink-500',
        }
      : {
          icon:
            'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',

          selected:
            'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/10 dark:border-emerald-500 dark:bg-emerald-500/10',

          check:
            'bg-emerald-600 text-white',

          button:
            'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500',
        };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="report-download-title"
      onCancel={event => {
        event.preventDefault();
        if (!isGenerating) onClose();
      }}
      onClick={event => {
        if (event.target === event.currentTarget && !isGenerating) onClose();
      }}
      className="fixed inset-x-0 top-3 bottom-auto mx-auto my-0 w-[calc(100%-1.5rem)] max-w-xl overflow-visible rounded-2xl bg-transparent p-0 backdrop:bg-slate-950/40 backdrop:backdrop-blur-[2px] sm:top-6"
    >
      <section className="flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.28)] sm:max-h-[calc(100dvh-3rem)] dark:border-slate-700/80 dark:bg-slate-900">
      {/* Header */}
      <div
        className="
          flex shrink-0 items-start justify-between
          border-b border-slate-100
          px-4 py-4

          sm:px-6
          sm:py-5

          dark:border-slate-800
        "
      >
        <div className="flex min-w-0 items-start gap-3 sm:gap-3.5">
          <div
            className={`
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-xl
              sm:h-11 sm:w-11
              ${accentStyles.icon}
            `}
          >
            <FileText className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <h2
              id="report-download-title"
              className="text-base font-bold text-slate-950 dark:text-white"
            >
              Export report
            </h2>

            <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm dark:text-slate-400">
              Choose the data, layout, and logo for your PDF.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={isGenerating}
          aria-label="Close export dialog"
          className="
            ml-2 flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg
            text-slate-400
            transition
            hover:bg-slate-100
            hover:text-slate-700
            dark:hover:bg-slate-800
            dark:hover:text-slate-200
          "
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable content */}
      <fieldset
        disabled={isGenerating}
        className="
          flex-1
          space-y-5
          overflow-y-auto
          overscroll-contain
          px-4 py-4

          sm:space-y-6
          sm:px-6
          sm:py-5
        "
      >
        {/* Data Scope */}
        <div>
          <div className="mb-3">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Data to include
            </p>

            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select which properties should appear in the report.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setScope('filtered')}
              className={`
                group relative
                min-h-[104px]
                rounded-xl
                border
                p-3.5
                text-left
                transition-all
                duration-200

                sm:min-h-0
                sm:p-4

                ${
                  scope === 'filtered'
                    ? accentStyles.selected
                    : `
                        border-slate-200
                        bg-white
                        hover:border-slate-300
                        hover:bg-slate-50
                        dark:border-slate-700
                        dark:bg-slate-900
                        dark:hover:border-slate-600
                        dark:hover:bg-slate-800/50
                      `
                }
              `}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Filtered data
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Current search and filter results
                  </p>
                </div>

                <SelectionIndicator
                  selected={scope === 'filtered'}
                  selectedClass={accentStyles.check}
                />
              </div>

              <div className="mt-3 flex items-baseline gap-1 sm:mt-4">
                <span className="text-lg font-black text-slate-950 sm:text-xl dark:text-white">
                  {filteredCount.toLocaleString()}
                </span>

                <span className="text-xs font-medium text-slate-500">
                  properties
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setScope('all')}
              className={`
                group relative
                min-h-[104px]
                rounded-xl
                border
                p-3.5
                text-left
                transition-all
                duration-200

                sm:min-h-0
                sm:p-4

                ${
                  scope === 'all'
                    ? accentStyles.selected
                    : `
                        border-slate-200
                        bg-white
                        hover:border-slate-300
                        hover:bg-slate-50
                        dark:border-slate-700
                        dark:bg-slate-900
                        dark:hover:border-slate-600
                        dark:hover:bg-slate-800/50
                      `
                }
              `}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    All data
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Export the complete property dataset
                  </p>
                </div>

                <SelectionIndicator
                  selected={scope === 'all'}
                  selectedClass={accentStyles.check}
                />
              </div>

              <div className="mt-3 flex items-baseline gap-1 sm:mt-4">
                <span className="text-lg font-black text-slate-950 sm:text-xl dark:text-white">
                  {allCount.toLocaleString()}
                </span>

                <span className="text-xs font-medium text-slate-500">
                  properties
                </span>
              </div>
            </button>
          </div>
        </div>

        <fieldset>
          <legend className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-200">
            PDF logo
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(reportLogos) as ReportLogo[]).map(option => (
              <label
                key={option}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-semibold text-slate-900 dark:text-white ${
                  logo === option ? accentStyles.selected : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="pdf-logo"
                  value={option}
                  checked={logo === option}
                  onChange={() => setLogo(option)}
                />
                {reportLogos[option].label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* PDF Layout */}
        <div>
          <div className="mb-3">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              PDF layout
            </p>

            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Choose how properties will be presented.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              aria-pressed={layout === 'list'}
              onClick={() => setLayout('list')}
              className={`
                flex min-h-[44px]
                items-center justify-center
                gap-1.5
                rounded-lg
                px-2.5 py-2.5
                text-xs
                font-semibold
                transition-all

                sm:gap-2
                sm:px-4
                sm:text-sm

                ${
                  layout === 'list'
                    ? `
                        bg-white
                        text-slate-950
                        shadow-sm
                        dark:bg-slate-700
                        dark:text-white
                      `
                    : `
                        text-slate-500
                        hover:text-slate-800
                        dark:text-slate-400
                        dark:hover:text-slate-200
                      `
                }
              `}
            >
              <List className="h-4 w-4 shrink-0" />
              List view
            </button>

            <button
              type="button"
              aria-pressed={layout === 'tiles'}
              onClick={() => setLayout('tiles')}
              className={`
                flex min-h-[44px]
                items-center justify-center
                gap-1.5
                rounded-lg
                px-2.5 py-2.5
                text-xs
                font-semibold
                transition-all

                sm:gap-2
                sm:px-4
                sm:text-sm

                ${
                  layout === 'tiles'
                    ? `
                        bg-white
                        text-slate-950
                        shadow-sm
                        dark:bg-slate-700
                        dark:text-white
                      `
                    : `
                        text-slate-500
                        hover:text-slate-800
                        dark:text-slate-400
                        dark:hover:text-slate-200
                      `
                }
              `}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              Tiles view
            </button>
          </div>
        </div>
      </fieldset>

      {error && <p role="alert" className="px-4 pb-3 text-sm text-red-700 sm:px-6 dark:text-red-300">{error}</p>}
      {isGenerating ? (
        <div className="shrink-0 border-t border-slate-100 px-4 py-4 sm:px-6 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-sm font-semibold text-slate-950 dark:text-white">
              {progress === 100 ? 'PDF download started' : 'Creating your PDF'}
            </p>
            <span className="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="PDF generation progress"
            aria-valuenow={progress ?? undefined}
            className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-200 motion-reduce:transition-none ${accent === 'pink' ? 'from-pink-500 to-fuchsia-500' : 'from-emerald-500 to-teal-500'}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : (
      <div
        className="
          flex shrink-0
          flex-col-reverse
          gap-2
          border-t border-slate-100
          bg-slate-50/95
          px-4 py-3

          sm:flex-row
          sm:items-center
          sm:justify-end
          sm:gap-3
          sm:px-6
          sm:py-4

          dark:border-slate-800
          dark:bg-slate-900
        "
      >
        <button
          type="button"
          onClick={onClose}
          className="
            min-h-[44px]
            w-full
            rounded-lg
            px-4 py-2.5
            text-sm
            font-semibold
            text-slate-600
            transition
            hover:bg-slate-200/70
            hover:text-slate-900

            sm:w-auto

            dark:text-slate-300
            dark:hover:bg-slate-800
          "
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleDownload}
          className={`
            flex min-h-[44px]
            w-full
            items-center justify-center
            gap-2
            rounded-lg
            px-5 py-2.5
            text-sm font-bold
            text-white
            shadow-sm
            transition-all
            hover:shadow-md
            focus:outline-none
            focus:ring-2
            focus:ring-offset-2
            disabled:pointer-events-none
            disabled:opacity-70

            sm:w-auto
            sm:hover:-translate-y-0.5

            ${accentStyles.button}
          `}
        >
          <Download className="h-4 w-4" />
          Download PDF
        </button>
      </div>
      )}
    </section>
  </dialog>
);
};

/* -------------------------------------------------------
   Selection Indicator
------------------------------------------------------- */

const SelectionIndicator = ({
  selected,
  selectedClass,
}: {
  selected: boolean;
  selectedClass: string;
}) => (
  <span
    className={`
      flex h-5 w-5
      shrink-0
      items-center justify-center
      rounded-full
      border
      transition-all
      ${
        selected
          ? `${selectedClass} border-transparent`
          : `
              border-slate-300
              bg-white
              dark:border-slate-600
              dark:bg-slate-800
            `
      }
    `}
  >
    {selected && (
      <Check
        className="h-3 w-3"
        strokeWidth={3}
      />
    )}
  </span>
);
