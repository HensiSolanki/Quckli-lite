# Quckli-lite web

Next.js app for the borrowing power calculator. All lending maths happens in `apps/api`.

## Run locally

1. Start the API on port 3000 (see `apps/api`).
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL`.
3. Install and start the web app on port 3001:

```bash
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). The API must allow this origin in `WEB_ORIGIN`.
