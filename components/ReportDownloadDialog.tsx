import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  LayoutGrid,
  List,
  X,
} from 'lucide-react';

export type ReportDataScope = 'all' | 'filtered';
export type ReportLayout = 'list' | 'tiles';

interface ReportDownloadDialogProps {
  open: boolean;
  filteredCount: number;
  allCount: number;
  accent?: 'emerald' | 'pink';
  onClose: () => void;

  // Can now be synchronous OR asynchronous.
  onDownload: (
    scope: ReportDataScope,
    layout: ReportLayout
  ) => Promise<void> | void;
}

export const ReportDownloadDialog: React.FC<
  ReportDownloadDialogProps
> = ({
  open,
  filteredCount,
  allCount,
  accent = 'emerald',
  onClose,
  onDownload,
}) => {
  const [scope, setScope] =
    useState<ReportDataScope>('filtered');

  const [layout, setLayout] =
    useState<ReportLayout>('list');

  const [isGenerating, setIsGenerating] =
    useState(false);

  useEffect(() => {
    if (!open || isGenerating) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () =>
      window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, isGenerating]);

  const handleDownload = async () => {
    if (isGenerating) return;

    try {
      setIsGenerating(true);

      await onDownload(scope, layout);
    } catch (error) {
      console.error('Failed to generate PDF:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  if (!open && !isGenerating) return null;

  /*
   * Once Download PDF is clicked:
   *
   * Export popup disappears
   * ↓
   * Loader appears
   * ↓
   * onDownload finishes
   * ↓
   * Loader disappears
   */
  if (isGenerating) {
    return (
      <ReportGenerationLoader
        label="Preparing your property report. Your download will begin automatically."
        accent={accent}
      />
    );
  }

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
    <div
      className="
        fixed inset-0 z-[100]
        flex items-center justify-center
        bg-slate-950/40
        px-4 py-6
        backdrop-blur-[2px]
      "
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-download-title"
        onMouseDown={(event) =>
          event.stopPropagation()
        }
        className="
          w-full max-w-xl
          overflow-hidden
          rounded-2xl
          border border-slate-200/80
          bg-white
          shadow-[0_24px_80px_rgba(15,23,42,0.28)]
          dark:border-slate-700/80
          dark:bg-slate-900
        "
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5 dark:border-slate-800">
          <div className="flex items-start gap-3.5">
            <div
              className={`
                flex h-11 w-11
                shrink-0
                items-center justify-center
                rounded-xl
                ${accentStyles.icon}
              `}
            >
              <FileText className="h-5 w-5" />
            </div>

            <div>
              <h2
                id="report-download-title"
                className="text-base font-bold text-slate-950 dark:text-white"
              >
                Export report
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Choose the data and PDF layout you
                want to export.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="
              flex h-9 w-9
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

        {/* Content */}
        <div className="space-y-6 px-6 py-5">
          {/* Data Scope */}
          <div>
            <div className="mb-3">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Data to include
              </p>

              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Select which properties should
                appear in the report.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Filtered */}
              <button
                type="button"
                onClick={() =>
                  setScope('filtered')
                }
                className={`
                  group relative
                  rounded-xl
                  border
                  p-4
                  text-left
                  transition-all
                  duration-200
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
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Filtered data
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Current search and filter
                      results
                    </p>
                  </div>

                  <SelectionIndicator
                    selected={
                      scope === 'filtered'
                    }
                    selectedClass={
                      accentStyles.check
                    }
                  />
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-xl font-black text-slate-950 dark:text-white">
                    {filteredCount.toLocaleString()}
                  </span>

                  <span className="text-xs font-medium text-slate-500">
                    properties
                  </span>
                </div>
              </button>

              {/* All */}
              <button
                type="button"
                onClick={() =>
                  setScope('all')
                }
                className={`
                  group relative
                  rounded-xl
                  border
                  p-4
                  text-left
                  transition-all
                  duration-200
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
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      All data
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Export the complete property
                      dataset
                    </p>
                  </div>

                  <SelectionIndicator
                    selected={scope === 'all'}
                    selectedClass={
                      accentStyles.check
                    }
                  />
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-xl font-black text-slate-950 dark:text-white">
                    {allCount.toLocaleString()}
                  </span>

                  <span className="text-xs font-medium text-slate-500">
                    properties
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* PDF Layout */}
          <div>
            <div className="mb-3">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                PDF layout
              </p>

              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Choose how properties will be
                presented.
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() =>
                  setLayout('list')
                }
                className={`
                  flex items-center
                  justify-center
                  gap-2
                  rounded-lg
                  px-4 py-2.5
                  text-sm
                  font-semibold
                  transition-all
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
                <List className="h-4 w-4" />
                List view
              </button>

              <button
                type="button"
                onClick={() =>
                  setLayout('tiles')
                }
                className={`
                  flex items-center
                  justify-center
                  gap-2
                  rounded-lg
                  px-4 py-2.5
                  text-sm
                  font-semibold
                  transition-all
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
                <LayoutGrid className="h-4 w-4" />
                Tiles view
              </button>
            </div>
          </div>

          {/* Summary */}
          {/*<div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/50">*/}
          {/*  <div>*/}
          {/*    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">*/}
          {/*      Ready to export*/}
          {/*    </p>*/}

          {/*    <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">*/}
          {/*      {scope === 'filtered'*/}
          {/*        ? filteredCount.toLocaleString()*/}
          {/*        : allCount.toLocaleString()}{' '}*/}
          {/*      properties*/}
          {/*    </p>*/}
          {/*  </div>*/}

          {/*  <div className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold capitalize text-slate-600 shadow-sm dark:bg-slate-700 dark:text-slate-200">*/}
          {/*    {layout} PDF*/}
          {/*  </div>*/}
          {/*</div>*/}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="
              rounded-lg
              px-4 py-2.5
              text-sm
              font-semibold
              text-slate-600
              transition
              hover:bg-slate-200/70
              hover:text-slate-900
              dark:text-slate-300
              dark:hover:bg-slate-800
            "
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={isGenerating}
            className={`
              flex items-center gap-2
              rounded-lg
              px-5 py-2.5
              text-sm font-bold
              text-white
              shadow-sm
              transition-all
              hover:-translate-y-0.5
              hover:shadow-md
              focus:outline-none
              focus:ring-2
              focus:ring-offset-2
              disabled:pointer-events-none
              disabled:opacity-70
              ${accentStyles.button}
            `}
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </section>
    </div>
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

/* -------------------------------------------------------
   PDF Generation Loader
------------------------------------------------------- */

interface ReportGenerationLoaderProps {
  label?: string;
  accent?: 'emerald' | 'pink';
}

export const ReportGenerationLoader = ({
  label = 'Preparing your professional report…',
  accent = 'emerald',
}: ReportGenerationLoaderProps) => {
  const loaderAccent =
    accent === 'pink'
      ? {
          pulse: 'bg-pink-500/15',
          spinner:
            'border-t-pink-500 dark:border-t-pink-400',
          progress: 'bg-pink-500',
        }
      : {
          pulse: 'bg-emerald-500/15',
          spinner:
            'border-t-emerald-500 dark:border-t-emerald-400',
          progress: 'bg-emerald-500',
        };

  return (
    <div
      className="
        fixed inset-0 z-[110]
        flex items-center justify-center
        bg-slate-950/40
        px-4
        backdrop-blur-[3px]
      "
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div
        className="
          w-full max-w-sm
          rounded-2xl
          border border-white/60
          bg-white
          p-5
          shadow-[0_24px_80px_rgba(15,23,42,0.28)]
          dark:border-slate-700
          dark:bg-slate-900
        "
      >
        <div className="flex items-center gap-4">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
            <span
              className={`
                absolute
                h-10 w-10
                animate-ping
                rounded-full
                ${loaderAccent.pulse}
              `}
            />

            <span
              className={`
                h-9 w-9
                animate-spin
                rounded-full
                border-[3px]
                border-slate-200
                dark:border-slate-700
                ${loaderAccent.spinner}
              `}
            />
          </span>

          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-950 dark:text-white">
              Creating your PDF
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
              {label}
            </p>
          </div>
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`
              h-full
              w-2/3
              animate-pulse
              rounded-full
              ${loaderAccent.progress}
            `}
          />
        </div>

        <p className="mt-3 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Please keep this window open while your
          report is generated.
        </p>
      </div>
    </div>
  );
};