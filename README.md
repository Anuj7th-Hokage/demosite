# demosite

MSPHC project monitoring web app. The Vite app lives in `web/`.

```bash
cd web
npm install
npm run dev
```

On Vercel, set Root Directory to `web`, Framework to Vite, Build Command to `npm run build`, and Output Directory to `dist`. Leave Include files outside the root directory on so `shared/` is available. If Root Directory stays at the repository root, `vercel.json` installs and builds `web/` and publishes `web/dist`.
