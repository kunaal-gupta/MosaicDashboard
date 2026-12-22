import test from "node:test";
import assert from "node:assert/strict";
import {
  reportLocalTime,
  validReportTimeZone,
} from "../shared/reportSchedule.js";
test("Mountain report schedules follow MDT and MST, including local dates and repeated DST hours", () => {
  assert.deepEqual(
    reportLocalTime(new Date("2026-07-10T05:15:00Z"), "America/Edmonton"),
    { day: "2026-07-09", time: "23:15" },
  );
  assert.deepEqual(
    reportLocalTime(new Date("2026-12-10T06:15:00Z"), "America/Edmonton"),
    { day: "2026-12-09", time: "23:15" },
  );
  assert.deepEqual(
    reportLocalTime(new Date("2026-11-01T07:30:00Z"), "America/Edmonton"),
    reportLocalTime(new Date("2026-11-01T08:30:00Z"), "America/Edmonton"),
  );
  assert(validReportTimeZone("America/Edmonton"));
  assert(!validReportTimeZone("MDT"));
});

test("daily reporting starts at Mountain midnight rather than rolling back 24 hours", async () => {
  const { reportDayStart } = await import("../shared/reportSchedule.js");
  assert.equal(
    reportDayStart(
      new Date("2026-10-30T02:00:00Z"),
      "America/Edmonton",
    ).toISOString(),
    "2026-10-29T06:00:00.000Z",
  );
  assert.equal(
    reportDayStart(
      new Date("2026-03-08T20:00:00Z"),
      "America/Edmonton",
    ).toISOString(),
    "2026-03-08T07:00:00.000Z",
  );
  assert.equal(
    reportDayStart(
      new Date("2026-11-01T20:00:00Z"),
      "America/Edmonton",
    ).toISOString(),
    "2026-11-01T06:00:00.000Z",
  );
});
