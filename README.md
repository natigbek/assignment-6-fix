# GrahamCard: Klondike Solitaire

Minimal, static Klondike Solitaire built for Derby Day. Everything runs client-side with no backend dependencies.

## Pages
- `index.html` — Landing page with testing guide and quick links.
- `game.html` — Playable Klondike (draw 1), score + move counter, finish/save button.
- `profile.html` — Editable profile stored in `localStorage` plus local game history.

## Run locally
1) `docker-compose up --build` (API on http://localhost:4000, Mongo on 27017).  
2) Seed initial user: `docker-compose run --rm api npm run seed` (defaults to username `natha`, email `natigbek@gmail.com`, password `changeme123`).  
3) Serve frontend from repo root: `python3 -m http.server 8000`.  
4) Open http://localhost:8000, log in, play. The frontend talks to the API at http://localhost:4000 in dev.

## Deploy over HTTPS
Serve the repo as static files from any HTTPS host (GitHub Pages, Netlify, S3+CloudFront, etc.). All assets are relative-path and work from the site root.

## API + DB (Express + Mongo)
- `docker-compose up --build` starts the API on `http://localhost:4000` and Mongo on `27017`.
- Configure environment in `server/.env` (see `.env.example`). `CLIENT_ORIGIN` must be your HTTPS frontend origin in production and set `COOKIE_SECURE=true`.
- Seed initial user: `docker-compose run --rm api npm run seed` (defaults to username `natha`, email `natigbek@gmail.com`, password `changeme123`—change in `server/src/seed.js`).
- Routes:
- `POST /api/auth/register|login|logout|me`
- `PUT /api/profile` (update profile; enforces unique username/email)
- `GET /api/games/active|history`
- `GET /api/games/:id`
- `POST /api/games` (create active), `PUT /api/games/:id` (update active), `POST /api/games/:id/finish`

## HTTPS deploy notes
- Put the static site behind an HTTPS host (e.g., Netlify for static, or an Nginx reverse proxy on AWS/Render/Heroku with cert-manager/Let’s Encrypt).
- Expose the API on the same origin/domain (preferred) to avoid CORS/cookie issues; otherwise update `CLIENT_ORIGIN` and the frontend fetch base accordingly.
- Ensure a stable IP/domain and a CA-issued cert (Let’s Encrypt is fine) for Derby Day—no Chrome warnings allowed.

## Scoring model
- +5: move card to foundation  
- +1: flip a face-down tableau card  
- -1: recycle stock  

## Not implemented (future work)
GitHub OAuth, server-backed storage, autocomplete, undo/redo, move replay.
