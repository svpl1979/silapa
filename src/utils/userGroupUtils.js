export const USER_ROLE_ORDER = [
  'super_admin',
  'district_admin',
  'network_admin',
  'school_admin',
  'scorer',
];

const STATUS_PRIORITY = {
  pending: 0,
  active: 1,
  suspended: 2,
  rejected: 3,
};

const normalizeRoleKey = (role) => (role === 'central_admin' ? 'district_admin' : role);

export const extractUserRolesList = (user) => {
  if (!user || typeof user !== 'object') return [];
  const raw =
    Array.isArray(user.roles) && user.roles.length > 0
      ? user.roles
      : user.role
      ? [user.role]
      : [];
  const unique = [];
  raw.forEach((r) => {
    const key = normalizeRoleKey(String(r || '').trim());
    if (key && !unique.includes(key)) unique.push(key);
  });
  return unique;
};

export const getNetworkSortOrder = (networkName = '') => {
  const match = String(networkName || '').match(/\d+/);
  return match ? parseInt(match[0], 10) : 999;
};

export const getPrimaryRoleForGroup = (user, activeFilterRole = 'all', getRolesFn = extractUserRolesList) => {
  const roles = (getRolesFn(user) || []).map(normalizeRoleKey);
  if (activeFilterRole && activeFilterRole !== 'all') {
    const target = normalizeRoleKey(activeFilterRole);
    if (roles.includes(target)) return target;
  }
  for (const role of USER_ROLE_ORDER) {
    if (roles.includes(role)) return role;
  }
  return roles[0] || 'school_admin';
};

export const sortUsersForDisplay = (users = []) =>
  [...(users || [])].sort((a, b) => {
    const stA = STATUS_PRIORITY[a?.status] ?? 4;
    const stB = STATUS_PRIORITY[b?.status] ?? 4;
    if (stA !== stB) return stA - stB;

    const netA = getNetworkSortOrder(a?.network);
    const netB = getNetworkSortOrder(b?.network);
    if (netA !== netB) return netA - netB;

    const labelA = String(a?.schoolName || a?.displayName || '');
    const labelB = String(b?.schoolName || b?.displayName || '');
    return labelA.localeCompare(labelB, 'th');
  });

export const buildSubGroupsForRole = (role, users = []) => {
  const sorted = sortUsersForDisplay(users);
  if (role === 'school_admin') {
    const byNet = new Map();
    sorted.forEach((u) => {
      const net = String(u?.network || '').trim();
      const key = net || '__unassigned__';
      if (!byNet.has(key)) {
        byNet.set(key, {
          key,
          type: 'network',
          label: net ? `กลุ่มเครือข่าย ${net}` : 'ยังไม่ระบุกลุ่มเครือข่าย',
          order: net ? getNetworkSortOrder(net) : 9999,
          users: [],
        });
      }
      byNet.get(key).users.push(u);
    });
    return Array.from(byNet.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.label.localeCompare(b.label, 'th');
    });
  }

  if (role === 'scorer') {
    const bucketMap = new Map();
    sorted.forEach((u) => {
      const stage = String(u?.assignedStage || 'network').trim();
      let key;
      let label;
      let type;
      let order;
      if (stage === 'district') {
        key = '__district__';
        label = 'เจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่';
        type = 'district';
        order = -2;
      } else if (stage === 'both') {
        key = '__both__';
        label = 'เจ้าหน้าที่บันทึกคะแนนเครือข่าย + เขตพื้นที่';
        type = 'both';
        order = -1;
      } else {
        const net = String(u?.network || '').trim();
        key = net ? `net:${net}` : '__unassigned__';
        label = net ? `กลุ่มเครือข่าย ${net}` : 'ยังไม่ระบุกลุ่มเครือข่าย';
        type = 'network';
        order = net ? getNetworkSortOrder(net) : 9999;
      }
      if (!bucketMap.has(key)) {
        bucketMap.set(key, { key, type, label, order, users: [] });
      }
      bucketMap.get(key).users.push(u);
    });
    return Array.from(bucketMap.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.label.localeCompare(b.label, 'th');
    });
  }

  return null;
};

export const groupUsersByRole = (
  users = [],
  { filterRole = 'all', includeEmpty = false, getRolesFn = extractUserRolesList } = {}
) => {
  const buckets = new Map();
  USER_ROLE_ORDER.forEach((role) => buckets.set(role, []));

  (users || []).forEach((u) => {
    const primary = getPrimaryRoleForGroup(u, filterRole, getRolesFn);
    if (!buckets.has(primary)) buckets.set(primary, []);
    buckets.get(primary).push(u);
  });

  const targetRoles =
    filterRole && filterRole !== 'all' ? [normalizeRoleKey(filterRole)] : USER_ROLE_ORDER;

  return targetRoles
    .map((role) => {
      const roleUsers = sortUsersForDisplay(buckets.get(role) || []);
      const pendingCount = roleUsers.filter((u) => u?.status === 'pending').length;
      const activeCount = roleUsers.filter((u) => u?.status === 'active').length;
      const subGroups = roleUsers.length > 0 ? buildSubGroupsForRole(role, roleUsers) : null;
      return {
        role,
        users: roleUsers,
        totalCount: roleUsers.length,
        activeCount,
        pendingCount,
        subGroups,
      };
    })
    .filter((group) => includeEmpty || group.totalCount > 0);
};
