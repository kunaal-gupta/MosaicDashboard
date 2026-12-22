import React, { useEffect, useState } from "react";
type Coverage = {
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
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
async function amenityResponse(response: Response, endpoint: string) {
  const body = await response.text();
  let payload: Record<string, unknown> | null = null;
  try {
    payload = JSON.parse(body);
  } catch {
    /* A hosted SPA fallback often returns index.html here. */
  }
  if (!response.ok) {
    const advice =
      response.status === 401
        ? "Your session has expired. Sign in again."
        : response.status === 403
          ? "This action requires a SuperAdmin account."
          : response.status === 404 || response.status === 405
            ? "The hosted backend route is missing or /api is routed to the frontend. Deploy the latest backend and check the /api proxy."
            : [502, 503, 504].includes(response.status)
              ? "The hosted backend is unavailable. Check its health, startup logs and database connection."
              : "Check the hosted backend logs and database initialization.";
    const detail =
      typeof payload?.error === "string" ? payload.error.slice(0, 300) : "";
    const resolution =
      typeof payload?.resolution === "string"
        ? payload.resolution.slice(0, 400)
        : "";
    throw new Error(
      `${endpoint} returned HTTP ${response.status}${detail ? ` · ${detail}` : ""}. ${resolution || advice}`,
    );
  }
  if (!payload || typeof payload !== "object")
    throw new Error(
      `${endpoint} did not return JSON. Check the hosted /api proxy: it may be returning the frontend page instead of the backend.`,
    );
  return payload;
}
export function CommunityAmenities() {
  const [data, setData] = useState<Coverage | null>(null);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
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
      const payload = await amenityResponse(res, "Amenity status API");
      if (!Array.isArray(payload.communities))
        throw new Error(
          "The hosted amenity status API returned an unexpected response. Deploy the matching frontend and backend versions.",
        );
      setData(payload as unknown as Coverage);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error && e.message !== "Failed to fetch"
          ? e.message
          : "The hosted amenity status API could not be reached. Check the backend deployment and /api proxy.",
      );
    }
  };
  useEffect(() => {
    void load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);
  const refresh = async () => {
    setSending(true);
    setRefreshError("");
    try {
      const response = await fetch("/api/community-amenities/refresh", {
        method: "POST",
        headers: auth(),
      });
      await amenityResponse(response, "Amenity refresh API");
      setData((previous) =>
        previous ? { ...previous, running: true } : previous,
      );
      setTimeout(() => void load(), 1000);
    } catch (e) {
      setRefreshError(
        e instanceof Error
          ? e.message
          : "The hosted amenity refresh API could not be reached. Check the backend deployment and /api proxy.",
      );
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
            {data
              ? `${data.placeCount} saved places · ${data.communities.length} communities · coverage within 8 km`
              : error
                ? "Coverage unavailable · The hosted status API did not load"
                : "Loading saved community coverage…"}
          </p>
          {data && (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Last successful refresh:{" "}
              {data?.lastSuccessAt
                ? new Date(data.lastSuccessAt).toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "—"}{" "}
              ·{" "}
              {data?.running
                ? `Import running${data.progress ? ` · ${data.progress.current} (${data.progress.completed}/${data.progress.total} complete)` : ""}`
                : "Weekly automatic refresh"}
            </p>
          )}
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
      {(error || refreshError) && (
        <div
          role="alert"
          className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          {error && <p>{error}</p>}
          {refreshError && <p>{refreshError}</p>}
          <button
            type="button"
            onClick={() => void load()}
            className="font-semibold underline"
          >
            Retry status check
          </button>
        </div>
      )}
      {data?.error && (
        <p
          role="alert"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          {data.error} · Existing saved places are retained. If this is an
          OpenStreetMap HTTP/network failure, check backend access to
          overpass-api.de; Overpass timeouts or memory errors can be retried.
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
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {!data && (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-5 text-slate-500 dark:text-slate-400"
                >
                  {error
                    ? "Community coverage could not be loaded. Resolve the API error above, then retry the status check."
                    : "Loading coverage…"}
                </td>
              </tr>
            )}
            {data?.communities.map((community) => (
              <tr key={community.id}>
                <th scope="row" className="px-3 py-2.5 font-semibold">
                  {community.name}
                </th>
                {categories.map(([key]) => (
                  <td key={key} className="px-3 py-2.5 tabular-nums">
                    {data.lastSuccessAt ? community.counts[key] || 0 : "—"}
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
