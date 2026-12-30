<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1e8yiN_8RFpRZsrbBXW4Dsa5pywOa9PPo

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Model interiors and photos

In **Admin → Floor Plans**, create or edit a model and use **Add interior** to add named interior options. Each interior has a separate collection of up to 500 JPG, PNG, WebP, or GIF photos (10 MB per photo). You can rename interiors, add or remove photos, or remove an interior before saving. Interior names must be unique within the model. Model-level photos remain separate.

Restart the backend after updating: database initialization adds the `floor_plans.interiors` JSONB column automatically. Existing models and their photos are preserved and start with no interior options. Saving uploads interior photos to the existing floor-plan upload storage. Removed photos are cleaned up after saving, while photos still referenced by the model or another interior on that model are retained. Interior options do not change the model-level property-default sync.

Run `cd backend && npx tsx --test tests/floorPlanInteriors.test.ts` to validate interior data and photo cleanup.

## Base44 floor-plan preview

Install frontend dependencies with `npm install --package-lock=false` and backend dependencies with `cd backend && npm ci`. The existing frontend lockfile is incomplete for npm 11 clean installs.
Set `BASE44_ACCESS_TOKEN` in the backend server environment or `backend/.env.development` (production: `backend/.env.production`). Never prefix this token with `VITE_`, commit it, or include it in browser code. The frontend `.env.local` is not used for this server credential.

Run the existing database-backed workflow: `cd backend && npm run dev` and, in another terminal from the repository root, `npm run dev`. The backend needs its usual PostgreSQL, JWT and frontend-origin configuration. Sign in as a SuperAdmin and open **Admin → API Integrations → NHE Floor Plan Import → Fetch Floor Plans**.

The read-only preview shows returned FloorPlan records, metadata, gallery images, PDF and tour links, and raw records. It does not import or overwrite database data. Fetch errors retain the previous successful preview.

The Base44 SDK runs in the Express backend and calls app `6a753a674c4cc993fb2a2cbb` at `base44.app`. The endpoint `/api/admin-data/base44/floor-plans` uses the existing session authentication and SuperAdmin authorization. Production must route `/api` to Express, as with the other application APIs. Never expose the token through browser configuration.

Validate the frontend with `npm run build`; validate the backend with `cd backend && npm run build` and `npx tsx --test tests/base44Preview.test.ts`.


## Sync Base44 floor plans with Radar

Open **Admin → API Integrations → NHE Floor Plan Import → Fetch & Compare with Radar**. The server fetches every Base44 page and prepares an image-verified comparison in the background. Progress shows how many unique image downloads have been checked. This step reads Radar data and stages temporary files; it does not create floor plans, interiors, or permanent photos.

Expand each floor plan and interior to compare existing Radar photos with ordered Base44 thumbnails. Open any thumbnail at full size. Each incoming photo shows **Add**, **Skip**, **Append updated version**, or a download failure. You can choose a Radar model manually, rename an unrecognized interior, deselect plans/interiors, and choose **Yes, create** or **No, skip** for each unmatched model. Unmatched models default to Skip. After changing choices, click **Update comparison with my choices** to review their effects. **Sync with Radar** opens a final confirmation; **Confirm & Sync with Radar** starts the persistent job.

Matching ignores case, accents, surrounding/repeated whitespace, and punctuation separators. Multiple matching Radar models or interiors require review. Existing interior names and all manually uploaded photos are preserved. New interiors retain their source names and source image order. New floor plans also copy supported beds, baths, size, price, PDF, and tour fields; matched models also update their starting price, PDF and virtual-tour link when Base44 supplies valid values. These changes are shown alongside existing Radar values before confirmation. Missing or invalid values preserve Radar data; other matched model specifications are not overwritten.

Photo duplicates are detected by SHA-256 of the downloaded bytes **within the target interior**, including manually uploaded photos and earlier selected incoming photos. Identical content is skipped even when its source URL differs. Changed content at a previously imported Base44 image position or URL is appended as a new version; previous and manual images are never replaced or deleted by synchronization. Import provenance and source-to-Radar links make retries and repeated runs idempotent.

The server re-fetches Base44 before confirmation and revalidates Radar matches inside each floor-plan transaction. Manual floor-plan saves and syncs share a transaction lock to prevent concurrent case-variant duplicates. Conflicting floor plans are reported without stopping the remaining plans. Failed image downloads do not stop other images; **Prepare retry for failed items** generates another read-only comparison for affected plans, checks duplicates again, and requires confirmation. A page refresh reconnects to the current job. Reports persist in PostgreSQL and can be downloaded as JSON. An abandoned job becomes retryable after its progress heartbeat is stale for two minutes.

Restart the backend after updating to create the additive `base44_floor_plan_links`, `base44_photo_imports`, and `base44_sync_jobs` tables. Photos are permanently copied into the existing `uploads/floor-plans` storage and attached to `floor_plans.interiors[*].photo_paths`, never to model-level photos. Previews expire after 30 minutes or a server restart; temporary files are cleaned periodically. Preview preparation has a 1 GB staging budget, four concurrent downloads, and a 50 MB default per-image limit for Base44 synchronization. Set backend `BASE44_IMAGE_MAX_MB` to a whole number from 1 to 100 to change the sync limit, then restart the backend. Large downloads have a 60-second timeout. Manual file uploads retain their existing 10 MB per-file limit. Selected plans/interiors are staged first. Images beyond the staging budget are reported individually; select fewer plans and recheck for thumbnails, or explicitly confirm to retry them one by one during synchronization. Interiors support 500 photos, with manual uploads sent in batches of 20. Failures or limits are reported rather than silently truncating imports.

Keep `BASE44_ACCESS_TOKEN` in the backend environment. Network settings must allow `base44.app` and `media.base44.com`; current Base44 image URLs redirect to the media host. Additional trusted storage domains can be supplied as comma-separated hostnames in backend `BASE44_IMAGE_ALLOWED_HOSTS` and must also be allowed by the environment's egress policy. Downloads use verified HTTPS, validate redirect destinations, reject private/reserved addresses, enforce image byte signatures, and honor a configured HTTPS proxy. No Base44 authorization header is sent to image hosts.

Run `npm run build` in both the repository root and `backend`. Run the normal backend suite with `cd backend && npm test`. To include the PostgreSQL sync integration tests, set `RADAR_SYNC_TEST_DATABASE_URL` to a **dedicated disposable PostgreSQL database ending in `_test`**, then run `npm test`; those tests truncate their fixture tables. Without that variable the database integration test is explicitly skipped. The integration checks cover read-only preview, explicit consent, duplicates, manual-photo preservation, changed images, failures/retries, concurrent edits and creations, 69-photo interiors, authenticated API boundaries, and schema initialization.


## Listing photography and detail pages

**Admin → Floor Plans** lets you pick a builder, hide a model from the Models catalogue, and upload a PDF up to 20 MB. A hidden floor plan can still supply inventory listing media. The backend copies accessible legacy links into PDF storage after startup and keeps the link when a copy fails. Base44 sync stores the PDF bytes and reports download failures in its retryable job report. For a trusted custom PDF host, set the backend's `FLOOR_PLAN_PDF_ALLOWED_HOSTS` to comma-separated domain names. Replace private, expired, or non-PDF links by uploading a file.

Listing detail pages and inventory/map-search tiles share swipeable photo galleries. A listing receives photos only when **both its model name and interior package name match uniquely** after normalization. Missing, unknown or ambiguous interior packages show an explicit empty state and a link to browse the model catalogue. No other interior or generic model photography is attached to that property.

The detail page uses the dashboard's configured heading and body fonts, with client-facing pricing, possession, home details, location, floor-plan and virtual-tour actions. Thumbnail navigation, touch swiping, keyboard/full-screen viewing, inquiry, saved-property and hotlist actions remain available. Tile-gallery controls do not open or flip the card; clicking a photo opens the listing.

The **Models** header tab beside Promotionals opens `/models`, a searchable catalogue with bedroom filters, price/size sorting, starting prices, specifications, all available model/interior galleries, PDFs and virtual tours. Open a model for the full gallery and interior options. Prices and plans use existing Radar floor-plan fields. To populate or refresh these from Base44, fetch and compare records in **Admin → API Integrations → NHE Floor Plan Import**, review the pricing/plan changes, and confirm synchronization. Catalogue browsing never writes data or accesses the Base44 token.

Inventory and sales results default to tiles; explicit List or Map routes remain supported. The left charts/analytics column collapses to a narrow rail without losing chart/filter state, with the preference retained for the browser session.

Restart the backend after updating. No new database migration or dependency is required for this update. `/api/models` exposes public model specifications and galleries; `/api/inventory/model-gallery?model=...&interior=...` exposes only the matching interior's photos. `/api/inventory/photo?file=...&width=...` creates cached WebP previews at 480, 960, or 1600 pixels in `uploads/floor-plans/.thumbnails`. Originals remain unchanged. Gallery requests are cached per model **and interior**, and tiles load nearby slides/lazy thumbnails instead of large originals.

Run `cd backend && npx tsx --test tests/listingMedia.test.ts` to verify normalized model matching, safe image paths, interior ordering, thumbnail caching and original-file preservation. Run `npm run build` in both packages for build validation.


## API navigation and model interiors

SuperAdmins can find **Buildbase API**, **NHE Listing Export** (property listings shared with NHE), and **NHE Floor Plan Import** (NHE floor plans hosted on Base44) under **API Integrations**. The import page has its own `/admin/nhe-floor-plans` route. Existing Buildbase and listing-feed URLs remain unchanged. Base44 endpoint paths and backend credential names are retained for compatibility.

Use **Admin → Floor Plans → Add Record / Edit** to manage each model's interior packages. Interior cards start collapsed and show their names and photo counts. Adding a package opens its editor. Each model supports up to 50 named interiors, each with an ordered collection of up to 500 photos, including selections of 50 photos in one action. Uploads are automatically split into requests of at most 20 files. Manual photos retain the 10 MB file limit.

Restart the backend to run the additive `FLOOR_PLAN_INTERIORS_SCHEMA` migration from `initDB.ts`. It creates `floor_plans.interiors` as a non-null JSONB array, initializes older records to `[]`, and preserves existing model photos. Each entry has `{ id, name, photo_paths: string[] }`. Manual saves and NHE imports share validation and locking; unrelated edits preserve interiors, and removal cleans up only photos no longer used by the model or any remaining interior. The migration is safe to run repeatedly. The backend now explicitly declares the Sharp dependency used for gallery thumbnails.
Construction stages are optional transaction fields (1–20), editable from a property's transaction manager. Assigning or changing a stage starts its seven-day timer. Stages 1–14 set possession to `Under Construction: Stage X`; stages 15–20 set it to `Quick Possession: Stage X`. Stage 20 is final. Existing records remain unassigned until a stage is entered.

On backend startup, the re-runnable migration preserves the old property possession column as `possession_buildbase` (`possessionBuildbase` in the API/admin), and adds a separate `possession` override. Buildbase sync writes only the source field. It matches Rohit inventory by community, block/lot and address, so two homes under one lot number stay separate; a different address on a lot is added as a new property. Inventory and the NHE API prefer possession and fall back to possessionBuildbase when possession is missing or blank. New transaction snapshots inherit the latest stage and its timer. Clearing the latest transaction's stage clears the generated possession override.

The running backend checks stages on startup and every minute, advances one stage per elapsed seven days, and catches up after downtime without going past 20. The timer is independent of transaction update dates and Buildbase syncs. Deploy/restart the backend to apply the migration and enable progression. `cd backend && npm test` includes an isolated PostgreSQL-compatible migration/progression test using PGlite; it does not access the application's database.

SuperAdmins can use **Admin → Variance Sheet** (`/admin/construction-stages`) to preview and apply an `.xlsx` workbook up to 10 MB or 5,000 property rows. The importer detects Project, Description, Model, Style, Possession, Current Stage, Sale Status (or Sales Status), List Price, New List Price, and Notes by header. Project uses the existing community mapping. The importer matches by community, block/lot and address from Description, ignoring street-type abbreviations and quadrants. If either side has no address, the lot alone is used. Different addresses on one lot are separate homes. An address is required for new properties. When several rows share a community and block/lot, identical rows are imported once and differing rows are shown together, limited to the fields that differ, so the admin can choose one. The lowest price is preselected, or the first row when prices match. When Radar has several records for a lot, the importer prefers a matching address, then Rohit inventory, then an on-market listing. Initial maps to Stage 1, Completed to Stage 20, Available and Available - Internal Only to Active, Conditional to Pending, and Sold to Sold. New List Price takes priority when populated. Blank cells retain saved values.

The page has a toggle for Rohit Homes and Happy Planet Homes. Each import only reads and changes that builder's inventory. The Happy Planet Homes workbook has sections, each with a community heading and its own title row, and columns are found by title: Name (address), Block, Lot, Possession, Status, Layout (model), House size and List Price. Blank and TBD cells keep the saved value. A home filed under another community on Radar still matches when its block/lot and address agree. Layouts use the spelling of the matching floor plan, and a model already linked to a floor plan is not replaced by a layout without one. Possession is not changed for homes with a construction stage.

The section covers Rohit Homes inventory only, so upload the full workbook. The preview groups listings into Update (in both), Add (workbook only) and Mark as sold (Active or Pending on Radar, absent from the workbook), followed by rows needing attention and unchanged rows. Each type must be ticked in the confirmation dialog before anything is saved. Marking as sold adds a Sold transaction dated at the import and leaves the sold price blank. Listings that may still be in the workbook (same address under another lot, or in a community with an unreadable lot) show a caution and are not preselected. A later Buildbase sync that still reports a home as active sets it back to active. Sheets without a status or price, such as Completed Units (Community, Lot, Address, Plan, Package, Possession), are part of the workbook: their homes count as listed, so they are not marked as sold. Model or Plan, Style or Package (saved as Interiors) and Possession fill in values Radar is missing and never replace saved ones; possession is skipped for homes with a construction stage, which sets it. Notes can also be edited in Data Manager. On startup, a migration changes the unique rule on properties from block/lot to block/lot and address. Click a value to edit what will be imported, then recheck before confirming. New properties are saved with Rohit Homes as builder and require a positive price and recognized status. Apply revalidates selections under database locks. Price changes retain prior transaction snapshots for the price tracker. A changed stage restarts its seven-day timer. Notes appear on the property detail page, and ERP bonuses appear beside the listing price and in both PDF layouts. The import log records additions, sales and field changes for each applied workbook.

For local development, run `npm run dev` from `backend` to use the project’s TypeScript loader. It restarts when backend code changes, for example after a pull. ExcelJS’s `chainsaw` dependency pins `traverse` to 0.3.9 because the newer patch introduces module-sync dependencies that crash older IDE TypeScript loaders on Node 22.12.0. Run `npm ci` in `backend` after pulling dependency changes.

Quick Possession uses one shared rule across the website and NHE API/admin preview: only `Quick Possession: Stage 15` through `Quick Possession: Stage 20` qualifies, for every builder. Dates and readiness labels alone do not qualify. Buildbase sync continues storing its source data separately. Public display and exports prefer `possession` and fall back to `possessionBuildbase` when it is missing or blank. Quick Possession classification uses this resolved value and still requires stages 15–20. The outgoing NHE flag retains its existing `isQuickPossesion` spelling for compatibility.
