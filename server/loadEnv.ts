import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

// Load environment variables from secret.env (local or Render Secret Files) and .env.
// Real host environment variables always take precedence (override: false).
const envCandidates = [
  path.resolve(process.cwd(), 'secret.env'),
  '/etc/secrets/secret.env',
  path.resolve(process.cwd(), '.env'),
  '/etc/secrets/.env',
];

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false, quiet: true });
  }
}
