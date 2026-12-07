/**
 * ข้อมูลคณะทำงานและทีมพัฒนาระบบการแข่งขันศิลปหัตถกรรมนักเรียน ครั้งที่ 74
 * สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1
 */

export const ABOUT_TEAM_GROUPS = [
  {
    id: 'developer',
    label: 'ทีมพัฒนาระบบ',
    subtitle: 'ออกแบบ พัฒนา และดูแลสถาปัตยกรรมระบบการแข่งขัน',
    gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  },
  {
    id: 'district_admin',
    label: 'แอดมินเขตพื้นที่',
    subtitle: 'ประสานงาน ดูแลข้อมูล และบริหารจัดการการแข่งขันระดับเขตพื้นที่การศึกษา',
    gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  },
  {
    id: 'advisor',
    label: 'ที่ปรึกษาระบบ',
    subtitle: 'ให้คำปรึกษา แนวทาง และกำกับดูแลการพัฒนาระบบ',
    gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  },
];

export const DEFAULT_ABOUT_TEAM = [
  // 1. ทีมพัฒนาระบบ
  {
    id: 'dev-1',
    group: 'developer',
    name: 'นายศิวพล ลันละนา',
    position: 'ครู รร.บ้านน้ำคำน้อย',
    duty: 'พัฒนาระบบ',
    isLead: true,
    leadLabel: 'หัวหน้าทีมพัฒนา',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'dev-2',
    group: 'developer',
    name: 'นายธนานนท์ หรสิทธิ์',
    position: 'ครู รร.บ้านทุ่งนางโอกฯ',
    duty: 'พัฒนาระบบ',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'dev-3',
    group: 'developer',
    name: 'นายทิวากร อ่อนน้อม',
    position: 'ครู รร.ชุมชนกู่จาน',
    duty: 'พัฒนาระบบ',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },

  // 2. แอดมินเขตพื้นที่
  {
    id: 'admin-1',
    group: 'district_admin',
    name: 'นายภูวดิท จันทรา',
    position: 'ครู รร.เมืองยโสธร',
    duty: 'แอดมินเขตพื้นที่',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'admin-2',
    group: 'district_admin',
    name: 'นางสาวกรณิกา โอบอ้อม',
    position: 'ครู รร.ชุมชนหนองคูฯ',
    duty: 'แอดมินเขตพื้นที่',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'admin-3',
    group: 'district_admin',
    name: 'นางสาวยลดา สิงหนสาย',
    position: 'ครู รร.บ้านดู่ทุ่งคำบอน',
    duty: 'แอดมินเขตพื้นที่',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'admin-4',
    group: 'district_admin',
    name: 'จ่าอากาศโทหญิงจันทิมา วงษ์กัณหา',
    position: 'ครู รร.บ้านเขื่องคำฯ',
    duty: 'แอดมินเขตพื้นที่',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },

  // 3. ที่ปรึกษาระบบ
  {
    id: 'adv-1',
    group: 'advisor',
    name: 'นายชนินทร จันละบุตร',
    position: 'ผอ.รร.บ้านยางน้อย',
    duty: 'ที่ปรึกษาระบบ',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'adv-2',
    group: 'advisor',
    name: 'นายปวรณัฏฐ์ จันทร์สว่าง',
    position: 'ผอ.รร.บ้านกุดระหวี่',
    duty: 'ที่ปรึกษาระบบ',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
  {
    id: 'adv-3',
    group: 'advisor',
    name: 'นายภัควิชญ์ เหลี่ยมโลก',
    position: 'ผอ.รร.ชุมชนบ้านสำโรง',
    duty: 'ที่ปรึกษาระบบ',
    isLead: false,
    leadLabel: '',
    linkedEmail: '',
    contactEmail: '',
    lineId: '',
    phone: '',
    photoUrl: '',
  },
];

export const cloneDefaultAboutTeam = () =>
  DEFAULT_ABOUT_TEAM.map((m) => ({ ...m }));

export const getEffectiveAboutTeam = (settings) => {
  if (Array.isArray(settings?.aboutTeam) && settings.aboutTeam.length > 0) {
    return settings.aboutTeam.map((m) => ({ ...m }));
  }
  return cloneDefaultAboutTeam();
};

export const getMemberBadgeText = (member) => {
  if (typeof member?.leadLabel === 'string') {
    return member.leadLabel.trim();
  }
  return member?.isLead ? 'หัวหน้าทีมพัฒนา' : '';
};

export const buildMemberContacts = (member) => {
  if (!member) return [];
  const items = [];

  const cleanPhone = String(member.phone || '').trim();
  if (cleanPhone) {
    const cleanDigits = cleanPhone.replace(/[^+\d]/g, '');
    items.push({
      type: 'phone',
      label: cleanPhone,
      href: cleanDigits ? `tel:${cleanDigits}` : '',
    });
  }

  const cleanLine = String(member.lineId || '').trim();
  if (cleanLine) {
    let lineHref = '';
    if (/^https?:\/\//i.test(cleanLine)) {
      lineHref = cleanLine;
    } else if (cleanLine.startsWith('@')) {
      lineHref = `https://line.me/R/ti/p/${encodeURIComponent(cleanLine)}`;
    } else {
      lineHref = `https://line.me/ti/p/~${encodeURIComponent(cleanLine)}`;
    }
    items.push({
      type: 'line',
      label: cleanLine,
      href: lineHref,
    });
  }

  const cleanEmail = String(member.contactEmail || '').trim();
  if (cleanEmail) {
    items.push({
      type: 'email',
      label: cleanEmail,
      href: `mailto:${cleanEmail}`,
    });
  }

  return items;
};

const THAI_HONORIFIC_REGEX =
  /^(จ่าอากาศโทหญิง|ว่าที่ร้อยตรีหญิง|ว่าที่ร้อยตรี|นางสาว|น\.ส\.|นาย|นาง|ดร\.|ผอ\.|ครู)\s*/i;

export const stripThaiHonorifics = (name = '') => {
  let clean = String(name || '').trim().replace(/\s+/g, ' ');
  // Strip chained prefixes if present (e.g. "ดร. ผอ. ...")
  for (let i = 0; i < 3; i += 1) {
    const next = clean.replace(THAI_HONORIFIC_REGEX, '').trim();
    if (next === clean) break;
    clean = next;
  }
  return clean;
};

const THAI_LEADING_VOWELS = new Set(['เ', 'แ', 'โ', 'ไ', 'ใ']);

const getFirstConsonantOrChar = (word = '') => {
  const chars = Array.from(String(word || '').trim());
  if (chars.length === 0) return '';
  if (THAI_LEADING_VOWELS.has(chars[0]) && chars[1]) {
    return chars[1];
  }
  return chars[0];
};

export const getThaiInitials = (name = '') => {
  const clean = stripThaiHonorifics(name);
  if (!clean) return 'ค';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${getFirstConsonantOrChar(parts[0])}${getFirstConsonantOrChar(parts[parts.length - 1])}`;
  }
  return getFirstConsonantOrChar(parts[0]) || 'ค';
};

export const findMatchingUserPhoto = (member, allUsers = []) => {
  if (!member || !Array.isArray(allUsers) || allUsers.length === 0) return null;

  const targetEmail = String(member.linkedEmail || '').trim().toLowerCase();
  const extractPhoto = (u) => String(u?.googlePhotoURL || u?.photoURL || '').trim();
  const extractEmail = (u) => String(u?.linkedGmail || u?.email || '').trim();

  if (targetEmail) {
    const byEmail = allUsers.find((u) => {
      const photo = extractPhoto(u);
      if (!photo) return false;
      const g = String(u?.linkedGmail || '').trim().toLowerCase();
      const e = String(u?.email || '').trim().toLowerCase();
      return g === targetEmail || e === targetEmail;
    });
    if (byEmail) {
      return {
        photoUrl: extractPhoto(byEmail),
        matchedEmail: extractEmail(byEmail) || targetEmail,
        matchedUser: byEmail,
      };
    }
  }

  const targetName = stripThaiHonorifics(member.name || '').toLowerCase();
  if (!targetName) return null;

  const byName = allUsers.find((u) => {
    const photo = extractPhoto(u);
    if (!photo) return false;
    const uName = stripThaiHonorifics(u?.displayName || u?.name || '').toLowerCase();
    return Boolean(uName) && uName === targetName;
  });

  if (byName) {
    return {
      photoUrl: extractPhoto(byName),
      matchedEmail: extractEmail(byName),
      matchedUser: byName,
    };
  }

  return null;
};
