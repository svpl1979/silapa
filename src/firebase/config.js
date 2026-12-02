import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

// Firebase configuration loaded from environment variables (.env)
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// isMockFirebase check
export const isMockFirebase =
  !firebaseConfig.projectId ||
  !firebaseConfig.apiKey ||
  firebaseConfig.projectId === "MOCK";

let app;
let db = null;
let auth = null;
let storage = null;
let googleProvider = null;
let analytics = null;

if (!isMockFirebase) {
  try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = getFirestore(app);
    }
    try {
      storage = getStorage(app);
    } catch {
      storage = null;
    }
    auth = getAuth(app);
    setPersistence(auth, browserLocalPersistence).catch(() => {});
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    if (typeof window !== 'undefined') {
      isSupported().then(supported => {
        if (supported) analytics = getAnalytics(app);
      }).catch(() => {});
    }

    console.log("🔥 Firebase connected to Live Project:", firebaseConfig.projectId);
  } catch (error) {
    console.warn("⚠️ Firebase Initialization notice:", error.message);
  }
}

export { app, db, auth, storage, googleProvider, analytics };

