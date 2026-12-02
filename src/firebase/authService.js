import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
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
  const safeLocal = cleaned
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .replace(/^\.+|\.+$/g, '') || 'user';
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
 * Provision a Firebase Auth user with a fresh password, automatically rotating to a unique
 * `@silapa.local` authEmail if the previous email is already registered in Firebase Auth.
 * Allows admins to create/reset passwords reliably on Spark plan without Cloud Functions.
 */
export const provisionRotatedFirebaseAuthUser = async (loginIdOrEmail, password) => {
  const first = await provisionFirebaseAuthUser(loginIdOrEmail, password);
  if (first.ok && !first.alreadyExists) {
    return first;
  }
  if (!first.ok && first.errorCode !== 'auth/email-already-in-use' && first.errorCode !== 'auth/invalid-email') {
    return first;
  }
  const safeBase = String(loginIdOrEmail || 'user')
    .trim()
    .toLowerCase()
    .replace(/@.*$/, '')
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || 'user';
  const rotatedEmail = `r.${safeBase}.${Date.now().toString(36)}@silapa.local`;
  const second = await provisionFirebaseAuthUser(rotatedEmail, password);
  return { ...second, rotated: Boolean(second.ok) };
};

/**
 * Create (or upgrade legacy default-password) Firebase Auth credential for a self-registering
 * School Admin applicant. Leaves `auth.currentUser` signed in ONLY long enough for caller to
 * create the `pending` users/{uid} document, after which caller MUST signOut(auth).
 */
export const signUpSchoolApplicant = async (schoolId, password, checkExistingDocsFn = null) => {
  if (isMockFirebase || !auth) {
    return {
      ok: true,
      user: null,
      authUid: `mock-${schoolId}-${Date.now()}`,
      authEmail: toCanonicalAuthEmail(schoolId),
      mock: true,
    };
  }
  const cleanId = String(schoolId || '').trim();
  const trimmedPw = String(password || '').trim();
  if (!cleanId || trimmedPw.length < 6) {
    return { ok: false, errorCode: 'auth/weak-password' };
  }
  const primaryEmail = toCanonicalAuthEmail(cleanId);
  try {
    const cred = await createUserWithEmailAndPassword(auth, primaryEmail, trimmedPw);
    return { ok: true, user: cred.user, authUid: cred.user.uid, authEmail: primaryEmail };
  } catch (err) {
    if (err?.code !== 'auth/email-already-in-use') {
      return { ok: false, errorCode: err?.code || '', message: err?.message || '' };
    }
  }

  // Fallback 1: Legacy pre-policy account where password was the 10-digit schoolId
  try {
    const legacyCred = await signInWithEmailAndPassword(auth, primaryEmail, cleanId);
    if (typeof checkExistingDocsFn === 'function') {
      const existing = await checkExistingDocsFn(legacyCred.user);
      const hasActive = (existing || []).some((u) => u.status === 'active');
      if (hasActive) {
        await signOut(auth).catch(() => {});
        return { ok: false, errorCode: 'school/already-active' };
      }
    }
    await updatePassword(legacyCred.user, trimmedPw);
    return { ok: true, user: legacyCred.user, authUid: legacyCred.user.uid, authEmail: primaryEmail };
  } catch {
    await signOut(auth).catch(() => {});
  }

  // Fallback 2: Previous applicant deleted/rejected with unknown password -> mint unique authEmail
  const fallbackEmail = `sch.${cleanId.toLowerCase().replace(/[^a-z0-9]/g, '')}.${Date.now().toString(36)}@silapa.local`;
  try {
    const cred = await createUserWithEmailAndPassword(auth, fallbackEmail, trimmedPw);
    return { ok: true, user: cred.user, authUid: cred.user.uid, authEmail: fallbackEmail };
  } catch (err) {
    return { ok: false, errorCode: err?.code || '', message: err?.message || '' };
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
        userDocId: appUser._docId || appUser.uid || '',
        email: (firebaseUser.email || appUser.email || '').toLowerCase(),
        role: primaryRole,
        roles,
        tier,
        network: String(appUser.network || '').trim(),
        schoolId: String(appUser.schoolId || appUser.code || '').trim(),
        schoolName: String(appUser.schoolName || '').trim(),
        allowNetworkOverride: Boolean(appUser.allowNetworkOverride),
        overrideNetworks: Array.isArray(appUser.overrideNetworks) ? appUser.overrideNetworks : [],
        assignedStage: String(appUser.assignedStage || '').trim(),
        assignedGroups: Array.isArray(appUser.assignedGroups) ? appUser.assignedGroups : [],
        assignedCompetitions: Array.isArray(appUser.assignedCompetitions) ? appUser.assignedCompetitions : [],
        status: appUser.status || 'active',
        updatedAt: serverTimestamp(),
      }
    );
    return true;
  } catch (err) {
    console.warn('[Auth] Failed to sync authProfiles:', err?.code || err?.message || err);
    return false;
  }
};

/**
 * Ensure the browser has an active Firebase Auth session & synced authProfiles/{uid}
 * before performing protected Firestore writes.
 * (Never auto-provisions default 10-digit school passwords.)
 */
export const ensureActiveFirebaseSession = async (appUser) => {
  if (isMockFirebase || !auth || !appUser) return true;
  if (auth.currentUser) {
    return await syncAuthProfile(auth.currentUser, appUser);
  }
  return false;
};
