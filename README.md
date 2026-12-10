# Watch24 — Global Events Intelligence Platform

Watch24 is a global news, live events mapping, natural disaster monitoring, weather telemetry, World Bank demographic statistics, and AI-powered intelligence platform built around free, open-access public data APIs.

## Key Capabilities
- **Global Live Events Map**: Interactive Leaflet + OpenStreetMap + Natural Earth GeoJSON boundaries with severity-coded markers (`Major`, `Moderate`, `Minor`), region/category/date filters, and clickable popups.
- **Multi-Source News Engine**: Collects and deduplicates live reporting from **GDELT Project**, **BBC RSS**, **Al Jazeera RSS**, and **The Guardian Open Platform** while preserving original publisher URLs.
- **Natural Disaster Monitor**: Live **USGS Earthquake Hazards** GeoJSON feed + **GDACS** flood, cyclone, wildfire, and tsunami alerts.
- **Weather Telemetry**: **Open-Meteo** live city/country search, GPS weather (permission-gated), current conditions, hourly trends, and 7-day forecast.
- **Country & World Statistics**: **World Bank Open Data** official indicators (`SP.POP.TOTL`, `NY.GDP.MKTP.CD`, `SP.DYN.CBRT.IN`, `SP.DYN.CDRT.IN`, `SP.DYN.LE00.IN`) clearly separated from transparent mathematical daily/monthly/annual estimates.
- **Server-Side Gemini AI**: News classification & factual summarization, grounded **Future Outlook** scenario analysis, and the **Watch24 AI Assistant** with clickable source citations and optional browser voice input.
- **Admin Dashboard**: Role-based access control for managing news sources, categories, sponsored ads, content reports, and upstream API health logs.

## Project Structure
- `src/` — React + TypeScript + Tailwind CSS + Leaflet + Chart.js frontend
- `server.ts` & `server/` — Express API server, live data engines, serves the built frontend in production
- `public/` — static assets copied into `dist/` at build time
- `render.yaml` — Render Blueprint (build, start, health check, env vars)
- `backend/` & `database/` — optional standalone PHP 8+/MySQL REST API and schema (not used by the Render deployment)
- `docs/` — [API Reference](docs/API.md), [Installation](docs/INSTALLATION.md), [Deployment Guide](docs/DEPLOYMENT.md)

## Run locally
```bash
npm install
cp secret.env.example secret.env   # fill in your keys (never commit this file)
npm run dev                        # http://localhost:3000
```

## Deploy: GitHub + Render
1. Push this folder to a **private** GitHub repo (`.gitignore` already excludes `secret.env`, `.env*`, `node_modules/`, `dist/`).
2. In Render: **New + → Blueprint**, select the repo. `render.yaml` sets the build (`npm install --include=dev && npm run build`), start (`npm start`) and health check (`/api/health`).
3. Fill in the env vars Render prompts for (at minimum `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `GEMINI_API_KEY`, `ADMIN_EMAIL`, `APP_URL`), or upload them as a Secret File named `secret.env`.
4. In the Clerk dashboard, add your `https://<service>.onrender.com` URL to allowed origins and redirect URLs.
5. Check `https://<service>.onrender.com/api/health`.

Note: Render's free plan sleeps after ~15 minutes idle, so the first request after a pause is slow.
