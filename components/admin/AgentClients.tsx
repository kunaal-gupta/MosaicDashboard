import React, { useCallback, useEffect, useRef, useState } from "react";

type Client = {
  id: string;
  clientId: string;
  name: string;
  email: string;
  company: string | null;
  status: string;
  agentName: string;
  relationshipStatus: string;
  lastSeenAt: string | null;
  isActive: boolean;
  favorites: number | null;
  hotlist: number | null;
  propertyViews: number | null;
  linkedAt: string;
};
type Saved = {
  id: string;
  address: string;
  community: string;
  model: string;
  at: string;
  dashboardType?: string;
};
type Activity = {
  id: string;
  kind: string;
  label: string;
  community: string | null;
  propertyId: string | null;
  dashboardType: string | null;
  at: string;
  address: string | null;
};
type Details = {
  client: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    status: string;
    linkedAt: string;
    permissions: {
      inventoryAccess?: boolean;
      analyticsAccess?: boolean;
      inventoryCommunities?: string[];
      analyticsCommunities?: string[];
    };
  };
  activity: Activity[];
  nextCursor: string | null;
  sessions: {
    id: string;
    loginAt: string;
    lastSeenAt: string;
    logoutAt: string | null;
    expiresAt: string;
    status: string;
    durationSeconds: number;
    logoutReason?: string;
  }[];
  favorites: Saved[];
  hotlist: Saved[];
  reports: {
    id: string;
    at: string;
    type: string;
    name: string;
    community: string;
    count: number;
  }[];
  communities: { community: string; views: number; lastViewedAt: string }[];
};
const date = (value?: string | null) =>
  value ? new Date(value).toLocaleString() : "Not recorded";
const auth = () => ({
  Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
});
const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900";
const button =
  "rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-slate-700 dark:text-emerald-300 dark:hover:bg-emerald-950";
const names: Record<string, string> = {
  PAGE_VIEW: "Opened page",
  COMMUNITY_VIEW: "Viewed community",
  PROPERTY_VIEW: "Viewed property",
  MODEL_VIEW: "Viewed model",
  FAVORITE_ADDED: "Liked property",
  FAVORITE_REMOVED: "Removed like",
  HOTLIST_ADDED: "Bookmarked property",
  HOTLIST_REMOVED: "Removed bookmark",
};
const pages: Record<string, string> = {
  LANDING: "Home",
  DASHBOARD: "Dashboard",
  SEARCH: "Property search",
  FAVORITES: "Liked properties",
  QUICK_POSSESSION: "Quick possession",
  PRICE_DROPS: "Promotionals",
  HOTLIST: "My hotlist",
  MODELS: "Models",
  ACTIVE_HOMES: "Active homes",
  SOLD_HOMES: "Sold homes",
  ADMIN: "Account area",
};
export function AgentClients({ onInvite }: { onInvite: () => void }) {
  const [directory, setDirectory] = useState<{
    clients: Client[];
    invites: {
      id: string;
      name: string;
      email: string;
      status: string;
      invitedAt: string;
      agentName: string;
    }[];
    asOf: string;
  } | null>(null);
  const [selected, setSelected] = useState<string>();
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [details, setDetails] = useState<Details | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [loading, setLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/agent-clients", {
        headers: auth(),
        cache: "no-store",
      });
      if (!res.ok)
        throw new Error("Unable to load your clients. Please retry.");
      setDirectory(await res.json());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Client directory unavailable");
    } finally {
      setLoading(false);
    }
  }, []);
  const loadDetail = useCallback(async (id: string, signal?: AbortSignal) => {
    try {
      setDetailError("");
      const res = await fetch(`/api/agent-clients/${id}`, {
        headers: auth(),
        cache: "no-store",
        signal,
      });
      if (!res.ok)
        throw new Error(
          res.status === 404
            ? "This client is no longer linked to your account."
            : "Unable to load client activity. Please retry.",
        );
      const data = await res.json();
      if (!signal?.aborted && selectedRef.current === id)
        setDetails((previous) => {
          if (
            !previous ||
            !previous.activity.some((old) =>
              data.activity.some((event: Activity) => event.id === old.id),
            )
          )
            return data;
          const activity = [
            ...data.activity,
            ...previous.activity.filter(
              (old) =>
                !data.activity.some((event: Activity) => event.id === old.id),
            ),
          ].sort((a, b) =>
            BigInt(a.id) > BigInt(b.id)
              ? -1
              : BigInt(a.id) < BigInt(b.id)
                ? 1
                : 0,
          );
          return { ...data, activity, nextCursor: previous.nextCursor };
        });
    } catch (e) {
      if (!signal?.aborted && selectedRef.current === id) {
        setDetails(null);
        setDetailError(e instanceof Error ? e.message : "Activity unavailable");
      }
    }
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setDetails(null);
    loadDetail(selected, controller.signal);
    const timer = setInterval(
      () => loadDetail(selected, controller.signal),
      30000,
    );
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [selected, loadDetail]);
  const loadMore = async () => {
    if (!selected || !details?.nextCursor) return;
    const id = selected;
    const cursor = details.nextCursor;
    setMoreLoading(true);
    try {
      const res = await fetch(
        `/api/agent-clients/${id}?before=${encodeURIComponent(cursor)}`,
        { headers: auth(), cache: "no-store" },
      );
      if (!res.ok) throw new Error("Unable to load older activity.");
      const next: Details = await res.json();
      if (selectedRef.current !== id) return;
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              activity: [
                ...prev.activity,
                ...next.activity.filter(
                  (event) => !prev.activity.some((old) => old.id === event.id),
                ),
              ],
              nextCursor: next.nextCursor,
            }
          : prev,
      );
    } catch (e) {
      setDetailError(e instanceof Error ? e.message : "Activity unavailable");
    } finally {
      setMoreLoading(false);
    }
  };
  const visible =
    directory?.clients.filter((client) =>
      [client.name, client.email, client.company, client.agentName].some(
        (value) => value?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    ) || [];
  const renderSaved = (title: string, items: Saved[]) => (
    <section className={panel} aria-label={title}>
      <h4 className="font-bold">
        {title} ({items.length})
      </h4>
      {items.length ? (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => (
            <li key={`${item.id}-${item.dashboardType || ""}`} className="py-3">
              <a
                href={`/${item.dashboardType === "ANALYTICS" ? "analytics" : "inventory"}?${new URLSearchParams({ property: item.id, community: item.community })}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
              >
                {item.address}
              </a>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {[item.community, item.model].filter(Boolean).join(" · ")} ·{" "}
                {date(item.at)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          No properties saved here.
        </p>
      )}
    </section>
  );
  return (
    <section
      aria-label="My clients"
      className="space-y-5 text-slate-900 dark:text-slate-100"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            Client relationships
          </p>
          <h3 className="mt-1 text-2xl font-bold">My clients</h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Your invited clients, saved homes and recorded Radar activity.
            Refreshes every 30 seconds.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              load();
              if (selected) loadDetail(selected);
            }}
            disabled={loading}
            className={button}
          >
            Refresh clients
          </button>
          <button
            type="button"
            onClick={onInvite}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white"
          >
            Invite client
          </button>
        </div>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {!directory && !error && <p role="status">Loading your clients…</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Linked clients", directory?.clients.length],
          [
            "Online now",
            directory?.clients.filter((client) => client.isActive).length,
          ],
          [
            "Pending invitations",
            directory?.invites.filter((invite) => invite.status === "PENDING")
              .length,
          ],
          [
            "Client bookmarks",
            directory?.clients.reduce(
              (sum, client) => sum + (client.hotlist || 0),
              0,
            ),
          ],
        ].map(([label, value]) => (
          <div key={String(label)} className={panel}>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {label}
            </p>
            <strong className="mt-2 block text-2xl">{value ?? "—"}</strong>
          </div>
        ))}
      </div>
      <input
        aria-label="Search my clients"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search clients, email or agent"
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-900"
      />
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <tr>
              {[
                "Client",
                "Agent",
                "Relationship",
                "Activity",
                "Last active",
                "Likes",
                "Bookmarks",
                "Property views",
                "Details",
              ].map((label) => (
                <th key={label} className="px-4 py-3">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((client) => (
              <tr
                key={client.id}
                className={`border-t border-slate-100 dark:border-slate-800 ${selected === client.id ? "bg-emerald-50/50 dark:bg-emerald-950/30" : ""}`}
              >
                <th scope="row" className="px-4 py-4 text-left">
                  <span className="block font-semibold">{client.name}</span>
                  <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">
                    {client.email}
                  </span>
                </th>
                <td className="px-4 py-4">{client.agentName}</td>
                <td className="px-4 py-4">{client.relationshipStatus}</td>
                <td className="px-4 py-4">
                  {client.relationshipStatus !== "ACTIVE"
                    ? "Access inactive"
                    : client.isActive
                      ? "Online"
                      : "Offline"}
                </td>
                <td className="px-4 py-4 text-xs">{date(client.lastSeenAt)}</td>
                {[client.favorites, client.hotlist, client.propertyViews].map(
                  (n, i) => (
                    <td key={i} className="px-4 py-4 tabular-nums">
                      {n ?? "—"}
                    </td>
                  ),
                )}
                <td className="px-4 py-4">
                  <button
                    type="button"
                    disabled={client.relationshipStatus !== "ACTIVE"}
                    onClick={() => setSelected(client.id)}
                    className={button}
                    aria-label={`View activity for ${client.name}`}
                  >
                    View activity
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {directory && !visible.length && (
          <p className="p-6 text-sm text-slate-600 dark:text-slate-300">
            {search
              ? "No clients match your search."
              : "Clients appear here after accepting your invitation."}
          </p>
        )}
      </div>
      {directory && directory.invites.length > 0 && (
        <details className={panel}>
          <summary className="cursor-pointer font-semibold">
            Invitations without a linked client ({directory.invites.length})
          </summary>
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {directory.invites.map((invite) => (
              <li
                key={invite.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {invite.name || invite.email}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {invite.email} · {invite.agentName} ·{" "}
                    {date(invite.invitedAt)}
                  </p>
                </div>
                <span className="text-xs font-semibold">{invite.status}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {selected && (
        <section aria-label="Selected client activity" className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xl font-bold">
              {details
                ? `${details.client.name} · Client insights`
                : "Client insights"}
            </h3>
            <button
              type="button"
              className={button}
              onClick={() => setSelected(undefined)}
            >
              Close client details
            </button>
          </div>
          {detailError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
            >
              {detailError}
            </p>
          )}
          {!details && !detailError && (
            <p role="status">Loading client activity…</p>
          )}
          {details && (
            <>
              <div className={panel}>
                <p className="text-sm font-semibold">
                  {details.client.email} · {details.client.status}
                </p>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Linked {date(details.client.linkedAt)}. Navigation and
                  like/bookmark history is recorded from this update onward.
                  Earlier saved homes, sessions and reports are shown where
                  recorded. Session and report panels show the latest 100
                  records since this relationship began.
                </p>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  {[
                    [
                      "Inventory access",
                      details.client.permissions.inventoryAccess,
                      details.client.permissions.inventoryCommunities,
                    ],
                    [
                      "Analytics access",
                      details.client.permissions.analyticsAccess,
                      details.client.permissions.analyticsCommunities,
                    ],
                  ].map(([label, enabled, communities]) => (
                    <div key={String(label)}>
                      <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {label as string}
                      </dt>
                      <dd className="mt-1 text-sm">
                        {enabled
                          ? (communities as string[] | undefined)?.join(", ") ||
                            "All permitted communities"
                          : "Disabled"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                {renderSaved("Client bookmarks / hotlist", details.hotlist)}
                {renderSaved("Liked properties", details.favorites)}
              </div>
              <section className={panel} aria-label="Communities explored">
                <h4 className="font-bold">Communities explored</h4>
                {details.communities.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {details.communities.map((item) => (
                      <li
                        key={item.community}
                        className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                      >
                        <strong>{item.community}</strong>
                        <p className="mt-1 text-xs">
                          {item.views} views · Last viewed{" "}
                          {date(item.lastViewedAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    No community views recorded yet.
                  </p>
                )}
              </section>
              <section className={panel} aria-label="Client activity timeline">
                <h4 className="font-bold">Activity timeline</h4>
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {details.activity.map((event) => (
                    <li
                      key={event.id}
                      className="flex flex-wrap justify-between gap-2 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          {names[event.kind] || event.kind}
                        </p>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                          {event.address ||
                            pages[event.label] ||
                            event.label ||
                            event.propertyId}
                          {event.community && event.community !== event.label
                            ? ` · ${event.community}`
                            : ""}
                          {event.dashboardType
                            ? ` · ${event.dashboardType === "ANALYTICS" ? "Analytics" : "Inventory"}`
                            : ""}
                        </p>
                      </div>
                      <time
                        dateTime={event.at}
                        className="text-xs text-slate-600 dark:text-slate-300"
                      >
                        {date(event.at)}
                      </time>
                    </li>
                  ))}
                </ul>
                {!details.activity.length && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    No navigation or saved-property changes recorded yet.
                  </p>
                )}
                {details.nextCursor && (
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={moreLoading}
                    className={`${button} mt-4`}
                  >
                    {moreLoading ? "Loading…" : "Load older activity"}
                  </button>
                )}
              </section>
              <section className={panel} aria-label="Client sessions">
                <h4 className="font-bold">Login and logout sessions</h4>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead className="text-xs uppercase text-slate-600 dark:text-slate-300">
                      <tr>
                        {[
                          "Login",
                          "Last seen",
                          "Logout / expiry",
                          "Status",
                          "Recorded duration",
                        ].map((label) => (
                          <th key={label} className="px-3 py-3">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {details.sessions.map((session) => (
                        <tr
                          key={session.id}
                          className="border-t border-slate-100 dark:border-slate-800"
                        >
                          <td className="px-3 py-3">{date(session.loginAt)}</td>
                          <td className="px-3 py-3">
                            {date(session.lastSeenAt)}
                          </td>
                          <td className="px-3 py-3">
                            {session.logoutAt
                              ? date(session.logoutAt)
                              : session.status === "Expired"
                                ? date(session.expiresAt)
                                : "Not logged out"}
                          </td>
                          <td className="px-3 py-3">{session.status}</td>
                          <td className="px-3 py-3">
                            {Math.floor(session.durationSeconds / 60)}m{" "}
                            {session.durationSeconds % 60}s
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!details.sessions.length && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    No sessions recorded since this client was linked.
                  </p>
                )}
              </section>
              <section className={panel} aria-label="Client reports">
                <h4 className="font-bold">Report downloads</h4>
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {details.reports.map((report) => (
                    <li
                      key={report.id}
                      className="flex flex-wrap justify-between gap-2 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">{report.name}</p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {report.type} ·{" "}
                          {report.community || "Multiple communities"} ·{" "}
                          {report.count} properties
                        </p>
                      </div>
                      <time className="text-xs text-slate-600 dark:text-slate-300">
                        {date(report.at)}
                      </time>
                    </li>
                  ))}
                </ul>
                {!details.reports.length && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    No report downloads recorded yet.
                  </p>
                )}
              </section>
            </>
          )}
        </section>
      )}
    </section>
  );
}
