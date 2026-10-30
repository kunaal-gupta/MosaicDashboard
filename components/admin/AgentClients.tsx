import { ClientPermissions } from "./ClientPermissions";
import { ClientInquiries } from "./ClientInquiries";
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
  interests: {
    kind: string;
    label: string;
    propertyId: string | null;
    community: string | null;
    dashboardType: string | null;
    views: number;
    lastViewedAt: string;
  }[];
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
  PAGE_VIEW: "Explored category",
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
const categoryKeys = new Set([
  "QUICK_POSSESSION",
  "PRICE_DROPS",
  "HOTLIST",
  "MODELS",
  "ACTIVE_HOMES",
  "SOLD_HOMES",
  "SEARCH",
]);
const meaningfulActivity = (event: Activity) =>
  [
    "PROPERTY_VIEW",
    "MODEL_VIEW",
    "COMMUNITY_VIEW",
    "HOTLIST_ADDED",
    "HOTLIST_REMOVED",
  ].includes(event.kind) ||
  (event.kind === "PAGE_VIEW" && categoryKeys.has(event.label));
const activityGroup = (event: Activity) =>
  event.kind.startsWith("HOTLIST_")
    ? "Bookmarks"
    : {
        PROPERTY_VIEW: "Properties",
        MODEL_VIEW: "Models",
        COMMUNITY_VIEW: "Communities",
        PAGE_VIEW: "Categories",
      }[event.kind] || "Other";
function ClientInterestSummary({ details }: { details: Details }) {
  const interests = details.interests || [];
  const properties = interests.filter((item) => item.kind === "PROPERTY_VIEW");
  const models = interests.filter((item) => item.kind === "MODEL_VIEW");
  const categories = interests.filter((item) => item.kind === "PAGE_VIEW");
  const totalViews = (items: typeof interests) =>
    items.reduce((sum, item) => sum + item.views, 0);
  const ranked = (items: typeof interests) => {
    const merged = new Map<string, (typeof interests)[number]>();
    for (const item of items) {
      const key = item.propertyId || item.label;
      const old = merged.get(key);
      merged.set(
        key,
        old
          ? {
              ...old,
              views: old.views + item.views,
              lastViewedAt:
                old.lastViewedAt > item.lastViewedAt
                  ? old.lastViewedAt
                  : item.lastViewedAt,
            }
          : { ...item },
      );
    }
    return [...merged.values()].sort(
      (a, b) =>
        b.views - a.views || b.lastViewedAt.localeCompare(a.lastViewedAt),
    );
  };
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ["Property views", totalViews(properties)],
          ["Distinct homes", ranked(properties).length],
          ["Model views", totalViews(models)],
          ["Bookmarks", details.hotlist.length],
        ].map(([label, value]) => (
          <div key={label} className={panel}>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {label}
            </p>
            <strong className="mt-2 block text-3xl tabular-nums">
              {value}
            </strong>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {label === "Bookmarks" ? "Currently saved" : "Since linked"}
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        {[
          ["Most viewed properties", properties],
          ["Models of interest", models],
          ["Categories explored", categories],
        ].map(([title, raw]) => {
          const items = ranked(raw as typeof interests).slice(0, 5);
          const max = items[0]?.views || 1;
          return (
            <section
              key={String(title)}
              className={panel}
              aria-label={String(title)}
            >
              <h4 className="font-bold">{title as string}</h4>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Top five by recorded views
              </p>
              {items.length ? (
                <ol className="mt-4 space-y-4">
                  {items.map((item) => (
                    <li key={item.propertyId || item.label}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 font-semibold">
                          {item.propertyId ? (
                            <a
                              className="hover:text-emerald-700 hover:underline"
                              href={`/${item.dashboardType === "ANALYTICS" ? "analytics" : "inventory"}?property=${encodeURIComponent(item.propertyId)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {item.label || "View property"}
                            </a>
                          ) : (
                            pages[item.label] || item.label
                          )}
                        </span>
                        <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-300">
                          {item.views} {item.views === 1 ? "view" : "views"}
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="mt-2 h-1 rounded-full bg-slate-100 dark:bg-slate-800"
                      >
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${(100 * item.views) / max}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {item.community ? `${item.community} · ` : ""}Last
                        viewed {date(item.lastViewedAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  No recorded views yet.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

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
  const [timelineFilter, setTimelineFilter] = useState("All activity");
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
    setTimelineFilter("All activity");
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
                {[client.hotlist, client.propertyViews].map((n, i) => (
                  <td key={i} className="px-4 py-4 tabular-nums">
                    {n ?? "—"}
                  </td>
                ))}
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
              <div className={`${panel} border-t-4 border-t-emerald-600`}>
                <div className="flex flex-wrap items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-xl font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                  >
                    {details.client.name
                      .split(" ")
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold">{details.client.name}</p>
                    <a
                      href={`mailto:${details.client.email}`}
                      className="break-all text-sm text-emerald-700 dark:text-emerald-300"
                    >
                      {details.client.email}
                    </a>
                    {details.client.company && (
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {details.client.company}
                      </p>
                    )}
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800">
                    {details.client.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Linked {date(details.client.linkedAt)}. Insights cover
                  recorded activity since this relationship began. Sessions and
                  reports show the latest 100 records. Views reflect browsing
                  interest, not purchase intent.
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
              <ClientPermissions key={selected} relationshipId={selected} permissions={details.client.permissions} onSaved={()=>{loadDetail(selected);load();}} />
              <ClientInterestSummary details={details} />
              <ClientInquiries clientId={details.client.id} />
              {renderSaved("Client bookmarks / hotlist", details.hotlist)}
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
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-bold">Activity timeline</h4>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Specific homes, models, communities and inventory
                      categories. Generic page visits are excluded.
                    </p>
                  </div>
                  <select
                    aria-label="Filter client activity"
                    value={timelineFilter}
                    onChange={(event) => setTimelineFilter(event.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {[
                      "All activity",
                      "Properties",
                      "Models",
                      "Communities",
                      "Categories",
                      "Bookmarks",
                    ].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </div>
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {details.activity
                    .filter(
                      (event) =>
                        meaningfulActivity(event) &&
                        (timelineFilter === "All activity" ||
                          activityGroup(event) === timelineFilter),
                    )
                    .map((event) => (
                      <li
                        key={event.id}
                        className="flex flex-wrap justify-between gap-3 py-4"
                      >
                        <div className="border-l-2 border-emerald-500 pl-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                            {names[event.kind] || event.kind}
                          </p>
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                            {event.propertyId ? (
                              <a
                                className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline dark:text-slate-100"
                                href={`/${event.dashboardType === "ANALYTICS" ? "analytics" : "inventory"}?${new URLSearchParams({ property: event.propertyId, ...(event.community ? { community: event.community } : {}) })}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {event.address ||
                                  event.label ||
                                  "View property"}
                              </a>
                            ) : (
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {pages[event.label] || event.label}
                              </span>
                            )}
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
                {!details.activity.some(
                  (event) =>
                    meaningfulActivity(event) &&
                    (timelineFilter === "All activity" ||
                      activityGroup(event) === timelineFilter),
                ) && (
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    No matching activity in the loaded timeline. Load older
                    activity when available.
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
