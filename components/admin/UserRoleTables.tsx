import React, { useEffect, useRef, useState } from "react";
import type { User } from "../../types";
type Props = {
  users: User[];
  renderInsights: (user: User, close: () => void) => React.ReactNode;
};
const columns = [
  ["name", "Name"],
  ["role", "Access role"],
  ["professionalRole", "Professional role"],
  ["company", "Company"],
  ["title", "Title"],
  ["status", "Status"],
  ["lastActive", "Last active"],
] as const;
type SortKey = (typeof columns)[number][0];
const activityDate = (value?: string) =>
  value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : "—";
function RoleTable({
  title,
  users,
  onSelect,
}: {
  title: string;
  users: User[];
  onSelect: (user: User) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>(
    { key: "company", direction: "asc" },
  );
  const now = Date.now();
  const sorted = [...users].sort((a, b) => {
    const av =
      sort.key === "lastActive"
        ? a.isActive
          ? now
          : Date.parse(a.lastActive || "") || null
        : String(a[sort.key] || "").trim();
    const bv =
      sort.key === "lastActive"
        ? b.isActive
          ? now
          : Date.parse(b.lastActive || "") || null
        : String(b[sort.key] || "").trim();
    if (!av && bv) return 1;
    if (av && !bv) return -1;
    const result =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av || "").localeCompare(String(bv || ""), undefined, {
            numeric: true,
            sensitivity: "base",
          });
    return (
      (sort.direction === "asc" ? result : -result) ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id)
    );
  });
  const theme =
    title === "Superadmins"
      ? {
          border: "border-violet-200 dark:border-violet-800",
          header: "bg-violet-50 dark:bg-violet-950/40",
          text: "text-violet-900 dark:text-violet-200",
          badge:
            "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200",
          body: "bg-violet-50/20 dark:bg-violet-950/10",
        }
      : title === "Agents"
        ? {
            border: "border-emerald-200 dark:border-emerald-800",
            header: "bg-emerald-50 dark:bg-emerald-950/40",
            text: "text-emerald-900 dark:text-emerald-200",
            badge:
              "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
            body: "bg-emerald-50/20 dark:bg-emerald-950/10",
          }
        : title === "Clients"
          ? {
              border: "border-sky-200 dark:border-sky-800",
              header: "bg-sky-50 dark:bg-sky-950/40",
              text: "text-sky-900 dark:text-sky-200",
              badge:
                "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200",
              body: "bg-sky-50/20 dark:bg-sky-950/10",
            }
          : {
              border: "border-slate-200 dark:border-slate-700",
              header: "bg-slate-50 dark:bg-slate-800",
              text: "text-slate-900 dark:text-slate-100",
              badge:
                "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
              body: "",
            };
  return (
    <section
      aria-label={title}
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-slate-900 ${theme.border}`}
    >
      <header
        className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${theme.border} ${theme.header}`}
      >
        <h4 className={`font-bold ${theme.text}`}>
          {title}{" "}
          <span
            className={`ml-2 rounded-full px-2 py-1 text-xs ${theme.badge}`}
          >
            {users.length}
          </span>
        </h4>
        <span className="text-xs text-slate-600 dark:text-slate-300">
          Select a user for insights
        </span>
      </header>
      <div className="overflow-x-auto">
        <table
          aria-label={title}
          className="w-full min-w-[1000px] text-left text-[15px]"
        >
          <thead className={`text-xs uppercase ${theme.header} ${theme.text}`}>
            <tr>
              {columns.map(([key, label]) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={
                    sort.key === key
                      ? sort.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort((previous) => ({
                        key,
                        direction:
                          previous.key === key && previous.direction === "asc"
                            ? "desc"
                            : "asc",
                      }))
                    }
                    className="flex w-full items-center gap-2 px-4 py-3 text-left font-bold hover:text-emerald-700 dark:hover:text-emerald-300"
                  >
                    {label}
                    <span aria-hidden="true">
                      {sort.key === key
                        ? sort.direction === "asc"
                          ? "↑"
                          : "↓"
                        : "↕"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            className={`divide-y divide-slate-100 dark:divide-slate-800 ${theme.body}`}
          >
            {sorted.map((user) => (
              <tr
                key={user.id}
                onClick={() => onSelect(user)}
                className="cursor-pointer text-slate-700 hover:bg-emerald-50/60 focus-within:bg-emerald-50/60 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-within:bg-slate-800"
              >
                <td className="px-4 py-4">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(user);
                    }}
                    aria-label={`Manage ${user.name}`}
                    className="flex items-center gap-3 text-left focus-visible:outline-emerald-600"
                  >
                    {user.profilePhoto ? (
                      <img
                        loading="lazy"
                        src={user.profilePhoto}
                        alt=""
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold dark:bg-slate-700"
                      >
                        {user.name.charAt(0)}
                      </span>
                    )}
                    <span>
                      <span className="block text-base font-bold text-slate-900 dark:text-white">
                        {user.name}
                      </span>
                      <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">
                        {user.email}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold ${theme.badge}`}
                  >
                    {user.role}
                  </span>
                </td>
                <td className="px-4 py-4">{user.professionalRole || "—"}</td>
                <td className="px-4 py-4">{user.company || "—"}</td>
                <td className="px-4 py-4">{user.title || "—"}</td>
                <td className="px-4 py-4">
                  <span
                    className={
                      user.status === "Active"
                        ? "text-[15px] font-bold text-emerald-700 dark:text-emerald-300"
                        : "text-[15px] font-bold text-slate-600 dark:text-slate-300"
                    }
                  >
                    {user.status}
                  </span>
                </td>
                <td className="px-4 py-4 text-sm">
                  <span className="block whitespace-nowrap">
                    {activityDate(user.lastActive)}
                  </span>
                  {user.isActive && (
                    <span className="mt-1 block text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Active now
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!users.length && (
        <p className="p-5 text-sm text-slate-600 dark:text-slate-300">
          No users in this access role.
        </p>
      )}
    </section>
  );
}
export function UserRoleTables({ users, renderInsights }: Props) {
  const [selectedId, setSelectedId] = useState<string>();
  const selected = users.find((user) => user.id === selectedId);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
    else if (!selected) dialog.current?.close();
  }, [selected]);
  const groups = [
    { title: "Superadmins", roles: ["SuperAdmin"] },
    { title: "Agents", roles: ["Agent"] },
    { title: "Clients", roles: ["Builder/Client"] },
  ];
  const extraRoles = [...new Set(users.map((user) => user.role))].filter(
    (role) => !groups.some((group) => group.roles.includes(role)),
  );
  for (const role of extraRoles)
    groups.push({
      title: role === "Admin" ? "Administrators" : role,
      roles: [role],
    });
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <RoleTable
          key={group.title}
          title={group.title}
          users={users.filter((user) => group.roles.includes(user.role))}
          onSelect={(user) => setSelectedId(user.id)}
        />
      ))}
      <dialog
        ref={dialog}
        aria-label={
          selected ? `Insights for ${selected.name}` : "User insights"
        }
        onCancel={(event) => {
          event.preventDefault();
          setSelectedId(undefined);
        }}
        onClick={(event) => {
          if (event.target === dialog.current) {
            const bounds = dialog.current.getBoundingClientRect();
            if (
              event.clientX < bounds.left ||
              event.clientX > bounds.right ||
              event.clientY < bounds.top ||
              event.clientY > bounds.bottom
            )
              setSelectedId(undefined);
          }
        }}
        className="m-auto max-h-[90vh] overflow-y-auto w-[calc(100%-2rem)] max-w-6xl rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        {selected && renderInsights(selected, () => setSelectedId(undefined))}
      </dialog>
    </div>
  );
}
