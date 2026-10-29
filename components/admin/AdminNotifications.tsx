import React, { useEffect, useState } from "react";
const auth = () => ({
  Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
  "Content-Type": "application/json",
});
const names: Record<string, string> = {
  access_request: "New access requests",
  daily_buildbase: "Daily Buildbase report",
  inquiry: "New property inquiries",
};
type Setting = { kind: string; recipientIds: string[]; reportHour: number };
type Data = {
  settings: Setting[];
  admins: { id: string; name: string; email: string }[];
  sender: string | null;
  deliveries: {
    id: string;
    kind: string;
    recipientId: string;
    createdAt: string;
    sentAt: string | null;
    attempts: number;
    lastError: string | null;
  }[];
};
export function AdminNotifications() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const response = await fetch("/api/admin-notifications", {
      headers: auth(),
    });
    if (!response.ok) throw new Error("Unable to load notification settings.");
    setData(await response.json());
  };
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  const save = async (setting: Setting) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin-notifications/${setting.kind}`, {
        method: "PUT",
        headers: auth(),
        body: JSON.stringify(setting),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setMessage(`${names[setting.kind]} saved.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save settings.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-xl font-bold">Superadmin email notifications</h2>
      <p className="text-sm text-slate-500">
        Choose recipients for each notification. Selecting nobody disables that
        notification. Existing inquiry routing and customer confirmations
        continue separately.
      </p>
      <p className="text-sm">
        No-reply sender:{" "}
        <strong>
          {data?.sender ||
            "Not configured — set NOTIFICATION_EMAIL_FROM on the server"}
        </strong>
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-emerald-700">
          {message}
        </p>
      )}
      {!data && !error && <p role="status">Loading notification settings…</p>}
      {data?.settings.map((setting) => (
        <fieldset
          disabled={busy}
          key={setting.kind}
          className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
        >
          <legend className="px-2 font-semibold">{names[setting.kind]}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {data.admins.map((admin) => (
              <label
                key={admin.id}
                className="flex items-center gap-3 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800"
              >
                <input
                  type="checkbox"
                  checked={setting.recipientIds.includes(admin.id)}
                  onChange={(e) =>
                    setData({
                      ...data,
                      settings: data.settings.map((item) =>
                        item.kind === setting.kind
                          ? {
                              ...item,
                              recipientIds: e.target.checked
                                ? [...item.recipientIds, admin.id]
                                : item.recipientIds.filter(
                                    (id) => id !== admin.id,
                                  ),
                            }
                          : item,
                      ),
                    })
                  }
                />
                <span>
                  {admin.name}
                  <span className="block text-xs text-slate-500">
                    {admin.email}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {setting.kind === "daily_buildbase" && (
            <label className="block text-sm">
              Daily report time (UTC)
              <select
                aria-label="Daily report hour UTC"
                value={setting.reportHour}
                onChange={(e) =>
                  setData({
                    ...data,
                    settings: data.settings.map((item) =>
                      item.kind === setting.kind
                        ? { ...item, reportHour: Number(e.target.value) }
                        : item,
                    ),
                  })
                }
                className="ml-3 rounded-lg border bg-white p-2 dark:bg-slate-800"
              >
                {Array.from({ length: 24 }, (_, hour) => (
                  <option key={hour} value={hour}>
                    {String(hour).padStart(2, "0")}:00 UTC
                  </option>
                ))}
              </select>
              <span className="mt-2 block text-xs text-slate-500">
                Covers the preceding 24 hours, including additions, updates,
                skipped rows, errors, schedule status and the last successful
                sync. Full recorded details are attached.
              </span>
            </label>
          )}
          <button
            type="button"
            onClick={() => save(setting)}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
          >
            Save recipients
          </button>
        </fieldset>
      ))}
      <div className="flex items-center justify-between">
        <h3 className="font-bold">Recent deliveries</h3>
        <button
          type="button"
          disabled={busy}
          onClick={() => load().catch((e) => setError(e.message))}
          className="text-sm text-emerald-700"
        >
          Refresh
        </button>
      </div>
      <div className="max-h-72 space-y-2 overflow-auto">
        {data?.deliveries.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700"
          >
            <strong>{names[item.kind]}</strong> ·{" "}
            {data.admins.find((admin) => admin.id === item.recipientId)?.name ||
              item.recipientId}
            <p className="text-xs text-slate-500">
              {new Date(item.createdAt).toLocaleString()} ·{" "}
              {item.sentAt
                ? `Sent ${new Date(item.sentAt).toLocaleString()}`
                : item.lastError
                  ? `${item.attempts >= 5 ? "Failed" : "Retry pending"} (${item.attempts}/5 attempts)`
                  : "Queued"}
            </p>
            {item.lastError && (
              <>
                <p role="alert" className="mt-1 text-red-600">
                  {item.lastError}
                </p>
                <button
                  disabled={busy}
                  type="button"
                  className="mt-2 font-semibold text-emerald-700"
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const response = await fetch(
                        `/api/admin-notifications/retry/${item.id}`,
                        { method: "POST", headers: auth() },
                      );
                      if (!response.ok)
                        throw new Error("Unable to queue retry.");
                      await load();
                    } catch (e) {
                      setError(
                        e instanceof Error ? e.message : "Retry failed.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Retry delivery
                </button>
              </>
            )}
          </div>
        ))}
        {data && !data.deliveries.length && (
          <p className="text-sm text-slate-500">No notifications queued yet.</p>
        )}
      </div>
    </section>
  );
}
