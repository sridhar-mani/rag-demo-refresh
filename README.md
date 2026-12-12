# ViralLens: Chat With Your Documents

pnpm workspace: `frontend/` (Next.js + Tailwind), `backend/` (Express + TS), `gateway/` (Express reverse proxy), `db/` (pgvector init).

## Run (Docker)
    cp .env.example .env   # fill in secrets
    docker compose up --build
Open http://localhost:8080 (`/` -> frontend, `/api/*` -> backend).

## Dev without Docker
    pnpm install
    pnpm dev        # runs all three packages (needs Postgres with pgvector)
