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
type Setting = {
  kind: string;
  recipientIds: string[];
  reportHour: number;
  reportTime?: string;
  reportTimezone?: string;
};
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
  const sendManual = async (setting: Setting) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await fetch(`/api/admin-notifications/${setting.kind}`, {
        method: "PUT",
        headers: auth(),
        body: JSON.stringify(setting),
      });
      if (!saved.ok) throw new Error((await saved.json()).error);
      const response = await fetch(
        `/api/admin-notifications/send/${setting.kind}`,
        { method: "POST", headers: auth() },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage(result.message);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to send notification.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-6 text-slate-900 dark:text-slate-100">
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
          Communication centre
        </p>
        <h2 className="mt-2 text-2xl font-bold">Email notifications</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Manage your team alerts, daily reports and delivery status in one
          place.
        </p>
      </header>
      <p className="text-sm text-slate-600 dark:text-slate-300">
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
        <p
          role="status"
          className="text-sm text-emerald-700 dark:text-emerald-300"
        >
          {message}
        </p>
      )}
      {!data && !error && <p role="status">Loading notification settings…</p>}
      <div className="grid items-start gap-5 xl:grid-cols-3">
        {data?.settings.map((setting) => (
          <fieldset
            disabled={busy}
            key={setting.kind}
            className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm disabled:opacity-70 dark:border-slate-700 dark:bg-slate-900"
          >
            <legend className="px-2 text-base font-bold text-slate-950 dark:text-white">
              {names[setting.kind]}
            </legend>
            <div className="grid gap-2">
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
                  <span className="min-w-0 font-semibold">
                    {admin.name}
                    <span className="mt-0.5 block break-all text-xs font-medium text-slate-600 dark:text-slate-300">
                      {admin.email}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {setting.kind === "daily_buildbase" && (
              <div className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <label className="block text-sm font-semibold">
                  Daily report time
                  <input
                    aria-label="Daily report time"
                    type="time"
                    value={
                      setting.reportTime ||
                      `${String(setting.reportHour).padStart(2, "0")}:00`
                    }
                    onChange={(event) =>
                      setData({
                        ...data,
                        settings: data.settings.map((item) =>
                          item.kind === setting.kind
                            ? {
                                ...item,
                                reportTime: event.target.value,
                                reportHour: Number(
                                  event.target.value.slice(0, 2),
                                ),
                              }
                            : item,
                        ),
                      })
                    }
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  Time zone
                  <select
                    aria-label="Report time zone"
                    value={setting.reportTimezone || "UTC"}
                    onChange={(event) =>
                      setData({
                        ...data,
                        settings: data.settings.map((item) =>
                          item.kind === setting.kind
                            ? { ...item, reportTimezone: event.target.value }
                            : item,
                        ),
                      })
                    }
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="America/Edmonton">
                      Mountain Time — MDT / MST
                    </option>
                    <option value="UTC">UTC</option>
                  </select>
                </label>
                <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">
                  Mountain Time adjusts automatically for daylight saving.
                  Reports cover the selected local calendar day, from midnight to
                  send time, with full sync details attached.
                </p>
              </div>
            )}
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {setting.recipientIds.length} recipients selected ·{" "}
              {setting.kind === "daily_buildbase"
                ? "Send an actual report at any time."
                : "Send a report of pending requests or recent inquiries without creating new records."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => save(setting)}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white"
              >
                Save recipients
              </button>
              <button
                type="button"
                disabled={!setting.recipientIds.length || busy}
                onClick={() => sendManual(setting)}
                className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-800 disabled:opacity-50 dark:border-emerald-400 dark:text-emerald-200"
              >
                Save & send report now
              </button>
            </div>
          </fieldset>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <h3 className="font-bold">Recent deliveries</h3>
        <button
          type="button"
          disabled={busy}
          onClick={() => load().catch((e) => setError(e.message))}
          className="text-sm text-emerald-700 dark:text-emerald-300"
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
            <p className="text-xs text-slate-600 dark:text-slate-300">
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
                  className="mt-2 font-semibold text-emerald-700 dark:text-emerald-300"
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
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No notifications queued yet. New events appear here after
            submission, or use a manual send above. Saving recipients alone does
            not send email.
          </p>
        )}
      </div>
    </section>
  );
}
