import React, { useMemo, useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth, ROLES, getDefaultLanding } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getEffectiveServiceFlag } from '../utils/scheduleUtils';
import {
  buildNetworkDirectoryData,
  buildNetworkHubLinks,
  getNetworkTheme,
  isUserLockedToOwnNetwork,
  canUserAccessNetworkHub,
  getVisibleDirectoryCards,
} from '../utils/networkHubUtils';
import aboutHeroBg from '../assets/about-hero-bg.webp';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  ClipboardCheck,
  Clock,
  Download,
  Lock,
  LogIn,
  MapPin,
  Megaphone,
  School,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

const NetworkHub = ({ setCurrentPath, currentPath = '' }) => {
  const {
    networkGroups,
    schools,
    networkSchedules,
    systemLocks,
    networkRegistrations,
  } = useCompetition();
  const { user, roleMeta, isScorer, canRegisterSchool } = useAuth();
  const { alertDialog } = useToast();

  const [schoolSearch, setSchoolSearch] = useState('');

  const selectedNetworkParam = useMemo(() => {
    const qs = currentPath?.includes('?')
      ? currentPath.split('?')[1]
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
    return (new URLSearchParams(qs).get('network') || '').trim();
  }, [currentPath]);

  const allCards = useMemo(
    () =>
      buildNetworkDirectoryData({
        networkGroups,
        schools,
        networkSchedules,
        systemLocks,
        networkRegistrations,
      }),
    [networkGroups, schools, networkSchedules, systemLocks, networkRegistrations]
  );

  const card = useMemo(
    () => allCards.find((c) => c.netName === selectedNetworkParam) || null,
    [allCards, selectedNetworkParam]
  );

  const userTier = roleMeta?.tier ?? 0;
  const userNetworkName = useMemo(() => {
    if (!user) return '';
    if (user.network) return user.network;
    if (!user.schoolId && !user.schoolName) return '';
    const matched = (schools || []).find(
      (s) =>
        (user.schoolId && s.id === user.schoolId) ||
        (user.schoolName && s.name === user.schoolName)
    );
    return matched?.network || '';
  }, [user, schools]);

  const isNetworkLockedUser = isUserLockedToOwnNetwork({
    user,
    roleTier: userTier,
    userNetworkName,
  });

  const isBlockedOtherNetwork =
    isNetworkLockedUser &&
    Boolean(selectedNetworkParam) &&
    !canUserAccessNetworkHub({
      user,
      roleTier: userTier,
      targetNetwork: selectedNetworkParam,
      userNetworkName,
    });

  const visibleFallbackCards = useMemo(
    () =>
      getVisibleDirectoryCards({
        cards: allCards,
        user,
        roleTier: userTier,
        userNetworkName,
      }),
    [allCards, user, userTier, userNetworkName]
  );

  useEffect(() => {
    if (isNetworkLockedUser && !selectedNetworkParam && userNetworkName) {
      setCurrentPath(buildNetworkHubLinks(userNetworkName).hub);
    }
  }, [isNetworkLockedUser, selectedNetworkParam, userNetworkName, setCurrentPath]);

  const filteredSchools = useMemo(() => {
    const list = card?.schoolsList || [];
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.id || '').toLowerCase().includes(q) ||
        String(s.district || '').toLowerCase().includes(q)
    );
  }, [card, schoolSearch]);

  // Strict Access Denied guard for locked users attempting to view another network via URL
  if (isBlockedOtherNetwork) {
    return (
      <div className="w-full py-10 px-2 flex items-center justify-center font-trirong">
        <section className="w-full max-w-xl rounded-4xl bg-white/80 backdrop-blur-xl border border-rose-200/90 ring-1 ring-inset ring-white/70 shadow-[0_20px_50px_-16px_rgba(225,29,72,0.2)] p-7 sm:p-9 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-lg shadow-rose-500/25 flex items-center justify-center">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900">
              ไม่อนุญาตให้เข้าดูข้อมูลกลุ่มเครือข่ายอื่น
            </h1>
            <p className="text-sm text-slate-600 font-sarabun leading-relaxed">
              บัญชีของท่านสังกัดกลุ่มเครือข่าย{' '}
              <strong className="text-slate-900 font-prompt">"{userNetworkName}"</strong>{' '}
              ระบบจำกัดสิทธิ์การเข้าถึงเฉพาะเครือข่ายในสังกัดเท่านั้นเพื่อความปลอดภัยของข้อมูล
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setCurrentPath(buildNetworkHubLinks(userNetworkName).hub)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>ไปหน้าเครือข่ายของฉัน ({userNetworkName})</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath(getDefaultLanding(user))}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>ไปพื้นที่ทำงานของฉัน</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // Fallback directory when ?network= is missing or not found
  if (!card) {
    return (
      <div className="w-full py-4 px-1 sm:px-2 space-y-6 font-trirong">
        <section className="rounded-4xl bg-white/70 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_16px_44px_-14px_rgba(15,44,103,0.16)] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-800">
                เลือกกลุ่มเครือข่าย
              </h1>
              <p className="text-sm text-slate-600 font-sarabun">
                {selectedNetworkParam
                  ? `ไม่พบข้อมูลกลุ่มเครือข่าย "${selectedNetworkParam}" กรุณาเลือกจากรายการด้านล่าง`
                  : 'กรุณาเลือกกลุ่มเครือข่ายที่ต้องการเข้าสู่ศูนย์ข้อมูลและบริการ'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentPath('/')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/90 hover:bg-blue-50 text-slate-700 border border-slate-200/90 text-xs sm:text-sm font-bold font-prompt shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้าแรก</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {visibleFallbackCards.map((c) => (
              <button
                key={c.netName}
                type="button"
                onClick={() => setCurrentPath(buildNetworkHubLinks(c.netName).hub)}
                className={`text-left rounded-4xl p-4 backdrop-blur-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  c.isActive
                    ? 'bg-white/80 hover:bg-white border-emerald-300 shadow-sm hover:-translate-y-0.5'
                    : 'bg-white/50 hover:bg-white/75 border-white/80 opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl font-extrabold font-prompt text-sm flex items-center justify-center shrink-0 ${
                      c.isActive
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs'
                        : 'bg-slate-200/90 text-slate-500'
                    }`}
                  >
                    {c.numberBadge || <Building2 className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10.5px] font-bold font-prompt text-slate-400">
                      เครือข่ายที่ {c.numberBadge || '-'}
                    </span>
                    <span className="block text-sm font-extrabold font-prompt text-slate-800 leading-snug break-words">
                      {c.displayName}
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const {
    netName,
    numberBadge,
    displayName,
    status,
    stageId,
    isActive,
    schoolCount,
    teamCount,
    schoolsList,
  } = card;

  const links = buildNetworkHubLinks(netName);
  const netTheme = getNetworkTheme(netName);
  const isMyNetwork = Boolean(user) && userNetworkName === netName;
  const canOpenWorkspace = userTier >= 3 || (userTier === 2 && isMyNetwork);
  const isSchoolInThisNet = userTier === 1 && canRegisterSchool && isMyNetwork;

  const isResultsOpen = getEffectiveServiceFlag(
    'network',
    netName,
    'allowViewResults',
    systemLocks,
    networkSchedules
  );
  const isCertOpen = getEffectiveServiceFlag(
    'network',
    netName,
    'allowDownloadCertificates',
    systemLocks,
    networkSchedules
  );
  const isPrivilegedViewer = userTier >= 2 || Boolean(isScorer);

  const dateDisplay = status.competitionDateText || 'รอเครือข่ายกำหนดวันแข่งขัน';
  const timeDisplay = status.competitionTimeText || (isActive ? '๐๘.๓๐ – ๑๖.๓๐ น.' : 'รอระบุเวลา');
  const venueDisplay = status.venueName || (isActive ? 'สนามแข่งประจำกลุ่มเครือข่าย' : 'รอระบุสนามแข่ง');

  return (
    <div className="w-full py-2 sm:py-4 px-1 sm:px-2 space-y-6 font-trirong">
      {/* ========================================================= */}
      {/* HERO: NETWORK HUB BANNER (MATCHING ABOUT PAGE ARTWORK)    */}
      {/* ========================================================= */}
      <section className="relative overflow-hidden rounded-4xl text-white border border-sky-200/80 shadow-[0_20px_50px_-15px_rgba(2,132,199,0.34)] px-6 py-7 sm:px-10 sm:py-9 transition-all">
        {/* Full-bleed custom Thai orchid & gold wave background artwork */}
        <img
          src={aboutHeroBg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-bottom select-none"
        />
        {/* Subtle left-side readability scrim behind white title text */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B5ED7]/34 via-[#0284C7]/14 to-transparent" />

        {/* Main Identity + Glossy White Back Button */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 min-w-0">
            {/* Circular gold-bezel emblem matching About page */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-[3.5px] bg-gradient-to-br from-[#FDE68A] via-[#D97706] to-[#FEF08A] shadow-[0_8px_24px_rgba(15,44,103,0.32)] shrink-0">
              <div className={`w-full h-full rounded-full bg-white ring-1 ring-white/80 flex items-center justify-center ${netTheme.emblemText} font-black text-3xl sm:text-4xl`}>
                {numberBadge || <Building2 className="w-9 h-9" />}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0A58CA]/65 backdrop-blur-sm border border-white/65 text-xs sm:text-sm font-bold text-white shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span className="h-3.5 w-px bg-white/45" aria-hidden="true" />
                  <span>กลุ่มเครือข่ายที่ {numberBadge || '-'}</span>
                </span>

                {isActive ? (
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 ${netTheme.accentText} text-xs font-extrabold shadow-xs`}>
                    <span className="relative flex h-2 w-2 shrink-0">
                      {(stageId === 'competing' || stageId === 'registering') && (
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${status.stageMeta.dotClass}`} />
                      )}
                      <span className={`relative inline-flex rounded-full h-2 w-2 ${status.stageMeta.dotClass}`} />
                    </span>
                    <span>{status.stageMeta.label}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A4DA2]/55 backdrop-blur-sm border border-white/50 text-white text-xs font-bold shadow-xs">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>ยังไม่เปิดดำเนินการ</span>
                  </span>
                )}

                {isMyNetwork && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-300 text-slate-900 text-xs font-extrabold shadow-xs">
                    <span>เครือข่ายสังกัดของท่าน</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug text-white drop-shadow-[0_2px_8px_rgba(12,74,110,0.45)] break-words">
                {displayName}
              </h1>
              <div className="my-2 h-[1.5px] w-full max-w-xl bg-gradient-to-r from-white/80 via-white/45 to-transparent rounded-full" />
              <p className="text-xs sm:text-sm lg:text-base font-semibold text-white/95 drop-shadow-[0_1px_4px_rgba(12,74,110,0.35)]">
                ศูนย์ข้อมูลและบริการการแข่งขันระดับกลุ่มเครือข่าย • สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentPath('/')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/95 hover:bg-white text-[#0369A1] hover:text-[#075985] border-2 border-[#38BDF8]/80 ring-2 ring-white/50 shadow-[0_8px_22px_rgba(3,105,161,0.28)] hover:-translate-y-0.5 text-xs sm:text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isNetworkLockedUser ? 'กลับหน้าหลัก' : 'เลือกกลุ่มเครือข่ายอื่น'}</span>
            </button>
          </div>
        </div>

        {/* Compact Meta Pills */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A4DA2]/48 backdrop-blur-md border border-white/45 text-white shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-amber-200 shrink-0" />
            <span>{dateDisplay}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A4DA2]/48 backdrop-blur-md border border-white/45 text-white shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-sky-200 shrink-0" />
            <span>{timeDisplay}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A4DA2]/48 backdrop-blur-md border border-white/45 text-white shadow-2xs max-w-full">
            <MapPin className="w-3.5 h-3.5 text-rose-200 shrink-0" />
            <span className="truncate">{venueDisplay}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A4DA2]/58 backdrop-blur-md border border-white/55 text-white font-bold shadow-2xs">
            <School className="w-3.5 h-3.5 shrink-0" />
            <span>{schoolCount} โรงเรียน</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A4DA2]/58 backdrop-blur-md border border-white/55 text-white font-bold shadow-2xs">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>{teamCount} ทีมสมัคร</span>
          </span>
        </div>

        {/* Network Announcement Banner */}
        {status.networkAnnouncement && (
          <div className="relative z-10 mt-4 px-4 py-2.5 rounded-2xl bg-amber-300/95 text-slate-900 border border-amber-200 flex items-start gap-2.5 text-xs sm:text-sm shadow-xs">
            <Megaphone className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold mr-1.5">ประกาศประจำเครือข่าย:</span>
              <span>{status.networkAnnouncement}</span>
            </div>
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* SECTION 1: ROLE LOGIN / WORKSPACE FOR THIS NETWORK        */}
      {/* ========================================================= */}
      <section className="rounded-4xl bg-white/65 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_14px_38px_-14px_rgba(15,44,103,0.14)] p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-800">
              {user ? 'พื้นที่ทำงานของท่านสำหรับเครือข่ายนี้' : 'เข้าสู่ระบบสำหรับโรงเรียน / เจ้าหน้าที่'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-sarabun">
              {user
                ? `เข้าสู่ระบบในนาม ${user.displayName || user.email} (${roleMeta?.label || 'ผู้ใช้งาน'})`
                : `เลือกบทบาทของคุณเพื่อเข้าสู่ระบบประจำกลุ่มเครือข่าย ${displayName}`}
            </p>
          </div>
          {!isActive && !user && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold font-prompt self-start sm:self-center">
              <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>แอดมินเครือข่ายสามารถล็อกอินเพื่อเปิดระบบได้</span>
            </span>
          )}
        </div>

        {user ? (
          <div className="flex flex-wrap items-center gap-3">
            {canOpenWorkspace && (
              <button
                type="button"
                onClick={() => setCurrentPath(links.networkWorkspace)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md shadow-emerald-500/25 transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>เข้าศูนย์จัดการเครือข่าย {displayName}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {isSchoolInThisNet && (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentPath('/school-dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md shadow-blue-500/25 transition-all cursor-pointer"
                >
                  <School className="w-4 h-4" />
                  <span>แดชบอร์ดโรงเรียนของฉัน</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPath('/register')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ลงทะเบียนแข่งขัน</span>
                </button>
              </>
            )}

            {isScorer && (
              <button
                type="button"
                onClick={() => setCurrentPath('/my-tasks')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md shadow-purple-500/20 transition-all cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>ไปหน้ากรอกคะแนนของฉัน</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {!canOpenWorkspace && !isSchoolInThisNet && !isScorer && (
              <button
                type="button"
                onClick={() =>
                  setCurrentPath(
                    userTier === 1 && canRegisterSchool ? '/school-dashboard' : '/participants'
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>ไปยังหน้าหลักบัญชีของฉัน</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
            {[
              {
                title: 'แอดมินโรงเรียน',
                btnLabel: `เข้าสู่ระบบแอดมินโรงเรียน • ${displayName}`,
                desc: `เลือกโรงเรียนในเครือข่าย${displayName}เพื่อส่งรายชื่อ แก้ไข และพิมพ์บัตรประจำตัว`,
                icon: School,
                color: 'from-blue-500 to-indigo-600 shadow-blue-500/20',
                btnClass: 'bg-blue-600 hover:bg-blue-700 text-white',
                borderHover: 'hover:border-blue-300',
                requiresOpenNetwork: true,
                path: links.loginSchool,
              },
              {
                title: 'แอดมินกลุ่มเครือข่าย',
                btnLabel: isActive
                  ? `เข้าสู่ระบบแอดมินเครือข่าย • ${displayName}`
                  : `แอดมินเครือข่ายเข้าเปิดระบบ • ${displayName}`,
                desc: `เปิด–ปิดการแข่งขัน อนุมัติผู้สมัคร จัดการคะแนน และโอนตัวแทนเครือข่าย${displayName}`,
                icon: Building2,
                color: 'from-indigo-500 to-purple-600 shadow-indigo-500/20',
                btnClass: 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white',
                borderHover: 'hover:border-indigo-300',
                requiresOpenNetwork: false,
                path: links.loginNetwork,
              },
              {
                title: 'เจ้าหน้าที่กรอกคะแนน',
                btnLabel: `เข้าสู่ระบบกรอกคะแนน • ${displayName}`,
                desc: `เข้าสู่ระบบเพื่อบันทึกคะแนนในรายการที่ได้รับมอบหมายของเครือข่าย${displayName}`,
                icon: ClipboardCheck,
                color: 'from-purple-500 to-fuchsia-600 shadow-purple-500/20',
                btnClass: 'bg-purple-600 hover:bg-purple-700 text-white',
                borderHover: 'hover:border-purple-300',
                requiresOpenNetwork: true,
                path: links.loginScorer,
              },
            ].map((role) => {
              const Icon = role.icon;
              const isLockedRole = !isActive && role.requiresOpenNetwork;
              return (
                <button
                  key={role.title}
                  type="button"
                  onClick={() => {
                    if (isLockedRole) {
                      alertDialog({
                        title: `กลุ่มเครือข่าย ${displayName} ยังไม่เปิดการแข่งขัน`,
                        message: `ขณะนี้กลุ่มเครือข่าย ${netName} อยู่ในสถานะ "รอเปิด" ยังไม่สามารถเข้าสู่ระบบในฐานะ${role.title}ได้ กรุณารอแอดมินกลุ่มเครือข่ายเปิดการแข่งขันก่อน`,
                        confirmText: 'รับทราบ',
                        variant: 'warning',
                      });
                      return;
                    }
                    setCurrentPath(role.path);
                  }}
                  className={`group text-left rounded-3xl backdrop-blur-md border p-4 sm:p-5 transition-all flex flex-col justify-between gap-4 cursor-pointer ${
                    isLockedRole
                      ? 'bg-slate-50/70 border-slate-200/80 opacity-75 hover:opacity-90'
                      : `bg-white/75 hover:bg-white/95 border-white/90 ${role.borderHover} shadow-sm hover:shadow-lg hover:-translate-y-0.5`
                  }`}
                >
                  <div className="space-y-2.5">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform ${
                        isLockedRole
                          ? 'bg-slate-200/90 text-slate-500'
                          : `bg-gradient-to-br ${role.color} text-white shadow-md group-hover:scale-105`
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className={`text-base font-extrabold font-prompt ${isLockedRole ? 'text-slate-600' : 'text-slate-800'}`}>
                        {role.title}
                      </h3>
                      <p className="text-xs text-slate-600 font-sarabun leading-relaxed mt-0.5">
                        {role.desc}
                      </p>
                    </div>
                  </div>
                  {isLockedRole ? (
                    <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold font-prompt bg-slate-200/80 text-slate-500">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>ยังไม่เปิดดำเนินการ</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center justify-between gap-2 px-4 py-2 rounded-full text-xs font-bold font-prompt ${role.btnClass} shadow-xs transition-colors`}
                    >
                      <span className="truncate">{role.btnLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* SECTION 2: PUBLIC SERVICES SCOPED TO THIS NETWORK         */}
      {/* ========================================================= */}
      <section className="space-y-3.5">
        <div className="px-1">
          <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-800">
            ข้อมูลและบริการสาธารณะ • {displayName}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 font-sarabun">
            ระบบจะกรองข้อมูลเฉพาะกลุ่มเครือข่ายนี้ให้อัตโนมัติ ไม่ปะปนกับเครือข่ายอื่น
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'ตรวจสอบรายชื่อผู้สมัคร',
              desc: 'ดูรายชื่อนักเรียน ครู และโรงเรียนที่ส่งสมัครในเครือข่ายนี้',
              icon: Users,
              iconBg: 'from-orange-400 to-amber-500 text-white shadow-orange-500/20',
              badge: `${teamCount} ทีม`,
              badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
              path: links.participants,
            },
            {
              title: 'ตารางและสถานที่แข่งขัน',
              desc: 'ตรวจสอบวัน เวลา และห้องแข่งขันของรายการในเครือข่ายนี้',
              icon: Calendar,
              iconBg: 'from-sky-500 to-blue-600 text-white shadow-sky-500/20',
              badge: isActive ? 'ดูตารางแข่ง' : 'รอประกาศ',
              badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
              path: links.schedule,
            },
            {
              title: 'ผลการแข่งขัน',
              desc: 'ตรวจสอบคะแนน เหรียญรางวัล และอันดับของเครือข่ายนี้',
              icon: Trophy,
              iconBg: 'from-purple-500 to-indigo-600 text-white shadow-purple-500/20',
              badge: isResultsOpen ? 'เปิดดูผลแล้ว' : isPrivilegedViewer ? 'แอดมินดูได้' : 'รอประกาศผล',
              badgeClass: isResultsOpen
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200',
              locked: !isResultsOpen && !isPrivilegedViewer,
              path: links.results,
            },
            {
              title: 'ดาวน์โหลดเกียรติบัตร',
              desc: 'ค้นหาและดาวน์โหลดเกียรติบัตรของนักเรียน ครู และกรรมการ',
              icon: Download,
              iconBg: 'from-cyan-500 to-blue-600 text-white shadow-cyan-500/20',
              badge: isCertOpen ? 'เปิดดาวน์โหลดแล้ว' : isPrivilegedViewer ? 'แอดมินดูได้' : 'รอเปิดระบบ',
              badgeClass: isCertOpen
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200',
              locked: !isCertOpen && !isPrivilegedViewer,
              path: links.download,
            },
            {
              title: 'กรรมการตัดสิน / รับสมัคร',
              desc: 'ดูรายชื่อกรรมการตัดสินหรือยื่นสมัครกรรมการในเครือข่ายนี้',
              icon: UserCheck,
              iconBg: 'from-emerald-500 to-teal-600 text-white shadow-emerald-500/20',
              badge: 'เปิดรับสมัคร',
              badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
              path: links.committees,
              secondaryAction: {
                label: 'สมัครกรรมการ',
                path: links.applyCommittee,
              },
            },
            {
              title: 'รายการแข่งขัน & เกณฑ์ทั้งหมด',
              desc: 'ดูเกณฑ์การแข่งขัน จำนวนนักเรียน–ครู และรายละเอียดทุกรายการ',
              icon: Sparkles,
              iconBg: 'from-pink-500 to-rose-500 text-white shadow-pink-500/20',
              badge: 'ข้อมูลกลาง',
              badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
              path: links.competitions,
            },
          ].map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
                role="button"
                tabIndex={0}
                onClick={() => setCurrentPath(svc.path)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setCurrentPath(svc.path);
                  }
                }}
                className="group rounded-4xl bg-white/65 hover:bg-white/88 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_12px_32px_-12px_rgba(15,44,103,0.12)] hover:shadow-[0_18px_40px_-12px_rgba(15,44,103,0.18)] hover:-translate-y-0.5 transition-all p-5 flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${svc.iconBg} shadow-md flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold font-prompt border ${svc.badgeClass}`}
                    >
                      {svc.locked && <Lock className="w-2.5 h-2.5" />}
                      <span>{svc.badge}</span>
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold font-prompt text-slate-800 group-hover:text-blue-700 transition-colors">
                      {svc.title}
                    </h3>
                    <p className="text-xs text-slate-600 font-sarabun leading-relaxed mt-0.5">
                      {svc.desc}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/70 flex items-center justify-between gap-2 text-xs font-bold font-prompt">
                  <span className="inline-flex items-center gap-1 text-blue-700 group-hover:underline">
                    <span>เปิดดู</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  {svc.secondaryAction && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentPath(svc.secondaryAction.path);
                      }}
                      className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold font-prompt shadow-2xs transition-colors cursor-pointer"
                    >
                      {svc.secondaryAction.label}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECTION 3: SCHOOLS IN THIS NETWORK                        */}
      {/* ========================================================= */}
      <section className="rounded-4xl bg-white/65 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_14px_38px_-14px_rgba(15,44,103,0.14)] p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold font-prompt text-slate-800">
                รายชื่อโรงเรียนในสังกัด ({schoolsList.length} โรงเรียน)
              </h2>
              <p className="text-xs text-slate-600 font-sarabun">
                ตรวจสอบให้แน่ใจว่าโรงเรียนของท่านอยู่ในกลุ่มเครือข่าย {netName}
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={schoolSearch}
              onChange={(e) => setSchoolSearch(e.target.value)}
              placeholder="ค้นหาชื่อโรงเรียน / รหัส..."
              className="w-full pl-9 pr-8 py-2 rounded-full bg-white/90 border border-slate-200/90 text-xs sm:text-sm font-sarabun text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            {schoolSearch && (
              <button
                type="button"
                onClick={() => setSchoolSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {filteredSchools.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/50 py-6 text-center text-sm text-slate-500 font-sarabun">
            ไม่พบโรงเรียนที่ตรงกับ "{schoolSearch}" ในเครือข่ายนี้
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredSchools.map((s) => {
              const isOwnSchool =
                user &&
                ((user.schoolId && s.id && String(user.schoolId) === String(s.id)) ||
                  (user.schoolName && s.name && String(user.schoolName) === String(s.name)));
              return (
                <div
                  key={s.id || s.name}
                  className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 text-xs sm:text-[13px] ${
                    isOwnSchool
                      ? 'bg-emerald-50/90 border-emerald-300 text-emerald-900 font-bold'
                      : 'bg-white/80 border-white/90 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-prompt font-bold truncate">{s.name}</p>
                    <p className="text-[11px] text-slate-500 font-sarabun truncate">
                      {s.id ? `รหัส ${s.id}` : ''}
                      {s.id && s.district ? ' • ' : ''}
                      {s.district ? `อ.${s.district}` : ''}
                    </p>
                  </div>
                  {isOwnSchool && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold font-prompt shrink-0">
                      โรงเรียนฉัน
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default NetworkHub;
