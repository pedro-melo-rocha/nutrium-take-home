# Nutrium Take Home — Appointment Requests

Patients search nutritionists (by name / service / location) and request appointments; nutritionists accept or reject. Each decision emails the guest.

## Stack

- **Backend** — Rails 7.2 (API-only) + PostgreSQL
- **Search** — Elasticsearch 8 (`searchkick`): typo-tolerant, accent-folding, relevance-ranked, with geo "near me"
- **Frontend** — React 19 + TypeScript + Vite
- **Email** — ActionMailer; dev uses `letter_opener_web`
- **Tests** — RSpec (backend) + Vitest (frontend)

## Run with Docker (recommended)

```bash
docker compose up --build
```

Boots Postgres + Elasticsearch + the Rails API (auto migrate + seed + build search index) + the Vite SPA. The API waits for Elasticsearch to report healthy first.

| What | URL |
|------|-----|
| App | http://localhost:5173 |
| API | http://localhost:3000 |
| Nutritionist queue | http://localhost:5173/nutritionists/1/requests |
| Mailbox — accept/reject notification emails | http://localhost:3000/letter_opener |

**Email does not open a browser tab.** Notifications send server-side (`deliver_later`, after the DB transaction commits). In dev, `letter_opener_web` collects them in the browsable inbox above — open it manually; nothing auto-pops.

```bash
docker compose run --rm api bin/rails db:seed   # reseed without a reset
docker compose down -v                          # stop + wipe the database
```

## Run natively

Needs Ruby 3.3, Node 20+, PostgreSQL 14+, Elasticsearch 8 (`http://localhost:9200`; override with `ELASTICSEARCH_URL`).

```bash
cd api && bundle install && bin/rails db:create db:migrate db:seed && bin/rails server
cd web && npm install && npm run dev
```

`db:seed` builds the ES index (skipped if ES is down). Build it later with `bin/rails runner 'Nutritionist.reindex'`.

## Tests

```bash
cd api && bundle exec rspec   # specs tagged :search auto-skip when no ES cluster is reachable
cd web && npm test
```

## API

All endpoints under `/api/v1/`. JSON in, JSON out. No auth.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/nutritionists` | Search. Params: `q`, `location`, `lat`+`lng`, `page`, `per_page` (default 10, ≤50) |
| POST | `/appointment_requests` | Create request (body keyed `appointment_request`); supersedes the guest's prior pending |
| GET | `/appointment_requests/lookup?guest_email=` | Active request for an email, or `null` |
| GET | `/nutritionists/:id/appointment_requests?status=` | Queue (`pending` \| `accepted` \| `rejected`, default `pending`) |
| PATCH | `/nutritionists/:id/appointment_requests/:id` | `{ "decision": "accept" \| "reject" }` |

Behavior notes:

- **Search** — blank `location` lists every city; an invalid one falls back to `Braga`. Valid `lat`+`lng` sorts nearest→farthest, bypasses the city filter, and adds `distance_km` per result (services without coords excluded). Response carries the resolved `location` and a `pagination` block.
- **Accept** — auto-rejects other pending requests for the same nutritionist whose time range overlaps (guest gets a distinct `slot_unavailable` mail). A Postgres GiST exclusion constraint is the double-booking race guard; the partial unique index guards one-pending-per-guest on create.
- `decision`, not `action` — Rails reserves `params[:action]`.
- Errors: `422 validation_failed`, `409 overlap_conflict` / `concurrent_submission` / `invalid_state`.

## Key decisions

- API-only Rails + standalone Vite SPA over a Rails monolith — cleaner separation, modern frontend DX.
- Elasticsearch (searchkick) backs the improved search; no Postgres fallback kept (ES is healthcheck-gated up before the API).
- Guest identity is email-only; nutritionist views are unauthenticated.
