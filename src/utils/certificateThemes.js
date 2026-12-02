/**
 * Official Thai certificate theme palettes, decorative border styles,
 * image compression helper, and district/network template resolver.
 */

export const CERT_THEMES = [
  {
    key: 'classic-gold',
    label: 'ทองคำคลาสสิก',
    swatch: '#D97706',
    borderOuter: '#B45309',
    borderInner: '#F59E0B',
    cornerColor: '#92400E',
    accentColor: '#D97706',
    headingColor: '#78350F',
    subtitleColor: '#92400E',
    recipientColor: '#B45309',
    badgeBg: '#FEF3C7',
    badgeBorder: '#FCD34D',
    badgeText: '#B45309',
    bgGradient: 'radial-gradient(circle at center, #ffffff 0%, #fffbeb 100%)',
    barGradient: 'linear-gradient(90deg, #b45309 0%, #f59e0b 50%, #b45309 100%)',
  },
  {
    key: 'emerald-jade',
    label: 'เขียวมรกต',
    swatch: '#059669',
    borderOuter: '#047857',
    borderInner: '#34D399',
    cornerColor: '#065F46',
    accentColor: '#059669',
    headingColor: '#064E3B',
    subtitleColor: '#047857',
    recipientColor: '#047857',
    badgeBg: '#D1FAE5',
    badgeBorder: '#6EE7B7',
    badgeText: '#065F46',
    bgGradient: 'radial-gradient(circle at center, #ffffff 0%, #ecfdf5 100%)',
    barGradient: 'linear-gradient(90deg, #047857 0%, #10b981 50%, #0d9488 100%)',
  },
  {
    key: 'royal-blue',
    label: 'น้ำเงินราชสีห์',
    swatch: '#1D4ED8',
    borderOuter: '#1E40AF',
    borderInner: '#60A5FA',
    cornerColor: '#1E3A8A',
    accentColor: '#2563EB',
    headingColor: '#1E3A8A',
    subtitleColor: '#1D4ED8',
    recipientColor: '#1D4ED8',
    badgeBg: '#DBEAFE',
    badgeBorder: '#93C5FD',
    badgeText: '#1E40AF',
    bgGradient: 'radial-gradient(circle at center, #ffffff 0%, #eff6ff 100%)',
    barGradient: 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 50%, #0284c7 100%)',
  },
  {
    key: 'crimson-lotus',
    label: 'แดงบัวหลวง',
    swatch: '#E11D48',
    borderOuter: '#9F1239',
    borderInner: '#FB7185',
    cornerColor: '#881337',
    accentColor: '#E11D48',
    headingColor: '#881337',
    subtitleColor: '#BE123C',
    recipientColor: '#BE123C',
    badgeBg: '#FFE4E6',
    badgeBorder: '#FDA4AF',
    badgeText: '#9F1239',
    bgGradient: 'radial-gradient(circle at center, #ffffff 0%, #fff1f2 100%)',
    barGradient: 'linear-gradient(90deg, #9f1239 0%, #e11d48 50%, #f59e0b 100%)',
  },
  {
    key: 'violet-orchid',
    label: 'ม่วงกล้วยไม้',
    swatch: '#7C3AED',
    borderOuter: '#5B21B6',
    borderInner: '#A78BFA',
    cornerColor: '#4C1D95',
    accentColor: '#7C3AED',
    headingColor: '#4C1D95',
    subtitleColor: '#6D28D9',
    recipientColor: '#6D28D9',
    badgeBg: '#EDE9FE',
    badgeBorder: '#C4B5FD',
    badgeText: '#5B21B6',
    bgGradient: 'radial-gradient(circle at center, #ffffff 0%, #f5f3ff 100%)',
    barGradient: 'linear-gradient(90deg, #5b21b6 0%, #7c3aed 50%, #db2777 100%)',
  },
  {
    key: 'minimal-ivory',
    label: 'มินิมอลขาวงาช้าง',
    swatch: '#334155',
    borderOuter: '#334155',
    borderInner: '#94A3B8',
    cornerColor: '#1E293B',
    accentColor: '#475569',
    headingColor: '#0F172A',
    subtitleColor: '#334155',
    recipientColor: '#0F172A',
    badgeBg: '#F1F5F9',
    badgeBorder: '#CBD5E1',
    badgeText: '#1E293B',
    bgGradient: 'radial-gradient(circle at center, #ffffff 0%, #f8fafc 100%)',
    barGradient: 'linear-gradient(90deg, #1e293b 0%, #475569 50%, #b45309 100%)',
  },
];

export const CERT_BORDER_STYLES = [
  { key: 'ornate', label: 'กรอบไทยประยุกต์สองชั้น', desc: 'กรอบคู่พร้อมลวดลายมุม 4 ด้าน' },
  { key: 'classic', label: 'กรอบเส้นคู่คลาสสิก', desc: 'เรียบหรูเป็นทางการ' },
  { key: 'modern', label: 'แถบสีโมเดิร์นบน–ล่าง', desc: 'แถบไล่สีร่วมสมัย' },
  { key: 'none', label: 'ไม่ใส่กรอบ (พื้นหลังอิสระ)', desc: 'เหมาะสำหรับอัปโหลดพื้นหลัง Canva' },
];

export const getCertTheme = (themeKey) =>
  CERT_THEMES.find((t) => t.key === themeKey) || CERT_THEMES[0];

/**
 * Resizes and compresses an uploaded image file to a compact base64 Data URL
 * suitable for storing inside a per-network Firestore certificate document.
 */
export const compressCertImage = (
  file,
  { maxWidth = 600, maxHeight = 600, quality = 0.85, preservePng = false } = {}
) =>
  new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file provided'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        const targetW = Math.max(1, Math.round(width * ratio));
        const targetH = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        if (!preservePng) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const mime = preservePng ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

/**
 * Merges base district settings with network-specific schedule and custom certificate
 * template settings when rendering a network-level certificate.
 */
export const resolveCertificateSettings = ({
  stage = 'district',
  networkName = '',
  districtSettings = {},
  networkCertTemplates = {},
  networkSchedules = {},
} = {}) => {
  const base = districtSettings || {};

  if (stage !== 'network' || !networkName) {
    return {
      themeKey: 'classic-gold',
      borderStyle: 'ornate',
      showWatermark: true,
      headingText: 'เกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า',
      ...base,
      organizationName: base.organizationName || base.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา ยโสธร เขต ๑',
    };
  }

  const netSched = networkSchedules?.[networkName] || {};
  const netTpl = networkCertTemplates?.[networkName] || {};

  const defaultOrg = `ศูนย์เครือข่ายสถานศึกษา ${networkName}`;
  const defaultSubtitle =
    base.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑';
  const defaultChairPos = `ประธานศูนย์เครือข่ายสถานศึกษา ${networkName}`;
  const defaultEventDate =
    netSched.competitionDateText ||
    base.networkDate ||
    base.eventDate ||
    'ระหว่างวันที่ ๑ – ๑๐ พฤศจิกายน พ.ศ. ๒๕๖๙';

  return {
    ...base,
    themeKey: 'emerald-jade',
    borderStyle: 'ornate',
    showWatermark: true,
    headingText: 'เกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า',
    organizationName: defaultOrg,
    subtitle: defaultSubtitle,
    chairmanName: base.chairmanName || 'ประธานศูนย์เครือข่าย',
    chairmanPosition: defaultChairPos,
    eventDate: defaultEventDate,
    certPrefix: 'NET',
    ...netTpl,
    isCustomNetworkTemplate: Boolean(networkCertTemplates?.[networkName]),
  };
};
