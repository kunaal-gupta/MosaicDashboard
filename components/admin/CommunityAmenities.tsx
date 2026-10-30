import React, { useEffect, useState } from "react";
type Coverage = {
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastUpdatedAt?: string | null;
  categoryStatus?: Record<string, { lastSuccessAt?: string; error?: string }>;
  error: string | null;
  placeCount: number;
  running: boolean;
  progress?: { completed: number; total: number; current: string };
  communities: { id: string; name: string; counts: Record<string, number> }[];
};
const categories = [
  ["school", "Schools"],
  ["restaurant", "Restaurants"],
  ["mall", "Malls"],
  ["hospital", "Hospitals"],
  ["recreation", "Recreation"],
] as const;
export function CommunityAmenities() {
  const [data, setData] = useState<Coverage | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const auth = () => ({
    Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
  });
  const load = async () => {
    try {
      const res = await fetch("/api/community-amenities/status", {
        headers: auth(),
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Unable to load saved amenity coverage");
      const payload = await res.json();
      if (!Array.isArray(payload.communities))
        throw new Error("Unable to load saved amenity coverage");
      setData(payload);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Amenity status unavailable");
    }
  };
  useEffect(() => {
    void load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);
  const refresh = async () => {
    setSending(true);
    try {
      const response = await fetch("/api/community-amenities/refresh", {
        method: "POST",
        headers: auth(),
      });
      if (!response.ok) throw new Error("Unable to start amenity refresh");
      setData((previous) =>
        previous ? { ...previous, running: true } : previous,
      );
      setTimeout(() => void load(), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Refresh failed");
    } finally {
      setSending(false);
    }
  };
  return (
    <section
      aria-label="Community amenity coverage"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">Community amenities</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {data?.placeCount ?? 0} saved places ·{" "}
            {data?.communities.length ?? 0} communities · coverage within 8 km
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Last complete refresh:{" "}
            {data?.lastSuccessAt
              ? new Date(data.lastSuccessAt).toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "—"}{" "}
            ·{" "}
            {data?.running
              ? `Import running${data.progress ? ` · ${data.progress.current} (${data.progress.completed}/${data.progress.total} processed)` : ""}`
              : "Weekly automatic refresh"}
          </p>
        </div>
        <button
          type="button"
          disabled={sending || data?.running}
          onClick={refresh}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-700 disabled:opacity-50 dark:border-slate-600 dark:text-emerald-300"
        >
          {sending || data?.running ? "Refreshing…" : "Refresh all communities"}
        </button>
      </header>
      {data?.lastUpdatedAt && (
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Latest saved update:{" "}
          {new Date(data.lastUpdatedAt).toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
          . Completed categories are available even when another category needs
          a retry.
        </p>
      )}
      {(error || data?.error) && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          {error || data?.error} · Retry the refresh. Timeouts or memory limits
          are Overpass query failures; HTTP/network errors may require allowing
          backend access to overpass-api.de and overpass.kumi.systems. Existing
          saved places are retained on failure.
        </p>
      )}
      <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead className="sticky top-0 bg-slate-50 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <tr>
              <th className="px-3 py-3">Community</th>
              {categories.map(([key, label]) => (
                <th key={key} className="px-3 py-3">
                  {label}
                  {data?.categoryStatus?.[key]?.error && (
                    <span
                      className="mt-1 block font-semibold text-amber-700 dark:text-amber-300"
                      title={data.categoryStatus[key].error}
                    >
                      Needs retry
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data?.communities.map((community) => (
              <tr key={community.id}>
                <th scope="row" className="px-3 py-2.5 font-semibold">
                  {community.name}
                </th>
                {categories.map(([key]) => (
                  <td key={key} className="px-3 py-2.5 tabular-nums">
                    {data.categoryStatus?.[key]?.lastSuccessAt ||
                    data.lastSuccessAt
                      ? community.counts[key] || 0
                      : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          © OpenStreetMap contributors · ODbL
        </a>
        . Coverage is not exhaustive. Community maps use saved points first,
        with live Google Places as a fallback.
      </p>
    </section>
  );
}
