import React from "react";
import { Link2Off } from "lucide-react";
export function InvalidUrl({
  message = "This link does not match a page in Radar. Check the address and try again.",
  onHome,
  onBrowse,
}: {
  message?: string;
  onHome?: () => void;
  onBrowse?: () => void;
}) {
  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-slate-100 px-5 py-12 text-slate-950 dark:bg-slate-950 dark:text-white">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10 dark:border-slate-700 dark:bg-slate-900">
        <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <Link2Off size={23} />
        </span>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          Page unavailable
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Invalid URL</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          {message}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/"
            onClick={(event) => {
              if (onHome) {
                event.preventDefault();
                onHome();
              }
            }}
            className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
          >
            Go to Home
          </a>
          <a
            href="/inventory"
            onClick={(event) => {
              if (onBrowse) {
                event.preventDefault();
                onBrowse();
              }
            }}
            className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            Browse inventory
          </a>
        </div>
      </section>
    </main>
  );
}
