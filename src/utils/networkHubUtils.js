import { getNetworkScheduleStatus } from './scheduleUtils';

export const NETWORK_COLOR_THEMES = [
  {
    id: 'royal_blue',
    heroGradient: 'from-[#1E3A8A]/88 via-[#2563EB]/82 to-[#0EA5E9]/82',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(37,99,235,0.34)]',
    emblemGradient: 'from-blue-600 to-sky-500',
    emblemText: 'text-blue-700',
    cardBorderActive: 'border-blue-400/85 ring-2 ring-blue-200/45',
    cardShadowActive: 'shadow-[0_14px_34px_-12px_rgba(37,99,235,0.26)] hover:shadow-[0_20px_44px_-12px_rgba(37,99,235,0.35)]',
    softBox: 'bg-blue-50/55 border-blue-100/90',
    accentText: 'text-blue-700',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    submitGradient: 'from-[#1E3A8A] via-[#2563EB] to-[#0EA5E9]',
  },
  {
    id: 'indigo_violet',
    heroGradient: 'from-[#312E81]/88 via-[#4F46E5]/82 to-[#8B5CF6]/82',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(79,70,229,0.34)]',
    emblemGradient: 'from-indigo-600 to-violet-500',
    emblemText: 'text-indigo-700',
    cardBorderActive: 'border-indigo-400/85 ring-2 ring-indigo-200/45',
    cardShadowActive: 'shadow-[0_14px_34px_-12px_rgba(79,70,229,0.26)] hover:shadow-[0_20px_44px_-12px_rgba(79,70,229,0.35)]',
    softBox: 'bg-indigo-50/55 border-indigo-100/90',
    accentText: 'text-indigo-700',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    submitGradient: 'from-[#312E81] via-[#4F46E5] to-[#8B5CF6]',
  },
  {
    id: 'rose_pink',
    heroGradient: 'from-[#9F1239]/85 via-[#E11D48]/80 to-[#EC4899]/80',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(225,29,72,0.32)]',
    emblemGradient: 'from-rose-500 to-pink-500',
    emblemText: 'text-rose-700',
    cardBorderActive: 'border-rose-400/85 ring-2 ring-rose-200/45',
    cardShadowActive: 'shadow-[0_14px_34px_-12px_rgba(225,29,72,0.24)] hover:shadow-[0_20px_44px_-12px_rgba(225,29,72,0.34)]',
    softBox: 'bg-rose-50/55 border-rose-100/90',
    accentText: 'text-rose-700',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    submitGradient: 'from-[#9F1239] via-[#E11D48] to-[#EC4899]',
  },
  {
    id: 'ocean_cyan',
    heroGradient: 'from-[#0C4A6E]/88 via-[#0284C7]/82 to-[#06B6D4]/80',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(2,132,199,0.34)]',
    emblemGradient: 'from-sky-600 to-cyan-500',
    emblemText: 'text-sky-700',
    cardBorderActive: 'border-sky-400/85 ring-2 ring-sky-200/45',
    cardShadowActive: 'shadow-[0_14px_34px_-12px_rgba(2,132,199,0.26)] hover:shadow-[0_20px_44px_-12px_rgba(2,132,199,0.35)]',
    softBox: 'bg-sky-50/55 border-sky-100/90',
    accentText: 'text-sky-700',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    submitGradient: 'from-[#0C4A6E] via-[#0284C7] to-[#06B6D4]',
  },
  {
    id: 'sunset_coral',
    heroGradient: 'from-[#9A3412]/85 via-[#EA580C]/80 to-[#F59E0B]/82',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(234,88,12,0.32)]',
    emblemGradient: 'from-orange-500 to-amber-500',
    emblemText: 'text-orange-700',
    cardBorderActive: 'border-orange-400/85 ring-2 ring-orange-200/45',
    cardShadowActive: 'shadow-[0_14px_34px_-12px_rgba(234,88,12,0.24)] hover:shadow-[0_20px_44px_-12px_rgba(234,88,12,0.34)]',
    softBox: 'bg-orange-50/55 border-orange-100/90',
    accentText: 'text-orange-700',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    submitGradient: 'from-[#9A3412] via-[#EA580C] to-[#F59E0B]',
  },
  {
    id: 'orchid_purple',
    heroGradient: 'from-[#581C87]/88 via-[#7C3AED]/82 to-[#D946EF]/80',
    heroShadow: 'shadow-[0_22px_54px_-16px_rgba(124,58,237,0.34)]',
    emblemGradient: 'from-purple-600 to-fuchsia-500',
    emblemText: 'text-purple-700',
    cardBorderActive: 'border-purple-400/85 ring-2 ring-purple-200/45',
    cardShadowActive: 'shadow-[0_14px_34px_-12px_rgba(124,58,237,0.26)] hover:shadow-[0_20px_44px_-12px_rgba(124,58,237,0.35)]',
    softBox: 'bg-purple-50/55 border-purple-100/90',
    accentText: 'text-purple-700',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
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
