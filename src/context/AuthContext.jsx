import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { SCHOOLS_LIST } from '../data/schoolsData.js';
import { auth, googleProvider, isMockFirebase } from '../firebase/config';
import * as firestoreService from '../firebase/firestore';
import {
  toCanonicalAuthEmail,
  hashPasswordSha256,
  verifyPasswordHash,
  provisionFirebaseAuthUser,
  provisionRotatedFirebaseAuthUser,
  signUpSchoolApplicant,
  verifyGoogleAccountForLinking,
  signInFirebaseWithPassword,
  syncAuthProfile,
  ensureActiveFirebaseSession,
} from '../firebase/authService';
import { validateAccountLoginPortalRole } from '../utils/networkHubUtils';

const AuthContext = createContext(null);

// ===============================================================
// MULTI-ROLE DEFINITIONS
// ===============================================================
export const ROLES = {
  SCORER:         'scorer',          // เจ้าหน้าที่กรอกคะแนน (ระดับ 1 แยกงานจากแอดมินโรงเรียน)
  SCHOOL_ADMIN:   'school_admin',    // ระดับ 1: แอดมินโรงเรียน
  NETWORK_ADMIN:  'network_admin',   // ระดับ 2: แอดมินกลุ่มเครือข่าย
  DISTRICT_ADMIN: 'district_admin',  // ระดับ 3: แอดมินเขตพื้นที่การศึกษา
  CENTRAL_ADMIN:  'district_admin',  // Alias for backward compatibility
  SUPER_ADMIN:    'super_admin',     // ระดับ 4: แอดมินสูงสุด (Super Admin)
};

// Role metadata: label, color, icon char, tier
export const ROLE_META = {
  scorer: {
    label:        'เจ้าหน้าที่กรอกคะแนน',
    labelShort:   'กรอกคะแนน',
    tier:         1,
    colorBg:      'bg-purple-50',
    colorBorder:  'border-purple-200',
    colorText:    'text-purple-700',
    colorBadge:   'bg-purple-600',
    icon:         '📝',
    description:  'กรอกคะแนน บันทึกผลการแข่งขัน และตรวจสอบกิจกรรมที่ได้รับมอบหมาย',
  },
  school_admin: {
    label:        'แอดมินโรงเรียน',
    labelShort:   'รร.',
    tier:         1,
    colorBg:      'bg-blue-50',
    colorBorder:  'border-blue-200',
    colorText:    'text-blue-700',
    colorBadge:   'bg-blue-600',
    icon:         '🏫',
    description:  'จัดการข้อมูลการสมัคร ผู้แข่งขัน และเกียรติบัตรของโรงเรียนตนเอง',
  },
  network_admin: {
    label:        'แอดมินกลุ่มเครือข่าย',
    labelShort:   'เครือข่าย',
    tier:         2,
    colorBg:      'bg-emerald-50',
    colorBorder:  'border-emerald-200',
    colorText:    'text-emerald-700',
    colorBadge:   'bg-emerald-600',
    icon:         '🏢',
    description:  'ตรวจสอบอนุมัติ มอบหมายงาน บันทึกผล และโอนตัวแทนระดับกลุ่มเครือข่าย',
  },
  district_admin: {
    label:        'แอดมินเขตพื้นที่',
    labelShort:   'เขตพื้นที่',
    tier:         3,
    colorBg:      'bg-sky-50',
    colorBorder:  'border-sky-200',
    colorText:    'text-sky-700',
    colorBadge:   'bg-sky-600',
    icon:         '🏛️',
    description:  'จัดการแข่งขัน คณะกรรมการ บันทึกผลระดับเขต และออกแบบเกียรติบัตร',
  },
  // Backward compatibility fallback
  central_admin: {
    label:        'แอดมินเขตพื้นที่',
    labelShort:   'เขตพื้นที่',
    tier:         3,
    colorBg:      'bg-sky-50',
    colorBorder:  'border-sky-200',
    colorText:    'text-sky-700',
    colorBadge:   'bg-sky-600',
    icon:         '🏛️',
    description:  'จัดการแข่งขัน คณะกรรมการ บันทึกผลระดับเขต และออกแบบเกียรติบัตร',
  },
  super_admin: {
    label:        'แอดมินสูงสุด',
    labelShort:   'แอดมินสูงสุด',
    tier:         4,
    colorBg:      'bg-amber-50',
    colorBorder:  'border-amber-200',
    colorText:    'text-amber-700',
    colorBadge:   'bg-amber-500',
    icon:         '🛡️',
    description:  'ควบคุมระบบสูงสุด จัดการผู้ใช้งาน กำหนดสิทธิ์ และตั้งค่าระบบแม่ข่าย',
  },
};

const ROLE_PRIORITY = {
  super_admin: 5,
  district_admin: 4,
  central_admin: 4,
  network_admin: 3,
  school_admin: 2,
  scorer: 1,
};

export const normalizeRoleKey = (role) => {
  if (!role) return null;
  if (role === 'central_admin') return ROLES.DISTRICT_ADMIN;
  return ROLE_META[role] ? role : null;
};

export const isGmailAddress = (email) => /@(gmail|googlemail)\.com$/i.test((email || '').trim());

// Scorer appointment quotas (appointed directly by admins; no public self-registration)
export const SCORER_QUOTA = {
  network: 5,  // สูงสุด 5 คนต่อศูนย์เครือข่าย (แต่งตั้งโดยแอดมินเครือข่าย)
  district: 10, // สูงสุด 10 คนระดับเขตพื้นที่ (แต่งตั้งโดยแอดมินเขต / แอดมินสูงสุด)
};

export const countActiveScorers = (users = [], { stage = 'network', network = '', excludeUid = null } = {}) => {
  return (users || []).filter((u) => {
    if (!u || u.uid === excludeUid) return false;
    if (u.status === 'rejected' || u.status === 'suspended') return false;
    const roles = getUserRoles(u);
    if (!roles.includes(ROLES.SCORER)) return false;
    const st = u.assignedStage || 'network';
    if (stage === 'district') {
      return st === 'district' || st === 'both';
    }
    const isNetStage = st === 'network' || st === 'both';
    if (!isNetStage) return false;
    return !network || u.network === network;
  }).length;
};

export const checkScorerQuota = (
  users = [],
  { roles = [], assignedStage = 'network', network = '', status = 'active', excludeUid = null } = {}
) => {
  const normRoles = getUserRoles(roles);
  if (!normRoles.includes(ROLES.SCORER)) return { ok: true };
  if (status === 'rejected' || status === 'suspended') return { ok: true };

  const st = assignedStage || 'network';
  if (st === 'network' || st === 'both') {
    const netCount = countActiveScorers(users, { stage: 'network', network, excludeUid });
    if (netCount >= SCORER_QUOTA.network) {
      return {
        ok: false,
        message: `ครบโควตาเจ้าหน้าที่บันทึกคะแนนระดับเครือข่าย${network ? ` (${network})` : ''} แล้ว (แต่งตั้งได้สูงสุด ${SCORER_QUOTA.network} คนต่อเครือข่าย) กรุณาลบหรือระงับบัญชีเดิมก่อนเพิ่มใหม่`,
      };
    }
  }
  if (st === 'district' || st === 'both') {
    const distCount = countActiveScorers(users, { stage: 'district', excludeUid });
    if (distCount >= SCORER_QUOTA.district) {
      return {
        ok: false,
        message: `ครบโควตาเจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่แล้ว (แต่งตั้งได้สูงสุด ${SCORER_QUOTA.district} คน) กรุณาลบหรือระงับบัญชีเดิมก่อนเพิ่มใหม่`,
      };
    }
  }
  return { ok: true };
};

const scorerScopesOverlap = (stageA, stageB, netA, netB) => {
  const a = stageA || 'network';
  const b = stageB || 'network';
  const aDist = a === 'district' || a === 'both';
  const bDist = b === 'district' || b === 'both';
  if (aDist && bDist) return true;
  const aNet = a === 'network' || a === 'both';
  const bNet = b === 'network' || b === 'both';
  if (aNet && bNet && netA && netB && netA === netB) return true;
  return false;
};

/**
 * Compute groups & specific competitions already claimed by OTHER active scorers
 * within the same stage/network scope (Strict 1:1 exclusive assignment).
 * Suspended or rejected accounts do not hold locks.
 */
export const getClaimedScorerAssignments = (
  users = [],
  { stage = 'network', network = '', excludeUid = null, competitions = [] } = {}
) => {
  const claimedGroups = {};
  const claimedGroupsBySpecific = {};
  const claimedCompetitions = {};

  const compById = new Map();
  const compsByGroup = new Map();
  for (const c of competitions || []) {
    if (!c?.id) continue;
    compById.set(c.id, c);
    if (c.group) {
      if (!compsByGroup.has(c.group)) compsByGroup.set(c.group, []);
      compsByGroup.get(c.group).push(c);
    }
  }

  for (const u of users || []) {
    if (!u || u.uid === excludeUid) continue;
    if (u.status === 'rejected' || u.status === 'suspended') continue;
    if (!getUserRoles(u).includes(ROLES.SCORER)) continue;
    if (!scorerScopesOverlap(u.assignedStage || 'network', stage, u.network || '', network || '')) {
      continue;
    }

    const owner = {
      uid: u.uid,
      displayName: u.displayName || u.loginId || 'เจ้าหน้าที่บันทึกคะแนน',
    };

    const groups = Array.isArray(u.assignedGroups) ? u.assignedGroups : [];
    const compIds = Array.isArray(u.assignedCompetitions) ? u.assignedCompetitions : [];

    for (const g of groups) {
      if (!g) continue;
      if (!claimedGroups[g]) {
        claimedGroups[g] = owner;
      }
      const groupComps = compsByGroup.get(g) || [];
      for (const c of groupComps) {
        if (!claimedCompetitions[c.id]) {
          claimedCompetitions[c.id] = { ...owner, via: 'group', group: g };
        }
      }
    }

    for (const compId of compIds) {
      if (!compId) continue;
      if (!claimedCompetitions[compId]) {
        claimedCompetitions[compId] = { ...owner, via: 'competition' };
      }
      const compObj = compById.get(compId);
      if (compObj?.group) {
        if (!claimedGroupsBySpecific[compObj.group]) {
          claimedGroupsBySpecific[compObj.group] = [];
        }
        claimedGroupsBySpecific[compObj.group].push({
          ...owner,
          compId,
          compName: compObj.name || compId,
        });
      }
    }
  }

  return { claimedGroups, claimedGroupsBySpecific, claimedCompetitions };
};

export const checkScorerAssignmentConflicts = (
  users = [],
  {
    roles = [],
    assignedStage = 'network',
    network = '',
    assignedGroups = [],
    assignedCompetitions = [],
    status = 'active',
    excludeUid = null,
    competitions = [],
  } = {}
) => {
  const normRoles = getUserRoles(roles);
  if (!normRoles.includes(ROLES.SCORER)) return { ok: true };
  if (status === 'rejected' || status === 'suspended') return { ok: true };

  const { claimedGroups, claimedGroupsBySpecific, claimedCompetitions } = getClaimedScorerAssignments(
    users,
    { stage: assignedStage, network, excludeUid, competitions }
  );

  for (const g of assignedGroups || []) {
    if (claimedGroups[g]) {
      return {
        ok: false,
        message: `หมวด "${g}" ถูกมอบหมายให้ "${claimedGroups[g].displayName}" แล้ว ไม่สามารถมอบหมายซ้ำซ้อนได้`,
      };
    }
    if (claimedGroupsBySpecific[g]?.length > 0) {
      const owners = [...new Set(claimedGroupsBySpecific[g].map((x) => x.displayName))].join(', ');
      return {
        ok: false,
        message: `หมวด "${g}" มีรายการเฉพาะที่มอบหมายให้ ${owners} แล้ว กรุณาเลือกรายการที่ยังว่างแทน หรือถอดรายการเดิมออกก่อน`,
      };
    }
  }

  for (const cId of assignedCompetitions || []) {
    if (claimedCompetitions[cId]) {
      return {
        ok: false,
        message: `มีรายการแข่งขันที่ถูกมอบหมายให้ "${claimedCompetitions[cId].displayName}" แล้ว ไม่สามารถมอบหมายซ้ำซ้อนได้`,
      };
    }
  }

  return { ok: true };
};

const findAccountConflict = (
  users,
  { loginId = '', email = '', linkedGmail = '', excludeUid = null, verb = 'ถูกใช้งานแล้วโดยบัญชี' }
) => {
  const normLogin = (loginId || '').trim().toLowerCase();
  const normEmail = (email || '').trim().toLowerCase();
  const normGmail = (linkedGmail || '').trim().toLowerCase();

  if (normLogin) {
    const loginConflict = users.find(
      (u) => u.uid !== excludeUid && u.status !== 'rejected' && u.loginId && u.loginId.trim().toLowerCase() === normLogin
    );
    if (loginConflict) {
      return `ชื่อผู้ใช้ (Login ID) "${loginId.trim()}" ${verb} "${loginConflict.displayName || loginConflict.uid}" กรุณาเปลี่ยนชื่อผู้ใช้ใหม่`;
    }
  }

  if (normEmail) {
    const emailConflict = users.find(
      (u) =>
        u.uid !== excludeUid &&
        u.status !== 'rejected' &&
        ((u.email && u.email.trim().toLowerCase() === normEmail) ||
          (u.linkedGmail && u.linkedGmail.trim().toLowerCase() === normEmail))
    );
    if (emailConflict) {
      return `อีเมล "${email.trim()}" ${verb} "${emailConflict.displayName || emailConflict.loginId || emailConflict.uid}"`;
    }
  }

  if (normGmail) {
    const gmailConflict = users.find(
      (u) =>
        u.uid !== excludeUid &&
        u.status !== 'rejected' &&
        u.linkedGmail &&
        u.linkedGmail.trim().toLowerCase() === normGmail
    );
    if (gmailConflict) {
      return `Gmail "${linkedGmail.trim()}" ${verb} "${gmailConflict.displayName || gmailConflict.loginId || gmailConflict.uid}"`;
    }
  }

  return null;
};

export const getUserRoles = (userObjOrRoles) => {
  if (!userObjOrRoles) return [];
  const raw = Array.isArray(userObjOrRoles)
    ? userObjOrRoles
    : [
        ...(Array.isArray(userObjOrRoles.roles) ? userObjOrRoles.roles : []),
        ...(userObjOrRoles.role ? [userObjOrRoles.role] : []),
      ];
  const unique = [];
  raw.forEach((r) => {
    const norm = normalizeRoleKey(r);
    if (norm && !unique.includes(norm)) unique.push(norm);
  });
  return unique;
};

export const getPrimaryRole = (rolesOrUser) => {
  const roles = typeof rolesOrUser === 'string'
    ? [normalizeRoleKey(rolesOrUser)].filter(Boolean)
    : getUserRoles(rolesOrUser);
  if (roles.length === 0) return null;
  return [...roles].sort((a, b) => (ROLE_PRIORITY[b] || 0) - (ROLE_PRIORITY[a] || 0))[0];
};

/**
 * Determine whether a user is allowed to modify data for a specific network.
 * - Super Admin: always true
 * - Network Admin: true for their own network
 * - District Admin: Read-Only by default; true ONLY when Super Admin granted emergency `allowNetworkOverride`
 *   (scoped to `overrideNetworks` if specified, or all networks if `overrideNetworks` is empty).
 */
export const canUserEditNetworkData = (userObj, networkName = '') => {
  if (!userObj) return false;
  const roles = getUserRoles(userObj);
  if (roles.includes(ROLES.SUPER_ADMIN)) return true;
  if (roles.includes(ROLES.NETWORK_ADMIN)) {
    const userNet = String(userObj.network || '').trim();
    const targetNet = String(networkName || '').trim();
    if (!targetNet) return Boolean(userNet);
    if (!userNet) return false;
    return userNet === targetNet;
  }
  if (roles.includes(ROLES.DISTRICT_ADMIN)) {
    if (!userObj.allowNetworkOverride) return false;
    const allowedNets = Array.isArray(userObj.overrideNetworks)
      ? userObj.overrideNetworks.filter(Boolean)
      : [];
    if (allowedNets.length === 0) return true;
    return Boolean(networkName && allowedNets.includes(networkName));
  }
  return false;
};

// Production default Super Admin only (179 schools log in via SCHOOLS_LIST; other admins are appointed in Firestore)
const LEGACY_DEMO_UIDS = new Set(['sch-demo', 'sch-1035430069', 'scorer-001', 'network-001', 'district-001', 'central-001']);
const DEMO_USERS = [
  {
    uid: 'super-001',
    email: 'admin@silapa.go.th',
    displayName: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
    role: ROLES.SUPER_ADMIN,
    roles: [ROLES.SUPER_ADMIN],
    loginId: 'admin',
    linkedGmail: 'sivapol7898@gmail.com',
  },
];

// Helper to determine the default landing page upon login
export const getDefaultLanding = (roleOrUser) => {
  const roles = typeof roleOrUser === 'string'
    ? [normalizeRoleKey(roleOrUser)].filter(Boolean)
    : getUserRoles(roleOrUser);

  if (roles.length === 1 && roles[0] === ROLES.SCORER) {
    return '/my-tasks';
  }
  const primary = getPrimaryRole(roles);
  switch (primary) {
    case ROLES.SCHOOL_ADMIN:
      return '/school-dashboard';
    case ROLES.SCORER:
      return '/my-tasks';
    case ROLES.NETWORK_ADMIN:
      return '/network';
    case ROLES.DISTRICT_ADMIN:
    case 'central_admin':
      return '/district';
    case ROLES.SUPER_ADMIN:
      return '/admin';
    default:
      return '/';
  }
};

// ===============================================================
// PERMISSION HELPERS
// ===============================================================
export const hasMinRole = (rolesOrRole, minRole) => {
  if (!rolesOrRole || !minRole) return false;
  const roles = typeof rolesOrRole === 'string'
    ? [normalizeRoleKey(rolesOrRole)].filter(Boolean)
    : getUserRoles(rolesOrRole);
  const maxTier = Math.max(0, ...roles.map(r => ROLE_META[r]?.tier ?? 0));
  return maxTier >= (ROLE_META[minRole]?.tier ?? 0);
};

export const canAccess = (rolesOrRole, feature) => {
  const roles = typeof rolesOrRole === 'string'
    ? [normalizeRoleKey(rolesOrRole)].filter(Boolean)
    : getUserRoles(rolesOrRole);
  if (roles.length === 0) return false;

  const tier = Math.max(0, ...roles.map(r => ROLE_META[r]?.tier ?? 0));

  // Strict Tier-1 separation between school_admin & scorer (unless holding both or tier >= 2)
  if (feature === 'register_students' || feature === 'view_own_school') {
    return tier >= 2 || roles.includes(ROLES.SCHOOL_ADMIN);
  }
  if (feature === 'scorer_tasks') {
    return tier >= 2 || roles.includes(ROLES.SCORER);
  }

  const map = {
    approve_school_entries: 2, // network+
    record_network_results: 2, // network+
    transfer_to_district:   2, // network+
    manage_network_users:   2, // network+ (can manage school_admin & scorer in own network)
    district_dashboard:     3, // district+
    score_entry:            3, // district+
    manage_judges:          3, // district+
    certificate_designer:   2, // network+ (network admin designs own network cert; district+ can design both)
    view_all_schools:       3, // district+
    manage_competitions:    3, // district+
    manage_categories:      3, // district+
    manage_participants:    3, // district+
    manage_results:         3, // district+
    manage_committees:      3, // district+
    manage_all:             3, // district+
    user_management:        3, // district+ (district manages non-super accounts; super manages all)
    system_settings:        4, // super only
    cloud_services:         4, // super only
  };
  return tier >= (map[feature] ?? 99);
};

const safeReadLS = (key, fallback = null) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn(`Corrupted localStorage key "${key}", resetting:`, err);
    try { localStorage.removeItem(key); } catch {}
    return fallback;
  }
};

const safeWriteLS = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Failed to write localStorage key "${key}":`, err);
  }
};

// ===============================================================
// AUTH PROVIDER
// ===============================================================
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => safeReadLS('silapa_auth_user', null));
  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // State to hold all users (active and pending)
  const [allUsers, setAllUsers] = useState(() => {
    const parsed = safeReadLS('silapa_all_users', null);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .filter((u) => !LEGACY_DEMO_UIDS.has(u.uid) || !!u.linkedGmail)
        .map((u) => {
          const def = DEMO_USERS.find((d) => d.uid === u.uid);
          if (def?.linkedGmail && !u.linkedGmail) {
            return { ...u, linkedGmail: def.linkedGmail };
          }
          return u;
        });
      const missing = DEMO_USERS.filter(d => !cleaned.some(p => p.loginId === d.loginId));
      const merged = missing.length > 0
        ? [...cleaned, ...missing.map(u => ({ ...u, status: 'active' }))]
        : cleaned;
      safeWriteLS('silapa_all_users', merged);
      return merged;
    }
    const initialUsers = DEMO_USERS.map(u => ({ ...u, status: 'active' }));
    safeWriteLS('silapa_all_users', initialUsers);
    return initialUsers;
  });

  const isRegisteringRef = useRef(false);

  // Scoped user hydration: District/Super read all users, Network Admin reads own network only,
  // School Admin / Scorer read ONLY their own account (prevents leaking other accounts / hashes).
  const loadScopedUsers = useCallback(async (appUser, fbUser) => {
    if (!appUser) return [];
    const roles = getUserRoles(appUser);
    const tier = Math.max(0, ...roles.map((r) => ROLE_META[r]?.tier ?? 0));
    const scope = tier >= 3 ? 'district' : tier === 2 ? 'network' : 'self';
    const remoteUsers = await firestoreService.getUsers({
      scope,
      network: appUser.network || '',
      firebaseUser: fbUser || auth?.currentUser || null,
    });

    if (scope === 'self') {
      const ownList = Array.isArray(remoteUsers) && remoteUsers.length > 0 ? remoteUsers : [appUser];
      setAllUsers(ownList);
      return ownList;
    }

    let mergedList = [];
    setAllUsers((prev) => {
      const map = new Map();
      if (scope === 'district') {
        DEMO_USERS.forEach((d) => map.set(d.uid, { ...d, status: 'active' }));
      }
      if (Array.isArray(remoteUsers) && remoteUsers.length > 0) {
        remoteUsers.forEach((r) => {
          map.set(r.uid, { ...(map.get(r.uid) || {}), ...r, status: r.status || 'active' });
        });
      } else {
        prev.forEach((u) => {
          if (scope === 'network' && u.network !== appUser.network) return;
          if (!LEGACY_DEMO_UIDS.has(u.uid) || u.linkedGmail) {
            map.set(u.uid, { ...(map.get(u.uid) || {}), ...u, status: u.status || 'active' });
          }
        });
      }
      mergedList = Array.from(map.values());
      return mergedList;
    });
    return mergedList;
  }, []);

  const syncPhotoFromFirebaseUser = useCallback((fbUser) => {
    const cur = userRef.current;
    const fbPhoto = fbUser?.photoURL || '';
    const fbEmail = (fbUser?.email || '').trim().toLowerCase();
    if (!cur || !fbPhoto || !fbEmail) return;

    const curLinked = (cur.linkedGmail || '').trim().toLowerCase();
    const curEmail = (cur.email || '').trim().toLowerCase();
    const matches = (curLinked && curLinked === fbEmail) || (curEmail && curEmail === fbEmail);
    if (!matches || cur.googlePhotoURL === fbPhoto) return;

    const googleUid = cur.googleUid || fbUser.uid || '';
    const nextUser = { ...cur, googlePhotoURL: fbPhoto, googleUid };
    setUser(nextUser);
    safeWriteLS('silapa_auth_user', nextUser);
    setAllUsers((prev) =>
      prev.map((u) => (u.uid === cur.uid ? { ...u, googlePhotoURL: fbPhoto, googleUid } : u))
    );
    firestoreService.updateUserDoc(cur.uid, { googlePhotoURL: fbPhoto, googleUid }).catch(() => {});
  }, []);

  // Reconcile persisted session against Firebase Auth + authoritative Firestore user record on reload
  useEffect(() => {
    if (isMockFirebase || !auth) return undefined;
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active || isRegisteringRef.current) return;

      if (!fbUser) {
        // Clear any stale or tampered localStorage session that has no active Firebase Auth token
        if (userRef.current) {
          setUser(null);
          try { localStorage.removeItem('silapa_auth_user'); } catch {}
        }
        setAllUsers([]);
        return;
      }

      try {
        const ownDocs = await firestoreService.getMyUserDocs(fbUser);
        if (!active || isRegisteringRef.current) return;

        const fbEmail = (fbUser.email || '').trim().toLowerCase();
        const isBootstrapGoogle = Boolean(fbUser.emailVerified && fbEmail === 'sivapol7898@gmail.com');

        let authoritative = null;
        if (isBootstrapGoogle) {
          authoritative =
            ownDocs.find((d) => getUserRoles(d).includes(ROLES.SUPER_ADMIN) && d.status !== 'suspended' && d.status !== 'rejected') ||
            { ...DEMO_USERS[0], status: 'active' };
        } else {
          authoritative =
            ownDocs.find((d) => d.uid === userRef.current?.uid) ||
            ownDocs.find((d) => d.status === 'active') ||
            ownDocs[0] ||
            null;
          if (!authoritative && fbEmail === 'admin@silapa.local') {
            authoritative = { ...DEMO_USERS[0], status: 'active' };
          }
        }

        if (!authoritative) {
          return;
        }

        if (['pending', 'suspended', 'rejected'].includes(authoritative.status)) {
          setUser(null);
          try { localStorage.removeItem('silapa_auth_user'); } catch {}
          signOut(auth).catch(() => {});
          return;
        }

        const { password: _pw, passwordHash: _ph, ...rawAuth } = authoritative;
        const roles = getUserRoles(rawAuth);
        const safeUser = {
          ...rawAuth,
          roles,
          role: getPrimaryRole(roles) || rawAuth.role,
          ...(fbUser.photoURL && !rawAuth.googlePhotoURL ? { googlePhotoURL: fbUser.photoURL } : {}),
        };

        setUser(safeUser);
        safeWriteLS('silapa_auth_user', safeUser);
        await syncAuthProfile(fbUser, safeUser);
        if (isBootstrapGoogle && !ownDocs.some((d) => d.uid === 'super-001')) {
          firestoreService.saveUser({
            ...DEMO_USERS[0],
            authEmail: 'admin@silapa.local',
            googleUid: fbUser.uid,
            ...(fbUser.photoURL ? { googlePhotoURL: fbUser.photoURL } : {}),
            status: 'active',
          }).catch(() => {});
        }
        await loadScopedUsers(safeUser, fbUser);
      } catch (e) {
        console.warn('Failed to reconcile Firebase session:', e);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadScopedUsers]);

  useEffect(() => {
    if (!isMockFirebase && auth?.currentUser && !isRegisteringRef.current) {
      syncPhotoFromFirebaseUser(auth.currentUser);
      if (user?.uid) {
        syncAuthProfile(auth.currentUser, user);
      }
    }
  }, [
    user?.uid,
    user?.linkedGmail,
    user?.role,
    user?.network,
    user?.assignedStage,
    syncPhotoFromFirebaseUser,
  ]);

  // Persist allUsers changes to localStorage only for admin roles (never leak other users to schools/scorers)
  useEffect(() => {
    const tier = Math.max(0, ...getUserRoles(user).map((r) => ROLE_META[r]?.tier ?? 0));
    if (tier >= 2) {
      safeWriteLS('silapa_all_users', allUsers);
    } else {
      try { localStorage.removeItem('silapa_all_users'); } catch {}
    }
  }, [allUsers, user]);

  const login = useCallback(async (loginId, password, options = {}) => {
    const trimmedId = (loginId || '').trim();
    const trimmedPw = (password || '').trim();
    const expectedPortalRole = String(options?.expectedPortalRole || '').trim();

    if (!trimmedId) {
      return { success: false, message: 'กรุณาระบุชื่อผู้ใช้ หรือรหัสโรงเรียน (10 หลัก)' };
    }
    if (!trimmedPw) {
      return { success: false, message: 'กรุณาระบุรหัสผ่านของคุณ' };
    }

    const matchUserById = (list, idStr) =>
      (list || []).find((u) => {
        const lower = idStr.toLowerCase();
        return (
          (u.loginId && u.loginId.toLowerCase() === lower) ||
          (u.email && u.email.toLowerCase() === lower) ||
          (u.schoolId && u.schoolId === idStr) ||
          (u.code && u.code === idStr)
        );
      });

    // 1. Resolve canonical Firebase Auth email via loginLookup (supports password resets & re-registered schools)
    let firebaseAuthUser = null;
    const lookupAuthEmail = !isMockFirebase ? await firestoreService.getLoginLookup(trimmedId) : null;
    const defaultAuthEmail = toCanonicalAuthEmail(trimmedId);
    const candidateEmails = [...new Set([lookupAuthEmail, defaultAuthEmail].filter(Boolean))];

    if (!isMockFirebase) {
      for (const cand of candidateEmails) {
        const fbSign = await signInFirebaseWithPassword(cand, trimmedPw, { allowAutoProvision: false });
        if (fbSign.ok && fbSign.user) {
          firebaseAuthUser = fbSign.user;
          break;
        }
      }
    }

    // 2. Fetch ONLY this authenticated user's own record from Firestore
    let found = null;
    if (firebaseAuthUser) {
      const ownDocs = await firestoreService.getMyUserDocs(firebaseAuthUser);
      found =
        matchUserById(ownDocs, trimmedId) ||
        ownDocs.find((d) => d.status === 'active') ||
        ownDocs[0] ||
        null;
      if (!found && trimmedId.toLowerCase() === 'admin') {
        found = { ...DEMO_USERS[0], status: 'active' };
      }
    } else if (isMockFirebase) {
      found = matchUserById(allUsers, trimmedId) || null;
      if (found) {
        const pwMatch =
          (found.passwordHash && (await verifyPasswordHash(trimmedPw, found.passwordHash))) ||
          (found.password && found.password === trimmedPw);
        if (!pwMatch) found = null;
      }
    }

    if (found) {
      if (found.status === 'pending') {
        if (auth && !isMockFirebase) signOut(auth).catch(() => {});
        return {
          success: false,
          status: 'pending',
          message:
            'บัญชีแอดมินโรงเรียนของคุณอยู่ระหว่างรอการอนุมัติจากแอดมินเครือข่าย / แอดมินเขตพื้นที่ / แอดมินสูงสุด กรุณารอการยืนยันก่อนเข้าสู่ระบบ',
        };
      }
      if (found.status === 'suspended') {
        if (auth && !isMockFirebase) signOut(auth).catch(() => {});
        return { success: false, message: 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมินเครือข่ายหรือแอดมินสูงสุด' };
      }
      if (found.status === 'rejected') {
        if (auth && !isMockFirebase) signOut(auth).catch(() => {});
        return { success: false, message: 'คำขอลงทะเบียนบัญชีนี้ถูกปฏิเสธ กรุณาติดต่อแอดมินเครือข่ายหรือสมัครใหม่' };
      }

      const { password: _pw, passwordHash: _ph, ...rawUser } = found;
      const roles = getUserRoles(rawUser);
      const resolvedAuthEmail = rawUser.authEmail || firebaseAuthUser?.email || defaultAuthEmail;
      const safeUser = {
        ...rawUser,
        authEmail: resolvedAuthEmail,
        ...(firebaseAuthUser?.uid ? { authUid: firebaseAuthUser.uid } : {}),
        roles,
        role: getPrimaryRole(roles) || rawUser.role,
      };

      const portalRoleCheck = validateAccountLoginPortalRole({
        user: safeUser,
        selectedRole: expectedPortalRole,
      });
      if (!portalRoleCheck.ok) {
        if (auth && !isMockFirebase) signOut(auth).catch(() => {});
        return {
          success: false,
          roleMismatch: true,
          ...portalRoleCheck,
          accountSummary: {
            displayName: safeUser.displayName || safeUser.schoolName || safeUser.email || '',
            network: safeUser.network || '',
            schoolName: safeUser.schoolName || '',
            roles,
          },
        };
      }

      if (firebaseAuthUser) {
        await syncAuthProfile(firebaseAuthUser, safeUser);
        if (firebaseAuthUser.uid && !found.authUid) {
          firestoreService.updateUserDoc(found.uid, {
            authUid: firebaseAuthUser.uid,
            authEmail: resolvedAuthEmail,
          }).catch(() => {});
        }
        await loadScopedUsers(safeUser, firebaseAuthUser);
      }

      setUser(safeUser);
      safeWriteLS('silapa_auth_user', safeUser);
      return { success: true, user: safeUser };
    }

    if (firebaseAuthUser && auth && !isMockFirebase) {
      signOut(auth).catch(() => {});
    }

    // 3. No open 10-digit school login: direct unregistered schools to the School Admin signup flow
    const matchedSchool = SCHOOLS_LIST.find(
      (s) => s.id === trimmedId || s.code === trimmedId || (s.name && s.name.trim() === trimmedId)
    );
    if (matchedSchool) {
      if (expectedPortalRole === 'district' || expectedPortalRole === 'super_admin') {
        return {
          success: false,
          roleMismatch: true,
          actualRoleLabel: 'แอดมินโรงเรียน',
          suggestedPortal: 'school',
          accountSummary: {
            displayName: matchedSchool.name,
            network: matchedSchool.network || '',
            schoolName: matchedSchool.name,
            roles: [ROLES.SCHOOL_ADMIN],
          },
          message:
            expectedPortalRole === 'super_admin'
              ? 'ช่องทางนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบสูงสุด (Super Admin) ที่ได้รับแต่งตั้งเท่านั้น ไม่สามารถใช้รหัสโรงเรียนเข้าสู่ระบบได้'
              : 'ช่องทางนี้สงวนสิทธิ์เฉพาะแอดมินระดับเขตพื้นที่การศึกษาที่ได้รับแต่งตั้งเท่านั้น บัญชีโรงเรียนกรุณาเข้าสู่ระบบผ่านการ์ดกลุ่มเครือข่ายของท่าน',
        };
      }
      return {
        success: false,
        needsSchoolRegistration: true,
        school: matchedSchool,
        message: `ไม่พบบัญชีที่อนุมัติแล้วสำหรับโรงเรียน ${matchedSchool.name} (${matchedSchool.id}) หรือรหัสผ่านไม่ถูกต้อง — หากยังไม่ได้สมัครแอดมินโรงเรียน กรุณากด "สมัครแอดมินโรงเรียน" พร้อมระบุ Gmail เพื่อรอแอดมินอนุมัติ`,
      };
    }

    return {
      success: false,
      message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง หรือเข้าสู่ระบบด้วย Google (Gmail) ที่ได้รับการอนุมัติแล้ว',
    };
  }, [allUsers, loadScopedUsers]);

  // Self-registration for School Admin (requires valid 10-digit schoolId, custom password != schoolId, and Gmail)
  const register = useCallback(async (data) => {
    const cleanSchoolId = String(data.schoolId || '').trim();
    const cleanName = String(data.displayName || '').trim();
    const cleanPhone = String(data.phone || '').trim();
    const cleanGmail = String(data.requestedGmail || data.email || '').trim().toLowerCase();
    const trimmedPw = String(data.password || '').trim();

    const matchedSchool = SCHOOLS_LIST.find(
      (s) => s.id === cleanSchoolId || s.code === cleanSchoolId
    );
    if (!matchedSchool) {
      return { success: false, message: 'ไม่พบรหัสสถานศึกษา 10 หลักนี้ในสังกัด สพป.ยโสธร เขต 1 กรุณาตรวจสอบอีกครั้ง' };
    }
    if (!cleanName) {
      return { success: false, message: 'กรุณาระบุชื่อ-นามสกุลผู้รับผิดชอบ (แอดมินโรงเรียน)' };
    }
    if (cleanGmail && !isGmailAddress(cleanGmail)) {
      return { success: false, message: 'หากระบุอีเมลผูกบัญชี กรุณาระบุบัญชี Gmail (@gmail.com) ให้ถูกต้อง (หรือเว้นว่างเพื่อผูกภายหลัง)' };
    }
    if (trimmedPw.length < 6) {
      return { success: false, message: 'กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร' };
    }
    if (trimmedPw === matchedSchool.id || trimmedPw === matchedSchool.code) {
      return { success: false, message: 'เพื่อความปลอดภัย ห้ามตั้งรหัสผ่านซ้ำกับรหัสโรงเรียน 10 หลัก กรุณาตั้งรหัสผ่านใหม่' };
    }

    isRegisteringRef.current = true;
    try {
      const signRes = await signUpSchoolApplicant(
        matchedSchool.id,
        trimmedPw,
        firestoreService.getMyUserDocs
      );
      if (!signRes.ok) {
        if (signRes.errorCode === 'school/already-active') {
          return {
            success: false,
            message: `โรงเรียน ${matchedSchool.name} มีบัญชีแอดมินที่ได้รับอนุมัติแล้ว กรุณาเข้าสู่ระบบ หรือติดต่อแอดมินเครือข่าย ${matchedSchool.network}`,
          };
        }
        return {
          success: false,
          message: `ไม่สามารถสร้างคำขอลงทะเบียนได้ (${signRes.errorCode || 'กรุณาลองใหม่อีกครั้ง'})`,
        };
      }

      const newUser = {
        uid: `schreq-${matchedSchool.id}-${Date.now()}`,
        displayName: cleanName,
        phone: cleanPhone,
        email: cleanGmail || `${matchedSchool.id}@silapa.go.th`,
        requestedGmail: cleanGmail,
        linkedGmail: '',
        authEmail: signRes.authEmail,
        authUid: signRes.authUid || '',
        loginId: matchedSchool.id,
        schoolId: matchedSchool.id,
        code: matchedSchool.code || matchedSchool.id,
        schoolName: matchedSchool.name,
        network: matchedSchool.network,
        district: matchedSchool.district || '',
        size: matchedSchool.size || '',
        role: ROLES.SCHOOL_ADMIN,
        roles: [ROLES.SCHOOL_ADMIN],
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      await firestoreService.saveUser(newUser, { throwOnError: true });
      return { success: true, user: newUser };
    } catch (err) {
      console.error('School admin registration failed:', err);
      return {
        success: false,
        message: 'ไม่สามารถบันทึกคำขอลงทะเบียนลงฐานข้อมูลได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง',
      };
    } finally {
      if (auth && !isMockFirebase) {
        await signOut(auth).catch(() => {});
      }
      isRegisteringRef.current = false;
    }
  }, []);

  // Approve pending user (Network Admin / District Admin / Super Admin) + bind requested/specified Gmail
  const approveUser = useCallback(async (uid, options = {}) => {
    const target = allUsers.find((u) => u.uid === uid);
    const actorRoles = getUserRoles(user);
    const actorTier = Math.max(0, ...actorRoles.map((r) => ROLE_META[r]?.tier ?? 0));
    if (actorTier < 2) {
      return { success: false, message: 'ไม่มีสิทธิ์อนุมัติบัญชีผู้ใช้งาน' };
    }
    if (actorTier === 2 && target && user?.network && target.network && target.network !== user.network) {
      return { success: false, message: 'แอดมินเครือข่ายอนุมัติได้เฉพาะบัญชีในเครือข่ายตนเองเท่านั้น' };
    }

    const rawGmail =
      options.linkedGmail !== undefined
        ? String(options.linkedGmail || '').trim().toLowerCase()
        : String(
            target?.linkedGmail ||
              target?.requestedGmail ||
              (isGmailAddress(target?.email) ? target.email : '')
          )
            .trim()
            .toLowerCase();

    if (rawGmail && !isGmailAddress(rawGmail)) {
      return { success: false, message: 'อีเมลที่ต้องการผูกต้องเป็นบัญชี @gmail.com เท่านั้น' };
    }
    if (rawGmail) {
      const conflictMsg = findAccountConflict(allUsers, {
        linkedGmail: rawGmail,
        excludeUid: uid,
        verb: 'ถูกผูกไว้กับบัญชีอื่นแล้ว:',
      });
      if (conflictMsg) {
        return { success: false, message: conflictMsg };
      }
    }

    const patch = {
      status: 'active',
      ...(rawGmail ? { linkedGmail: rawGmail, gmailLinkedAt: new Date().toISOString() } : {}),
      approvedBy: user?.displayName || 'ผู้ดูแลระบบ',
      approvedAt: new Date().toISOString(),
    };

    try {
      await firestoreService.updateUserDoc(uid, patch, { throwOnError: true });
      if (target?.authEmail) {
        await firestoreService.saveLoginLookup(target.loginId || target.schoolId, target.authEmail);
      }
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...patch } : u)));
      return { success: true, linkedGmail: rawGmail };
    } catch {
      return { success: false, message: 'ไม่สามารถบันทึกการอนุมัติลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง' };
    }
  }, [allUsers, user]);

  const rejectUser = useCallback(async (uid) => {
    const patch = {
      status: 'rejected',
      linkedGmail: '',
      rejectedBy: user?.displayName || 'ผู้ดูแลระบบ',
      rejectedAt: new Date().toISOString(),
    };
    setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...patch } : u)));
    await firestoreService.updateUserDoc(uid, patch);
    return { success: true };
  }, [user]);

  // The "effective" roles for current session
  const effectiveRoles = useMemo(() => getUserRoles(user), [user]);

  const effectiveRole = useMemo(() => getPrimaryRole(effectiveRoles), [effectiveRoles]);
  const effectiveTier = ROLE_META[effectiveRole]?.tier ?? 0;

  // Super Admin, District Admin, or Network Admin (Tier >= 2): Create account with single or multiple roles
  const createUser = useCallback(async (data, options = {}) => {
    const trimmedName = (data.displayName || '').trim();
    const trimmedEmail = (data.email || '').trim();
    const trimmedLoginId = (data.loginId || trimmedEmail).trim();
    const trimmedPassword = (data.password || '').trim();
    const trimmedLinkedGmail = String(data.linkedGmail || '').trim().toLowerCase();
    const roles = getUserRoles(
      Array.isArray(data.roles) && data.roles.length > 0
        ? data.roles
        : data.role
        ? [data.role]
        : []
    );
    const primaryRole = getPrimaryRole(roles);

    if (!trimmedName || roles.length === 0 || (!trimmedEmail && !trimmedLoginId) || !trimmedPassword) {
      return { success: false, message: 'กรุณากรอกชื่อ-นามสกุล, บทบาท, ชื่อผู้ใช้/อีเมล และรหัสผ่านให้ครบถ้วน' };
    }
    if (trimmedPassword.length < 6) {
      return { success: false, message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' };
    }
    if (trimmedLinkedGmail && !isGmailAddress(trimmedLinkedGmail)) {
      return { success: false, message: 'ช่องผูก Gmail ต้องเป็นบัญชี @gmail.com เท่านั้น' };
    }

    const actorRoles = getUserRoles(user);
    const actorTier = Math.max(0, ...actorRoles.map(r => ROLE_META[r]?.tier ?? 0));
    if (actorTier < 2) {
      return { success: false, message: 'ไม่มีสิทธิ์สร้างบัญชีผู้ใช้งาน' };
    }
    if (actorTier === 2) {
      const forbidden = roles.some(r => ![ROLES.SCHOOL_ADMIN, ROLES.SCORER].includes(r));
      if (forbidden) {
        return { success: false, message: 'แอดมินเครือข่ายสามารถสร้างได้เฉพาะบัญชีแอดมินโรงเรียน และเจ้าหน้าที่กรอกคะแนนเท่านั้น' };
      }
      if (user?.network && data.network && data.network !== user.network) {
        return { success: false, message: 'ไม่สามารถสร้างบัญชีข้ามเครือข่ายได้' };
      }
    }
    if (actorTier === 3 && roles.includes(ROLES.SUPER_ADMIN)) {
      return { success: false, message: 'แอดมินระดับเขตพื้นที่ไม่สามารถสร้างบัญชีแอดมินสูงสุดได้' };
    }

    const autoLinkedGmail = (trimmedLinkedGmail || (isGmailAddress(trimmedEmail) ? trimmedEmail : '')).trim().toLowerCase();
    const conflictMessage = findAccountConflict(allUsers, {
      loginId: trimmedLoginId,
      email: trimmedEmail,
      linkedGmail: autoLinkedGmail,
    });
    if (conflictMessage) {
      return { success: false, message: conflictMessage };
    }

    const hasSchool = roles.includes(ROLES.SCHOOL_ADMIN);
    const hasScorer = roles.includes(ROLES.SCORER);
    const resolvedAssignedStage = hasScorer
      ? (actorTier === 2 ? 'network' : (data.assignedStage || 'network'))
      : '';
    const hasNetworkScoped =
      hasSchool ||
      roles.includes(ROLES.NETWORK_ADMIN) ||
      (hasScorer && resolvedAssignedStage !== 'district');
    const resolvedNetwork = actorTier === 2
      ? String(user?.network || data.network || '').trim()
      : (hasNetworkScoped ? String(data.network || '').trim() : '');

    if (actorTier === 2 && !String(user?.network || '').trim()) {
      return {
        success: false,
        message: 'บัญชีแอดมินเครือข่ายนี้ยังไม่ได้ระบุกลุ่มเครือข่ายสังกัดในฐานข้อมูล กรุณาให้แอดมินเขตพื้นที่หรือแอดมินสูงสุดระบุกลุ่มเครือข่ายให้บัญชีก่อน',
      };
    }
    if (actorTier === 2 && hasScorer && data.assignedStage && data.assignedStage !== 'network') {
      return { success: false, message: 'แอดมินเครือข่ายสามารถแต่งตั้งได้เฉพาะเจ้าหน้าที่บันทึกคะแนนระดับเครือข่ายเท่านั้น' };
    }
    if (hasScorer && (resolvedAssignedStage === 'network' || resolvedAssignedStage === 'both') && !resolvedNetwork) {
      return { success: false, message: 'กรุณาระบุกลุ่มเครือข่ายสำหรับเจ้าหน้าที่บันทึกคะแนนระดับเครือข่าย' };
    }

    const quotaCheck = checkScorerQuota(allUsers, {
      roles,
      assignedStage: resolvedAssignedStage,
      network: resolvedNetwork,
      status: data.status || 'active',
    });
    if (!quotaCheck.ok) {
      return { success: false, message: quotaCheck.message };
    }

    const assignConflict = checkScorerAssignmentConflicts(allUsers, {
      roles,
      assignedStage: resolvedAssignedStage,
      network: resolvedNetwork,
      assignedGroups: hasScorer && Array.isArray(data.assignedGroups) ? data.assignedGroups : [],
      assignedCompetitions: hasScorer && Array.isArray(data.assignedCompetitions) ? data.assignedCompetitions : [],
      status: data.status || 'active',
      competitions: options?.competitions || [],
    });
    if (!assignConflict.ok) {
      return { success: false, message: assignConflict.message };
    }

    if (!isMockFirebase) {
      const sessionReady = await ensureActiveFirebaseSession(user);
      if (!auth?.currentUser || !sessionReady) {
        return {
          success: false,
          message: 'เซสชันยืนยันตัวตนกับฐานข้อมูลยังไม่พร้อม กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ (แนะนำเข้าด้วย Google หรือบัญชีแอดมินที่มีสิทธิ์) ก่อนลองอีกครั้ง',
        };
      }
    }

    const isActorSuperAdmin = actorRoles.includes(ROLES.SUPER_ADMIN);
    const hasDistrictOnly = roles.includes(ROLES.DISTRICT_ADMIN) && !roles.includes(ROLES.SUPER_ADMIN);
    const authEmail = toCanonicalAuthEmail(trimmedLoginId || trimmedEmail);

    const prov = await provisionRotatedFirebaseAuthUser(authEmail, trimmedPassword);
    if (!isMockFirebase && !prov?.ok) {
      return {
        success: false,
        message: `ไม่สามารถสร้างบัญชีล็อกอินได้ (${prov?.errorCode || 'กรุณาตรวจสอบชื่อผู้ใช้และรหัสผ่าน'})`,
      };
    }

    const finalAuthEmail = prov?.authEmail || authEmail;
    const enriched = {
      uid: data.uid || `usr-${Date.now()}`,
      displayName: trimmedName,
      phone: (data.phone || '').trim(),
      email: trimmedEmail || autoLinkedGmail || `${trimmedLoginId}@silapa.go.th`,
      authEmail: finalAuthEmail,
      ...(prov?.authUid ? { authUid: prov.authUid } : {}),
      ...(autoLinkedGmail ? { linkedGmail: autoLinkedGmail } : {}),
      loginId: trimmedLoginId,
      role: primaryRole,
      roles,
      status: data.status || 'active',
      schoolId: hasSchool ? (data.schoolId || '') : '',
      code: hasSchool ? (data.schoolId || '') : '',
      schoolName: hasSchool ? (data.schoolName || '') : '',
      network: resolvedNetwork,
      allowNetworkOverride: isActorSuperAdmin && hasDistrictOnly ? Boolean(data.allowNetworkOverride) : false,
      overrideNetworks:
        isActorSuperAdmin && hasDistrictOnly && data.allowNetworkOverride && Array.isArray(data.overrideNetworks)
          ? data.overrideNetworks.filter(Boolean)
          : [],
      assignedStage: resolvedAssignedStage,
      assignedGroups: hasScorer ? (Array.isArray(data.assignedGroups) ? data.assignedGroups : []) : [],
      assignedCompetitions: hasScorer
        ? (Array.isArray(data.assignedCompetitions) ? data.assignedCompetitions : [])
        : [],
      appointedBy: user?.displayName || 'ผู้ดูแลระบบ',
      createdAt: new Date().toISOString(),
    };

    try {
      await firestoreService.saveUser(enriched, { throwOnError: true });
      await firestoreService.saveLoginLookup(trimmedLoginId, finalAuthEmail);
    } catch (err) {
      const serverProfile = auth?.currentUser?.uid
        ? await firestoreService.getAuthProfileDoc(auth.currentUser.uid)
        : null;
      console.error('[Auth] saveUser failed:', {
        code: err?.code,
        actorUid: user?.uid,
        actorRole: user?.role,
        actorNetwork: user?.network,
        fbUid: auth?.currentUser?.uid,
        serverProfile,
        targetNetwork: enriched.network,
        targetRoles: enriched.roles,
      });
      const detail = !serverProfile
        ? 'ไม่พบข้อมูลสิทธิ์ authProfiles ในฐานข้อมูล'
        : serverProfile.role === 'network_admin' && !serverProfile.network
        ? 'บัญชีแอดมินเครือข่ายยังไม่ได้กำหนดกลุ่มเครือข่ายในฐานข้อมูล'
        : serverProfile.role === 'network_admin' &&
          String(serverProfile.network || '').trim() !== String(enriched.network || '').trim()
        ? `เครือข่ายของบัญชี (${serverProfile.network}) ไม่ตรงกับเครือข่ายที่เพิ่ม (${enriched.network})`
        : `${err?.code || 'permission-denied'} • role=${serverProfile.role || '-'} status=${serverProfile.status || '-'} tier=${serverProfile.tier ?? '-'} net=${serverProfile.network || '-'}`;
      return {
        success: false,
        message: `ไม่สามารถบันทึกบัญชีลงฐานข้อมูล Firestore ได้ (${detail}) กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ก่อนลองอีกครั้ง`,
      };
    }

    setAllUsers(prev => [...prev, enriched]);
    return { success: true, user: enriched };
  }, [allUsers, user]);

  // Full user/roles/assignment/profile/password/gmail/status update
  const updateUser = useCallback(async (uid, updates, options = {}) => {
    const target = allUsers.find(u => u.uid === uid);
    if (!target) {
      return { success: false, message: 'ไม่พบข้อมูลผู้ใช้งานที่ต้องการแก้ไข' };
    }

    const actorRoles = getUserRoles(user);
    const actorTier = Math.max(0, ...actorRoles.map(r => ROLE_META[r]?.tier ?? 0));
    if (actorTier < 2) {
      return { success: false, message: 'ไม่มีสิทธิ์แก้ไขบัญชีผู้ใช้งาน' };
    }

    const nextRoles = updates.roles !== undefined
      ? getUserRoles(updates.roles)
      : updates.role !== undefined
      ? getUserRoles([updates.role])
      : getUserRoles(target);

    if (nextRoles.length === 0) {
      return { success: false, message: 'กรุณาระบุอย่างน้อย 1 บทบาทสำหรับผู้ใช้งาน' };
    }

    const targetCurrentRoles = getUserRoles(target);
    if (actorTier === 2) {
      const targetMaxTier = Math.max(0, ...targetCurrentRoles.map(r => ROLE_META[r]?.tier ?? 0));
      if (targetMaxTier >= 2 || (user?.network && target.network && target.network !== user.network)) {
        return { success: false, message: 'แอดมินเครือข่ายแก้ไขได้เฉพาะบัญชีโรงเรียนและเจ้าหน้าที่กรอกคะแนนในเครือข่ายตนเอง' };
      }
      if (nextRoles.some(r => ![ROLES.SCHOOL_ADMIN, ROLES.SCORER].includes(r))) {
        return { success: false, message: 'แอดมินเครือข่ายไม่สามารถกำหนดบทบาทระดับเครือข่าย/เขตได้' };
      }
    }
    if (actorTier === 3) {
      if (targetCurrentRoles.includes(ROLES.SUPER_ADMIN) || nextRoles.includes(ROLES.SUPER_ADMIN)) {
        return { success: false, message: 'แอดมินระดับเขตพื้นที่ไม่สามารถแก้ไขหรือแต่งตั้งบัญชีแอดมินสูงสุดได้' };
      }
    }

    if (user && uid === user.uid) {
      if ((updates.roles !== undefined || updates.role !== undefined) && !nextRoles.includes(ROLES.SUPER_ADMIN) && actorRoles.includes(ROLES.SUPER_ADMIN)) {
        return { success: false, message: 'ไม่สามารถลดระดับสิทธิ์ของบัญชีแอดมินสูงสุดที่กำลังใช้งานอยู่ได้' };
      }
      if (updates.status && updates.status !== 'active') {
        return { success: false, message: 'ไม่สามารถระงับบัญชีที่กำลังใช้งานอยู่ได้' };
      }
    }

    const nextEmail = updates.email !== undefined ? updates.email.trim() : target.email;
    const nextLoginId = updates.loginId !== undefined ? updates.loginId.trim() : target.loginId;
    const nextLinkedGmail =
      updates.linkedGmail !== undefined
        ? String(updates.linkedGmail || '').trim().toLowerCase()
        : (target.linkedGmail || '').trim().toLowerCase();

    if (nextLinkedGmail && !isGmailAddress(nextLinkedGmail)) {
      return { success: false, message: 'ช่องผูก Gmail ต้องเป็นบัญชี @gmail.com เท่านั้น' };
    }

    const newRawPassword = updates.password ? String(updates.password).trim() : '';
    if (newRawPassword && newRawPassword.length < 6) {
      return { success: false, message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร' };
    }

    const conflictMessage = findAccountConflict(allUsers, {
      loginId: nextLoginId,
      email: nextEmail,
      linkedGmail: nextLinkedGmail,
      excludeUid: uid,
      verb: 'ซ้ำกับบัญชี',
    });
    if (conflictMessage) {
      return { success: false, message: conflictMessage };
    }

    const nextStatus = updates.status !== undefined ? updates.status : (target.status || 'active');
    const nextHasScorer = nextRoles.includes(ROLES.SCORER);
    const nextAssignedStage = nextHasScorer
      ? (actorTier === 2
          ? 'network'
          : (updates.assignedStage !== undefined ? updates.assignedStage : (target.assignedStage || 'network')))
      : '';
    const nextNetwork = updates.network !== undefined ? updates.network : (target.network || '');

    if (actorTier === 2 && nextHasScorer && updates.assignedStage && updates.assignedStage !== 'network') {
      return { success: false, message: 'แอดมินเครือข่ายไม่สามารถมอบหมายเจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่ได้' };
    }
    if (nextHasScorer && (nextAssignedStage === 'network' || nextAssignedStage === 'both') && !nextNetwork) {
      return { success: false, message: 'กรุณาระบุกลุ่มเครือข่ายสำหรับเจ้าหน้าที่บันทึกคะแนนระดับเครือข่าย' };
    }

    const quotaCheck = checkScorerQuota(allUsers, {
      roles: nextRoles,
      assignedStage: nextAssignedStage,
      network: nextNetwork,
      status: nextStatus,
      excludeUid: uid,
    });
    if (!quotaCheck.ok) {
      return { success: false, message: quotaCheck.message };
    }

    const nextAssignedGroups = nextHasScorer
      ? (updates.assignedGroups !== undefined
          ? (Array.isArray(updates.assignedGroups) ? updates.assignedGroups : [])
          : (Array.isArray(target.assignedGroups) ? target.assignedGroups : []))
      : [];
    const nextAssignedCompetitions = nextHasScorer
      ? (updates.assignedCompetitions !== undefined
          ? (Array.isArray(updates.assignedCompetitions) ? updates.assignedCompetitions : [])
          : (Array.isArray(target.assignedCompetitions) ? target.assignedCompetitions : []))
      : [];

    const assignConflict = checkScorerAssignmentConflicts(allUsers, {
      roles: nextRoles,
      assignedStage: nextAssignedStage,
      network: nextNetwork,
      assignedGroups: nextAssignedGroups,
      assignedCompetitions: nextAssignedCompetitions,
      status: nextStatus,
      excludeUid: uid,
      competitions: options?.competitions || [],
    });
    if (!assignConflict.ok) {
      return { success: false, message: assignConflict.message };
    }

    if (!isMockFirebase) {
      const sessionReady = await ensureActiveFirebaseSession(user);
      if (!auth?.currentUser || !sessionReady) {
        return {
          success: false,
          message: 'เซสชันยืนยันตัวตนกับฐานข้อมูลยังไม่พร้อม กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ก่อนลองอีกครั้ง',
        };
      }
    }

    const sanitized = { ...updates };
    if (nextHasScorer) {
      sanitized.assignedStage = nextAssignedStage;
    } else if (updates.roles !== undefined || updates.role !== undefined) {
      sanitized.assignedStage = '';
    }
    delete sanitized.password;
    delete sanitized.passwordHash;
    if (sanitized.displayName !== undefined) sanitized.displayName = sanitized.displayName.trim();
    if (sanitized.phone !== undefined) sanitized.phone = String(sanitized.phone || '').trim();
    if (sanitized.email !== undefined) sanitized.email = nextEmail;
    if (sanitized.loginId !== undefined) sanitized.loginId = nextLoginId;
    if (sanitized.schoolId !== undefined) sanitized.code = sanitized.schoolId;
    if (updates.linkedGmail !== undefined) {
      sanitized.linkedGmail = nextLinkedGmail;
    } else if (
      updates.email !== undefined &&
      isGmailAddress(nextEmail) &&
      (!target.linkedGmail || target.linkedGmail.trim().toLowerCase() === (target.email || '').trim().toLowerCase())
    ) {
      sanitized.linkedGmail = nextEmail.toLowerCase();
    }

    sanitized.roles = nextRoles;
    sanitized.role = getPrimaryRole(nextRoles);

    // Only Super Admin may grant or revoke emergency network override for District Admins
    const isActorSuper = actorRoles.includes(ROLES.SUPER_ADMIN);
    if (!isActorSuper) {
      delete sanitized.allowNetworkOverride;
      delete sanitized.overrideNetworks;
    } else if (sanitized.allowNetworkOverride !== undefined) {
      const hasDistrict = nextRoles.includes(ROLES.DISTRICT_ADMIN) && !nextRoles.includes(ROLES.SUPER_ADMIN);
      sanitized.allowNetworkOverride = hasDistrict ? Boolean(sanitized.allowNetworkOverride) : false;
      sanitized.overrideNetworks =
        sanitized.allowNetworkOverride && Array.isArray(sanitized.overrideNetworks)
          ? sanitized.overrideNetworks.filter(Boolean)
          : [];
    }

    let finalRecord = { ...target, ...sanitized };
    delete finalRecord.password;
    delete finalRecord.passwordHash;

    if (newRawPassword) {
      const baseAuthEmail = finalRecord.authEmail || toCanonicalAuthEmail(nextLoginId || nextEmail);
      const prov = await provisionRotatedFirebaseAuthUser(baseAuthEmail, newRawPassword);
      if (!isMockFirebase && !prov?.ok) {
        return {
          success: false,
          message: `ไม่สามารถรีเซ็ตรหัสผ่านใน Firebase Auth ได้ (${prov?.errorCode || 'กรุณาลองใหม่'})`,
        };
      }
      const finalAuthEmail = prov?.authEmail || baseAuthEmail;
      finalRecord = {
        ...finalRecord,
        authEmail: finalAuthEmail,
        ...(prov?.authUid ? { authUid: prov.authUid } : {}),
      };
    }

    try {
      await firestoreService.updateUserDoc(uid, finalRecord, { throwOnError: true });
      if (finalRecord.authEmail && (nextLoginId || finalRecord.schoolId)) {
        await firestoreService.saveLoginLookup(nextLoginId || finalRecord.schoolId, finalRecord.authEmail);
      }
    } catch (err) {
      return {
        success: false,
        message: `ไม่สามารถบันทึกการแก้ไขลงฐานข้อมูลได้ (${err?.code || 'permission-denied'}) กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่`,
      };
    }

    setAllUsers(prev => prev.map(u => u.uid === uid ? finalRecord : u));
    if (user && user.uid === uid) {
      const { password: _pw, passwordHash: _ph, ...safeUser } = finalRecord;
      setUser(safeUser);
      safeWriteLS('silapa_auth_user', safeUser);
    }

    return { success: true, user: finalRecord };
  }, [allUsers, user]);

  // Delete user account (Super Admin, District Admin [non-super], or Network Admin [school_admin/scorer in own network])
  const deleteUser = useCallback(async (uid) => {
    if (user && uid === user.uid) {
      return { success: false, message: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' };
    }
    const target = allUsers.find(u => u.uid === uid);
    const actorTier = Math.max(0, ...getUserRoles(user).map(r => ROLE_META[r]?.tier ?? 0));
    if (actorTier < 2) {
      return { success: false, message: 'ไม่มีสิทธิ์ลบบัญชีผู้ใช้งาน' };
    }
    if (target) {
      const targetRoles = getUserRoles(target);
      const targetMaxTier = Math.max(0, ...targetRoles.map(r => ROLE_META[r]?.tier ?? 0));
      if (actorTier === 2) {
        if (targetMaxTier >= 2 || (user?.network && target.network && target.network !== user.network)) {
          return { success: false, message: 'ไม่สามารถลบบัญชีนอกเครือข่ายหรือระดับเครือข่ายขึ้นไปได้' };
        }
      }
      if (actorTier === 3 && targetRoles.includes(ROLES.SUPER_ADMIN)) {
        return { success: false, message: 'แอดมินระดับเขตพื้นที่ไม่สามารถลบบัญชีแอดมินสูงสุดได้' };
      }
    }
    try {
      if (!isMockFirebase) {
        await ensureActiveFirebaseSession(user);
      }
      await firestoreService.deleteUserDoc(uid, { throwOnError: true });
    } catch (err) {
      return {
        success: false,
        message: `ไม่สามารถลบบัญชีจากฐานข้อมูลได้ (${err?.code || 'permission-denied'})`,
      };
    }
    setAllUsers(prev => prev.filter(u => u.uid !== uid));
    return { success: true };
  }, [user, allUsers]);

  // District Admin or Super Admin appoints a Network Admin
  const appointNetworkAdmin = useCallback(async (data) => {
    const trimmedEmail = (data.email || '').trim();
    const trimmedLoginId = (data.loginId || trimmedEmail).trim();
    const trimmedPw = (data.password || '').trim();
    const trimmedLinkedGmail = String(data.linkedGmail || '').trim().toLowerCase();
    const autoLinkedGmail = (trimmedLinkedGmail || (isGmailAddress(trimmedEmail) ? trimmedEmail : '')).trim().toLowerCase();
    if (autoLinkedGmail && !isGmailAddress(autoLinkedGmail)) {
      return { success: false, message: 'ช่องผูก Gmail ต้องเป็นบัญชี @gmail.com เท่านั้น' };
    }
    if (trimmedPw.length < 6) {
      return { success: false, message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' };
    }
    const conflictMessage = findAccountConflict(allUsers, {
      loginId: trimmedLoginId,
      email: trimmedEmail,
      linkedGmail: autoLinkedGmail,
    });
    if (conflictMessage) {
      return { success: false, message: conflictMessage };
    }

    if (!isMockFirebase) {
      const sessionReady = await ensureActiveFirebaseSession(user);
      if (!auth?.currentUser || !sessionReady) {
        return {
          success: false,
          message: 'เซสชันยืนยันตัวตนกับฐานข้อมูลยังไม่พร้อม กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ก่อนลองอีกครั้ง',
        };
      }
    }

    const authEmail = toCanonicalAuthEmail(trimmedLoginId || trimmedEmail);
    const prov = await provisionRotatedFirebaseAuthUser(authEmail, trimmedPw);
    if (!isMockFirebase && !prov?.ok) {
      return {
        success: false,
        message: `ไม่สามารถสร้างบัญชีล็อกอินได้ (${prov?.errorCode || 'กรุณาลองใหม่'})`,
      };
    }

    const finalAuthEmail = prov?.authEmail || authEmail;
    const enriched = {
      uid: `net-${Date.now()}`,
      email: trimmedEmail || autoLinkedGmail || `${trimmedLoginId}@silapa.go.th`,
      authEmail: finalAuthEmail,
      ...(prov?.authUid ? { authUid: prov.authUid } : {}),
      ...(autoLinkedGmail ? { linkedGmail: autoLinkedGmail } : {}),
      loginId: trimmedLoginId,
      displayName: (data.displayName || '').trim(),
      role: ROLES.NETWORK_ADMIN,
      roles: [ROLES.NETWORK_ADMIN],
      network: data.network,
      status: 'active',
      appointedBy: user?.displayName || 'แอดมินเขตพื้นที่',
      createdAt: new Date().toISOString(),
    };

    try {
      await firestoreService.saveUser(enriched, { throwOnError: true });
      await firestoreService.saveLoginLookup(trimmedLoginId, finalAuthEmail);
    } catch (err) {
      return {
        success: false,
        message: `ไม่สามารถบันทึกแอดมินเครือข่ายลงฐานข้อมูลได้ (${err?.code || 'permission-denied'}) กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่`,
      };
    }

    setAllUsers(prev => [...prev, enriched]);
    return { success: true, user: enriched };
  }, [allUsers, user]);

  const updateAppointedUser = useCallback(async (uid, data) => {
    try {
      await firestoreService.updateUserDoc(uid, data, { throwOnError: true });
      setAllUsers(prev => prev.map(u => u.uid === uid ? { ...u, ...data } : u));
      return { success: true };
    } catch (err) {
      return { success: false, message: `ไม่สามารถบันทึกข้อมูลได้ (${err?.code || 'permission-denied'})` };
    }
  }, []);

  const deleteAppointedUser = useCallback(async (uid) => {
    try {
      await firestoreService.deleteUserDoc(uid, { throwOnError: true });
      setAllUsers(prev => prev.filter(u => u.uid !== uid));
      return { success: true };
    } catch (err) {
      return { success: false, message: `ไม่สามารถลบบัญชีได้ (${err?.code || 'permission-denied'})` };
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setAllUsers([]);
    try {
      localStorage.removeItem('silapa_auth_user');
      localStorage.removeItem('silapa_all_users');
    } catch {}
    if (auth && !isMockFirebase) {
      signOut(auth).catch(() => {});
    }
  }, []);

  const mapGoogleError = (err) => {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'ยกเลิกการเลือกบัญชี Google แล้ว';
    }
    if (code === 'auth/popup-blocked') {
      return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่อีกครั้ง';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Console (Authentication → Sign-in method)';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication (Authorized domains)';
    }
    return `เชื่อมต่อบัญชี Google ไม่สำเร็จ (${err?.message || code || 'ไม่ทราบสาเหตุ'})`;
  };

  // Sign in via Google (Gmail) for approved accounts whose Gmail was linked by Admin or self (for staff/admins)
  const loginWithGoogle = useCallback(async (options = {}) => {
    const expectedPortalRole = String(options?.expectedPortalRole || '').trim();
    if (!auth || !googleProvider || isMockFirebase) {
      return { success: false, message: 'ระบบยังไม่เชื่อมต่อ Firebase Auth สำหรับการเข้าสู่ระบบด้วย Google' };
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const googleEmail = (cred?.user?.email || '').trim().toLowerCase();
      const googleUid = cred?.user?.uid || '';
      const googlePhotoURL = cred?.user?.photoURL || '';
      if (!googleEmail) {
        return { success: false, message: 'ไม่พบอีเมลจากบัญชี Google ที่เลือก' };
      }

      // Scoped lookup: query ONLY this Google user's own account record(s)
      const ownDocs = await firestoreService.getMyUserDocs(cred.user);
      const pool = [...ownDocs];
      if (googleEmail === 'sivapol7898@gmail.com' && !pool.some((u) => getUserRoles(u).includes(ROLES.SUPER_ADMIN))) {
        pool.unshift({ ...DEMO_USERS[0], status: 'active' });
      }

      const found =
        (googleEmail === 'sivapol7898@gmail.com'
          ? pool.find((u) => getUserRoles(u).includes(ROLES.SUPER_ADMIN) && u.status !== 'suspended' && u.status !== 'rejected')
          : null) ||
        pool.find((u) => u.linkedGmail && u.linkedGmail.trim().toLowerCase() === googleEmail && u.status === 'active') ||
        pool.find((u) => u.linkedGmail && u.linkedGmail.trim().toLowerCase() === googleEmail) ||
        pool.find((u) => u.email && u.email.trim().toLowerCase() === googleEmail) ||
        null;

      if (!found) {
        signOut(auth).catch(() => {});
        if (expectedPortalRole === 'super_admin') {
          return {
            success: false,
            message: `ไม่พบบัญชีผู้ดูแลระบบสูงสุด (Super Admin) ที่ได้รับแต่งตั้งและผูกกับ Gmail "${googleEmail}"`,
          };
        }
        if (expectedPortalRole === 'district') {
          return {
            success: false,
            message: `ไม่พบบัญชีแอดมินระดับเขตพื้นที่การศึกษาที่ได้รับแต่งตั้งและผูกกับ Gmail "${googleEmail}"`,
          };
        }
        return {
          success: false,
          message: `ไม่พบบัญชีที่อนุมัติและผูกกับ Gmail "${googleEmail}"\n(สำหรับโรงเรียน: กรุณาสมัครแอดมินโรงเรียนพร้อมแจ้ง Gmail แล้วรอแอดมินเครือข่าย/เขตพื้นที่อนุมัติ)`,
        };
      }

      if (found.status === 'pending') {
        signOut(auth).catch(() => {});
        return {
          success: false,
          message: 'บัญชีแอดมินโรงเรียนของคุณกำลังรอการอนุมัติและผูก Gmail จากแอดมินเครือข่าย / แอดมินเขตพื้นที่ / แอดมินสูงสุด',
        };
      }
      if (found.status === 'suspended') {
        signOut(auth).catch(() => {});
        return { success: false, message: 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมินเครือข่ายหรือแอดมินสูงสุด' };
      }
      if (found.status === 'rejected') {
        signOut(auth).catch(() => {});
        return { success: false, message: 'คำขอลงทะเบียนบัญชีนี้ถูกปฏิเสธ กรุณาติดต่อแอดมินเครือข่ายหรือสมัครใหม่' };
      }

      const { password: _pw, passwordHash: _ph, ...rawUser } = found;
      const roles = getUserRoles(rawUser);
      const safeUser = {
        ...rawUser,
        linkedGmail: rawUser.linkedGmail || googleEmail,
        googleUid: rawUser.googleUid || googleUid || '',
        googlePhotoURL: googlePhotoURL || rawUser.googlePhotoURL || '',
        roles,
        role: getPrimaryRole(roles) || rawUser.role,
        loginMethod: 'google',
      };

      const portalRoleCheck = validateAccountLoginPortalRole({
        user: safeUser,
        selectedRole: expectedPortalRole,
      });
      if (!portalRoleCheck.ok) {
        signOut(auth).catch(() => {});
        return {
          success: false,
          roleMismatch: true,
          ...portalRoleCheck,
          accountSummary: {
            displayName: safeUser.displayName || safeUser.schoolName || safeUser.email || '',
            network: safeUser.network || '',
            schoolName: safeUser.schoolName || '',
            roles,
          },
        };
      }

      if (googlePhotoURL && (found.googlePhotoURL !== googlePhotoURL || !found.googleUid)) {
        const patch = {
          googleUid: googleUid || found.googleUid || '',
          googlePhotoURL,
        };
        firestoreService.updateUserDoc(found.uid, patch).catch(() => {});
      }

      if (cred?.user) {
        await syncAuthProfile(cred.user, safeUser);
        await loadScopedUsers(safeUser, cred.user);
      }
      setUser(safeUser);
      safeWriteLS('silapa_auth_user', safeUser);
      return { success: true, user: safeUser };
    } catch (err) {
      return { success: false, message: mapGoogleError(err) };
    }
  }, [loadScopedUsers]);

  // Appointed admins & scorers can bind/change/unbind Gmail anytime.
  // Approved school_admin accounts can self-bind FIRST-TIME ONLY (when linkedGmail is empty);
  // changing or unbinding an existing school Gmail requires Network / District / Super Admin.
  const canSelfManageGmail = useMemo(
    () =>
      effectiveRoles.some((r) =>
        [ROLES.SUPER_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.NETWORK_ADMIN, ROLES.SCORER].includes(r)
      ),
    [effectiveRoles]
  );

  const canSelfBindGmail = useMemo(
    () =>
      canSelfManageGmail ||
      (effectiveRoles.includes(ROLES.SCHOOL_ADMIN) && !user?.linkedGmail),
    [canSelfManageGmail, effectiveRoles, user?.linkedGmail]
  );

  const canSelfUnbindGmail = canSelfManageGmail;

  // Self-service bind Gmail via verified Google Popup ONLY (no manual email entry)
  const linkMyGmail = useCallback(async () => {
    if (!user?.uid) {
      return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการผูกบัญชี Gmail' };
    }
    if (!canSelfBindGmail) {
      return {
        success: false,
        message: 'บัญชีโรงเรียนผูก Gmail ไว้แล้ว หากต้องการเปลี่ยนหรือยกเลิก กรุณาติดต่อแอดมินเครือข่าย / แอดมินเขตพื้นที่ / แอดมินสูงสุด',
      };
    }
    if (!auth || !googleProvider || isMockFirebase) {
      return { success: false, message: 'ระบบยังไม่เชื่อมต่อ Firebase Auth สำหรับยืนยันตัวตนผ่าน Google' };
    }

    let linkedGmail = '';
    let googleUid = user.googleUid || '';
    let googlePhotoURL = user.googlePhotoURL || '';

    const verifyRes = await verifyGoogleAccountForLinking();
    if (!verifyRes.ok) {
      if (verifyRes.errorCode === 'auth/missing-email') {
        return { success: false, message: 'ไม่พบอีเมลจากบัญชี Google ที่เลือก' };
      }
      return { success: false, message: mapGoogleError(verifyRes.error || { code: verifyRes.errorCode }) };
    }
    linkedGmail = verifyRes.email;
    googleUid = verifyRes.uid;
    googlePhotoURL = verifyRes.photoURL;

    const conflict = allUsers.find(
      (u) => u.uid !== user.uid && u.linkedGmail && u.linkedGmail.trim().toLowerCase() === linkedGmail
    );
    if (conflict) {
      return {
        success: false,
        message: `อีเมล ${linkedGmail} ถูกผูกไว้กับบัญชี "${conflict.displayName || conflict.loginId}" แล้ว`,
      };
    }

    const patch = {
      linkedGmail,
      googleUid,
      googlePhotoURL,
      gmailLinkedAt: new Date().toISOString(),
    };

    try {
      await ensureActiveFirebaseSession(user);
      await firestoreService.updateUserDoc(user.uid, patch, { throwOnError: true });
    } catch (err) {
      return {
        success: false,
        message: 'ไม่สามารถบันทึกการผูก Gmail ลงฐานข้อมูลได้ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ก่อนลองอีกครั้ง',
      };
    }

    const existing = allUsers.find((u) => u.uid === user.uid);
    const fullRecord = { ...(existing || user), ...patch, status: (existing || user).status || 'active' };

    setAllUsers((prev) => {
      const has = prev.some((u) => u.uid === user.uid);
      return has
        ? prev.map((u) => (u.uid === user.uid ? fullRecord : u))
        : [...prev, fullRecord];
    });

    const { password: _pw, ...safeCurrent } = user;
    const nextUser = { ...safeCurrent, ...patch };
    setUser(nextUser);
    safeWriteLS('silapa_auth_user', nextUser);

    return { success: true, email: linkedGmail };
  }, [user, allUsers, canSelfBindGmail]);

  const unlinkMyGmail = useCallback(async () => {
    if (!user?.uid) return { success: false };
    if (!canSelfUnbindGmail) {
      return {
        success: false,
        message: 'บัญชีโรงเรียนไม่สามารถยกเลิกการผูก Gmail ด้วยตนเองได้ กรุณาแจ้งแอดมินเครือข่าย / แอดมินเขตพื้นที่ / แอดมินสูงสุด',
      };
    }
    const patch = {
      linkedGmail: '',
      googleUid: '',
      googlePhotoURL: '',
      gmailLinkedAt: '',
    };
    try {
      await ensureActiveFirebaseSession(user);
      await firestoreService.updateUserDoc(user.uid, patch, { throwOnError: true });
    } catch {
      return {
        success: false,
        message: 'ไม่สามารถยกเลิกการผูก Gmail ในฐานข้อมูลได้ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่ก่อนลองอีกครั้ง',
      };
    }
    setAllUsers((prev) => prev.map((u) => (u.uid === user.uid ? { ...u, ...patch } : u)));
    const nextUser = { ...user, ...patch };
    setUser(nextUser);
    safeWriteLS('silapa_auth_user', nextUser);
    return { success: true };
  }, [user, canSelfUnbindGmail]);

  const value = {
    user,
    allUsers,
    login,
    loginWithGoogle,
    linkMyGmail,
    unlinkMyGmail,
    canSelfBindGmail,
    canSelfUnbindGmail,
    register,
    logout,
    approveUser,
    rejectUser,
    createUser,
    updateUser,
    deleteUser,
    appointNetworkAdmin,
    updateAppointedUser,
    deleteAppointedUser,
    loading: false,

    // Multi-role & effective role helpers
    effectiveRole,
    effectiveRoles,
    roleMeta: ROLE_META[effectiveRole] || null,
    isSimulating: false,
    simulatedRole: null,
    hasRole:         (r) => effectiveRoles.includes(r),

    // Convenience helpers
    isAdmin:          effectiveTier >= 1,
    isScorer:         effectiveRoles.includes(ROLES.SCORER),
    canScoreTasks:    effectiveTier >= 2 || effectiveRoles.includes(ROLES.SCORER),
    canRegisterSchool: effectiveTier >= 2 || effectiveRoles.includes(ROLES.SCHOOL_ADMIN),
    isSchoolAdmin:    effectiveRoles.includes(ROLES.SCHOOL_ADMIN) && effectiveTier === 1,
    isNetworkAdmin:   hasMinRole(effectiveRoles, ROLES.NETWORK_ADMIN),
    isDistrictAdmin:  hasMinRole(effectiveRoles, ROLES.DISTRICT_ADMIN),
    isSuperAdmin:     effectiveRoles.includes(ROLES.SUPER_ADMIN),
    canManageAll:     hasMinRole(effectiveRoles, ROLES.DISTRICT_ADMIN),
    canEditNetworkData: (networkName = '') => canUserEditNetworkData(user, networkName),
    can:              (feature) => canAccess(effectiveRoles, feature),
    getDefaultLanding: () => getDefaultLanding({ roles: effectiveRoles, role: effectiveRole }),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
