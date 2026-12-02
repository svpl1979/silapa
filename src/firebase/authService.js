import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, firebaseConfig, isMockFirebase } from './config';

const PROVISIONER_APP_NAME = 'silapa-auth-provisioner';

/**
 * Convert a Login ID (e.g. 'admin', '1035430001') or Email into a valid Firebase Auth email.
 */
export const toCanonicalAuthEmail = (loginIdOrEmail = '') => {
  const cleaned = String(loginIdOrEmail || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  const safeLocal = cleaned.replace(/[^a-z0-9._-]/g, '_');
  return `${safeLocal}@silapa.local`;
};

/**
 * Hash a password with a per-user random salt using Web Crypto SHA-256.
 * Format: "sha256:<saltHex>:<hashHex>"
 */
export const hashPasswordSha256 = async (password = '', existingSalt = '') => {
  const raw = String(password || '');
  if (!raw) return '';
  let saltHex = existingSalt;
  if (!saltHex) {
    const saltBytes = new Uint8Array(12);
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
      globalThis.crypto.getRandomValues(saltBytes);
    } else {
      for (let i = 0; i < saltBytes.length; i += 1) {
        saltBytes[i] = Math.floor(Math.random() * 256);
      }
    }
    saltHex = Array.from(saltBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  const data = new TextEncoder().encode(`${saltHex}:${raw}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hashHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${saltHex}:${hashHex}`;
};

/**
 * Verify a candidate password against a stored "sha256:<salt>:<hash>" string.
 */
export const verifyPasswordHash = async (password = '', storedHash = '') => {
  if (!password || !storedHash || !String(storedHash).startsWith('sha256:')) return false;
  const parts = String(storedHash).split(':');
  if (parts.length !== 3) return false;
  const [, saltHex] = parts;
  const computed = await hashPasswordSha256(password, saltHex);
  return computed === storedHash;
};

/**
 * Secondary Firebase Auth instance used ONLY when an admin creates a new account,
 * so the admin's own active Firebase Auth session is never signed out.
 */
const getSecondaryAuth = () => {
  if (isMockFirebase || !firebaseConfig?.apiKey) return null;
  const existing = getApps().find((a) => a.name === PROVISIONER_APP_NAME);
  const secondaryApp = existing || initializeApp(firebaseConfig, PROVISIONER_APP_NAME);
  return getAuth(secondaryApp);
};

/**
 * Provision an account in Firebase Authentication without disturbing the current admin session.
 * Returns { ok, authUid, authEmail, alreadyExists, errorCode }.
 */
export const provisionFirebaseAuthUser = async (loginIdOrEmail, password) => {
  if (isMockFirebase) {
    return { ok: true, authUid: '', authEmail: toCanonicalAuthEmail(loginIdOrEmail), mock: true };
  }
  const authEmail = toCanonicalAuthEmail(loginIdOrEmail);
  const trimmedPw = String(password || '').trim();
  if (!authEmail || trimmedPw.length < 6) {
    return { ok: false, errorCode: 'auth/weak-password', authEmail };
  }
  try {
    const secondaryAuth = getSecondaryAuth();
    if (!secondaryAuth) return { ok: false, errorCode: 'auth/not-configured', authEmail };
    const cred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, trimmedPw);
    const authUid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => {});
    return { ok: true, authUid, authEmail, alreadyExists: false };
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      return { ok: true, authUid: '', authEmail, alreadyExists: true };
    }
    return { ok: false, errorCode: code, message: err?.message || '', authEmail };
  }
};

/**
 * Verify a Google account via Popup on the secondary Firebase Auth instance so the user's
 * active primary Firebase Auth session & authProfiles/{uid} are NEVER overwritten during Gmail linking.
 */
export const verifyGoogleAccountForLinking = async () => {
  if (isMockFirebase) {
    return { ok: false, errorCode: 'auth/mock-mode' };
  }
  const secondaryAuth = getSecondaryAuth();
  if (!secondaryAuth) {
    return { ok: false, errorCode: 'auth/not-configured' };
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(secondaryAuth, provider);
    const email = (cred?.user?.email || '').trim().toLowerCase();
    const uid = cred?.user?.uid || '';
    const photoURL = cred?.user?.photoURL || '';
    await signOut(secondaryAuth).catch(() => {});
    if (!email) {
      return { ok: false, errorCode: 'auth/missing-email' };
    }
    return { ok: true, email, uid, photoURL };
  } catch (err) {
    return { ok: false, error: err, errorCode: err?.code || '', message: err?.message || '' };
  }
};

/**
 * Sign into Firebase Authentication with Email/Password.
 * Optionally provisions the Firebase Auth account on first login when `allowAutoProvision` is true
 * (used for 179 schools' first-time 10-digit schoolId login or verified legacy migration).
 */
export const signInFirebaseWithPassword = async (
  loginIdOrEmail,
  password,
  { allowAutoProvision = false } = {}
) => {
  if (isMockFirebase || !auth) {
    return { ok: false, errorCode: 'auth/mock-mode' };
  }
  const authEmail = toCanonicalAuthEmail(loginIdOrEmail);
  const trimmedPw = String(password || '').trim();
  if (!authEmail || !trimmedPw) {
    return { ok: false, errorCode: 'auth/missing-credentials' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, authEmail, trimmedPw);
    return { ok: true, user: cred.user, authEmail, migrated: false };
  } catch (err) {
    const code = err?.code || '';
    const canProvision =
      allowAutoProvision &&
      trimmedPw.length >= 6 &&
      (code === 'auth/user-not-found' || code === 'auth/invalid-credential');

    if (canProvision) {
      try {
        const created = await createUserWithEmailAndPassword(auth, authEmail, trimmedPw);
        return { ok: true, user: created.user, authEmail, migrated: true };
      } catch (createErr) {
        return {
          ok: false,
          errorCode: createErr?.code || code,
          message: createErr?.message || err?.message || '',
          authEmail,
        };
      }
    }

    return { ok: false, errorCode: code, message: err?.message || '', authEmail };
  }
};

/**
 * Sync the signed-in Firebase Auth UID -> role/tier/network profile document in `authProfiles/{uid}`
 * so Firestore Security Rules can enforce RBAC without requiring paid Cloud Functions.
 */
export const syncAuthProfile = async (firebaseUser, appUser) => {
  if (isMockFirebase || !db || !firebaseUser?.uid || !appUser) return false;
  const roleTierMap = {
    super_admin: 4,
    district_admin: 3,
    central_admin: 3,
    network_admin: 2,
    school_admin: 1,
    scorer: 1,
  };
  const primaryRole = appUser.role || 'school_admin';
  const roles = Array.isArray(appUser.roles) && appUser.roles.length > 0 ? appUser.roles : [primaryRole];
  const tier = Math.max(1, ...roles.map((r) => roleTierMap[r] || 1));

  try {
    await setDoc(
      doc(db, 'authProfiles', firebaseUser.uid),
      {
        authUid: firebaseUser.uid,
        userDocId: appUser.uid || '',
        email: (firebaseUser.email || appUser.email || '').toLowerCase(),
        role: primaryRole,
        roles,
        tier,
        network: appUser.network || '',
        schoolId: String(appUser.schoolId || appUser.code || ''),
        schoolName: String(appUser.schoolName || ''),
        allowNetworkOverride: Boolean(appUser.allowNetworkOverride),
        overrideNetworks: Array.isArray(appUser.overrideNetworks) ? appUser.overrideNetworks : [],
        status: appUser.status || 'active',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('[Auth] Failed to sync authProfiles:', err?.message || err);
    return false;
  }
};

/**
 * Ensure the browser has an active Firebase Auth session & synced authProfiles/{uid}
 * before performing protected Firestore writes (fixes stale pre-upgrade localStorage sessions).
 */
export const ensureActiveFirebaseSession = async (appUser) => {
  if (isMockFirebase || !auth || !appUser) return true;
  if (auth.currentUser) {
    await syncAuthProfile(auth.currentUser, appUser);
    return true;
  }
  // Auto-recover Firebase Auth session for 10-digit school logins restored from legacy localStorage
  const schId = String(appUser.schoolId || appUser.code || '').trim();
  if (schId && schId.length >= 6) {
    const res = await signInFirebaseWithPassword(toCanonicalAuthEmail(schId), schId, {
      allowAutoProvision: true,
    });
    if (res.ok && res.user) {
      await syncAuthProfile(res.user, appUser);
      return true;
    }
  }
  return false;
};
