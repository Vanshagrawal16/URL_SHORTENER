# PulseLink URL Shortener

A full-stack URL shortener with JWT auth, MongoDB persistence, redirect tracking, and a polished analytics dashboard.

## Features

- Secure login/register flow with access and refresh tokens
- Short URL creation with validated HTTP/HTTPS destinations
- Redirect tracking with timestamp history
- Dashboard KPIs, 10 day click trend, hourly click distribution, recent activity feed, and link table
- Production deployment config for Render and Netlify

## Project Structure

```text
.
├── src/                  # Express API
├── frontend/             # Vite dashboard
├── public/
├── .env.example
├── render.yaml
└── package.json
```

## Local Setup

Backend:

```bash
npm install
copy .env.example .env
npm run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev -- --port 5173
```

Open `http://localhost:5173`.

For a fast demo account flow, keep `SKIP_EMAIL_VERIFICATION=true` in `.env`.

## Environment

Backend variables are documented in `.env.example`.

Frontend variables are documented in `frontend/.env.example`.

## Deploy

Render API:

- Root directory: repo root
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`
- Set `NODE_ENV=production`
- Set `MONGO_URI`, token secrets, `CLIENT_URL`, and `CORS_ORIGIN`

Netlify frontend:

- Base directory: `frontend`
- Build command: `npm run build`
- Publish directory: `frontend/dist`
- Set `VITE_API_BASE_URL=https://your-render-api.onrender.com/api/v1`
- Set `VITE_REDIRECT_BASE_URL=https://your-render-api.onrender.com/api/v1/urls`

## Push

```bash
git add .
git commit -m "Build full stack URL shortener dashboard"
git push origin main
```
