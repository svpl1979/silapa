import { getNetworkScheduleStatus } from './scheduleUtils';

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
