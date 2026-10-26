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

In **Admin → Floor Plans**, create or edit a model and use **Add interior** to add named interior options. Each interior has a separate collection of up to 20 JPG, PNG, WebP, or GIF photos (10 MB per photo). You can rename interiors, add or remove photos, or remove an interior before saving. Interior names must be unique within the model. Model-level photos remain separate.

Restart the backend after updating: database initialization adds the `floor_plans.interiors` JSONB column automatically. Existing models and their photos are preserved and start with no interior options. Saving uploads interior photos to the existing floor-plan upload storage. Removed photos are cleaned up after saving, while photos still referenced by the model or another interior on that model are retained. Interior options do not change the model-level property-default sync.

Run `cd backend && npx tsx --test tests/floorPlanInteriors.test.ts` to validate interior data and photo cleanup.

## Base44 floor-plan preview

Install frontend dependencies with `npm install --package-lock=false` and backend dependencies with `cd backend && npm ci`. The existing frontend lockfile is incomplete for npm 11 clean installs.
Set `BASE44_ACCESS_TOKEN` in the backend server environment or `backend/.env.development` (production: `backend/.env.production`). Never prefix this token with `VITE_`, commit it, or include it in browser code. The frontend `.env.local` is not used for this server credential.

Run the existing database-backed workflow: `cd backend && npm run dev` and, in another terminal from the repository root, `npm run dev`. The backend needs its usual PostgreSQL, JWT and frontend-origin configuration. Sign in as a SuperAdmin and open **Admin → Base44 Floor Plans → Fetch Floor Plans**.

The read-only preview shows returned FloorPlan records, metadata, gallery images, PDF and tour links, and raw records. It does not import or overwrite database data. Fetch errors retain the previous successful preview.

The Base44 SDK runs in the Express backend and calls app `6a753a674c4cc993fb2a2cbb` at `base44.app`. The endpoint `/api/admin-data/base44/floor-plans` uses the existing session authentication and SuperAdmin authorization. Production must route `/api` to Express, as with the other application APIs. Never expose the token through browser configuration.

Validate the frontend with `npm run build`; validate the backend with `cd backend && npm run build` and `npx tsx --test tests/base44Preview.test.ts`.
