import '../../server/loadEnv.js';
import serverless from 'serverless-http';
import { createApiApp } from '../../server/app.js';

const app = createApiApp({ startScheduler: false });

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

const expressHandler = serverless(app);

interface NetlifyEventLike {
  path?: string;
  rawUrl?: string;
  [key: string]: unknown;
}

export const handler = async (event: NetlifyEventLike, context: Record<string, unknown>) => {
  const incomingPath = typeof event.path === 'string' ? event.path : '/';
  let normalizedPath = incomingPath;

  if (normalizedPath.startsWith('/.netlify/functions/api')) {
    const suffix = normalizedPath.slice('/.netlify/functions/api'.length);
    normalizedPath = `/api${suffix.startsWith('/') ? suffix : suffix ? `/${suffix}` : ''}`;
  } else if (!normalizedPath.startsWith('/api')) {
    normalizedPath = `/api${normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`}`;
  }

  const normalizedEvent = {
    ...event,
    path: normalizedPath,
  };

  return expressHandler(normalizedEvent, context);
};
