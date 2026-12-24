<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/8a55e797-fa9b-4531-8d5e-7b62e2a8f4ad

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy [.env.example](.env.example) to `.env` and set `CLOUDFLARE_WORKER_URL`, `JWT_SECRET`, `ADMIN_PHONE` and `ADMIN_PASSWORD`
3. Set the `GEMINI_API_KEY` in [.env](.env.example) to your Gemini API key
4. Run the app:
   `npm run dev`
