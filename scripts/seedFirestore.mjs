import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  writeBatch,
  doc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import { SCHOOLS_LIST, NETWORK_GROUPS } from '../src/data/schoolsData.js';
import { COMPETITION_CATEGORIES } from '../src/data/competitionsData.js';
import { DEFAULT_SETTINGS } from '../src/data/mockData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function loadEnv(envPath) {
  const env = {};
  if (!fs.existsSync(envPath)) {
    throw new Error(`.env file not found at ${envPath}`);
  }
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

async function commitInChunks(db, operations, chunkSize = 400) {
  for (let i = 0; i < operations.length; i += chunkSize) {
    const batch = writeBatch(db);
    const slice = operations.slice(i, i + chunkSize);
    for (const op of slice) {
      if (op.type === 'delete') {
        batch.delete(op.ref);
      } else {
        batch.set(op.ref, op.data, { merge: true });
      }
    }
    await batch.commit();
  }
}

async function main() {
  const env = loadEnv(path.join(rootDir, '.env'));

  const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
  };

  if (!firebaseConfig.projectId || !firebaseConfig.apiKey) {
    throw new Error('Missing Firebase credentials in .env');
  }

  console.log(`Connecting to Firebase project: ${firebaseConfig.projectId}`);
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);

  const operations = [];

  // 1. Schools (179)
  for (const school of SCHOOLS_LIST) {
    operations.push({
      ref: doc(db, 'schools', String(school.id)),
      data: {
        ...school,
        updatedAt: serverTimestamp(),
      },
    });
  }

  // 2. Competitions (sync & prune any removed competition docs)
  const validCompIds = new Set(COMPETITION_CATEGORIES.map((c) => String(c.id)));
  const existingCompsSnap = await getDocs(collection(db, 'competitions'));
  for (const d of existingCompsSnap.docs) {
    if (!validCompIds.has(d.id)) {
      operations.push({
        type: 'delete',
        ref: d.ref,
      });
    }
  }
  for (const comp of COMPETITION_CATEGORIES) {
    operations.push({
      ref: doc(db, 'competitions', String(comp.id)),
      data: {
        ...comp,
        isEnabled: comp.isEnabled !== false,
        updatedAt: serverTimestamp(),
      },
    });
  }

  // 3. Network Groups (18)
  NETWORK_GROUPS.forEach((name, idx) => {
    const docId = `net-${String(idx + 1).padStart(2, '0')}`;
    operations.push({
      ref: doc(db, 'networkGroups', docId),
      data: {
        id: docId,
        order: idx + 1,
        name,
        updatedAt: serverTimestamp(),
      },
    });
  });

  // 4. Settings (only seed if settings/config does not exist yet)
  const settingsRef = doc(db, 'settings', 'config');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    operations.push({
      ref: settingsRef,
      data: {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      },
    });
  }

  console.log(`Committing ${operations.length} operations to Firestore...`);
  await commitInChunks(db, operations, 400);

  // Read back counts to verify
  const [schoolsSnap, compsSnap, netsSnap, allSettingsSnap] = await Promise.all([
    getDocs(collection(db, 'schools')),
    getDocs(collection(db, 'competitions')),
    getDocs(collection(db, 'networkGroups')),
    getDocs(collection(db, 'settings')),
  ]);

  console.log('Seed complete! Firestore collection counts:');
  console.log(`- schools: ${schoolsSnap.size}`);
  console.log(`- competitions: ${compsSnap.size}`);
  console.log(`- networkGroups: ${netsSnap.size}`);
  console.log(`- settings: ${allSettingsSnap.size}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
