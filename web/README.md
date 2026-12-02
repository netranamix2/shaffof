# Tracer — web

Next.js 15 (App Router) + TypeScript + Tailwind v4 + shadcn/ui + TanStack Query + Recharts.

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

## Config (`web/.env.local`, see `.env.example`)

| Var | Default | Meaning |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | Backend base URL |
| `NEXT_PUBLIC_USE_MOCKS` | mocks on when unset | `false` → call the backend; otherwise serve `mocks/*.json` |

The demo mask toggle in the top bar sends `X-Demo-Mask: 1` (on by default).

## Layout

- `lib/api.ts` — API client (contract: `docs/00_API_contract.md`), `lib/mock.ts` — mock router
- `lib/types.ts` — types from the contract (replace with generated `api-types.ts` when the backend is up)
- `mocks/` — contract examples; `alerts.json` has 3 extra rows, matching cards in `tenders_extra.json`
- `app/alerts`, `app/tenders/[id]` — real screens; other routes are placeholders
