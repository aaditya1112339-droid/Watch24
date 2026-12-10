# Watch24 Deployment Guide (GitHub Pages + Free PHP/MySQL Hosting)

Watch24 is designed so the React frontend can be hosted statically on **GitHub Pages** while the **PHP 8+ & MySQL** backend runs on any free PHP/MySQL provider (e.g., InfinityFree, 000webhost, HelioHost, or shared cPanel).

## Part A: Deploy PHP 8+ Backend & MySQL Database
1. Create a MySQL database on your PHP host and import `database/schema.sql` followed by `database/sample_data.sql`.
2. Upload the `backend/` directory to your PHP host (e.g., `https://api.your-domain.example/backend/`).
3. Configure server environment variables (via `.htaccess` `SetEnv` or hosting control panel):
   - `WATCH24_DB_HOST`, `WATCH24_DB_PORT`, `WATCH24_DB_NAME`, `WATCH24_DB_USER`, `WATCH24_DB_PASS`
   - `WATCH24_SESSION_SECRET` (random 32+ character string)
   - `WATCH24_FRONTEND_ORIGIN` (e.g., `https://<username>.github.io`)
   - `GEMINI_API_KEY` (kept strictly server-side)
4. Configure a cron job on your host to run every 10 minutes:
   ```bash
   php /path/to/backend/cron/fetch_feeds.php
   ```

## Part B: Deploy React Frontend to GitHub Pages
1. Build the static Vite bundle:
   ```bash
   npm run build
   ```
2. Configure your GitHub repository (`Settings -> Pages`) to deploy the `dist/` folder (via `gh-pages` branch or GitHub Actions).
3. Never place `GEMINI_API_KEY` or database credentials in frontend files or `VITE_*` variables.

## Part C: Full-Stack Node.js Deployment on Render
Watch24 includes a ready-to-deploy `render.yaml` Blueprint and `.node-version`:
1. Push your repository to GitHub/GitLab and click **New + -> Blueprint** (or **Web Service**) in Render.
2. Render automatically uses:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Node Version**: `22` (via `.node-version`)
3. Configure your API keys either via **Secret Files** (`Filename: secret.env`, copied from `secret.env.example`) or **Environment Variables** in the Render dashboard:
   - `VITE_CLERK_PUBLISHABLE_KEY` (automatically read from `secret.env` during `npm run build` as well as from Environment Variables)
   - `CLERK_SECRET_KEY`
   - `GEMINI_API_KEY` (and optional `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `GUARDIAN_API_KEY`, `X_BEARER_TOKEN`, `FACEBOOK_ACCESS_TOKEN`)
   - `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`)
   - `ADMIN_EMAIL`
   - `APP_URL` (your `https://<service>.onrender.com` URL)
   - `WATCH24_SESSION_SECRET` (auto-generated when using `render.yaml`)
4. In Clerk Dashboard, add your Render domain (`https://<service>.onrender.com`) under allowed origins/redirect URLs (`/sso-callback`).

Manual production verification locally:
```bash
npm run build
NODE_ENV=production npm start
```
The Express server binds to `0.0.0.0:$PORT` and serves both `/api/*` and the compiled `dist/` SPA (loading `./secret.env`, `/etc/secrets/secret.env`, and `.env` automatically).

## Part D: Full-Stack Deployment on Netlify
Watch24 includes `netlify.toml`, `public/_redirects`, and `netlify/functions/api.ts` so both the React frontend (`dist/`) and Express `/api/*` routes run on Netlify:
1. Push your code to GitHub/GitLab and click **Add new site -> Import an existing project** in Netlify (or run `npx netlify-cli deploy --prod`).
2. Netlify reads `netlify.toml` automatically:
   - **Build command**: `npm install --include=dev && npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions` (routes `/api/*` to `/.netlify/functions/api/:splat`)
3. Add these Environment Variables under **Site configuration -> Environment variables**:
   - `VITE_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `GEMINI_API_KEY` (plus optional `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `GUARDIAN_API_KEY`)
   - `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`)
   - `WATCH24_SESSION_SECRET` (any 32+ character random string)
   - `ADMIN_EMAIL`
   - `APP_URL` (`https://<your-site>.netlify.app`)
4. In Clerk Dashboard, add `https://<your-site>.netlify.app` to your allowed origins and redirect URLs (`/sso-callback`).

