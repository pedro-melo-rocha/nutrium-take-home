# Architecture Decisions

Why this app looks the way it does. One-liner per choice; deeper rationale in commit messages.

## Stack
- **Rails 7.2 API-only + standalone Vite React SPA** — clean separation, modern React DX.
- **`docker compose up` dev stack (db+api+web)** — reviewers test with only Docker installed; runs in development mode (dev gems + `/letter_opener` inbox, no master-key/prod config). Separate `api/Dockerfile.dev` from the prod `Dockerfile`.

## Testing
- **RSpec + FactoryBot backend; Vitest + RTL frontend** — standard senior stack for Rails + React.
- **Frontend tests target logic** — a thin pyramid: pure units (`lib/format` locale/duration/distance, `api` error-mapping contract, `buildQuery` param rules), then behaviour-level component tests on the pieces that branch (`Pagination` windowing/edge-disabled nav, `SearchBar` trim + geo toggle), then two integration tests over the signature flows with `fetch` mocked at the boundary (`AnswerModal` accept/reject PATCH + close-on-success, `ScheduleModal` lookup→supersede-confirm→create). No snapshots, no styling assertions — Tailwind classes are not under test.
- **Network mocked at `fetch`, real React Query** — components run their actual `useQuery`/`useMutation` against a stubbed `fetch`, so the query-key/invalidation wiring is exercised, not bypassed. `retry: false` test client asserts the first response.

## Email
- **letter_opener_web in dev (no real SMTP)** — browsable inbox at `/letter_opener`; works headless inside Docker (plain `letter_opener` shells out to a host browser → useless in a container). `api_only` strips the middleware its UI needs, so `development.rb` re-adds Cookies+Flash. Real send (Resend / SES / SMTP) is one line in `development.rb` if needed.
- **Post-commit enqueue, not in-transaction** — service objects (`Accept`, `Reject`) call `deliver_later` AFTER `ActiveRecord::Base.transaction { }` returns. Enqueueing inside the txn would risk sending mail for work that gets rolled back.
- **ActiveJob retry policy on `ApplicationJob`** — polynomial backoff on transient SMTP / network errors (5 attempts) and AR deadlocks (3 attempts); `discard_on ActiveJob::DeserializationError` so jobs for deleted records don't loop.
- **`slot_unavailable` is a distinct mail from `rejected`** — overlap auto-reject is a slot conflict, not a personal "no". Status is `rejected` (see Data); the separate mail keeps the copy honest. Mailer action is chosen in code, decoupled from the persisted status.
- **No "submitted" confirmation mail** — spec asks only for accept/reject notifications; skipping it cuts inbox noise + scope.

## Data
- **No `Guest` table** — spec is email-only, no auth; `guest_name` + `guest_email` denormalized on each request.
- **Nutritionist display fields (`title` / `license_number` / `photo_url` / `bio`)** — all nullable; back the reference search-result card. `bio` is stored but not in the list payload (personal-page detail, out of list scope).
- **`ends_at` snapshot, not derived** — accepted appointments are contracts at booking time; service-duration changes must not shift past bookings.
- **`nutritionist_id` denormalized on `appointment_request`** — required for the GiST exclusion constraint; query convenience is a bonus.
- **Status enum: `pending` / `accepted` / `rejected`** — three states, matching the spec vocabulary. Both guest-supersede and overlap auto-kill fold into `rejected` (spec: overlapping pendings are "automatically rejected"). Email copy still distinguishes the overlap case via the `slot_unavailable` mail.
- **`timestamptz` for `starts_at` / `ends_at`** — required for `IMMUTABLE` `tstzrange()` in the GiST expression.

## Concurrency & integrity
- **DB-level invariants over app-level** — Postgres partial unique (one pending per email) + GiST exclusion (no overlapping accepted) make races impossible regardless of app logic.
- **Transactional invalidation on new pending submit** — app marks prior pendings `rejected` before insert; unique index is the race-safety net.
- **Service objects own transactions** — `AppointmentRequests::{Create,Accept,Reject}` wrap each state change. Result objects (`success`/`record`/`error_code`) let controllers map to HTTP statuses without rescue forests.
- **Overlap surfaced on the nutritionist side, not blocked at request time** — when a pending request overlaps an already-*accepted* appointment, the nutritionist's Answer modal flags it proactively (names the clash, disables Accept, promotes Reject), and the `:overlap_conflict` 409 remains the authoritative guard for accept races. Blocking guests from *requesting* taken slots was considered and rejected: the guest flow is unauthenticated, so exposing/blocking taken slots would leak the professional's booked calendar to anyone; it needs an availability surface not in the spec; it can't replace the accept-time guard (two guests can pass a client check at once); and the spec resolves overlap *at accept time* ("if a request is accepted, all other overlapping pending requests … must be automatically rejected"), so preventing the situation would undercut the required mechanic.

## API
- **Search engine: Elasticsearch via `searchkick`** (extra-mile "Improved Search"; the JD lists ES as a plus) — replaces `LIKE '%q%'` with typo tolerance (`misspellings` edit-distance 1), accent folding (asciifolding — matters for `João`/`Inês`/`Guimarães`), `word_middle` partial matching, and relevance ranking with `name` boosted over service names. `NutritionistSearch` keeps its name + public interface; only the internals swapped, so the controller and JSON shape are untouched. Single engine — no Postgres fallback kept (ES is healthcheck-gated up before the API in compose; a shadow SQL path would be untested dead weight). Index = nutritionist doc embedding `service_names` / `locations` (downcased keyword for case-insensitive city filter) / `coordinates` (geo_point) / `has_coordinates` / `name_sort` (alphabetical default order). `Service after_commit` reindexes its parent. searchkick is the ergonomic layer; raw ES query-DSL would go through its `body:` escape hatch if needed.
- **Search: blank location → all cities; typed-but-invalid → Braga** — the reference image shows cross-city results (a Leiria professional) on an empty search, so a blank location lists every city (`location` returns `null`) rather than defaulting to Braga. The spec's "invalid location → Braga" is preserved for a *typed* location that yields zero results ("invalid" = no canonical city list to validate against). The response reports the resolved `location` (null in all-cities mode) so the UI labels results accordingly. This also makes the professional-picker reachable for every nutritionist, not only Braga ones.
- **Search pagination: `page` / `per_page` (default 10, cap 50)** — offset/limit on the ordered nutritionist set (not services); response carries a `pagination` block (`page`, `per_page`, `total_count`, `total_pages`). Ordered by `name, id` so offset paging is stable.
- **Distance sort = opt-in "near me" geo mode** — valid `lat`+`lng` → ES `_geo_distance` sort (nearest coord per nutritionist, `has_coordinates` filter excludes online/no-coord pros); the displayed `distance_km` is a small Ruby Haversine (no PostGIS dep). City filter + Braga default bypassed, `location` returns null, `sorted_by: "distance"`. Reference point is the guest (matches the locate-me UI), not the typed city. Partial/invalid coords silently fall back to location mode. Coordinates live on `service` (services are the physical locations).
- **Accept/reject nested under nutritionist** — `PATCH /nutritionists/:nutritionist_id/appointment_requests/:id`; the request is looked up through the nutritionist, so one belonging to a different professional 404s (enforces the spec's "answered by the same nutritionist" even without auth).
- **`PATCH` body uses `decision` (not `action`)** — `params[:action]` is reserved by Rails for the controller-action name.
- **Lookup endpoint exists** — `GET /appointment_requests/lookup?guest_email=` returns the guest's active (pending OR accepted) request so the frontend can show a confirmation dialog before superseding. No auth means anyone with an email can probe; acceptable for take-home scope (spec is no-auth).
- **Only pending is auto-superseded on new submit** — accepted appointments survive. If a guest wants to cancel an accepted appointment to book a new slot, the frontend dialog can explain; no separate "cancel my accepted" endpoint shipped (out of spec scope).
