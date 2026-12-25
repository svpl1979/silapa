/**
 * Utilities for evaluating real registration & student/teacher edit timeframes
 * independently for District level (managed by District/Super Admin)
 * and Network level (managed per-network by Network Admin).
 */

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];

/**
 * Parse 'YYYY-MM-DDTHH:mm' or ISO string reliably into local Date.
 */
export const parseLocalDateTime = (dtStr) => {
  if (!dtStr || typeof dtStr !== 'string') return null;
  const trimmed = dtStr.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (match) {
    const [, y, m, d, hh, mm] = match;
    const date = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
};

/**
 * Format datetime string in Thai Buddhist Era, e.g. '10 พ.ย. 2569 เวลา 16:30 น.'
 */
export const formatThaiDateTime = (dtStr) => {
  const date = parseLocalDateTime(dtStr);
  if (!date) return '';
  const day = date.getDate();
  const month = THAI_MONTHS_SHORT[date.getMonth()];
  const yearBE = date.getFullYear() + 543;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${yearBE} เวลา ${hh}:${mm} น.`;
};

/**
 * Format start-end range into a readable Thai string.
 */
export const formatWindowRange = (startAt, endAt, fallbackText = '') => {
  const startFormatted = formatThaiDateTime(startAt);
  const endFormatted = formatThaiDateTime(endAt);

  if (startFormatted && endFormatted) {
    return `${startFormatted} – ${endFormatted}`;
  }
  if (startFormatted) {
    return `เปิดตั้งแต่ ${startFormatted} เป็นต้นไป`;
  }
  if (endFormatted) {
    return `เปิดจนถึง ${endFormatted}`;
  }
  if (fallbackText) {
    return fallbackText;
  }
  return 'ไม่ได้กำหนดช่วงเวลา (ควบคุมด้วยสวิตช์เปิด-ปิด)';
};

/**
 * Evaluate whether a timeframe window is currently open.
 */
export const evaluateTimeWindow = (
  {
    enabled = true,
    startAt = '',
    endAt = '',
    fallbackText = '',
    closedNote = '',
    actionLabel = 'ใช้งาน',
  },
  now = new Date()
) => {
  const startDate = parseLocalDateTime(startAt);
  const endDate = parseLocalDateTime(endAt);
  const isInvalidRange = !!(startDate && endDate && endDate < startDate);
  const rangeText = formatWindowRange(startAt, endAt, fallbackText);

  if (enabled === false) {
    return {
      isOpen: false,
      status: 'manual_closed',
      statusLabel: 'ปิดระบบชั่วคราว',
      reason: closedNote || `ปิด${actionLabel}ชั่วคราวโดยผู้ดูแลระบบ`,
      rangeText,
      isInvalidRange,
      startAt,
      endAt,
    };
  }

  if (startDate && now < startDate) {
    return {
      isOpen: false,
      status: 'not_started',
      statusLabel: 'ยังไม่ถึงเวลาเปิด',
      reason: `จะเปิด${actionLabel}ในวันที่ ${formatThaiDateTime(startAt)}`,
      rangeText,
      isInvalidRange,
      startAt,
      endAt,
    };
  }

  if (endDate && now > endDate) {
    return {
      isOpen: false,
      status: 'expired',
      statusLabel: 'หมดเขตเวลาแล้ว',
      reason: closedNote || `สิ้นสุดเวลา${actionLabel}เมื่อ ${formatThaiDateTime(endAt)}`,
      rangeText,
      isInvalidRange,
      startAt,
      endAt,
    };
  }

  return {
    isOpen: true,
    status: 'open',
    statusLabel: 'เปิดใช้งานอยู่',
    reason: '',
    rangeText,
    isInvalidRange,
    startAt,
    endAt,
  };
};

export const INACTIVE_NETWORK_STAGE = {
  id: 'inactive',
  label: 'ยังไม่เปิดการแข่งขัน',
  badgeClass: 'bg-slate-100 text-slate-500 border-slate-200',
  dotClass: 'bg-slate-400',
  stepIndex: 0,
};

export const NETWORK_STAGE_OPTIONS = [
  { id: 'preparing', label: 'กำลังเตรียมงาน', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', dotClass: 'bg-slate-400', stepIndex: 0 },
  { id: 'registering', label: 'กำลังเปิดรับสมัคร', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200', dotClass: 'bg-emerald-500', stepIndex: 1 },
  { id: 'ready', label: 'ปิดรับสมัคร / เตรียมวันแข่ง', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200', dotClass: 'bg-amber-500', stepIndex: 2 },
  { id: 'competing', label: 'กำลังจัดการแข่งขัน', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200', dotClass: 'bg-blue-500', stepIndex: 3 },
  { id: 'announced', label: 'ประกาศผลแล้ว', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200', dotClass: 'bg-purple-500', stepIndex: 4 },
  { id: 'transferred', label: 'โอนตัวแทนเข้าเขตฯ แล้ว', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200', dotClass: 'bg-teal-500', stepIndex: 5 },
];

const parseYmd = (ymd) => {
  if (!ymd || typeof ymd !== 'string') return null;
  const m = ymd.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), str: m[0] };
};

export const formatThaiDateRange = (startDateStr = '', endDateStr = '') => {
  const s = parseYmd(startDateStr);
  const e = parseYmd(endDateStr);
  if (!s && !e) return '';
  if (s && (!e || s.str === e.str)) {
    return `${s.d} ${THAI_MONTHS_SHORT[s.m - 1]} ${s.y + 543}`;
  }
  if (!s && e) {
    return `${e.d} ${THAI_MONTHS_SHORT[e.m - 1]} ${e.y + 543}`;
  }
  if (s.y === e.y && s.m === e.m) {
    return `${s.d} – ${e.d} ${THAI_MONTHS_SHORT[e.m - 1]} ${e.y + 543}`;
  }
  if (s.y === e.y) {
    return `${s.d} ${THAI_MONTHS_SHORT[s.m - 1]} – ${e.d} ${THAI_MONTHS_SHORT[e.m - 1]} ${e.y + 543}`;
  }
  return `${s.d} ${THAI_MONTHS_SHORT[s.m - 1]} ${s.y + 543} – ${e.d} ${THAI_MONTHS_SHORT[e.m - 1]} ${e.y + 543}`;
};

const toLocalYmd = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getNetworkStageMeta = (stageStatus = '', regEval = null, options = {}) => {
  const {
    isCompetitionOpen = true,
    competitionStartDate = '',
    competitionEndDate = '',
    now = new Date(),
  } = options || {};

  if (isCompetitionOpen === false) {
    return INACTIVE_NETWORK_STAGE;
  }
  if (stageStatus) {
    const found = NETWORK_STAGE_OPTIONS.find((opt) => opt.id === stageStatus);
    if (found) return found;
  }
  if (competitionStartDate) {
    const todayYmd = toLocalYmd(now);
    const endYmd = competitionEndDate || competitionStartDate;
    if (todayYmd >= competitionStartDate && todayYmd <= endYmd) {
      return NETWORK_STAGE_OPTIONS[3]; // กำลังจัดการแข่งขัน
    }
  }
  if (regEval?.isOpen) return NETWORK_STAGE_OPTIONS[1];
  if (regEval?.status === 'not_started') return NETWORK_STAGE_OPTIONS[0];
  return NETWORK_STAGE_OPTIONS[2];
};

export const DEFAULT_NETWORK_SCHEDULE = {
  isCompetitionOpen: false,
  allowRegistration: true,
  registrationStartAt: '',
  registrationEndAt: '',
  registrationClosedNote: 'ระบบปิดรับสมัครระดับกลุ่มเครือข่ายแล้วตามกรอบเวลาที่กำหนด',
  allowEditParticipants: true,
  editStartAt: '',
  editEndAt: '',
  editClosedNote: 'ระบบปิดการแก้ไขรายชื่อนักเรียนและครูระดับกลุ่มเครือข่ายแล้วตามกรอบเวลา',
  stageStatus: '',
  competitionStartDate: '',
  competitionEndDate: '',
  competitionDateText: '',
  competitionTimeText: '',
  venueName: '',
  networkAnnouncement: '',
};

/**
 * Evaluate District-level registration & edit timeframes from systemLocks.
 */
export const getDistrictScheduleStatus = (systemLocks = {}, now = new Date()) => {
  const registration = evaluateTimeWindow(
    {
      enabled: systemLocks?.allowRegistration !== false,
      startAt: systemLocks?.registrationStartAt || '',
      endAt: systemLocks?.registrationEndAt || '',
      fallbackText: systemLocks?.registrationDeadline
        ? `กำหนดปิด: ${systemLocks.registrationDeadline}`
        : '',
      closedNote: systemLocks?.registrationClosedNote || '',
      actionLabel: 'รับสมัครระดับเขตพื้นที่',
    },
    now
  );

  const edit = evaluateTimeWindow(
    {
      enabled: systemLocks?.allowEditParticipants !== false,
      startAt: systemLocks?.editStartAt || '',
      endAt: systemLocks?.editEndAt || '',
      fallbackText: systemLocks?.editDeadline
        ? `กำหนดปิดแก้ไข: ${systemLocks.editDeadline}`
        : '',
      closedNote: systemLocks?.editClosedNote || '',
      actionLabel: 'แก้ไขรายชื่อนักเรียนและครูระดับเขตพื้นที่',
    },
    now
  );

  return { registration, edit, raw: systemLocks };
};

/**
 * Evaluate Network-level registration & edit timeframes for a specific network.
 * Strictly blocks registration & participant editing until the network explicitly opens its competition (`isCompetitionOpen: true`).
 */
export const getNetworkScheduleStatus = (
  networkSchedules = {},
  networkName = '',
  districtLocks = {},
  now = new Date()
) => {
  const custom = networkName ? networkSchedules?.[networkName] : null;
  const closedForNotOpen = (actionType = 'register') => ({
    isOpen: false,
    status: 'competition_not_open',
    statusLabel: 'ยังไม่เปิดการแข่งขัน',
    reason:
      actionType === 'edit'
        ? `กลุ่มเครือข่าย ${networkName || ''} ยังไม่เปิดการแข่งขัน จึงยังไม่สามารถแก้ไขรายชื่อได้`
        : `กลุ่มเครือข่าย ${networkName || ''} ยังไม่เปิดการแข่งขันและยังไม่เปิดรับสมัคร กรุณารอประกาศจากแอดมินกลุ่มเครือข่าย`,
    rangeText: 'รอแอดมินกลุ่มเครือข่ายเปิดการแข่งขัน',
    isInvalidRange: false,
    startAt: '',
    endAt: '',
  });

  if (custom) {
    const isCompetitionOpen = Boolean(custom.isCompetitionOpen);

    const registration = isCompetitionOpen
      ? evaluateTimeWindow(
          {
            enabled: custom.allowRegistration !== false,
            startAt: custom.registrationStartAt || '',
            endAt: custom.registrationEndAt || '',
            fallbackText: '',
            closedNote:
              custom.registrationClosedNote || DEFAULT_NETWORK_SCHEDULE.registrationClosedNote,
            actionLabel: `รับสมัครกลุ่มเครือข่าย ${networkName}`,
          },
          now
        )
      : closedForNotOpen('register');

    const edit = isCompetitionOpen
      ? evaluateTimeWindow(
          {
            enabled: custom.allowEditParticipants !== false,
            startAt: custom.editStartAt || '',
            endAt: custom.editEndAt || '',
            fallbackText: '',
            closedNote: custom.editClosedNote || DEFAULT_NETWORK_SCHEDULE.editClosedNote,
            actionLabel: `แก้ไขรายชื่อนักเรียนและครูกลุ่มเครือข่าย ${networkName}`,
          },
          now
        )
      : closedForNotOpen('edit');

    const formattedDateRange = formatThaiDateRange(
      custom.competitionStartDate || '',
      custom.competitionEndDate || ''
    );
    const effectiveDateText = (custom.competitionDateText || '').trim() || formattedDateRange;
    const stageMeta = getNetworkStageMeta(custom.stageStatus || '', registration, {
      isCompetitionOpen,
      competitionStartDate: custom.competitionStartDate || '',
      competitionEndDate: custom.competitionEndDate || '',
      now,
    });

    return {
      isCustom: true,
      isCompetitionOpen,
      isActive: isCompetitionOpen && stageMeta.id !== 'inactive',
      registration,
      edit,
      stageStatus: custom.stageStatus || '',
      stageMeta,
      competitionStartDate: custom.competitionStartDate || '',
      competitionEndDate: custom.competitionEndDate || '',
      competitionDateText: effectiveDateText,
      rawCompetitionDateText: custom.competitionDateText || '',
      competitionTimeText: custom.competitionTimeText || '',
      venueName: custom.venueName || '',
      networkAnnouncement: custom.networkAnnouncement || '',
      updatedAt: custom.updatedAt || null,
      updatedBy: custom.updatedBy || '',
      raw: custom,
    };
  }

  return {
    isCustom: false,
    isCompetitionOpen: false,
    isActive: false,
    registration: closedForNotOpen('register'),
    edit: closedForNotOpen('edit'),
    stageStatus: '',
    stageMeta: INACTIVE_NETWORK_STAGE,
    competitionStartDate: '',
    competitionEndDate: '',
    competitionDateText: '',
    rawCompetitionDateText: '',
    competitionTimeText: '',
    venueName: '',
    networkAnnouncement: '',
    updatedAt: null,
    updatedBy: '',
    raw: null,
  };
};

/**
 * Resolve a service toggle flag ('allowViewResults', 'allowDownloadCertificates', etc.)
 * with per-network override precedence so each network remains independent from others and District.
 */
export const getEffectiveServiceFlag = (
  stageView = 'district',
  networkName = '',
  flagKey = 'allowViewResults',
  systemLocks = {},
  networkSchedules = {}
) => {
  if (stageView === 'network') {
    if (networkName && networkName !== 'ALL') {
      const customVal = networkSchedules?.[networkName]?.[flagKey];
      if (typeof customVal === 'boolean') return customVal;
      return Boolean(systemLocks?.[flagKey]);
    }
    if (Boolean(systemLocks?.[flagKey])) return true;
    return Object.values(networkSchedules || {}).some((cfg) => cfg?.[flagKey] === true);
  }
  return Boolean(systemLocks?.[flagKey]);
};

/**
 * Resolve competition venue without leaking District venues (GROUP_VENUE_MAP)
 * into Network-stage schedules or match-day documents.
 */
export const resolveCompetitionVenue = ({
  stageView = 'district',
  group = '',
  customVenue = '',
  selectedNetwork = '',
  networkSchedules = {},
  groupVenueMap = {},
} = {}) => {
  const custom = String(customVenue || '').trim();
  if (custom) return custom;
  if (stageView === 'network') {
    const netVenue = String(networkSchedules?.[selectedNetwork]?.venueName || '').trim();
    return netVenue || 'สนามแข่งประจำกลุ่มเครือข่าย (รอระบุ)';
  }
  return groupVenueMap?.[group] || 'สนามแข่งขันตามประกาศ';
};

/**
 * Strict committee scope filter ensuring network-stage judges MUST explicitly
 * belong to `selectedNetwork` (never leaks blank or cross-network judges).
 */
export const isCommitteeInScope = (
  committee,
  {
    stageView = 'district',
    selectedNetwork = '',
    groupFilter = 'ALL',
    competitionId = '',
    compGroup = '',
  } = {}
) => {
  if (!committee || (committee.status || 'approved') !== 'approved') return false;
  const cStage = committee.stage === 'network' ? 'network' : 'district';
  if (cStage !== stageView) return false;
  if (stageView === 'network') {
    const targetNet = String(selectedNetwork || '').trim();
    const commNet = String(committee.network || '').trim();
    if (!targetNet || commNet !== targetNet) return false;
  }
  if (competitionId) {
    return committee.competitionId
      ? committee.competitionId === competitionId
      : committee.group === compGroup;
  }
  if (groupFilter && groupFilter !== 'ALL') {
    return Boolean(committee.group) && committee.group === groupFilter;
  }
  return true;
};

/**
 * Partition flat schedule keys into Firestore-rules-isolated buckets:
 * - `network__<networkName>__<compId>` -> `byNetwork[networkName][key]`
 * - everything else (e.g. `district__<compId>`) -> `items[key]`
 */
export const partitionCompetitionSchedulePatch = (partialMap = {}) => {
  const items = {};
  const byNetwork = {};
  Object.entries(partialMap || {}).forEach(([key, val]) => {
    const m = /^network__(.+?)__(.+)$/.exec(key);
    if (m) {
      const netName = m[1];
      if (!byNetwork[netName]) byNetwork[netName] = {};
      byNetwork[netName][key] = val;
    } else {
      items[key] = val;
    }
  });
  return { items, byNetwork };
};

/**
 * Flatten `settings/competition_schedules` combining legacy `items` and
 * isolated `byNetwork` buckets (`byNetwork` wins on conflict).
 */
export const flattenCompetitionScheduleDoc = (docData = {}) => {
  const flat = { ...(docData?.items || {}) };
  const byNetwork = docData?.byNetwork || {};
  Object.values(byNetwork).forEach((netMap) => {
    if (netMap && typeof netMap === 'object') {
      Object.assign(flat, netMap);
    }
  });
  return flat;
};
