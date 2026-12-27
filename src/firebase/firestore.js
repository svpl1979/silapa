import {
  collection, doc, getDoc, getDocs, addDoc, setDoc,
  updateDoc, deleteDoc, writeBatch, query, where, orderBy, onSnapshot, serverTimestamp, runTransaction,
  deleteField
} from 'firebase/firestore';
import { db, isMockFirebase } from './config';
import {
  flattenCompetitionScheduleDoc,
  partitionCompetitionSchedulePatch,
} from '../utils/scheduleUtils';
import {
  DEFAULT_SETTINGS,
  COMPETITION_CATEGORIES,
  SCHOOLS_LIST,
  NETWORK_GROUPS,
  INITIAL_PARTICIPANTS,
  INITIAL_RESULTS,
  INITIAL_COMMITTEES,
  INITIAL_NETWORK_REGISTRATIONS,
  INITIAL_NETWORK_RESULTS
} from '../data/mockData';

// Local Storage Keys for Mock Mode
const LS_KEYS = {
  SETTINGS: 'silapa_settings',
  COMPETITIONS: 'silapa_competitions',
  COMPETITIONS_VERSION: 'silapa_competitions_version',
  PARTICIPANTS: 'silapa_participants',
  RESULTS: 'silapa_results',
  COMMITTEES: 'silapa_committees',
  SCHOOLS: 'silapa_schools',
  NETWORK_REGISTRATIONS: 'silapa_network_registrations',
  NETWORK_RESULTS: 'silapa_network_results',
  USERS: 'silapa_all_users',
  SCORING_WORKFLOWS: 'silapa_scoring_workflows',
  CHANGE_REQUESTS: 'silapa_change_requests',
  COMPETITION_SCHEDULES: 'silapa_competition_schedules',
  NETWORK_CERT_TEMPLATES: 'silapa_network_cert_templates',
  CERT_TEMPLATES: 'silapa_cert_templates_v2',
  ISSUED_CERTIFICATES: 'silapa_issued_certificates_v2',
  CERT_STAFF_ROSTER: 'silapa_cert_staff_roster',
  PUBLISHED_RESULTS: 'silapa_published_results',
};

export const computeAwardLevel = (score, attendanceStatus = 'competed') => {
  if (attendanceStatus === 'absent') return 'ไม่มาแข่ง';
  if (attendanceStatus === 'disqualified') return 'ถูกตัดสิทธิ์';
  if (score === null || score === undefined || score === '') return '';
  const num = Number(score);
  if (isNaN(num)) return 'เข้าร่วมการแข่งขัน';
  if (num >= 80) return 'เหรียญทอง';
  if (num >= 70) return 'เหรียญเงิน';
  if (num >= 60) return 'เหรียญทองแดง';
  return 'เข้าร่วมการแข่งขัน';
};

const COMPETITIONS_DATA_VERSION = 'sppy_74_kan3_209_v4';
const MOCKUP_CLEANUP_KEY = 'silapa_data_cleanup_version';
const MOCKUP_CLEANUP_VERSION = 'no_mockup_v1';

// Helper for Mock Local Storage
const getLS = (key, defaultVal) => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultVal;
  } catch (e) {
    return defaultVal;
  }
};

const setLS = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    console.error('Error saving to LocalStorage:', e);
  }
};

// One-time purge of old mockup entries cached in localStorage
try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(MOCKUP_CLEANUP_KEY) !== MOCKUP_CLEANUP_VERSION) {
    setLS(LS_KEYS.PARTICIPANTS, []);
    setLS(LS_KEYS.RESULTS, []);
    setLS(LS_KEYS.COMMITTEES, []);
    setLS(LS_KEYS.NETWORK_REGISTRATIONS, []);
    setLS(LS_KEYS.NETWORK_RESULTS, []);
    localStorage.setItem(MOCKUP_CLEANUP_KEY, MOCKUP_CLEANUP_VERSION);
  }
} catch {}

// Initialize Mock Data if empty or outdated
const ensureCompetitionsMigrated = () => {
  const ver = localStorage.getItem(LS_KEYS.COMPETITIONS_VERSION);
  if (ver !== COMPETITIONS_DATA_VERSION || !localStorage.getItem(LS_KEYS.COMPETITIONS)) {
    setLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES);
    try { localStorage.setItem(LS_KEYS.COMPETITIONS_VERSION, COMPETITIONS_DATA_VERSION); } catch {}
  }
};

if (isMockFirebase) {
  const storedSettings = getLS(LS_KEYS.SETTINGS, null);
  if (!storedSettings || storedSettings.title?.includes('๗๒')) {
    setLS(LS_KEYS.SETTINGS, { ...(storedSettings || {}), ...DEFAULT_SETTINGS });
  }
  ensureCompetitionsMigrated();
  
  const storedSchools = getLS(LS_KEYS.SCHOOLS, null);
  if (!storedSchools || storedSchools.length < 100) {
    setLS(LS_KEYS.SCHOOLS, SCHOOLS_LIST);
  }

  const storedParts = getLS(LS_KEYS.PARTICIPANTS, null);
  if (!storedParts || storedParts.some(p => p.network === 'เมืองยโสธร ๑')) {
    setLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  }

  const storedRes = getLS(LS_KEYS.RESULTS, null);
  if (!storedRes || storedRes.some(r => r.network === 'เมืองยโสธร ๑')) {
    setLS(LS_KEYS.RESULTS, INITIAL_RESULTS);
  }

  if (!localStorage.getItem(LS_KEYS.COMMITTEES)) setLS(LS_KEYS.COMMITTEES, INITIAL_COMMITTEES);
}

// ─── SETTINGS ────────────────────────────────────────────────────────
export const getSettings = async () => {
  if (isMockFirebase || !db) {
    const loaded = getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS, ...loaded };
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'config'));
    return snap.exists() ? { ...DEFAULT_SETTINGS, ...snap.data() } : DEFAULT_SETTINGS;
  } catch (e) {
    const loaded = getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS, ...loaded };
  }
};

// Writes ONLY the changed keys (`data`) to Firestore so role-scoped security rules can verify
// exactly what changed (e.g. Network Admin may only touch networkSchedules[their network]).
// `base` = current in-memory settings used to rebuild the full local copy.
// Never persists `driveStorage.uploadToken` into public `settings/config` or localStorage.
export const saveSettings = async (data, base = null) => {
  const patch = { ...(data || {}) };
  let firestorePatch = { ...patch };

  if (patch.driveStorage && typeof patch.driveStorage === 'object') {
    const { uploadToken: _omitted, ...publicDrive } = patch.driveStorage;
    patch.driveStorage = publicDrive;
    firestorePatch.driveStorage = {
      ...publicDrive,
      uploadToken: deleteField(),
    };
  }

  const current = getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
  const sanitizedCurrent =
    current?.driveStorage && typeof current.driveStorage === 'object'
      ? {
          ...current,
          driveStorage: Object.fromEntries(
            Object.entries(current.driveStorage).filter(([k]) => k !== 'uploadToken')
          ),
        }
      : current;
  const sanitizedBase =
    base?.driveStorage && typeof base.driveStorage === 'object'
      ? {
          ...base,
          driveStorage: Object.fromEntries(
            Object.entries(base.driveStorage).filter(([k]) => k !== 'uploadToken')
          ),
        }
      : base;
  const merged = { ...DEFAULT_SETTINGS, ...sanitizedCurrent, ...(sanitizedBase || {}), ...patch };
  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'settings', 'config'), { ...firestorePatch, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) {
      console.warn("Firestore error saving settings:", e);
      throw e;
    }
  }
  setLS(LS_KEYS.SETTINGS, merged);
  return merged;
};

// ─── DRIVE SECRETS (Authenticated-read / Super-Admin-write) ──────────────────
export const getDriveSecrets = async () => {
  if (isMockFirebase || !db) {
    return { uploadToken: '' };
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'drive_secrets'));
    if (!snap.exists()) return { uploadToken: '' };
    return { uploadToken: String(snap.data()?.uploadToken || '').trim() };
  } catch {
    return { uploadToken: '' };
  }
};

export const saveDriveSecrets = async ({ uploadToken = '' } = {}) => {
  const cleanToken = String(uploadToken || '').trim();
  if (!isMockFirebase && db) {
    await setDoc(
      doc(db, 'settings', 'drive_secrets'),
      { uploadToken: cleanToken, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  return { uploadToken: cleanToken };
};

export const stripLegacyDriveTokenFromSettings = async () => {
  const current = getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
  if (current?.driveStorage && typeof current.driveStorage === 'object' && 'uploadToken' in current.driveStorage) {
    const { uploadToken: _omitted, ...publicDrive } = current.driveStorage;
    setLS(LS_KEYS.SETTINGS, { ...current, driveStorage: publicDrive });
  }
  if (!isMockFirebase && db) {
    await setDoc(
      doc(db, 'settings', 'config'),
      { driveStorage: { uploadToken: deleteField() }, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  return true;
};

// Atomic per-network schedule/service toggle (entry = null removes that network's override)
export const saveNetworkScheduleEntry = async (networkName, entry, base = null) => {
  if (!networkName) return null;
  const current = getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
  const merged = { ...DEFAULT_SETTINGS, ...current, ...(base || {}) };
  const nextSchedules = { ...(merged.networkSchedules || {}) };
  if (entry) nextSchedules[networkName] = entry;
  else delete nextSchedules[networkName];
  const nextSettings = { ...merged, networkSchedules: nextSchedules };
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'config'),
        { networkSchedules: { [networkName]: entry ? entry : deleteField() }, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.warn('Firestore error saving network schedule:', e);
      throw e;
    }
  }
  setLS(LS_KEYS.SETTINGS, nextSettings);
  return nextSettings;
};

// ─── COMPETITIONS ───────────────────────────────────────────────────
const normalizeCompetitions = (list) =>
  (list || [])
    .map((c) => ({
      ...c,
      isEnabled: c.isEnabled !== false,
      competitionLevel: c.competitionLevel || 'both',
    }))
    .sort((a, b) => {
      const ga = a.groupOrder ?? 999;
      const gb = b.groupOrder ?? 999;
      if (ga !== gb) return ga - gb;
      return (a.code || '').localeCompare(b.code || '');
    });

export const getCompetitions = async () => {
  ensureCompetitionsMigrated();
  if (isMockFirebase || !db) {
    return normalizeCompetitions(getLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES));
  }
  try {
    const snap = await getDocs(collection(db, 'competitions'));
    if (snap.empty) {
      const fallback = normalizeCompetitions(COMPETITION_CATEGORIES);
      setLS(LS_KEYS.COMPETITIONS, fallback);
      try { localStorage.setItem(LS_KEYS.COMPETITIONS_VERSION, COMPETITIONS_DATA_VERSION); } catch {}
      return fallback;
    }
    const list = normalizeCompetitions(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLS(LS_KEYS.COMPETITIONS, list);
    try { localStorage.setItem(LS_KEYS.COMPETITIONS_VERSION, COMPETITIONS_DATA_VERSION); } catch {}
    return list;
  } catch (e) {
    return normalizeCompetitions(getLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES));
  }
};

export const addCompetition = async (data) => {
  const current = getLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES);
  const newItem = {
    id: data.id || `comp-${Date.now()}`,
    isEnabled: data.isEnabled ?? true,
    ...data,
  };
  const updated = [newItem, ...current];
  setLS(LS_KEYS.COMPETITIONS, updated);
  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'competitions', String(newItem.id)), { ...newItem, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateCompetition = async (id, data) => {
  const current = getLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES);
  const updated = current.map(c => c.id === id ? { ...c, ...data } : c);
  setLS(LS_KEYS.COMPETITIONS, updated);
  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'competitions', String(id)), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return true;
};

export const bulkUpdateCompetitionsEnabled = async (ids, isEnabled) => {
  const idSet = new Set(ids);
  const current = getLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES);
  const updated = current.map(c => idSet.has(c.id) ? { ...c, isEnabled } : c);
  setLS(LS_KEYS.COMPETITIONS, updated);
  if (!isMockFirebase && db) {
    try {
      await Promise.all(ids.map(id => setDoc(doc(db, 'competitions', String(id)), { isEnabled, updatedAt: serverTimestamp() }, { merge: true })));
    } catch (e) { console.error(e); }
  }
  return true;
};

export const resetCompetitionsToDefault = async () => {
  const defaults = normalizeCompetitions(COMPETITION_CATEGORIES);
  setLS(LS_KEYS.COMPETITIONS, defaults);
  try { localStorage.setItem(LS_KEYS.COMPETITIONS_VERSION, COMPETITIONS_DATA_VERSION); } catch {}
  return defaults;
};

export const deleteCompetition = async (id) => {
  const current = getLS(LS_KEYS.COMPETITIONS, COMPETITION_CATEGORIES);
  const updated = current.filter(c => c.id !== id);
  setLS(LS_KEYS.COMPETITIONS, updated);
  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'competitions', id));
    } catch (e) { console.error(e); }
  }
  return true;
};

// ─── PARTICIPANTS ──────────────────────────────────────────────────
export const getParticipants = async () => {
  if (isMockFirebase || !db) return getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  try {
    const snap = await getDocs(collection(db, 'participants'));
    if (snap.empty) {
      setLS(LS_KEYS.PARTICIPANTS, []);
      return [];
    }
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setLS(LS_KEYS.PARTICIPANTS, list);
    return list;
  } catch (e) {
    return getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  }
};

export const addParticipant = async (data) => {
  const newItem = {
    id: data.id || `part-${Date.now()}`,
    status: 'approved',
    registeredAt: new Date().toISOString(),
    ...data
  };

  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'participants', String(newItem.id)),
        { ...newItem, registeredAt: newItem.registeredAt || serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error adding participant:', e);
      if (e?.code === 'permission-denied') {
        throw new Error('ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้ (สิทธิ์ไม่เพียงพอหรือเซสชันหมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่)');
      }
      throw e;
    }
  }

  const current = getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  const updated = [newItem, ...current.filter(p => p.id !== newItem.id)];
  setLS(LS_KEYS.PARTICIPANTS, updated);
  return newItem;
};

export const updateParticipant = async (id, data) => {
  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'participants', String(id)), data, { merge: true });
    } catch (e) {
      console.error('Firestore error updating participant:', e);
      if (e?.code === 'permission-denied') {
        throw new Error('ไม่สามารถอัปเดตข้อมูลลงฐานข้อมูลได้ (สิทธิ์ไม่เพียงพอหรือเซสชันหมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่)');
      }
      throw e;
    }
  }

  const current = getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  const updated = current.map(p => p.id === id ? { ...p, ...data } : p);
  setLS(LS_KEYS.PARTICIPANTS, updated);
  return true;
};

export const deleteParticipant = async (id) => {
  const current = getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  const updated = current.filter(p => p.id !== id);
  setLS(LS_KEYS.PARTICIPANTS, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'participants', String(id)));
    } catch (e) { console.error(e); }
  }
  return true;
};

// ─── RESULTS ─────────────────────────────────────────────────────────
export const getResults = async () => {
  if (isMockFirebase || !db) return getLS(LS_KEYS.RESULTS, INITIAL_RESULTS);
  try {
    const snap = await getDocs(collection(db, 'results'));
    if (snap.empty) {
      setLS(LS_KEYS.RESULTS, []);
      return [];
    }
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setLS(LS_KEYS.RESULTS, list);
    return list;
  } catch (e) {
    return getLS(LS_KEYS.RESULTS, INITIAL_RESULTS);
  }
};

export const saveResult = async (data) => {
  const current = getLS(LS_KEYS.RESULTS, INITIAL_RESULTS);
  const existing = data.participantId
    ? current.find(r => r.participantId === data.participantId)
    : null;

  const attendanceStatus = data.attendanceStatus || existing?.attendanceStatus || 'competed';
  const isNoAward = attendanceStatus === 'absent' || attendanceStatus === 'disqualified';
  const awardLevel = computeAwardLevel(data.score, attendanceStatus);
  const certNumber = isNoAward
    ? ''
    : (data.certNumber || existing?.certNumber || `SILAPA-69-${Math.floor(100000 + Math.random() * 900000)}`);
  const targetId = existing?.id || data.id || `res-${Date.now()}`;

  const newItem = {
    ...(existing || {}),
    ...data,
    id: targetId,
    attendanceStatus,
    score: attendanceStatus === 'absent' ? null : (data.score !== undefined ? data.score : existing?.score ?? null),
    ...(isNoAward ? { rank: null, isRepresentative: false } : {}),
    awardLevel,
    certNumber,
    recordedAt: new Date().toISOString(),
  };

  const updated = [newItem, ...current.filter(r => r.id !== targetId && (!data.participantId || r.participantId !== data.participantId))];
  setLS(LS_KEYS.RESULTS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'results', String(targetId)),
        { ...newItem, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateResult = async (id, data) => {
  const current = getLS(LS_KEYS.RESULTS, INITIAL_RESULTS);
  let awardLevel = data.awardLevel;
  if (data.score !== undefined && !awardLevel) {
    awardLevel = computeAwardLevel(data.score);
  }

  const updated = current.map(r => r.id === id ? { ...r, ...data, ...(awardLevel ? { awardLevel } : {}) } : r);
  setLS(LS_KEYS.RESULTS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'results', String(id)), { ...data, ...(awardLevel ? { awardLevel } : {}) }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return true;
};

export const deleteResult = async (id) => {
  const current = getLS(LS_KEYS.RESULTS, INITIAL_RESULTS);
  const updated = current.filter(r => r.id !== id);
  setLS(LS_KEYS.RESULTS, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'results', id));
    } catch (e) {
      console.error(e);
      throw e;
    }
  }
  return true;
};

// ─── COMMITTEES ────────────────────────────────────────────────────
export const getCommittees = async () => {
  if (isMockFirebase || !db) return getLS(LS_KEYS.COMMITTEES, INITIAL_COMMITTEES);
  try {
    const snap = await getDocs(collection(db, 'committees'));
    if (snap.empty) {
      setLS(LS_KEYS.COMMITTEES, []);
      return [];
    }
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setLS(LS_KEYS.COMMITTEES, list);
    return list;
  } catch (e) {
    return getLS(LS_KEYS.COMMITTEES, INITIAL_COMMITTEES);
  }
};

export const addCommittee = async (data) => {
  const current = getLS(LS_KEYS.COMMITTEES, INITIAL_COMMITTEES);
  const newItem = { id: `com-${Date.now()}`, ...data };
  const updated = [newItem, ...current];
  setLS(LS_KEYS.COMMITTEES, updated);

  if (!isMockFirebase && db) {
    try {
      const res = await addDoc(collection(db, 'committees'), { ...data, createdAt: serverTimestamp() });
      newItem.id = res.id;
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateCommittee = async (id, data) => {
  const current = getLS(LS_KEYS.COMMITTEES, INITIAL_COMMITTEES);
  const updated = current.map(c => c.id === id ? { ...c, ...data } : c);
  setLS(LS_KEYS.COMMITTEES, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'committees', String(id)), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return true;
};

export const deleteCommittee = async (id) => {
  const current = getLS(LS_KEYS.COMMITTEES, INITIAL_COMMITTEES);
  const updated = current.filter(c => c.id !== id);
  setLS(LS_KEYS.COMMITTEES, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'committees', id));
    } catch (e) { console.error(e); }
  }
  return true;
};

// ─── NETWORK TO DISTRICT TRANSFER (ระบบโอนย้ายข้อมูลจากกลุ่มเครือข่ายเข้าสู่เขตพื้นที่) ───
export const transferNetworkWinnersToDistrict = async (networkName, competitionId = null) => {
  const allResults = await getResults();
  const allParticipants = await getParticipants();

  // Find network winners (rank 1 or award gold)
  const networkWinners = allResults.filter(r => {
    const matchNetwork = !networkName || r.network === networkName;
    const matchComp = !competitionId || r.competitionId === competitionId;
    const isWinner = r.rank === 1 || r.awardLevel === 'เหรียญทอง' || r.isRepresentative;
    return matchNetwork && matchComp && isWinner;
  });

  let transferredCount = 0;
  for (const winner of networkWinners) {
    // Check if already transferred to district
    const existingDistrictPart = allParticipants.find(p => 
      p.studentName === winner.studentName && 
      p.competitionId === winner.competitionId && 
      p.stage === 'district'
    );

    if (!existingDistrictPart) {
      await addParticipant({
        competitionId: winner.competitionId,
        competitionName: winner.competitionName,
        schoolName: winner.schoolName,
        network: winner.network,
        studentName: winner.studentName,
        teacherName: winner.teacherName,
        phone: winner.phone || '',
        stage: 'district', // ระดับเขตพื้นที่
        transferredFromNetwork: winner.network,
        registeredAt: new Date().toISOString(),
      });
      transferredCount++;
    }
  }

  return { success: true, transferredCount, totalNetworkWinners: networkWinners.length };
};

// ─── SCHOOLS MANAGEMENT (ระบบจัดการข้อมูลโรงเรียน) ─────────────────────────
export const getSchools = async () => {
  if (isMockFirebase || !db) {
    const stored = getLS(LS_KEYS.SCHOOLS, SCHOOLS_LIST);
    if (!stored || stored.length < 100) {
      setLS(LS_KEYS.SCHOOLS, SCHOOLS_LIST);
      return SCHOOLS_LIST;
    }
    return stored;
  }
  try {
    const snap = await getDocs(collection(db, 'schools'));
    if (snap.empty) {
      return SCHOOLS_LIST;
    }
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setLS(LS_KEYS.SCHOOLS, list);
    return list;
  } catch (e) {
    const stored = getLS(LS_KEYS.SCHOOLS, SCHOOLS_LIST);
    if (!stored || stored.length < 100) {
      setLS(LS_KEYS.SCHOOLS, SCHOOLS_LIST);
      return SCHOOLS_LIST;
    }
    return stored;
  }
};

export const addSchool = async (data) => {
  const current = await getSchools();
  const newItem = {
    id: data.id || `sch-${Date.now()}`,
    code: data.code || `SCH${String(current.length + 1).padStart(3, '0')}`,
    name: data.name,
    schoolName: data.name,
    network: data.network,
    size: data.size || '',
    schoolSize: data.size || '',
    adminEmail: data.adminEmail || '',
    district: data.district || '',
    phone: data.phone || '',
    address: data.address || '',
    createdAt: new Date().toISOString(),
    ...data
  };
  const updated = [...current, newItem];
  setLS(LS_KEYS.SCHOOLS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'schools', String(newItem.id)), { ...newItem, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateSchool = async (id, data) => {
  const current = await getSchools();
  const updated = current.map(s => s.id === id ? { ...s, ...data, name: data.name || s.name, schoolName: data.name || s.name } : s);
  setLS(LS_KEYS.SCHOOLS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'schools', String(id)), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return true;
};

export const syncMasterDataToFirestore = async () => {
  if (isMockFirebase || !db) {
    throw new Error('Firebase Firestore is not configured');
  }

  const operations = [];
  for (const school of SCHOOLS_LIST) {
    operations.push({
      type: 'set',
      ref: doc(db, 'schools', String(school.id)),
      data: { ...school, updatedAt: serverTimestamp() },
    });
  }

  // Prune stale competitions in Firestore that are no longer in COMPETITION_CATEGORIES
  const validCompIds = new Set(COMPETITION_CATEGORIES.map(c => String(c.id)));
  const existingCompsSnap = await getDocs(collection(db, 'competitions'));
  existingCompsSnap.docs.forEach(d => {
    if (!validCompIds.has(d.id)) {
      operations.push({ type: 'delete', ref: d.ref });
    }
  });

  for (const comp of COMPETITION_CATEGORIES) {
    operations.push({
      type: 'set',
      ref: doc(db, 'competitions', String(comp.id)),
      data: { ...comp, isEnabled: comp.isEnabled !== false, updatedAt: serverTimestamp() },
    });
  }
  NETWORK_GROUPS.forEach((name, idx) => {
    const docId = `net-${String(idx + 1).padStart(2, '0')}`;
    operations.push({
      type: 'set',
      ref: doc(db, 'networkGroups', docId),
      data: { id: docId, order: idx + 1, name, updatedAt: serverTimestamp() },
    });
  });

  for (let i = 0; i < operations.length; i += 400) {
    const batch = writeBatch(db);
    for (const op of operations.slice(i, i + 400)) {
      if (op.type === 'delete') {
        batch.delete(op.ref);
      } else {
        batch.set(op.ref, op.data, { merge: true });
      }
    }
    await batch.commit();
  }

  setLS(LS_KEYS.SCHOOLS, SCHOOLS_LIST);
  setLS(LS_KEYS.COMPETITIONS, normalizeCompetitions(COMPETITION_CATEGORIES));
  try { localStorage.setItem(LS_KEYS.COMPETITIONS_VERSION, COMPETITIONS_DATA_VERSION); } catch {}

  return {
    schoolsCount: SCHOOLS_LIST.length,
    competitionsCount: COMPETITION_CATEGORIES.length,
    networksCount: NETWORK_GROUPS.length,
  };
};

export const deleteSchool = async (id) => {
  const current = await getSchools();
  const updated = current.filter(s => s.id !== id);
  setLS(LS_KEYS.SCHOOLS, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'schools', id));
    } catch (e) { console.error(e); }
  }
  return true;
};

// ─── NETWORK GROUPS MANAGEMENT (ระบบจัดการกลุ่มเครือข่ายสถานศึกษา) ─────────
const LS_NET_GROUPS = 'silapa_network_groups_list';

const sortNetworkGroups = (list) =>
  [...new Set((list || []).filter(Boolean))].sort((a, b) => {
    const na = parseInt(a, 10);
    const nb = parseInt(b, 10);
    const ha = !isNaN(na);
    const hb = !isNaN(nb);
    if (ha && hb && na !== nb) return na - nb;
    if (ha !== hb) return ha ? -1 : 1;
    return String(a).localeCompare(String(b), 'th');
  });

export const getNetworkGroups = async () => {
  const schools = await getSchools();
  const derivedFromSchools = [...new Set(schools.map(s => s.network))].filter(Boolean);

  let firestoreNames = [];
  if (!isMockFirebase && db) {
    try {
      const snap = await getDocs(collection(db, 'networkGroups'));
      firestoreNames = snap.docs.map(d => d.data()?.name).filter(Boolean);
    } catch (e) {
      console.warn('Firestore error reading networkGroups:', e);
    }
  }

  const stored = getLS(LS_NET_GROUPS, null);
  const storedList = Array.isArray(stored) ? stored : [];
  const merged = sortNetworkGroups([...derivedFromSchools, ...firestoreNames, ...storedList]);
  setLS(LS_NET_GROUPS, merged);
  return merged;
};

export const addNetworkGroup = async (name) => {
  const trimmed = (name || '').trim();
  if (!trimmed) return await getNetworkGroups();
  const current = await getNetworkGroups();
  if (current.includes(trimmed)) return current;

  const updated = sortNetworkGroups([...current, trimmed]);
  setLS(LS_NET_GROUPS, updated);

  if (!isMockFirebase && db) {
    try {
      const numMatch = parseInt(trimmed, 10);
      const docId = !isNaN(numMatch)
        ? `net-${String(numMatch).padStart(2, '0')}`
        : `net-custom-${Date.now()}`;
      await setDoc(
        doc(db, 'networkGroups', docId),
        { id: docId, order: !isNaN(numMatch) ? numMatch : 999, name: trimmed, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) { console.error(e); }
  }
  return updated;
};

export const deleteNetworkGroup = async (name) => {
  const current = await getNetworkGroups();
  const updated = current.filter(n => n !== name);
  setLS(LS_NET_GROUPS, updated);

  if (!isMockFirebase && db) {
    try {
      const q = query(collection(db, 'networkGroups'), where('name', '==', name));
      const snap = await getDocs(q);
      await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    } catch (e) { console.error(e); }
  }
  return updated;
};

// ─── NETWORK REGISTRATIONS (การลงทะเบียนแข่งขันระดับกลุ่มเครือข่าย) ─────────
export const getNetworkRegistrations = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  }
  try {
    const snap = await getDocs(collection(db, 'networkRegistrations'));
    if (snap.empty) {
      setLS(LS_KEYS.NETWORK_REGISTRATIONS, []);
      return [];
    }
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setLS(LS_KEYS.NETWORK_REGISTRATIONS, list);
    return list;
  } catch (e) {
    return getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  }
};

export const addNetworkRegistration = async (data) => {
  const newItem = {
    id: data.id || `netreg-${Date.now()}`,
    status: 'pending',
    registeredAt: new Date().toISOString(),
    approvedAt: null,
    ...data,
  };

  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'networkRegistrations', String(newItem.id)),
        { ...newItem, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error adding networkRegistration:', e);
      if (e?.code === 'permission-denied') {
        throw new Error('ไม่สามารถบันทึกใบสมัครลงฐานข้อมูลได้ (เซสชันหมดอายุหรือสิทธิ์ไม่ตรงสังกัด กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่)');
      }
      throw e;
    }
  }

  const current = getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  const updated = [newItem, ...current.filter(r => r.id !== newItem.id)];
  setLS(LS_KEYS.NETWORK_REGISTRATIONS, updated);
  return newItem;
};

export const updateNetworkRegistration = async (id, data) => {
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'networkRegistrations', String(id)),
        { ...data, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error updating networkRegistration:', e);
      if (e?.code === 'permission-denied') {
        throw new Error('ไม่สามารถอัปเดตใบสมัครลงฐานข้อมูลได้ (เซสชันหมดอายุหรือสิทธิ์ไม่ตรงสังกัด กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่)');
      }
      throw e;
    }
  }

  const current = getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  const updated = current.map(r => r.id === id ? { ...r, ...data } : r);
  setLS(LS_KEYS.NETWORK_REGISTRATIONS, updated);
  return true;
};

export const deleteNetworkRegistration = async (id) => {
  const current = getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  const updated = current.filter(r => r.id !== id);
  setLS(LS_KEYS.NETWORK_REGISTRATIONS, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'networkRegistrations', String(id)));
    } catch (e) { console.error(e); }
  }
  return true;
};

// ─── NETWORK RESULTS (ผลการแข่งขันระดับกลุ่มเครือข่าย) ─────────────────
export const getNetworkResults = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.NETWORK_RESULTS, INITIAL_NETWORK_RESULTS);
  }
  try {
    const snap = await getDocs(collection(db, 'networkResults'));
    if (snap.empty) {
      setLS(LS_KEYS.NETWORK_RESULTS, []);
      return [];
    }
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setLS(LS_KEYS.NETWORK_RESULTS, list);
    return list;
  } catch (e) {
    return getLS(LS_KEYS.NETWORK_RESULTS, INITIAL_NETWORK_RESULTS);
  }
};

export const saveNetworkResult = async (data) => {
  const current = getLS(LS_KEYS.NETWORK_RESULTS, INITIAL_NETWORK_RESULTS);
  const existing = current.find(r => r.networkRegId === data.networkRegId);
  const targetId = existing?.id || data.id || `netres-${Date.now()}`;
  const attendanceStatus = data.attendanceStatus || existing?.attendanceStatus || 'competed';
  const isNoAward = attendanceStatus === 'absent' || attendanceStatus === 'disqualified';
  const awardLevel = computeAwardLevel(data.score, attendanceStatus);

  const newItem = {
    ...(existing || {}),
    ...data,
    id: targetId,
    attendanceStatus,
    score: attendanceStatus === 'absent' ? null : (data.score !== undefined ? data.score : existing?.score ?? null),
    ...(isNoAward ? { rank: null, isSelectedForDistrict: false, isRepresentative: false } : {}),
    awardLevel,
    scoredAt: new Date().toISOString(),
  };

  const updated = [newItem, ...current.filter(r => r.id !== targetId && r.networkRegId !== data.networkRegId)];
  setLS(LS_KEYS.NETWORK_RESULTS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'networkResults', String(targetId)), { ...newItem, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateNetworkResult = async (id, data) => {
  const current = getLS(LS_KEYS.NETWORK_RESULTS, INITIAL_NETWORK_RESULTS);
  const updated = current.map(r => r.id === id ? { ...r, ...data } : r);
  setLS(LS_KEYS.NETWORK_RESULTS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'networkResults', String(id)), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return true;
};

export const deleteNetworkResult = async (id) => {
  const current = getLS(LS_KEYS.NETWORK_RESULTS, INITIAL_NETWORK_RESULTS);
  const updated = current.filter(r => r.id !== id);
  setLS(LS_KEYS.NETWORK_RESULTS, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'networkResults', String(id)));
    } catch (e) {
      console.error(e);
      throw e;
    }
  }
  return true;
};

// ─── LOGIN LOOKUP (loginId -> canonical authEmail, zero PII) ───
const normalizeLoginKey = (loginId = '') =>
  String(loginId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]/g, '_')
    .slice(0, 120);

export const getLoginLookup = async (loginId) => {
  const key = normalizeLoginKey(loginId);
  if (!key || isMockFirebase || !db) return null;
  try {
    const snap = await getDoc(doc(db, 'loginLookup', key));
    return snap.exists() ? (snap.data()?.authEmail || null) : null;
  } catch {
    return null;
  }
};

export const saveLoginLookup = async (loginId, authEmail) => {
  const key = normalizeLoginKey(loginId);
  const cleanAuthEmail = String(authEmail || '').trim().toLowerCase();
  if (!key || !cleanAuthEmail || isMockFirebase || !db) return false;
  try {
    await setDoc(
      doc(db, 'loginLookup', key),
      { authEmail: cleanAuthEmail, updatedAt: serverTimestamp() },
      { merge: true }
    );
    return true;
  } catch (e) {
    console.warn('Firestore error saving loginLookup:', e);
    return false;
  }
};

// ─── USERS & ADMINS MANAGEMENT (จัดการบัญชีแอดมินและผู้ใช้งานทุกสิทธิ์) ───
// Fetch ONLY the currently signed-in Firebase user's own `users/{doc}` record(s)
// (Strictly satisfies scoped Firestore `allow list` rules for schools, scorers & login flow)
export const getMyUserDocs = async (firebaseUser) => {
  if (isMockFirebase || !db || !firebaseUser?.uid) return [];
  const byUid = new Map();
  const queries = [
    query(collection(db, 'users'), where('authUid', '==', firebaseUser.uid)),
    query(collection(db, 'users'), where('googleUid', '==', firebaseUser.uid)),
  ];
  const email = (firebaseUser.email || '').trim().toLowerCase();
  if (email) {
    if (firebaseUser.emailVerified) {
      queries.push(query(collection(db, 'users'), where('linkedGmail', '==', email)));
      queries.push(query(collection(db, 'users'), where('email', '==', email)));
      queries.push(query(collection(db, 'users'), where('authEmail', '==', email)));
    } else if (email.endsWith('@silapa.local')) {
      queries.push(query(collection(db, 'users'), where('authEmail', '==', email)));
      const localPart = email.split('@')[0];
      if (localPart) {
        queries.push(query(collection(db, 'users'), where('loginId', '==', localPart)));
      }
    }
  }
  await Promise.all(
    queries.map(async (qRef) => {
      try {
        const snap = await getDocs(qRef);
        snap.docs.forEach((d) => {
          const data = d.data() || {};
          const docUid = data.uid || d.id;
          byUid.set(docUid, { ...data, uid: docUid, _docId: d.id });
        });
      } catch {
        // Individual query branch may be rejected if claim doesn't match; ignore silently
      }
    })
  );
  return Array.from(byUid.values());
};

export const getUsers = async ({ scope = 'district', network = '', firebaseUser = null } = {}) => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.USERS, []);
  }
  try {
    if (scope === 'self') {
      const own = await getMyUserDocs(firebaseUser);
      return own;
    }
    if (scope === 'network') {
      if (!network) return getMyUserDocs(firebaseUser);
      const qRef = query(collection(db, 'users'), where('network', '==', String(network).trim()));
      const snap = await getDocs(qRef);
      const list = snap.docs.map(d => ({ ...d.data(), uid: d.data().uid || d.id, _docId: d.id }));
      setLS(LS_KEYS.USERS, list);
      return list;
    }
    const snap = await getDocs(collection(db, 'users'));
    if (snap.empty) {
      return getLS(LS_KEYS.USERS, []);
    }
    const list = snap.docs.map(d => ({ ...d.data(), uid: d.data().uid || d.id, _docId: d.id }));
    setLS(LS_KEYS.USERS, list);
    return list;
  } catch (e) {
    console.warn('Firestore error reading users:', e);
    return [];
  }
};

export const getAuthProfileDoc = async (authUid) => {
  if (!authUid || isMockFirebase || !db) return null;
  try {
    const snap = await getDoc(doc(db, 'authProfiles', String(authUid)));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
};

export const saveUser = async (userObj, { throwOnError = false } = {}) => {
  if (!userObj?.uid) return userObj;
  // Never persist plaintext passwords, client hashes, or internal _docId to Firestore
  const {
    password: _strippedPassword,
    passwordHash: _strippedHash,
    _docId: _strippedDocId,
    ...safeUserObj
  } = userObj;
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'users', String(safeUserObj.uid)),
        { ...safeUserObj, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving user:', e);
      if (throwOnError) throw e;
    }
  }
  const current = getLS(LS_KEYS.USERS, []);
  const exists = current.some(u => u.uid === safeUserObj.uid);
  const updated = exists
    ? current.map(u => u.uid === safeUserObj.uid ? { ...u, ...safeUserObj } : u)
    : [...current, safeUserObj];
  setLS(LS_KEYS.USERS, updated);
  return safeUserObj;
};

export const updateUserDoc = async (uid, data, { throwOnError = false } = {}) => {
  // Never persist plaintext passwords or client password hashes to Firestore; scrub any legacy fields
  const { password: _strippedPassword, passwordHash: _strippedHash, ...safeData } = data || {};
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'users', String(uid)),
        { ...safeData, password: deleteField(), passwordHash: deleteField(), updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error updating user:', e);
      if (throwOnError) throw e;
    }
  }
  const current = getLS(LS_KEYS.USERS, []);
  const updated = current.map(u => u.uid === uid ? { ...u, ...safeData } : u);
  setLS(LS_KEYS.USERS, updated);
  return true;
};

export const deleteUserDoc = async (uid, { throwOnError = false } = {}) => {
  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'users', String(uid)));
    } catch (e) {
      console.error('Firestore error deleting user:', e);
      if (throwOnError) throw e;
    }
  }
  const current = getLS(LS_KEYS.USERS, []);
  const updated = current.filter(u => u.uid !== uid);
  setLS(LS_KEYS.USERS, updated);
  return true;
};

// ─── SCORING WORKFLOWS & AUDIT LOGS (สถานะการกรอก–ส่งตรวจ–ประกาศ–ยืนยันผล) ───
export const getScoringWorkflows = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.SCORING_WORKFLOWS, {});
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'scoring_workflows'));
    const items = snap.exists() ? (snap.data()?.items || {}) : {};
    setLS(LS_KEYS.SCORING_WORKFLOWS, items);
    return items;
  } catch (e) {
    return getLS(LS_KEYS.SCORING_WORKFLOWS, {});
  }
};

export const saveScoringWorkflows = async (map) => {
  const payload = map || {};
  setLS(LS_KEYS.SCORING_WORKFLOWS, payload);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'scoring_workflows'),
        { items: payload, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving scoring workflows:', e);
    }
  }
  return payload;
};

// ─── CHANGE REQUESTS / PETITIONS (คำร้องขอแก้ไขคำสะกด / เปลี่ยนตัว / เพิ่มสมาชิก) ───
const sortChangeRequests = (list) =>
  [...list].sort((a, b) => String(b.requestedAt || '').localeCompare(String(a.requestedAt || '')));

// Reads per-document `changeRequests` collection (owner-scoped rules) + legacy settings/change_requests array
export const getChangeRequests = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.CHANGE_REQUESTS, []);
  }
  try {
    const byId = new Map();
    try {
      const legacy = await getDoc(doc(db, 'settings', 'change_requests'));
      const legacyItems = legacy.exists() ? (legacy.data()?.items || []) : [];
      (Array.isArray(legacyItems) ? legacyItems : []).forEach((r) => r?.id && byId.set(r.id, r));
    } catch {}
    const snap = await getDocs(collection(db, 'changeRequests'));
    snap.docs.forEach((d) => {
      const data = d.data() || {};
      const { updatedAt: _ts, ...rest } = data;
      byId.set(d.id, { ...rest, id: d.id });
    });
    const items = sortChangeRequests(Array.from(byId.values()));
    setLS(LS_KEYS.CHANGE_REQUESTS, items);
    return items;
  } catch (e) {
    return getLS(LS_KEYS.CHANGE_REQUESTS, []);
  }
};

// Legacy bulk save kept for backward compatibility (writes each item as its own document)
export const saveChangeRequests = async (list) => {
  const payload = Array.isArray(list) ? list : [];
  setLS(LS_KEYS.CHANGE_REQUESTS, payload);
  if (!isMockFirebase && db) {
    try {
      const batch = writeBatch(db);
      payload.forEach((r) => {
        if (r?.id) batch.set(doc(db, 'changeRequests', String(r.id)), { ...r, updatedAt: serverTimestamp() }, { merge: true });
      });
      await batch.commit();
    } catch (e) {
      console.error('Firestore error saving change requests:', e);
    }
  }
  return payload;
};

// ─── PER-COMPETITION SCHEDULES & VENUES (ตารางและสถานที่แข่งรายกิจกรรม) ───
export const getCompetitionSchedules = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.COMPETITION_SCHEDULES, {});
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'competition_schedules'));
    const items = snap.exists() ? flattenCompetitionScheduleDoc(snap.data() || {}) : {};
    setLS(LS_KEYS.COMPETITION_SCHEDULES, items);
    return items;
  } catch (e) {
    return getLS(LS_KEYS.COMPETITION_SCHEDULES, {});
  }
};

export const saveCompetitionSchedules = async (map) => {
  const payload = map || {};
  setLS(LS_KEYS.COMPETITION_SCHEDULES, payload);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'competition_schedules'),
        { items: payload, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving competition schedules:', e);
    }
  }
  return payload;
};

// Atomic per-key merge for scoring workflows (Upgrade Item 4)
export const saveSingleScoringWorkflow = async (wfKey, wfData) => {
  if (!wfKey) return wfData;
  const current = getLS(LS_KEYS.SCORING_WORKFLOWS, {});
  const updated = { ...current, [wfKey]: wfData };
  setLS(LS_KEYS.SCORING_WORKFLOWS, updated);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'scoring_workflows'),
        { items: { [wfKey]: wfData }, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving single scoring workflow:', e);
      throw e;
    }
  }
  return wfData;
};

// Real-time subscription to scoring_workflows (Upgrade Item 7)
export const subscribeScoringWorkflows = (onUpdate) => {
  if (isMockFirebase || !db || typeof onUpdate !== 'function') return () => {};
  try {
    return onSnapshot(
      doc(db, 'settings', 'scoring_workflows'),
      (snap) => {
        const items = snap.exists() ? (snap.data()?.items || {}) : {};
        setLS(LS_KEYS.SCORING_WORKFLOWS, items);
        onUpdate(items);
      },
      (err) => console.warn('Firestore onSnapshot scoring_workflows error:', err)
    );
  } catch (e) {
    return () => {};
  }
};

// Scoped real-time subscription to a single competition's results (Upgrade Item 7)
export const subscribeCompetitionResults = (stage = 'district', competitionId = '', network = '', onUpdate) => {
  if (isMockFirebase || !db || !competitionId || typeof onUpdate !== 'function') return () => {};
  try {
    const colName = stage === 'network' ? 'networkResults' : 'results';
    const constraints = [where('competitionId', '==', String(competitionId))];
    if (stage === 'network' && network) {
      constraints.push(where('network', '==', String(network)));
    }
    const qRef = query(collection(db, colName), ...constraints);
    return onSnapshot(
      qRef,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
        onUpdate(list);
      },
      (err) => console.warn(`Firestore onSnapshot ${colName} error:`, err)
    );
  } catch (e) {
    return () => {};
  }
};

// Per-document upsert/remove for change requests (owner-scoped Firestore rules)
export const upsertChangeRequest = async (reqItem) => {
  if (!reqItem?.id) return getLS(LS_KEYS.CHANGE_REQUESTS, []);
  const localCurrent = getLS(LS_KEYS.CHANGE_REQUESTS, []);
  const localExists = localCurrent.some((r) => r.id === reqItem.id);
  const localNext = localExists
    ? localCurrent.map((r) => (r.id === reqItem.id ? { ...r, ...reqItem } : r))
    : [reqItem, ...localCurrent];

  if (isMockFirebase || !db) {
    setLS(LS_KEYS.CHANGE_REQUESTS, localNext);
    return localNext;
  }
  try {
    await setDoc(
      doc(db, 'changeRequests', String(reqItem.id)),
      { ...reqItem, id: String(reqItem.id), updatedAt: serverTimestamp() },
      { merge: true }
    );
    setLS(LS_KEYS.CHANGE_REQUESTS, localNext);
    return localNext;
  } catch (e) {
    console.error('Firestore error upserting change request:', e);
    throw e;
  }
};

export const removeChangeRequest = async (reqId) => {
  const localCurrent = getLS(LS_KEYS.CHANGE_REQUESTS, []);
  const localNext = localCurrent.filter((r) => r.id !== reqId);

  if (isMockFirebase || !db) {
    setLS(LS_KEYS.CHANGE_REQUESTS, localNext);
    return localNext;
  }
  let docErr = null;
  try {
    await deleteDoc(doc(db, 'changeRequests', String(reqId)));
  } catch (e) {
    docErr = e; // e.g. item only exists in the legacy array
  }
  // Cleanup of the legacy settings/change_requests array (staff only)
  let removedLegacy = false;
  try {
    const legacyRef = doc(db, 'settings', 'change_requests');
    removedLegacy = await runTransaction(db, async (tx) => {
      const snap = await tx.get(legacyRef);
      const list = snap.exists() && Array.isArray(snap.data()?.items) ? snap.data().items : [];
      if (!list.some((r) => r.id === reqId)) return false;
      tx.set(legacyRef, { items: list.filter((r) => r.id !== reqId), updatedAt: serverTimestamp() }, { merge: true });
      return true;
    });
  } catch {}
  if (docErr && !removedLegacy) {
    console.error('Firestore error removing change request:', docErr);
    throw docErr;
  }
  setLS(LS_KEYS.CHANGE_REQUESTS, localNext);
  return localNext;
};

// Atomic partial merge for competition_schedules (Upgrade Item 4)
export const mergeCompetitionSchedules = async (partialMap = {}) => {
  const current = getLS(LS_KEYS.COMPETITION_SCHEDULES, {});
  const updated = { ...current, ...partialMap };
  setLS(LS_KEYS.COMPETITION_SCHEDULES, updated);
  if (!isMockFirebase && db) {
    try {
      const { items, byNetwork } = partitionCompetitionSchedulePatch(partialMap);
      const firestorePayload = { updatedAt: serverTimestamp() };
      if (Object.keys(items).length > 0) firestorePayload.items = items;
      if (Object.keys(byNetwork).length > 0) firestorePayload.byNetwork = byNetwork;
      await setDoc(
        doc(db, 'settings', 'competition_schedules'),
        firestorePayload,
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error merging competition schedules:', e);
      throw e;
    }
  }
  return updated;
};

// ─── NETWORK CERT TEMPLATES (legacy per-network cert template settings) ───
export const getNetworkCertTemplates = async (scope = {}) => {
  const cached = getLS(LS_KEYS.NETWORK_CERT_TEMPLATES, {});
  if (isMockFirebase || !db) {
    return scope?.network && cached[scope.network]
      ? { [scope.network]: cached[scope.network] }
      : cached;
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'network_cert_templates'));
    const items = snap.exists() ? (snap.data()?.items || {}) : {};
    setLS(LS_KEYS.NETWORK_CERT_TEMPLATES, items);
    return scope?.network && items[scope.network]
      ? { [scope.network]: items[scope.network] }
      : items;
  } catch (e) {
    return cached;
  }
};

export const saveNetworkCertTemplate = async (networkName, templateData) => {
  if (!networkName) return templateData;
  const cached = getLS(LS_KEYS.NETWORK_CERT_TEMPLATES, {});
  const saved = { ...templateData, updatedAtIso: new Date().toISOString() };
  setLS(LS_KEYS.NETWORK_CERT_TEMPLATES, { ...cached, [networkName]: saved });
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'network_cert_templates'),
        { items: { [networkName]: saved }, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving network cert template:', e);
      throw e;
    }
  }
  return saved;
};

export const resetNetworkCertTemplate = async (networkName) => {
  if (!networkName) return true;
  const cached = getLS(LS_KEYS.NETWORK_CERT_TEMPLATES, {});
  const next = { ...cached };
  delete next[networkName];
  setLS(LS_KEYS.NETWORK_CERT_TEMPLATES, next);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'network_cert_templates'),
        { items: next, updatedAt: serverTimestamp() },
        { merge: false }
      );
    } catch (e) {
      console.error('Firestore error resetting network cert template:', e);
      throw e;
    }
  }
  return true;
};

// ─── CERTIFICATE TEMPLATES V2 (certTemplates collection) ───
export const getCertTemplates = async () => {
  const cached = getLS(LS_KEYS.CERT_TEMPLATES, {});
  if (isMockFirebase || !db) return cached;
  try {
    const snap = await getDocs(collection(db, 'certTemplates'));
    const map = {};
    snap.docs.forEach((d) => {
      map[d.id] = { id: d.id, ...(d.data() || {}) };
    });
    setLS(LS_KEYS.CERT_TEMPLATES, map);
    return map;
  } catch (e) {
    return cached;
  }
};

export const saveCertTemplate = async (templateKey, data) => {
  if (!templateKey) return data;
  const cached = getLS(LS_KEYS.CERT_TEMPLATES, {});
  const saved = { ...data, id: templateKey, updatedAtIso: new Date().toISOString() };
  setLS(LS_KEYS.CERT_TEMPLATES, { ...cached, [templateKey]: saved });
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'certTemplates', String(templateKey)),
        { ...saved, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving certTemplate:', e);
      throw e;
    }
  }
  return saved;
};

// ─── ISSUED CERTIFICATES (issuedCertificates collection) ───
export const getIssuedCertificates = async (scope = {}) => {
  const cached = getLS(LS_KEYS.ISSUED_CERTIFICATES, []);
  if (isMockFirebase || !db) {
    return scope?.network ? cached.filter((c) => c.network === scope.network) : cached;
  }
  try {
    const qRef = scope?.network
      ? query(collection(db, 'issuedCertificates'), where('network', '==', scope.network))
      : collection(db, 'issuedCertificates');
    const snap = await getDocs(qRef);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
    if (!scope?.network) setLS(LS_KEYS.ISSUED_CERTIFICATES, list);
    return list;
  } catch (e) {
    return scope?.network ? cached.filter((c) => c.network === scope.network) : cached;
  }
};

export const getIssuedCertificateByCode = async (code = '') => {
  const target = String(code || '').trim();
  if (!target) return null;
  const cached = getLS(LS_KEYS.ISSUED_CERTIFICATES, []);
  const findLocal = () =>
    cached.find(
      (c) =>
        String(c.verifyCode || '').trim() === target ||
        String(c.certNumber || '').trim() === target ||
        String(c.id || '').trim() === target
    ) || null;

  if (isMockFirebase || !db) return findLocal();
  try {
    const byVerify = await getDocs(
      query(collection(db, 'issuedCertificates'), where('verifyCode', '==', target))
    );
    if (!byVerify.empty) {
      return { id: byVerify.docs[0].id, ...(byVerify.docs[0].data() || {}) };
    }
    const byNum = await getDocs(
      query(collection(db, 'issuedCertificates'), where('certNumber', '==', target))
    );
    if (!byNum.empty) {
      return { id: byNum.docs[0].id, ...(byNum.docs[0].data() || {}) };
    }
    const direct = await getDoc(doc(db, 'issuedCertificates', target));
    if (direct.exists()) {
      return { id: direct.id, ...(direct.data() || {}) };
    }
    return findLocal();
  } catch (e) {
    return findLocal();
  }
};

export const issueCertificateRecord = async (data) => {
  const cached = getLS(LS_KEYS.ISSUED_CERTIFICATES, []);
  const id = data.id || `cert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const record = {
    issuedAt: new Date().toISOString(),
    downloaded: false,
    ...data,
    id,
  };
  const updated = [record, ...cached.filter((c) => c.id !== id)];
  setLS(LS_KEYS.ISSUED_CERTIFICATES, updated);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'issuedCertificates', String(id)),
        { ...record, createdAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error issuing certificate:', e);
      throw e;
    }
  }
  return record;
};

export const deleteIssuedCertificate = async (certId) => {
  const cached = getLS(LS_KEYS.ISSUED_CERTIFICATES, []);
  setLS(LS_KEYS.ISSUED_CERTIFICATES, cached.filter((c) => c.id !== certId));
  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'issuedCertificates', String(certId)));
    } catch (e) {
      console.error('Firestore error deleting issued certificate:', e);
      throw e;
    }
  }
  return true;
};

export const markIssuedCertificateDownloaded = async (certId) => {
  const nowIso = new Date().toISOString();
  const cached = getLS(LS_KEYS.ISSUED_CERTIFICATES, []);
  setLS(
    LS_KEYS.ISSUED_CERTIFICATES,
    cached.map((c) => (c.id === certId ? { ...c, downloaded: true, downloadedAt: nowIso } : c))
  );
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'issuedCertificates', String(certId)),
        { downloaded: true, downloadedAt: nowIso },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error updating download status:', e);
    }
  }
  return true;
};

// ─── CERT STAFF ROSTER (certStaffRoster collection) ───
export const getCertStaffRoster = async (scope = {}) => {
  const cached = getLS(LS_KEYS.CERT_STAFF_ROSTER, []);
  if (isMockFirebase || !db) {
    return scope?.network ? cached.filter((s) => s.network === scope.network) : cached;
  }
  try {
    const qRef = scope?.network
      ? query(collection(db, 'certStaffRoster'), where('network', '==', scope.network))
      : collection(db, 'certStaffRoster');
    const snap = await getDocs(qRef);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
    if (!scope?.network) setLS(LS_KEYS.CERT_STAFF_ROSTER, list);
    return list;
  } catch (e) {
    return scope?.network ? cached.filter((s) => s.network === scope.network) : cached;
  }
};

export const addCertStaffMember = async (data) => {
  const cached = getLS(LS_KEYS.CERT_STAFF_ROSTER, []);
  const id = data.id || `cstaff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newItem = {
    createdAtIso: new Date().toISOString(),
    ...data,
    id,
  };
  const updated = [newItem, ...cached.filter((s) => s.id !== id)];
  setLS(LS_KEYS.CERT_STAFF_ROSTER, updated);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'certStaffRoster', String(id)),
        { ...newItem, createdAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error adding certStaffMember:', e);
      throw e;
    }
  }
  return newItem;
};

export const deleteCertStaffMember = async (id) => {
  const cached = getLS(LS_KEYS.CERT_STAFF_ROSTER, []);
  const updated = cached.filter((s) => s.id !== id);
  setLS(LS_KEYS.CERT_STAFF_ROSTER, updated);
  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'certStaffRoster', String(id)));
    } catch (e) {
      console.error('Firestore error deleting certStaffMember:', e);
      throw e;
    }
  }
  return true;
};

// ==========================================
// PUBLISHED RESULTS (Public-safe projection — Upgrade Item 5)
// Only officially published competitions exist here so draft scores never leak to browsers.
// ==========================================

export const buildPublishedResultDocId = (stage = 'district', resultId = '') =>
  `${stage === 'network' ? 'network' : 'district'}__${String(resultId || '')}`;

export const getPublishedResults = async (scope = {}) => {
  const filterByScope = (list) => {
    if (!Array.isArray(list)) return [];
    if (scope?.stage && scope?.network) {
      return list.filter((r) => r.publishedStage === scope.stage && r.network === scope.network);
    }
    if (scope?.stage) {
      return list.filter((r) => r.publishedStage === scope.stage);
    }
    return list;
  };

  if (isMockFirebase || !db) {
    return filterByScope(getLS(LS_KEYS.PUBLISHED_RESULTS, []));
  }
  try {
    const snap = await getDocs(collection(db, 'publishedResults'));
    const list = snap.docs.map((d) => {
      const data = d.data() || {};
      return {
        ...data,
        id: data.sourceResultId || d.id,
        publishedDocId: d.id,
        publishedStage: data.publishedStage || (d.id.startsWith('network__') ? 'network' : 'district'),
      };
    });
    setLS(LS_KEYS.PUBLISHED_RESULTS, list);
    return filterByScope(list);
  } catch (e) {
    console.warn('Firestore error reading publishedResults:', e);
    return filterByScope(getLS(LS_KEYS.PUBLISHED_RESULTS, []));
  }
};

export const syncPublishedResultsForCompetition = async (
  stage = 'district',
  competitionId = '',
  network = '',
  resultsList = []
) => {
  const normStage = stage === 'network' ? 'network' : 'district';
  const netScope = normStage === 'network' ? String(network || '') : '';
  const matching = (resultsList || []).filter((r) => {
    if (!r || String(r.competitionId || '') !== String(competitionId || '')) return false;
    if (normStage === 'network') {
      return String(r.network || '') === netScope;
    }
    return true;
  });

  const cached = getLS(LS_KEYS.PUBLISHED_RESULTS, []);
  const kept = cached.filter((item) => {
    const sameStage = (item.publishedStage || 'district') === normStage;
    const sameComp = String(item.competitionId || '') === String(competitionId || '');
    const sameNet = normStage !== 'network' || String(item.network || '') === netScope;
    return !(sameStage && sameComp && sameNet);
  });
  const nextDocs = matching.map((r) => ({
    ...r,
    sourceResultId: r.id,
    publishedDocId: buildPublishedResultDocId(normStage, r.id),
    publishedStage: normStage,
    publishedAtIso: new Date().toISOString(),
  }));
  setLS(LS_KEYS.PUBLISHED_RESULTS, [...kept, ...nextDocs]);

  if (isMockFirebase || !db) return nextDocs.length;

  try {
    const constraints = [
      where('publishedStage', '==', normStage),
      where('competitionId', '==', String(competitionId || '')),
    ];
    if (normStage === 'network') {
      constraints.push(where('network', '==', netScope));
    }
    const existingSnap = await getDocs(query(collection(db, 'publishedResults'), ...constraints));
    const nextIds = new Set(nextDocs.map((d) => d.publishedDocId));

    const batch = writeBatch(db);
    existingSnap.docs.forEach((d) => {
      if (!nextIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });
    nextDocs.forEach((item) => {
      const { publishedDocId, ...payload } = item;
      batch.set(
        doc(db, 'publishedResults', publishedDocId),
        { ...payload, publishedAt: serverTimestamp() },
        { merge: true }
      );
    });
    await batch.commit();
    return nextDocs.length;
  } catch (e) {
    console.error('Firestore error syncing publishedResults:', e);
    throw e;
  }
};

export const unpublishResultsForCompetition = async (
  stage = 'district',
  competitionId = '',
  network = ''
) => {
  const normStage = stage === 'network' ? 'network' : 'district';
  const netScope = normStage === 'network' ? String(network || '') : '';

  const cached = getLS(LS_KEYS.PUBLISHED_RESULTS, []);
  const kept = cached.filter((item) => {
    const sameStage = (item.publishedStage || 'district') === normStage;
    const sameComp = String(item.competitionId || '') === String(competitionId || '');
    const sameNet = normStage !== 'network' || String(item.network || '') === netScope;
    return !(sameStage && sameComp && sameNet);
  });
  setLS(LS_KEYS.PUBLISHED_RESULTS, kept);

  if (isMockFirebase || !db) return true;

  try {
    const constraints = [
      where('publishedStage', '==', normStage),
      where('competitionId', '==', String(competitionId || '')),
    ];
    if (normStage === 'network') {
      constraints.push(where('network', '==', netScope));
    }
    const existingSnap = await getDocs(query(collection(db, 'publishedResults'), ...constraints));
    if (!existingSnap.empty) {
      const batch = writeBatch(db);
      existingSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    return true;
  } catch (e) {
    console.error('Firestore error unpublishing publishedResults:', e);
    throw e;
  }
};

// ─── FULL DATABASE JSON BACKUP (Super Admin) ─────────────────────────────────
export const serializeFirestoreValue = (value) => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    try {
      return value.toDate().toISOString();
    } catch {
      return String(value);
    }
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => serializeFirestoreValue(item));
  if (typeof value === 'object') {
    const out = {};
    Object.entries(value).forEach(([k, v]) => {
      if (typeof v !== 'function') out[k] = serializeFirestoreValue(v);
    });
    return out;
  }
  return value;
};

const BACKUP_SETTINGS_DOCS = [
  'config',
  'scoring_workflows',
  'competition_schedules',
  'network_cert_templates',
];

const BACKUP_COLLECTIONS = [
  'schools',
  'competitions',
  'networkGroups',
  'users',
  'committees',
  'networkRegistrations',
  'networkResults',
  'participants',
  'results',
  'publishedResults',
  'changeRequests',
  'certTemplates',
  'issuedCertificates',
  'certStaffRoster',
];

export const exportFullDatabaseBackup = async () => {
  const data = { settings: {} };
  const counts = {};

  if (isMockFirebase || !db) {
    data.settings.config = serializeFirestoreValue(getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS));
    const localMap = {
      schools: LS_KEYS.SCHOOLS,
      competitions: LS_KEYS.COMPETITIONS,
      committees: LS_KEYS.COMMITTEES,
      networkRegistrations: LS_KEYS.NETWORK_REGISTRATIONS,
      networkResults: LS_KEYS.NETWORK_RESULTS,
      participants: LS_KEYS.PARTICIPANTS,
      results: LS_KEYS.RESULTS,
      publishedResults: LS_KEYS.PUBLISHED_RESULTS,
      users: LS_KEYS.USERS,
    };
    BACKUP_COLLECTIONS.forEach((colName) => {
      const items = localMap[colName] ? getLS(localMap[colName], []) : [];
      data[colName] = serializeFirestoreValue(Array.isArray(items) ? items : []);
      counts[colName] = data[colName].length;
    });
  } else {
    const [settingsSnaps, collectionSnaps] = await Promise.all([
      Promise.all(
        BACKUP_SETTINGS_DOCS.map((docId) =>
          getDoc(doc(db, 'settings', docId))
            .then((snap) => ({ docId, snap }))
            .catch(() => ({ docId, snap: null }))
        )
      ),
      Promise.all(
        BACKUP_COLLECTIONS.map((colName) =>
          getDocs(collection(db, colName))
            .then((snap) => ({ colName, snap }))
            .catch(() => ({ colName, snap: null }))
        )
      ),
    ]);

    settingsSnaps.forEach(({ docId, snap }) => {
      if (snap?.exists()) {
        const raw = serializeFirestoreValue(snap.data());
        if (docId === 'config' && raw?.driveStorage && typeof raw.driveStorage === 'object') {
          delete raw.driveStorage.uploadToken;
        }
        data.settings[docId] = raw;
      }
    });
    counts.settings = Object.keys(data.settings).length;

    collectionSnaps.forEach(({ colName, snap }) => {
      const docs = snap
        ? snap.docs.map((d) => ({ id: d.id, ...serializeFirestoreValue(d.data()) }))
        : [];
      data[colName] = docs;
      counts[colName] = docs.length;
    });
  }

  const totalDocuments = Object.values(counts).reduce((sum, n) => sum + Number(n || 0), 0);
  return {
    schemaVersion: 'silapa-backup-v1',
    exportedAt: new Date().toISOString(),
    projectId: 'silapa',
    note: 'Excludes settings/drive_secrets (uploadToken) for security.',
    totalDocuments,
    counts,
    data,
  };
};

// ─── SAFE TEST-DATA RESET (Super Admin) ──────────────────────────────────────
// Strictly wipes only operational/test records while preserving master data,
// user accounts, authProfiles, certificate templates, About team, and Drive config.
export const TEST_DATA_RESET_COLLECTIONS = [
  'networkRegistrations',
  'networkResults',
  'participants',
  'results',
  'publishedResults',
  'changeRequests',
  'issuedCertificates',
];

export const PRESERVED_MASTER_COLLECTIONS = [
  'schools',
  'competitions',
  'networkGroups',
  'users',
  'certTemplates',
  'certStaffRoster',
];

const deleteCollectionInBatches = async (colName, batchSize = 400) => {
  const snap = await getDocs(collection(db, colName));
  if (snap.empty) return 0;
  let deleted = 0;
  for (let i = 0; i < snap.docs.length; i += batchSize) {
    const slice = snap.docs.slice(i, i + batchSize);
    const batch = writeBatch(db);
    slice.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deleted += slice.length;
  }
  return deleted;
};

export const clearTestCompetitionData = async ({
  includeCommittees = false,
  resetNetworksToWait = true,
  currentSettings = null,
} = {}) => {
  const targetCollections = includeCommittees
    ? [...TEST_DATA_RESET_COLLECTIONS, 'committees']
    : [...TEST_DATA_RESET_COLLECTIONS];

  const deletedCounts = {};
  let resetNetworksCount = 0;

  if (isMockFirebase || !db) {
    const lsMap = {
      networkRegistrations: LS_KEYS.NETWORK_REGISTRATIONS,
      networkResults: LS_KEYS.NETWORK_RESULTS,
      participants: LS_KEYS.PARTICIPANTS,
      results: LS_KEYS.RESULTS,
      publishedResults: LS_KEYS.PUBLISHED_RESULTS,
      committees: LS_KEYS.COMMITTEES,
    };
    targetCollections.forEach((colName) => {
      const key = lsMap[colName];
      const existing = key ? getLS(key, []) : [];
      deletedCounts[colName] = Array.isArray(existing) ? existing.length : 0;
      if (key) setLS(key, []);
    });
  } else {
    for (const colName of targetCollections) {
      deletedCounts[colName] = await deleteCollectionInBatches(colName);
    }

    await Promise.all([
      setDoc(doc(db, 'settings', 'scoring_workflows'), { items: {}, updatedAt: serverTimestamp() }, { merge: false }),
      setDoc(doc(db, 'settings', 'competition_schedules'), { items: {}, byNetwork: {}, updatedAt: serverTimestamp() }, { merge: false }),
    ]);

    setLS(LS_KEYS.NETWORK_REGISTRATIONS, []);
    setLS(LS_KEYS.NETWORK_RESULTS, []);
    setLS(LS_KEYS.PARTICIPANTS, []);
    setLS(LS_KEYS.RESULTS, []);
    setLS(LS_KEYS.PUBLISHED_RESULTS, []);
    if (includeCommittees) setLS(LS_KEYS.COMMITTEES, []);
  }

  if (resetNetworksToWait) {
    const baseSettings = currentSettings || getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
    const existingSchedules = baseSettings?.networkSchedules || {};
    const nextSchedules = {};
    const nowIso = new Date().toISOString();
    Object.entries(existingSchedules).forEach(([netName, cfg]) => {
      if (cfg && typeof cfg === 'object') {
        if (cfg.isCompetitionOpen) resetNetworksCount += 1;
        nextSchedules[netName] = {
          ...cfg,
          isCompetitionOpen: false,
          allowRegistration: false,
          allowEditParticipants: false,
          stageStatus: '',
          updatedAt: nowIso,
        };
      }
    });
    if (Object.keys(nextSchedules).length > 0) {
      await saveSettings({ networkSchedules: nextSchedules }, baseSettings);
    }
  }

  const totalDeleted = Object.values(deletedCounts).reduce((sum, n) => sum + Number(n || 0), 0);
  return {
    deletedCounts,
    totalDeleted,
    resetNetworksCount,
  };
};

// ─── PER-NETWORK SAFE TEST-DATA RESET (Super Admin) ──────────────────────────
export const filterNetworkScopedKeys = (itemsMap = {}, networkName = '') => {
  const cleanNet = String(networkName || '').trim();
  if (!cleanNet || !itemsMap || typeof itemsMap !== 'object') return [];
  const prefix = `network__${cleanNet}__`;
  return Object.keys(itemsMap).filter((k) => k.startsWith(prefix));
};

const deleteNetworkDocsInBatches = async (colName, networkName, batchSize = 400) => {
  const snap = await getDocs(
    query(collection(db, colName), where('network', '==', networkName))
  );
  if (snap.empty) return 0;
  let deleted = 0;
  for (let i = 0; i < snap.docs.length; i += batchSize) {
    const slice = snap.docs.slice(i, i + batchSize);
    const batch = writeBatch(db);
    slice.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deleted += slice.length;
  }
  return deleted;
};

const removeScopedKeysFromSettingsDoc = async (docId, networkName) => {
  const ref = doc(db, 'settings', docId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return 0;
  const data = snap.data() || {};
  const items = data.items || {};
  const matchedKeys = filterNetworkScopedKeys(items, networkName);
  const netBucket = data.byNetwork?.[networkName];
  const hasNetBucket = netBucket && typeof netBucket === 'object';
  const bucketKeyCount = hasNetBucket ? Object.keys(netBucket).length : 0;

  if (matchedKeys.length === 0 && !hasNetBucket) return 0;

  const patch = { updatedAt: serverTimestamp() };
  if (matchedKeys.length > 0) {
    const itemDeletes = {};
    matchedKeys.forEach((k) => {
      itemDeletes[k] = deleteField();
    });
    patch.items = itemDeletes;
  }
  if (hasNetBucket) {
    patch.byNetwork = { [networkName]: deleteField() };
  }
  await setDoc(ref, patch, { merge: true });
  return matchedKeys.length + bucketKeyCount;
};

export const clearNetworkTestData = async (
  networkName,
  { resetSchedule = true, currentSettings = null } = {}
) => {
  const cleanNet = String(networkName || '').trim();
  if (!cleanNet) {
    throw new Error('กรุณาระบุชื่อกลุ่มเครือข่ายที่ต้องการล้างข้อมูลทดสอบ');
  }

  const deletedCounts = {};
  let removedWorkflowKeys = 0;
  let removedScheduleKeys = 0;

  const lsMap = {
    networkRegistrations: LS_KEYS.NETWORK_REGISTRATIONS,
    networkResults: LS_KEYS.NETWORK_RESULTS,
    participants: LS_KEYS.PARTICIPANTS,
    results: LS_KEYS.RESULTS,
    publishedResults: LS_KEYS.PUBLISHED_RESULTS,
  };

  if (isMockFirebase || !db) {
    TEST_DATA_RESET_COLLECTIONS.forEach((colName) => {
      const key = lsMap[colName];
      if (!key) {
        deletedCounts[colName] = 0;
        return;
      }
      const existing = getLS(key, []);
      if (!Array.isArray(existing)) {
        deletedCounts[colName] = 0;
        return;
      }
      const kept = existing.filter((item) => String(item?.network || '').trim() !== cleanNet);
      deletedCounts[colName] = existing.length - kept.length;
      setLS(key, kept);
    });
  } else {
    for (const colName of TEST_DATA_RESET_COLLECTIONS) {
      deletedCounts[colName] = await deleteNetworkDocsInBatches(colName, cleanNet);
    }

    const [wfRemoved, schedRemoved] = await Promise.all([
      removeScopedKeysFromSettingsDoc('scoring_workflows', cleanNet),
      removeScopedKeysFromSettingsDoc('competition_schedules', cleanNet),
    ]);
    removedWorkflowKeys = wfRemoved;
    removedScheduleKeys = schedRemoved;

    Object.values(lsMap).forEach((lsKey) => {
      const existing = getLS(lsKey, []);
      if (Array.isArray(existing)) {
        setLS(
          lsKey,
          existing.filter((item) => String(item?.network || '').trim() !== cleanNet)
        );
      }
    });
  }

  if (resetSchedule) {
    await saveNetworkScheduleEntry(cleanNet, null, currentSettings || null);
  }

  const totalDeleted = Object.values(deletedCounts).reduce((sum, n) => sum + Number(n || 0), 0);
  return {
    networkName: cleanNet,
    deletedCounts,
    removedWorkflowKeys,
    removedScheduleKeys,
    totalDeleted,
  };
};

// ─── PROTECTED ADMIN CREDENTIALS VAULT (District/Super Admin only, NEVER cached in localStorage) ───
export const getAdminCredentialsVault = async () => {
  if (isMockFirebase || !db) return {};
  try {
    const snap = await getDoc(doc(db, 'settings', 'admin_credentials'));
    return snap.exists() ? (snap.data()?.items || {}) : {};
  } catch (e) {
    console.warn('Firestore warning reading admin_credentials vault:', e?.code || e);
    return {};
  }
};

export const saveAdminCredentialEntries = async (entriesMap = {}) => {
  const keys = Object.keys(entriesMap || {});
  if (keys.length === 0) return {};
  if (isMockFirebase || !db) return entriesMap;
  await setDoc(
    doc(db, 'settings', 'admin_credentials'),
    { items: entriesMap, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return entriesMap;
};

export const deleteAdminCredentialEntry = async (uid) => {
  if (!uid || isMockFirebase || !db) return;
  await setDoc(
    doc(db, 'settings', 'admin_credentials'),
    { items: { [String(uid)]: deleteField() }, updatedAt: serverTimestamp() },
    { merge: true }
  );
};

