import React, { useState, useMemo, useEffect, useRef } from 'react';
import { X, Printer, Download, CheckSquare, Square, Layers, FileText, MapPin } from 'lucide-react';
import {
  COMPETITION_GROUPS,
  GROUP_VENUE_MAP,
  GRADE_LEVELS,
  COMPETITION_STAGES,
  getCompetitionStageMeta,
} from '../data/mockData';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const toThaiDigits = (input) => {
  const thaiDigits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return String(input).replace(/\d/g, (d) => thaiDigits[Number(d)]);
};

const getThaiPrintDate = () => {
  try {
    return new Date().toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return '';
  }
};

const CompetitionPrintModal = ({
  isOpen,
  onClose,
  initialGroup = 'ALL',
  competitions = [],
  settings = {},
  isAdminView = false,
}) => {
  const previewRef = useRef(null);

  // Build ordered group list from COMPETITION_GROUPS plus any custom groups
  const orderedGroups = useMemo(() => {
    const present = new Set(competitions.map((c) => c.group).filter(Boolean));
    const official = COMPETITION_GROUPS.filter((g) => present.has(g));
    const extras = [...present].filter((g) => !COMPETITION_GROUPS.includes(g));
    return [...official, ...extras];
  }, [competitions]);

  const [selectedGroups, setSelectedGroups] = useState([]);
  const [groupByMode, setGroupByMode] = useState('group'); // 'group' | 'level'
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [statusScope, setStatusScope] = useState('enabled'); // 'enabled' | 'all' | 'disabled'
  const [pageBreakPerGroup, setPageBreakPerGroup] = useState(false);
  const [showVenueColumn, setShowVenueColumn] = useState(true);
  const [showQuotaColumn, setShowQuotaColumn] = useState(true);
  const [showStageColumn, setShowStageColumn] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Sync defaults when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (initialGroup && initialGroup !== 'ALL' && initialGroup !== 'ทั้งหมด' && orderedGroups.includes(initialGroup)) {
      setSelectedGroups([initialGroup]);
    } else {
      setSelectedGroups(orderedGroups);
    }
    setStatusScope('enabled');
    setLevelFilter('ALL');
    setStageFilter('ALL');
  }, [isOpen, initialGroup, orderedGroups]);

  // Filter items according to statusScope, levelFilter, and stageFilter
  const scopedCompetitions = useMemo(() => {
    return competitions.filter((c) => {
      const enabled = c.isEnabled !== false;
      if (statusScope === 'enabled' && !enabled) return false;
      if (statusScope === 'disabled' && enabled) return false;
      if (levelFilter !== 'ALL' && c.level !== levelFilter) return false;
      if (stageFilter !== 'ALL' && (c.competitionLevel || 'district') !== stageFilter) return false;
      return true;
    });
  }, [competitions, statusScope, levelFilter, stageFilter]);

  // Group items in official order (either by Category Group or by Grade Level)
  const groupedSections = useMemo(() => {
    if (groupByMode === 'level') {
      const presentLevels = [...new Set(scopedCompetitions.filter(c => selectedGroups.includes(c.group)).map(c => c.level).filter(Boolean))];
      const orderedLevels = [
        ...GRADE_LEVELS.filter(l => presentLevels.includes(l)),
        ...presentLevels.filter(l => !GRADE_LEVELS.includes(l)),
      ];
      return orderedLevels
        .map((lvlName, idx) => {
          const items = scopedCompetitions.filter(c => selectedGroups.includes(c.group) && c.level === lvlName);
          return {
            sectionType: 'level',
            groupName: `ระดับชั้น ${lvlName}`,
            orderNumber: idx + 1,
            venue: `รวมทุกหมวดหมู่ (${[...new Set(items.map(i => i.group))].length} หมวดหมู่)`,
            items,
          };
        })
        .filter((sec) => sec.items.length > 0);
    }

    return orderedGroups
      .filter((g) => selectedGroups.includes(g))
      .map((groupName, idx) => {
        const items = scopedCompetitions.filter((c) => c.group === groupName);
        const officialIndex = COMPETITION_GROUPS.indexOf(groupName);
        const orderNumber = officialIndex >= 0 ? officialIndex + 1 : idx + 1;
        const venue = items[0]?.venue || GROUP_VENUE_MAP[groupName] || '-';
        return {
          sectionType: 'group',
          groupName,
          orderNumber,
          venue,
          items,
        };
      })
      .filter((sec) => sec.items.length > 0);
  }, [orderedGroups, selectedGroups, scopedCompetitions, groupByMode]);

  const totalItems = useMemo(
    () => groupedSections.reduce((sum, sec) => sum + sec.items.length, 0),
    [groupedSections]
  );

  if (!isOpen) return null;

  const toggleGroup = (groupName) => {
    setSelectedGroups((prev) =>
      prev.includes(groupName) ? prev.filter((g) => g !== groupName) : [...prev, groupName]
    );
  };

  const selectAllGroups = () => setSelectedGroups(orderedGroups);
  const clearAllGroups = () => setSelectedGroups([]);

  const showStatusCol = isAdminView && statusScope !== 'enabled';
  const docTitle = settings?.title || 'รายการแข่งขันงานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔';
  const docYear = settings?.academicYear || '๒๕๖๙';
  const printDateStr = getThaiPrintDate();

  // Print using isolated hidden iframe so global landscape @page CSS does not interfere
  const handlePrint = () => {
    if (groupedSections.length === 0) return;

    const sectionsHtml = groupedSections
      .map((sec, secIdx) => {
        const rowsHtml = sec.items
          .map((comp, rowIdx) => {
            const students = comp.maxParticipantsPerSchool || comp.maxParticipants || 1;
            const teachers = comp.maxTeachersPerSchool || 1;
            const enabled = comp.isEnabled !== false;
            const stageLabel = getCompetitionStageMeta(comp.competitionLevel || 'district').shortLabel;
            return `
              <tr>
                <td class="center">${rowIdx + 1}</td>
                <td class="mono center">${escapeHtml(comp.code || '-')}</td>
                <td>${escapeHtml(comp.name)}${sec.sectionType === 'level' ? `<div style="font-size:10.5px;color:#475569;">หมวด: ${escapeHtml(comp.group)}</div>` : ''}</td>
                <td class="center">${escapeHtml(comp.level || 'ป.1-ป.6')}</td>
                ${showStageColumn ? `<td class="center">${escapeHtml(stageLabel)}</td>` : ''}
                ${showQuotaColumn ? `<td class="center">${students} / ${teachers}</td>` : ''}
                ${showVenueColumn ? `<td>${escapeHtml(comp.venue || sec.venue)}</td>` : ''}
                ${showStatusCol ? `<td class="center">${enabled ? 'เปิดใช้งาน' : 'ปิดรายการ'}</td>` : ''}
              </tr>
            `;
          })
          .join('');

        return `
          <section class="category-section ${pageBreakPerGroup && secIdx > 0 ? 'page-break' : ''}">
            <div class="cat-header">
              <div>
                <div class="cat-title">${sec.sectionType === 'level' ? '' : `หมวดหมู่ที่ ${toThaiDigits(sec.orderNumber)}: `}${escapeHtml(sec.groupName)}</div>
                <div class="cat-venue">${sec.sectionType === 'level' ? escapeHtml(sec.venue) : `ศูนย์จัดการแข่งขัน: ${escapeHtml(sec.venue)}`}</div>
              </div>
              <div class="cat-count">${sec.items.length} รายการ</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th style="width: 38px;">ลำดับ</th>
                  <th style="width: 64px;">รหัส</th>
                  <th>ชื่อรายการแข่งขัน (กิจกรรม)</th>
                  <th style="width: 70px;">ระดับชั้น</th>
                  ${showStageColumn ? '<th style="width: 105px;">ระดับการแข่งขัน</th>' : ''}
                  ${showQuotaColumn ? '<th style="width: 78px;">นร. / ครู</th>' : ''}
                  ${showVenueColumn ? '<th style="width: 155px;">ศูนย์จัดการแข่งขัน</th>' : ''}
                  ${showStatusCol ? '<th style="width: 68px;">สถานะ</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </section>
        `;
      })
      .join('');

    const htmlDoc = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>รายการแข่งขันแยกหมวดหมู่ - จังหวัดยโสธร</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Trirong:wght@400;500;600;700;800&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 14mm 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Trirong', 'Sarabun', serif;
      color: #0f172a;
      font-size: 12.5px;
      line-height: 1.45;
      margin: 0;
      padding: 0;
      background: #fff;
    }
    .doc-header {
      text-align: center;
      border-bottom: 2px solid #1e3a8a;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .doc-title {
      font-family: 'Trirong', 'Sarabun', serif;
      font-size: 17px;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 3px 0;
    }
    .doc-subtitle {
      font-size: 13.5px;
      font-weight: 600;
      color: #1e40af;
      margin: 0 0 6px 0;
    }
    .doc-meta {
      font-size: 11.5px;
      color: #475569;
    }
    .category-section {
      margin-bottom: 16px;
    }
    .category-section.page-break {
      break-before: page;
      page-break-before: always;
    }
    .cat-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-left: 4px solid #1d4ed8;
      padding: 7px 11px;
      margin-bottom: 6px;
      break-after: avoid;
      page-break-after: avoid;
    }
    .cat-title {
      font-family: 'Trirong', 'Sarabun', serif;
      font-size: 13.5px;
      font-weight: 700;
      color: #1e3a8a;
    }
    .cat-venue {
      font-size: 11.5px;
      color: #334155;
      margin-top: 1px;
    }
    .cat-count {
      font-weight: 700;
      font-size: 12px;
      color: #1e40af;
      white-space: nowrap;
      margin-left: 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-weight: 700;
      color: #1e293b;
      text-align: center;
      font-size: 12px;
    }
    td.center { text-align: center; }
    td.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }
  </style>
</head>
<body>
  <div class="doc-header">
    <h1 class="doc-title">${escapeHtml(docTitle)} ปีการศึกษา ${escapeHtml(docYear)}</h1>
    <div class="doc-subtitle">ตารางรายการแข่งขัน งานศิลปหัตถกรรมนักเรียน สพป.ยโสธร เขต ๑ จำแนกตามหมวดหมู่/กลุ่มสาระการเรียนรู้</div>
    <div class="doc-meta">
      จำนวน ${groupedSections.length} หมวดหมู่ • รวม ${totalItems} รายการแข่งขัน${printDateStr ? ` • พิมพ์เมื่อวันที่ ${escapeHtml(printDateStr)}` : ''}
    </div>
  </div>
  ${sectionsHtml}
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!frameDoc) {
      document.body.removeChild(iframe);
      return;
    }

    frameDoc.open();
    frameDoc.write(htmlDoc);
    frameDoc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1000);
      }
    };

    if (frameDoc.fonts && frameDoc.fonts.ready) {
      frameDoc.fonts.ready.then(() => setTimeout(triggerPrint, 200));
    }
    setTimeout(triggerPrint, 900);
  };

  // Export PDF directly via html2pdf
  const handleDownloadPDF = async () => {
    if (!previewRef.current || groupedSections.length === 0) return;
    setIsExportingPdf(true);
    try {
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `รายการแข่งขัน-จ.ยโสธร-แยกหมวดหมู่.pdf`,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      };
      const { default: html2pdf } = await import('html2pdf.js');
      await html2pdf().set(opt).from(previewRef.current).save();
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-6xl max-h-[92dvh] my-auto shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-prompt text-slate-800">
                พิมพ์รายการแข่งขันแยกตามหมวดหมู่ (จังหวัดยโสธร)
              </h3>
              <p className="text-xs text-slate-500 font-sarabun">
                เลือกหมวดหมู่ที่ต้องการพิมพ์ ตรวจสอบตัวอย่างเอกสาร แล้วสั่งพิมพ์หรือบันทึกเป็นไฟล์ PDF
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-500 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Options + Right Document Preview */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          
          {/* Left Controls Sidebar */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/50 p-4 sm:p-5 overflow-y-auto space-y-5 font-sarabun">
            
            {/* Group-by Mode + Grade/Stage Filters */}
            <div className="space-y-2.5 border-b border-slate-200 pb-4">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                รูปแบบการจัดกลุ่มเอกสาร
              </label>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setGroupByMode('group')}
                  className={`py-2 px-2 rounded-xl border font-semibold cursor-pointer ${
                    groupByMode === 'group' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  แยกตามหมวดหมู่
                </button>
                <button
                  type="button"
                  onClick={() => setGroupByMode('level')}
                  className={`py-2 px-2 rounded-xl border font-semibold cursor-pointer ${
                    groupByMode === 'level' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  แยกตามระดับชั้น
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs pt-1">
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 cursor-pointer"
                >
                  <option value="ALL">ทุกระดับชั้น</option>
                  {GRADE_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 cursor-pointer"
                >
                  <option value="ALL">ทุกระดับแข่งขัน</option>
                  {COMPETITION_STAGES.map(st => <option key={st.id} value={st.id}>{st.shortLabel}</option>)}
                </select>
              </div>
            </div>

            {/* Category Selection */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 font-prompt flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <span>เลือกหมวดหมู่ ({selectedGroups.length}/{orderedGroups.length})</span>
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAllGroups}
                    className="text-blue-600 hover:underline font-semibold cursor-pointer"
                  >
                    เลือกทั้งหมด
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={clearAllGroups}
                    className="text-slate-500 hover:underline cursor-pointer"
                  >
                    ล้าง
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {orderedGroups.map((grp) => {
                  const isChecked = selectedGroups.includes(grp);
                  const count = scopedCompetitions.filter((c) => c.group === grp).length;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => toggleGroup(grp)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                        isChecked
                          ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-blue-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{grp}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-mono shrink-0">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Status Scope (Admin can choose all/enabled/disabled) */}
            {isAdminView && (
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <label className="text-xs font-bold text-slate-700 font-prompt block">
                  สถานะรายการที่นำมาพิมพ์
                </label>
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {[
                    { id: 'enabled', label: 'เฉพาะที่เปิด' },
                    { id: 'all', label: 'ทั้งหมด' },
                    { id: 'disabled', label: 'เฉพาะที่ปิด' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStatusScope(opt.id)}
                      className={`py-2 px-2 rounded-xl border font-semibold transition-all cursor-pointer ${
                        statusScope === opt.id
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Layout Options */}
            <div className="space-y-2 border-t border-slate-200 pt-4">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                ตัวเลือกรูปแบบเอกสาร (A4 แนวตั้ง)
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={pageBreakPerGroup}
                  onChange={(e) => setPageBreakPerGroup(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span>ขึ้นหน้าใหม่ทุกหมวดหมู่ (แยกแผ่นละหมวด)</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={showVenueColumn}
                  onChange={(e) => setShowVenueColumn(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span>แสดงคอลัมน์ศูนย์จัดการแข่งขัน</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={showStageColumn}
                  onChange={(e) => setShowStageColumn(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span>แสดงคอลัมน์ระดับการแข่งขัน</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={showQuotaColumn}
                  onChange={(e) => setShowQuotaColumn(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span>แสดงคอลัมน์จำนวน นร. / ครู</span>
              </label>
            </div>

            {/* Summary & Action Buttons */}
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center justify-between">
                <span>รวมเอกสารที่จะพิมพ์</span>
                <span className="font-bold font-prompt">
                  {groupedSections.length} หมวด • {totalItems} รายการ
                </span>
              </div>

              <button
                type="button"
                disabled={groupedSections.length === 0}
                onClick={handlePrint}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์เอกสาร (Print)</span>
              </button>

              <button
                type="button"
                disabled={groupedSections.length === 0 || isExportingPdf}
                onClick={handleDownloadPDF}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลดไฟล์ PDF'}</span>
              </button>
            </div>
          </div>

          {/* Right Live Preview Pane */}
          <div className="lg:col-span-8 bg-slate-200/70 p-4 sm:p-6 overflow-y-auto">
            {groupedSections.length === 0 ? (
              <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-slate-500 gap-2 bg-white rounded-2xl border border-slate-200 p-8">
                <FileText className="w-10 h-10 text-slate-300" />
                <p className="font-bold font-prompt text-slate-700">ยังไม่มีรายการสำหรับพิมพ์</p>
                <p className="text-xs font-sarabun">กรุณาเลือกอย่างน้อย 1 หมวดหมู่ หรือเปลี่ยนตัวกรองสถานะ</p>
              </div>
            ) : (
              <div
                ref={previewRef}
                className="bg-white text-slate-900 shadow-lg border border-slate-200 rounded-xl p-6 sm:p-8 max-w-[820px] mx-auto font-sarabun space-y-5"
              >
                {/* Document Header */}
                <div className="text-center border-b-2 border-blue-900 pb-3 space-y-1">
                  <h2 className="text-base sm:text-lg font-bold font-prompt text-slate-900">
                    {docTitle} ปีการศึกษา {docYear}
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-blue-800">
                    ตารางรายการแข่งขัน งานศิลปหัตถกรรมนักเรียน สพป.ยโสธร เขต ๑ จำแนกตามหมวดหมู่/กลุ่มสาระการเรียนรู้
                  </p>
                  <p className="text-[11px] text-slate-500">
                    จำนวน {groupedSections.length} หมวดหมู่ • รวม {totalItems} รายการแข่งขัน
                    {printDateStr ? ` • วันที่พิมพ์ ${printDateStr}` : ''}
                  </p>
                </div>

                {/* Category Sections */}
                {groupedSections.map((sec, secIdx) => (
                  <div
                    key={sec.groupName}
                    className={`space-y-2 ${pageBreakPerGroup && secIdx > 0 ? 'pt-2 border-t border-dashed border-slate-300' : ''}`}
                    style={pageBreakPerGroup && secIdx > 0 ? { pageBreakBefore: 'always', breakBefore: 'page' } : undefined}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-blue-50/90 border border-blue-200 border-l-4 border-l-blue-700 px-3 py-2 rounded-r-lg">
                      <div>
                        <div className="font-bold text-sm font-prompt text-blue-950">
                          {sec.sectionType === 'level' ? sec.groupName : `หมวดหมู่ที่ ${toThaiDigits(sec.orderNumber)}: ${sec.groupName}`}
                        </div>
                        <div className="text-[11px] text-slate-600 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-blue-600 shrink-0" />
                          <span>{sec.sectionType === 'level' ? sec.venue : `ศูนย์จัดการแข่งขัน: ${sec.venue}`}</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-blue-800 whitespace-nowrap">
                        {sec.items.length} รายการ
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800">
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-11">ลำดับ</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-18">รหัส</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">ชื่อรายการแข่งขัน (กิจกรรม)</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-20">ระดับชั้น</th>
                            {showStageColumn && (
                              <th className="border border-slate-300 px-2 py-1.5 text-center w-28">ระดับการแข่งขัน</th>
                            )}
                            {showQuotaColumn && (
                              <th className="border border-slate-300 px-2 py-1.5 text-center w-20">นร. / ครู</th>
                            )}
                            {showVenueColumn && (
                              <th className="border border-slate-300 px-2 py-1.5 text-left w-44">ศูนย์จัดการแข่งขัน</th>
                            )}
                            {showStatusCol && (
                              <th className="border border-slate-300 px-2 py-1.5 text-center w-20">สถานะ</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {sec.items.map((comp, idx) => {
                            const students = comp.maxParticipantsPerSchool || comp.maxParticipants || 1;
                            const teachers = comp.maxTeachersPerSchool || 1;
                            const enabled = comp.isEnabled !== false;
                            return (
                              <tr key={comp.id} className={enabled ? 'bg-white' : 'bg-slate-50 text-slate-500'}>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center font-mono text-[11px]">
                                  {comp.code}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 font-medium">
                                  {comp.name}
                                  {sec.sectionType === 'level' && (
                                    <span className="block text-[10px] text-slate-500">หมวด: {comp.group}</span>
                                  )}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">
                                  {comp.level || 'ป.1-ป.6'}
                                </td>
                                {showStageColumn && (
                                  <td className="border border-slate-300 px-2 py-1.5 text-center text-[11px]">
                                    {getCompetitionStageMeta(comp.competitionLevel || 'district').shortLabel}
                                  </td>
                                )}
                                {showQuotaColumn && (
                                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                                    {students} / {teachers}
                                  </td>
                                )}
                                {showVenueColumn && (
                                  <td className="border border-slate-300 px-2 py-1.5">
                                    {comp.venue || sec.venue}
                                  </td>
                                )}
                                {showStatusCol && (
                                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                                    {enabled ? 'เปิด' : 'ปิด'}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompetitionPrintModal;
