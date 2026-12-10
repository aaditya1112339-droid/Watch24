import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { NewsArticle, NewsCategory } from '../types/watch24';

export interface FirestoreUserPreferences {
  userId: string;
  countryCode: string;
  adminRegion?: string;
  city?: string;
  preferredLanguage?: string;
  locationDetectionEnabled: boolean;
  interests: NewsCategory[];
}

export async function loadFirestoreUserPreferences(
  userId: string
): Promise<FirestoreUserPreferences | null> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== userId) return null;
  try {
    const snap = await getDoc(doc(db, 'user_preferences', userId));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<FirestoreUserPreferences>;
    return {
      userId,
      countryCode: data.countryCode || 'GLOBAL',
      adminRegion: data.adminRegion,
      city: data.city,
      preferredLanguage: data.preferredLanguage,
      locationDetectionEnabled: data.locationDetectionEnabled ?? true,
      interests: Array.isArray(data.interests) ? data.interests : [],
    };
  } catch (err) {
    // Non-fatal fallback to Watch24 backend API if Firestore custom-token user hasn't finished linking
    console.warn('[Firestore Prefs Read]:', err);
    return null;
  }
}

export async function saveFirestoreUserPreferences(
  prefs: FirestoreUserPreferences
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== prefs.userId) return;
  const path = `user_preferences/${prefs.userId}`;
  try {
    const payload: Record<string, unknown> = {
      userId: prefs.userId,
      countryCode: (prefs.countryCode || 'GLOBAL').slice(0, 8),
      locationDetectionEnabled: Boolean(prefs.locationDetectionEnabled),
      interests: (prefs.interests || []).slice(0, 21),
      updatedAt: serverTimestamp(),
    };
    if (prefs.adminRegion) payload.adminRegion = prefs.adminRegion.slice(0, 120);
    if (prefs.city) payload.city = prefs.city.slice(0, 120);
    if (prefs.preferredLanguage) payload.preferredLanguage = prefs.preferredLanguage.slice(0, 40);

    await setDoc(doc(db, 'user_preferences', prefs.userId), payload, { merge: true });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

function makeSavedDocId(userId: string, articleId: string): string {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const safeArt = articleId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `${safeUser}__${safeArt}`;
}

export async function saveFirestoreArticleBookmark(
  userId: string,
  article: NewsArticle
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== userId) return;
  const docId = makeSavedDocId(userId, article.id);
  const path = `saved_articles/${docId}`;
  try {
    const payload: Record<string, unknown> = {
      userId,
      articleId: article.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
      title: article.title.slice(0, 400),
      url: article.url.slice(0, 800),
      publisher: article.publisher.slice(0, 160),
      savedAt: serverTimestamp(),
    };
    if (article.countryCode) payload.countryCode = article.countryCode.slice(0, 8);
    if (article.countryName) payload.countryName = article.countryName.slice(0, 120);
    if (article.category) payload.category = article.category.slice(0, 64);
    if (article.publishedAt) payload.publishedAt = article.publishedAt.slice(0, 64);
    await setDoc(doc(db, 'saved_articles', docId), payload);
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function removeFirestoreArticleBookmark(
  userId: string,
  articleId: string
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== userId) return;
  const docId = makeSavedDocId(userId, articleId);
  const path = `saved_articles/${docId}`;
  try {
    await deleteDoc(doc(db, 'saved_articles', docId));
  } catch (err) {
    if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }
}

export async function loadFirestoreSavedArticlesCount(userId: string): Promise<number> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== userId) return 0;
  const path = 'saved_articles';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(50));
    const snap = await getDocs(q);
    return snap.size;
  } catch (err) {
    console.warn('[Firestore Saved List]:', err);
    return 0;
  }
}
