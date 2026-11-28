/**
 * Firebase app initialization. Exports the shared `auth` and `db` instances.
 * Config is read from EXPO_PUBLIC_FIREBASE_* env vars (see .env.example).
 *
 * Cloud backup is optional: until the user fills in real Firebase config,
 * `auth`/`db` stay null and the app must keep working fully offline.
 */
import { Platform } from 'react-native';
import { getApps, getApp, initializeApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  // @ts-expect-error — only present in the React Native build of firebase/auth,
  // resolved via Metro's "react-native" package export condition at bundle time.
  getReactNativePersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey);

let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

  if (Platform.OS === 'web') {
    auth = getAuth(app);
  } else {
    try {
      auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // Already initialized (e.g. Fast Refresh re-evaluating this module) — reuse it.
      auth = getAuth(app);
    }
  }

  db = getFirestore(app);
}

export { auth, db };
