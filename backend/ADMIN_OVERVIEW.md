# Radar admin overview

Both `/api/admin-overview` and `/api/admin-overview/details` require an authenticated SuperAdmin and return `Cache-Control: no-store`.

The activity endpoint retains its compact response and excludes email addresses. It lists every active account with a recorded last-active time, with no lookback cutoff. Online means an unexpired, non-revoked, non-logged-out session seen within five minutes. Older session retention still applies; the user record also supplies its last-active timestamp.

The details endpoint is fetched only while the admin overview is mounted. It returns:

- Visible Radar inventory totals and builder breakdowns, based on the latest transaction per property. Pending includes written/conditional variants. Sold includes all recorded dates. Hidden inventory is counted separately. Analytics-only properties are excluded.
- Buildbase latest activity, last apply attempt, last completed apply, schedule, and bounded batch counters. Full change logs remain in the Buildbase timeline.
- NHE latest request and successful response, 24-hour request/error counts, and stored export-source count. Source count is not the count served after eligibility filters. A successful response does not prove downstream import.
- All Admin/SuperAdmin accounts, including inactive accounts, with email, account status and session presence.
- User/access/inquiry totals and floor-plan PDF/tour coverage.

Sections query independently. A query failure returns null for that section and a section-specific error, while other sections remain available. Detailed errors are logged on the server. Integration credential presence is returned only as booleans; no keys are returned. This endpoint performs no remote API calls, sends no email, and runs no synchronization.

The UI refreshes every 30 seconds and provides manual refresh. Inventory and sync counters represent current recorded state, not time-series growth or a live external connectivity probe.
