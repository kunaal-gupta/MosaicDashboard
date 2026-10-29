# Agent client directory and activity

## Access and relationships

The authenticated `/api/agent-clients` directory uses the session actor, not a submitted agent ID. Agents and regular Admin accounts see only their own linked clients and invitations; SuperAdmins can see the full directory with agent names. Accepted client invitations already create `agent_client_access` records. Startup also backfills missing relationships from accepted client invitations, preserving existing ACTIVE/PAUSED/REVOKED relationships.

`GET /api/agent-clients/:relationshipId` checks ownership and ACTIVE relationship status before returning data. Revoked/paused relationships remain listed with activity counters hidden and no detail access. Responses are no-store. The public invitation validation/acceptance endpoints remain token-based; invite listing, creation, resend and revoke now require authentication plus matching agent ownership. Frontend invite management sends the session bearer token.

## Recorded information

- Client details show current bookmarks/hotlist, with addresses, models and communities; hidden properties are excluded. Likes are omitted from the directory, detail panels and activity timeline. Existing favorites APIs and client save actions are unchanged.
- Session login, last-seen, explicit logout or expiry and recorded duration. No session tokens, IP addresses or user-agent strings are returned to agents. Closing a browser is not treated as an explicit logout.
- Existing report downloads, with report name, community, property count and time.
- Specific category, community, property and model views from authenticated linked clients. Generic page openings are no longer collected. Categories include Quick Possession, Promotionals, Hotlist, Models, active/sold homes and property search (never the typed search text). Property and model labels resolve against the database. UI navigation is behavioral context, not security/authentication evidence.
- Successful server-side like/bookmark additions and removals. Recording failures never undo or fail a saved-property action.

Only active Builder/Client accounts with an ACTIVE agent relationship produce new activity records. The server assigns the actor from the authenticated session; supplied user IDs are ignored. The public activity collector accepts view kinds only, so login and bookmark mutation events cannot be submitted through it. Navigation events repeat-suppress within 30 seconds, including concurrent duplicate requests; every saved-property state change is retained. No search input, messages, form drafts, passwords or clipboard data are captured.

New navigation and saved-property change history starts when this update is deployed. Existing current bookmarks remain visible. Legacy generic page openings and like events are filtered before timeline pagination. Sessions and report records are restricted to the relationship start, and are subject to existing retention. The UI shows the most recent 100 sessions and reports. The event timeline loads older records in pages of 50; community totals cover all recorded events since the relationship began. Interest summaries aggregate all recorded property/model/category views since linking, independent of timeline pagination, and show totals, distinct homes and the top five in each category. Repeated views within the existing 30-second deduplication window count once. Timeline filters apply to loaded events; older events remain available through pagination.

## Setup and checks

Normal backend startup applies the idempotent `CLIENT_ACTIVITY_SCHEMA`, including indexes. No production credentials or live email sends are needed for validation. Run `ADMIN_NOTIFICATION_TEST_DATABASE_URL=<disposable PostgreSQL admin URL> backend/node_modules/.bin/tsx --test backend/tests/agentClients.test.ts` for ownership, revoked access, invitation backfill, bookmark/session/report visibility, actor spoofing, pagination and duplicate-recording checks.

## Client inquiries and self-service profile

`/admin/client-inquiries` and the selected-client inquiries panel use `GET /api/agent-clients/inquiries`. The server matches the inquiry email to the linked client account email (case-insensitive) and requires an ACTIVE relationship owned by the signed-in Agent/Admin, with submissions on or after linking. SuperAdmins may see all linked-client inquiries. `clientId` narrows this scope; submitted agent IDs never widen it. Public inquiries submitted with a different email cannot be reliably associated and remain in the existing superadmin inquiry inbox. Search, expandable message/contact details, property links and 30-second refresh are provided. Existing inquiry delivery is unchanged.

Agent Profile now renders for Agent/Admin accounts. `PUT /api/users/self/profile` accepts only the authenticated user's display/profile fields and uploaded profile/banner images. It preserves stored roles, status, email, internal notes and existing images; internal notes are omitted from the response. The user directory and all other user management remain SuperAdmin-only. Agents do not save global site configuration when updating their profile. The top Invite client entry remains available to Agent/Admin/SuperAdmin; the floating Admin button remains SuperAdmin-only.
