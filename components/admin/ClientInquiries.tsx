import React, { useEffect, useState, useCallback } from "react";
type Inquiry = {
  id: string;
  clientName: string;
  clientEmail: string;
  phone: string;
  preferredContact: string;
  timeline: string;
  homeType: string;
  message: string;
  propertyId: string | null;
  address: string;
  community: string;
  model: string;
  at: string;
};
export function ClientInquiries({ clientId }: { clientId?: string }) {
  const [items, setItems] = useState<Inquiry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/agent-clients/inquiries${clientId ? `?clientId=${encodeURIComponent(clientId)}` : ""}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
            },
            cache: "no-store",
            signal,
          },
        );
        if (!res.ok)
          throw new Error("Unable to load client inquiries. Please retry.");
        const data = await res.json();
        if (!signal?.aborted) {
          setItems(data.inquiries || []);
          setError("");
        }
      } catch (e) {
        if (!signal?.aborted)
          setError(e instanceof Error ? e.message : "Inquiries unavailable");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [clientId],
  );
  useEffect(() => {
    const controller = new AbortController();
    setItems([]);
    load(controller.signal);
    const timer = setInterval(() => load(controller.signal), 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load]);
  const visible = items.filter((item) =>
    [
      item.clientName,
      item.clientEmail,
      item.address,
      item.community,
      item.model,
      item.message,
    ].some((value) =>
      value?.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  return (
    <section
      aria-label="Client inquiries"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">
            Client inquiries{" "}
            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
              {items.length}
            </span>
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Inquiries matched to linked clients’ account emails, submitted since
            linking. Refreshes every 30 seconds.
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => load()}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-emerald-700 disabled:opacity-50 dark:border-slate-700 dark:text-emerald-300"
        >
          Refresh inquiries
        </button>
      </header>
      <input
        aria-label="Search client inquiries"
        placeholder="Search client, property, community or message"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
      />
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {loading && !items.length && (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
          Loading inquiries…
        </p>
      )}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {visible.map((item) => (
          <details key={item.id} className="group py-4">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-800">
              <div>
                <p className="font-semibold">
                  {item.address || "General property inquiry"}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {item.clientName} ·{" "}
                  {[item.community, item.model].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="text-right">
                <time
                  className="text-xs text-slate-600 dark:text-slate-300"
                  dateTime={item.at}
                >
                  {new Date(item.at).toLocaleString()}
                </time>
                <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  View inquiry ↓
                </p>
              </div>
            </summary>
            <div className="mt-3 grid gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800 sm:grid-cols-2">
              <dl className="space-y-3 text-sm">
                {[
                  ["Client", item.clientName],
                  ["Email", item.clientEmail],
                  ["Phone", item.phone],
                  ["Preferred contact", item.preferredContact],
                  ["Purchase timeline", item.timeline],
                  ["Home type", item.homeType],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                      {label}
                    </dt>
                    <dd className="mt-1 break-words">
                      {value || "Not provided"}
                    </dd>
                  </div>
                ))}
              </dl>
              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                  Client message
                </h4>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                  {item.message || "No message provided."}
                </p>
                {item.propertyId && (
                  <a
                    href={`/inventory?property=${encodeURIComponent(item.propertyId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-block rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white"
                  >
                    View property
                  </a>
                )}
              </div>
            </div>
          </details>
        ))}
      </div>
      {!loading && !error && !visible.length && (
        <p className="py-4 text-sm text-slate-600 dark:text-slate-300">
          {search
            ? "No inquiries match your search."
            : "No inquiries from linked clients yet."}
        </p>
      )}
    </section>
  );
}
