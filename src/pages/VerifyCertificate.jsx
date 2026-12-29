import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { getIssuedCertificateByCode } from '../firebase/firestore';
import { CERT_ROLE_MAP, formatThaiCertDate, getOfficialFullAwardText } from '../utils/certCanvasUtils';
import { CheckCircle2, XCircle, Search, ShieldCheck, Loader2 } from 'lucide-react';

const VerifyCertificate = () => {
  const { issuedCertificates, settings, isCompetitionPublished } = useCompetition();

  const queryParams = new URLSearchParams(window.location.search);
  const pathCertId = window.location.pathname.startsWith('/cert/')
    ? decodeURIComponent(window.location.pathname.slice('/cert/'.length))
    : '';
  const certParam = queryParams.get('cert') || pathCertId || '';

  const [inputCert, setInputCert] = useState(certParam);
  const [matchedCert, setMatchedCert] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const verifyCertCode = async (code) => {
    const clean = String(code || '').trim();
    if (!clean) return;
    setIsChecking(true);
    setHasSearched(true);

    try {
      const normalized = clean.toLowerCase();

      const isCertPublished = (cert) => {
        if (!cert) return false;
        if ((cert.role === 'student' || cert.role === 'teacher') && cert.competitionId) {
          return isCompetitionPublished(cert.stage || 'district', cert.competitionId, cert.network || '');
        }
        return true;
      };

      // 1. Check in-memory official issuedCertificates (all 4 roles)
      const localOfficial = (issuedCertificates || []).find(
        (c) =>
          (c.id === clean ||
            (c.certNumber && String(c.certNumber).toLowerCase() === normalized)) &&
          isCertPublished(c)
      );
      if (localOfficial) {
        setMatchedCert({
          certNumber: localOfficial.certNumber,
          recipientName: localOfficial.recipientName,
          role: localOfficial.role || 'student',
          schoolName: localOfficial.schoolName || '',
          network: localOfficial.network || '',
          stage: localOfficial.stage || 'district',
          competitionName: localOfficial.competitionName || '',
          position: localOfficial.position || '',
          awardLevel: localOfficial.fullAwardText || getOfficialFullAwardText(localOfficial) || localOfficial.awardLevel || '',
          rank: localOfficial.rank || null,
          issuedAt: localOfficial.issuedAt || '',
        });
        return;
      }

      // 2. Query Firestore directly by cert ID or certNumber (covers deep QR scans before context finishes)
      const directHit = await getIssuedCertificateByCode(clean);
      if (directHit && isCertPublished(directHit)) {
        setMatchedCert({
          certNumber: directHit.certNumber,
          recipientName: directHit.recipientName,
          role: directHit.role || 'student',
          schoolName: directHit.schoolName || '',
          network: directHit.network || '',
          stage: directHit.stage || 'district',
          competitionName: directHit.competitionName || '',
          position: directHit.position || '',
          awardLevel: directHit.fullAwardText || getOfficialFullAwardText(directHit) || directHit.awardLevel || '',
          rank: directHit.rank || null,
          issuedAt: directHit.issuedAt || '',
        });
        return;
      }

      setMatchedCert(null);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (certParam) {
      setInputCert(certParam);
      verifyCertCode(certParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certParam, issuedCertificates?.length]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (inputCert.trim()) {
      verifyCertCode(inputCert.trim());
    }
  };

  const roleLabel =
    CERT_ROLE_MAP[matchedCert?.role]?.label || 'นักเรียนผู้เข้าแข่งขัน';

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2.5">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-md shadow-emerald-500/25 mx-auto flex items-center justify-center">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
          <span>Official Certificate Verification</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-prompt">
          ตรวจสอบความถูกต้องของเกียรติบัตร
        </h1>
        <p className="text-slate-600 text-sm sm:text-base font-sarabun max-w-lg mx-auto">
          ยืนยันข้อมูลเกียรติบัตรนักเรียน ครูผู้ควบคุม กรรมการตัดสิน และคณะกรรมการดำเนินงาน
        </p>
      </div>

      {/* Input Search */}
      <form
        onSubmit={handleSearchSubmit}
        className="glass-panel p-4 rounded-3xl bg-white/95 border border-slate-200/80 flex gap-2.5 shadow-md"
      >
        <div className="relative flex-1">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="กรอกรหัสหรือเลขที่เกียรติบัตร..."
            value={inputCert}
            onChange={(e) => setInputCert(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm sm:text-base placeholder-slate-400 focus:outline-none focus:border-emerald-500 font-mono"
            required
          />
        </div>
        <button
          type="submit"
          disabled={isChecking}
          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-md cursor-pointer transition-colors disabled:opacity-60 flex items-center gap-1.5"
        >
          {isChecking && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>ตรวจสอบ</span>
        </button>
      </form>

      {/* Verification Outcome */}
      {hasSearched && !isChecking && (
        matchedCert ? (
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-emerald-300 space-y-6 shadow-xl relative overflow-hidden bg-white/95">
            <div className="absolute top-0 right-0 bg-emerald-600 text-white text-xs font-extrabold px-4 py-1.5 rounded-bl-xl uppercase tracking-wider">
              ✓ Verified Authentic
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-prompt">
                  เกียรติบัตรถูกต้องและได้รับการยืนยัน
                </h3>
                <p className="text-sm text-emerald-700 font-mono font-bold">
                  เลขที่อ้างอิง: {matchedCert.certNumber}
                </p>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-5 text-sm sm:text-base font-sarabun">
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium shrink-0">ผู้ได้รับเกียรติบัตร:</span>
                <span className="font-bold text-slate-900 text-right">{matchedCert.recipientName}</span>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium shrink-0">ประเภทเกียรติบัตร:</span>
                <span className="font-bold text-indigo-700 text-right">
                  {roleLabel}
                  {matchedCert.position && matchedCert.position !== roleLabel
                    ? ` (${matchedCert.position})`
                    : ''}
                </span>
              </div>
              {(matchedCert.schoolName || matchedCert.network) && (
                <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium shrink-0">โรงเรียน / สังกัด:</span>
                  <span className="font-bold text-blue-700 text-right">
                    {matchedCert.schoolName || '-'}
                    {matchedCert.network ? ` (${matchedCert.network})` : ''}
                  </span>
                </div>
              )}
              {matchedCert.competitionName && (
                <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium shrink-0">รายการ / หน้าที่:</span>
                  <span className="font-semibold text-slate-800 text-right">
                    {matchedCert.competitionName}
                  </span>
                </div>
              )}
              {matchedCert.awardLevel && (
                <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium shrink-0">ระดับรางวัล:</span>
                  <span className="font-extrabold text-emerald-700 text-right">
                    {matchedCert.awardLevel}
                    {matchedCert.rank ? ` (อันดับที่ ${matchedCert.rank})` : ''}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium shrink-0">ระดับการแข่งขัน:</span>
                <span className="font-semibold text-slate-700 text-right">
                  {matchedCert.stage === 'network'
                    ? `ระดับศูนย์เครือข่าย${matchedCert.network ? ` • ${matchedCert.network}` : ''}`
                    : 'ระดับเขตพื้นที่การศึกษา'}
                </span>
              </div>
              {matchedCert.issuedAt && (
                <div className="flex justify-between gap-4 py-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium shrink-0">วันที่ออกเกียรติบัตร:</span>
                  <span className="font-semibold text-slate-700 text-right">
                    {formatThaiCertDate(matchedCert.issuedAt)}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4 py-2">
                <span className="text-slate-500 font-medium shrink-0">หน่วยงานผู้ออก:</span>
                <span className="text-slate-700 font-semibold text-right">
                  {matchedCert.stage === 'network' && matchedCert.network
                    ? `ศูนย์เครือข่ายสถานศึกษา ${matchedCert.network}`
                    : settings?.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-panel p-8 rounded-3xl border border-rose-300 text-center space-y-4 shadow-xl bg-white/95">
            <div className="w-16 h-16 rounded-2xl bg-rose-100 border border-rose-300 flex items-center justify-center text-rose-600 mx-auto">
              <XCircle className="w-10 h-10" />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 font-prompt">
              ไม่พบข้อมูลเกียรติบัตรในระบบ
            </h3>
            <p className="text-sm sm:text-base text-slate-600 font-sarabun max-w-sm mx-auto">
              รหัสเกียรติบัตร "{inputCert}" ไม่ตรงกับฐานข้อมูลอย่างเป็นทางการ หรืออาจถูกยกเลิกแล้ว โปรดตรวจสอบอีกครั้ง
            </p>
          </div>
        )
      )}
    </div>
  );
};

export default VerifyCertificate;
