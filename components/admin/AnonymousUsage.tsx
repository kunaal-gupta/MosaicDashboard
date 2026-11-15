import React, { useEffect, useState } from "react";
import { Activity, Eye, MousePointer2, Users } from "lucide-react";
type Row = {
  id?: string;
  name: string;
  views?: number;
  visits?: number;
  browsers?: number;
};
type Report = {
  days: number;
  summary: {
    browsers: number;
    visits: number;
    activeNow: number;
    averageActiveSeconds: number;
    pageViews: number;
    interactions: number;
  };
  daily: { day: string; browsers: number; views: number }[];
  pages: Row[];
  communities: Row[];
  models: Row[];
  properties: Row[];
  referrers: Row[];
  devices: Row[];
  recent: {
    kind: string;
    page: string;
    community?: string;
    model?: string;
    propertyId?: string;
    label?: string;
    at: string;
  }[];
  retentionDays: number;
  asOf: string;
};
const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
function Ranking({
  title,
  rows,
  kind,
}: {
  title: string;
  rows: Row[];
  kind?: "property" | "model";
}) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-semibold">{title}</h4>
      <ul className="max-h-52 space-y-2 overflow-y-auto pr-1">
        {rows.map((row, i) => (
          <li
            key={row.id || row.name}
            className="flex items-start justify-between gap-3 text-xs"
          >
            <span className="min-w-0 break-words text-slate-600 dark:text-slate-300">
              <span className="mr-2 text-slate-400">{i + 1}.</span>
              {kind && row.id ? (
                <a
                  className="hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                  href={`/${kind === "property" ? "inventory" : "models"}?${new URLSearchParams({ [kind === "property" ? "property" : "model"]: row.id })}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {row.name}
                </a>
              ) : title === "Most visited pages" ? (
                label(row.name)
              ) : (
                row.name
              )}
            </span>
            <strong className="shrink-0 tabular-nums">
              {row.views ?? row.visits ?? 0}
            </strong>
          </li>
        ))}
      </ul>
      {!rows.length && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No recorded activity in this period.
        </p>
      )}
    </div>
  );
}
export function AnonymousUsage() {
  const [days, setDays] = useState("30"),
    [report, setReport] = useState<Report | null>(null),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const load = async () => {
      try {
        const response = await fetch(
          `/api/admin-overview/anonymous-usage?days=${days}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
            },
            signal: controller.signal,
            cache: "no-store",
          },
        );
        if (!response.ok)
          throw Error(
            `Anonymous usage unavailable (HTTP ${response.status}). Check the deployed backend and database initialization.`,
          );
        const data = await response.json();
        if (!data.summary || !Array.isArray(data.daily))
          throw Error("Invalid anonymous usage response.");
        if (!controller.signal.aborted) {
          setReport(data);
          setError("");
        }
      } catch (e) {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Unable to load anonymous usage.",
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void load();
    }, 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [days, revision]);
  const summary = report?.summary;
  const today = report ? new Date(report.asOf) : new Date();
  const dayStart = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  const reportDays = report?.days || Number(days);
  const daily = report
    ? Array.from({ length: reportDays + 1 }, (_, i) => {
        const day = new Date(dayStart - (reportDays - i) * 86400000)
          .toISOString()
          .slice(0, 10);
        return (
          report.daily.find((row) => row.day === day) || {
            day,
            browsers: 0,
            views: 0,
          }
        );
      })
    : [];
  const max = Math.max(1, ...daily.map((d) => d.views));
  return (
    <section
      aria-label="Anonymous visitor traffic and usage"
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Public audience
          </p>
          <h3 className="mt-1 text-xl font-bold">
            Consented guest traffic & usage
          </h3>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600 dark:text-slate-300">
            Opted-in guest activity only. Signed-in users and browsers
            identified with an existing account are excluded, including their
            earlier anonymous visits.
          </p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Anonymous usage reporting period"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-600 dark:bg-slate-800"
          >
            {[7, 30, 90].map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setRevision((n) => n + 1)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-600"
          >
            Refresh
          </button>
        </div>
      </header>
      {report && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Reporting window: {report.days} days · Retention policy:{" "}
          {report.retentionDays} days · Updated{" "}
          {new Date(report.asOf).toLocaleString()}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          {error}
          {report ? " Showing the last loaded data." : ""}
        </p>
      )}
      {loading && !report && (
        <p role="status" className="text-sm text-slate-500">
          Loading anonymous visitor analytics…
        </p>
      )}
      {summary && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {[
              [Users, "Guest browsers", summary.browsers],
              [Activity, "Visits", summary.visits],
              [Eye, "Page views", summary.pageViews],
              [Users, "Active in last 5 min", summary.activeNow],
              [MousePointer2, "Content views & searches", summary.interactions],
              [
                Activity,
                "Avg. active time (est.)",
                `${Math.floor(summary.averageActiveSeconds / 60)}m ${summary.averageActiveSeconds % 60}s`,
              ],
            ].map(([Icon, title, value]) => {
              const MetricIcon = Icon as typeof Activity;
              return (
                <div
                  key={String(title)}
                  className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
                >
                  <MetricIcon className="mb-2 h-4 w-4 text-emerald-600" />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {String(title)}
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {value as React.ReactNode}
                  </p>
                </div>
              );
            })}
          </div>
          {!summary.visits && (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              No anonymous visits recorded in this period. Collection begins
              after this update is deployed; historical guest visits cannot be
              reconstructed.
            </p>
          )}
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Daily page views · UTC
            </h4>
            <div
              className="flex h-40 items-end gap-1 overflow-x-auto rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
              role="img"
              aria-label="Daily anonymous page views"
            >
              {daily.map((day) => (
                <div
                  key={day.day}
                  className="flex h-full min-w-2 flex-1 flex-col justify-end"
                  title={`${day.day}: ${day.views} page views, ${day.browsers} browsers`}
                >
                  <div
                    className="min-h-0 rounded-t bg-emerald-600"
                    style={{ height: `${(day.views / max) * 100}%` }}
                  />
                </div>
              ))}
              {!summary.pageViews && (
                <p className="m-auto text-xs text-slate-500">
                  No daily activity yet.
                </p>
              )}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
              <span>{daily[0]?.day}</span>
              <span>{daily.at(-1)?.day}</span>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            <Ranking title="Most visited pages" rows={report.pages} />
            <Ranking title="Communities explored" rows={report.communities} />
            <Ranking
              title="Models explored"
              rows={report.models}
              kind="model"
            />
            <Ranking
              title="Properties explored"
              rows={report.properties}
              kind="property"
            />
            <Ranking title="Referring sites" rows={report.referrers} />
            <Ranking title="Devices" rows={report.devices} />
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold">
              Recent anonymous activity
            </h4>
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                  <tr>
                    <th className="p-2">Activity</th>
                    <th className="p-2">Viewed</th>
                    <th className="p-2">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {report.recent.map((event, i) => (
                    <tr
                      key={`${event.at}-${i}`}
                      className="border-b border-slate-100 dark:border-slate-800"
                    >
                      <td className="p-2">{label(event.kind)}</td>
                      <td className="max-w-xs break-words p-2">
                        {event.label ||
                          event.propertyId ||
                          event.model ||
                          event.community ||
                          label(event.page)}
                      </td>

                      <td className="whitespace-nowrap p-2">
                        {new Date(event.at).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!report.recent.length && (
                <p className="py-3 text-slate-500">
                  No recent anonymous activity.
                </p>
              )}
            </div>
          </div>
        </>
      )}
      <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
        Only visitors who opt in are counted, so these figures do not represent
        all traffic. Counts estimate browsers, not people. Names, emails, raw IP
        addresses and search text are not stored. Account-linked browsers, Do
        Not Track and obvious bots are excluded. Retention is Radar's configured
        policy ({report?.retentionDays ?? 30} days), not a fixed government
        requirement. Visitors can withdraw consent and delete or download their
        records. Refreshes every 30 seconds.
      </p>
    </section>
  );
}
