import { getNetworkScheduleStatus } from './scheduleUtils';

export const NETWORK_COLOR_THEMES = [
  {
    id: 'royal_blue',
    heroGradient: 'from-[#1E3A8A]/88 via-[#2563EB]/82 to-[#0EA5E9]/82',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(37,99,235,0.34)]',
    emblemGradient: 'from-blue-600 to-sky-500',
    emblemText: 'text-blue-700',
    cardBg: 'bg-gradient-to-br from-white/95 via-blue-50/90 to-sky-100/80',
    cardBorder: 'border-blue-200/90 hover:border-blue-400',
    cardBorderActive: 'border-blue-500 ring-2 ring-blue-200/60',
    cardShadow: 'shadow-[0_12px_28px_-10px_rgba(37,99,235,0.20)] hover:shadow-[0_18px_38px_-10px_rgba(37,99,235,0.32)]',
    cardShadowActive: 'shadow-[0_14px_34px_-10px_rgba(37,99,235,0.30)] hover:shadow-[0_20px_44px_-10px_rgba(37,99,235,0.40)]',
    orbGlow: 'bg-blue-400/25',
    dividerBorder: 'border-blue-200/70',
    softBox: 'bg-blue-50/65 border-blue-200/70',
    accentText: 'text-blue-700',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    ctaPill: 'bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white shadow-sm shadow-blue-500/25',
    softPill: 'bg-white/92 text-blue-700 border-blue-200/90 hover:bg-blue-600 hover:text-white hover:border-blue-600',
    submitGradient: 'from-[#1E3A8A] via-[#2563EB] to-[#0EA5E9]',
  },
  {
    id: 'indigo_violet',
    heroGradient: 'from-[#312E81]/88 via-[#4F46E5]/82 to-[#8B5CF6]/82',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(79,70,229,0.34)]',
    emblemGradient: 'from-indigo-600 to-violet-500',
    emblemText: 'text-indigo-700',
    cardBg: 'bg-gradient-to-br from-white/95 via-indigo-50/90 to-violet-100/80',
    cardBorder: 'border-indigo-200/90 hover:border-indigo-400',
    cardBorderActive: 'border-indigo-500 ring-2 ring-indigo-200/60',
    cardShadow: 'shadow-[0_12px_28px_-10px_rgba(79,70,229,0.20)] hover:shadow-[0_18px_38px_-10px_rgba(79,70,229,0.32)]',
    cardShadowActive: 'shadow-[0_14px_34px_-10px_rgba(79,70,229,0.30)] hover:shadow-[0_20px_44px_-10px_rgba(79,70,229,0.40)]',
    orbGlow: 'bg-indigo-400/25',
    dividerBorder: 'border-indigo-200/70',
    softBox: 'bg-indigo-50/65 border-indigo-200/70',
    accentText: 'text-indigo-700',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    ctaPill: 'bg-gradient-to-r from-indigo-600 to-violet-500 hover:from-indigo-700 hover:to-violet-600 text-white shadow-sm shadow-indigo-500/25',
    softPill: 'bg-white/92 text-indigo-700 border-indigo-200/90 hover:bg-indigo-600 hover:text-white hover:border-indigo-600',
    submitGradient: 'from-[#312E81] via-[#4F46E5] to-[#8B5CF6]',
  },
  {
    id: 'rose_pink',
    heroGradient: 'from-[#9F1239]/85 via-[#E11D48]/80 to-[#EC4899]/80',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(225,29,72,0.32)]',
    emblemGradient: 'from-rose-500 to-pink-500',
    emblemText: 'text-rose-700',
    cardBg: 'bg-gradient-to-br from-white/95 via-rose-50/90 to-pink-100/80',
    cardBorder: 'border-rose-200/90 hover:border-rose-400',
    cardBorderActive: 'border-rose-500 ring-2 ring-rose-200/60',
    cardShadow: 'shadow-[0_12px_28px_-10px_rgba(225,29,72,0.18)] hover:shadow-[0_18px_38px_-10px_rgba(225,29,72,0.30)]',
    cardShadowActive: 'shadow-[0_14px_34px_-10px_rgba(225,29,72,0.28)] hover:shadow-[0_20px_44px_-10px_rgba(225,29,72,0.38)]',
    orbGlow: 'bg-rose-400/25',
    dividerBorder: 'border-rose-200/70',
    softBox: 'bg-rose-50/65 border-rose-200/70',
    accentText: 'text-rose-700',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    ctaPill: 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white shadow-sm shadow-rose-500/25',
    softPill: 'bg-white/92 text-rose-700 border-rose-200/90 hover:bg-rose-500 hover:text-white hover:border-rose-500',
    submitGradient: 'from-[#9F1239] via-[#E11D48] to-[#EC4899]',
  },
  {
    id: 'ocean_cyan',
    heroGradient: 'from-[#0C4A6E]/88 via-[#0284C7]/82 to-[#06B6D4]/80',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(2,132,199,0.34)]',
    emblemGradient: 'from-sky-600 to-cyan-500',
    emblemText: 'text-sky-700',
    cardBg: 'bg-gradient-to-br from-white/95 via-sky-50/90 to-cyan-100/80',
    cardBorder: 'border-sky-200/90 hover:border-sky-400',
    cardBorderActive: 'border-sky-500 ring-2 ring-sky-200/60',
    cardShadow: 'shadow-[0_12px_28px_-10px_rgba(2,132,199,0.20)] hover:shadow-[0_18px_38px_-10px_rgba(2,132,199,0.32)]',
    cardShadowActive: 'shadow-[0_14px_34px_-10px_rgba(2,132,199,0.30)] hover:shadow-[0_20px_44px_-10px_rgba(2,132,199,0.40)]',
    orbGlow: 'bg-cyan-400/25',
    dividerBorder: 'border-sky-200/70',
    softBox: 'bg-sky-50/65 border-sky-200/70',
    accentText: 'text-sky-700',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    ctaPill: 'bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-700 hover:to-cyan-600 text-white shadow-sm shadow-sky-500/25',
    softPill: 'bg-white/92 text-sky-700 border-sky-200/90 hover:bg-sky-600 hover:text-white hover:border-sky-600',
    submitGradient: 'from-[#0C4A6E] via-[#0284C7] to-[#06B6D4]',
  },
  {
    id: 'sunset_coral',
    heroGradient: 'from-[#9A3412]/85 via-[#EA580C]/80 to-[#F59E0B]/82',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(234,88,12,0.32)]',
    emblemGradient: 'from-orange-500 to-amber-500',
    emblemText: 'text-orange-700',
    cardBg: 'bg-gradient-to-br from-white/95 via-orange-50/90 to-amber-100/80',
    cardBorder: 'border-orange-200/90 hover:border-orange-400',
    cardBorderActive: 'border-orange-500 ring-2 ring-orange-200/60',
    cardShadow: 'shadow-[0_12px_28px_-10px_rgba(234,88,12,0.18)] hover:shadow-[0_18px_38px_-10px_rgba(234,88,12,0.30)]',
    cardShadowActive: 'shadow-[0_14px_34px_-10px_rgba(234,88,12,0.28)] hover:shadow-[0_20px_44px_-10px_rgba(234,88,12,0.38)]',
    orbGlow: 'bg-amber-400/25',
    dividerBorder: 'border-orange-200/70',
    softBox: 'bg-orange-50/65 border-orange-200/70',
    accentText: 'text-orange-700',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    ctaPill: 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-sm shadow-orange-500/25',
    softPill: 'bg-white/92 text-orange-700 border-orange-200/90 hover:bg-orange-500 hover:text-white hover:border-orange-500',
    submitGradient: 'from-[#9A3412] via-[#EA580C] to-[#F59E0B]',
  },
  {
    id: 'orchid_purple',
    heroGradient: 'from-[#581C87]/88 via-[#7C3AED]/82 to-[#D946EF]/80',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(124,58,237,0.34)]',
    emblemGradient: 'from-purple-600 to-fuchsia-500',
    emblemText: 'text-purple-700',
    cardBg: 'bg-gradient-to-br from-white/95 via-purple-50/90 to-fuchsia-100/80',
    cardBorder: 'border-purple-200/90 hover:border-purple-400',
    cardBorderActive: 'border-purple-500 ring-2 ring-purple-200/60',
    cardShadow: 'shadow-[0_12px_28px_-10px_rgba(124,58,237,0.20)] hover:shadow-[0_18px_38px_-10px_rgba(124,58,237,0.32)]',
    cardShadowActive: 'shadow-[0_14px_34px_-10px_rgba(124,58,237,0.30)] hover:shadow-[0_20px_44px_-10px_rgba(124,58,237,0.40)]',
    orbGlow: 'bg-fuchsia-400/25',
    dividerBorder: 'border-purple-200/70',
    softBox: 'bg-purple-50/65 border-purple-200/70',
    accentText: 'text-purple-700',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    ctaPill: 'bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-700 hover:to-fuchsia-600 text-white shadow-sm shadow-purple-500/25',
    softPill: 'bg-white/92 text-purple-700 border-purple-200/90 hover:bg-purple-600 hover:text-white hover:border-purple-600',
    submitGradient: 'from-[#581C87] via-[#7C3AED] to-[#D946EF]',
  },
];

export const parseNetworkLabel = (netName = '') => {
  const fullName = String(netName || '').trim();
  const num = parseInt(fullName, 10);
  return {
    numberBadge: num > 0 ? num : '',
    displayName: fullName.replace(/^\d+\s*/, '').trim() || fullName,
    fullName,
  };
};

export const getNetworkTheme = (netName = '') => {
  const num = parseInt(String(netName || ''), 10);
  const idx = (num > 0 ? num - 1 : 0) % NETWORK_COLOR_THEMES.length;
  return NETWORK_COLOR_THEMES[idx];
};

export const STAGE_PRIORITY = {
  competing: 0,
  registering: 1,
  ready: 2,
  announced: 3,
  preparing: 4,
  transferred: 5,
  inactive: 99,
};

/**
 * Build directory card metadata for every network group (sorted 1–18).
 */
export const buildNetworkDirectoryData = ({
  networkGroups = [],
  schools = [],
  networkSchedules = {},
  systemLocks = {},
  networkRegistrations = [],
} = {}) => {
  const fromSchools = (schools || []).map((s) => s?.network).filter(Boolean);
  const names = [...new Set([...(networkGroups || []), ...fromSchools])].sort(
    (a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0)
  );

  const regCountMap = {};
  (networkRegistrations || []).forEach((r) => {
    if (!r || r.status === 'rejected' || !r.network) return;
    regCountMap[r.network] = (regCountMap[r.network] || 0) + 1;
  });

  const schoolsByNet = {};
  (schools || []).forEach((s) => {
    if (!s?.network) return;
    if (!schoolsByNet[s.network]) schoolsByNet[s.network] = [];
    schoolsByNet[s.network].push({
      id: s.id || s.code || '',
      name: s.name || '',
      district: s.district || '',
      network: s.network,
    });
  });

  return names.map((netName) => {
    const status = getNetworkScheduleStatus(networkSchedules, netName, systemLocks);
    const stageId = status.stageMeta?.id || 'inactive';
    const isActive = Boolean(status.isCompetitionOpen) && stageId !== 'inactive';
    const priority = isActive ? (STAGE_PRIORITY[stageId] ?? 10) : 99;
    const netSchools = (schoolsByNet[netName] || []).slice().sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'th')
    );

    return {
      netName,
      numberBadge: parseInt(netName, 10) || '',
      displayName: netName.replace(/^\d+\s*/, '') || netName,
      status,
      stageId,
      isActive,
      priority,
      schoolCount: netSchools.length,
      teamCount: regCountMap[netName] || 0,
      schoolsList: netSchools,
    };
  });
};

/**
 * Filter & sort network cards by smart search (network name, number, or school),
 * status filter, sort mode ('active_first' | 'number'), and optional userNetwork pin.
 */
export const filterAndSortNetworkCards = (
  cards = [],
  { query = '', filter = 'all', sortMode = 'active_first', userNetwork = '' } = {}
) => {
  const q = String(query || '').trim().toLowerCase();

  let list = cards.map((card) => {
    if (!q) return { ...card, matchedSchools: [] };
    const matchedSchools = (card.schoolsList || []).filter((s) => {
      const n = String(s.name || '').toLowerCase();
      const id = String(s.id || '').toLowerCase();
      const d = String(s.district || '').toLowerCase();
      return n.includes(q) || id.includes(q) || d.includes(q);
    });
    return { ...card, matchedSchools };
  });

  if (q) {
    list = list.filter((card) => {
      const netMatch =
        String(card.netName || '').toLowerCase().includes(q) ||
        String(card.displayName || '').toLowerCase().includes(q) ||
        String(card.numberBadge || '').includes(q);
      return netMatch || card.matchedSchools.length > 0;
    });
  }

  if (filter === 'active') {
    list = list.filter((c) => c.isActive);
  } else if (filter === 'competing') {
    list = list.filter((c) => c.isActive && c.stageId === 'competing');
  } else if (filter === 'inactive') {
    list = list.filter((c) => !c.isActive);
  }

  const normalizedUserNet = String(userNetwork || '').trim();

  return list.sort((a, b) => {
    if (sortMode === 'number') {
      return (parseInt(a.netName, 10) || 0) - (parseInt(b.netName, 10) || 0);
    }
    if (normalizedUserNet) {
      const aMine = a.netName === normalizedUserNet;
      const bMine = b.netName === normalizedUserNet;
      if (aMine !== bMine) return aMine ? -1 : 1;
    }
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (b.teamCount !== a.teamCount) return b.teamCount - a.teamCount;
    return (parseInt(a.netName, 10) || 0) - (parseInt(b.netName, 10) || 0);
  });
};

/**
 * Build scoped deep links for a specific network hub and its downstream pages.
 */
export const buildNetworkHubLinks = (netName = '') => {
  const enc = encodeURIComponent(netName || '');
  return {
    hub: `/network-hub?network=${enc}`,
    loginSchool: `/login?role=school&network=${enc}`,
    loginNetwork: `/login?role=network&network=${enc}`,
    loginScorer: `/login?role=scorer&network=${enc}`,
    networkWorkspace: `/network?network=${enc}`,
    participants: `/participants?stage=network&network=${enc}`,
    results: `/results?stage=network&network=${enc}`,
    schedule: `/schedule?stage=network&network=${enc}`,
    download: `/download?stage=network&network=${enc}`,
    committees: `/committees?stage=network&network=${enc}`,
    applyCommittee: `/committees?stage=network&network=${enc}&apply=1`,
    competitions: '/competitions',
  };
};

/**
 * Verify that an authenticated account belongs to the selected network card.
 * Privileged roles (district_admin / central_admin / super_admin) may enter any network.
 */
export const validateAccountNetworkMatch = ({
  user,
  expectedNetwork = '',
  schools = [],
} = {}) => {
  const expected = String(expectedNetwork || '').trim();
  if (!expected || !user) return { ok: true, actualNetwork: '' };

  const roles = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles
    : [user.role].filter(Boolean);
  const isPrivileged = roles.some((r) =>
    ['super_admin', 'district_admin', 'central_admin'].includes(r)
  );
  if (isPrivileged) {
    return {
      ok: true,
      isPrivileged: true,
      actualNetwork: String(user.network || '').trim(),
    };
  }

  let actualNetwork = '';
  if (Array.isArray(schools) && schools.length > 0 && (user.schoolId || user.code || user.schoolName)) {
    const matched = schools.find(
      (s) =>
        ((user.schoolId || user.code) &&
          (s.id === (user.schoolId || user.code) || s.code === (user.schoolId || user.code))) ||
        (user.schoolName && s.name === user.schoolName)
    );
    if (matched?.network) {
      actualNetwork = String(matched.network).trim();
    }
  }
  if (!actualNetwork) {
    actualNetwork = String(user.network || '').trim();
  }

  if (actualNetwork && actualNetwork !== expected) {
    return {
      ok: false,
      actualNetwork,
      expectedNetwork: expected,
      message: `บัญชีนี้สังกัดกลุ่มเครือข่าย ${actualNetwork} ไม่ใช่ ${expected} กรุณาเข้าสู่ระบบผ่านการ์ดกลุ่มเครือข่ายของท่าน`,
    };
  }

  return { ok: true, actualNetwork };
};

/**
 * Determine whether a logged-in user is strictly locked to their own affiliated network.
 * Guests (user = null) and District/Super Admins (roleTier >= 3) are NOT locked.
 */
export const isUserLockedToOwnNetwork = ({
  user,
  roleTier = 0,
  userNetworkName = '',
} = {}) => {
  return Boolean(
    user &&
      String(userNetworkName || '').trim() &&
      Number(roleTier || 0) < 3
  );
};

/**
 * Check whether a user may open a specific network hub/card.
 */
export const canUserAccessNetworkHub = ({
  user,
  roleTier = 0,
  targetNetwork = '',
  userNetworkName = '',
} = {}) => {
  if (!isUserLockedToOwnNetwork({ user, roleTier, userNetworkName })) {
    return true;
  }
  const target = String(targetNetwork || '').trim();
  const mine = String(userNetworkName || '').trim();
  return Boolean(target) && target === mine;
};

/**
 * Filter directory cards down to only the user's own network when locked.
 */
export const getVisibleDirectoryCards = ({
  cards = [],
  user,
  roleTier = 0,
  userNetworkName = '',
} = {}) => {
  if (!isUserLockedToOwnNetwork({ user, roleTier, userNetworkName })) {
    return cards || [];
  }
  const mine = String(userNetworkName || '').trim();
  return (cards || []).filter((c) => c.netName === mine);
};

const PORTAL_ROLE_LABELS = {
  super_admin: 'แอดมินสูงสุด (Super Admin)',
  district_admin: 'แอดมินเขตพื้นที่การศึกษา',
  network_admin: 'แอดมินกลุ่มเครือข่าย',
  school_admin: 'แอดมินโรงเรียน',
  scorer: 'เจ้าหน้าที่กรอกคะแนน',
};

/**
 * Strictly verify that an authenticated user holds the role required by the login portal.
 * Prevents network_admin / school_admin / scorer from entering via district or super_admin login pages.
 */
export const validateAccountLoginPortalRole = ({ user, selectedRole = '' } = {}) => {
  const portal = String(selectedRole || '').trim();
  if (!portal || !user) return { ok: true };

  const rawRoles = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles
    : [user.role].filter(Boolean);
  const roles = rawRoles.map((r) => (r === 'central_admin' ? 'district_admin' : r));

  const suggestedPortal = roles.includes('super_admin')
    ? 'super_admin'
    : roles.includes('district_admin')
    ? 'district'
    : roles.includes('network_admin')
    ? 'network'
    : roles.includes('school_admin')
    ? 'school'
    : roles.includes('scorer')
    ? 'scorer'
    : '';

  const actualRoleKey = roles.includes('super_admin')
    ? 'super_admin'
    : roles.includes('district_admin')
    ? 'district_admin'
    : roles.includes('network_admin')
    ? 'network_admin'
    : roles.includes('school_admin')
    ? 'school_admin'
    : roles.includes('scorer')
    ? 'scorer'
    : '';

  const actualRoleLabel = PORTAL_ROLE_LABELS[actualRoleKey] || 'ผู้ใช้งานทั่วไป';

  if (portal === 'super_admin') {
    if (roles.includes('super_admin')) return { ok: true };
    return {
      ok: false,
      expectedPortal: portal,
      suggestedPortal,
      actualRoleLabel,
      message:
        'ช่องทางนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบสูงสุด (Super Admin) ที่ได้รับแต่งตั้งเท่านั้น บัญชีของท่านไม่สามารถเข้าสู่ระบบผ่านหน้านี้ได้',
    };
  }

  if (portal === 'district') {
    if (roles.includes('district_admin') || roles.includes('super_admin')) return { ok: true };
    return {
      ok: false,
      expectedPortal: portal,
      suggestedPortal,
      actualRoleLabel,
      message:
        'ช่องทางนี้สงวนสิทธิ์เฉพาะแอดมินระดับเขตพื้นที่การศึกษาที่ได้รับแต่งตั้งเท่านั้น บัญชีแอดมินเครือข่าย แอดมินโรงเรียน หรือเจ้าหน้าที่กรอกคะแนนไม่สามารถเข้าผ่านหน้านี้ได้ กรุณาเข้าผ่านการ์ดกลุ่มเครือข่ายของท่าน',
    };
  }

  if (portal === 'network') {
    if (
      roles.includes('network_admin') ||
      roles.includes('district_admin') ||
      roles.includes('super_admin')
    ) {
      return { ok: true };
    }
    return {
      ok: false,
      expectedPortal: portal,
      suggestedPortal,
      actualRoleLabel,
      message:
        'ช่องทางนี้สำหรับแอดมินศูนย์เครือข่ายเท่านั้น บัญชีแอดมินโรงเรียนหรือเจ้าหน้าที่กรอกคะแนนกรุณาเข้าสู่ระบบผ่านช่องทางตามบทบาทของท่าน',
    };
  }

  if (portal === 'school') {
    if (
      roles.includes('school_admin') ||
      roles.includes('district_admin') ||
      roles.includes('super_admin')
    ) {
      return { ok: true };
    }
    return {
      ok: false,
      expectedPortal: portal,
      suggestedPortal,
      actualRoleLabel,
      message:
        'ช่องทางนี้สำหรับแอดมินโรงเรียนเท่านั้น กรุณาเลือกช่องทางเข้าสู่ระบบให้ตรงกับบทบาทของท่าน',
    };
  }

  if (portal === 'scorer') {
    if (
      roles.includes('scorer') ||
      roles.includes('network_admin') ||
      roles.includes('district_admin') ||
      roles.includes('super_admin')
    ) {
      return { ok: true };
    }
    return {
      ok: false,
      expectedPortal: portal,
      suggestedPortal,
      actualRoleLabel,
      message:
        'ช่องทางนี้สำหรับเจ้าหน้าที่กรอกคะแนนเท่านั้น บัญชีแอดมินโรงเรียนกรุณาเข้าสู่ระบบผ่านช่องทางแอดมินโรงเรียน',
    };
  }

  return { ok: true };
};
