import fs from 'fs';
import path from 'path';
import { cert, getApp, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadProjectId(): string | null {
  try {
    const candidates = [
      path.join(process.cwd(), 'firebase-applet-config.json'),
      path.resolve('firebase-applet-config.json'),
    ];
    const configPath = candidates.find((p) => fs.existsSync(p));
    if (!configPath) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    if (!parsed?.projectId || parsed.projectId === 'remixed-project-id') {
      return null;
    }
    return parsed.projectId;
  } catch {
    return null;
  }
}

function loadServiceAccountFromEnv(): ServiceAccount | null {
  const jsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
        projectId?: string;
        clientEmail?: string;
        privateKey?: string;
      };
      const projectId = parsed.project_id || parsed.projectId;
      const clientEmail = parsed.client_email || parsed.clientEmail;
      const privateKey = (parsed.private_key || parsed.privateKey || '').replace(/\\n/g, '\n');
      if (projectId && clientEmail && privateKey) {
        return { projectId, clientEmail, privateKey };
      }
    } catch {
      // Ignore malformed JSON here; handled gracefully when minting custom tokens
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY?.trim();
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || loadProjectId();
  if (projectId && clientEmail && privateKeyRaw) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
    };
  }

  return null;
}

export function hasFirebaseAdminServiceAccount(): boolean {
  return Boolean(loadServiceAccountFromEnv());
}

let cachedAdminApp: App | null = null;

function getAdminApp(): App {
  if (cachedAdminApp) return cachedAdminApp;
  if (getApps().length) {
    cachedAdminApp = getApp();
    return cachedAdminApp;
  }

  const serviceAccount = loadServiceAccountFromEnv();
  if (serviceAccount) {
    cachedAdminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId,
    });
    return cachedAdminApp;
  }

  const projectId = loadProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is missing or still has placeholder values.');
  }
  cachedAdminApp = initializeApp({ projectId });
  return cachedAdminApp;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken> {
  const app = getAdminApp();
  return getAuth(app).verifyIdToken(idToken);
}

export async function createFirebaseCustomToken(
  uid: string,
  developerClaims?: Record<string, unknown>
): Promise<string> {
  const app = getAdminApp();
  return getAuth(app).createCustomToken(uid, developerClaims);
}
