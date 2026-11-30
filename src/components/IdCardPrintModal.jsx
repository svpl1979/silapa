import React, { useState, useMemo, useRef } from 'react';
import {
  X, Printer, Download, CreditCard, Users, User, CheckSquare, Square, Scissors, MapPin, Camera
} from 'lucide-react';
import html2pdf from 'html2pdf.js';
import { normalizeEntryMembers } from '../utils/memberUtils';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const PLACEHOLDER_AVATAR_SVG = `
<svg viewBox="0 0 80 100" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
  <rect width="80" height="100" fill="#f1f5f9"/>
  <circle cx="40" cy="36" r="14" fill="#cbd5e1"/>
  <path d="M16 84 C16 64, 64 64, 64 84 Z" fill="#cbd5e1"/>
</svg>
`;

const buildRefPrefix = (entry, idx) => {
  const raw = String(entry?.id || idx + 1).replace(/[^a-zA-Z0-9]/g, '');
  return (raw.slice(-5) || String(idx + 1).padStart(4, '0')).toUpperCase();
};

const chunkArray = (arr, size) => {
  const pages = [];
  for (let i = 0; i < arr.length; i += size) {
    pages.push(arr.slice(i, i + size));
  }
  return pages;
};

const IdCardPrintModal = ({
  isOpen,
  onClose,
  entries = [],
  stageLabel = 'ระดับเขตพื้นที่การศึกษา',
  settings = {},
  competitions = [],
}) => {
  const previewRef = useRef(null);

  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'student' | 'teacher'
  const [cardsPerPage, setCardsPerPage] = useState(6); // 6 (2x3) | 8 (2x4)
  const [showCutLines, setShowCutLines] = useState(true);
  const [showVenueDate, setShowVenueDate] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [onlyWithPhoto, setOnlyWithPhoto] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const allCards = useMemo(() => {
    const list = [];
    (entries || []).forEach((entry, entryIdx) => {
      if (!entry) return;
      const comp = competitions.find((c) => c.id === entry.competitionId);
      const { students, teachers } = normalizeEntryMembers(entry, false);
      const refPrefix = buildRefPrefix(entry, entryIdx);
      const compCode = comp?.code || entry.competitionCode || '';
      const compName = entry.competitionName || (comp ? `${comp.name} (${comp.level})` : '');
      const groupName = comp?.group || entry.group || '';
      const venue = comp?.venue || '';
      const date = comp?.date || '';
      const schoolName = entry.schoolName || '-';
      const network = entry.network || '';

      students.forEach((st, i) => {
        if (!st.name) return;
        list.push({
          key: `${entry.id || entryIdx}-st-${i}`,
          role: 'student',
          roleBadge: 'นักเรียนผู้เข้าแข่งขัน',
          roleTitle: 'บัตรประจำตัวนักเรียนผู้เข้าแข่งขัน',
          name: st.name,
          subInfo: st.level ? `ระดับชั้น ${st.level}` : comp?.level ? `ระดับ ${comp.level}` : 'นักเรียนผู้เข้าแข่งขัน',
          photo: st.photo || '',
          schoolName,
          network,
          compCode,
          compName,
          groupName,
          venue,
          date,
          cardId: `ST-${refPrefix}-${i + 1}`,
        });
      });

      teachers.forEach((tc, i) => {
        if (!tc.name) return;
        list.push({
          key: `${entry.id || entryIdx}-tc-${i}`,
          role: 'teacher',
          roleBadge: 'ครูผู้ฝึกสอน',
          roleTitle: 'บัตรประจำตัวครูผู้ฝึกสอน',
          name: tc.name,
          subInfo: tc.phone ? `ครูผู้ฝึกสอน • โทร ${tc.phone}` : 'ครูผู้ฝึกสอน',
          photo: tc.photo || '',
          schoolName,
          network,
          compCode,
          compName,
          groupName,
          venue,
          date,
          cardId: `TC-${refPrefix}-${i + 1}`,
        });
      });
    });
    return list;
  }, [entries, competitions]);

  const filteredCards = useMemo(() => {
    return allCards.filter((card) => {
      if (roleFilter === 'student' && card.role !== 'student') return false;
      if (roleFilter === 'teacher' && card.role !== 'teacher') return false;
      if (onlyWithPhoto && !card.photo) return false;
      return true;
    });
  }, [allCards, roleFilter, onlyWithPhoto]);

  const studentCount = useMemo(
    () => allCards.filter((c) => c.role === 'student').length,
    [allCards]
  );
  const teacherCount = useMemo(
    () => allCards.filter((c) => c.role === 'teacher').length,
    [allCards]
  );

  const pages = useMemo(() => chunkArray(filteredCards, cardsPerPage), [filteredCards, cardsPerPage]);

  if (!isOpen) return null;

  const eventTitle = settings?.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔';
  const eventYear = settings?.academicYear || '๒๕๖๙';
  const isCompact = cardsPerPage === 8;

  const renderCardHtml = (card) => {
    const isStudent = card.role === 'student';
    const headerGrad = isStudent
      ? 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)'
      : 'linear-gradient(135deg, #065f46 0%, #059669 100%)';
    const accentColor = isStudent ? '#1d4ed8' : '#047857';
    const accentBg = isStudent ? '#eff6ff' : '#ecfdf5';
    const accentBorder = isStudent ? '#bfdbfe' : '#a7f3d0';

    const photoHtml = card.photo
      ? `<img src="${card.photo}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#f8fafc;color:#94a3b8;">
           <div style="width:72%;height:72%;">${PLACEHOLDER_AVATAR_SVG}</div>
           <div style="font-size:8px;font-weight:700;margin-top:-4px;">ติดรูป 1 นิ้ว</div>
         </div>`;

    const venueParts = [];
    if (card.venue) venueParts.push(`สนาม: ${card.venue}`);
    if (card.date) venueParts.push(`วันที่: ${card.date}`);
    const venueLine = showVenueDate && venueParts.length > 0 ? venueParts.join(' • ') : '';

    return `
      <div class="id-card ${isCompact ? 'compact' : ''}">
        <div class="card-header" style="background:${headerGrad};">
          <div class="card-event">
            <div class="card-event-title">${escapeHtml(eventTitle)} (${escapeHtml(eventYear)})</div>
            <div class="card-event-sub">สพป.ยโสธร เขต ๑ • ${escapeHtml(stageLabel)}</div>
          </div>
          <div class="card-role-pill" style="color:${accentColor};">
            ${escapeHtml(card.roleBadge)}
          </div>
        </div>

        <div class="card-body">
          <div class="card-photo" style="border-color:${accentBorder};">
            ${photoHtml}
          </div>
          <div class="card-info">
            <div class="card-name">${escapeHtml(card.name)}</div>
            <div class="card-subrole" style="background:${accentBg};color:${accentColor};border-color:${accentBorder};">
              ${escapeHtml(card.subInfo)}
            </div>
            <div class="card-meta"><strong>โรงเรียน:</strong> ${escapeHtml(card.schoolName)}</div>
            ${card.network ? `<div class="card-meta"><strong>เครือข่าย:</strong> ${escapeHtml(card.network)}</div>` : ''}
            <div class="card-comp">
              <strong>รายการ:</strong> ${card.compCode ? `[${escapeHtml(card.compCode)}] ` : ''}${escapeHtml(card.compName)}
            </div>
            ${venueLine ? `<div class="card-venue">${escapeHtml(venueLine)}</div>` : ''}
          </div>
        </div>

        <div class="card-footer">
          <span class="card-id">รหัสบัตร: ${escapeHtml(card.cardId)}</span>
          ${showSignature ? `<span class="card-sign">ลงชื่อ ............................... คณะกรรมการ</span>` : ''}
        </div>
      </div>
    `;
  };

  const handlePrint = () => {
    if (filteredCards.length === 0) return;

    const pagesHtml = pages
      .map(
        (pageCards, pIdx) => `
      <div class="print-page ${pIdx === pages.length - 1 ? 'last-page' : ''}">
        ${pageCards.map(renderCardHtml).join('')}
      </div>
    `
      )
      .join('');

    const htmlDoc = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>พิมพ์บัตรประจำตัวนักเรียนและครู — ${escapeHtml(stageLabel)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Prompt:wght@500;600;700;800&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      font-family: 'Sarabun', sans-serif;
      color: #0f172a;
      background: #ffffff;
    }
    .print-page {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: ${isCompact ? '3.5mm' : '5mm'};
      align-content: start;
      page-break-after: always;
      break-after: page;
    }
    .print-page.last-page {
      page-break-after: auto;
      break-after: auto;
    }
    .id-card {
      border: ${showCutLines ? '1px dashed #94a3b8' : '1px solid #cbd5e1'};
      border-radius: 8px;
      overflow: hidden;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      height: ${isCompact ? '64mm' : '86mm'};
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-header {
      padding: ${isCompact ? '4px 8px' : '6px 10px'};
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .card-event-title {
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: ${isCompact ? '9px' : '10.5px'};
      font-weight: 700;
      line-height: 1.2;
    }
    .card-event-sub {
      font-size: ${isCompact ? '7.5px' : '8.5px'};
      opacity: 0.92;
      line-height: 1.2;
    }
    .card-role-pill {
      background: #ffffff;
      border-radius: 999px;
      padding: 2px 7px;
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: ${isCompact ? '7.5px' : '8.5px'};
      font-weight: 700;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .card-body {
      padding: ${isCompact ? '6px 8px' : '9px 10px'};
      display: flex;
      align-items: flex-start;
      gap: ${isCompact ? '7px' : '9px'};
      flex: 1;
      min-height: 0;
    }
    .card-photo {
      width: ${isCompact ? '18mm' : '23mm'};
      height: ${isCompact ? '24mm' : '30mm'};
      border-radius: 6px;
      border: 1.5px solid #cbd5e1;
      overflow: hidden;
      flex-shrink: 0;
      background: #f8fafc;
    }
    .card-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: ${isCompact ? '2px' : '3px'};
    }
    .card-name {
      font-family: 'Prompt', 'Sarabun', sans-serif;
      font-size: ${isCompact ? '11.5px' : '13px'};
      font-weight: 700;
      color: #0f172a;
      line-height: 1.22;
      word-break: break-word;
    }
    .card-subrole {
      display: inline-block;
      align-self: flex-start;
      font-size: ${isCompact ? '8.5px' : '9.5px'};
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      border: 1px solid;
      line-height: 1.3;
    }
    .card-meta {
      font-size: ${isCompact ? '8.5px' : '9.5px'};
      color: #334155;
      line-height: 1.28;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-comp {
      font-size: ${isCompact ? '8.5px' : '9.5px'};
      color: #1e293b;
      line-height: 1.28;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .card-venue {
      font-size: ${isCompact ? '7.5px' : '8.5px'};
      color: #64748b;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .card-footer {
      border-top: 1px solid #e2e8f0;
      background: #f8fafc;
      padding: ${isCompact ? '3px 8px' : '4px 10px'};
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: ${isCompact ? '7.5px' : '8.5px'};
      color: #475569;
    }
    .card-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      color: #334155;
    }
  </style>
</head>
<body>
  ${pagesHtml}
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

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    iframeDoc.open();
    iframeDoc.write(htmlDoc);
    iframeDoc.close();

    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1500);
        }
      }, 350);
    };
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current || filteredCards.length === 0) return;
    setIsExportingPdf(true);
    setPdfError('');
    try {
      const opt = {
        margin: [6, 6, 6, 6],
        filename: `บัตรประจำตัว-${stageLabel}-${new Date().toISOString().slice(0, 10)}.pdf`,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      };
      await html2pdf().set(opt).from(previewRef.current).save();
    } catch (err) {
      console.error('PDF export error:', err);
      setPdfError('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองใช้ปุ่ม "สั่งพิมพ์บัตรประจำตัว (A4)" แทน');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-blue-50 via-white to-emerald-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-800 font-prompt">
                พิมพ์บัตรประจำตัวนักเรียนและครูผู้ฝึกสอน
              </h2>
              <p className="text-xs text-slate-500 font-sarabun">
                {stageLabel} • รวมทั้งหมด {allCards.length} บัตร (นักเรียน {studentCount} ใบ • ครู {teacherCount} ใบ)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Controls */}
          <div className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 space-y-4 overflow-y-auto shrink-0 font-sarabun">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                ประเภทบัตรที่ต้องการพิมพ์
              </label>
              <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoleFilter('all')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between border cursor-pointer transition-all ${
                    roleFilter === 'all'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>ทั้งหมด</span>
                  <span className="text-[11px] opacity-90">{allCards.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('student')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between border cursor-pointer transition-all ${
                    roleFilter === 'student'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> เฉพาะนักเรียน</span>
                  <span className="text-[11px] opacity-90">{studentCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('teacher')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between border cursor-pointer transition-all ${
                    roleFilter === 'teacher'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> เฉพาะครู</span>
                  <span className="text-[11px] opacity-90">{teacherCount}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                จำนวนบัตรต่อหน้า A4 (แนวตั้ง)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCardsPerPage(6)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                    cardsPerPage === 6
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  6 ใบ / หน้า (ใหญ่)
                </button>
                <button
                  type="button"
                  onClick={() => setCardsPerPage(8)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                    cardsPerPage === 8
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  8 ใบ / หน้า (ประหยัด)
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1 border-t border-slate-200">
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                ตัวเลือกการแสดงผลบนบัตร
              </label>

              <button
                type="button"
                onClick={() => setShowCutLines((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {showCutLines ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <Scissors className="w-3.5 h-3.5 text-slate-500" />
                <span>แสดงเส้นประสำหรับตัดบัตร</span>
              </button>

              <button
                type="button"
                onClick={() => setShowVenueDate((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {showVenueDate ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                <span>แสดงสนามแข่งและวันที่</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSignature((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {showSignature ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <span>แสดงช่องลงชื่อคณะกรรมการ</span>
              </button>

              <button
                type="button"
                onClick={() => setOnlyWithPhoto((v) => !v)}
                className="w-full flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer"
              >
                {onlyWithPhoto ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                <Camera className="w-3.5 h-3.5 text-slate-500" />
                <span>เฉพาะผู้ที่มีรูปถ่ายแล้ว</span>
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">บัตรที่เลือก:</span>
                <strong className="text-slate-800">{filteredCards.length} ใบ</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">จำนวนหน้า A4:</span>
                <strong className="text-blue-700">{pages.length} หน้า</strong>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={filteredCards.length === 0}
                onClick={handlePrint}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm font-prompt flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4" />
                <span>สั่งพิมพ์บัตรประจำตัว (A4)</span>
              </button>

              <button
                type="button"
                disabled={filteredCards.length === 0 || isExportingPdf}
                onClick={handleDownloadPdf}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm font-prompt flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingPdf ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลดเป็น PDF'}</span>
              </button>
              {pdfError && (
                <p className="text-[11px] text-rose-600 font-bold leading-snug pt-0.5">{pdfError}</p>
              )}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="flex-1 bg-slate-200/70 p-4 sm:p-6 overflow-y-auto">
            {filteredCards.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2 py-12">
                <CreditCard className="w-12 h-12 text-slate-300" />
                <p className="font-bold font-prompt text-slate-600">ไม่พบบัตรประจำตัวตามตัวกรองที่เลือก</p>
                <p className="text-xs font-sarabun">ลองเปลี่ยนตัวกรองประเภทบัตร หรือปิดตัวเลือก "เฉพาะผู้ที่มีรูปถ่ายแล้ว"</p>
              </div>
            ) : (
              <div ref={previewRef} className="space-y-6 max-w-[820px] mx-auto">
                {pages.map((pageCards, pageIdx) => (
                  <div
                    key={`page-${pageIdx}`}
                    className={`bg-white p-4 sm:p-5 rounded-xl shadow-md border border-slate-300/80 ${
                      pageIdx < pages.length - 1 ? 'mb-6' : ''
                    }`}
                    style={{ pageBreakAfter: pageIdx < pages.length - 1 ? 'always' : 'auto' }}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-sarabun mb-2 pb-1 border-b border-slate-100">
                      <span>ตัวอย่างหน้า {pageIdx + 1} / {pages.length} (A4 แนวตั้ง)</span>
                      <span>{pageCards.length} บัตร</span>
                    </div>

                    <div className={`grid grid-cols-1 sm:grid-cols-2 ${isCompact ? 'gap-2.5' : 'gap-3.5'}`}>
                      {pageCards.map((card) => {
                        const isStudent = card.role === 'student';
                        const venueText = showVenueDate
                          ? [card.venue && `สนาม: ${card.venue}`, card.date && `วันที่: ${card.date}`]
                              .filter(Boolean)
                              .join(' • ')
                          : '';

                        return (
                          <div
                            key={card.key}
                            className={`rounded-xl overflow-hidden bg-white flex flex-col justify-between ${
                              showCutLines ? 'border border-dashed border-slate-400' : 'border border-slate-300'
                            }`}
                            style={{ minHeight: isCompact ? '170px' : '220px', breakInside: 'avoid' }}
                          >
                            {/* Card Header */}
                            <div
                              className={`px-3 py-2 text-white flex items-center justify-between gap-2 ${
                                isStudent
                                  ? 'bg-gradient-to-r from-blue-900 to-blue-600'
                                  : 'bg-gradient-to-r from-emerald-800 to-emerald-600'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold font-prompt leading-tight truncate">
                                  {eventTitle} ({eventYear})
                                </p>
                                <p className="text-[9px] opacity-90 font-sarabun truncate">
                                  สพป.ยโสธร เขต ๑ • {stageLabel}
                                </p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full bg-white text-[9.5px] font-bold font-prompt shrink-0 ${
                                  isStudent ? 'text-blue-700' : 'text-emerald-700'
                                }`}
                              >
                                {card.roleBadge}
                              </span>
                            </div>

                            {/* Card Body */}
                            <div className="p-3 flex items-start gap-3 flex-1">
                              <div
                                className={`w-[72px] h-[94px] rounded-lg border overflow-hidden shrink-0 flex items-center justify-center bg-slate-50 ${
                                  isStudent ? 'border-blue-200' : 'border-emerald-200'
                                }`}
                              >
                                {card.photo ? (
                                  <img
                                    src={card.photo}
                                    alt={card.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center justify-center text-slate-400 text-center px-1">
                                    <User className="w-8 h-8 text-slate-300" />
                                    <span className="text-[9px] font-bold mt-1">ติดรูป 1 นิ้ว</span>
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 min-w-0 space-y-1 font-sarabun">
                                <p className="text-sm font-extrabold text-slate-900 font-prompt leading-snug break-words">
                                  {card.name}
                                </p>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    isStudent
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}
                                >
                                  {card.subInfo}
                                </span>
                                <p className="text-[11px] text-slate-700 truncate">
                                  <strong>โรงเรียน:</strong> {card.schoolName}
                                </p>
                                {card.network && (
                                  <p className="text-[11px] text-slate-600 truncate">
                                    <strong>เครือข่าย:</strong> {card.network}
                                  </p>
                                )}
                                <p className="text-[11px] text-slate-800 line-clamp-2 leading-snug">
                                  <strong>รายการ:</strong> {card.compCode ? `[${card.compCode}] ` : ''}
                                  {card.compName}
                                </p>
                                {venueText && (
                                  <p className="text-[10px] text-slate-500 truncate">{venueText}</p>
                                )}
                              </div>
                            </div>

                            {/* Card Footer */}
                            <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[9.5px] text-slate-500 font-sarabun">
                              <span className="font-mono font-bold text-slate-700">
                                รหัสบัตร: {card.cardId}
                              </span>
                              {showSignature && (
                                <span>ลงชื่อ .......................... คณะกรรมการ</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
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

export default IdCardPrintModal;
