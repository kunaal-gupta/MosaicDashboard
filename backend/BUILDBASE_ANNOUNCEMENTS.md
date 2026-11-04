# Automatic Buildbase outage announcement

Restart the backend after deployment. Initialization adds the nullable `announcements.automation_key` column, its unique index and `buildbase_api_health` state table without changing manual announcements.

The first unsuccessful Buildbase HTTP attempt creates an all-pages banner immediately, before internal retries. HTTP errors, network errors, empty responses, invalid JSON and an invalid inventory payload count as failure. Scheduled syncs, manual syncs and preview requests use the same API fetch lifecycle.

One banner is reused per calendar day in the configured Buildbase schedule timezone (America/Edmonton if no schedule exists). It stays eligible for display until the next local midnight, including daylight-saving transitions. A valid inventory response from any later attempt deactivates automated outage banners, including a successful internal retry. A new failure after recovery reactivates the same day's banner. No API credentials or response body is published.

This is API availability monitoring, not confirmation that applying imported rows succeeded. Database import failures retain their existing logs and reporting. Announcement persistence failures are logged and do not abort the API request. Concurrent outcomes are serialized, with older observations ignored and success winning timestamp ties.

The automatic banner cannot be dismissed locally; ordinary announcements keep their existing dismissal behavior. Open clients refresh announcement status every 30 seconds and on focus. Administrators can view the banner in the existing announcements manager.

Run `node --import tsx --test tests/buildbaseApiFetch.test.ts`. Set `ADMIN_NOTIFICATION_TEST_DATABASE_URL` to a local disposable test database and run the same command with `tests/buildbaseFailureAnnouncements.test.ts` to check the database lifecycle; it creates and drops an isolated database.
