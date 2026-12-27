const SAFE_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const SAFE_LOWER = 'abcdefghjkmnpqrstuvwxyz';
const SAFE_DIGITS = '23456789';
const SAFE_ALL = SAFE_UPPER + SAFE_LOWER + SAFE_DIGITS;

const getRandomIndex = (max) => {
  if (max <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
};

const pickFrom = (charset) => charset[getRandomIndex(charset.length)];

/**
 * Generate a readable password without ambiguous characters (0, O, o, 1, I, l).
 * Guarantees at least 2 uppercase, 2 lowercase, and 2 digits.
 */
export const generateReadablePassword = (length = 8) => {
  const finalLen = Math.max(8, Number(length) || 8);
  const chars = [
    pickFrom(SAFE_UPPER),
    pickFrom(SAFE_UPPER),
    pickFrom(SAFE_LOWER),
    pickFrom(SAFE_LOWER),
    pickFrom(SAFE_DIGITS),
    pickFrom(SAFE_DIGITS),
  ];
  while (chars.length < finalLen) {
    chars.push(pickFrom(SAFE_ALL));
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = getRandomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
};

/**
 * Build a clean unique loginId for a network group (e.g. "3 วารีราชเดช" -> "net03").
 * Appends "_2", "_3", ... if already taken (case-insensitive, ignoring @domain).
 */
export const buildUniqueNetworkLoginId = (networkName = '', existingIds = []) => {
  const normalizedTaken = new Set();
  (existingIds || []).forEach((raw) => {
    const val = String(raw || '').trim().toLowerCase();
    if (!val) return;
    normalizedTaken.add(val);
    const localPart = val.split('@')[0];
    if (localPart) normalizedTaken.add(localPart);
  });

  const num = parseInt(String(networkName || '').trim(), 10);
  const base = num > 0 ? `net${String(num).padStart(2, '0')}` : 'netadmin';

  if (!normalizedTaken.has(base)) return base;
  let suffix = 2;
  while (normalizedTaken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
};

const ADMIN_STATUS_ORDER = {
  active: 0,
  pending: 1,
  suspended: 2,
};

const defaultGetRoles = (u) => {
  if (!u) return [];
  if (Array.isArray(u.roles) && u.roles.length > 0) return u.roles;
  return u.role ? [u.role] : [];
};

/**
 * Build a complete 1 -> 18 network coverage roster showing which networks
 * already have a network_admin account vs which are still missing.
 */
export const buildNetworkCoverageRows = ({
  networkGroups = [],
  schools = [],
  allUsers = [],
  getRolesFn = defaultGetRoles,
} = {}) => {
  const netSet = new Set();
  (networkGroups || []).forEach((n) => {
    const clean = String(n || '').trim();
    if (clean) netSet.add(clean);
  });
  (schools || []).forEach((s) => {
    const clean = String(s?.network || '').trim();
    if (clean) netSet.add(clean);
  });
  (allUsers || []).forEach((u) => {
    const clean = String(u?.network || '').trim();
    if (clean) netSet.add(clean);
  });

  const sortedNames = [...netSet].sort(
    (a, b) => (parseInt(a, 10) || 999) - (parseInt(b, 10) || 999)
  );

  const schoolCounts = {};
  (schools || []).forEach((s) => {
    const net = String(s?.network || '').trim();
    if (!net) return;
    schoolCounts[net] = (schoolCounts[net] || 0) + 1;
  });

  const adminsByNet = {};
  (allUsers || []).forEach((u) => {
    if (!u || u.status === 'rejected') return;
    const roles = getRolesFn(u);
    if (!roles.includes('network_admin')) return;
    const net = String(u.network || '').trim();
    if (!net) return;
    if (!adminsByNet[net]) adminsByNet[net] = [];
    adminsByNet[net].push(u);
  });

  return sortedNames.map((netName) => {
    const num = parseInt(netName, 10);
    const numberBadge = num > 0 ? num : null;
    const displayName = netName.replace(/^\d+\s*/, '').trim() || netName;
    const admins = (adminsByNet[netName] || []).slice().sort((a, b) => {
      const oa = ADMIN_STATUS_ORDER[a.status] ?? 9;
      const ob = ADMIN_STATUS_ORDER[b.status] ?? 9;
      if (oa !== ob) return oa - ob;
      return String(a.displayName || '').localeCompare(String(b.displayName || ''), 'th');
    });
    const activeAdmins = admins.filter((a) => a.status === 'active');

    return {
      netName,
      numberBadge,
      displayName,
      defaultDisplayName: `แอดมินเครือข่าย${displayName}`,
      schoolCount: schoolCounts[netName] || 0,
      admins,
      activeAdmins,
      hasAdmin: admins.length > 0,
      hasActiveAdmin: activeAdmins.length > 0,
    };
  });
};

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const extractVaultPasswordMap = (vaultItems = {}) => {
  const out = {};
  if (!vaultItems || typeof vaultItems !== 'object') return out;
  Object.entries(vaultItems).forEach(([uid, entry]) => {
    if (!uid) return;
    const pw = typeof entry === 'string' ? entry : entry?.password;
    if (typeof pw === 'string' && pw.trim()) {
      out[uid] = pw.trim();
    }
  });
  return out;
};

/**
 * Build scoped printable CSS + HTML fragment for network admin meeting handouts.
 * Reused for both A4 iframe print and html2pdf.js direct PDF export.
 */
export const buildPrintableNetworkCredsBodyHtml = ({
  rows = [],
  generatedPasswords = {},
  mode = 'slips',
  districtName = 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1',
  academicYear = '2569',
  siteUrl = 'https://silapa.web.app',
  meetingTitle = 'เอกสารแจ้งชื่อผู้ใช้และรหัสผ่านแอดมินกลุ่มเครือข่าย',
} = {}) => {
  const safeDistrict = escapeHtml(districtName);
  const safeYear = escapeHtml(academicYear);
  const safeUrl = escapeHtml(siteUrl);
  const safeTitle = escapeHtml(meetingTitle);
  const printedAt = escapeHtml(
    new Date().toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  );

  // Flatten rows into printable items (each admin gets a slip/row; missing networks get a placeholder row)
  const items = [];
  (rows || []).forEach((row) => {
    if (Array.isArray(row.admins) && row.admins.length > 0) {
      row.admins.forEach((admin) => {
        const plainPw = generatedPasswords?.[admin.uid] || '';
        items.push({
          netName: row.netName,
          numberBadge: row.numberBadge,
          displayName: row.displayName,
          adminName: admin.displayName || row.defaultDisplayName,
          loginId: admin.loginId || admin.email || '-',
          password: plainPw,
          linkedGmail: admin.linkedGmail || admin.requestedGmail || '',
          status: admin.status || 'active',
          hasAdmin: true,
        });
      });
    } else {
      items.push({
        netName: row.netName,
        numberBadge: row.numberBadge,
        displayName: row.displayName,
        adminName: '(ยังไม่ได้สร้างบัญชีแอดมิน)',
        loginId: '-',
        password: '',
        linkedGmail: '',
        status: 'missing',
        hasAdmin: false,
      });
    }
  });

  const bodyContent =
    mode === 'table'
      ? `
      <div class="doc-header">
        <div class="doc-badge">งานศิลปหัตถกรรมนักเรียน ครั้งที่ 74 • ปีการศึกษา ${safeYear}</div>
        <h1>${safeTitle}</h1>
        <p class="doc-sub">${safeDistrict} • วันที่พิมพ์ ${printedAt}</p>
        <p class="doc-url">ทางเข้าใช้งานระบบ: <strong>${safeUrl}/login?role=network</strong></p>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:42px;text-align:center;">ที่</th>
            <th style="width:170px;">กลุ่มเครือข่าย</th>
            <th>ชื่อผู้ดูแลระบบ</th>
            <th style="width:118px;">ชื่อผู้ใช้ (ID)</th>
            <th style="width:155px;">รหัสผ่าน / หมายเหตุ</th>
            <th style="width:125px;text-align:center;">ลงชื่อรับเอกสาร</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map((it, idx) => {
              const pwCell = !it.hasAdmin
                ? '<span class="muted">ยังไม่มีบัญชี</span>'
                : it.password
                ? `<span class="mono-pw">${escapeHtml(it.password)}</span>`
                : it.linkedGmail
                ? `<span class="muted">ใช้รหัสเดิม / Gmail:<br/>${escapeHtml(it.linkedGmail)}</span>`
                : '<span class="muted">ใช้รหัสผ่านเดิมที่ตั้งไว้</span>';
              return `
              <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td><strong>${escapeHtml(it.netName)}</strong></td>
                <td>${escapeHtml(it.adminName)}</td>
                <td><span class="mono-id">${escapeHtml(it.loginId)}</span></td>
                <td>${pwCell}</td>
                <td class="sig-cell">&nbsp;</td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>
      <p class="footer-note">หมายเหตุ: กรุณาเก็บรักษาเอกสารรหัสผ่านเป็นความลับ และแนะนำให้ผู้ดูแลเครือข่ายผูกบัญชี Gmail หลังเข้าสู่ระบบครั้งแรกเพื่อความสะดวกและความปลอดภัย</p>
      `
      : `
      <div class="doc-header compact">
        <div class="doc-badge">บัตรตัดแจกสำหรับประชุมแอดมินกลุ่มเครือข่าย • ปีการศึกษา ${safeYear}</div>
        <h1>${safeTitle}</h1>
        <p class="doc-sub">${safeDistrict} • วันที่พิมพ์ ${printedAt} • รวม ${items.length} บัตร</p>
      </div>
      <div class="slips-grid">
        ${items
          .map((it) => {
            const pwBlock = !it.hasAdmin
              ? '<span class="muted">ยังไม่ได้สร้างบัญชี</span>'
              : it.password
              ? `<span class="mono-pw">${escapeHtml(it.password)}</span>`
              : it.linkedGmail
              ? `<span class="small-note">ใช้รหัสเดิม หรือเข้าด้วย Gmail:<br/>${escapeHtml(it.linkedGmail)}</span>`
              : '<span class="small-note">ใช้รหัสผ่านเดิมที่ตั้งไว้ / ผูก Gmail</span>';
            return `
            <div class="slip-card">
              <div class="slip-top">
                <span class="net-num">${escapeHtml(it.numberBadge || '-')}</span>
                <div class="slip-title-wrap">
                  <div class="slip-kicker">กลุ่มเครือข่ายสถานศึกษา</div>
                  <div class="slip-net">${escapeHtml(it.netName)}</div>
                </div>
              </div>
              <div class="slip-body">
                <div class="slip-row"><span class="lbl">ผู้ดูแล:</span><span class="val">${escapeHtml(it.adminName)}</span></div>
                <div class="slip-row"><span class="lbl">เว็บไซต์:</span><span class="val url">${safeUrl}</span></div>
                <div class="cred-box">
                  <div class="cred-item">
                    <span class="cred-lbl">ชื่อผู้ใช้ (Login ID)</span>
                    <span class="mono-id">${escapeHtml(it.loginId)}</span>
                  </div>
                  <div class="cred-item">
                    <span class="cred-lbl">รหัสผ่าน (Password)</span>
                    ${pwBlock}
                  </div>
                </div>
              </div>
              <div class="slip-foot">
                วิธีเข้า: เลือกการ์ดกลุ่มเครือข่าย <strong>${escapeHtml(it.displayName)}</strong> → เลือก "แอดมินกลุ่มเครือข่าย" → กรอก ID และรหัสผ่าน (แนะนำให้ผูก Gmail หลังเข้าใช้งาน)
              </div>
            </div>`;
          })
          .join('')}
      </div>
      `;

  return `
  <style>
    .net-creds-print-root, .net-creds-print-root * { box-sizing: border-box; }
    .net-creds-print-root {
      margin: 0;
      padding: 6px 8px;
      font-family: 'Trirong', serif;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .net-creds-print-root .doc-header {
      text-align: center;
      border-bottom: 2px solid #059669;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .net-creds-print-root .doc-header.compact {
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .net-creds-print-root .doc-badge {
      display: inline-block;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      border-radius: 999px;
      padding: 2px 12px;
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .net-creds-print-root h1 {
      margin: 4px 0 2px;
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
    }
    .net-creds-print-root .doc-sub {
      margin: 0;
      font-size: 11.5px;
      color: #475569;
    }
    .net-creds-print-root .doc-url {
      margin: 4px 0 0;
      font-size: 12px;
      color: #0369a1;
    }
    .net-creds-print-root table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .net-creds-print-root th,
    .net-creds-print-root td {
      border: 1px solid #cbd5e1;
      padding: 7px 8px;
      vertical-align: middle;
    }
    .net-creds-print-root thead th {
      background: #f1f5f9;
      font-weight: 700;
      color: #1e293b;
      text-align: left;
    }
    .net-creds-print-root tbody tr { break-inside: avoid; page-break-inside: avoid; }
    .net-creds-print-root .sig-cell { height: 34px; }
    .net-creds-print-root .slips-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .net-creds-print-root .slip-card {
      border: 1.5px dashed #64748b;
      border-radius: 12px;
      padding: 11px 12px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .net-creds-print-root .slip-top {
      display: flex;
      align-items: center;
      gap: 9px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
    }
    .net-creds-print-root .net-num {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: #059669;
      color: #ffffff;
      font-weight: 800;
      font-size: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .net-creds-print-root .slip-kicker {
      font-size: 9.5px;
      color: #047857;
      font-weight: 700;
      line-height: 1.1;
    }
    .net-creds-print-root .slip-net {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.25;
    }
    .net-creds-print-root .slip-body {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 11.5px;
    }
    .net-creds-print-root .slip-row {
      display: flex;
      gap: 6px;
    }
    .net-creds-print-root .slip-row .lbl {
      color: #64748b;
      font-weight: 600;
      min-width: 52px;
    }
    .net-creds-print-root .slip-row .val {
      color: #0f172a;
      font-weight: 700;
      word-break: break-word;
    }
    .net-creds-print-root .slip-row .val.url {
      color: #0369a1;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
    }
    .net-creds-print-root .cred-box {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 3px;
    }
    .net-creds-print-root .cred-item {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 5px 7px;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .net-creds-print-root .cred-lbl {
      font-size: 9.5px;
      color: #475569;
      font-weight: 600;
    }
    .net-creds-print-root .mono-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
    }
    .net-creds-print-root .mono-pw {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      font-weight: 800;
      color: #047857;
      letter-spacing: 0.4px;
    }
    .net-creds-print-root .muted {
      color: #64748b;
      font-size: 10.5px;
    }
    .net-creds-print-root .small-note {
      color: #475569;
      font-size: 10px;
      line-height: 1.25;
    }
    .net-creds-print-root .slip-foot {
      font-size: 9.5px;
      color: #334155;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 6px;
      padding: 4px 6px;
      line-height: 1.35;
    }
    .net-creds-print-root .footer-note {
      margin-top: 10px;
      font-size: 10.5px;
      color: #475569;
    }
  </style>
  <div class="net-creds-print-root">
    ${bodyContent}
  </div>`;
};

/**
 * Build A4 print-ready HTML document for network admin meeting handouts.
 * mode: 'slips' (2-column cut-out cards) | 'table' (summary register with signature column)
 */
export const buildPrintableNetworkCredsHtml = (options = {}) => {
  const safeTitle = escapeHtml(
    options.meetingTitle || 'เอกสารแจ้งชื่อผู้ใช้และรหัสผ่านแอดมินกลุ่มเครือข่าย'
  );
  const inner = buildPrintableNetworkCredsBodyHtml(options);
  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Trirong:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 12mm; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
  </style>
</head>
<body>
  ${inner}
</body>
</html>`;
};
