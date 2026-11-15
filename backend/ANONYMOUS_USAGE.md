# Consented guest usage

Admin Overview reports consenting guest browsers, visits, estimated visible time,
page/community/model/property views, search-use counts, devices and referral hosts.
Only SuperAdmins can read the report. It is not a count of every person visiting Radar.

## Privacy and retention policy

This implementation assumes a private business operating in Alberta, Canada.
Confirm the operator's jurisdiction and applicable obligations before deployment.
Alberta PIPA and, where applicable, federal PIPEDA are relevant starting points;
government-department records schedules should not be assumed to apply to Radar.
This implementation is not a legal compliance certification.

Official starting points (verify current requirements with the privacy officer):
- https://www.alberta.ca/personal-information-protection-act
- https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/

The default application retention period is **30 days**, not a statutory minimum or
maximum. Set backend `ANONYMOUS_USAGE_RETENTION_DAYS` to an integer from 1 to 365;
invalid values fall back to 30. Choose and document a justified period for the
purpose, rather than retaining data merely because the application allows it.
Reporting windows are capped at the configured retention period. Cleanup runs on
backend startup and daily, so physical deletion can lag the cutoff until the next
successful cleanup. Monitor cleanup failures. Hosting access logs, backups and
third-party services have separate policies and are not purged by this routine.

No analytics identifier or event is created before explicit opt-in. The footer's
Analytics preferences allow refusal, withdrawal with deletion, and downloading
this browser's records. Browser/session UUIDs are pseudonymous identifiers, not a
guarantee of anonymity. No names, emails, raw IP addresses, raw search text or full
referral URLs are stored by this feature. Search events count usage only. Existing
account, inquiry and security records are separate and unchanged.

Known account browsers, authenticated visitors, Do Not Track and obvious bots are
excluded. Signing in deletes prior guest sessions for the linked browser. A
logged-out account holder on an unrecognized browser cannot reliably be identified
and excluded. Clearing browser storage also removes the browser's ability to
prove ownership for self-service export/deletion; retained records still expire.

## Deployment and access

Deploy frontend and backend together. Restarting the backend runs the idempotent
schema additions through `initDB.ts`; existing inventory/synchronization data is
unchanged. No historical activity is backfilled. Consent is versioned `usage-v1`.

Collection: `/api/anonymous-usage`; public policy: `/api/anonymous-usage/policy`.
Identify requires authentication. Export/withdraw require matching unpredictable
visitor and session identifiers, and return no records for an ownership mismatch.
The overview endpoint `/api/admin-overview/anonymous-usage` requires SuperAdmin.

Database-backed regression test (disposable database; do not use production):

```sh
ADMIN_NOTIFICATION_TEST_DATABASE_URL=postgresql://... npx tsx --test tests/anonymousUsage.test.ts
```

The suite checks consent, minimization, deduplication, entity visibility, DNT/bots,
role protection, export ownership, withdrawal, known-user exclusion and retention.
