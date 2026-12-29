import React, { useState, useEffect, useMemo } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { withInlineDriveImages } from '../firebase/storageService';
import CertCanvasRenderer, { printCertificateViaIframe } from '../components/CertCanvasRenderer';
import CertificateTemplate from '../components/CertificateTemplate';
import {
  CERT_ROLES,
  CERT_ROLE_MAP,
  getCertTemplateKey,
  getDefaultElementsForRole,
  formatThaiCertDate,
  getOfficialFullAwardText,
  ensureCertificateFontsLoaded,
} from '../utils/certCanvasUtils';
import { resolveCertificateSettings } from '../utils/certificateThemes';
import { getEffectiveServiceFlag } from '../utils/scheduleUtils';
import {
  Search,
  Download,
  Printer,
  Award,
  Lock,
  Building2,
  Trophy,
  Palette,
  Eye,
  X,
  Copy,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

const DownloadCertificate = ({ setCurrentPath, currentPath = '' }) => {
  const {
    settings,
    systemLocks,
    toggleSystemLock,
    networkGroups,
    certTemplates,
    issuedCertificates,
    markCertificateDownloaded,
    networkCertTemplates,
    networkSchedules,
    updateNetworkSchedule,
    isCompetitionPublished,
  } = useCompetition();
  const { user, roleMeta, canScoreTasks, canRegisterSchool } = useAuth();
  const { addToast } = useToast();

  useEffect(() => {
    ensureCertificateFontsLoaded();
  }, []);

  const userTier = roleMeta?.tier ?? 0;
  const isNetworkScoped =
    (userTier === 2 || (Boolean(canScoreTasks) && userTier < 3)) &&
    Boolean(user?.network);
  const isSchoolScoped =
    userTier === 1 &&
    Boolean(canRegisterSchool) &&
    !canScoreTasks &&
    Boolean(user?.schoolName || user?.schoolId);
  const isAdminOverride = userTier >= 2 || Boolean(canScoreTasks);
  const canOpenDesigner = userTier >= 2;

  const matchesOwnSchool = (cert) => {
    if (!cert) return false;
    if (user?.schoolId && cert.schoolId && String(cert.schoolId).trim() === String(user.schoolId).trim()) {
      return true;
    }
    const mySchoolName = String(user?.schoolName || '').trim();
    const certSchoolName = String(cert.schoolName || '').trim();
    if (!mySchoolName || !certSchoolName) return false;
    const sameName = certSchoolName === mySchoolName;
    if (!sameName) return false;
    return !user?.network || !cert.network || String(cert.network).trim() === String(user.network).trim();
  };

  const urlQueryParams = useMemo(() => {
    const qs = currentPath?.includes('?')
      ? currentPath.split('?')[1]
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
    return new URLSearchParams(qs);
  }, [currentPath]);

  const initialSearch = urlQueryParams.get('search') || '';
  const initialStageParam = urlQueryParams.get('stage');
  const initialRoleParam = urlQueryParams.get('role');
  const initialNetworkParam = (urlQueryParams.get('network') || '').trim();

  const [stageView, setStageView] = useState(() => {
    if (isNetworkScoped) return 'network';
    if (initialStageParam === 'network' || initialStageParam === 'district') {
      return initialStageParam;
    }
    return systemLocks?.districtCompetitionOpen ? 'district' : 'network';
  });
  const [selectedNetwork, setSelectedNetwork] = useState(() =>
    isNetworkScoped && user?.network ? user.network : initialNetworkParam || user?.network || 'ALL'
  );
  const activeNetScopeForToggle =
    stageView === 'network' ? (isNetworkScoped ? user?.network : selectedNetwork) : '';
  const isCertOpen = getEffectiveServiceFlag(
    stageView,
    activeNetScopeForToggle,
    'allowDownloadCertificates',
    systemLocks,
    networkSchedules
  );
  const isDownloadLocked = !isCertOpen && !isAdminOverride;
  const canToggleCertLock =
    userTier >= 3 ||
    (userTier === 2 &&
      stageView === 'network' &&
      Boolean(activeNetScopeForToggle) &&
      activeNetScopeForToggle !== 'ALL');
  const [activeRole, setActiveRole] = useState(() =>
    CERT_ROLE_MAP[initialRoleParam] ? initialRoleParam : 'student'
  );
  const [search, setSearch] = useState(initialSearch);
  const [previewCert, setPreviewCert] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (isNetworkScoped && user?.network) {
      setStageView('network');
      setSelectedNetwork(user.network);
      return;
    }
    const st = urlQueryParams.get('stage');
    if (st === 'network' || st === 'district') setStageView(st);
    const net = (urlQueryParams.get('network') || '').trim();
    if (net) setSelectedNetwork(net);
  }, [isNetworkScoped, user?.network, urlQueryParams]);

  // Official issued certificates ONLY (must be created by Admin/Staff and, for student/teacher, competition must be published)
  const stageCertRecords = useMemo(() => {
    return (issuedCertificates || [])
      .filter((c) => (c.stage || 'district') === stageView)
      .filter((c) => {
        if (stageView !== 'network') return true;
        if (isNetworkScoped) return c.network === user.network;
        return selectedNetwork === 'ALL' || c.network === selectedNetwork;
      })
      .filter((c) => {
        if (isSchoolScoped) return matchesOwnSchool(c);
        return true;
      })
      .filter((c) => {
        if (stageView === 'network' && !isAdminOverride) {
          if (
            !getEffectiveServiceFlag(
              'network',
              c.network || '',
              'allowDownloadCertificates',
              systemLocks,
              networkSchedules
            )
          ) {
            return false;
          }
        }
        if ((c.role === 'student' || c.role === 'teacher') && c.competitionId) {
          return isCompetitionPublished(c.stage || stageView, c.competitionId, c.network || '');
        }
        return true;
      })
      .map((c) => ({ ...c, _isCanvasIssued: true }));
  }, [
    issuedCertificates,
    stageView,
    isNetworkScoped,
    isSchoolScoped,
    user?.network,
    user?.schoolId,
    user?.schoolName,
    selectedNetwork,
    isCompetitionPublished,
    isAdminOverride,
    systemLocks,
    networkSchedules,
  ]);

  const roleCounts = useMemo(() => {
    const counts = { student: 0, teacher: 0, judge: 0, staff: 0 };
    stageCertRecords.forEach((c) => {
      if (counts[c.role] !== undefined) counts[c.role] += 1;
    });
    return counts;
  }, [stageCertRecords]);

  const filteredCerts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return stageCertRecords
      .filter((c) => (c.role || 'student') === activeRole)
      .filter((c) => {
        if (!term) return true;
        return (
          (c.recipientName || '').toLowerCase().includes(term) ||
          (c.schoolName || '').toLowerCase().includes(term) ||
          (c.network || '').toLowerCase().includes(term) ||
          (c.competitionName || '').toLowerCase().includes(term) ||
          (c.position || '').toLowerCase().includes(term) ||
          (c.certNumber || '').toLowerCase().includes(term)
        );
      });
  }, [stageCertRecords, activeRole, search]);

  const markDownloadedIfOfficial = async (cert) => {
    if (cert?._isCanvasIssued && cert.id && !cert.downloaded) {
      try {
        await markCertificateDownloaded(cert.id);
        setPreviewCert((prev) =>
          prev && prev.id === cert.id ? { ...prev, downloaded: true } : prev
        );
      } catch {
        // non-blocking
      }
    }
  };

  const resolveRenderTemplate = (cert) => {
    if (!cert) return null;
    const role = cert.role || 'student';
    const tmplKey =
      cert.templateKey || getCertTemplateKey(cert.stage || stageView, cert.network || '', role);
    const stored = certTemplates?.[tmplKey];
    if (stored && Array.isArray(stored.elements) && stored.elements.length > 0) {
      return { elements: stored.elements, background: stored.background || null, useCanvas: true };
    }
    if (cert._isCanvasIssued) {
      return {
        elements: getDefaultElementsForRole(role, {
          stage: cert.stage || stageView,
          networkName: cert.network || '',
          eventTitle: settings?.title,
        }),
        background: stored?.background || null,
        useCanvas: true,
      };
    }
    // Legacy result fallback
    return {
      useCanvas: false,
      legacySettings: resolveCertificateSettings({
        stage: cert.stage || stageView,
        networkName: cert.network || '',
        districtSettings: settings,
        networkCertTemplates,
        networkSchedules,
      }),
    };
  };

  const handleDownloadPNG = async () => {
    const el = document.getElementById('cert-print-area');
    if (!el || !previewCert) return;
    setIsGenerating(true);
    addToast('กำลังสร้างไฟล์ภาพเกียรติบัตร PNG...', 'info');
    try {
      await markDownloadedIfOfficial(previewCert);
      const { default: html2canvas } = await import('html2canvas-pro');
      const canvas = await withInlineDriveImages(el, () =>
        html2canvas(el, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
        })
      );
      const link = document.createElement('a');
      link.download = `Certificate-${previewCert.certNumber || 'Silapa'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      addToast('ดาวน์โหลดเกียรติบัตร PNG เรียบร้อยแล้ว', 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการสร้างไฟล์ภาพ', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPDF = async () => {
    const el = document.getElementById('cert-print-area');
    if (!el || !previewCert) return;
    setIsGenerating(true);
    addToast('กำลังแปลงเกียรติบัตรเป็นไฟล์ PDF...', 'info');
    try {
      await markDownloadedIfOfficial(previewCert);
      const opt = {
        margin: 0,
        filename: `Certificate-${previewCert.certNumber || 'Silapa'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      };
      const { default: html2pdf } = await import('html2pdf.js');
      await withInlineDriveImages(el, () => html2pdf().set(opt).from(el).save());
      addToast('ดาวน์โหลดเกียรติบัตร PDF เรียบร้อยแล้ว', 'success');
    } catch {
      addToast('ไม่สามารถดาวน์โหลด PDF ได้', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = async () => {
    if (!previewCert) return;
    await markDownloadedIfOfficial(previewCert);
    printCertificateViaIframe('cert-print-area', `เกียรติบัตร-${previewCert.certNumber || ''}`);
  };

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 via-pink-500 to-fuchsia-600 text-white shadow-md shadow-rose-500/25 flex items-center justify-center shrink-0">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <div className="text-rose-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              Certificate Printing &amp; Download
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              ดาวน์โหลดเกียรติบัตร (4 ประเภท)
            </h1>
            <p className="text-slate-600 text-sm sm:text-base font-sarabun">
              สำหรับนักเรียน ครูผู้ควบคุม กรรมการตัดสิน และคณะกรรมการดำเนินงาน (พร้อม QR Code ตรวจสอบ)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {canOpenDesigner && (
            <button
              type="button"
              onClick={() =>
                setCurrentPath?.(
                  `/admin/designer?stage=${stageView}${
                    stageView === 'network' &&
                    activeNetScopeForToggle &&
                    activeNetScopeForToggle !== 'ALL'
                      ? `&network=${encodeURIComponent(activeNetScopeForToggle)}`
                      : ''
                  }`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200 text-xs sm:text-sm font-bold font-prompt cursor-pointer shadow-xs"
            >
              <Palette className="w-4 h-4 shrink-0" />
              <span>ออกแบบ / ออกเกียรติบัตร</span>
            </button>
          )}

          {canToggleCertLock && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const nextVal = !isCertOpen;
                  if (stageView === 'network' && activeNetScopeForToggle && activeNetScopeForToggle !== 'ALL') {
                    await updateNetworkSchedule(activeNetScopeForToggle, {
                      allowDownloadCertificates: nextVal,
                    });
                    addToast(
                      nextVal
                        ? `เปิดดาวน์โหลดเกียรติบัตรสำหรับเครือข่าย ${activeNetScopeForToggle} แล้ว`
                        : `ปิดดาวน์โหลดเกียรติบัตรสำหรับเครือข่าย ${activeNetScopeForToggle} ไว้ชั่วคราวแล้ว`,
                      nextVal ? 'success' : 'info'
                    );
                  } else {
                    await toggleSystemLock('allowDownloadCertificates', nextVal);
                    addToast(
                      nextVal
                        ? 'เปิดระบบดาวน์โหลดเกียรติบัตรแล้ว'
                        : 'ปิดระบบดาวน์โหลดเกียรติบัตรไว้ชั่วคราวแล้ว',
                      nextVal ? 'success' : 'info'
                    );
                  }
                } catch {
                  addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
                }
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold font-prompt border cursor-pointer shadow-xs ${
                isCertOpen
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
              }`}
            >
              {isCertOpen ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isCertOpen ? 'เปิดให้ดาวน์โหลดอยู่ • กดปิด' : 'ปิดไว้ก่อน • กดเปิดให้ดาวน์โหลด'}</span>
            </button>
          )}
        </div>
      </div>

      {isSchoolScoped && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs sm:text-sm font-sarabun flex items-center gap-2">
          <Award className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            แสดงเฉพาะเกียรติบัตรของโรงเรียน <strong>{user?.schoolName || user?.schoolId}</strong>
          </span>
        </div>
      )}

      {/* Stage & Network Filter Bar */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 bg-white/95 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="bg-slate-100/90 p-1 rounded-2xl inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setStageView('network')}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
                stageView === 'network'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>ระดับศูนย์เครือข่าย</span>
            </button>
            {!isNetworkScoped && (
              <button
                type="button"
                onClick={() => setStageView('district')}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
                  stageView === 'district'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>ระดับเขตพื้นที่ฯ</span>
              </button>
            )}
          </div>

          {stageView === 'network' && (
            isNetworkScoped ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-prompt">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{user.network}</span>
              </div>
            ) : (
              <select
                value={selectedNetwork}
                onChange={(e) => setSelectedNetwork(e.target.value)}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold font-sarabun text-slate-700 cursor-pointer"
              >
                <option value="ALL">-- ทุกกลุ่มเครือข่าย --</option>
                {(networkGroups || []).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            )
          )}
        </div>

        {/* 4 Recipient Role Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          {CERT_ROLES.map((r) => {
            const isActive = activeRole === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => setActiveRole(r.key)}
                className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isActive
                    ? `${r.activeTabClass} ring-2 ring-blue-200/70`
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r.dotClass}`} />
                  <span className="text-xs sm:text-sm font-bold font-prompt truncate">
                    {r.shortLabel}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border shrink-0 ${r.badgeClass}`}>
                  {roleCounts[r.key] || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อ-นามสกุล, โรงเรียน, รายการแข่งขัน, ตำแหน่ง หรือเลขที่เกียรติบัตร..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Download Gate */}
      {isDownloadLocked ? (
        <div className="glass-panel p-8 sm:p-12 rounded-3xl border border-amber-200 bg-white/95 text-center space-y-3 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 border border-amber-300 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 font-prompt">
            ระบบดาวน์โหลดเกียรติบัตรยังไม่เปิดให้บริการ
          </h2>
          <p className="text-sm text-slate-600 font-sarabun max-w-lg mx-auto">
            {systemLocks?.certificatesClosedNote ||
              'คณะกรรมการและผู้ดูแลระบบอยู่ระหว่างตรวจสอบความถูกต้องของรายชื่อและออกเลขเกียรติบัตร'}
          </p>
        </div>
      ) : filteredCerts.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl border border-slate-200 bg-white/95 text-center space-y-2 text-slate-400">
          <Award className="w-12 h-12 mx-auto text-slate-300" />
          <p className="font-bold text-slate-600 font-prompt">
            ยังไม่พบเกียรติบัตรที่สร้างให้ดาวน์โหลดสำหรับ "{CERT_ROLE_MAP[activeRole]?.label}"
          </p>
          <p className="text-xs font-sarabun max-w-md mx-auto">
            เกียรติบัตรจะแสดงให้ดาวน์โหลดได้เมื่อประกาศผลการแข่งขันแล้ว และเจ้าหน้าที่หรือแอดมินกดสร้างเกียรติบัตรให้รายการนั้นเรียบร้อยแล้วเท่านั้น
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCerts.map((cert) => {
            const roleMetaObj = CERT_ROLE_MAP[cert.role] || CERT_ROLES[0];
            return (
              <div
                key={cert.id}
                className="bg-white/95 rounded-3xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${roleMetaObj.badgeClass}`}
                    >
                      {roleMetaObj.shortLabel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                      {cert.certNumber}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 font-prompt leading-snug">
                      {cert.recipientName}
                    </h3>
                    <p className="text-xs text-blue-700 font-semibold font-sarabun mt-0.5">
                      {cert.schoolName || cert.network || '-'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 font-sarabun space-y-1">
                    <div className="line-clamp-2 font-medium text-slate-800">
                      {cert.competitionName || cert.position}
                    </div>
                    {(cert.fullAwardText || cert.awardLevel) && (
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                        <Award className="w-3 h-3 shrink-0" />
                        <span>
                          {cert.fullAwardText || getOfficialFullAwardText(cert) || cert.awardLevel}
                        </span>
                      </div>
                    )}
                    {cert.issuedAt && (
                      <div className="text-[11px] text-slate-400">
                        ออกเมื่อ {formatThaiCertDate(cert.issuedAt)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  {cert.downloaded ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>ดาวน์โหลดแล้ว</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">พร้อมดาวน์โหลด</span>
                  )}

                  <button
                    type="button"
                    onClick={() => setPreviewCert(cert)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>ดู / ดาวน์โหลด</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Certificate Preview & Download Modal */}
      {previewCert && (() => {
        const resolved = resolveRenderTemplate(previewCert);
        const verifyUrl = `${window.location.origin}/verify?cert=${encodeURIComponent(
          previewCert.certNumber || previewCert.id || ''
        )}`;
        return (
          <div
            className="fixed inset-0 z-[120] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden"
            onClick={() => !isGenerating && setPreviewCert(null)}
          >
            <div
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[92dvh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                <div className="min-w-0">
                  <h3 className="font-extrabold text-slate-900 font-prompt text-sm sm:text-base truncate">
                    เกียรติบัตร — {previewCert.recipientName}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    เลขที่: {previewCert.certNumber} • {CERT_ROLE_MAP[previewCert.role]?.label}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(verifyUrl);
                      addToast('คัดลอกลิงก์ตรวจสอบ QR เรียบร้อยแล้ว', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold font-prompt cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>คัดลอกลิงก์ QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>พิมพ์ (A4)</span>
                  </button>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleDownloadPDF}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer disabled:opacity-60"
                  >
                    {isGenerating ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Download className="w-4 h-4 shrink-0" />
                    )}
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleDownloadPNG}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold font-prompt cursor-pointer disabled:opacity-60"
                  >
                    <span>PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewCert(null)}
                    className="p-2 rounded-full hover:bg-slate-200 text-slate-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-200/75 flex justify-center">
                <div className="overflow-x-auto max-w-full">
                  {resolved?.useCanvas ? (
                    <CertCanvasRenderer
                      elements={resolved.elements}
                      background={resolved.background}
                      certData={previewCert}
                      settings={settings}
                      elementId="cert-print-area"
                    />
                  ) : (
                    <CertificateTemplate
                      studentName={previewCert.recipientName}
                      schoolName={previewCert.schoolName}
                      network={previewCert.network}
                      competitionName={previewCert.competitionName}
                      awardLevel={previewCert.awardLevel}
                      certNumber={previewCert.certNumber}
                      settings={resolved?.legacySettings}
                      qrUrl={verifyUrl}
                      templateId="cert-print-area"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default DownloadCertificate;
