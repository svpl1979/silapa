import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  Printer,
  Download,
  FileText,
  ClipboardCheck,
  Trophy,
  UserCheck,
  Users,
  Calendar,
  MapPin,
  Layers,
} from 'lucide-react';
import {
  MATCH_DAY_DOC_TYPES,
  getMatchDayDocumentCss,
  buildMatchDayDocsBodyHtml,
  buildMatchDayPrintDocument,
} from '../utils/matchDayDocsHtml';

const DOC_ICON_MAP = {
  checkin: Users,
  scoresheet: ClipboardCheck,
  summary: Trophy,
  judge_signin: UserCheck,
};

const MatchDayDocsModal = ({
  isOpen,
  onClose,
  initialDocType = 'checkin',
  items = [],
  combinedJudges = [],
  stageView = 'network',
  selectedNetwork = '',
  groupLabel = 'ทุกหมวดหมู่',
  settings = {},
}) => {
  const previewRef = useRef(null);

  const [docType, setDocType] = useState(initialDocType);
  const [orientation, setOrientation] = useState(
    initialDocType === 'judge_signin' ? 'landscape' : 'portrait'
  );
  const [judgeCount, setJudgeCount] = useState(3);
  const [extraBlankRows, setExtraBlankRows] = useState(2);
  const [includeFilledScores, setIncludeFilledScores] = useState(true);
  const [judgeScope, setJudgeScope] = useState('per_comp'); // 'per_comp' | 'combined'
  const [customDate, setCustomDate] = useState('');
  const [customVenue, setCustomVenue] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const validType = MATCH_DAY_DOC_TYPES.some((d) => d.id === initialDocType)
      ? initialDocType
      : 'checkin';
    setDocType(validType);
    const meta = MATCH_DAY_DOC_TYPES.find((d) => d.id === validType);
    setOrientation(meta?.defaultOrientation || 'portrait');
    setJudgeScope(validType === 'judge_signin' && items.length > 1 ? 'combined' : 'per_comp');
    setPdfError('');
  }, [isOpen, initialDocType, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isExportingPdf) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExportingPdf, onClose]);

  const activeMeta =
    MATCH_DAY_DOC_TYPES.find((d) => d.id === docType) || MATCH_DAY_DOC_TYPES[0];

  const docOptions = useMemo(
    () => ({
      stageView,
      selectedNetwork,
      settings,
      orientation,
      judgeCount,
      extraBlankRows,
      includeFilledScores,
      judgeScope,
      combinedJudges,
      groupLabel,
      customDate,
      customVenue,
    }),
    [
      stageView,
      selectedNetwork,
      settings,
      orientation,
      judgeCount,
      extraBlankRows,
      includeFilledScores,
      judgeScope,
      combinedJudges,
      groupLabel,
      customDate,
      customVenue,
    ]
  );

  const previewHtml = useMemo(() => {
    if (!isOpen) return '';
    return buildMatchDayDocsBodyHtml(docType, items, docOptions);
  }, [isOpen, docType, items, docOptions]);

  const previewCss = useMemo(() => getMatchDayDocumentCss(orientation, false), [orientation]);

  if (!isOpen) return null;

  const totalTeams = items.reduce((sum, it) => sum + (it.teams?.length || 0), 0);
  const effectivePages =
    docType === 'judge_signin' && judgeScope === 'combined' ? 1 : items.length;

  const handleSelectDocType = (nextType) => {
    setDocType(nextType);
    const meta = MATCH_DAY_DOC_TYPES.find((d) => d.id === nextType);
    if (meta) {
      setOrientation(meta.defaultOrientation || 'portrait');
    }
    if (nextType === 'judge_signin' && items.length > 1) {
      setJudgeScope('combined');
    } else if (nextType !== 'judge_signin') {
      setJudgeScope('per_comp');
    }
    setPdfError('');
  };

  const handlePrint = () => {
    if (effectivePages === 0) return;
    const htmlDoc = buildMatchDayPrintDocument(docType, items, docOptions);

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
    if (!previewRef.current || effectivePages === 0) return;
    setIsExportingPdf(true);
    setPdfError('');
    try {
      const stageSlug = stageView === 'network' ? selectedNetwork || 'network' : 'district';
      const opt = {
        margin: [8, 8, 8, 8],
        filename: `${activeMeta.shortTitle}-${stageSlug}-${new Date().toISOString().slice(0, 10)}.pdf`,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: {
          unit: 'mm',
          format: 'a4',
          orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
        },
        pagebreak: { mode: ['css', 'legacy'] },
      };
      const { default: html2pdf } = await import('html2pdf.js');
      await html2pdf().set(opt).from(previewRef.current).save();
    } catch (err) {
      console.error('Match-day PDF export error:', err);
      setPdfError('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณากดปุ่ม "สั่งพิมพ์เอกสาร (A4)" แล้วเลือก Save as PDF แทน');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden no-print"
      onClick={() => !isExportingPdf && onClose?.()}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold font-prompt truncate">
                ชุดเอกสารวันแข่งขัน ({activeMeta.shortTitle})
              </h2>
              <p className="text-xs text-blue-200 font-sarabun truncate">
                {stageView === 'network'
                  ? `ระดับกลุ่มเครือข่าย • ${selectedNetwork || '-'}`
                  : 'ระดับเขตพื้นที่การศึกษา'}{' '}
                • {items.length} รายการแข่งขัน • {totalTeams} ทีม
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Split Content */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Controls Sidebar */}
          <div className="w-full lg:w-80 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 overflow-y-auto shrink-0 space-y-4">
            {/* Document Type Tabs */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold font-prompt text-slate-700 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>เลือกแบบฟอร์มเอกสาร</span>
              </label>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                {MATCH_DAY_DOC_TYPES.map((d) => {
                  const Icon = DOC_ICON_MAP[d.id] || FileText;
                  const active = docType === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handleSelectDocType(d.id)}
                      className={`p-2.5 rounded-xl text-left border transition-all flex items-start gap-2.5 cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          active ? 'text-white' : 'text-blue-600'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold font-prompt leading-snug">
                          {d.shortTitle}
                        </div>
                        <div
                          className={`text-[10.5px] font-sarabun leading-tight mt-0.5 line-clamp-2 ${
                            active ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {d.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Orientation & Extra Rows */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold font-prompt text-slate-600">
                  แนวหน้ากระดาษ
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setOrientation('portrait')}
                    className={`py-1.5 rounded-lg text-[11px] font-bold font-prompt cursor-pointer ${
                      orientation === 'portrait'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600'
                    }`}
                  >
                    แนวตั้ง
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('landscape')}
                    className={`py-1.5 rounded-lg text-[11px] font-bold font-prompt cursor-pointer ${
                      orientation === 'landscape'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600'
                    }`}
                  >
                    แนวนอน
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold font-prompt text-slate-600">
                  เพิ่มบรรทัดว่าง (หน้างาน)
                </label>
                <select
                  value={extraBlankRows}
                  onChange={(e) => setExtraBlankRows(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value={0}>ไม่เพิ่ม (0 แถว)</option>
                  <option value={2}>+2 แถว</option>
                  <option value={3}>+3 แถว</option>
                  <option value={5}>+5 แถว</option>
                </select>
              </div>
            </div>

            {/* Doc-specific options */}
            {docType === 'scoresheet' && (
              <div className="space-y-1.5 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <label className="text-xs font-bold font-prompt text-emerald-900">
                  ช่องลงคะแนนกรรมการ
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { val: 3, label: '3 ท่าน' },
                    { val: 5, label: '5 ท่าน' },
                    { val: 1, label: 'ช่องรวมเดียว' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setJudgeCount(opt.val)}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold font-prompt border cursor-pointer ${
                        judgeCount === opt.val
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-emerald-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {docType === 'summary' && (
              <div className="p-3 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-1.5">
                <label className="flex items-start gap-2 cursor-pointer text-xs font-bold font-prompt text-violet-900">
                  <input
                    type="checkbox"
                    checked={includeFilledScores}
                    onChange={(e) => setIncludeFilledScores(e.target.checked)}
                    className="mt-0.5 rounded text-violet-600"
                  />
                  <span>ดึงคะแนนและผลรางวัลที่บันทึกในระบบมาแสดงทันที</span>
                </label>
                <p className="text-[11px] text-violet-700/80 font-sarabun">
                  หากยังไม่ได้แข่งให้ติ๊กออกเพื่อพิมพ์แบบฟอร์มสรุปผลเปล่า
                </p>
              </div>
            )}

            {docType === 'judge_signin' && (
              <div className="space-y-1.5 p-3 rounded-2xl bg-amber-50/80 border border-amber-200">
                <label className="text-xs font-bold font-prompt text-amber-900">
                  รูปแบบบัญชีลงเวลากรรมการ
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setJudgeScope('combined')}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold font-prompt border cursor-pointer ${
                      judgeScope === 'combined'
                        ? 'bg-amber-600 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-amber-200'
                    }`}
                  >
                    บัญชีรวมทุกชุด
                  </button>
                  <button
                    type="button"
                    onClick={() => setJudgeScope('per_comp')}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold font-prompt border cursor-pointer ${
                      judgeScope === 'per_comp'
                        ? 'bg-amber-600 text-white border-amber-700'
                        : 'bg-white text-slate-700 border-amber-200'
                    }`}
                  >
                    แยกตามรายการ
                  </button>
                </div>
              </div>
            )}

            {/* Quick Header Override Inputs */}
            <div className="space-y-2 pt-1 border-t border-slate-200">
              <div className="text-[11px] font-bold font-prompt text-slate-500">
                กำหนดวัน/สถานที่ทับค่าเริ่มต้น (ถ้าต้องการ)
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-sarabun"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={customVenue}
                    onChange={(e) => setCustomVenue(e.target.value)}
                    placeholder="ระบุสถานที่แข่งกลาง (เว้นว่าง=ใช้ตามรายการ)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-sarabun"
                  />
                </div>
              </div>
            </div>

            {/* Print & PDF Export Buttons */}
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={effectivePages === 0}
                onClick={handlePrint}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm font-prompt flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>สั่งพิมพ์เอกสาร (A4)</span>
              </button>

              <button
                type="button"
                disabled={effectivePages === 0 || isExportingPdf}
                onClick={handleDownloadPdf}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm font-prompt flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{isExportingPdf ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลดเป็น PDF'}</span>
              </button>

              {pdfError && (
                <p className="text-[11px] text-rose-600 font-bold leading-snug">{pdfError}</p>
              )}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="flex-1 bg-slate-200/75 p-4 sm:p-6 overflow-y-auto">
            {effectivePages === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-2 py-12">
                <FileText className="w-12 h-12 text-slate-300" />
                <p className="font-bold font-prompt text-slate-600">ยังไม่มีรายการสำหรับพิมพ์เอกสาร</p>
                <p className="text-xs font-sarabun">
                  กรุณาเลือกรายการแข่งขันอย่างน้อย 1 รายการก่อนเปิดชุดเอกสาร
                </p>
              </div>
            ) : (
              <div
                className={`mx-auto ${
                  orientation === 'landscape' ? 'max-w-[1040px]' : 'max-w-[790px]'
                }`}
              >
                <style>{previewCss}</style>
                <div
                  ref={previewRef}
                  style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MatchDayDocsModal;
