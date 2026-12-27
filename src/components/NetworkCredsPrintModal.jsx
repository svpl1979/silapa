import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  FileDown,
  Loader2,
  LayoutGrid,
  Table2,
  Eye,
  EyeOff,
  Copy,
  Check,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import {
  buildPrintableNetworkCredsHtml,
  buildPrintableNetworkCredsBodyHtml,
} from '../utils/networkAdminCredsUtils';
import { useToast } from '../context/ToastContext';

const NetworkCredsPrintModal = ({
  isOpen,
  onClose,
  coverageRows = [],
  generatedPasswords = {},
  districtName = 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1',
  academicYear = '2569',
  siteUrl = 'https://silapa.web.app',
}) => {
  const { addToast } = useToast();
  const [layoutMode, setLayoutMode] = useState('slips'); // 'slips' | 'table'
  const [scopeMode, setScopeMode] = useState('with_admin'); // 'generated' | 'with_admin' | 'all'
  const [meetingTitle, setMeetingTitle] = useState(
    'เอกสารแจ้งชื่อผู้ใช้และรหัสผ่านแอดมินกลุ่มเครือข่าย'
  );
  const [showPasswords, setShowPasswords] = useState(true);
  const [copiedKey, setCopiedKey] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [previewTab, setPreviewTab] = useState('list'); // 'list' | 'a4'

  const generatedCount = useMemo(() => {
    let count = 0;
    coverageRows.forEach((row) => {
      row.admins.forEach((admin) => {
        if (generatedPasswords[admin.uid]) count += 1;
      });
    });
    return count;
  }, [coverageRows, generatedPasswords]);

  const withAdminCount = useMemo(
    () => coverageRows.filter((r) => r.hasAdmin).length,
    [coverageRows]
  );

  const effectiveScope =
    scopeMode === 'generated' && generatedCount === 0 ? 'with_admin' : scopeMode;

  const filteredRows = useMemo(() => {
    if (effectiveScope === 'generated') {
      return coverageRows
        .map((row) => ({
          ...row,
          admins: row.admins.filter((a) => Boolean(generatedPasswords[a.uid])),
        }))
        .filter((row) => row.admins.length > 0);
    }
    if (effectiveScope === 'with_admin') {
      return coverageRows.filter((row) => row.hasAdmin);
    }
    return coverageRows;
  }, [coverageRows, effectiveScope, generatedPasswords]);

  const previewItems = useMemo(() => {
    const out = [];
    filteredRows.forEach((row) => {
      if (row.admins.length > 0) {
        row.admins.forEach((admin) => {
          out.push({
            key: admin.uid,
            netName: row.netName,
            adminName: admin.displayName || row.defaultDisplayName,
            loginId: admin.loginId || admin.email || '-',
            password: generatedPasswords[admin.uid] || '',
            linkedGmail: admin.linkedGmail || admin.requestedGmail || '',
            hasAdmin: true,
          });
        });
      } else {
        out.push({
          key: `missing-${row.netName}`,
          netName: row.netName,
          adminName: 'ยังไม่ได้สร้างบัญชีแอดมิน',
          loginId: '-',
          password: '',
          linkedGmail: '',
          hasAdmin: false,
        });
      }
    });
    return out;
  }, [filteredRows, generatedPasswords]);

  const printableBodyHtml = useMemo(
    () =>
      buildPrintableNetworkCredsBodyHtml({
        rows: filteredRows,
        generatedPasswords,
        mode: layoutMode,
        districtName,
        academicYear,
        siteUrl,
        meetingTitle: meetingTitle.trim() || 'เอกสารแจ้งชื่อผู้ใช้และรหัสผ่านแอดมินกลุ่มเครือข่าย',
      }),
    [filteredRows, generatedPasswords, layoutMode, districtName, academicYear, siteUrl, meetingTitle]
  );

  if (!isOpen) return null;

  const handleCopyOne = async (item) => {
    const lines = [
      `เครือข่าย: ${item.netName}`,
      `ชื่อผู้ดูแล: ${item.adminName}`,
      `ลิงก์เข้าสู่ระบบ: ${siteUrl}/login?role=network`,
      `ชื่อผู้ใช้ (ID): ${item.loginId}`,
      item.password
        ? `รหัสผ่าน: ${item.password}`
        : `รหัสผ่าน: (ใช้รหัสเดิมที่ตั้งไว้${item.linkedGmail ? ` / Gmail: ${item.linkedGmail}` : ''})`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedKey(item.key);
      addToast(`คัดลอกข้อมูลเข้าใช้ "${item.netName}" แล้ว`, 'success');
      setTimeout(() => setCopiedKey((prev) => (prev === item.key ? '' : prev)), 1800);
    } catch {
      addToast('ไม่สามารถคัดลอกได้ กรุณาคัดลอกด้วยตนเอง', 'error');
    }
  };

  const handleCopyAll = async () => {
    if (previewItems.length === 0) return;
    const text = previewItems
      .filter((it) => it.hasAdmin)
      .map(
        (it, i) =>
          `${i + 1}. ${it.netName} | ผู้ดูแล: ${it.adminName} | ID: ${it.loginId} | รหัสผ่าน: ${
            it.password || (it.linkedGmail ? `รหัสเดิม / Gmail: ${it.linkedGmail}` : 'รหัสเดิมที่ตั้งไว้')
          }`
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey('__ALL__');
      addToast('คัดลอกรายการชื่อผู้ใช้และรหัสผ่านทั้งหมดแล้ว', 'success');
      setTimeout(() => setCopiedKey((prev) => (prev === '__ALL__' ? '' : prev)), 2000);
    } catch {
      addToast('ไม่สามารถคัดลอกได้', 'error');
    }
  };

  const handlePrint = () => {
    const html = buildPrintableNetworkCredsHtml({
      rows: filteredRows,
      generatedPasswords,
      mode: layoutMode,
      districtName,
      academicYear,
      siteUrl,
      meetingTitle: meetingTitle.trim() || 'เอกสารแจ้งชื่อผู้ใช้และรหัสผ่านแอดมินกลุ่มเครือข่าย',
    });

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      addToast('ไม่สามารถเปิดหน้าต่างพิมพ์ได้', 'error');
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        addToast('ไม่สามารถสั่งพิมพ์อัตโนมัติได้', 'error');
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) document.body.removeChild(iframe);
        }, 1200);
      }
    };

    if (doc.fonts && typeof doc.fonts.ready?.then === 'function') {
      doc.fonts.ready.then(() => setTimeout(triggerPrint, 250)).catch(() => setTimeout(triggerPrint, 450));
    } else {
      setTimeout(triggerPrint, 550);
    }
  };

  const handleDownloadPdf = async () => {
    if (previewItems.length === 0 || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const sourceEl = document.createElement('div');
      sourceEl.style.width = '100%';
      sourceEl.style.background = '#ffffff';
      sourceEl.style.color = '#0f172a';
      sourceEl.innerHTML = printableBodyHtml;

      if (document.fonts && typeof document.fonts.ready?.then === 'function') {
        await document.fonts.ready.catch(() => {});
      }

      const { default: html2pdf } = await import('html2pdf.js');
      const dateSlug = new Date().toISOString().slice(0, 10);
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `รหัสแอดมินเครือข่าย-${layoutMode}-${dateSlug}.pdf`,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          scrollX: 0,
          scrollY: 0,
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      };
      await html2pdf().set(opt).from(sourceEl).save();
      addToast('ดาวน์โหลดไฟล์ PDF (A4) เรียบร้อยแล้ว', 'success');
    } catch (err) {
      console.error('Network credentials PDF export error:', err);
      addToast('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณากดปุ่ม "สั่งพิมพ์ (A4)" แล้วเลือก Save as PDF แทน', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-3xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden font-trirong"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold truncate">
                พิมพ์ใบแจกชื่อผู้ใช้และรหัสผ่านแอดมินเครือข่าย (A4)
              </h2>
              <p className="text-xs text-white/90 truncate">
                สำหรับแจกในการประชุมแอดมินกลุ่มเครือข่าย • รองรับบัตรตัดแจกและตารางเซ็นรับ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer transition-colors shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Security Vault Notice */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>คลังรหัสผ่านปลอดภัย (เฉพาะแอดมินเขต / แอดมินสูงสุด):</strong> รหัสผ่านที่ Gen หรือรีเซ็ตจะถูกบันทึกไว้ในคลังลับ <code>settings/admin_credentials</code> ซึ่งล็อกสิทธิ์ให้อ่านได้เฉพาะแอดมินเขตพื้นที่และแอดมินสูงสุดเท่านั้น สามารถกลับมาเปิดดู สั่งพิมพ์ หรือดาวน์โหลด PDF ย้อนหลังได้ตลอดเวลา
            </p>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">รูปแบบเอกสาร</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLayoutMode('slips')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                    layoutMode === 'slips'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-400 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>บัตรตัดแจก (2 คอลัมน์)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('table')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                    layoutMode === 'table'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-400 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5 shrink-0" />
                  <span>ตารางสรุป + เซ็นรับ</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">ขอบเขตข้อมูลที่พิมพ์</label>
              <select
                value={effectiveScope}
                onChange={(e) => setScopeMode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {generatedCount > 0 && (
                  <option value="generated">
                    เฉพาะบัญชีที่เพิ่ง Gen / รีเซ็ตรหัส ({generatedCount} บัญชี)
                  </option>
                )}
                <option value="with_admin">
                  ทุกเครือข่ายที่มีแอดมินแล้ว ({withAdminCount} เครือข่าย)
                </option>
                <option value="all">
                  ทั้งหมดทุกกลุ่มเครือข่าย ({coverageRows.length} เครือข่าย)
                </option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-bold text-slate-700">หัวข้อเอกสาร / ชื่อการประชุม</label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPasswords ? 'ซ่อนรหัส' : 'แสดงรหัส'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer transition-colors"
              >
                {copiedKey === '__ALL__' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>คัดลอกทั้งหมด</span>
              </button>
            </div>
          </div>

          {/* Preview Toggle + Content */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-white border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewTab('list')}
                  className={`px-3 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer transition-colors ${
                    previewTab === 'list'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  รายการ / คัดลอก ({previewItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('a4')}
                  className={`px-3 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer transition-colors ${
                    previewTab === 'a4'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ตัวอย่างหน้า A4
                </button>
              </div>
              <span className="text-emerald-700">มีรหัสในคลังพร้อมพิมพ์ {generatedCount} บัญชี</span>
            </div>

            {previewTab === 'a4' ? (
              <div className="max-h-96 overflow-y-auto bg-slate-100 p-3 sm:p-4">
                <div
                  className="mx-auto bg-white shadow-md border border-slate-200 p-3 sm:p-5 rounded-xl"
                  style={{ maxWidth: '794px' }}
                  dangerouslySetInnerHTML={{ __html: printableBodyHtml }}
                />
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                {previewItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    ไม่มีรายการตามขอบเขตที่เลือก
                  </div>
                ) : (
                  previewItems.map((it) => (
                  <div
                    key={it.key}
                    className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/80"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Building2 className={`w-4 h-4 shrink-0 ${it.hasAdmin ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{it.netName}</p>
                        <p className="text-slate-500 truncate">{it.adminName}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 font-mono text-slate-800 font-bold">
                        ID: {it.loginId}
                      </span>
                      {it.password ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono text-emerald-800 font-bold">
                          PW: {showPasswords ? it.password : '••••••••'}
                        </span>
                      ) : it.hasAdmin ? (
                        <span className="text-[11px] text-slate-400">
                          {it.linkedGmail ? `รหัสเดิม / Gmail` : 'ใช้รหัสผ่านเดิม'}
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-600 font-bold">ยังไม่มีบัญชี</span>
                      )}
                      {it.hasAdmin && (
                        <button
                          type="button"
                          onClick={() => handleCopyOne(it)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer"
                          title="คัดลอกรายการนี้"
                        >
                          {copiedKey === it.key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isExportingPdf}
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            ปิด
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={previewItems.length === 0 || isExportingPdf}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 cursor-pointer disabled:cursor-not-allowed transition-all"
          >
            {isExportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF (A4)'}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={previewItems.length === 0 || isExportingPdf}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-500/20 cursor-pointer disabled:cursor-not-allowed transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>สั่งพิมพ์ (A4)</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default NetworkCredsPrintModal;
