/**
 * Shared Certificate Canvas & Numbering Utilities for Silapa
 * Supports 4 recipient categories across both District & Network stages:
 *   - student : นักเรียนผู้เข้าแข่งขัน
 *   - teacher : ครูผู้ควบคุม / ผู้ฝึกสอน
 *   - judge   : กรรมการตัดสิน
 *   - staff   : คณะกรรมการดำเนินงาน / จัดการแข่งขัน
 */

import { normalizeEntryMembers } from './memberUtils';

export const DISPLAY_W = 794;
export const DISPLAY_H = 561;

export const CERT_DECORATIVE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&family=Charm:wght@400;700&family=Kanit:wght@400;500;600;700&family=Mali:wght@400;600;700&family=Mitr:wght@400;500;600;700&family=Niramit:wght@400;600;700&family=Prompt:wght@400;500;600;700;800&family=Sriracha&display=swap';

export const ensureCertificateFontsLoaded = () => {
  if (typeof document === 'undefined' || !document.head) return false;
  const linkId = 'silapa-cert-decorative-fonts';
  if (document.getElementById(linkId)) return false;
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = CERT_DECORATIVE_FONTS_URL;
  document.head.appendChild(link);
  return true;
};

export const CERT_FONTS = [
  'Sarabun',
  'Prompt',
  'Trirong',
  'Kanit',
  'Chakra Petch',
  'Mitr',
  'Niramit',
  'Charm',
  'Mali',
  'Sriracha',
  'Arial',
  'Times New Roman',
];

export const CERT_FONT_LABELS = {
  Sarabun: 'Sarabun (สารบรรณ - ราชการ)',
  Prompt: 'Prompt (พร้อม - ทันสมัย)',
  Trirong: 'Trirong (ตรีรงค์)',
  Kanit: 'Kanit (คณิต)',
  'Chakra Petch': 'Chakra Petch (จักรเพชร)',
  Mitr: 'Mitr (มิตร)',
  Niramit: 'Niramit (นิรมิต)',
  Charm: 'Charm (ชาร์ม - พลิ้วไทย)',
  Mali: 'Mali (มะลิ)',
  Sriracha: 'Sriracha (ศรีราชา)',
  Arial: 'Arial',
  'Times New Roman': 'Times New Roman',
};

export const CERT_ROLES = [
  {
    key: 'student',
    label: 'นักเรียนผู้เข้าแข่งขัน',
    shortLabel: 'นักเรียน',
    defaultPrefix: 'ST',
    dotClass: 'bg-blue-500',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    activeTabClass: 'bg-white border-blue-200 text-blue-700 shadow-xs',
  },
  {
    key: 'teacher',
    label: 'ครูผู้ควบคุม / ผู้ฝึกสอน',
    shortLabel: 'ครูผู้ควบคุม',
    defaultPrefix: 'TC',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    activeTabClass: 'bg-white border-emerald-200 text-emerald-700 shadow-xs',
  },
  {
    key: 'judge',
    label: 'กรรมการตัดสิน',
    shortLabel: 'กรรมการตัดสิน',
    defaultPrefix: 'JG',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    activeTabClass: 'bg-white border-amber-200 text-amber-800 shadow-xs',
  },
  {
    key: 'staff',
    label: 'คณะกรรมการดำเนินงาน',
    shortLabel: 'กรรมการดำเนินงาน',
    defaultPrefix: 'SF',
    dotClass: 'bg-purple-500',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    activeTabClass: 'bg-white border-purple-200 text-purple-700 shadow-xs',
  },
];

export const CERT_ROLE_MAP = Object.fromEntries(CERT_ROLES.map((r) => [r.key, r]));

export const CERT_PLACEHOLDERS = [
  { token: '{{ชื่อ-นามสกุล}}', label: 'ชื่อผู้รับ' },
  { token: '{{โรงเรียน}}', label: 'โรงเรียน / สังกัด' },
  { token: '{{เครือข่าย}}', label: 'กลุ่มเครือข่าย' },
  { token: '{{รายการแข่งขัน}}', label: 'รายการแข่งขัน / หน้าที่' },
  { token: '{{ระดับชั้น}}', label: 'ระดับชั้น' },
  { token: '{{รางวัล}}', label: 'รางวัล (อันดับ + เหรียญ)' },
  { token: '{{เหรียญรางวัล}}', label: 'ระดับเหรียญ (ทอง/เงิน/ทองแดง)' },
  { token: '{{อันดับ}}', label: 'อันดับที่' },
  { token: '{{ตำแหน่ง}}', label: 'ตำแหน่ง/บทบาท' },
  { token: '{{ชื่องาน}}', label: 'ชื่องาน' },
  { token: '{{หน่วยงาน}}', label: 'หน่วยงานผู้ออก' },
  { token: '{{วันที่ออก}}', label: 'วันที่ออกบัตร' },
  { token: '{{เลขที่}}', label: 'เลขที่เกียรติบัตร' },
];

export const DEFAULT_CERT_NUMBERING = {
  mode: 'shared', // 'shared' | 'per_role'
  prefix: 'สพป.ยส.๑-๖๙',
  noPrefix: false,
  noDash: false,
  startNumber: 1,
  padding: 4,
  numberType: 'arabic', // 'arabic' | 'thai'
  rolePrefixes: {
    student: 'ST-69',
    teacher: 'TC-69',
    judge: 'JG-69',
    staff: 'SF-69',
  },
};

/**
 * Normalize medal level from score/awardLevel string
 * 80-100: เหรียญทอง, 70-79: เหรียญเงิน, 60-69: เหรียญทองแดง, <60: เข้าร่วมการแข่งขัน
 */
export const normalizeMedalLevel = (awardLevel = '', score = null, attendanceStatus = 'competed') => {
  if (attendanceStatus === 'absent' || awardLevel === 'ไม่มาแข่ง') return 'ไม่มาแข่ง';
  if (attendanceStatus === 'disqualified' || awardLevel === 'ถูกตัดสิทธิ์') return 'ถูกตัดสิทธิ์';
  const hasNumScore = score !== null && score !== undefined && score !== '' && !isNaN(Number(score));
  if (hasNumScore) {
    const n = Number(score);
    if (n >= 80) return 'เหรียญทอง';
    if (n >= 70) return 'เหรียญเงิน';
    if (n >= 60) return 'เหรียญทองแดง';
    return 'เข้าร่วมการแข่งขัน';
  }
  const raw = String(awardLevel || '').trim();
  if (!raw || raw === 'เข้าร่วม' || raw === 'เข้าร่วมการแข่งขัน') return 'เข้าร่วมการแข่งขัน';
  return raw;
};

/**
 * Official placement label tied to competition rank & score (< 60 -> เข้าร่วมการแข่งขัน)
 */
export const getOfficialRankLabel = (rank, score = null, attendanceStatus = 'competed') => {
  if (attendanceStatus === 'absent' || attendanceStatus === 'disqualified') return '';
  const hasNumScore = score !== null && score !== undefined && score !== '' && !isNaN(Number(score));
  if (hasNumScore && Number(score) < 60) return 'เข้าร่วมการแข่งขัน';
  const numRank = Number(rank);
  if (numRank === 1) return 'ชนะเลิศ';
  if (numRank === 2) return 'รองชนะเลิศอันดับที่ 1';
  if (numRank === 3) return 'รองชนะเลิศอันดับที่ 2';
  return 'เข้าร่วมการแข่งขัน';
};

/**
 * Combined official award description for certificates and results
 * e.g. "ชนะเลิศ ระดับเหรียญทอง", "รองชนะเลิศอันดับที่ 1 ระดับเหรียญเงิน", "ระดับเหรียญทอง", or "เข้าร่วมการแข่งขัน"
 */
export const getOfficialFullAwardText = ({
  score = null,
  rank = null,
  awardLevel = '',
  rankLabel = '',
  attendanceStatus = 'competed',
} = {}) => {
  if (attendanceStatus === 'absent' || awardLevel === 'ไม่มาแข่ง') return '';
  if (attendanceStatus === 'disqualified' || awardLevel === 'ถูกตัดสิทธิ์') return '';
  const medal = normalizeMedalLevel(awardLevel, score, attendanceStatus);
  if (!medal || medal === 'เข้าร่วมการแข่งขัน') return 'เข้าร่วมการแข่งขัน';
  const placement = rankLabel || getOfficialRankLabel(rank, score, attendanceStatus);
  if (['ชนะเลิศ', 'รองชนะเลิศอันดับที่ 1', 'รองชนะเลิศอันดับที่ 2'].includes(placement)) {
    return `${placement} ระดับ${medal}`;
  }
  return `ระดับ${medal}`;
};

export const sanitizeScopePart = (val = '') =>
  String(val || '')
    .trim()
    .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'default';

export const getCertScopeKey = (stage = 'district', networkName = '') =>
  stage === 'network' && networkName
    ? `network__${sanitizeScopePart(networkName)}`
    : 'district';

export const getCertTemplateKey = (stage = 'district', networkName = '', roleKey = 'student') =>
  `${getCertScopeKey(stage, networkName)}__${roleKey}`;

export const toThaiDigits = (str = '') => {
  const thaiDigits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return String(str ?? '').replace(/\d/g, (d) => thaiDigits[Number(d)]);
};

export const formatThaiCertDate = (dateInput) => {
  if (!dateInput) {
    return new Date().toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  const parsed = dateInput?.toDate ? dateInput.toDate() : new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return String(dateInput);
  return parsed.toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const formatCertNumber = (numbering = {}, seqNum = 1, roleKey = 'student') => {
  const cfg = { ...DEFAULT_CERT_NUMBERING, ...numbering };
  const padding = Math.max(1, Math.min(8, Number(cfg.padding) || 4));
  const padded = String(Math.max(0, Number(seqNum) || 1)).padStart(padding, '0');
  const activePrefix =
    cfg.mode === 'per_role'
      ? cfg.rolePrefixes?.[roleKey] || CERT_ROLE_MAP[roleKey]?.defaultPrefix || cfg.prefix
      : cfg.prefix || '';

  let raw = padded;
  if (!cfg.noPrefix && activePrefix) {
    raw = cfg.noDash ? `${activePrefix} ${padded}` : `${activePrefix}-${padded}`;
  }
  return cfg.numberType === 'thai' ? toThaiDigits(raw) : raw;
};

const genId = () => Math.random().toString(36).slice(2, 10);

export const getDefaultElementsForRole = (roleKey = 'student', ctx = {}) => {
  const orgName =
    ctx.organizationName ||
    (ctx.stage === 'network' && ctx.networkName
      ? `ศูนย์เครือข่ายสถานศึกษา ${ctx.networkName}`
      : 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑');

  const eventTitle =
    ctx.eventTitle || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ ประจำปีการศึกษา ๒๕๖๙';
  const chairmanLine =
    ctx.chairmanLine ||
    `(.....................................................)\n${
      ctx.stage === 'network'
        ? 'ประธานศูนย์เครือข่ายสถานศึกษา'
        : 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑'
    }`;

  let middleBody = 'ได้เข้าร่วมการแข่งขัน {{รายการแข่งขัน}}\nได้รับรางวัล {{รางวัล}}';
  if (roleKey === 'teacher') {
    middleBody =
      'ได้ปฏิบัติหน้าที่ ครูผู้ควบคุม/ฝึกสอน นักเรียนเข้าร่วมการแข่งขัน\nรายการ {{รายการแข่งขัน}}\nได้รับรางวัล {{รางวัล}}';
  } else if (roleKey === 'judge') {
    middleBody =
      'ได้รับการแต่งตั้งให้ปฏิบัติหน้าที่ {{ตำแหน่ง}}\nรายการ {{รายการแข่งขัน}}';
  } else if (roleKey === 'staff') {
    middleBody =
      'ได้ปฏิบัติหน้าที่ {{ตำแหน่ง}} ในการจัดงาน\n{{ชื่องาน}}';
  }

  return [
    {
      id: genId(),
      type: 'header',
      content: orgName,
      x: 10,
      y: 12,
      fontSize: 20,
      fontFamily: 'Prompt',
      color: '#1e3a8a',
      bold: true,
      italic: false,
      textAlign: 'center',
      width: 80,
    },
    {
      id: genId(),
      type: 'text',
      content: 'เกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า',
      x: 15,
      y: 21,
      fontSize: 22,
      fontFamily: 'Prompt',
      color: '#334155',
      bold: true,
      italic: false,
      textAlign: 'center',
      width: 70,
    },
    {
      id: genId(),
      type: 'name',
      content: '{{ชื่อ-นามสกุล}}',
      x: 10,
      y: 31,
      fontSize: 32,
      fontFamily: 'Prompt',
      color: '#0f172a',
      bold: true,
      italic: false,
      textAlign: 'center',
      width: 80,
    },
    {
      id: genId(),
      type: 'text',
      content: '{{โรงเรียน}}',
      x: 15,
      y: 41,
      fontSize: 18,
      fontFamily: 'Sarabun',
      color: '#1d4ed8',
      bold: true,
      italic: false,
      textAlign: 'center',
      width: 70,
    },
    {
      id: genId(),
      type: 'text',
      content: middleBody,
      x: 10,
      y: 48,
      fontSize: 17,
      fontFamily: 'Sarabun',
      color: '#1e293b',
      bold: false,
      italic: false,
      textAlign: 'center',
      width: 80,
    },
    {
      id: genId(),
      type: 'text',
      content: `${eventTitle}\nให้ไว้ ณ วันที่ {{วันที่ออก}}`,
      x: 15,
      y: 62,
      fontSize: 15,
      fontFamily: 'Sarabun',
      color: '#475569',
      bold: false,
      italic: false,
      textAlign: 'center',
      width: 70,
    },
    {
      id: genId(),
      type: 'certno',
      content: 'เลขที่ {{เลขที่}}',
      x: 5,
      y: 5,
      fontSize: 13,
      fontFamily: 'Sarabun',
      color: '#334155',
      bold: true,
      italic: false,
      textAlign: 'left',
      width: 30,
    },
    {
      id: genId(),
      type: 'qrcode',
      content: '',
      x: 6,
      y: 74,
      fontSize: 78,
      fontFamily: 'Sarabun',
      color: '#0f172a',
      bold: false,
      italic: false,
      textAlign: 'left',
      width: 11,
      height: 16,
    },
    {
      id: genId(),
      type: 'signature',
      content: '',
      x: 58,
      y: 70,
      width: 18,
      height: 11,
      removeBg: true,
    },
    {
      id: genId(),
      type: 'text',
      content: chairmanLine,
      x: 42,
      y: 80,
      fontSize: 13,
      fontFamily: 'Sarabun',
      color: '#1e293b',
      bold: false,
      italic: false,
      textAlign: 'center',
      width: 50,
    },
  ];
};

export const resolveCertPlaceholders = (content = '', certData = {}, settings = {}) => {
  const schoolDisplay = certData.schoolName
    ? certData.network && !String(certData.schoolName).includes(certData.network)
      ? `${certData.schoolName} (${certData.network})`
      : certData.schoolName
    : certData.network || '';

  const orgName =
    certData.stage === 'network' && certData.network
      ? `ศูนย์เครือข่ายสถานศึกษา ${certData.network}`
      : settings?.organizationName ||
        settings?.districtName ||
        'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑';

  const eventTitle =
    settings?.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ ประจำปีการศึกษา ๒๕๖๙';

  const fullAward =
    certData.fullAwardText || getOfficialFullAwardText(certData) || 'เข้าร่วมการแข่งขัน';
  const rankDisplay =
    certData.rankLabel ||
    getOfficialRankLabel(certData.rank, certData.score, certData.attendanceStatus) ||
    '';
  const medalDisplay =
    normalizeMedalLevel(certData.awardLevel, certData.score, certData.attendanceStatus) ||
    'เข้าร่วมการแข่งขัน';

  let text = String(content ?? '');
  if (/^(ชนะเลิศ|รองชนะเลิศ|ระดับ|เข้าร่วม)/.test(fullAward)) {
    text = text
      .replaceAll('ระดับ {{รางวัล}}', '{{รางวัล}}')
      .replaceAll('ระดับ{{รางวัล}}', '{{รางวัล}}');
  }

  return text
    .replaceAll('{{ชื่อ-นามสกุล}}', certData.recipientName || 'นาย/นาง/เด็กชาย ตัวอย่าง ทดสอบ')
    .replaceAll('{{โรงเรียน}}', schoolDisplay || 'โรงเรียนตัวอย่าง')
    .replaceAll('{{เครือข่าย}}', certData.network || '')
    .replaceAll('{{รายการแข่งขัน}}', certData.competitionName || certData.position || 'การแข่งขันทักษะทางวิชาการ')
    .replaceAll('{{ระดับชั้น}}', certData.level || '')
    .replaceAll('{{รางวัล}}', fullAward)
    .replaceAll('{{เหรียญรางวัล}}', medalDisplay)
    .replaceAll('{{อันดับ}}', rankDisplay)
    .replaceAll(
      '{{ตำแหน่ง}}',
      certData.position || CERT_ROLE_MAP[certData.role]?.label || 'ผู้เข้าร่วม'
    )
    .replaceAll('{{ชื่องาน}}', eventTitle)
    .replaceAll('{{หน่วยงาน}}', orgName)
    .replaceAll('{{วันที่ออก}}', formatThaiCertDate(certData.issuedAt))
    .replaceAll('{{เลขที่}}', certData.certNumber || 'ST-69-0001');
};

/**
 * Expand scored competition results (matched with registrations) into individual
 * student & teacher certificate recipient objects with canonical recipientKey values.
 */
export const buildCompetitionCertRecipients = ({
  stage = 'district',
  network = '',
  resultsList = [],
  regsList = [],
} = {}) => {
  const students = [];
  const teachers = [];
  const seenStu = new Set();
  const seenTea = new Set();

  (resultsList || []).forEach((res) => {
    if (
      !res ||
      res.attendanceStatus === 'absent' ||
      res.attendanceStatus === 'disqualified' ||
      res.awardLevel === 'ไม่มาแข่ง' ||
      res.awardLevel === 'ถูกตัดสิทธิ์'
    ) {
      return;
    }

    const effectiveNet = stage === 'network' ? res.network || network || '' : '';
    const scopeKey = getCertScopeKey(stage, effectiveNet);

    const reg =
      (regsList || []).find(
        (rg) =>
          rg.id === res.networkRegId ||
          rg.id === res.participantId ||
          (rg.competitionId === res.competitionId && rg.schoolName === res.schoolName)
      ) || {};

    const mergedEntry = {
      ...reg,
      ...res,
      students: res.students?.length ? res.students : reg.students,
      teachers: res.teachers?.length ? res.teachers : reg.teachers,
      studentName: res.studentName || reg.studentName,
      teacherName: res.teacherName || reg.teacherName,
    };

    const { students: stuList, teachers: teaList } = normalizeEntryMembers(mergedEntry, false);
    const awardLevel = normalizeMedalLevel(res.awardLevel, res.score, res.attendanceStatus);
    const rankLabel = getOfficialRankLabel(res.rank, res.score, res.attendanceStatus);
    const fullAwardText = getOfficialFullAwardText({
      score: res.score,
      rank: res.rank,
      awardLevel: res.awardLevel,
      rankLabel,
      attendanceStatus: res.attendanceStatus,
    });

    stuList.forEach((st, idx) => {
      if (!st.name) return;
      const recipientKey = `stu__${scopeKey}__${res.id}__${idx}`;
      if (seenStu.has(recipientKey)) return;
      seenStu.add(recipientKey);
      students.push({
        recipientKey,
        scopeKey,
        role: 'student',
        recipientName: st.name,
        level: st.level || res.studentLevel || '',
        schoolId: res.schoolId || reg.schoolId || '',
        schoolName: res.schoolName || '',
        network: res.network || effectiveNet || '',
        competitionName: res.competitionName || '',
        competitionId: res.competitionId || '',
        awardLevel,
        rankLabel,
        fullAwardText,
        rank: res.rank || null,
        score: res.score ?? null,
        position: 'นักเรียนผู้เข้าแข่งขัน',
        sourceId: res.id,
      });
    });

    teaList.forEach((tc, idx) => {
      if (!tc.name) return;
      const recipientKey = `tc__${scopeKey}__${res.id}__${idx}`;
      if (seenTea.has(recipientKey)) return;
      seenTea.add(recipientKey);
      teachers.push({
        recipientKey,
        scopeKey,
        role: 'teacher',
        recipientName: tc.name,
        level: res.studentLevel || '',
        schoolId: res.schoolId || reg.schoolId || '',
        schoolName: res.schoolName || '',
        network: res.network || effectiveNet || '',
        competitionName: res.competitionName || '',
        competitionId: res.competitionId || '',
        awardLevel,
        rankLabel,
        fullAwardText,
        rank: res.rank || null,
        score: res.score ?? null,
        position: 'ครูผู้ควบคุม/ฝึกสอน',
        sourceId: res.id,
      });
    });
  });

  return { students, teachers, all: [...students, ...teachers] };
};

export const COMPETITION_APPROVAL_ROLES = ['student', 'teacher'];
export const ADMIN_ONLY_CERT_ROLES = ['judge', 'staff'];

/**
 * Determine whether the current user is an Admin authorized to approve/manage
 * certificates for the given stage and network.
 * Scorers (tier 1) and School Admins (tier 1) are always rejected.
 */
export const canAdminApproveCertScope = ({
  user,
  roleMeta,
  stage = 'district',
  network = '',
} = {}) => {
  const tier = Number(roleMeta?.tier ?? 0);
  if (tier < 2) return false;
  if (stage === 'district') return tier >= 3;
  if (stage === 'network') {
    if (tier >= 3) return true;
    const userNet = String(user?.network || '').trim();
    if (!userNet) return false;
    const targetNet = String(network || '').trim();
    if (targetNet && userNet !== targetNet) return false;
    return true;
  }
  return false;
};

/**
 * Competition-level certificate approval is allowed ONLY when:
 * 1) the competition result is officially published, AND
 * 2) the user is an Admin authorized for that scope.
 */
export const canApproveCompetitionCerts = ({
  user,
  roleMeta,
  stage = 'district',
  network = '',
  published = false,
} = {}) =>
  Boolean(published) &&
  canAdminApproveCertScope({ user, roleMeta, stage, network });

/**
 * Filter a recipient list to strictly Students and Teachers only
 * (excludes Judges and Organizing Staff, which Admins approve separately).
 */
export const filterCompetitionApprovalRecipients = (recipients = []) =>
  (recipients || []).filter(
    (r) => r && (r.role === 'student' || r.role === 'teacher')
  );

/**
 * Strictly verify whether a committee record belongs to the active certificate scope.
 * Approved status is required, and network stage requires an exact non-empty network match.
 */
export const isCommitteeCertInScope = (
  com,
  activeScope = 'district',
  activeNetwork = ''
) => {
  if (!com || (com.status || 'approved') !== 'approved') return false;
  const cStage = com.stage === 'network' ? 'network' : 'district';
  if (cStage !== activeScope) return false;
  if (activeScope === 'network') {
    const targetNet = String(activeNetwork || '').trim();
    const comNet = String(com.network || '').trim();
    return targetNet !== '' && comNet === targetNet;
  }
  return true;
};
