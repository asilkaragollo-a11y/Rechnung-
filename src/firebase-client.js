import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
];

let app = null;
let auth = null;
let provider = null;
let isSigningIn = false;
let cachedAccessToken = null;

async function ensureFirebase() {
  if (app && auth && provider) return { auth, provider };

  const res = await fetch('/api/firebase-config');
  if (!res.ok) {
    throw new Error('Firebase-Konfiguration konnte nicht geladen werden.');
  }
  const config = await res.json();
  app = initializeApp(config);
  auth = getAuth(app);
  provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'consent' });
  return { auth, provider };
}

export async function initAuth(onAuthSuccess, onAuthFailure) {
  const { auth: authInstance } = await ensureFirebase();
  return onAuthStateChanged(authInstance, (user) => {
    if (user && cachedAccessToken) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else if (user && !isSigningIn) {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    } else if (!user) {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
}

export async function googleSignIn() {
  const { auth: authInstance, provider: providerInstance } = await ensureFirebase();
  try {
    isSigningIn = true;
    const result = await signInWithPopup(authInstance, providerInstance);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Kein Google-Zugriffstoken erhalten.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken() {
  return cachedAccessToken;
}

export function clearAccessToken() {
  cachedAccessToken = null;
}

export async function logout() {
  const { auth: authInstance } = await ensureFirebase();
  await signOut(authInstance);
  cachedAccessToken = null;
}
