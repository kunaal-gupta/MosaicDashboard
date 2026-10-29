# Agent client directory and activity

## Access and relationships

The authenticated `/api/agent-clients` directory uses the session actor, not a submitted agent ID. Agents see only their own linked clients and invitations; SuperAdmins can see the full directory with agent names. Accepted client invitations already create `agent_client_access` records. Startup also backfills missing relationships from accepted client invitations, preserving existing ACTIVE/PAUSED/REVOKED relationships.

`GET /api/agent-clients/:relationshipId` checks ownership and ACTIVE relationship status before returning data. Revoked/paused relationships remain listed with activity counters hidden and no detail access. Responses are no-store. The public invitation validation/acceptance endpoints remain token-based; invite listing, creation, resend and revoke now require authentication plus matching agent ownership. Frontend invite management sends the session bearer token.

## Recorded information

- Current liked properties and bookmarks/hotlist, with addresses, models and communities; hidden properties are excluded.
- Session login, last-seen, explicit logout or expiry and recorded duration. No session tokens, IP addresses or user-agent strings are returned to agents. Closing a browser is not treated as an explicit logout.
- Existing report downloads, with report name, community, property count and time.
- New page, community, property and model views from authenticated linked clients. Property and model labels resolve against the database. UI navigation is behavioral context, not security/authentication evidence.
- Successful server-side like/bookmark additions and removals. Recording failures never undo or fail a saved-property action.

Only active Builder/Client accounts with an ACTIVE agent relationship produce new activity records. The server assigns the actor from the authenticated session; supplied user IDs are ignored. The public activity collector accepts view kinds only, so login and bookmark mutation events cannot be submitted through it. Navigation events repeat-suppress within 30 seconds, including concurrent duplicate requests; every saved-property state change is retained. No search input, messages, form drafts, passwords or clipboard data are captured.

New navigation and saved-property change history starts when this update is deployed. Existing current bookmarks/likes remain visible. Sessions and report records are restricted to the relationship start, and are subject to existing retention. The UI shows the most recent 100 sessions and reports. The event timeline loads older records in pages of 50; community totals cover all recorded events since the relationship began.

## Setup and checks

Normal backend startup applies the idempotent `CLIENT_ACTIVITY_SCHEMA`, including indexes. No production credentials or live email sends are needed for validation. Run `ADMIN_NOTIFICATION_TEST_DATABASE_URL=<disposable PostgreSQL admin URL> backend/node_modules/.bin/tsx --test backend/tests/agentClients.test.ts` for ownership, revoked access, invitation backfill, bookmark/session/report visibility, actor spoofing, pagination and duplicate-recording checks.
