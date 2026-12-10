# Watch24 REST API Reference

Base URL (Local / Node Express): `http://localhost:3000/api`  
Base URL (Separated PHP 8+ Host): `https://your-php-host.example/backend/api`

All endpoints return `application/json`. Protected endpoints require `Authorization: Bearer <token>`.

## 1. News Endpoints
### `GET /api/news`
Query parameters:
- `country` (ISO-2 code or country name, e.g. `NP`)
- `category` (e.g. `Technology`, `Natural disasters`)
- `sort` (`latest` | `important` | `relevant` | `country` | `category`)
- `q` (keyword search)

Example Response:
```json
{
  "articles": [
    {
      "id": "a1b2c3d4e5",
      "title": "Global climate summit opens...",
      "url": "https://www.bbc.com/news/...",
      "publisher": "BBC News",
      "publishedAt": "2026-12-06T09:15:00.000Z",
      "category": "Environment",
      "severity": "Moderate",
      "importanceScore": 84
    }
  ],
  "isFallbackSnapshot": false,
  "lastUpdatedAt": "2026-12-06T10:00:00.000Z"
}
```

## 2. Events & Natural Disasters
### `GET /api/events`
Returns clustered global events from GDELT, USGS, and GDACS with coordinates (`lat`, `lng`), `severity`, `category`, and `relatedArticles`.
### `GET /api/disasters`
Returns real-time earthquakes (USGS GeoJSON) and multi-hazard alerts (GDACS RSS).

## 3. Countries & World Bank Statistics
### `GET /api/countries`
Lists global countries with population, capital, region, and coordinates.
### `GET /api/countries/:code`
Returns full country profile, World Bank indicators (`SP.POP.TOTL`, `NY.GDP.MKTP.CD`, `SP.DYN.CBRT.IN`, `SP.DYN.CDRT.IN`, `SP.DYN.LE00.IN`), local Open-Meteo weather, and country-specific GDELT headlines.
### `GET /api/statistics`
Returns World Bank global demographic indicators alongside clearly labelled mathematical daily/monthly/annual birth & death estimates.

## 4. Weather
### `GET /api/weather/search?q=Kathmandu`
Proxies Open-Meteo Geocoding API.
### `GET /api/weather?lat=27.7172&lng=85.324&name=Kathmandu&country=Nepal`
Proxies Open-Meteo Forecast API (current conditions, 24h hourly, 7-day forecast, advisories).

## 5. AI Intelligence (Server-Side Gemini)
### `POST /api/ai/classify`
Body: `{ "title": "...", "description": "...", "publisher": "..." }`
Returns structured `{ "category", "summary", "severity" }`.
### `POST /api/ai/future-outlook`
Body: `{ "topic": "Artificial Intelligence & Compute" }`
Returns grounded scenarios, verified factual basis, confidence level, and citations.
### `POST /api/ai/chat`
Body: `{ "message": "What is happening in Nepal today?", "history": [] }`
Returns `{ "retrievedFacts": [...], "aiExplanation": "...", "citations": [...] }`.

## 6. Authentication, User & Admin
- `POST /api/auth/register` / `POST /api/auth/login`
- `POST /api/auth/claim-admin` (first-run setup when `WATCH24_ADMIN_PASSCODE` is unset)
- `POST /api/auth/admin-login`
- `GET/POST/DELETE /api/user/saved`
- `GET /api/admin/overview`, `POST /api/news/refresh`, `POST/PATCH/DELETE /api/admin/ads`, `PATCH /api/admin/sources/:id`, `PATCH /api/admin/categories/:id`
