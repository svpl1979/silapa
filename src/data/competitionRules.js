/**
 * Official SILLAPA Competition Rules PDF Directory
 * Reference: https://sillapa.net/home/sillapa70-rule/
 * Maps each system competition category to its official OBEC PDF rulebook
 * while allowing per-competition custom `comp.ruleUrl` overrides by District Admin.
 */

export const SILLAPA_RULES_HOME = 'https://sillapa.net/home/sillapa70-rule/';
export const SILLAPA_ANNOUNCEMENT_PDF = 'https://www.sillapa.net/rule70/ann-sillapa-70.pdf';
export const SILLAPA_GUIDEBOOK_PDF = 'https://www.sillapa.net/rule70/gbook-v625.pdf';

const BASE = 'https://www.sillapa.net/rule70';

export const CATEGORY_RULE_DOCS = {
  'ภาษาไทย': {
    title: 'เกณฑ์การแข่งขันกลุ่มสาระภาษาไทย',
    pdfUrl: `${BASE}/thai-70.pdf`,
  },
  'คณิตศาสตร์': {
    title: 'เกณฑ์การแข่งขันกลุ่มสาระคณิตศาสตร์',
    pdfUrl: `${BASE}/math-70.pdf`,
  },
  'วิทยาศาสตร์และเทคโนโลยี': {
    title: 'เกณฑ์การแข่งขันกลุ่มสาระวิทยาศาสตร์และเทคโนโลยี',
    pdfUrl: `${BASE}/science-70.pdf`,
  },
  'วิทยาศาสตร์': {
    title: 'เกณฑ์การแข่งขันกลุ่มสาระวิทยาศาสตร์',
    pdfUrl: `${BASE}/science-70.pdf`,
  },
  'สังคมศึกษา ศาสนาและวัฒนธรรม': {
    title: 'เกณฑ์การแข่งขันสังคมศึกษา ศาสนา และวัฒนธรรม',
    pdfUrl: `${BASE}/social-70.pdf`,
  },
  'สังคมศึกษา ศาสนา และวัฒนธรรม': {
    title: 'เกณฑ์การแข่งขันสังคมศึกษา ศาสนา และวัฒนธรรม',
    pdfUrl: `${BASE}/social-70.pdf`,
  },
  'สุขศึกษา และพลศึกษา': {
    title: 'เกณฑ์การแข่งขันสุขศึกษาและพลศึกษา',
    pdfUrl: `${BASE}/health-70.pdf`,
  },
  'ศิลปะ-ทัศนศิลป์': {
    title: 'เกณฑ์การแข่งขันศิลปะ (ทัศนศิลป์)',
    pdfUrl: `${BASE}/vis-art-70.pdf`,
  },
  'ศิลปะ-ดนตรี': {
    title: 'เกณฑ์การแข่งขันศิลปะ (ดนตรี)',
    pdfUrl: `${BASE}/mu-art-70.pdf`,
    extraDocs: [
      { label: 'เกณฑ์ดนตรีอีสาน (PDF)', url: `${BASE}/esanmusic-70.pdf` },
    ],
  },
  'ศิลปะ-นาฏศิลป์': {
    title: 'เกณฑ์การแข่งขันศิลปะ (นาฏศิลป์)',
    pdfUrl: `${BASE}/ac-art-70.pdf`,
  },
  'ภาษาต่างประเทศ': {
    title: 'เกณฑ์การแข่งขันกลุ่มสาระภาษาต่างประเทศ',
    pdfUrl: `${BASE}/english-70.pdf`,
  },
  'กิจกรรมพัฒนาผู้เรียน': {
    title: 'เกณฑ์การแข่งขันกิจกรรมพัฒนาผู้เรียน',
    pdfUrl: `${BASE}/activity-70.pdf`,
  },
  'คอมพิวเตอร์': {
    title: 'เกณฑ์การแข่งขันคอมพิวเตอร์',
    pdfUrl: `${BASE}/computer-70.pdf`,
  },
  'หุ่นยนต์': {
    title: 'เกณฑ์การแข่งขันหุ่นยนต์',
    pdfUrl: `${BASE}/robot-70.pdf`,
  },
  'การงานอาชีพ': {
    title: 'เกณฑ์การแข่งขันการงานอาชีพ',
    pdfUrl: `${BASE}/job-70.pdf`,
  },
  'ปฐมวัย': {
    title: 'เกณฑ์การแข่งขันกิจกรรมปฐมวัย',
    pdfUrl: `${BASE}/preschool-70.pdf`,
  },
  'กิจกรรมปฐมวัย': {
    title: 'เกณฑ์การแข่งขันกิจกรรมปฐมวัย',
    pdfUrl: `${BASE}/preschool-70.pdf`,
  },
  'นักบินน้อย': {
    title: 'เกณฑ์การแข่งขันนักบินน้อย สพฐ.',
    pdfUrl: `${BASE}/pilot-70.pdf`,
  },
};

const INCLUSIVE_RULE_DOC = {
  title: 'เกณฑ์การแข่งขันการศึกษาพิเศษ (โรงเรียนเรียนรวม)',
  pdfUrl: `${BASE}/ss-70.pdf`,
  extraDocs: [
    { label: 'เอกสารแก้ไขเพิ่มเติม เรียนรวม (PDF)', url: `${BASE}/c-ss-70.pdf` },
    { label: 'เกณฑ์การศึกษาพิเศษ (PDF)', url: `${BASE}/special-70.pdf` },
  ],
};

/**
 * Resolve official rulebook PDF metadata for a competition category group.
 */
export const getRuleDocForGroup = (groupName = '') => {
  const name = String(groupName || '').trim();
  if (!name) {
    return {
      title: 'รวมเกณฑ์การแข่งขันงานศิลปหัตถกรรมนักเรียน',
      pdfUrl: SILLAPA_RULES_HOME,
    };
  }
  if (CATEGORY_RULE_DOCS[name]) {
    return CATEGORY_RULE_DOCS[name];
  }
  if (name.includes('เรียนรวม') || name.includes('พิเศษ')) {
    return INCLUSIVE_RULE_DOC;
  }
  if (name.includes('ภาษาไทย')) return CATEGORY_RULE_DOCS['ภาษาไทย'];
  if (name.includes('คณิต')) return CATEGORY_RULE_DOCS['คณิตศาสตร์'];
  if (name.includes('วิทย์') || name.includes('วิทยาศาสตร')) return CATEGORY_RULE_DOCS['วิทยาศาสตร์และเทคโนโลยี'];
  if (name.includes('สังคม')) return CATEGORY_RULE_DOCS['สังคมศึกษา ศาสนาและวัฒนธรรม'];
  if (name.includes('สุขศึกษา') || name.includes('พลศึกษา')) return CATEGORY_RULE_DOCS['สุขศึกษา และพลศึกษา'];
  if (name.includes('ทัศนศิลป์')) return CATEGORY_RULE_DOCS['ศิลปะ-ทัศนศิลป์'];
  if (name.includes('ดนตรี')) return CATEGORY_RULE_DOCS['ศิลปะ-ดนตรี'];
  if (name.includes('นาฏศิลป์')) return CATEGORY_RULE_DOCS['ศิลปะ-นาฏศิลป์'];
  if (name.includes('ภาษาต่างประเทศ') || name.includes('อังกฤษ')) return CATEGORY_RULE_DOCS['ภาษาต่างประเทศ'];
  if (name.includes('พัฒนาผู้เรียน')) return CATEGORY_RULE_DOCS['กิจกรรมพัฒนาผู้เรียน'];
  if (name.includes('คอมพิวเตอร์')) return CATEGORY_RULE_DOCS['คอมพิวเตอร์'];
  if (name.includes('หุ่นยนต์')) return CATEGORY_RULE_DOCS['หุ่นยนต์'];
  if (name.includes('การงาน')) return CATEGORY_RULE_DOCS['การงานอาชีพ'];
  if (name.includes('ปฐมวัย')) return CATEGORY_RULE_DOCS['ปฐมวัย'];
  if (name.includes('นักบิน')) return CATEGORY_RULE_DOCS['นักบินน้อย'];

  return {
    title: `เกณฑ์การแข่งขัน ${name}`,
    pdfUrl: SILLAPA_RULES_HOME,
  };
};

/**
 * Resolve rule URL for a specific competition (supports custom per-competition override `comp.ruleUrl`).
 */
export const getRuleUrlForCompetition = (comp) => {
  if (comp?.ruleUrl && /^https?:\/\//i.test(String(comp.ruleUrl).trim())) {
    return String(comp.ruleUrl).trim();
  }
  return getRuleDocForGroup(comp?.group || '').pdfUrl;
};
