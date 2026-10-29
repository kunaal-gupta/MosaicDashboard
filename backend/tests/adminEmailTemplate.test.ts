import test from "node:test";
import assert from "node:assert/strict";
import { buildAdminEmail } from "../services/adminEmailTemplate.js";
test("admin emails use branded inline HTML and preserve report paragraphs and attachments", () => {
  const html = buildAdminEmail({
    subject: "Buildbase daily report",
    body: "Added: 4\nUpdated: 2\n\nErrors: none",
    hasAttachment: true,
  });
  assert.match(html, /Radar · Admin notifications/);
  assert.match(html, /Added: 4<br>Updated: 2/);
  assert.match(html, /Detailed report attached/);
  assert.match(html, /background-color:#ffffff/);
});
test("request and inquiry content is escaped in headings and body without creating active HTML", () => {
  const html = buildAdminEmail({
    subject: "<script>bad</script>",
    body: '<img src=x onerror="bad()">\nA & B',
  });
  assert(!html.includes("<script>"));
  assert(!html.includes("<img"));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&quot;bad\(\)&quot;/);
  assert.match(html, /A &amp; B/);
  assert(!html.includes("Detailed report attached"));
});

test("Buildbase daily email separates daily changes, inventory snapshot, sync health and errors", () => {
  const html = buildAdminEmail({
    subject: "Radar daily Buildbase report — 2026-10-29",
    body: "fallback",
    hasAttachment: true,
    details: {
      kind: "buildbase_daily",
      reportDate: "2026-10-29",
      period: {
        from: "2026-10-29T06:00:00Z",
        to: "2026-10-30T02:00:00Z",
        timezone: "America/Edmonton",
      },
      totals: { propertiesInserted: 1, propertiesUpdated: 2, skippedRows: 1 },
      inventory: { active: 10, pending: 3 },
      lastSuccessfulSync: "2026-10-29T15:00:00Z",
      lastAttempt: {
        created_at: "2026-10-29T18:00:00Z",
        event_type: "Apply",
        event_status: "Failed",
      },
      schedule: { last_status: "Failed" },
      events: [
        {
          event_type: "Apply",
          event_status: "Failed",
          created_at: "2026-10-29T18:00:00Z",
          details: { error: "Timeout <script>" },
        },
      ],
      batches: [
        {
          applied_at: "2026-10-29T15:00:00Z",
          summary: {
            changes: [
              {
                property: "added",
                address: "123 New Road",
                community: "Keswick",
                model: "Fen",
                status: "Active",
                listPrice: 500000,
              },
              {
                property: "updated",
                address: "456 Updated Road",
                audit: {
                  transactionChanges: {
                    list_price: { before: 500000, after: 475000 },
                    status: { before: "Active", after: "Pending" },
                  },
                },
              },
              {
                property: "skipped",
                address: "Missing data",
                reason: "No address",
              },
            ],
          },
        },
      ],
    },
  });
  for (const text of [
    "New properties today",
    "Property changes today",
    "Sync health",
    "Last successful sync",
    "Active now",
    "Pending now",
    "123 New Road",
    "456 Updated Road",
    "$500,000 → $475,000",
    "Active → Pending",
    "Errors and skipped records",
    "Timeout &lt;script&gt;",
  ])
    assert(html.includes(text), text);
  assert(!html.includes(">fallback<"));
  assert(!html.includes("<script>"));
});
