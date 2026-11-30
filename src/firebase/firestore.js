import {
  collection, doc, getDoc, getDocs, addDoc, setDoc,
  updateDoc, deleteDoc, writeBatch, query, where, orderBy, onSnapshot, serverTimestamp
} from 'firebase/firestore';
import { db, isMockFirebase } from './config';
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
};

export const computeAwardLevel = (score, attendanceStatus = 'competed') => {
  if (attendanceStatus === 'absent') return 'ไม่มาแข่ง';
  if (attendanceStatus === 'disqualified') return 'ถูกตัดสิทธิ์';
  if (score === null || score === undefined || score === '') return '';
  const num = Number(score);
  if (isNaN(num)) return 'เข้าร่วม';
  if (num >= 80) return 'เหรียญทอง';
  if (num >= 70) return 'เหรียญเงิน';
  if (num >= 60) return 'เหรียญทองแดง';
  return 'เข้าร่วม';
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

export const saveSettings = async (data) => {
  const current = getLS(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
  const merged = { ...DEFAULT_SETTINGS, ...current, ...data };
  setLS(LS_KEYS.SETTINGS, merged);
  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'settings', 'config'), { ...merged, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) {
      console.warn("Firestore error saving settings:", e);
    }
  }
  return merged;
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
  const current = getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  const newItem = {
    id: data.id || `part-${Date.now()}`,
    status: 'approved',
    registeredAt: new Date().toISOString(),
    ...data
  };
  const updated = [newItem, ...current.filter(p => p.id !== newItem.id)];
  setLS(LS_KEYS.PARTICIPANTS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'participants', String(newItem.id)),
        { ...newItem, registeredAt: newItem.registeredAt || serverTimestamp() },
        { merge: true }
      );
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateParticipant = async (id, data) => {
  const current = getLS(LS_KEYS.PARTICIPANTS, INITIAL_PARTICIPANTS);
  const updated = current.map(p => p.id === id ? { ...p, ...data } : p);
  setLS(LS_KEYS.PARTICIPANTS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'participants', String(id)), data, { merge: true });
    } catch (e) { console.error(e); }
  }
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
    } catch (e) { console.error(e); }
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
  const current = getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  const newItem = {
    id: data.id || `netreg-${Date.now()}`,
    status: 'pending',
    registeredAt: new Date().toISOString(),
    approvedAt: null,
    ...data,
  };
  const updated = [newItem, ...current.filter(r => r.id !== newItem.id)];
  setLS(LS_KEYS.NETWORK_REGISTRATIONS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'networkRegistrations', String(newItem.id)), { ...newItem, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
  return newItem;
};

export const updateNetworkRegistration = async (id, data) => {
  const current = getLS(LS_KEYS.NETWORK_REGISTRATIONS, INITIAL_NETWORK_REGISTRATIONS);
  const updated = current.map(r => r.id === id ? { ...r, ...data } : r);
  setLS(LS_KEYS.NETWORK_REGISTRATIONS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(doc(db, 'networkRegistrations', String(id)), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) { console.error(e); }
  }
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
    } catch (e) { console.error(e); }
  }
  return true;
};

// ─── USERS & ADMINS MANAGEMENT (จัดการบัญชีแอดมินและผู้ใช้งานทุกสิทธิ์) ───
export const getUsers = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.USERS, []);
  }
  try {
    const snap = await getDocs(collection(db, 'users'));
    if (snap.empty) {
      return getLS(LS_KEYS.USERS, []);
    }
    const list = snap.docs.map(d => ({ ...d.data(), uid: d.data().uid || d.id }));
    setLS(LS_KEYS.USERS, list);
    return list;
  } catch (e) {
    console.warn('Firestore error reading users:', e);
    return getLS(LS_KEYS.USERS, []);
  }
};

export const saveUser = async (userObj) => {
  if (!userObj?.uid) return userObj;
  const current = getLS(LS_KEYS.USERS, []);
  const exists = current.some(u => u.uid === userObj.uid);
  const updated = exists
    ? current.map(u => u.uid === userObj.uid ? { ...u, ...userObj } : u)
    : [...current, userObj];
  setLS(LS_KEYS.USERS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'users', String(userObj.uid)),
        { ...userObj, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error saving user:', e);
    }
  }
  return userObj;
};

export const updateUserDoc = async (uid, data) => {
  const current = getLS(LS_KEYS.USERS, []);
  const updated = current.map(u => u.uid === uid ? { ...u, ...data } : u);
  setLS(LS_KEYS.USERS, updated);

  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'users', String(uid)),
        { ...data, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (e) {
      console.error('Firestore error updating user:', e);
    }
  }
  return true;
};

export const deleteUserDoc = async (uid) => {
  const current = getLS(LS_KEYS.USERS, []);
  const updated = current.filter(u => u.uid !== uid);
  setLS(LS_KEYS.USERS, updated);

  if (!isMockFirebase && db) {
    try {
      await deleteDoc(doc(db, 'users', String(uid)));
    } catch (e) {
      console.error('Firestore error deleting user:', e);
    }
  }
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
export const getChangeRequests = async () => {
  if (isMockFirebase || !db) {
    return getLS(LS_KEYS.CHANGE_REQUESTS, []);
  }
  try {
    const snap = await getDoc(doc(db, 'settings', 'change_requests'));
    const items = snap.exists() ? (snap.data()?.items || []) : [];
    setLS(LS_KEYS.CHANGE_REQUESTS, items);
    return Array.isArray(items) ? items : [];
  } catch (e) {
    return getLS(LS_KEYS.CHANGE_REQUESTS, []);
  }
};

export const saveChangeRequests = async (list) => {
  const payload = Array.isArray(list) ? list : [];
  setLS(LS_KEYS.CHANGE_REQUESTS, payload);
  if (!isMockFirebase && db) {
    try {
      await setDoc(
        doc(db, 'settings', 'change_requests'),
        { items: payload, updatedAt: serverTimestamp() },
        { merge: true }
      );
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
    const items = snap.exists() ? (snap.data()?.items || {}) : {};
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

