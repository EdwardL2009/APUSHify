import { initializeApp } from 'firebase/app';
import { 
  getAuth,
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult, 
  signInWithCredential 
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import firebaseConfig from '../../firebase-applet-config.json';

export { firebaseConfig };

const app = initializeApp(firebaseConfig);

// Improved initialization for Safari/iOS storage partitioning with sandbox fallback
let initializedAuth;
try {
  // Detect Safari, iOS WebView, or browsers on iOS (which use WebKit and share the IndexedDB partition limits)
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const isIOS = /iphone|ipad|ipod/.test(ua) || (ua.includes('mac') && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  const isSafari = ua.includes('safari') && !ua.includes('chrome') && !ua.includes('android');

  if (isIOS || isSafari) {
    console.log('Mobile/Safari/iOS environment detected. Using resilient LocalStorage-only persistence to prevent IndexedDB matching-pattern Safari bugs.');
    initializedAuth = initializeAuth(app, {
      persistence: [browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } else {
    initializedAuth = initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  }
} catch (e) {
  console.warn('initializeAuth with advanced persistence failed (usually due to restrictive iframe sandbox/private-browsing limits). Falling back to resilient standard getAuth:', e);
  initializedAuth = getAuth(app);
}

export const auth = initializedAuth;

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
googleProvider.addScope('profile');
googleProvider.addScope('email');

// Detect if running in Capacitor/Native environment
const isNative = () => {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform();
};

// Initialize GoogleAuth for Capacitor if native
if (isNative()) {
  console.log('Detected native environment, initializing GoogleAuth');
  try {
    GoogleAuth.initialize({
      clientId: '887108495033-mh4sbmeah6h1bgvmsqetvafdduvp60o3.apps.googleusercontent.com',
      androidClientId: '887108495033-o71umvj4iadi80emitr8vn3jms0alv8c.apps.googleusercontent.com',
      iosClientId: '887108495033-n1a6mcbd3ivorc97nubtg88a5r3ih1sp.apps.googleusercontent.com',
      scopes: ['profile', 'email'],
      grantOfflineAccess: true,
    } as any);
  } catch (e) {
    console.warn('GoogleAuth.initialize warning:', e);
  }
}

export const signInWithGoogle = async () => {
  try {
    if (isNative()) {
      console.log('Native environment detected, using capacitor-google-auth');
      const gUser = await GoogleAuth.signIn();
      console.log('Google Auth Native Sign-in response received');
      
      if (!gUser?.authentication?.idToken) {
        console.error('Missing ID Token. Native User Object:', JSON.stringify(gUser));
        throw new Error('Sign-in succeeded but no ID Token was received. Verify that your SHA-1 fingerprint is registered in Firebase Console and google-services.json is updated.');
      }

      const credential = GoogleAuthProvider.credential(gUser.authentication.idToken);
      console.log('Exchanging native credential for Firebase session...');
      return await signInWithCredential(auth, credential);
    } else {
      try {
        console.log('Attempting signInWithPopup');
        return await signInWithPopup(auth, googleProvider);
      } catch (webError: any) {
        console.warn('signInWithPopup failed:', webError);
        const errStr = String(webError.message || webError || '').toLowerCase();
        // Fallback to redirect if popup is blocked, fails or hit by Safari web-security isolation
        if (
          webError.code === 'auth/popup-blocked' || 
          webError.code === 'auth/popup-closed-by-user' ||
          webError.code === 'auth/cancelled-closure-interaction' ||
          webError.code === 'auth/network-request-failed' ||
          errStr.includes('string did not match') ||
          errStr.includes('expected pattern') ||
          webError.name === 'SecurityError' ||
          webError.code === 'auth/web-storage-unsupported'
        ) {
          console.log('Popup failed, blocked, or restricted. Falling back to signInWithRedirect...');
          toast.info("Signing in via secure redirect...");
          await signInWithRedirect(auth, googleProvider);
          return null;
        }
        throw webError;
      }
    }
  } catch (error: any) {
    console.error('Google Sign-In Error:', error);
    
    // User-friendly error messaging
    let message = 'An unexpected error occurred during sign-in.';
    const errString = String(error.message || error.toString());
    
    if (
      errString.includes('string did not match') ||
      errString.includes('expected pattern') ||
      error.name === 'SecurityError' ||
      error.code === 'auth/web-storage-unsupported'
    ) {
      message = 'Sign-in restricted within iframe sandboxes. Please click the "Open in New Tab" icon in the top-right corner of the screen to sign in securely!';
    } else if (error.code === 'auth/unauthorized-domain') {
      message = 'This domain is not authorized for Google Sign-In. Please add it to your Firebase Console settings.';
    } else if (error.code === 'auth/network-request-failed') {
      message = 'Network error. Please check your internet connection.';
    } else if (error.message) {
      message = error.message;
    }

    throw new Error(message);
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
