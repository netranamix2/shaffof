# Deploy the web app to Vercel (mocks mode)

The site is the Next.js app in `web/`. In mocks mode it serves the snapshot in `web/mocks/`
(masked company names, no backend needed), so the deployed demo never depends on a running API.

## Settings

| What | Value |
|---|---|
| Root directory | `web` |
| Framework | Next.js (also set in `web/vercel.json`) |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output | Next.js default (`.next`), nothing to set |
| Node | 20 or newer (Vercel default is fine) |

## Environment variables

| Variable | Mocks demo | Live mode |
|---|---|---|
| `NEXT_PUBLIC_USE_MOCKS` | `true` (or unset: unset also means mocks) | `false` |
| `NEXT_PUBLIC_API_URL` | not needed | `https://<backend-host>/api/v1` |

`NEXT_PUBLIC_*` values are baked in at build time: after changing them, redeploy.
No secrets are needed. Never put tokens or keys into the repo or into these files.

## Deploy from the CLI

```powershell
cd web
npx vercel login
npx vercel --prod
```

- `vercel login` opens the browser; log in there yourself. No token is stored in the repo
  (the CLI keeps its own login in your user profile; `web/.vercel/` holds only the project link and is gitignored).
- The first `vercel --prod` asks a few questions: set up and deploy → yes; scope → your account;
  link to an existing project → no; project name → `shaffof`; code directory → `./` (you are already in `web`).
  Vercel detects Next.js and uses `web/vercel.json`.
- Later deploys: just `npx vercel --prod` from `web/`.

Check before deploying: `npm run build` in `web/` must pass locally. The build needs no backend.
While `app/layout.tsx` still loads fonts from Google (`next/font/google`), the build downloads them once;
Vercel has network access, so this only matters offline. If a local build fails inside `next/font`
after running `npm run dev`, delete `web/.next` and build again.

Alternative without the CLI: Vercel dashboard → Add New → Project → import the GitHub repo →
Root Directory `web` → Deploy.

## What works on the deployed demo

- All pages read `web/mocks/*.json`; the header shows the «моки» badge.
- `/documents`: the demo sets show the saved check result («Сохранённый результат проверки»).
  Uploading own files needs the backend, so the upload button stays disabled. The page does not
  probe the visitor's `localhost` when it is opened from a public domain.
- `/model` and `/sources` use `pipeline_status.json` and `model_info.json`. While these are the committed
  placeholders, the run time is shown as the latest 06:00 Tashkent; after `refresh_mocks` they show the real run.

## Refresh the snapshot from a real backend

With the backend running on port 8000 (after Akmal's first real pipeline run):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\refresh_mocks.ps1
```

```bash
scripts/refresh_mocks.sh
```

Both run `scripts/snapshot_api.py` into a temp folder and copy the result into `web/mocks/` only if it
succeeds, including `pipeline_status.json` and `model_info.json` (if the backend does not serve them yet,
the current files stay). Review the diff, commit, redeploy.

## Switch to live mode later

1. The backend must be reachable over **HTTPS** (an `https://` page cannot call `http://`), and its CORS list
   in `api/main.py` must include the Vercel domain (today it allows only `localhost:3000`). That change is the backend owner's.
2. Set the variables and redeploy:

```powershell
cd web
npx vercel env add NEXT_PUBLIC_USE_MOCKS production
npx vercel env add NEXT_PUBLIC_API_URL production
npx vercel --prod
```

Enter `false` and `https://<backend-host>/api/v1` when asked. To go back to the demo, set
`NEXT_PUBLIC_USE_MOCKS` to `true` and redeploy. Until the backend serves `/pipeline/status` and
`/model/info`, those two pages fall back to the mock files automatically.
