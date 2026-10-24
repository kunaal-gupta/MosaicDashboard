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

## Base44 floor-plan preview

Use Node.js 22.12+ (validated with Node.js 24). Install with `npm install --package-lock=false` (this repository has no lockfile).

Set `BASE44_ACCESS_TOKEN` in your server environment or an ignored `.env.local` file, then restart Vite. Never prefix this token with `VITE_`, commit it, or include it in browser code. The Gemini key mentioned above is not used by the current application.

As a SuperAdmin, open **Admin → Base44 Floor Plans → Fetch Floor Plans**. The read-only preview shows returned FloorPlan records, metadata, gallery images, PDF and tour links, and the raw record. It does not import or overwrite dashboard data. Fetch errors retain the previous successful preview.

The Base44 SDK runs in Vite's server middleware, calling app `6a753a674c4cc993fb2a2cbb`. Allow HTTPS access to `base44.app`; the existing UI also needs `cdn.tailwindcss.com`, `fonts.googleapis.com`, `fonts.gstatic.com`, and `images.unsplash.com`.

Validate with `npx tsc --noEmit` and `npm run build`. Both `npm run dev` and `npm run preview` serve the preview API. A static `dist` deployment does **not** include the API: deploy an authenticated backend for `/api/base44/floor-plans` first. The current application uses client-side demo login; the sidebar role check and same-origin middleware checks are not production authorization. Use the Vite workflow only in a trusted development environment.
