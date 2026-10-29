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
