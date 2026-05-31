# Nutri App — Appointment Requests

Patients search nutritionists by name / service / location and request appointments; Nutritionists accept or reject.

## Stack

- **Backend**: Ruby on Rails 7.2 (API-only) + PostgreSQL
- **Search**: Elasticsearch 8 via `searchkick` — typo-tolerant, accent-folding, relevance-ranked
- **Frontend**: React 19 + TypeScript + Vite
- **Tests**: RSpec (backend), Vitest + React Testing Library (frontend)
- **Email**: ActionMailer (letter_opener in dev)

## Layout

```
nutrium-take-home/
  api/   # Rails 7.2 API
  web/   # Vite React SPA
```

## Run with Docker (recommended)

```bash
docker compose up --build
```

This boots Postgres + **Elasticsearch** + the Rails API (auto create/migrate/**seed**, then builds the search index) + the Vite SPA. The API waits for Elasticsearch to report healthy before starting. Then:

| What | URL |
|------|-----|
| App (search, schedule, accept/reject) | http://localhost:5173 |
| API | http://localhost:3000 |
| **Mailbox** — every accept/reject notification email | http://localhost:3000/letter_opener |

The nutritionist queue for a given professional is at
`http://localhost:5173/nutritionists/<id>/requests` (e.g. `/nutritionists/1/requests`).

```bash
docker compose run --rm api bin/rails db:seed   # reseed without a reset
docker compose down -v                          # stop + wipe the database
```

## Prerequisites (native, without Docker)

- Ruby 3.3
- Node 20+
- PostgreSQL 14+ running locally
- Elasticsearch 8 running locally (`http://localhost:9200`) — set `ELASTICSEARCH_URL` to override

## Setup

```bash
# Backend
cd api
bundle install
bin/rails db:create db:migrate db:seed   # db:seed builds the ES index (skipped if ES is down)
bin/rails server          # http://localhost:3000

# Frontend (new terminal)
cd web
npm install
npm run dev               # http://localhost:5173
```

If Elasticsearch wasn't up when you seeded, build the index once it is:

```bash
cd api && bin/rails runner 'Nutritionist.reindex'
```

## Running tests

```bash
# Backend
cd api && bundle exec rspec

# Frontend
cd web && npm test
```

Search specs hit a real Elasticsearch and are tagged `:search`; they **skip
automatically** when no cluster is reachable, so a bare `bundle exec rspec`
stays green without ES. To run them, point `ELASTICSEARCH_URL` at a cluster
(`docker compose up elasticsearch`). The rest of the suite never touches ES.

## API endpoints

All endpoints under `/api/v1/`. JSON in, JSON out. No auth.

### Search nutritionists

```bash
# No location → lists nutritionists from every city
curl 'http://localhost:3000/api/v1/nutritionists'

# Filter by location + free-text query (name OR service name)
curl 'http://localhost:3000/api/v1/nutritionists?location=Porto&q=sport'

# Improved search (Elasticsearch): typo-tolerant + accent-folding + relevance-ranked
curl 'http://localhost:3000/api/v1/nutritionists?q=nutricao'   # → matches "Nutrição"
curl 'http://localhost:3000/api/v1/nutritionists?q=joao'       # → matches "João …"

# Paginate (page 1-based; per_page default 10, capped at 50)
curl 'http://localhost:3000/api/v1/nutritionists?location=Braga&page=2&per_page=5'

# "Near me": valid lat+lng sorts nearest→farthest, bypassing the city filter
curl 'http://localhost:3000/api/v1/nutritionists?lat=41.1579&lng=-8.6291'
```

A blank location lists every city (`location` comes back `null`); a typed but
invalid location ("invalid" = yields zero results) falls back to `Braga`. The
response reports the resolved `location`, so the frontend can label results,
plus a `pagination` block:

```json
{ "page": 1, "per_page": 10, "total_count": 6, "total_pages": 1 }
```

**Improved search (Elasticsearch).** Free-text `q` runs through Elasticsearch
(searchkick), so it tolerates typos (`nutricao` → `Nutrição`, `Mray` → `Mary`),
folds accents, matches partials/prefixes, and ranks by relevance with name
matches boosted over service-name matches — none of which the prior `LIKE`
substring match could do. Location resolution, pagination, and the JSON shape
are unchanged.

**Distance sort ("near me").** When both `lat` and `lng` are valid, results are
ordered nearest→farthest (Elasticsearch `_geo_distance` from that point), the
city filter and Braga default are bypassed (`location` comes back `null`),
`sorted_by` is `"distance"`, and each card carries `distance_km`. Services
without coordinates (online/remote) are excluded. Partial/invalid coords fall
back to location mode.

### Create an appointment request

```bash
curl -X POST 'http://localhost:3000/api/v1/appointment_requests' \
  -H 'Content-Type: application/json' \
  -d '{
    "appointment_request": {
      "service_id": 1,
      "guest_name": "Sara Pinto",
      "guest_email": "sara@example.com",
      "starts_at": "2026-06-02T10:00:00Z"
    }
  }'
```

Returns `201 Created` with the persisted record. Any prior `pending` request
from the same email is auto-rejected (one-pending-per-guest invariant; the
partial unique index is the race guard).

Errors:
- `422 validation_failed` — model validation error
- `409 concurrent_submission` — race lost on the partial unique index

### Lookup active request (frontend pre-check)

```bash
curl 'http://localhost:3000/api/v1/appointment_requests/lookup?guest_email=sara@example.com'
```

Returns `{ active: <request> | null }`. Lets the SPA show a confirmation
dialog before superseding an existing pending/accepted request.

### Accept / reject (nutritionist queue)

Nested under the nutritionist, so a request belonging to a different
professional 404s.

```bash
curl -X PATCH 'http://localhost:3000/api/v1/nutritionists/1/appointment_requests/42' \
  -H 'Content-Type: application/json' \
  -d '{ "decision": "accept" }'

curl -X PATCH 'http://localhost:3000/api/v1/nutritionists/1/appointment_requests/42' \
  -H 'Content-Type: application/json' \
  -d '{ "decision": "reject" }'
```

`decision` (not `action` — Rails reserves `params[:action]`).

On accept, all other pending requests for the same nutritionist whose time
range overlaps are auto-rejected (the guest gets a distinct `slot_unavailable`
mail framing it as a slot conflict). The Postgres GiST exclusion constraint
`no_overlapping_accepted` is the race guard against double-booking.

Errors:
- `409 overlap_conflict` — slot already taken by another accepted request
- `409 invalid_state` — request is not in `pending`
- `422 validation_failed`

Mails enqueue *after* the transaction commits (never inside it). In dev,
`letter_opener_web` collects them in a browsable inbox at
`http://localhost:3000/letter_opener` (no real SMTP).

### Nutritionist queue

```bash
curl 'http://localhost:3000/api/v1/nutritionists/1/appointment_requests?status=pending'
```

`status` ∈ `pending | accepted | rejected`. Defaults to `pending`.

## Notes / Decisions

- API-only Rails + standalone Vite SPA chosen over Rails monolith for cleaner separation and modern frontend DX.
- Search is backed by Elasticsearch (searchkick) for the "Improved Search" extra-mile feature; no Postgres fallback is kept (ES is healthcheck-gated up before the API).
- Search location falls back to `Braga` when invalid (zero-hit).
- Guest identity is email-only.
- Nutritionist views are unauthenticated.

See `DECISIONS.md` for the full architecture log.
