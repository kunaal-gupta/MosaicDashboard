import React, { useEffect, useRef, useState } from "react";
import type { User } from "../../types";
type Props = {
  users: User[];
  onEdit: (user: User) => void;
  onDeleteUser: (user: User) => void;
  onOpenInsights: (user: User) => void;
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
    ? new Date(value).toLocaleString()
    : "Not recorded";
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
  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
        <h4 className="font-bold text-slate-900 dark:text-white">
          {title}{" "}
          <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {users.length}
          </span>
        </h4>
        <span className="text-xs text-slate-600 dark:text-slate-300">
          Select a user to manage
        </span>
      </header>
      <div className="overflow-x-auto">
        <table
          aria-label={title}
          className="w-full min-w-[1000px] text-left text-sm"
        >
          <thead className="bg-slate-50 text-xs uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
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
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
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
                      <span className="block font-semibold text-slate-900 dark:text-white">
                        {user.name}
                      </span>
                      <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">
                        {user.email}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="px-4 py-4">
                  <span className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold dark:bg-slate-800">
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
                        ? "font-semibold text-emerald-700 dark:text-emerald-300"
                        : "text-slate-600 dark:text-slate-300"
                    }
                  >
                    {user.status}
                  </span>
                </td>
                <td className="px-4 py-4 text-xs">
                  {user.isActive ? (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Active now
                    </span>
                  ) : (
                    activityDate(user.lastActive)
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
export function UserRoleTables({
  users,
  onEdit,
  onDeleteUser,
  onOpenInsights,
}: Props) {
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
  const act = (callback: (user: User) => void) => {
    if (!selected) return;
    dialog.current?.close();
    setSelectedId(undefined);
    callback(selected);
  };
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
        aria-labelledby="user-actions-title"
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
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        {selected && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="user-actions-title" className="text-xl font-bold">
                  {selected.name}
                </h3>
                <p className="mt-1 break-all text-sm text-slate-600 dark:text-slate-300">
                  {selected.email}
                </p>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSelectedId(undefined)}
                aria-label="Close user actions"
                className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              {[
                selected.role,
                selected.company,
                selected.title,
                selected.status,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-6 grid gap-3">
              <button
                type="button"
                onClick={() => act(onOpenInsights)}
                className="rounded-xl bg-emerald-700 px-4 py-3 text-left text-sm font-semibold text-white hover:bg-emerald-800"
              >
                View user activity & insights
              </button>
              <button
                type="button"
                onClick={() => act(onEdit)}
                className="rounded-xl border border-slate-300 px-4 py-3 text-left text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
              >
                Edit user
              </button>
              <button
                type="button"
                onClick={() => act(onDeleteUser)}
                className="rounded-xl border border-rose-200 px-4 py-3 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950"
              >
                Delete user
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
