import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import CertificateTemplate from '../components/CertificateTemplate';
import { Search, Download, Printer, Award, Lock, AlertCircle } from 'lucide-react';
import html2canvas from 'html2canvas-pro';
import html2pdf from 'html2pdf.js';

const DownloadCertificate = ({ setCurrentPath }) => {
  const { results, settings, systemLocks, toggleSystemLock } = useCompetition();
  const { roleMeta } = useAuth();
  const { addToast } = useToast();

  const isAdminOverride = (roleMeta?.tier ?? 0) >= 2;
  const isCertOpen = Boolean(systemLocks?.allowDownloadCertificates);
  const isDownloadLocked = !isCertOpen && !isAdminOverride;

  const queryParams = new URLSearchParams(window.location.search);
  const initialSearch = queryParams.get('search') || '';

  const [search, setSearch] = useState(initialSearch);
  const [selectedResult, setSelectedResult] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const eligibleResults = results.filter(
    r =>
      r.attendanceStatus !== 'absent' &&
      r.attendanceStatus !== 'disqualified' &&
      r.awardLevel !== 'ไม่มาแข่ง' &&
      r.awardLevel !== 'ถูกตัดสิทธิ์'
  );

  useEffect(() => {
    if (initialSearch && eligibleResults.length > 0) {
      const found = eligibleResults.find(r => 
        r.certNumber?.toLowerCase() === initialSearch.toLowerCase() ||
        r.studentName?.toLowerCase().includes(initialSearch.toLowerCase()) ||
        r.schoolName?.toLowerCase().includes(initialSearch.toLowerCase())
      );
      if (found) setSelectedResult(found);
    } else if (eligibleResults.length > 0 && !selectedResult) {
      setSelectedResult(eligibleResults[0]);
    }
  }, [results, initialSearch]);

  const searchResultsList = eligibleResults.filter(r => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      (r.studentName || '').toLowerCase().includes(term) ||
      (r.schoolName || '').toLowerCase().includes(term) ||
      (r.competitionName || '').toLowerCase().includes(term) ||
      (r.certNumber || '').toLowerCase().includes(term)
    );
  });

  const handleDownloadPNG = async () => {
    const el = document.getElementById('cert-print-area');
    if (!el) return;
    setIsGenerating(true);
    addToast('กำลังประมวลผลไฟล์ภาพเกียรติบัตร...', 'info');

    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Certificate-${selectedResult?.certNumber || 'Silapa'}.png`;
      link.href = dataUrl;
      link.click();
      addToast('ดาวน์โหลดเกียรติบัตร PNG เรียบร้อยแล้ว', 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการสร้างไฟล์ภาพ', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPDF = () => {
    const el = document.getElementById('cert-print-area');
    if (!el) return;
    setIsGenerating(true);
    addToast('กำลังแปลงเกียรติบัตรเป็นไฟล์ PDF...', 'info');

    const opt = {
      margin: 0,
      filename: `Certificate-${selectedResult?.certNumber || 'Silapa'}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    html2pdf().set(opt).from(el).save().then(() => {
      setIsGenerating(false);
      addToast('ดาวน์โหลดเกียรติบัตร PDF เรียบร้อยแล้ว', 'success');
    }).catch(() => setIsGenerating(false));
  };

  return (
    <div className="space-y-6 py-2">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 via-pink-500 to-fuchsia-600 text-white shadow-md shadow-rose-500/25 flex items-center justify-center shrink-0">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-rose-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              <span>Certificate Printing</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">ดาวน์โหลดเกียรติบัตร</h1>
            <p className="text-slate-600 text-sm sm:text-base font-sarabun">
              พิมพ์และดาวน์โหลดเกียรติบัตรฉบับจริงในรูปแบบไฟล์ PDF หรือ PNG
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
          {isAdminOverride && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const nextVal = !isCertOpen;
                  await toggleSystemLock('allowDownloadCertificates', nextVal);
                  addToast(
                    nextVal ? 'เปิดระบบดาวน์โหลดเกียรติบัตรแล้ว' : 'ปิดระบบดาวน์โหลดเกียรติบัตรไว้ชั่วคราวแล้ว',
                    nextVal ? 'success' : 'info'
                  );
                } catch {
                  addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold font-prompt border transition-all cursor-pointer shadow-xs ${
                isCertOpen
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
            >
              {isCertOpen ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isCertOpen ? 'เปิดให้ดาวน์โหลดอยู่ • กดปิด' : 'ปิดไว้ก่อน • กดเปิดให้ดาวน์โหลด'}</span>
            </button>
          )}

          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold font-prompt">
            <Award className="w-4 h-4 text-rose-600" />
            <span>เกียรติบัตรที่ออกสิทธิ์ {eligibleResults.length} ฉบับ</span>
          </span>
        </div>
      </div>

      {/* Lock Notification Banner */}
      {!isCertOpen && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-xs">
          <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs font-sarabun flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-bold font-prompt text-amber-900 text-sm">
                ระบบยังไม่เปิดให้ดาวน์โหลดหรือพิมพ์เกียรติบัตร
              </p>
              {isAdminOverride && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                  สิทธิ์แอดมิน (ศูนย์เครือข่ายขึ้นไป): สามารถพิมพ์ทดสอบได้
                </span>
              )}
            </div>
            <p className="text-amber-700 mt-1">
              {systemLocks?.certificateClosedNote || systemLocks?.certificatesClosedNote || 'ขณะนี้อยู่ระหว่างการประมวลผลคะแนนและตรวจสอบความถูกต้องของข้อมูลตามกรอบเวลาการแข่งขัน'}
              {systemLocks?.certificatesDeadline && ` • กำหนดการเปิดพิมพ์เกียรติบัตร: ${systemLocks.certificatesDeadline}`}
            </p>
          </div>
        </div>
      )}

      {isDownloadLocked ? (
        <div className="rounded-4xl bg-white/95 border border-amber-200 p-8 sm:p-12 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900">
            ยังไม่เปิดให้ดาวน์โหลดเกียรติบัตรในขณะนี้
          </h2>
          <p className="text-sm text-slate-600 font-sarabun max-w-md mx-auto leading-relaxed">
            {systemLocks?.certificateClosedNote || systemLocks?.certificatesClosedNote || 'ขณะนี้อยู่ระหว่างการประมวลผลคะแนนและตรวจสอบความถูกต้องของข้อมูล รอแอดมินประกาศเปิดให้ดาวน์โหลด'}
          </p>
          {setCurrentPath && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setCurrentPath('/')}
                className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold font-prompt shadow-sm transition-all cursor-pointer"
              >
                กลับหน้าหลัก
              </button>
            </div>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Search & Result List */}
        <div className="space-y-3">
          <div className="glass-panel p-3.5 rounded-3xl border border-slate-200/80 bg-white/95 shadow-xs">
            <div className="relative">
              <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="ค้นหาชื่อ, โรงเรียน, เลขที่..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm sm:text-base placeholder-slate-400 focus:outline-none focus:border-blue-500 font-sarabun"
              />
            </div>
          </div>

          <div className="glass-panel rounded-3xl border border-slate-200/80 bg-white/95 shadow-xs p-2.5 space-y-1.5 max-h-[520px] overflow-y-auto">
            {searchResultsList.length > 0 ? (
              searchResultsList.map((res) => {
                const active = selectedResult?.id === res.id;
                return (
                  <div
                    key={res.id}
                    onClick={() => setSelectedResult(res)}
                    className={`p-3.5 rounded-xl cursor-pointer transition-all border ${
                      active
                        ? 'bg-blue-50/90 border-blue-300 text-slate-900 font-semibold shadow-xs'
                        : 'border-transparent hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-blue-700 font-bold">{res.certNumber}</span>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                        {res.awardLevel}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm sm:text-base text-slate-900 mt-1 truncate">{res.studentName}</h4>
                    <p className="text-xs sm:text-sm text-slate-500 truncate">{res.competitionName}</p>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-sm text-slate-400 font-sarabun">
                ไม่พบรายชื่อผู้ได้รับเกียรติบัตร
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Preview & Actions */}
        <div className="lg:col-span-2 space-y-3">
          
          {selectedResult ? (
            <>
              {/* Toolbar */}
              <div className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/80 bg-white/95 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-base sm:text-lg font-prompt">{selectedResult.studentName}</h3>
                  <p className="text-xs sm:text-sm text-blue-600 font-mono font-semibold">เลขที่: {selectedResult.certNumber}</p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handleDownloadPNG}
                    disabled={isGenerating || isDownloadLocked}
                    className={`px-4 py-2 rounded-full border text-sm sm:text-base font-semibold flex items-center gap-2 transition-all ${
                      isDownloadLocked
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer shadow-xs'
                    }`}
                  >
                    {isDownloadLocked ? <Lock className="w-4 h-4 text-slate-400" /> : <Download className="w-4 h-4 text-blue-600" />}
                    <span>{isDownloadLocked ? 'ปิดพิมพ์ชั่วคราว' : 'ดาวน์โหลด PNG'}</span>
                  </button>

                  <button
                    onClick={handleDownloadPDF}
                    disabled={isGenerating || isDownloadLocked}
                    className={`px-5 py-2 rounded-full text-sm sm:text-base font-bold flex items-center gap-2 transition-all ${
                      isDownloadLocked
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md cursor-pointer'
                    }`}
                  >
                    {isDownloadLocked ? <Lock className="w-4 h-4 text-slate-400" /> : <Printer className="w-4 h-4" />}
                    <span>{isDownloadLocked ? 'ปิดพิมพ์เกียรติบัตร' : 'พิมพ์ PDF'}</span>
                  </button>
                </div>
              </div>

              {/* Certificate Preview Container */}
              <div className="glass-panel p-4 sm:p-6 rounded-3xl flex justify-center overflow-x-auto">
                <div className="w-[540px] sm:w-[660px] h-[380px] sm:h-[465px] flex items-start justify-center overflow-hidden">
                  <div className="transform scale-[0.5] sm:scale-[0.62] origin-top">
                    <CertificateTemplate
                      studentName={selectedResult.studentName}
                      schoolName={selectedResult.schoolName}
                      network={selectedResult.network}
                      competitionName={selectedResult.competitionName}
                      awardLevel={selectedResult.awardLevel}
                      certNumber={selectedResult.certNumber}
                      settings={settings || {}}
                    />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="glass-panel p-16 rounded-3xl text-center text-slate-400 space-y-2">
              <Award className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-prompt font-semibold text-slate-500">
                {results.length === 0 ? 'ยังไม่มีผลการแข่งขันสำหรับออกเกียรติบัตรในระบบ' : 'เลือกเกียรติบัตรจากรายการด้านซ้ายเพื่อแสดงตัวอย่าง'}
              </p>
            </div>
          )}

        </div>

      </div>
      )}

    </div>
  );
};

export default DownloadCertificate;
