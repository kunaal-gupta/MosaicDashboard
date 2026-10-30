# Invitation module permissions

Invite Centre now stores independent `quickPossessionAccess`, `promotionalsAccess` and `modelsAccess` booleans alongside Inventory/Analytics permissions in existing invitation and agent-client relationship JSONB. No database migration is required. At least one of the five modules must be enabled; category-only invitations are supported. Invite acceptance and authenticated access scope retain the complete normalized permission object.

Older invitations with missing switches inherit `inventoryAccess`, preserving prior navigation behavior. Explicit false always wins. Users without invitation scope retain existing public/module access. The acceptance page lists the enabled extra modules. These switches control invited-user module navigation and direct showcase/category routes; existing public inventory/model APIs remain public.

Desktop/mobile menus omit disabled modules. Direct category/model URLs show a module-access message before rendering their content. Denied category visits are not recorded as client activity. Category-only Promotionals access does not require Inventory access. Quick Possession and Promotionals respect an existing nonempty inventory community scope; no separate community picker is added for these modules.

Checks: `backend/node_modules/.bin/tsx --test backend/tests/invitePermissions.test.ts` covers legacy inheritance, explicit denials, unscoped users, independent category-only access and serialization. Browser verification uses mocked invitations (no live email) and covers POST flags, switches, desktop/mobile menus and direct URLs.

## Updating existing client access

In My clients, select an active linked client and use Manage permissions. The editor supports the same five modules plus Inventory/Analytics community scope, preserves unsaved edits during background refresh, and offers Save/Cancel with inline feedback. At least one module must remain enabled.

`PATCH /api/agent-clients/:relationshipId/permissions` validates booleans and community lists, then atomically updates the ACTIVE relationship owned by the signed-in Agent/Admin (or any ACTIVE relationship for SuperAdmin). It updates the relationship JSONB and timestamp; historical invitation data is retained and no email is sent. Invalid, revoked, paused and other-agent relationships cannot be edited.

Authenticated client sessions refresh their access scope every minute while visible and on focus/visibility return. A page reload also reads the latest scope. These are the existing public module-navigation restrictions; no public listing API is made private by this change.
