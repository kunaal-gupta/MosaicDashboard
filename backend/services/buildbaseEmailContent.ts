type Row = Record<string, unknown>;
const object = (value: unknown): Row =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Row)
    : {};
const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.map(object) : [];
const escape = (value: unknown) =>
  String(value ?? "—").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const label = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const section = (title: string, content: string) =>
  `<h2 style="margin:28px 0 12px;color:#0f172a;font-size:17px;">${title}</h2>${content}`;
const empty = (message: string) =>
  `<p style="margin:0;color:#475569;font-size:13px;line-height:1.7;">${message}</p>`;
const table = (headings: string[], data: string[][]) =>
  `<table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:12px;line-height:1.6;text-align:left;color:#334155;"><tr>${headings.map((h) => `<th style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;color:#0f172a;">${h}</th>`).join("")}</tr>${data
    .slice(0, 40)
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td style="border-bottom:1px solid #e2e8f0;vertical-align:top;overflow-wrap:anywhere;">${cell}</td>`).join("")}</tr>`,
    )
    .join(
      "",
    )}</table>${data.length > 40 ? empty(`Showing 40 of ${data.length} entries. The attachment contains all entries.`) : ""}`;
export function buildBuildbaseEmailContent(value: unknown): string | undefined {
  const report = object(value);
  if (report.kind !== "buildbase_daily") return;
  const period = object(report.period),
    totals = object(report.totals),
    inventory = object(report.inventory),
    schedule = object(report.schedule),
    attempt = object(report.lastAttempt);
  const zone = String(period.timezone || "UTC");
  const time = (value: unknown) => {
    if (!value) return "Never recorded";
    const date = new Date(String(value));
    return Number.isNaN(date.getTime())
      ? "Not available"
      : escape(
          date.toLocaleString("en-CA", {
            timeZone: zone,
            timeZoneName: "short",
          }),
        );
  };
  const events = rows(report.events),
    batches = rows(report.batches);
  const changes: Row[] = batches.flatMap((batch) =>
    rows(object(batch.summary).changes).map((change) => ({
      ...change,
      syncedAt: batch.applied_at,
    })),
  );
  const added = changes.filter((change) => change.property === "added");
  const changed = changes.filter(
    (change) =>
      change.property !== "added" &&
      (Object.keys(object(object(change.audit).propertyChanges)).length ||
        Object.keys(object(object(change.audit).transactionChanges)).length),
  );
  const failures = events.filter((event) => event.event_status === "Failed");
  const money = (value: unknown) =>
    value == null
      ? "—"
      : Number.isFinite(Number(value))
        ? `$${Number(value).toLocaleString("en-CA")}`
        : escape(value);
  const address = (change: Row) =>
    `<strong>${escape(change.address)}</strong><br>${escape(change.community)}${change.model ? ` · ${escape(change.model)}` : ""}`;
  const fields = (change: Row) =>
    Object.entries({
      ...object(object(change.audit).propertyChanges),
      ...object(object(change.audit).transactionChanges),
    })
      .map(([field, value]) => {
        const delta = object(value);
        return `<strong>${escape(label(field))}</strong>: ${["list_price", "sold_price"].includes(field) ? money(delta.before) : escape(delta.before)} → ${["list_price", "sold_price"].includes(field) ? money(delta.after) : escape(delta.after)}`;
      })
      .join("<br>");
  return (
    `<p style="margin:0 0 16px;color:#475569;font-size:13px;line-height:1.7;"><strong>Report date: ${escape(report.reportDate)}</strong><br>From local midnight through ${time(period.to)} (${escape(zone)}). Property additions and changes below belong to this reporting day.</p>` +
    section(
      "At a glance",
      table(
        [
          "New properties",
          "Changed property events",
          "Active now",
          "Pending now",
        ],
        [
          [
            escape(totals.propertiesInserted ?? 0),
            String(changed.length),
            escape(inventory.active ?? 0),
            escape(inventory.pending ?? 0),
          ],
        ],
      ),
    ) +
    empty(
      "Active and pending are the current visible inventory snapshot, not the number added today.",
    ) +
    section(
      "Sync health",
      table(
        ["Detail", "Result"],
        [
          ["Last successful sync", time(report.lastSuccessfulSync)],
          [
            "Last sync activity",
            `${time(attempt.created_at)}<br>${escape(attempt.event_type)} · ${escape(attempt.event_status)}`,
          ],
          [
            "Last scheduled attempt",
            `${time(schedule.last_run_at)}<br>${escape(schedule.last_status)}`,
          ],
          ["Today’s completed sync batches", String(batches.length)],
          [
            "Rows received / processed / skipped",
            `${escape(totals.receivedRows ?? 0)} / ${escape(totals.processedRows ?? 0)} / ${escape(totals.skippedRows ?? 0)}`,
          ],
          [
            "Existing properties processed",
            escape(totals.propertiesUpdated ?? 0),
          ],
          [
            "Transactions added / updated",
            `${escape(totals.transactionsInserted ?? 0)} / ${escape(totals.transactionsUpdated ?? 0)}`,
          ],
        ],
      ),
    ) +
    section(
      "New properties today",
      added.length
        ? table(
            ["Property / community", "Status", "Listing price"],
            added.map((change) => [
              address(change),
              escape(change.status),
              money(change.listPrice),
            ]),
          )
        : empty(
            Number(totals.propertiesInserted) > 0
              ? `${escape(totals.propertiesInserted)} new properties were recorded. Individual property details are unavailable in the older batch logs; see the attachment for recorded summaries.`
              : "No new properties were added today.",
          ),
    ) +
    section(
      "Property changes today",
      changed.length
        ? table(
            ["Property", "What changed", "Synced at"],
            changed.map((change) => [
              address(change),
              fields(change),
              time(change.syncedAt),
            ]),
          )
        : empty(
            "No field-level property changes are recorded for this reporting day.",
          ),
    ) +
    section(
      "Errors and skipped records",
      failures.length || Number(totals.skippedRows) > 0
        ? table(
            ["Type", "Details"],
            [
              ...(Number(totals.skippedRows) > 0
                ? [["Skipped rows", escape(totals.skippedRows)]]
                : []),
              ...failures.map((event) => [
                `${escape(event.event_type)} · ${time(event.created_at)}`,
                escape(
                  object(event.details).error || JSON.stringify(event.details),
                ),
              ]),
              ...changes
                .filter((change) => change.property === "skipped")
                .map((change) => [
                  "Skipped property",
                  `${address(change)}<br>${escape(change.reason)}`,
                ]),
            ],
          )
        : empty("No sync errors or skipped records were recorded today."),
    ) +
    (schedule.last_error
      ? empty(`Latest scheduled error: ${escape(schedule.last_error)}`)
      : "") +
    empty(
      "Existing-property processing can include unchanged records. Older batches may have summary totals without individual property details; the attached report retains all available data.",
    )
  );
}
