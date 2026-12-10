# Watch24 Installation Guide

## Prerequisites
- Node.js 20+ (for local React/Vite development and Express full-stack runtime)
- PHP 8.1+ with `pdo_mysql`, `curl`, and `simplexml` extensions (for free PHP hosting deployment)
- MySQL 8.0+ / MariaDB 10.6+

## 1. Local Full-Stack Setup (Node + React + Express)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `GEMINI_API_KEY`: Server-side Google Gemini API key.
   - `GUARDIAN_API_KEY`: Optional The Guardian Open Platform key (defaults to `"test"`).
   - `WATCH24_ADMIN_PASSCODE`: Optional admin passcode override (if unset, use the inline First-Run Admin Claim form on the Admin Dashboard page).
3. Start development server on port 3000:
   ```bash
   npm run dev
   ```

## 2. Database Setup (MySQL)
Import the schema and seed data into your MySQL server:
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/sample_data.sql
```

## 3. Free API Usage & Rate-Limit Notes
- **GDELT Project (DOC 2.0 & GEO 2.0)**: Free public access; Watch24 caches responses for 5 minutes to avoid excessive polling.
- **USGS Earthquake Hazards**: Free public GeoJSON feed; cached every 5 minutes.
- **GDACS**: Free public RSS alerts; cached every 5 minutes.
- **Open-Meteo**: Free for non-commercial open-data use (no API key required); subject to fair-use request limits.
- **World Bank Open Data**: Free public v2 API; cached for 1–3 hours.
- **The Guardian Open Platform**: Subject to Guardian developer license; `"test"` key has strict daily rate limits—register a free developer key for production.
- **Google Gemini API**: Free tier has per-minute and daily quota limits; Watch24 executes all calls server-side with per-IP rate limiting.
