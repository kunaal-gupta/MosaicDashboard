import { AnonymousUsage } from "./AnonymousUsage";
import {CommunityAmenities} from './CommunityAmenities';
import React, { useEffect, useState } from "react";
import { ActiveUsers, type useAdminOverview } from "./ActiveUsers";

type InventoryCount = {
  builder: string;
  overall: number;
  total: number;
  active: number;
  pending: number;
  sold: number;
  other: number;
  hidden: number;
};
type Event = {
  at: string;
  status?: string;
  type?: string;
  error?: string | null;
};
type Operations = {
  inventory: InventoryCount[] | null;
  buildbase: {
    lastEvent: Event | null;
    lastSync: Event | null;
    lastSuccess: Event | null;
    schedule: {
      enabled: boolean;
      time: string;
      timezone: string;
      lastRunAt: string | null;
      status: string | null;
      error: string | null;
    } | null;
    lastBatch: {
      at: string;
      rolledBack: boolean;
      summary: Record<string, number | null>;
    } | null;
  } | null;
  nhe: {
    lastCall: {
      at: string;
      status: number;
      count: number | null;
      durationMs: number;
      error: string | null;
    } | null;
    lastSuccess: { at: string; count: number | null } | null;
    calls24h: number;
    errors24h: number;
    exportRows: number;
  } | null;
  admins:
    | {
        id: string;
        name: string;
        email: string;
        role: string;
        status: string;
        lastSeenAt: string | null;
        isActive: boolean;
      }[]
    | null;
  insights: {
    users: number;
    enabledUsers: number;
    pendingAccess: number;
    accessRequests7d: number;
    inquiries7d: number;
    lastInquiryAt: string | null;
    modelsWithPdf: number;
    modelsWithTour: number;
  } | null;
  errors: Record<string, string>;
  configuration: { buildbase: boolean; nhe: boolean };
  asOf: string;
};
const date = (value?: string | null) =>
  value ? new Date(value).toLocaleString() : "Not recorded";
const count = (value?: number | null) =>
  value == null ? "—" : value.toLocaleString();
const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6";
const link =
  "text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300";
function Badge({
  text,
  tone = "neutral",
}: {
  text: string;
  tone?: "good" | "bad" | "neutral";
}) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${tone === "good" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100" : tone === "bad" ? "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"}`}
    >
      {text}
    </span>
  );
}
function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap justify-between gap-x-5 gap-y-1 border-b border-slate-100 py-3 last:border-0 dark:border-slate-800">
      <dt className="text-sm text-slate-600 dark:text-slate-300">{label}</dt>
      <dd className="text-right text-sm font-semibold text-slate-900 dark:text-slate-100">
        {children}
      </dd>
    </div>
  );
}
export function RadarOverview({
  overview,
  onNavigate,
}: {
  overview: ReturnType<typeof useAdminOverview>;
  onNavigate: (
    tab:
      | "BUILDBASE"
      | "NHE_API"
      | "ACCESS"
      | "INQUIRIES"
      | "MODEL_DEFAULTS"
      | "PARTNERS",
  ) => void;
}) {
  const [data, setData] = useState<Operations | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    let stopped = false;
    const load = async () => {
      try {
        const response = await fetch("/api/admin-overview/details", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
          },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error(
            "Unable to refresh Radar analytics. Retry or check the server logs.",
          );
        const result = await response.json();
        if (!stopped) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (!stopped)
          setError(e instanceof Error ? e.message : "Overview unavailable.");
      } finally {
        if (!stopped) setLoading(false);
      }
    };
    setLoading(true);
    load();
    const timer = setInterval(load, 30000);
    return () => {
      stopped = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [revision]);
  const total = data?.inventory?.find((row) => row.overall === 1);
  const builders = data?.inventory?.filter((row) => row.overall === 0) || [];
  const sync = data?.buildbase;
  const nhe = data?.nhe;
  const insights = data?.insights;
  const counts = overview.data?.counts;
  const online = overview.data?.people.filter(
    (person) => person.isActive,
  ).length;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {data
            ? `Updated ${date(data.asOf)} · Refreshes every 30 seconds`
            : "Loading Radar analytics…"}
          {error && data ? " · Showing last loaded data" : ""}
        </p>
        <button
          type="button"
          onClick={() => {
            overview.refresh?.();
            setRevision((value) => value + 1);
          }}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 disabled:opacity-50 dark:border-slate-600 dark:text-white"
        >
          {loading ? "Refreshing…" : "Refresh overview"}
        </button>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {data &&
        Object.entries(data.errors).map(([key, message]) => (
          <p
            key={key}
            role="alert"
            className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
          >
            {message}
          </p>
        ))}
      <section aria-label="Inventory analytics" className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-950 dark:text-white">
              Inventory at a glance
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              All recorded Radar inventory, using each property’s latest
              transaction. Hidden listings excluded from totals; sold includes
              all recorded dates.
            </p>
          </div>
          <Badge text={`${count(total?.hidden)} hidden`} />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            ["Total listings", total?.total],
            ["Active", total?.active],
            ["Pending", total?.pending],
            ["Sold", total?.sold],
            ["Other / no transaction", total?.other],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
            >
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {label}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-slate-950 dark:text-white">
                {count(value as number | undefined)}
              </p>
            </div>
          ))}
        </div>
        <div
          className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          aria-label="Inventory status distribution"
        >
          {(
            [
              ["Active", total?.active, "bg-emerald-500"],
              ["Pending", total?.pending, "bg-amber-400"],
              ["Sold", total?.sold, "bg-sky-500"],
              ["Other", total?.other, "bg-slate-400"],
            ] as const
          ).map(([label, value, color]) => (
            <div
              key={label}
              title={`${label}: ${count(value)}`}
              className={color}
              style={{
                width: total?.total
                  ? `${((value || 0) / total.total) * 100}%`
                  : "0%",
              }}
            />
          ))}
        </div>
        {builders.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Inventory by builder</caption>
              <thead className="text-xs uppercase text-slate-600 dark:text-slate-300">
                <tr>
                  {[
                    "Builder",
                    "Total",
                    "Active",
                    "Pending",
                    "Sold",
                    "Other",
                    "Hidden",
                  ].map((name) => (
                    <th key={name} className="px-3 py-3 first:pl-0">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {builders.map((row) => (
                  <tr
                    key={row.builder}
                    className="border-t border-slate-100 dark:border-slate-800"
                  >
                    <th scope="row" className="py-3 pr-3 font-semibold">
                      {row.builder}
                    </th>
                    {[
                      row.total,
                      row.active,
                      row.pending,
                      row.sold,
                      row.other,
                      row.hidden,
                    ].map((n, i) => (
                      <td key={i} className="px-3 py-3 tabular-nums">
                        {count(n)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="grid gap-5 xl:grid-cols-2">
        <section aria-label="Buildbase API status" className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold">Buildbase inventory sync</h3>
            <Badge
              text={
                !sync
                  ? "Unavailable"
                  : sync.lastSync?.status ||
                    sync.schedule?.status ||
                    "No sync recorded"
              }
              tone={
                sync?.lastSync?.status === "Completed"
                  ? "good"
                  : sync?.lastSync?.status === "Failed"
                    ? "bad"
                    : "neutral"
              }
            />
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Recorded sync health; this overview does not run an external API
            check.
          </p>
          <dl className="mt-3">
            <Fact label="Credentials">
              {data
                ? data.configuration.buildbase
                  ? "Configured"
                  : "Not configured"
                : "—"}
            </Fact>
            <Fact label="Last sync attempt">{date(sync?.lastSync?.at)}</Fact>
            <Fact label="Last successful sync">
              {date(sync?.lastSuccess?.at)}
            </Fact>
            <Fact label="Latest API activity">
              {sync?.lastEvent
                ? `${sync.lastEvent.type} · ${sync.lastEvent.status} · ${date(sync.lastEvent.at)}`
                : "Not recorded"}
            </Fact>
            <Fact label="Automatic schedule">
              {sync
                ? sync.schedule
                  ? `${sync.schedule.enabled ? "Enabled" : "Disabled"} · ${sync.schedule.time} ${sync.schedule.timezone}`
                  : "Not set"
                : "—"}
            </Fact>
            <Fact label="Last scheduled run">
              {sync?.schedule?.lastRunAt
                ? `${date(sync.schedule.lastRunAt)} · ${sync.schedule.status || "Unknown"}`
                : "Not recorded"}
            </Fact>
          </dl>
          {(sync?.lastSync?.error ||
            sync?.schedule?.error ||
            sync?.lastEvent?.error) && (
            <p className="mt-3 break-words rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {sync.lastSync?.error ||
                sync.schedule?.error ||
                sync.lastEvent?.error}
            </p>
          )}
          {sync?.lastBatch && (
            <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <p className="text-xs font-semibold">
                Latest applied batch · {date(sync.lastBatch.at)}
                {sync.lastBatch.rolledBack ? " · Rolled back" : ""}
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Received", "received"],
                  ["Processed", "processed"],
                  ["Added", "added"],
                  ["Updated", "updated"],
                  ["Transactions added", "transactionsAdded"],
                  ["Transactions updated", "transactionsUpdated"],
                  ["Skipped", "skipped"],
                ].map(([label, key]) => (
                  <div key={key}>
                    <dt className="text-xs text-slate-600 dark:text-slate-300">
                      {label}
                    </dt>
                    <dd className="mt-1 text-lg font-bold">
                      {count(sync.lastBatch!.summary[key])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <button
            type="button"
            className={`${link} mt-4`}
            onClick={() => onNavigate("BUILDBASE")}
          >
            Open Buildbase timeline and errors →
          </button>
        </section>
        <section aria-label="NHE listing export status" className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold">NHE listing export</h3>
            <Badge
              text={
                !nhe
                  ? "Unavailable"
                  : nhe.lastCall
                    ? `HTTP ${nhe.lastCall.status}`
                    : "No requests recorded"
              }
              tone={
                nhe?.lastCall
                  ? nhe.lastCall.status >= 200 && nhe.lastCall.status < 300
                    ? "good"
                    : "bad"
                  : "neutral"
              }
            />
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Radar serves listings when NHE requests them. A successful response
            does not confirm NHE imported the listings.
          </p>
          <dl className="mt-3">
            <Fact label="API access key">
              {data
                ? data.configuration.nhe
                  ? "Configured"
                  : "Not configured"
                : "—"}
            </Fact>
            <Fact label="Last request">{date(nhe?.lastCall?.at)}</Fact>
            <Fact label="Last successful response">
              {date(nhe?.lastSuccess?.at)}
            </Fact>
            <Fact label="Listings in last successful response">
              {count(nhe?.lastSuccess?.count)}
            </Fact>
            <Fact label="Last response duration">
              {nhe?.lastCall ? `${count(nhe.lastCall.durationMs)} ms` : "—"}
            </Fact>
            <Fact label="Requests / errors in 24 hours">
              {nhe ? `${count(nhe.calls24h)} / ${count(nhe.errors24h)}` : "—"}
            </Fact>
            <Fact label="Export source rows">{count(nhe?.exportRows)}</Fact>
          </dl>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Source rows include stored export records; the served response
            applies current status and visibility filters.
          </p>
          {nhe?.lastCall?.error && (
            <p className="mt-3 break-words rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {nhe.lastCall.error}
            </p>
          )}
          <button
            type="button"
            className={`${link} mt-4`}
            onClick={() => onNavigate("NHE_API")}
          >
            Open NHE export activity →
          </button>
        </section>
      </div>
      <section aria-label="Workspace insights" className={panel}>
        <h3 className="text-lg font-bold">Workspace insights</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            {
              label: "Users",
              value: insights?.users,
              detail: `${count(insights?.enabledUsers)} enabled · ${count(online)} online`,
              tab: "ACCESS",
            },
            {
              label: "Pending access requests",
              value: insights?.pendingAccess,
              detail: `${count(insights?.accessRequests7d)} requests in the last 7 days`,
              tab: "ACCESS",
            },
            {
              label: "Inquiries",
              value: counts?.inquiries,
              detail: `${count(insights?.inquiries7d)} new in the last 7 days`,
              tab: "INQUIRIES",
            },
            {
              label: "Floor plans",
              value: counts?.floorPlans,
              detail: `${count(insights?.modelsWithPdf)} with PDF · ${count(insights?.modelsWithTour)} with 3D tour`,
              tab: "MODEL_DEFAULTS",
            },
            {
              label: "Agencies",
              value: counts?.agencies,
              detail: "Manage all partner agencies",
              tab: "PARTNERS",
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                onNavigate(item.tab as Parameters<typeof onNavigate>[0])
              }
              className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-emerald-500 dark:border-slate-700"
            >
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {item.label}
              </p>
              <p className="mt-2 text-2xl font-bold">{count(item.value)}</p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                {item.detail}
              </p>
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-600 dark:text-slate-300">
          Latest inquiry: {date(insights?.lastInquiryAt)}
        </p>
      </section>
      <AnonymousUsage />
      <ActiveUsers overview={overview} />
      <section aria-label="Radar administrators" className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">
            Administrators{" "}
            <span className="text-sm font-normal text-slate-600 dark:text-slate-300">
              ({data?.admins ? count(data.admins.length) : "—"})
            </span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigate("ACCESS")}
            className={link}
          >
            Manage users and roles →
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          All admin and superadmin accounts, including inactive accounts.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="text-xs uppercase text-slate-600 dark:text-slate-300">
              <tr>
                {[
                  "Name",
                  "Email",
                  "Role",
                  "Account status",
                  "Activity",
                  "Last active",
                ].map((name) => (
                  <th key={name} className="px-3 py-3 first:pl-0">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.admins?.map((admin) => (
                <tr
                  key={admin.id}
                  className="border-t border-slate-100 dark:border-slate-800"
                >
                  <th scope="row" className="py-3 pr-3 font-semibold">
                    {admin.name}
                  </th>
                  <td className="px-3 py-3">
                    <a className={link} href={`mailto:${admin.email}`}>
                      {admin.email}
                    </a>
                  </td>
                  <td className="px-3 py-3">{admin.role}</td>
                  <td className="px-3 py-3">{admin.status}</td>
                  <td className="px-3 py-3">
                    <Badge
                      text={admin.isActive ? "Online" : "Offline"}
                      tone={admin.isActive ? "good" : "neutral"}
                    />
                  </td>
                  <td className="px-3 py-3">{date(admin.lastSeenAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data?.admins?.length === 0 && (
          <p className="py-4 text-sm">No administrator accounts found.</p>
        )}
      </section>
      <CommunityAmenities />
    </div>
  );
}
