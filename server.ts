import './server/loadEnv.js';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createApiApp } from './server/app.js';

export { createApiApp };

const PORT = Number(process.env.PORT || 3000);

async function bootstrapServer() {
  const app = createApiApp({ startScheduler: true });

  // ── VITE / STATIC FRONTEND ────────────────────────────────────────────────────
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found' });
    });
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        index: false,
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Watch24 server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrapServer().catch((err) => {
  console.error('Failed to start Watch24 server:', err);
  process.exit(1);
});
