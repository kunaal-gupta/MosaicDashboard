import React, { useMemo, useState } from "react";
import type { Partner } from "../../types";
const websiteUrl = (value?: string) => {
  if (!value?.trim()) return null;
  try {
    const url = new URL(
      /^https?:\/\//i.test(value) ? value : `https://${value}`,
    );
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
};
export function AgenciesTable({
  partners,
  onEdit,
  onAdd,
  onDelete,
}: {
  partners: Partner[];
  onEdit: (p: Partner) => void;
  onAdd: () => void;
  onDelete: (p: Partner) => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("name");
  const rows = useMemo(
    () =>
      partners
        .filter(
          (p) =>
            (!status || p.status === status) &&
            (!search ||
              [
                p.companyName,
                p.id,
                p.email,
                p.phone,
                p.domain,
                p.website,
                p.notes,
              ].some((value) =>
                value?.toLowerCase().includes(search.trim().toLowerCase()),
              )),
        )
        .sort((a, b) =>
          sort === "updated"
            ? (new Date(b.updatedAt || 0).getTime() || 0) -
              (new Date(a.updatedAt || 0).getTime() || 0)
            : a.companyName.localeCompare(b.companyName),
        ),
    [partners, search, status, sort],
  );
  const input =
    "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";
  return (
    <section
      aria-label="Agency directory"
      className="space-y-5 text-slate-900 dark:text-slate-100"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold">Partner agencies</h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Contact details, domains, publication status and internal notes in
            one directory.
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Add agency
        </button>
      </header>
      <div className="flex flex-wrap gap-3">
        <input
          aria-label="Search agencies"
          placeholder="Search agencies, contacts or domains"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${input} min-w-[220px] flex-1`}
        />
        <select
          aria-label="Agency status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={input}
        >
          <option value="">All statuses</option>
          <option>Live</option>
          <option>Draft</option>
        </select>
        <select
          aria-label="Sort agencies"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className={input}
        >
          <option value="name">Agency name</option>
          <option value="updated">Recently updated</option>
        </select>
      </div>
      <p
        role="status"
        className="text-xs font-medium text-slate-600 dark:text-slate-300"
      >
        {rows.length} of {partners.length} agencies
      </p>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <table className="w-full min-w-[1500px] text-left text-sm">
          <caption className="sr-only">All agency details</caption>
          <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-200">
            <tr>
              {[
                "Agency",
                "Agency ID",
                "Email",
                "Phone",
                "Website",
                "Custom domain",
                "Status",
                "Internal notes",
                "Created",
                "Updated",
                "Actions",
              ].map((name, i) => (
                <th
                  key={name}
                  scope="col"
                  className={`px-4 py-4 ${i === 0 ? "sticky left-0 z-10 bg-slate-50 dark:bg-slate-800" : i === 10 ? "sticky right-0 z-10 bg-slate-50 dark:bg-slate-800" : ""}`}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr
                key={p.id}
                className="border-t border-slate-100 dark:border-slate-800"
              >
                <th
                  scope="row"
                  className="sticky left-0 z-10 min-w-40 bg-white px-4 py-4 font-semibold sm:min-w-48 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => onEdit(p)}
                    className="text-left text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    {p.companyName}
                  </button>
                </th>
                <td className="px-4 py-4 font-mono text-xs">{p.id}</td>
                <td className="px-4 py-4">
                  {p.email ? (
                    <a
                      className="text-emerald-700 hover:underline dark:text-emerald-300"
                      href={`mailto:${p.email}`}
                    >
                      {p.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  {p.phone ? (
                    <a className="hover:underline" href={`tel:${p.phone}`}>
                      {p.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-4">
                  {websiteUrl(p.website) ? (
                    <a
                      href={websiteUrl(p.website)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      {p.website}
                    </a>
                  ) : (
                    p.website || "—"
                  )}
                </td>
                <td className="px-4 py-4">{p.domain || "—"}</td>
                <td className="px-4 py-4">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.status === "Live" ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"}`}
                  >
                    {p.status}
                  </span>
                </td>
                <td className="min-w-64 max-w-80 whitespace-pre-wrap break-words px-4 py-4 text-slate-600 dark:text-slate-300">
                  {p.notes || "—"}
                </td>
                {[p.createdAt, p.updatedAt].map((date, i) => (
                  <td
                    key={i}
                    className="whitespace-nowrap px-4 py-4 text-xs text-slate-600 dark:text-slate-300"
                  >
                    {date ? new Date(date).toLocaleString() : "—"}
                  </td>
                ))}
                <td className="sticky right-0 z-10 bg-white px-4 py-4 dark:bg-slate-900">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      aria-label={`Edit ${p.companyName}`}
                      onClick={() => onEdit(p)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${p.companyName}`}
                      onClick={() => onDelete(p)}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="p-8 text-center text-sm text-slate-600 dark:text-slate-300">
            {partners.length
              ? "No agencies match these filters."
              : "No agencies yet. Add your first agency to get started."}
          </p>
        )}
      </div>
    </section>
  );
}
