# Quckli-lite

Borrowing-power calculator for mortgage brokers. A broker enters one client, the API applies each lender’s rules, and the UI shows how much each lender will lend. A chat panel answers questions about that scenario by calling the same calculator.

TypeScript throughout:

| Layer | Stack |
| --- | --- |
| Web | Next.js 16, React 19, Tailwind 4 (`apps/web`, port **3001**) |
| API | NestJS 12 REST, Prisma 7, PostgreSQL (`apps/api`, port **3000**) |
| AI | Groq, OpenAI-compatible client, tool calling |
| Tests | Jest unit tests and e2e tests in `apps/api` |
| CI | GitHub Actions: lint, unit tests, migrate, seed, e2e, builds, API Docker image |

The assignment brief is in [`docs/brief.pdf`](docs/brief.pdf).

## Local setup

You need Node.js 22+, npm, and PostgreSQL (local or Neon).

### 1. Database

Create an empty database. Copy the API env file and set both URLs:

```bash
cd apps/api
copy .env.example .env
```

On macOS/Linux use `cp` instead of `copy`.

For a local Postgres with no pooler, set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the same connection string. For Neon, use the pooled URL for the app and the direct URL for migrations.

Put a Groq key in `GROQ_API_KEY` if you want the assistant. The calculator and saved scenarios work without it.

### 2. API

From `apps/api`:

```bash
npm install
npx prisma migrate deploy
npm run db:seed
npm run start:dev
```

`npm install` also runs `prisma generate`. Seed upserts Lender A, B, and C from the brief. The API listens on [http://localhost:3000](http://localhost:3000). `GET /` still returns the Nest starter `Hello World!`.

Useful checks:

```bash
npm test
npm run test:e2e
npm run lint
```

E2e tests need a migrated, seeded database and a filled `apps/api/.env`.

### 3. Web

In a second terminal:

```bash
cd apps/web
copy .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). `NEXT_PUBLIC_API_URL` must point at the API. `WEB_ORIGIN` on the API must include `http://localhost:3001`.

The browser calls the API directly. CORS allows `GET`, `POST`, `PATCH`, and `OPTIONS`.

### 4. Docker (API only)

From the repo root:

```bash
docker build -t quckli-api apps/api
docker run --rm -p 3000:3000 --env-file apps/api/.env quckli-api
```

The image runs `prisma migrate deploy` on start, then `node dist/main.js`. Seed lenders after the first deploy:

```bash
docker run --rm --env-file apps/api/.env quckli-api npm run db:seed
```

The web app is meant to run on Vercel. `apps/web/vercel.json` turns off Vercel’s Git auto-deploy so GitHub Actions can deploy.

### Environment variables

API (`apps/api/.env`):

| Variable | Role |
| --- | --- |
| `DATABASE_URL` | App connection (pooled on Neon) |
| `DATABASE_URL_UNPOOLED` | Prisma migrations (direct). Falls back to `DATABASE_URL` |
| `PORT` | Default `3000` |
| `WEB_ORIGIN` | Comma-separated CORS origins |
| `GROQ_API_KEY` | Chat only. Keep it on the API |
| `GROQ_BASE_URL` | Default `https://api.groq.com/openai/v1` |
| `GROQ_MODEL` | Default `openai/gpt-oss-120b` |
| `CHAT_TIMEOUT_MS` | Default `25000` |
| `CHAT_RATE_LIMIT` / `CHAT_RATE_TTL_MS` | Default 20 requests / 60s |
| `OBSERVE_APP_KEY` / `OBSERVE_APP_SECRET` | Optional NestJS Observe |

Web (`apps/web/.env.local`):

| Variable | Role |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Browser-visible API base URL |

Never commit `.env` files. API keys stay in environment variables.

### API routes

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/lenders` | Lender rules from Postgres |
| `POST` | `/calculate` | Borrowing power for every stored lender |
| `POST` | `/scenarios` | Save a named scenario. The server recalculates |
| `GET` | `/scenarios` | List saved scenarios |
| `GET` | `/scenarios/:id` | Reopen one scenario |
| `PATCH` | `/scenarios/:id` | Rename and/or replace inputs, then recalculate |
| `POST` | `/chat` | Ask about the current calculated inputs |

## Design decisions and trade-offs

**All maths lives in the API.** `calculateForLender` in `apps/api/src/calculator/calculator.ts` is a pure function. The web app formats numbers and highlights the highest offer from API results. That keeps the reference cases testable in Jest and stops the browser from inventing a second formula.

**Lender rules live in Postgres.** Adding a fourth lender with the same columns is a seed/data change. The calculator maps Prisma `Decimal` values to numbers at the edge. There is no admin UI yet, so rule edits are still a database task.

**Scenario snapshots are JSON.** `Scenario.inputs` and `Scenario.results` are `jsonb`. Reopening is a single read. Saving always recalculates on the server, so a client cannot persist handmade results. The stored result is a snapshot: if lender rules change later, an old scenario still shows the numbers from save time until it is edited and saved again.

**The browser talks to the API.** There is no Next.js BFF. That is simpler to run locally and to host (Vercel + a separate API). CORS and `NEXT_PUBLIC_API_URL` become part of setup. Cookies/auth were left out of this take-home.

**Chat is tool-first and server-owned.** `POST /chat` receives the current calculated inputs plus the transcript. The model can call `calculate_borrowing_power` with optional field overrides. The API merges those onto the current scenario, validates them with the same rules as `POST /calculate`, and runs the calculator. The UI prints the tool results under the reply so a broker can check the figures.

**Prompting alone was not enough.** The Groq model still skipped tools, mixed up DTI and servicing, assumed the wrong highest lender, or quoted the old scenario after a what-if. `ChatService` retries with follow-up instructions and, for a few known question shapes, falls back to calling the calculator itself. Those fallbacks keep numbers coming from the calculator. They are also brittle: they look for phrases such as “credit card” plus a dollar amount, or “pay off” plus both a repayment and a balance.

**Failure is isolated to chat.** Missing key, timeout, rate limit, or an LLM outage returns a clear message. Calculate and scenarios keep working. Chat is rate-limited; the rest of the API is not.

**Validation is duplicated on purpose.** The form shows field errors immediately. The API still rejects bad payloads with `class-validator`. Chat overrides reuse those DTOs so a model cannot send a negative income into the calculator.

**Deploy split.** The API ships as a Docker image. The web app builds on Vercel. CI runs tests and builds on every push/PR, then deploys `master`/`main` when the Render and Vercel secrets are present.

Trade-offs I accepted for the time box:

- In-memory chat rate limiting. Fine for one API instance.
- No streaming chat. One request, one reply, 35s browser timeout.
- `class-validator` DTOs instead of Zod, matching the Nest starter already in the repo.
- Prisma 7 driver adapter (`@prisma/adapter-pg`) because that is what this Prisma version expects.
- Custom Tailwind UI instead of shadcn/ui.

## AI usage

Cursor was used as a coding assistant for scaffolding, implementation, tests, and this README. The next-round rule still applies: every submitted line has to be explainable and changeable by hand.

### What the tools wrote

- NestJS and Next.js app setup, Prisma schema/migration/seed, Docker, and GitHub Actions.
- Calculator, validation DTOs, lenders and scenarios modules, and the reference-case unit tests.
- Web form, results cards, scenario list, and chat panel.
- Chat module: Groq client, system prompt, `calculate_borrowing_power` tool loop, logging, and chat unit/e2e tests.
- Later chat guards that retry or fall back when the model skipped the calculator or misread a what-if.

### What I changed

<!-- Fill this in. Examples: renamed a field, tightened validation, rewrote a UI state, changed a rounding choice, fixed a test. -->

- [ ] _Add the changes you made by hand or after reviewing a generated diff._

### What I threw away

<!-- Fill this in. Examples: a generated approach you rejected, a library you removed, a prompt version you replaced. -->

- [ ] _Add generated ideas you discarded, and why._

## Assumptions

Where the brief left a choice, the code does this:

- **Tie between servicing and DTI.** `limitApplied` is `SERVICING`. The brief does not say which label to use.
- **Negative DTI.** `dtiLimit` is clamped at `$0`. Existing balances can exceed `gross × max DTI`.
- **Zero interest.** If the annual rate is `0`, the annuity factor is the number of months, so the formula does not divide by zero. Seeded lenders all have a positive rate.
- **Rounding.** Surplus, servicing limit, DTI limit, and monthly repayment round to the cent. Maximum borrowing is the lower of the two limits, rounded **down** to the nearest `$1,000`. Repayment is then computed on that floored amount at the lender’s actual rate (no buffer).
- **Zero or negative surplus.** Servicing limit and, if that is the binding constraint, maximum borrowing and repayment are `$0`.
- **Income fields.** Net monthly and gross annual income are household totals, matching the form labels.
- **Payoff what-ifs.** Paying off a loan needs both the monthly repayment and the outstanding balance. The assistant asks when either is missing.
- **Input caps.** The brief required “no negative numbers” and did not give maxima. The API and form also cap dependants at 20, loan term at 1–40 years, money fields at 2 decimal places, and each money field at a large upper bound so a typo cannot send an unbounded number.
- **Saved results.** Reopening shows the stored snapshot. Editing and saving recalculates with the current lender table.
- **Highlighting.** The highest `maxBorrowing` is highlighted. Ties highlight every lender on that amount. If every lender is `$0`, none is highlighted.
- **Chat scope.** The assistant may explain calculator results and what-if numbers. It declines personal advice (“should they buy?”) and unrelated topics.
- **Scenario names.** Names are required, trimmed, and limited to 120 characters. They are not unique.
- **IDs.** Scenario IDs are UUIDs. A malformed id returns `404`.

## Known gaps

- No auth. Anyone who can reach the API can list and edit every saved scenario.
- No delete for scenarios.
- Docker/Render start migrates and does **not** seed. A fresh production database needs `db:seed` or `POST /calculate` returns `503 No lenders are configured`.
- Reopened scenarios are not recalculated until the broker saves again.
- Chat still depends on a prompt plus regex follow-ups. Unusual wording can miss a what-if, and a fluent reply can still phrase a number poorly even when the tool block underneath is correct.
- “Which input is holding this client back the most?” has no sensitivity tool. The model has to invent a few what-ifs within three tool rounds.
- Chat history lives in the browser tab. Reloading or recalculating starts a new conversation.
- No frontend tests. Web CI is lint + production build.
- Stretch goals not done: AI evaluation set, token **cost** (logs record token counts, latency, prompt version, and tools), lender admin screen, PDF export.
- `GET /` is still the Nest hello-world route.
- Chat rate limiting is per process, in memory.
- NestJS Observe is wired with placeholder keys. Local runs work without a real Observe project.

## Next steps

With more time, in this order:

1. Recalculate on reopen, or show a “rules have changed” banner when stored results no longer match a fresh calculate.
2. Add scenario delete, and a tiny lender admin so rules can change without SQL.
3. Seed lenders from the container entrypoint (idempotent upsert) so a new deploy is usable without a manual step.
4. Replace the chat regex guards with a stricter contract: every quoted figure must appear in a tool result, otherwise rewrite the reply from those results.
5. Add a sensitivity tool that nudges one input at a time and reports which change moves the binding limit the most.
6. Persist chat with the scenario, add an evaluation set of the sample questions, and log estimated Groq cost.
7. Add auth, a health endpoint, and frontend tests for validation, stale results, and chat failure.
8. PDF export of the comparison.

## CI and hosting

`.github/workflows/ci.yml` runs on push and pull request:

1. API lint, unit tests, `prisma migrate deploy`, seed, e2e, build (Postgres 16 service).
2. Web lint and build.
3. API Docker image build.
4. On `master`/`main` only: Render deploy hook, then Vercel production deploy.

Required GitHub secrets for deploy: `RENDER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. The hosted API still needs Neon URLs, `WEB_ORIGIN` for the Vercel domain, and `GROQ_API_KEY`.
