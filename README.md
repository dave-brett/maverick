# maverick
maverick is a web app that gives the user a list of "today's" tasks

## Clone

```bash
git clone git@github.com:dave-brett/maverick.git
cd maverick
```

## Usage

Full stack, via Docker Compose:

```bash
docker compose up
```

Frontend served at http://localhost:5280.

### Backend only

```bash
cd backend
uv sync
uv run uvicorn maverick.api:app --app-dir src --reload
```

### Frontend only

```bash
cd frontend
npm install
npm run dev
```

Override the API proxy target with `VITE_API_PROXY_TARGET` (defaults to `http://localhost:8000`).
