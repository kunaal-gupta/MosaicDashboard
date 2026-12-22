import React, { useCallback, useEffect, useState } from "react";
export type AdminOverview = {
  people: { id: string; name: string; lastSeenAt: string; isActive: boolean }[];
  counts: { inquiries: number; floorPlans: number; agencies: number };
  asOf: string;
};
export function useAdminOverview(enabled = true) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    if (!enabled) {
      setData(null);
      return;
    }
    let stopped = false;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/api/admin-overview", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
          },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Unable to load user activity.");
        const result = await response.json();
        if (!stopped) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (!stopped)
          setError(e instanceof Error ? e.message : "Activity unavailable.");
      }
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      stopped = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [enabled, revision]);
  return { data, error, refresh };
}
export function ActiveUsers({
  overview,
  compact = false,
}: {
  overview?: ReturnType<typeof useAdminOverview>;
  compact?: boolean;
}) {
  const local = useAdminOverview(!overview);
  const { data, error } = overview || local;
  const active = data?.people.filter((person) => person.isActive) || [];
  const recent = data?.people.filter((person) => !person.isActive) || [];
  const renderPerson = (person: AdminOverview["people"][number]) => (
    <li
      key={person.id}
      className="flex items-center gap-3 border-b border-slate-100 py-3 last:border-0 dark:border-slate-700"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${person.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100" : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100"}`}
      >
        {person.name
          .split(" ")
          .map((part) => part[0])
          .slice(0, 2)
          .join("")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {person.name}
        </p>
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {person.isActive ? "Active now" : "Last active"} ·{" "}
          <time
            dateTime={person.lastSeenAt}
            title={new Date(person.lastSeenAt).toLocaleString()}
          >
            {new Date(person.lastSeenAt).toLocaleString(
              undefined,
              compact
                ? {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  }
                : undefined,
            )}
          </time>
        </p>
      </div>
      {person.isActive && (
        <span
          className="h-2 w-2 rounded-full bg-emerald-500"
          aria-label="Online"
        />
      )}
    </li>
  );
  return (
    <section
      aria-label="User activity"
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm dark:border-slate-700 dark:bg-slate-900 ${compact ? "p-4" : "p-6"}`}
    >
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Team presence
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">
            {compact ? "User activity" : "Who’s using Radar"}
          </h2>
        </div>
        <span className="whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
          {active.length} online
        </span>
      </header>
      {!compact && (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Live in the last 5 minutes · All recorded recent activity · Refreshes
          every 30 seconds
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {!data && !error && (
        <p
          role="status"
          className="mt-3 text-sm text-slate-600 dark:text-slate-300"
        >
          Loading activity…
        </p>
      )}
      {compact ? (
        <div className="mt-3 space-y-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Active now · {active.length}
            </h3>
            <ul className="max-h-40 overflow-y-auto">
              {active.map(renderPerson)}
            </ul>
            {data && !active.length && (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                No active users right now.
              </p>
            )}
          </div>
          <details className="group border-t border-slate-200 pt-3 dark:border-slate-700">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-100">
              Recently active{" "}
              <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-700">
                {recent.length}
              </span>
            </summary>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              All recorded activity, most recent first
            </p>
            <ul className="mt-1 max-h-52 overflow-y-auto">
              {recent.map(renderPerson)}
            </ul>
            {data && !recent.length && (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                No recent activity.
              </p>
            )}
          </details>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {[
            ["Active now", active],
            ["Recently active", recent],
          ].map(([label, people]) => (
            <section
              key={label as string}
              className="rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700"
            >
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {label as string}{" "}
                <span className="ml-2 text-slate-600 dark:text-slate-300">
                  {(people as typeof active).length}
                </span>
              </h3>
              <ul className="mt-1 max-h-64 overflow-y-auto">
                {(people as typeof active).map(renderPerson)}
              </ul>
              {data && !(people as typeof active).length && (
                <p className="py-5 text-sm text-slate-600 dark:text-slate-300">
                  No users in this group.
                </p>
              )}
            </section>
          ))}
        </div>
      )}
      {compact && data && !data.people.length && (
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
          No recorded activity yet.
        </p>
      )}
    </section>
  );
}
