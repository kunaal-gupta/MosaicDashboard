import React, { useEffect, useState } from "react";
import { COMMUNITIES } from "../../constants";
import {
  normalizeInvitePermissions,
  type ModulePermissions,
} from "../../backend/shared/invitePermissions";
const modules = [
  ["inventoryAccess", "Inventory"],
  ["analyticsAccess", "Analytics"],
  ["quickPossessionAccess", "Quick Possession"],
  ["promotionalsAccess", "Promotionals"],
  ["modelsAccess", "Models"],
] as const;
export function ClientPermissions({
  relationshipId,
  permissions,
  onSaved,
}: {
  relationshipId: string;
  permissions: Partial<ModulePermissions>;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() =>
    normalizeInvitePermissions(permissions),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => {
    if (!editing) setDraft(normalizeInvitePermissions(permissions));
  }, [permissions, editing]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        `/api/agent-clients/${encodeURIComponent(relationshipId)}/permissions`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("mozaic_token") || ""}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ permissions: draft }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to save permissions");
      setEditing(false);
      setSuccess(
        "Client permissions updated. Changes apply on refresh or within one minute.",
      );
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save permissions");
    } finally {
      setSaving(false);
    }
  };
  const current = normalizeInvitePermissions(permissions);
  return (
    <section
      aria-label="Client permissions"
      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-bold">Client permissions</h4>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Manage module access and community scope without sending a new
            invitation.
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setError("");
              setSuccess("");
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-700 dark:border-slate-600 dark:text-emerald-300"
          >
            Manage permissions
          </button>
        )}
      </header>
      {success && (
        <p
          role="status"
          className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
        >
          {success}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 text-sm font-semibold text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}
      {editing ? (
        <form onSubmit={save} className="mt-5 space-y-5">
          <fieldset disabled={saving} className="space-y-5">
            <legend className="sr-only">Module permissions</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold dark:border-slate-700"
                >
                  {label}
                  <input
                    type="checkbox"
                    checked={draft[key]}
                    onChange={(event) =>
                      setDraft((previous) => ({
                        ...previous,
                        [key]: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-emerald-700"
                  />
                </label>
              ))}
            </div>
            {(["inventory", "analytics"] as const).map((module) => {
              const key = `${module}Communities` as const;
              const enabled = draft[`${module}Access`];
              const choices = [
                ...new Set([
                  ...COMMUNITIES.map((item) => item.name),
                  ...draft[key],
                ]),
              ].sort();
              return (
                <details
                  key={module}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                >
                  <summary className="cursor-pointer text-sm font-semibold">
                    {module === "inventory" ? "Inventory" : "Analytics"}{" "}
                    communities ·{" "}
                    {draft[key].length
                      ? `${draft[key].length} selected`
                      : "All communities"}
                  </summary>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Leave all unchecked to allow all communities. Inventory
                    scope also applies to Quick Possession and Promotionals.
                  </p>
                  <fieldset
                    disabled={!enabled}
                    className="mt-3 grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2 disabled:opacity-50"
                  >
                    <legend className="sr-only">
                      {module} community selection
                    </legend>
                    {choices.map((name) => (
                      <label
                        key={name}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={draft[key].includes(name)}
                          onChange={(event) =>
                            setDraft((previous) => ({
                              ...previous,
                              [key]: event.target.checked
                                ? [...previous[key], name]
                                : previous[key].filter(
                                    (value) => value !== name,
                                  ),
                            }))
                          }
                          className="accent-emerald-700"
                        />
                        {name}
                      </label>
                    ))}
                  </fieldset>
                </details>
              );
            })}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!modules.some(([key]) => draft[key])}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save permissions"}
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {modules.map(([key, label]) => (
            <div key={key}>
              <dt className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {label}
              </dt>
              <dd
                className={`mt-1 text-sm font-semibold ${current[key] ? "text-emerald-700 dark:text-emerald-300" : "text-slate-600 dark:text-slate-300"}`}
              >
                {current[key] ? "Enabled" : "Disabled"}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
