import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult, 
  signInWithCredential 
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Capacitor } from '@capacitor/core';
import firebaseConfig from '../../firebase-applet-config.json';

export { firebaseConfig };

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();

// Detect if running in Capacitor/Native environment
const isNative = () => {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform();
};

// Initialize GoogleAuth for Capacitor if native
if (isNative()) {
  console.log('Detected native environment, checking for GoogleAuth initialization');
  try {
    GoogleAuth.initialize({
      // For native, it usually picks up from capacitor.config.ts, 
      // but explicitly passing the serverClientId here as clientId 
      // helps Firebase verify the ID token.
      clientId: '887108495033-mh4sbmeah6h1bgvmsqetvafdduvp60o3.apps.googleusercontent.com',
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    });
  } catch (e) {
    console.warn('GoogleAuth.initialize warning:', e);
  }
}

export const signInWithGoogle = async () => {
  try {
    if (isNative()) {
      console.log('Native environment detected, using @codetrix-studio/capacitor-google-auth');
      const gUser = await GoogleAuth.signIn();
      console.log('Google Auth Native Sign-in successful:', gUser.email);
      
      if (!gUser.authentication.idToken) {
        console.error('CRITICAL: No ID Token received from Google Auth Native SDK');
        throw new Error('Google Sign-in succeeded but no ID Token was provided. This usually happens when the Web Client ID is incorrect or not linked to this app in Firebase.');
      }

      console.log('Creating Firebase credential from ID Token:', gUser.authentication.idToken.substring(0, 10) + '...');
      const credential = GoogleAuthProvider.credential(gUser.authentication.idToken);
      
      console.log('Signing in with Firebase credential...');
      const result = await signInWithCredential(auth, credential);
      console.log('Firebase Native Sign-in successful:', result.user.email);
      return result;
    } else {
      console.log('Standard web environment detected, attempting signInWithPopup');
      const result = await signInWithPopup(auth, googleProvider);
      console.log('Web Sign-in successful:', result.user.email);
      return result;
    }
  } catch (error: any) {
    console.error('Login Error details:', error);
    // Log the full error object if possible
    try {
      console.log('Error stringified:', JSON.stringify(error, Object.getOwnPropertyNames(error)));
    } catch (e) {}
    
    // Fallback logic for web environments
    if (!isNative()) {
      if (error.code === 'auth/popup-blocked' || error.code === 'auth/popup-closed-by-user') {
        console.log('Popup blocked or closed, falling back to redirect');
        await signInWithRedirect(auth, googleProvider);
      } else {
        throw error;
      }
    } else {
      throw error;
    }
  }
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection test as required by instructions
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();
