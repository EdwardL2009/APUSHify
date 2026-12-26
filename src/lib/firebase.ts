import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  doc,
  updateDoc,
  addDoc,
  collection,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import firebaseConfig from '../../firebase-applet-config.json';
import { Question, UserProfile } from '../types';
import { computeNextStreak } from './utils';

export { firebaseConfig };

const app = initializeApp(firebaseConfig);

const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
const isIOS =
  /iphone|ipad|ipod/.test(ua) ||
  (ua.includes('mac') && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
const isSafari = ua.includes('safari') && !ua.includes('chrome') && !ua.includes('android');
const isIframe = typeof window !== 'undefined' && window.self !== window.top;

function getSafePersistenceList() {
  if (typeof window === 'undefined') return [inMemoryPersistence];
  const list = [];

  if (!isIframe && !isIOS && !isSafari && Boolean(window.indexedDB)) {
    list.push(indexedDBLocalPersistence);
  }

  try {
    const testKey = '__apushify_storage__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    list.push(browserLocalPersistence);
  } catch {
    // Restricted storage environment
  }

  list.push(inMemoryPersistence);
  return list;
}

let initializedAuth;
try {
  initializedAuth = initializeAuth(app, {
    persistence: getSafePersistenceList(),
    popupRedirectResolver: browserPopupRedirectResolver,
  });
} catch {
  initializedAuth = getAuth(app);
}
export const auth = initializedAuth;

let initializedDb;
if (isIframe || isSafari || isIOS) {
  try {
    initializedDb = initializeFirestore(
      app,
      { localCache: memoryLocalCache() },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    initializedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
} else {
  try {
    initializedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  } catch {
    initializedDb = initializeFirestore(
      app,
      { localCache: memoryLocalCache() },
      firebaseConfig.firestoreDatabaseId
    );
  }
}
export const db = initializedDb;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
googleProvider.addScope('profile');
googleProvider.addScope('email');

if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
  try {
    GoogleAuth.initialize({
      clientId: '887108495033-mh4sbmeah6h1bgvmsqetvafdduvp60o3.apps.googleusercontent.com',
      androidClientId: '887108495033-o71umvj4iadi80emitr8vn3jms0alv8c.apps.googleusercontent.com',
      iosClientId: '887108495033-n1a6mcbd3ivorc97nubtg88a5r3ih1sp.apps.googleusercontent.com',
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    } as any);
  } catch {
    // Handled gracefully during sign-in
  }
}

export async function signInWithGoogle() {
  try {
    if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
      const gUser = await GoogleAuth.signIn();
      if (!gUser?.authentication?.idToken) {
        throw new Error(
          'Native Google Sign-In returned no ID token. Verify Firebase SHA-1 / OAuth client config.'
        );
      }
      const credential = GoogleAuthProvider.credential(gUser.authentication.idToken);
      return await signInWithCredential(auth, credential);
    }

    try {
      return await signInWithPopup(auth, googleProvider);
    } catch (webError: any) {
      const errStr = String(webError?.message || webError || '').toLowerCase();
      if (
        webError?.code === 'auth/popup-blocked' ||
        webError?.code === 'auth/popup-closed-by-user' ||
        webError?.code === 'auth/cancelled-closure-interaction' ||
        webError?.code === 'auth/web-storage-unsupported' ||
        errStr.includes('string did not match')
      ) {
        toast.info('Signing in via secure redirect...');
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      throw webError;
    }
  } catch (error: any) {
    const errString = String(error?.message || error || '');
    if (errString.includes('string did not match') || error?.code === 'auth/web-storage-unsupported') {
      throw new Error(
        'Sign-in is restricted inside embedded iframes. Please open APUSHify in a new browser tab.'
      );
    }
    if (error?.code === 'auth/unauthorized-domain') {
      throw new Error('This domain is not authorized for Google Sign-In in Firebase Console.');
    }
    if (error?.code === 'auth/network-request-failed') {
      throw new Error('Network error. Please check your internet connection.');
    }
    throw new Error(error?.message || 'Unable to sign in right now.');
  }
}

export interface StudyActivityResult {
  streak: number;
  usedFreeze: boolean;
}

export async function recordQuestionAttempt(
  uid: string,
  userProfile: UserProfile | null,
  question: Question,
  isCorrect: boolean
): Promise<StudyActivityResult> {
  const userRef = doc(db, 'users', uid);
  const logsRef = collection(db, `users/${uid}/logs`);

  await addDoc(logsRef, {
    userId: uid,
    questionId: question.id,
    isCorrect,
    unit: question.unit,
    category: question.category,
    timestamp: serverTimestamp(),
  });

  const existingUnit = userProfile?.stats?.unitsProgress?.[question.unit] || {
    correct: 0,
    total: 0,
    history: [],
  };
  const updatedHistory = [...(existingUnit.history || []), isCorrect].slice(-30);
  const newUnitCorrect = updatedHistory.filter(Boolean).length;
  const newUnitTotal = updatedHistory.length;

  const catKey = question.category.replace(/ /g, '_');
  const streakInfo = computeNextStreak(
    userProfile?.streak ?? 0,
    userProfile?.stats?.lastStudyDate,
    new Date(),
    userProfile?.streakFreezeDate
  );

  const updates: Record<string, any> = {
    'stats.totalQuestions': increment(1),
    'stats.correctQuestions': increment(isCorrect ? 1 : 0),
    [`stats.unitsProgress.${question.unit}`]: {
      correct: newUnitCorrect,
      total: newUnitTotal,
      history: updatedHistory,
    },
    [`stats.categoriesProgress.${catKey}.total`]: increment(1),
    [`stats.categoriesProgress.${catKey}.correct`]: increment(isCorrect ? 1 : 0),
    'stats.lastStudyDate': streakInfo.lastStudyDate,
  };

  if (streakInfo.changed || (userProfile?.streak ?? 0) === 0) {
    updates.streak = streakInfo.streak;
  }
  if (streakInfo.usedFreeze && streakInfo.streakFreezeDate) {
    updates.streakFreezeDate = streakInfo.streakFreezeDate;
  }

  await updateDoc(userRef, updates);
  return { streak: streakInfo.streak, usedFreeze: streakInfo.usedFreeze };
}

export async function recordStudyActivity(
  uid: string,
  userProfile: UserProfile | null
): Promise<StudyActivityResult> {
  const streakInfo = computeNextStreak(
    userProfile?.streak ?? 0,
    userProfile?.stats?.lastStudyDate,
    new Date(),
    userProfile?.streakFreezeDate
  );
  if (!streakInfo.changed && (userProfile?.streak ?? 0) > 0) {
    return { streak: streakInfo.streak, usedFreeze: false };
  }

  const userRef = doc(db, 'users', uid);
  const updates: Record<string, any> = {
    streak: streakInfo.streak,
    'stats.lastStudyDate': streakInfo.lastStudyDate,
  };
  if (streakInfo.usedFreeze && streakInfo.streakFreezeDate) {
    updates.streakFreezeDate = streakInfo.streakFreezeDate;
  }
  await updateDoc(userRef, updates);
  return { streak: streakInfo.streak, usedFreeze: streakInfo.usedFreeze };
}

/** Send a report for a bad question. Admins can read reports in Firestore. */
export async function reportQuestion(
  uid: string,
  question: Question,
  reportedAnswer?: number | null
): Promise<void> {
  await addDoc(collection(db, 'reports'), {
    userId: uid,
    questionId: question.id ?? '',
    questionText: question.text,
    options: question.options,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
    unit: question.unit,
    category: question.category,
    difficulty: question.difficulty,
    skill: question.skill ?? null,
    theme: question.theme ?? null,
    reportedAnswer: reportedAnswer ?? null,
    createdAt: serverTimestamp(),
  });
}
