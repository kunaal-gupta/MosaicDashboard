# Admin notifications

Database startup creates the notification settings and durable outbox. In Admin →
Notifications & Email, select active superadmins separately for access requests,
new inquiries and daily Buildbase reports. No recipients are selected by default.
Existing inquiry routing and customer receipt emails remain in place.

Configure `NOTIFICATION_EMAIL_FROM` with the licensed no-reply mailbox that the
existing Azure Graph application may send from. It falls back to `EMAIL_FROM`.
The existing Azure tenant/client credentials and application `Mail.Send`
permission must be configured. No additional email provider is required.

The server checks every minute. Access/inquiry messages enter the outbox after
submission. The daily report runs at the chosen local report time, even when automatic
Buildbase syncing is disabled, and covers the selected local calendar day from midnight to send time. Keep the report
after your scheduled sync to include its results. Each date/recipient is queued
once; failed deliveries retry every 15 minutes, up to five attempts, and can be
retried from the settings page. Delivery is at least once if the process stops
between Graph accepting the message and recording delivery. Settings removal or
role deactivation prevents queued messages from being sent to that recipient.

Daily JSON attachments contain all recorded events/batches in the reporting
window, schedule state, errors, latest successful Apply and per-property details
for new batches. Historical batches retain whatever detail was originally stored.
Property update counts are processed existing properties; changed-field records
show before/after values. Existing sync behavior is unchanged.

Buildbase activity is retained indefinitely from this change. Previously purged
history cannot be recovered. Admin activity panels are superadmin-only and show
current activity (5 minutes) and all recorded recent activity (no 24-hour cutoff), refreshed every 30s.

Validation uses disposable PostgreSQL databases and a fake mail sender, never
live notifications. Set `ADMIN_NOTIFICATION_TEST_DATABASE_URL` to a disposable
database to run the integration test.

Scheduling supports minute precision and either UTC or `America/Edmonton`
(Mountain Time, automatically adjusting between MDT and MST). Existing UTC
schedules are preserved on migration; select Mountain Time to change them.

Each superadmin notification card has a manual report button: pending access
requests, the last 24 hours of inquiries, or the current Buildbase report. Manual
reports do not consume the automatic daily send for that local calendar date.
Inquiry routing has its own labelled test button, using the saved To/CC/BCC
recipients without creating an inquiry or emailing a customer confirmation.

Buildbase emails now separate the daily summary, sync health, new properties,
field-level changes, current visible active/pending inventory, and errors/skips.
Inventory counts are a current snapshot; additions/changes belong to the report
date in the chosen timezone. Large tables are capped at 40 visible entries per
section with complete data retained in the JSON attachment.
