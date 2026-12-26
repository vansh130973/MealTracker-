import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
} from 'firebase/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

// Public Firebase client configuration (matching /firebase-applet-config.json)
const firebaseConfig = {
  projectId: 'sturdy-glass-n4cnq',
  appId: '1:103570001973:web:1b3ba71c90df81d057e17c',
  apiKey: 'AIzaSyCroBBvpsUjHAbWWtXu5-TxVU1A2Kq-3dw',
  authDomain: 'sturdy-glass-n4cnq.firebaseapp.com',
  storageBucket: 'sturdy-glass-n4cnq.firebasestorage.app',
  messagingSenderId: '103570001973',
};

// Firebase Web OAuth Client ID (matching /firebase-applet-config.json)
const GOOGLE_WEB_CLIENT_ID =
  '103570001973-1tf1quen7m1k5q3tbe2mttkind859r4g.apps.googleusercontent.com';

GoogleSignin.configure({
  webClientId: GOOGLE_WEB_CLIENT_ID,
});

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'https://fitquest-7609.ai.studio'
).replace(/\/+$/, '');

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

function createMobileAuth(): Auth {
  try {
    const getRNPersistence = (
      FirebaseAuth as unknown as {
        getReactNativePersistence?: (storage: typeof AsyncStorage) => unknown;
      }
    ).getReactNativePersistence;
    if (getRNPersistence) {
      return initializeAuth(app, {
        persistence: getRNPersistence(AsyncStorage) as never,
      });
    }
  } catch {
    // Already initialized during Fast Refresh — reuse existing Auth instance
  }
  return getAuth(app);
}

export const auth = createMobileAuth();

export async function signInWithGoogle() {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (response.type === 'cancelled') {
    const cancelErr = new Error('Google sign-in was cancelled.') as Error & { code?: string };
    cancelErr.code = statusCodes.SIGN_IN_CANCELLED;
    throw cancelErr;
  }
  const idToken = response.data?.idToken;
  if (!idToken) {
    throw new Error(
      'Google Sign-In did not return an ID token. Check your SHA-1 fingerprint and Android OAuth app in Firebase Console.'
    );
  }
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email.trim(), password);

export async function registerWithEmail(name: string, email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = name.trim();
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  return credential;
}

export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());

export async function logOut() {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Ignore if signed in via email/password only
  }
  return signOut(auth);
}

export function getFriendlyAuthError(error: unknown): string {
  const code = String((error as { code?: string | number })?.code ?? '');
  if (code === statusCodes.SIGN_IN_CANCELLED || code === 'SIGN_IN_CANCELLED') {
    return 'Google sign-in was cancelled.';
  }
  if (code === statusCodes.IN_PROGRESS) {
    return 'Google sign-in is already in progress.';
  }
  if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
    return 'Google Play Services is unavailable or outdated on this device.';
  }
  if (code === '10' || /DEVELOPER_ERROR/i.test(String((error as { message?: string })?.message ?? ''))) {
    return 'Google Sign-In needs your Android SHA-1 fingerprint added in Firebase Console → Project Settings → Android app (com.vitalplate.app).';
  }
  switch (code) {
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Try signing in instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password with at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console → Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    default:
      return (error as { message?: string })?.message || 'Unable to authenticate right now.';
  }
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  return fetch(url, { ...init, headers });
}
