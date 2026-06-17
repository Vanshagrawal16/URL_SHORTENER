<div align="center">
  <h1>PulseLink - URL Shortener & Analytics Platform</h1>
  <p>A full-stack, production-ready URL shortener with secure authentication, fast redirects, and a rich real-time analytics dashboard.</p>

  ![License](https://img.shields.io/badge/license-ISC-blue.svg)
  ![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)
  ![Express](https://img.shields.io/badge/Express-5.x-lightgrey.svg)
  ![Vite](https://img.shields.io/badge/Vite-5.x-purple.svg)
</div>

---

## ✨ Features

- **Robust Authentication:** Secure Login/Registration with JWT (Access & Refresh tokens).
- **URL Management:** Create short links instantly with validation for HTTP/HTTPS targets.
- **Analytics Dashboard:**
  - 📈 10-day click trend line charts
  - 📊 Hourly click distribution and Geo-location tracking
  - 📋 Real-time link table & recent activity feed
- **Scalable Architecture:** Built with Express, Vite, and MongoDB.
- **Deployment Ready:** Pre-configured for deployment on Render (Backend) and Netlify (Frontend).

## 📂 Project Structure

This repository is organized as a monorepo for ease of access:

```text
.
├── Url_shortener_backend/   # Node.js + Express API
│   ├── src/                 # Application source code
│   ├── public/              # Static assets
│   ├── render.yaml          # Render deployment configuration
│   └── .env.example         # Backend environment variables
└── frontend/                # Vite Vanilla JS frontend
    ├── src/                 # Frontend assets, JS, CSS
    ├── netlify.toml         # Netlify deployment configuration
    └── .env.example         # Frontend environment variables
```

## 🚀 Quick Start

### 1. Prerequisites
- Node.js (v18+)
- MongoDB instance (local or Atlas)

### 2. Backend Setup
Navigate to the backend directory, install dependencies, and start the development server:

```bash
cd Url_shortener_backend
npm install
cp .env.example .env  # Update with your MongoDB URI and secrets
npm run dev
```

*Note: For a fast local testing experience without email verification, ensure `SKIP_EMAIL_VERIFICATION=true` is set in your `.env`.*

### 3. Frontend Setup
Open a new terminal, navigate to the frontend directory, install dependencies, and run Vite:

```bash
cd frontend
npm install
npm run dev -- --port 5173
```
Now, open your browser and navigate to `http://localhost:5173`.

## ⚙️ Environment Variables

### Backend (`Url_shortener_backend/.env`)
- `MONGO_URI`: Your MongoDB connection string.
- `PORT`: API Port (default: 8000).
- `ACCESS_TOKEN_SECRET` & `REFRESH_TOKEN_SECRET`: JWT secrets.
- `CORS_ORIGIN`: Allowed origins (e.g., `http://localhost:5173`).

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL`: The base URL for API requests.
- `VITE_REDIRECT_BASE_URL`: The base URL for short link resolution.

## ☁️ Deployment

### Render (Backend)
- **Root directory:** `Url_shortener_backend`
- **Build command:** `npm install`
- **Start command:** `npm start`
- **Health check path:** `/api/v1/health`
- Don't forget to set `NODE_ENV=production` and map your environment variables.

### Netlify (Frontend)
- **Base directory:** `frontend`
- **Build command:** `npm run build`
- **Publish directory:** `frontend/dist`

---
*Developed with modern web standards to provide a clean and seamless URL shortening experience.*
