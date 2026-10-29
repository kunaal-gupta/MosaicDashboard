import React, { useEffect, useState } from "react";
export type AdminOverview = {
  people: { id: string; name: string; lastSeenAt: string; isActive: boolean }[];
  counts: { inquiries: number; floorPlans: number; agencies: number };
  asOf: string;
};
export function useAdminOverview(enabled = true) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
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
  }, [enabled]);
  return { data, error };
}
export function ActiveUsers({
  overview,
}: {
  overview?: ReturnType<typeof useAdminOverview>;
}) {
  const local = useAdminOverview(!overview);
  const { data, error } = overview || local;
  const active = data?.people.filter((person) => person.isActive) || [];
  const recent = data?.people.filter((person) => !person.isActive) || [];
  return (
    <section
      aria-label="User activity"
      className="w-full rounded-2xl border border-slate-200 bg-white p-5 text-left text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
    >
      <h2 className="text-lg font-bold">User activity</h2>
      <p className="mt-1 text-xs text-slate-500">
        Active in the last 5 minutes and recently active in the past 24 hours.
        Updates every 30 seconds.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
      {!data && !error && (
        <p role="status" className="mt-3 text-sm">
          Loading activity…
        </p>
      )}
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        {[
          ["Active now", active],
          ["Recently active", recent],
        ].map(([label, people]) => (
          <div key={label as string}>
            <h3 className="text-sm font-bold">
              {label as string} · {(people as typeof active).length}
            </h3>
            <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto">
              {(people as typeof active).map((person) => (
                <li
                  key={person.id}
                  className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800"
                >
                  <span className="font-semibold">
                    {person.isActive && (
                      <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
                    )}
                    {person.name}
                  </span>
                  <time
                    className="text-xs text-slate-500"
                    dateTime={person.lastSeenAt}
                  >
                    {new Date(person.lastSeenAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
            {data && !(people as typeof active).length && (
              <p className="mt-2 text-xs text-slate-500">
                No users in this group.
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
