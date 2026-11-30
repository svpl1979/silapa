import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { SCHOOLS_LIST } from '../data/schoolsData.js';
import { auth, googleProvider, isMockFirebase } from '../firebase/config';
import * as firestoreService from '../firebase/firestore';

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

const isGmailAddress = (email) => /@(gmail|googlemail)\.com$/i.test((email || '').trim());

const findAccountConflict = (users, { loginId = '', email = '', excludeUid = null, verb = 'ถูกใช้งานแล้วโดยบัญชี' }) => {
  const normLogin = (loginId || '').trim().toLowerCase();
  const normEmail = (email || '').trim().toLowerCase();

  if (normLogin) {
    const loginConflict = users.find(
      (u) => u.uid !== excludeUid && u.loginId && u.loginId.trim().toLowerCase() === normLogin
    );
    if (loginConflict) {
      return `ชื่อผู้ใช้ (Login ID) "${loginId.trim()}" ${verb} "${loginConflict.displayName || loginConflict.uid}" กรุณาเปลี่ยนชื่อผู้ใช้ใหม่`;
    }
  }

  if (normEmail) {
    const emailConflict = users.find(
      (u) =>
        u.uid !== excludeUid &&
        ((u.email && u.email.trim().toLowerCase() === normEmail) ||
          (u.linkedGmail && u.linkedGmail.trim().toLowerCase() === normEmail))
    );
    if (emailConflict) {
      return `อีเมล "${email.trim()}" ${verb} "${emailConflict.displayName || emailConflict.loginId || emailConflict.uid}"`;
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

// Production default Super Admin only (179 schools log in via SCHOOLS_LIST; other admins are appointed in Firestore)
const LEGACY_DEMO_UIDS = new Set(['sch-demo', 'sch-1035430069', 'scorer-001', 'network-001', 'district-001', 'central-001']);
const DEMO_USERS = [
  {
    uid: 'super-001',
    email: 'admin@silapa.go.th',
    displayName: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
    role: ROLES.SUPER_ADMIN,
    roles: [ROLES.SUPER_ADMIN],
    password: 'admin1234',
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
    certificate_designer:   3, // district+
    view_all_schools:       3, // district+
    manage_competitions:    3, // district+
    manage_categories:      3, // district+
    manage_participants:    3, // district+
    manage_results:         3, // district+
    manage_committees:      3, // district+
    manage_all:             3, // district+
    user_management:        4, // super only
    system_settings:        4, // super only
    cloud_services:         4, // super only
    role_simulator:         4, // super only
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

  // Load persisted users from Firestore on mount and merge with Super Admin base record
  useEffect(() => {
    let active = true;
    const syncUsersFromFirestore = async () => {
      try {
        const remoteUsers = await firestoreService.getUsers();
        if (!active || !Array.isArray(remoteUsers) || remoteUsers.length === 0) return;

        let matchedForCurrentUser = null;
        setAllUsers(prev => {
          const map = new Map();
          DEMO_USERS.forEach(d => map.set(d.uid, { ...d, status: 'active' }));
          prev.forEach(u => {
            if (!LEGACY_DEMO_UIDS.has(u.uid) || u.linkedGmail) {
              map.set(u.uid, { ...(map.get(u.uid) || {}), ...u, status: u.status || 'active' });
            }
          });
          remoteUsers.forEach(r => {
            map.set(r.uid, { ...(map.get(r.uid) || {}), ...r, status: r.status || 'active' });
          });
          const cur = userRef.current;
          if (cur?.uid && map.has(cur.uid)) {
            matchedForCurrentUser = map.get(cur.uid);
          }
          return Array.from(map.values());
        });

        const cur = userRef.current;
        if (active && cur?.uid && matchedForCurrentUser) {
          const nextPhoto = matchedForCurrentUser.googlePhotoURL || cur.googlePhotoURL || '';
          const nextGmail = matchedForCurrentUser.linkedGmail || cur.linkedGmail || '';
          if (nextPhoto !== (cur.googlePhotoURL || '') || nextGmail !== (cur.linkedGmail || '')) {
            const nextUser = { ...cur, googlePhotoURL: nextPhoto, linkedGmail: nextGmail };
            setUser(nextUser);
            safeWriteLS('silapa_auth_user', nextUser);
          }
        }
      } catch (e) {
        console.warn('Failed to sync users from Firestore:', e);
      }
    };
    syncUsersFromFirestore();
    return () => { active = false; };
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

  useEffect(() => {
    if (isMockFirebase || !auth) return undefined;
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (active && fbUser) {
        syncPhotoFromFirebaseUser(fbUser);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncPhotoFromFirebaseUser]);

  useEffect(() => {
    if (!isMockFirebase && auth?.currentUser) {
      syncPhotoFromFirebaseUser(auth.currentUser);
    }
  }, [user?.uid, user?.linkedGmail, syncPhotoFromFirebaseUser]);

  // Persist allUsers changes to localStorage
  useEffect(() => {
    safeWriteLS('silapa_all_users', allUsers);
  }, [allUsers]);

  // simulatedRole: Super Admin can preview other roles' UX
  const [simulatedRole, setSimulatedRole] = useState(null);

  const login = useCallback((loginId, password) => {
    const trimmedId = (loginId || '').trim();
    const trimmedPw = (password || '').trim();

    if (!trimmedId) {
      return { success: false, message: 'กรุณาระบุชื่อผู้ใช้ หรือรหัสโรงเรียน (schoolId)' };
    }

    // 1. Check existing allUsers (registered accounts, appointed admins, or demo accounts)
    const found = allUsers.find(u => {
      const idMatch = (u.loginId && u.loginId.toLowerCase() === trimmedId.toLowerCase()) ||
                      (u.email && u.email.toLowerCase() === trimmedId.toLowerCase()) ||
                      (u.schoolId && u.schoolId === trimmedId) ||
                      (u.code && u.code === trimmedId);
      if (!idMatch) return false;

      const pwMatch = u.password === trimmedPw ||
                      (u.schoolId && trimmedPw === u.schoolId) ||
                      (trimmedId === u.schoolId && (trimmedPw === 'school1234' || trimmedPw === '123456'));
      return pwMatch;
    });

    if (found) {
      if (found.status === 'pending') {
        return { success: false, message: 'บัญชีของคุณกำลังรอการอนุมัติจากแอดมินเครือข่าย/เขตพื้นที่' };
      }
      if (found.status === 'suspended') {
        return { success: false, message: 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมินสูงสุด' };
      }
      if (found.status === 'rejected') {
        return { success: false, message: 'บัญชีนี้ถูกปฏิเสธการเข้าถึง' };
      }

      const { password: _pw, ...rawUser } = found;
      const roles = getUserRoles(rawUser);
      const safeUser = {
        ...rawUser,
        roles,
        role: getPrimaryRole(roles) || rawUser.role,
      };
      setUser(safeUser);
      setSimulatedRole(null);
      safeWriteLS('silapa_auth_user', safeUser);
      return { success: true, user: safeUser };
    }

    // 2. Direct school login via schoolId (from the official 179 schools list)
    const matchedSchool = SCHOOLS_LIST.find(
      s => s.id === trimmedId || s.code === trimmedId || (s.name && s.name.trim() === trimmedId)
    );

    if (matchedSchool) {
      const validSchoolPw = !trimmedPw ||
                            trimmedPw === matchedSchool.id ||
                            trimmedPw === matchedSchool.code ||
                            trimmedPw === 'school1234' ||
                            trimmedPw === '123456' ||
                            (matchedSchool.adminEmail && trimmedPw === matchedSchool.adminEmail);

      if (validSchoolPw) {
        const schoolUser = {
          uid: `sch-${matchedSchool.id}`,
          loginId: matchedSchool.id,
          schoolId: matchedSchool.id,
          code: matchedSchool.code || matchedSchool.id,
          email: matchedSchool.adminEmail || `${matchedSchool.id}@silapa.go.th`,
          displayName: `แอดมิน ${matchedSchool.name}`,
          role: ROLES.SCHOOL_ADMIN,
          roles: [ROLES.SCHOOL_ADMIN],
          schoolName: matchedSchool.name,
          network: matchedSchool.network,
          district: matchedSchool.district || '',
          size: matchedSchool.size || '',
          status: 'active',
          loginMethod: 'school_id'
        };

        setAllUsers(prev => {
          const exists = prev.some(u => u.schoolId === matchedSchool.id);
          if (exists) {
            return prev.map(u => {
              if (u.schoolId !== matchedSchool.id) return u;
              const mergedRoles = getUserRoles({ roles: [...getUserRoles(u), ROLES.SCHOOL_ADMIN] });
              return { ...u, ...schoolUser, roles: mergedRoles, role: getPrimaryRole(mergedRoles) };
            });
          }
          return [...prev, schoolUser];
        });

        setUser(schoolUser);
        setSimulatedRole(null);
        safeWriteLS('silapa_auth_user', schoolUser);
        return { success: true, user: schoolUser };
      } else {
        return {
          success: false,
          message: `รหัสผ่านไม่ถูกต้องสำหรับโรงเรียน ${matchedSchool.name}\n(รหัสผ่านเริ่มต้นคือ รหัสโรงเรียน ${matchedSchool.id} หรือ school1234)`
        };
      }
    }

    return {
      success: false,
      message: `ไม่พบชื่อผู้ใช้หรือรหัสโรงเรียน "${trimmedId}" ในระบบ สพป.ยโสธร เขต 1\n(สำหรับโรงเรียน: ใช้รหัสสถานศึกษา 10 หลัก เช่น 1035430001, 1035430069)`,
    };
  }, [allUsers]);

  const register = useCallback((data) => {
    if (allUsers.some(u => u.email === data.email)) {
      return { success: false, message: 'อีเมลนี้ถูกใช้งานแล้ว' };
    }

    const newUser = {
      uid: `u-${Date.now()}`,
      email: data.email,
      displayName: data.displayName,
      password: data.password,
      loginId: data.schoolId || data.email,
      schoolId: data.schoolId,
      code: data.schoolId,
      role: ROLES.SCHOOL_ADMIN,
      roles: [ROLES.SCHOOL_ADMIN],
      schoolName: data.schoolName,
      network: data.network,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    setAllUsers(prev => [...prev, newUser]);
    firestoreService.saveUser(newUser);
    return { success: true };
  }, [allUsers]);

  const approveUser = useCallback((uid) => {
    setAllUsers(prev => prev.map(u => u.uid === uid ? { ...u, status: 'active' } : u));
    firestoreService.updateUserDoc(uid, { status: 'active' });
  }, []);

  const rejectUser = useCallback((uid) => {
    setAllUsers(prev => prev.map(u => u.uid === uid ? { ...u, status: 'rejected' } : u));
    firestoreService.updateUserDoc(uid, { status: 'rejected' });
  }, []);

  // The "effective" roles for current session
  const effectiveRoles = useMemo(() => {
    if (simulatedRole) return [normalizeRoleKey(simulatedRole)].filter(Boolean);
    return getUserRoles(user);
  }, [simulatedRole, user]);

  const effectiveRole = useMemo(() => getPrimaryRole(effectiveRoles), [effectiveRoles]);
  const effectiveTier = ROLE_META[effectiveRole]?.tier ?? 0;
  const isSimulating = !!simulatedRole && simulatedRole !== user?.role;

  // Super Admin or Network Admin (Tier >= 2): Create account with single or multiple roles
  const createUser = useCallback((data) => {
    const trimmedName = (data.displayName || '').trim();
    const trimmedEmail = (data.email || '').trim();
    const trimmedLoginId = (data.loginId || trimmedEmail).trim();
    const trimmedPassword = (data.password || '').trim();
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

    // Network Admin guard: can only create school_admin / scorer in their own network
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

    const conflictMessage = findAccountConflict(allUsers, {
      loginId: trimmedLoginId,
      email: trimmedEmail,
    });
    if (conflictMessage) {
      return { success: false, message: conflictMessage };
    }

    const hasSchool = roles.includes(ROLES.SCHOOL_ADMIN);
    const hasNetworkScoped =
      hasSchool || roles.includes(ROLES.NETWORK_ADMIN) || roles.includes(ROLES.SCORER);
    const hasScorer = roles.includes(ROLES.SCORER);
    const resolvedNetwork = actorTier === 2 ? (user?.network || data.network || '') : (data.network || '');
    const autoLinkedGmail = (data.linkedGmail || (isGmailAddress(trimmedEmail) ? trimmedEmail : '')).trim().toLowerCase();

    const newUser = {
      uid: data.uid || `usr-${Date.now()}`,
      displayName: trimmedName,
      email: trimmedEmail || `${trimmedLoginId}@silapa.go.th`,
      ...(autoLinkedGmail ? { linkedGmail: autoLinkedGmail } : {}),
      loginId: trimmedLoginId,
      password: trimmedPassword,
      role: primaryRole,
      roles,
      status: data.status || 'active',
      schoolId: hasSchool ? (data.schoolId || '') : '',
      code: hasSchool ? (data.schoolId || '') : '',
      schoolName: hasSchool ? (data.schoolName || '') : '',
      network: hasNetworkScoped ? resolvedNetwork : '',
      assignedStage: hasScorer ? (data.assignedStage || 'network') : '',
      assignedGroups: hasScorer ? (Array.isArray(data.assignedGroups) ? data.assignedGroups : []) : [],
      assignedCompetitions: hasScorer
        ? (Array.isArray(data.assignedCompetitions) ? data.assignedCompetitions : [])
        : [],
      appointedBy: user?.displayName || 'ผู้ดูแลระบบ',
      createdAt: new Date().toISOString(),
    };

    setAllUsers(prev => [...prev, newUser]);
    firestoreService.saveUser(newUser);
    return { success: true, user: newUser };
  }, [allUsers, user]);

  // Full user/roles/assignment/profile/password/status update
  const updateUser = useCallback((uid, updates) => {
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

    if (actorTier === 2) {
      const targetCurrentRoles = getUserRoles(target);
      const targetMaxTier = Math.max(0, ...targetCurrentRoles.map(r => ROLE_META[r]?.tier ?? 0));
      if (targetMaxTier >= 2 || (user?.network && target.network && target.network !== user.network)) {
        return { success: false, message: 'แอดมินเครือข่ายแก้ไขได้เฉพาะบัญชีโรงเรียนและเจ้าหน้าที่กรอกคะแนนในเครือข่ายตนเอง' };
      }
      if (nextRoles.some(r => ![ROLES.SCHOOL_ADMIN, ROLES.SCORER].includes(r))) {
        return { success: false, message: 'แอดมินเครือข่ายไม่สามารถกำหนดบทบาทระดับเครือข่าย/เขตได้' };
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

    const conflictMessage = findAccountConflict(allUsers, {
      loginId: nextLoginId,
      email: nextEmail,
      excludeUid: uid,
      verb: 'ซ้ำกับบัญชี',
    });
    if (conflictMessage) {
      return { success: false, message: conflictMessage };
    }

    const sanitized = { ...updates };
    if (!sanitized.password || !String(sanitized.password).trim()) {
      delete sanitized.password;
    } else {
      sanitized.password = String(sanitized.password).trim();
    }
    if (sanitized.displayName !== undefined) sanitized.displayName = sanitized.displayName.trim();
    if (sanitized.email !== undefined) sanitized.email = nextEmail;
    if (sanitized.loginId !== undefined) sanitized.loginId = nextLoginId;
    if (sanitized.schoolId !== undefined) sanitized.code = sanitized.schoolId;
    if (updates.linkedGmail !== undefined) {
      sanitized.linkedGmail = String(updates.linkedGmail || '').trim().toLowerCase();
    } else if (
      updates.email !== undefined &&
      isGmailAddress(nextEmail) &&
      (!target.linkedGmail || target.linkedGmail.trim().toLowerCase() === (target.email || '').trim().toLowerCase())
    ) {
      sanitized.linkedGmail = nextEmail.toLowerCase();
    }

    sanitized.roles = nextRoles;
    sanitized.role = getPrimaryRole(nextRoles);

    const mergedUser = { ...target, ...sanitized };
    setAllUsers(prev => prev.map(u => u.uid === uid ? mergedUser : u));
    firestoreService.updateUserDoc(uid, mergedUser);

    if (user && user.uid === uid) {
      const { password: _pw, ...safeUser } = mergedUser;
      setUser(safeUser);
      safeWriteLS('silapa_auth_user', safeUser);
    }

    return { success: true, user: mergedUser };
  }, [allUsers, user]);

  // Delete user account (Super Admin or Network Admin within own scope)
  const deleteUser = useCallback((uid) => {
    if (user && uid === user.uid) {
      return { success: false, message: 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้' };
    }
    const target = allUsers.find(u => u.uid === uid);
    const actorTier = Math.max(0, ...getUserRoles(user).map(r => ROLE_META[r]?.tier ?? 0));
    if (actorTier < 2) {
      return { success: false, message: 'ไม่มีสิทธิ์ลบบัญชีผู้ใช้งาน' };
    }
    if (actorTier === 2 && target) {
      const targetMaxTier = Math.max(0, ...getUserRoles(target).map(r => ROLE_META[r]?.tier ?? 0));
      if (targetMaxTier >= 2 || (user?.network && target.network && target.network !== user.network)) {
        return { success: false, message: 'ไม่สามารถลบบัญชีนอกเครือข่ายหรือระดับเครือข่ายขึ้นไปได้' };
      }
    }
    setAllUsers(prev => prev.filter(u => u.uid !== uid));
    firestoreService.deleteUserDoc(uid);
    return { success: true };
  }, [user, allUsers]);

  // District Admin or Super Admin appoints a Network Admin
  const appointNetworkAdmin = useCallback((data) => {
    const trimmedEmail = (data.email || '').trim();
    const trimmedLoginId = (data.loginId || trimmedEmail).trim();
    const conflictMessage = findAccountConflict(allUsers, {
      loginId: trimmedLoginId,
      email: trimmedEmail,
    });
    if (conflictMessage) {
      return { success: false, message: conflictMessage };
    }

    const autoLinkedGmail = isGmailAddress(trimmedEmail) ? trimmedEmail.toLowerCase() : '';
    const newAdmin = {
      uid: `net-${Date.now()}`,
      email: trimmedEmail,
      ...(autoLinkedGmail ? { linkedGmail: autoLinkedGmail } : {}),
      loginId: trimmedLoginId,
      displayName: (data.displayName || '').trim(),
      password: data.password,
      role: ROLES.NETWORK_ADMIN,
      roles: [ROLES.NETWORK_ADMIN],
      network: data.network,
      status: 'active',
      appointedBy: user?.displayName || 'แอดมินเขตพื้นที่',
      createdAt: new Date().toISOString(),
    };

    setAllUsers(prev => [...prev, newAdmin]);
    firestoreService.saveUser(newAdmin);
    return { success: true, user: newAdmin };
  }, [allUsers, user]);

  const updateAppointedUser = useCallback((uid, data) => {
    setAllUsers(prev => prev.map(u => u.uid === uid ? { ...u, ...data } : u));
    firestoreService.updateUserDoc(uid, data);
    return { success: true };
  }, []);

  const deleteAppointedUser = useCallback((uid) => {
    setAllUsers(prev => prev.filter(u => u.uid !== uid));
    firestoreService.deleteUserDoc(uid);
    return { success: true };
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setSimulatedRole(null);
    try { localStorage.removeItem('silapa_auth_user'); } catch {}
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

  // Sign in via Google (Gmail) for any account that linked its Gmail (including Super Admin, District, Network, School, Scorer)
  const loginWithGoogle = useCallback(async () => {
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

      // Fetch latest users from Firestore as well so cross-device linking always resolves
      let pool = [...allUsers];
      try {
        const remote = await firestoreService.getUsers();
        if (Array.isArray(remote) && remote.length > 0) {
          const map = new Map();
          DEMO_USERS.forEach((d) => map.set(d.uid, { ...d, status: 'active' }));
          pool.forEach((u) => map.set(u.uid, { ...(map.get(u.uid) || {}), ...u }));
          remote.forEach((r) => map.set(r.uid, { ...(map.get(r.uid) || {}), ...r, status: r.status || 'active' }));
          pool = Array.from(map.values());
          setAllUsers(pool);
        }
      } catch {}

      let found = pool.find(
        (u) =>
          (u.linkedGmail && u.linkedGmail.trim().toLowerCase() === googleEmail) ||
          (u.email && u.email.trim().toLowerCase() === googleEmail)
      );

      if (!found) {
        const matchedSchool = SCHOOLS_LIST.find(
          (s) => s.adminEmail && s.adminEmail.trim().toLowerCase() === googleEmail
        );
        if (matchedSchool) {
          found = {
            uid: `sch-${matchedSchool.id}`,
            loginId: matchedSchool.id,
            schoolId: matchedSchool.id,
            code: matchedSchool.code || matchedSchool.id,
            email: matchedSchool.adminEmail,
            linkedGmail: googleEmail,
            displayName: `แอดมิน ${matchedSchool.name}`,
            role: ROLES.SCHOOL_ADMIN,
            roles: [ROLES.SCHOOL_ADMIN],
            schoolName: matchedSchool.name,
            network: matchedSchool.network,
            district: matchedSchool.district || '',
            size: matchedSchool.size || '',
            status: 'active',
            loginMethod: 'google',
          };
        }
      }

      if (!found) {
        signOut(auth).catch(() => {});
        return {
          success: false,
          message: `ไม่พบบัญชีผู้ใช้ที่ผูกกับ Gmail "${googleEmail}"\nกรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้/รหัสผ่านก่อน แล้วกดผูกบัญชี Gmail ที่ชื่อบัญชีมุมขวาบน`,
        };
      }

      if (found.status === 'pending') {
        return { success: false, message: 'บัญชีของคุณกำลังรอการอนุมัติจากแอดมินเครือข่าย/เขตพื้นที่' };
      }
      if (found.status === 'suspended') {
        return { success: false, message: 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมินสูงสุด' };
      }
      if (found.status === 'rejected') {
        return { success: false, message: 'บัญชีนี้ถูกปฏิเสธการเข้าถึง' };
      }

      const { password: _pw, ...rawUser } = found;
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

      if (
        googlePhotoURL &&
        (found.googlePhotoURL !== googlePhotoURL || !found.linkedGmail || !found.googleUid)
      ) {
        const patch = {
          linkedGmail: safeUser.linkedGmail,
          googleUid: googleUid || found.googleUid || '',
          googlePhotoURL,
        };
        setAllUsers((prev) => {
          const exists = prev.some((u) => u.uid === found.uid);
          return exists
            ? prev.map((u) => (u.uid === found.uid ? { ...u, ...patch } : u))
            : [...prev, { ...found, ...patch }];
        });
        firestoreService.updateUserDoc(found.uid, patch).catch(() => {});
      }

      setUser(safeUser);
      setSimulatedRole(null);
      safeWriteLS('silapa_auth_user', safeUser);
      return { success: true, user: safeUser };
    } catch (err) {
      return { success: false, message: mapGoogleError(err) };
    }
  }, [allUsers]);

  // Self-service bind Gmail to current logged-in user (Super Admin / District / Network / School / Scorer)
  const linkMyGmail = useCallback(async (manualEmail = '') => {
    if (!user?.uid) {
      return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนดำเนินการผูกบัญชี Gmail' };
    }

    let linkedGmail = '';
    let googleUid = user.googleUid || '';
    let googlePhotoURL = user.googlePhotoURL || '';

    const trimmedManual = (manualEmail || '').trim().toLowerCase();
    if (trimmedManual) {
      if (!trimmedManual.includes('@') || !trimmedManual.includes('.')) {
        return { success: false, message: 'รูปแบบอีเมลไม่ถูกต้อง กรุณาระบุอีเมลให้ครบถ้วน' };
      }
      linkedGmail = trimmedManual;
    } else {
      if (!auth || !googleProvider || isMockFirebase) {
        return { success: false, message: 'ไม่สามารถเปิดป๊อปอัป Google ได้ กรุณากรอกอีเมล Gmail ด้วยตนเองด้านล่างแทน' };
      }
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        linkedGmail = (cred?.user?.email || '').trim().toLowerCase();
        googleUid = cred?.user?.uid || '';
        googlePhotoURL = cred?.user?.photoURL || '';
        if (!linkedGmail) {
          return { success: false, message: 'ไม่พบอีเมลจากบัญชี Google ที่เลือก' };
        }
      } catch (err) {
        return { success: false, message: mapGoogleError(err) };
      }
    }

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

    const existing = allUsers.find((u) => u.uid === user.uid);
    const fullRecord = { ...(existing || user), ...patch, status: (existing || user).status || 'active' };

    setAllUsers((prev) => {
      const has = prev.some((u) => u.uid === user.uid);
      return has
        ? prev.map((u) => (u.uid === user.uid ? fullRecord : u))
        : [...prev, fullRecord];
    });
    await firestoreService.saveUser(fullRecord);

    const { password: _pw, ...safeCurrent } = user;
    const nextUser = { ...safeCurrent, ...patch };
    setUser(nextUser);
    safeWriteLS('silapa_auth_user', nextUser);

    return { success: true, email: linkedGmail };
  }, [user, allUsers]);

  const unlinkMyGmail = useCallback(async () => {
    if (!user?.uid) return { success: false };
    const patch = {
      linkedGmail: '',
      googleUid: '',
      googlePhotoURL: '',
      gmailLinkedAt: '',
    };
    setAllUsers((prev) => prev.map((u) => (u.uid === user.uid ? { ...u, ...patch } : u)));
    await firestoreService.updateUserDoc(user.uid, patch);
    const nextUser = { ...user, ...patch };
    setUser(nextUser);
    safeWriteLS('silapa_auth_user', nextUser);
    return { success: true };
  }, [user]);

  // Super Admin simulates viewing as another role
  const switchSimulatedRole = useCallback((role) => {
    if (getUserRoles(user).includes(ROLES.SUPER_ADMIN)) {
      setSimulatedRole(role);
    }
  }, [user]);

  const stopSimulating = useCallback(() => setSimulatedRole(null), []);

  const value = {
    user,
    allUsers,
    login,
    loginWithGoogle,
    linkMyGmail,
    unlinkMyGmail,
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
    isSimulating,
    simulatedRole,
    switchSimulatedRole,
    stopSimulating,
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
