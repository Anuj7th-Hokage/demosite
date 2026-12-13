# demosite

MSPHC project monitoring web app. The Vite app lives in `web/`.

```bash
cd web
npm install
npm run dev
```

On Vercel, keep **Root Directory** at the repository root (or `web` with “Include files outside the root directory” so `shared/` is available). Framework is **Vite**. Build Command: `npm run build`. Output Directory: `web/dist` (or `dist` if Root Directory is `web`).

If the dashboard still overrides the build to `react-scripts build`, leave it: the repo maps that command to the Vite build.
