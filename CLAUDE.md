# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

maverick is a web app that gives the user a list of "today's" tasks (create, retrieve, update — no delete). `docs/ARCHITECTURE.md` is the accepted proposal and is the source of truth for sort rules, status transitions, and visual cues that aren't obvious from the code. Backend (FastAPI + SQLite) and frontend (React + MUI + Vite) are both implemented per that proposal; this is still a demo build, not a production service — the database is in-memory and resets on every restart.

## Architecture (per the proposal)

- **Stack**: Docker Compose with `backend` (FastAPI + uvicorn + Python 3.14, managed with `uv`) and `frontend` (React + MUI, served via the Vite dev server with a `/api` proxy to uvicorn) on a private bridge network; only the frontend is published externally.
- **Database**: SQLite, in-memory (`backend/src/maverick/db.py`), schema + 50-task demo dataset (airline-ops themed) seeded at process startup; all changes are transient and reset on restart.
- **Data model**: `tasks` (id, title ≤140 chars, description, due_date, status FK, created_date, updated_date — timestamps are column-default/trigger-set) and `status_lut` (id, title: Todo/Complete/Late).
- **Backend endpoints** (`backend/src/maverick/api.py`): `POST /tasks` (title+due_date required, status always starts Todo), `PATCH /tasks/{id}` (title/description/due_date/status), `GET /tasks?date=YYYY-MM-DD`, `GET /tasks/{id}`, `GET /health`. `due_date` must be `>= now` on create/update. `status=Late` is rejected as client input — it's only set by the overdue check (`db.apply_overdue_check`, run before every read). List-fetch sort: Late tasks always first (title asc), then the rest by due_date asc, title asc; a Late task carries forward onto every later day's list until its status changes (see doc TODO — this is implemented but unconfirmed with the customer).
- **Frontend** (`frontend/src/`): single-day card view (`TaskCard.tsx`) with a checkbox per task, Late in red/larger font, Complete in green/strikethrough. Clicking a task opens `TaskDialog.tsx` to edit it; switching status to Todo on a stale due_date auto-suggests `now+1d` (orange, larger font) per the doc, but only when the existing due_date is actually in the past. `DayNav.tsx` navigates a fixed 5-day window starting at page-load "today," wrapping at both ends. `NewTaskDialog.tsx` creates tasks.

Deferred/out of scope per the proposal: delete, email-parsed task creation, a mobile app. Database choice, hosting target (on-prem/cloud), and nginx-vs-vite-serve-for-production are flagged in the doc as open questions if the engagement proceeds past the demo.

## Commands

Backend (from `backend/`): `uv run uvicorn maverick.api:app --app-dir src --reload` to run the API; `uv sync` to install deps. No test suite exists yet despite `pytest` being a listed dependency — don't assume tests exist until you've checked.

Frontend (from `frontend/`): `npm run dev` (dev server with API proxy, override target with `VITE_API_PROXY_TARGET`), `npm run build` (`tsc -b && vite build` — this is the real type-check step, there's no separate typecheck script), `npm run lint` (runs `oxlint`, **not** bare `eslint` — there's no `eslint.config.*` in this repo).

Full stack: `docker compose up` from the repo root (backend health-gates frontend startup via `condition: service_healthy`).

Note: this repo pins `@mui/material` to a v9 line whose API already dropped several things you may expect from older MUI — `Stack`/`Box` no longer take `justifyContent`/`alignItems`/`display` etc. as direct props (put them in `sx` instead), and `ListItemText` takes `slotProps={{ primary: {...} }}` instead of `primaryTypographyProps`. Check `node_modules/@mui/material/package.json`'s `version` before assuming an MUI prop from training data still exists here.
