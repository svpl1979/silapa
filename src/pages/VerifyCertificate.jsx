import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { CheckCircle2, XCircle, Search, ShieldCheck, Award, School, Calendar, UserCheck } from 'lucide-react';

const VerifyCertificate = () => {
  const { results, networkResults, settings } = useCompetition();

  const queryParams = new URLSearchParams(window.location.search);
  const certParam = queryParams.get('cert') || '';

  const [inputCert, setInputCert] = useState(certParam);
  const [matchedResult, setMatchedResult] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);

  const allCertificateResults = [...(results || []), ...(networkResults || [])];

  useEffect(() => {
    if (certParam && allCertificateResults.length > 0) {
      verifyCertCode(certParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certParam, results, networkResults]);

  const verifyCertCode = (code) => {
    setHasSearched(true);
    const normalized = (code || '').trim().toLowerCase();
    const found = allCertificateResults.find(
      (r) =>
        r?.certNumber &&
        r.attendanceStatus !== 'absent' &&
        r.attendanceStatus !== 'disqualified' &&
        String(r.certNumber).toLowerCase() === normalized
    );
    setMatchedResult(found || null);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (inputCert.trim()) {
      verifyCertCode(inputCert.trim());
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-6">
      
      {/* Title */}
      <div className="text-center space-y-2.5">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-md shadow-emerald-500/25 mx-auto flex items-center justify-center">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
          <span>Official Verification System</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-prompt">ตรวจสอบความถูกต้องของเกียรติบัตร</h1>
        <p className="text-slate-600 text-sm sm:text-base font-sarabun max-w-lg mx-auto">
          ระบบยืนยันความถูกต้อง ป้องกันการปลอมแปลงเกียรติบัตรงานศิลปหัตถกรรมนักเรียน
        </p>
      </div>

      {/* Input Search */}
      <form onSubmit={handleSearchSubmit} className="glass-panel p-4 rounded-3xl bg-white/95 border border-slate-200/80 flex gap-2.5 shadow-md">
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="กรอกรหัสเกียรติบัตร (เช่น SILAPA-69-ART01-001)..."
            value={inputCert}
            onChange={(e) => setInputCert(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm sm:text-base placeholder-slate-400 focus:outline-none focus:border-emerald-500 font-mono"
            required
          />
        </div>
        <button
          type="submit"
          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-md cursor-pointer transition-colors"
        >
          ตรวจสอบ
        </button>
      </form>

      {/* Verification Result Outcome */}
      {hasSearched && (
        matchedResult ? (
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-emerald-300 space-y-6 shadow-xl relative overflow-hidden bg-white/95">
            <div className="absolute top-0 right-0 bg-emerald-600 text-white text-xs font-extrabold px-4 py-1.5 rounded-bl-xl uppercase tracking-wider">
              ✓ Verified Authentic
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-prompt">เกียรติบัตรถูกต้องและได้รับการยืนยัน</h3>
                <p className="text-sm text-emerald-700 font-mono font-bold">รหัสอ้างอิง: {matchedResult.certNumber}</p>
              </div>
            </div>

            <div className="space-y-3.5 border-t border-slate-100 pt-6 text-sm sm:text-base font-sarabun">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">ผู้ได้รับเกียรติบัตร:</span>
                <span className="font-bold text-slate-900 text-base sm:text-lg">{matchedResult.studentName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">โรงเรียน / สังกัด:</span>
                <span className="font-bold text-blue-700">{matchedResult.schoolName} ({matchedResult.network})</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">รายการแข่งขัน:</span>
                <span className="font-semibold text-slate-800">{matchedResult.competitionName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">ระดับรางวัล:</span>
                <span className="font-extrabold text-emerald-700">{matchedResult.awardLevel} ({matchedResult.score} คะแนน)</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500 font-medium">หน่วยงานผู้ออก:</span>
                <span className="text-slate-700 text-sm sm:text-base font-semibold">{settings?.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา'}</span>
              </div>
            </div>

          </div>
        ) : (
          <div className="glass-panel p-8 rounded-3xl border border-rose-300 text-center space-y-4 shadow-xl bg-white/95">
            <div className="w-16 h-16 rounded-2xl bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-600 mx-auto">
              <XCircle className="w-10 h-10" />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 font-prompt">ไม่พบข้อมูลเกียรติบัตรในระบบ</h3>
            <p className="text-sm sm:text-base text-slate-600 font-sarabun max-w-sm mx-auto">
              รหัสเกียรติบัตร "{inputCert}" ไม่ตรงกับฐานข้อมูลอย่างเป็นทางการ โปรดตรวจสอบการพิมพ์รหัสอีกครั้ง
            </p>
          </div>
        )
      )}

    </div>
  );
};

export default VerifyCertificate;
