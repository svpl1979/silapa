import React, { useState, useMemo } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth, getDefaultLanding } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getNetworkScheduleStatus } from '../utils/scheduleUtils';
import { 
  Trophy, Search, Award, Users, Calendar, ArrowRight, 
  Download, UserPlus, MapPin, ChevronRight, Layers,
  BookOpen, Clock, X, ExternalLink, Sparkles, Lock, Unlock, UserCheck, BarChart3,
  Building2, LogIn, School
} from 'lucide-react';
import {
  PASTEL_PALETTES,
  getCategoryMeta,
  getCategoryCardStyle,
  PastelCardWave,
} from '../utils/topicIcons';
import CompetitionStatusBar from '../components/CompetitionStatusBar';

const Landing = ({ setCurrentPath, onShowStageGateway }) => {
  const { settings, enabledCompetitions, results, committees, systemLocks, toggleSystemLock, networkSchedules, schools } = useCompetition();
  const { user, isAdmin, roleMeta } = useAuth();
  const { addToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [togglingLockKey, setTogglingLockKey] = useState(null);

  const isDistrictOpen = Boolean(systemLocks?.districtCompetitionOpen);
  const userNetworkName = useMemo(() => {
    if (user?.network) return user.network;
    if (!user?.schoolId && !user?.schoolName) return '';
    const matched = (schools || []).find(
      (s) => (user.schoolId && s.id === user.schoolId) || (user.schoolName && s.name === user.schoolName)
    );
    return matched?.network || '';
  }, [user, schools]);

  const netStatus = useMemo(
    () => (userNetworkName ? getNetworkScheduleStatus(networkSchedules, userNetworkName, systemLocks) : null),
    [userNetworkName, networkSchedules, systemLocks]
  );

  const canTogglePublicCards = (roleMeta?.tier ?? 0) >= 2;
  const isCertOpen = Boolean(systemLocks?.allowDownloadCertificates);
  const isResultsOpen = Boolean(systemLocks?.allowViewResults);

  const handleQuickLockToggle = async (e, key, label, currentlyOpen) => {
    e.stopPropagation();
    if (togglingLockKey) return;
    setTogglingLockKey(key);
    try {
      const nextVal = !currentlyOpen;
      await toggleSystemLock(key, nextVal);
      addToast(
        nextVal ? `เปิดใช้งาน "${label}" แล้ว` : `ปิด "${label}" ไว้ชั่วคราวแล้ว`,
        nextVal ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
    } finally {
      setTogglingLockKey(null);
    }
  };

  const groups = [...new Set(enabledCompetitions.map(c => c.group))];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setCurrentPath(`/competitions?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // Use real committee members from Firestore (no mockup fallback)
  const committeeAdmins = committees || [];

  return (
    <div className="space-y-8 sm:space-y-10 font-trirong">

      {/* ========================================================= */}
      {/* STREAMLINED HERO SECTION: SPACIOUS, ELEGANT & BREATHABLE */}
      {/* ========================================================= */}
      <section className="relative pt-1 sm:pt-2 pb-2 text-center space-y-3 sm:space-y-4">
        
        {/* Soft Radial Ambient Lighting */}
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-[750px] h-[360px] bg-gradient-to-b from-cyan-200/35 via-blue-200/25 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

        {/* Tier 1: Live Competition Status Pill (Top Announcement) + Stage Gateway Pill */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <CompetitionStatusBar setCurrentPath={setCurrentPath} />
          {onShowStageGateway && (
            <button
              type="button"
              onClick={onShowStageGateway}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 hover:bg-sky-50 border border-slate-200/90 text-slate-600 hover:text-blue-700 text-xs font-bold font-prompt shadow-xs transition-all cursor-pointer mb-0.5 sm:mb-1"
              title="กลับไปหน้าเลือกระดับการแข่งขัน"
            >
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>หน้าเลือกระดับ</span>
            </button>
          )}
        </div>

        {/* Tier 2: Main Title & Consolidated Event Meta */}
        <div className="max-w-4xl mx-auto space-y-1.5 px-3">
          {/* Main Title: งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ */}
          <h1 className="grid place-items-center text-3xl sm:text-4xl md:text-[3.25rem] font-black font-prompt tracking-tight leading-tight py-0.5">
            {/* Layer 1: Solid outer white border and subtle shadow (rendered behind without diacritic clipping) */}
            <span 
              className="col-start-1 row-start-1 z-0 text-white select-none pointer-events-none block pt-1 pb-1 px-2"
              style={{ 
                textShadow: [
                  '-1px -1px 0 #fff', '0 -1px 0 #fff', '1px -1px 0 #fff',
                  '-1px 0 0 #fff',                     '1px 0 0 #fff',
                  '-1px 1px 0 #fff',  '0 1px 0 #fff',  '1px 1px 0 #fff',
                  '-1.5px -1.5px 0 #fff', '1.5px -1.5px 0 #fff', '-1.5px 1.5px 0 #fff', '1.5px 1.5px 0 #fff',
                  '-2px 0 0 #fff',   '2px 0 0 #fff',   '0 -2px 0 #fff',   '0 2px 0 #fff',
                  '-2px -1px 0 #fff', '-2px 1px 0 #fff', '2px -1px 0 #fff',  '2px 1px 0 #fff',
                  '-1px -2px 0 #fff', '1px -2px 0 #fff', '-1px 2px 0 #fff',  '1px 2px 0 #fff',
                  '-2px -2px 0 #fff', '2px -2px 0 #fff', '-2px 2px 0 #fff',  '2px 2px 0 #fff',
                  '0 4px 14px rgba(2, 132, 199, 0.35)',
                  '0 2px 4px rgba(15, 23, 42, 0.2)'
                ].join(', ')
              }}
              aria-hidden="true"
            >
              งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
            </span>
            {/* Layer 2: The elegant gradient text fill */}
            <span className="col-start-1 row-start-1 z-10 text-transparent bg-clip-text bg-gradient-to-r from-blue-950 via-blue-700 to-sky-600 block pt-1 pb-1 px-2">
              งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
            </span>
          </h1>

          {/* Consolidated Single-Row Meta: Active Stage • Date • Venue */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs sm:text-sm font-semibold font-prompt text-slate-700">
            <span className="text-sky-900 font-bold">
              {isDistrictOpen
                ? 'ระดับเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑'
                : 'ระดับศูนย์เครือข่าย (18 เครือข่าย) • สพป.ยโสธร เขต ๑'}
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                {isDistrictOpen
                  ? settings?.districtDate || '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙'
                  : netStatus?.competitionDateText || settings?.networkDate || '๑ – ๑๐ พฤศจิกายน ๒๕๖๙'}
              </span>
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate max-w-[260px]">
                {isDistrictOpen
                  ? settings?.location || 'ร.ร.อนุบาลยโสธร และโรงเรียนในสังกัด'
                  : netStatus?.venueName || 'สนามแข่งประจำแต่ละกลุ่มเครือข่าย'}
              </span>
            </span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <button
              type="button"
              onClick={() => setIsManualModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 hover:bg-white text-blue-700 border border-blue-200/80 text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
              <span>คู่มือใช้งาน</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath('/committees?apply=1')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50/90 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/90 text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>สมัครกรรมการตัดสิน</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath('/schedule')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50/90 hover:bg-sky-100 text-sky-700 border border-sky-200/90 text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
              <span>ตาราง &amp; สถานที่แข่ง</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath('/reports')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/90 text-xs font-bold shadow-2xs transition-all cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              <span>รายงาน &amp; สรุปเหรียญ</span>
            </button>
          </div>
        </div>

        {/* Hybrid Context Strip: Shows affiliated network & workspace shortcut if logged in, or direct login pill for schools/staff */}
        <div className="max-w-3xl mx-auto px-4">
          {user ? (
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-2xl sm:rounded-full bg-white/95 backdrop-blur-md border border-emerald-200/90 shadow-xs text-xs font-prompt">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{user.schoolName || user.displayName}</span>
              </span>
              {userNetworkName && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  <Building2 className="w-3 h-3 shrink-0" />
                  <span>เครือข่าย: {userNetworkName}</span>
                </span>
              )}
              {netStatus?.stageMeta && (
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-bold ${netStatus.stageMeta.badgeClass}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${netStatus.stageMeta.dotClass}`} />
                  <span>{netStatus.stageMeta.label}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setCurrentPath(getDefaultLanding(user))}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <span>ไปแดชบอร์ดของฉัน</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-2xl sm:rounded-full bg-white/90 backdrop-blur-md border border-sky-200/90 shadow-xs text-xs font-prompt">
              <span className="text-slate-600 font-sarabun">
                กำลังดูข้อมูลสาธารณะ • แอดมินโรงเรียน / เจ้าหน้าที่ต้องการส่งรายชื่อ?
              </span>
              <button
                type="button"
                onClick={() => setCurrentPath('/login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>เข้าสู่ระบบโรงเรียน / เจ้าหน้าที่</span>
              </button>
            </div>
          )}
        </div>

        {/* Tier 3: Floating Clean Search Bar */}
        <div className="max-w-2xl mx-auto px-4 pt-1">
          <div className="bg-white/95 backdrop-blur-xl rounded-full border border-blue-200/90 shadow-lg shadow-blue-500/5 p-1.5 sm:p-2 flex items-center">
            <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 ml-1">
                <Search className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <input
                type="text"
                placeholder="ค้นหาข้อมูลการแข่งขัน / รายการ / โรงเรียน..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent border-none text-slate-800 placeholder-slate-400 focus:outline-none text-xs sm:text-sm px-3 font-sarabun"
              />
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-prompt shadow-md hover:shadow-lg transition-all shrink-0 cursor-pointer mr-0.5"
              >
                ค้นหา
              </button>
            </form>
          </div>
        </div>

        {/* Tier 4: 4 Action Cards (Pastel Wave + Circular Icon Style) */}
        <div className="pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {[
              {
                title: 'ลงทะเบียนการแข่งขัน',
                desc: isAdmin ? 'ส่งรายชื่อนักเรียนและครูเข้าร่วมแข่งขัน' : 'เข้าสู่ระบบแอดมินโรงเรียนเพื่อลงทะเบียน',
                icon: UserPlus,
                palette: PASTEL_PALETTES.emerald,
                onClick: () => setCurrentPath(isAdmin ? '/register' : '/login'),
              },
              {
                title: 'ตรวจสอบรายชื่อ',
                desc: 'ดูรายชื่อผู้เข้าแข่งขันและพิมพ์บัตรประจำตัว',
                icon: Users,
                palette: PASTEL_PALETTES.orange,
                onClick: () => setCurrentPath('/participants'),
              },
              {
                title: 'ดาวน์โหลดเกียรติบัตร',
                desc: 'พิมพ์เกียรติบัตรการเข้าร่วมและรางวัลได้ทันที',
                closedDesc: 'ยังไม่เปิดให้ดาวน์โหลดเกียรติบัตร รอประกาศเปิดระบบ',
                icon: Download,
                palette: PASTEL_PALETTES.blue,
                lockKey: 'allowDownloadCertificates',
                isOpen: isCertOpen,
                onClick: () => setCurrentPath('/download'),
              },
              {
                title: 'ดูผลการแข่งขัน',
                desc: 'ตรวจสอบคะแนน เหรียญรางวัล และอันดับ',
                closedDesc: 'ยังไม่เปิดให้ดูผลการแข่งขัน รอการตรวจสอบและประกาศผล',
                icon: Trophy,
                palette: PASTEL_PALETTES.purple,
                lockKey: 'allowViewResults',
                isOpen: isResultsOpen,
                onClick: () => setCurrentPath('/results'),
              },
            ].map((card, idx) => {
              const Icon = card.icon;
              const p = card.palette;
              const hasLock = Boolean(card.lockKey);
              const isLockedForUser = hasLock && !card.isOpen && !canTogglePublicCards;
              const isClosedPreview = hasLock && !card.isOpen && canTogglePublicCards;

              return (
                <div
                  key={card.title}
                  role="button"
                  tabIndex={isLockedForUser ? -1 : 0}
                  aria-disabled={isLockedForUser}
                  onClick={() => !isLockedForUser && card.onClick()}
                  onKeyDown={(e) => {
                    if (!isLockedForUser && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      card.onClick();
                    }
                  }}
                  className={
                    isLockedForUser
                      ? 'relative overflow-hidden rounded-4xl p-5 pb-7 bg-slate-50/90 border border-slate-200/90 opacity-65 grayscale-[45%] cursor-not-allowed flex items-start gap-3.5 text-left'
                      : `group relative overflow-hidden rounded-4xl p-5 pb-8 bg-white border ${
                          isClosedPreview ? 'border-amber-300/90 bg-amber-50/25' : p.border
                        } ${p.cardShadow} hover:-translate-y-1 transition-all duration-200 cursor-pointer flex items-start gap-3.5 text-left`
                  }
                >
                  <div
                    className={
                      isLockedForUser
                        ? 'relative z-10 w-12 h-12 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center shrink-0'
                        : `relative z-10 w-12 h-12 rounded-full bg-gradient-to-br ${p.circleGrad} text-white flex items-center justify-center shrink-0 shadow-md ${p.iconShadow} group-hover:scale-105 transition-transform`
                    }
                  >
                    <Icon className="w-5 h-5" strokeWidth={2} />
                  </div>

                  <div className="relative z-10 min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`font-extrabold text-base font-prompt truncate ${
                          isLockedForUser
                            ? 'text-slate-500'
                            : `text-slate-900 ${p.titleHover} transition-colors`
                        }`}
                      >
                        {card.title}
                      </h3>

                      {isLockedForUser && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200/90 text-slate-600 text-[10px] font-bold font-prompt shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          <span>ปิดไว้</span>
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-xs font-medium font-sarabun line-clamp-2 leading-relaxed ${
                        isLockedForUser ? 'text-slate-400' : 'text-slate-600'
                      }`}
                    >
                      {isLockedForUser || isClosedPreview ? card.closedDesc : card.desc}
                    </p>

                    {canTogglePublicCards && hasLock && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={togglingLockKey === card.lockKey}
                          onClick={(e) => handleQuickLockToggle(e, card.lockKey, card.title, card.isOpen)}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold font-prompt border transition-all cursor-pointer ${
                            card.isOpen
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                              : 'bg-amber-100 hover:bg-amber-200 text-amber-800 border-amber-300'
                          }`}
                          title="สิทธิ์แอดมิน (ศูนย์เครือข่ายขึ้นไป): คลิกเพื่อสลับเปิด–ปิดเมนูนี้"
                        >
                          {card.isOpen ? (
                            <Unlock className="w-2.5 h-2.5 shrink-0" />
                          ) : (
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                          )}
                          <span>{card.isOpen ? 'เปิดอยู่ • กดปิด' : 'ปิดไว้ก่อน • กดเปิด'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {!isLockedForUser && (
                    <PastelCardWave
                      color={isClosedPreview ? '#FEF3C7' : p.waveColor}
                      opacity={0.82}
                      heightClass="h-9"
                      variant={idx % 4}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* CATEGORIES SECTION */}
      {/* ========================================================= */}
      <section className="space-y-4 pt-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 via-sky-500 to-cyan-400 text-white shadow-md shadow-blue-500/20 flex items-center justify-center shrink-0">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
                หมวดหมู่รายการแข่งขัน
              </h2>
              <p className="text-sm text-slate-500 font-sarabun">
                แยกตามกลุ่มสาระการเรียนรู้ พร้อมเกณฑ์การแข่งขันและระเบียบการ
              </p>
            </div>
          </div>

          <button
            onClick={() => setCurrentPath('/categories')}
            className="self-start sm:self-auto px-5 py-2 rounded-full bg-white/90 hover:bg-white text-blue-600 hover:text-blue-700 font-bold text-sm border border-blue-200/80 shadow-xs flex items-center gap-1.5 transition-all cursor-pointer group font-prompt"
          >
            <span>ดูหมวดหมู่ทั้งหมด ({groups.length})</span>
            <ChevronRight className="w-4.5 h-4.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Categories Dynamic Cards Grid */}
        {groups.length === 0 ? (
          <div className="glass-panel p-8 sm:p-10 rounded-3xl border border-slate-200/80 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto">
              <Layers className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold font-prompt text-slate-800">
              ยังไม่มีรายการแข่งขันที่เปิดรับสมัครในขณะนี้
            </h3>
            <p className="text-sm text-slate-500 font-sarabun max-w-md mx-auto">
              ระบบอยู่ระหว่างเตรียมนำเข้ารายการแข่งขันชุดใหม่ สามารถดูรายละเอียดโครงสร้างหมวดหมู่หรือตั้งค่ารายการได้ที่เมนูจัดการ
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setCurrentPath('/competitions')}
                className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-sm transition-colors cursor-pointer"
              >
                หน้ารายการแข่งขันทั้งหมด
              </button>
              {(roleMeta?.tier ?? 0) >= 3 && (
                <button
                  type="button"
                  onClick={() => setCurrentPath('/district?tab=competitions')}
                  className="px-5 py-2 rounded-full bg-white hover:bg-slate-50 text-blue-700 border border-blue-200 text-xs sm:text-sm font-bold font-prompt transition-colors cursor-pointer"
                >
                  จัดการรายการแข่งขัน
                </button>
              )}
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {groups.map((group, idx) => {
            const meta = getCategoryMeta(group);
            const style = getCategoryCardStyle(group);
            const Icon = meta.icon || Layers;
            const compCount = enabledCompetitions.filter(c => c.group === group).length;
            return (
              <div
                key={group}
                onClick={() => setCurrentPath(`/competitions?group=${encodeURIComponent(group)}`)}
                className={`group relative overflow-hidden rounded-4xl p-5 pb-8 bg-white border ${style.border} ${style.cardShadow} hover:-translate-y-1 transition-all duration-200 cursor-pointer flex items-start gap-3.5`}
              >
                <div
                  className={`relative z-10 w-12 h-12 rounded-full bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-md ${style.iconShadow} group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-5 h-5" strokeWidth={2} />
                </div>

                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`text-[15px] font-extrabold text-slate-900 font-prompt leading-snug ${style.titleHover} transition-colors line-clamp-1`}>
                      {meta.labelShort || group}
                    </h3>
                    <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border shrink-0 font-mono ${style.pill}`}>
                      {compCount}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 font-medium font-sarabun line-clamp-2 mt-1 leading-relaxed">
                    {meta.description}
                  </p>
                </div>

                <PastelCardWave color={style.waveColor} opacity={0.82} heightClass="h-9" variant={idx % 4} />
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* RECENT WINNERS SECTION */}
      {/* ========================================================= */}
      {results.length > 0 && (isResultsOpen || canTogglePublicCards) && (
        <section className="glass-panel p-6 sm:p-7 rounded-3xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/25">
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-800 font-prompt">ผลการแข่งขันล่าสุด</h3>
                <p className="text-sm text-slate-500 font-sarabun">อัปเดตผลรางวัลและคะแนนแบบเรียลไทม์</p>
              </div>
            </div>
            <button
              onClick={() => setCurrentPath('/results')}
              className="text-sm text-blue-600 font-bold hover:underline flex items-center gap-1 cursor-pointer font-prompt"
            >
              <span>ประกาศผลทั้งหมด</span>
              <ChevronRight className="w-4.5 h-4.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {results.slice(0, 4).map((res) => (
              <div key={res.id} className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between gap-3 shadow-xs">
                <div className="truncate space-y-0.5">
                  <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100 mb-1">
                    {res.competitionName}
                  </span>
                  <p className="text-sm font-bold text-slate-800 truncate font-prompt">{res.studentName}</p>
                  <p className="text-xs text-slate-500 truncate font-sarabun">{res.schoolName} ({res.network})</p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                    res.awardLevel === 'เหรียญทอง'
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : res.awardLevel === 'เหรียญเงิน'
                      ? 'bg-slate-100 text-slate-700 border border-slate-300'
                      : 'bg-orange-100 text-orange-800 border border-orange-300'
                  }`}>
                    {res.awardLevel} ({res.score} คะแนน)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ========================================================= */}
      {/* COMMITTEE & ADMIN AVATARS ROW (Shown only when real data exists) */}
      {/* ========================================================= */}
      {committeeAdmins.length > 0 && (
      <section className="pt-4 pb-2 space-y-5">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold mb-1">
            <Users className="w-4 h-4 text-blue-600" />
            <span className="font-prompt">ศูนย์ประสานงานและการจัดการ</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold font-prompt text-slate-800">
            คณะผู้ดูแลระบบการแข่งขัน
          </h3>
          <div className="w-14 h-1 bg-gradient-to-r from-blue-600 to-sky-500 rounded-full mx-auto mt-2" />
        </div>

        <div className="flex items-center justify-center flex-wrap gap-3 sm:gap-4 px-4">
          {committeeAdmins.slice(0, 8).map((admin, idx) => (
            <div 
              key={admin.id || idx}
              onClick={() => setCurrentPath('/committees')}
              className="group relative cursor-pointer"
              title={`${admin.name} (${admin.position})`}
            >
              <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-full border-2 border-white shadow-md bg-gradient-to-tr from-blue-500 to-cyan-400 text-white flex items-center justify-center overflow-hidden transform group-hover:scale-110 transition-all duration-200 ring-2 ring-blue-100 group-hover:ring-blue-500">
                {admin.avatar ? (
                  <img src={admin.avatar} alt={admin.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="font-bold text-xs sm:text-sm font-prompt">{admin.name ? admin.name.substring(0, 2) : 'คณะ'}</span>
                )}
              </div>
              
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 hidden group-hover:block bg-slate-900 text-white text-[11px] font-medium py-1.5 px-3 rounded-xl whitespace-nowrap shadow-2xl z-30 pointer-events-none">
                <p className="font-bold font-prompt text-white">{admin.name}</p>
                <p className="text-[10px] text-cyan-300">{admin.position}</p>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setCurrentPath('/committees')}
            className="px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 border-2 border-white shadow-md transition-all hover:scale-105 cursor-pointer font-prompt"
            title="ดูคณะกรรมการทั้งหมด"
          >
            <span>ดูทั้งหมด</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
      )}

      {/* ========================================================= */}
      {/* QUICK USER MANUAL MODAL (คู่มือการใช้งาน) */}
      {/* ========================================================= */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto shadow-2xl border border-blue-100 space-y-5 animate-in zoom-in-95 font-trirong">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5 text-blue-600">
                <BookOpen className="w-6 h-6" />
                <h3 className="font-bold text-lg font-prompt text-slate-900">คู่มือการใช้งานระบบ</h3>
              </div>
              <button 
                onClick={() => setIsManualModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1 text-sm font-sarabun text-slate-700">
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/60">
                <h4 className="font-bold font-prompt text-blue-900 mb-1">ขั้นตอนที่ ๑: ลงทะเบียนเข้าสู่ระบบ</h4>
                <p className="text-xs text-slate-600">ตัวแทนโรงเรียนใช้ชื่อผู้ใช้และรหัสผ่านที่ได้รับเพื่อลงทะเบียนนักเรียนและครูผู้ฝึกสอนในรายการแข่งขัน</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/60">
                <h4 className="font-bold font-prompt text-emerald-900 mb-1">ขั้นตอนที่ ๒: ตรวจสอบรายชื่อและพิมพ์บัตรประจำตัว</h4>
                <p className="text-xs text-slate-600">ตรวจสอบความถูกต้องของชื่อ-สกุล และรายการแข่งขัน พร้อมพิมพ์บัตรประจำตัวผู้เข้าแข่งขัน</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/60">
                <h4 className="font-bold font-prompt text-sky-900 mb-1">ขั้นตอนที่ ๓: ตรวจสอบผลและดาวน์โหลดเกียรติบัตร</h4>
                <p className="text-xs text-slate-600">เมื่อการแข่งขันเสร็จสิ้น สามารถค้นหาและดาวน์โหลดเกียรติบัตรอิเล็กทรอนิกส์พร้อม QR Code ตรวจสอบความถูกต้องได้ทันที</p>
              </div>
            </div>

            <button
              onClick={() => setIsManualModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold font-prompt text-sm hover:bg-blue-700 transition-colors cursor-pointer"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default Landing;
