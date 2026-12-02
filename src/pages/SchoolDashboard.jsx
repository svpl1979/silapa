import React, { useMemo, useState, useEffect } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { getNetworkScheduleStatus, NETWORK_STAGE_OPTIONS } from '../utils/scheduleUtils';
import { normalizeEntryMembers } from '../utils/memberUtils';
import {
  School, Building2, Trophy, Users, Camera, Calendar, MapPin, Megaphone,
  UserPlus, ClipboardCheck, Award, FileEdit, ArrowRight, CheckCircle2,
  Clock, Lock, Printer, Sparkles, Layers
} from 'lucide-react';

const SchoolDashboard = ({ setCurrentPath }) => {
  const { user, effectiveRoles, roleMeta, canRegisterSchool, canScoreTasks, canSelfBindGmail, linkMyGmail } = useAuth();
  const { addToast } = useToast();
  const [isBindingGmail, setIsBindingGmail] = useState(false);
  const {
    schools,
    networkRegistrations,
    participants,
    networkResults,
    results,
    networkSchedules,
    systemLocks,
    settings,
    isCompetitionPublished,
  } = useCompetition();

  // Resolve school profile & guaranteed network affiliation
  const schoolProfile = useMemo(() => {
    const matched = (schools || []).find(
      (s) =>
        (user?.schoolId && s.id === user.schoolId) ||
        (user?.code && s.code === user.code) ||
        (user?.schoolName && s.name === user.schoolName)
    );
    return {
      schoolId: user?.schoolId || matched?.id || user?.code || '',
      schoolName: user?.schoolName || matched?.name || user?.displayName || 'โรงเรียนในสังกัด สพป.ยโสธร เขต 1',
      networkName: user?.network || matched?.network || '',
      district: user?.district || matched?.district || '',
      size: user?.size || matched?.size || '',
    };
  }, [user, schools]);

  const matchesMySchool = (row) => {
    if (!row) return false;
    if (schoolProfile.schoolId && row.schoolId && row.schoolId === schoolProfile.schoolId) {
      return true;
    }
    if (schoolProfile.schoolName && row.schoolName === schoolProfile.schoolName) {
      return true;
    }
    return false;
  };

  const myNetworkRegs = useMemo(
    () => (networkRegistrations || []).filter(matchesMySchool),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [networkRegistrations, schoolProfile.schoolId, schoolProfile.schoolName]
  );

  const myDistrictEntries = useMemo(
    () => (participants || []).filter((p) => matchesMySchool(p) && p.status === 'approved'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [participants, schoolProfile.schoolId, schoolProfile.schoolName]
  );

  const myPendingDistrictEntries = useMemo(
    () => (participants || []).filter((p) => matchesMySchool(p) && p.status === 'pending'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [participants, schoolProfile.schoolId, schoolProfile.schoolName]
  );

  const myPendingDistrictCount = myPendingDistrictEntries.length;

  const mySelectedNetworkReps = useMemo(() => {
    const existingParticipantList = [...myDistrictEntries, ...myPendingDistrictEntries];
    return (networkResults || [])
      .filter((r) => {
        if (!matchesMySchool(r)) return false;
        if (!r.isSelectedForDistrict && !r.isTransferredToDistrict) return false;
        const net = r.network || schoolProfile.networkName || '';
        if (!isCompetitionPublished('network', r.competitionId, net)) return false;
        const alreadyInDistrict = existingParticipantList.some(
          (p) =>
            (r.id && (p.sourceNetworkResultId === r.id || p.sourceNetworkResultId === r.sourceResultId)) ||
            (r.networkRegId && p.sourceNetworkRegId === r.networkRegId) ||
            (p.competitionId && r.competitionId && p.competitionId === r.competitionId)
        );
        return !alreadyInDistrict;
      })
      .map((r) => {
        const reg = myNetworkRegs.find(
          (rg) => rg.id === r.networkRegId || rg.competitionId === r.competitionId
        );
        return {
          ...(reg || {}),
          ...r,
          id: `rep-${r.id}`,
          group: reg?.group || '',
          students: reg?.students || [],
          teachers: reg?.teachers || [],
          _repStage: 'selected',
          _netResult: r,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    networkResults,
    myNetworkRegs,
    myDistrictEntries,
    myPendingDistrictEntries,
    schoolProfile.schoolId,
    schoolProfile.schoolName,
    schoolProfile.networkName,
    isCompetitionPublished,
  ]);

  const myDistrictTabRows = useMemo(
    () => [
      ...myDistrictEntries.map((p) => ({ ...p, _repStage: 'approved' })),
      ...myPendingDistrictEntries.map((p) => ({ ...p, _repStage: 'pending_approval' })),
      ...mySelectedNetworkReps,
    ],
    [myDistrictEntries, myPendingDistrictEntries, mySelectedNetworkReps]
  );

  const netStatus = useMemo(
    () => getNetworkScheduleStatus(networkSchedules, schoolProfile.networkName, systemLocks),
    [networkSchedules, schoolProfile.networkName, systemLocks]
  );

  // Default preview tab: Network unless District is active with entries and network is empty
  const [tableStage, setTableStage] = useState(() =>
    systemLocks?.districtCompetitionOpen && myNetworkRegs.length === 0 ? 'district' : 'network'
  );

  useEffect(() => {
    if (!systemLocks?.districtCompetitionOpen && tableStage === 'district' && myDistrictTabRows.length === 0) {
      setTableStage('network');
    }
  }, [systemLocks?.districtCompetitionOpen, tableStage, myDistrictTabRows.length]);

  // Stats calculation (roster counts + photo completeness across active entries)
  const stats = useMemo(() => {
    const combinedEntries = myNetworkRegs.length > 0 ? myNetworkRegs : myDistrictEntries;
    let studentCount = 0;
    let teacherCount = 0;
    let withPhotoCount = 0;
    let totalPeople = 0;

    combinedEntries.forEach((entry) => {
      const { students, teachers } = normalizeEntryMembers(entry, false);
      studentCount += students.length;
      teacherCount += teachers.length;
      [...students, ...teachers].forEach((m) => {
        totalPeople += 1;
        if (m.photo) withPhotoCount += 1;
      });
    });

    const missingPhotoCount = Math.max(0, totalPeople - withPhotoCount);
    const photoPercent = totalPeople > 0 ? Math.round((withPhotoCount / totalPeople) * 100) : 0;

    // Count network awards & district awards for this school (only from published competitions)
    const isMedalAward = (r) =>
      ['gold', 'silver', 'bronze'].includes(r.medal) ||
      ['เหรียญทอง', 'เหรียญเงิน', 'เหรียญทองแดง'].includes(r.awardLevel);

    const myNetMedals = (networkResults || []).filter(
      (r) =>
        matchesMySchool(r) &&
        isCompetitionPublished('network', r.competitionId, r.network || schoolProfile.networkName || '') &&
        isMedalAward(r)
    ).length;
    const myDistMedals = (results || []).filter(
      (r) =>
        matchesMySchool(r) &&
        isCompetitionPublished('district', r.competitionId, '') &&
        isMedalAward(r)
    ).length;

    return {
      studentCount,
      teacherCount,
      totalPeople,
      withPhotoCount,
      missingPhotoCount,
      photoPercent,
      myNetMedals,
      myDistMedals,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myNetworkRegs, myDistrictEntries, networkResults, results, schoolProfile.schoolId, schoolProfile.schoolName, isCompetitionPublished]);

  const activeRows = tableStage === 'network' ? myNetworkRegs : myDistrictTabRows;
  const isScorerToo = effectiveRoles?.includes(ROLES.SCORER);

  // Build lookup of published network results by competitionName for status display
  const networkResultMap = useMemo(() => {
    const map = {};
    (networkResults || []).forEach((r) => {
      if (
        matchesMySchool(r) &&
        r.competitionName &&
        isCompetitionPublished('network', r.competitionId, r.network || schoolProfile.networkName || '')
      ) {
        map[r.competitionName] = r;
      }
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkResults, schoolProfile.schoolId, schoolProfile.schoolName, isCompetitionPublished]);

  const districtResultMap = useMemo(() => {
    const map = {};
    (results || [])
      .filter((r) => isCompetitionPublished('district', r.competitionId, ''))
      .forEach((r) => {
        if (matchesMySchool(r) && r.competitionName) {
          map[r.competitionName] = r;
        }
      });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, schoolProfile.schoolId, schoolProfile.schoolName, isCompetitionPublished]);

  const stageStepIndex = netStatus.stageMeta?.stepIndex ?? 1;
  const compDateLabel = netStatus.competitionDateText || settings?.networkDate || 'รอเครือข่ายประกาศกำหนดการ';
  const venueLabel = netStatus.venueName || 'รอเครือข่ายประกาศสนามแข่ง';

  // P14: Restrict /school-dashboard from pure Scorers, Guests, and Admins without a school affiliation
  const userTier = roleMeta?.tier ?? 0;
  const hasSchoolContext = Boolean(user?.schoolName || user?.schoolId);
  if (!user || (!canRegisterSchool && userTier < 2)) {
    return (
      <div className="max-w-lg mx-auto py-16 px-4 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-purple-50 border border-purple-200 text-purple-600 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold font-prompt text-slate-900">
          สงวนสิทธิ์เฉพาะแอดมินโรงเรียน
        </h2>
        <p className="text-sm text-slate-600 font-sarabun">
          หน้าแดชบอร์ดโรงเรียนใช้สำหรับโรงเรียนที่ส่งนักเรียนเข้าแข่งขันเท่านั้น
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          {canScoreTasks && (
            <button
              type="button"
              onClick={() => setCurrentPath('/my-tasks')}
              className="px-5 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold font-prompt cursor-pointer"
            >
              ไปหน้างานของฉัน (กรอกคะแนน)
            </button>
          )}
          <button
            type="button"
            onClick={() => setCurrentPath('/')}
            className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold font-prompt cursor-pointer"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    );
  }

  if (userTier >= 2 && !hasSchoolContext) {
    return (
      <div className="max-w-lg mx-auto py-16 px-4 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto">
          <Building2 className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold font-prompt text-slate-900">
          บัญชีผู้ดูแลระบบไม่ได้สังกัดโรงเรียนเดี่ยว
        </h2>
        <p className="text-sm text-slate-600 font-sarabun">
          กรุณาใช้งานผ่านศูนย์จัดการตามบทบาทของท่าน
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setCurrentPath(userTier === 2 ? '/network' : '/district')}
            className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt cursor-pointer"
          >
            {userTier === 2 ? 'ไปศูนย์จัดการกลุ่มเครือข่าย' : 'ไปศูนย์ปฏิบัติการระดับเขต'}
          </button>
        </div>
      </div>
    );
  }

  const workflowSteps = [
    {
      num: '๑',
      title: 'ลงทะเบียนแข่งขัน',
      detail: myNetworkRegs.length > 0 ? `ส่งแล้ว ${myNetworkRegs.length} รายการ` : 'ยังไม่ส่งรายชื่อ',
      done: myNetworkRegs.length > 0,
      active: stageStepIndex <= 1,
      actionLabel: 'ลงทะเบียนเพิ่ม',
      path: '/register',
      palette: {
        card: 'bg-gradient-to-br from-emerald-50 via-teal-50/50 to-white border-emerald-200/90 hover:border-emerald-300 shadow-[0_8px_22px_-12px_rgba(16,185,129,0.35)]',
        bar: 'from-emerald-500 via-teal-500 to-cyan-400',
        badge: 'bg-emerald-500 text-white shadow-xs shadow-emerald-500/25',
        title: 'text-emerald-950',
        icon: 'text-emerald-600',
        btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      },
    },
    {
      num: '๒',
      title: 'อัปโหลดรูปภาพครบ 100%',
      detail:
        stats.totalPeople === 0
          ? 'รอส่งรายชื่อก่อน'
          : stats.missingPhotoCount === 0
          ? `ครบทั้ง ${stats.totalPeople} คนแล้ว`
          : `ขาดอีก ${stats.missingPhotoCount} คน`,
      done: stats.totalPeople > 0 && stats.missingPhotoCount === 0,
      active: stageStepIndex === 1 || stageStepIndex === 2,
      actionLabel: 'จัดการรูปภาพ',
      path: '/school-photos',
      palette: {
        card: 'bg-gradient-to-br from-sky-50 via-blue-50/55 to-white border-sky-200/90 hover:border-sky-300 shadow-[0_8px_22px_-12px_rgba(14,165,233,0.35)]',
        bar: 'from-sky-500 via-blue-500 to-indigo-500',
        badge: 'bg-sky-500 text-white shadow-xs shadow-sky-500/25',
        title: 'text-sky-950',
        icon: 'text-sky-600',
        btn: 'bg-sky-600 hover:bg-sky-700 text-white',
      },
    },
    {
      num: '๓',
      title: 'แข่งขันระดับเครือข่าย',
      detail: compDateLabel,
      done: stageStepIndex >= 4,
      active: stageStepIndex === 2 || stageStepIndex === 3,
      actionLabel: 'ตาราง & สนามแข่ง',
      path: '/schedule',
      palette: {
        card: 'bg-gradient-to-br from-amber-50 via-orange-50/55 to-white border-amber-200/90 hover:border-amber-300 shadow-[0_8px_22px_-12px_rgba(245,158,11,0.35)]',
        bar: 'from-amber-400 via-orange-500 to-rose-400',
        badge: 'bg-amber-500 text-white shadow-xs shadow-amber-500/25',
        title: 'text-amber-950',
        icon: 'text-amber-600',
        btn: 'bg-amber-500 hover:bg-amber-600 text-white',
      },
    },
    {
      num: '๔',
      title: 'ผลรางวัล & ตัวแทนเขตฯ',
      detail:
        myDistrictEntries.length > 0
          ? `ผ่านเข้ารอบเขตฯ ${myDistrictEntries.length} ทีม`
          : 'รอผลคัดเลือกเครือข่าย',
      done: myDistrictEntries.length > 0 || stageStepIndex >= 5,
      active: stageStepIndex >= 4,
      actionLabel: 'ดูผล / เกียรติบัตร',
      path: '/results',
      palette: {
        card: 'bg-gradient-to-br from-violet-50 via-fuchsia-50/55 to-white border-violet-200/90 hover:border-violet-300 shadow-[0_8px_22px_-12px_rgba(139,92,246,0.35)]',
        bar: 'from-violet-500 via-purple-500 to-fuchsia-500',
        badge: 'bg-violet-500 text-white shadow-xs shadow-violet-500/25',
        title: 'text-violet-950',
        icon: 'text-violet-600',
        btn: 'bg-violet-600 hover:bg-violet-700 text-white',
      },
    },
  ];

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4 text-center space-y-4">
        <div className="glass-panel p-8 rounded-4xl bg-white/95 border border-slate-200 shadow-lg space-y-4">
          <School className="w-12 h-12 text-blue-600 mx-auto" />
          <h1 className="text-2xl font-extrabold font-prompt text-slate-800">
            กรุณาเข้าสู่ระบบในนามโรงเรียน
          </h1>
          <p className="text-sm text-slate-600 font-sarabun">
            เข้าสู่ระบบด้วยรหัสสถานศึกษา 10 หลัก เพื่อดูสังกัดกลุ่มเครือข่าย สถานะการรับสมัคร และทีมที่โรงเรียนส่งเข้าแข่งขัน
          </p>
          <button
            type="button"
            onClick={() => setCurrentPath('/login')}
            className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold font-prompt text-sm shadow-md cursor-pointer"
          >
            เข้าสู่ระบบแอดมินโรงเรียน
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 py-2 font-trirong">
      {/* ========================================================= */}
      {/* HERO CARD: SCHOOL IDENTITY + AFFILIATED NETWORK & LIVE STAGE */}
      {/* ========================================================= */}
      <div className="relative overflow-hidden rounded-[2rem] bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_22px_55px_-20px_rgba(2,132,199,0.28)] p-5 sm:p-7">
        <div className="absolute -top-16 -right-16 w-52 h-52 rounded-full bg-sky-200/30 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3 min-w-0">
            {/* School & Network Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-blue-600 to-sky-600 text-white text-xs font-bold font-prompt shadow-sm">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  สังกัดกลุ่มเครือข่าย: {schoolProfile.networkName || 'ยังไม่ระบุกลุ่มเครือข่าย'}
                </span>
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-prompt border shadow-2xs ${netStatus.stageMeta.badgeClass}`}
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  {(netStatus.stageMeta.id === 'registering' || netStatus.stageMeta.id === 'competing') && (
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${netStatus.stageMeta.dotClass}`} />
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${netStatus.stageMeta.dotClass}`} />
                </span>
                <span>สถานะเครือข่าย: {netStatus.stageMeta.label}</span>
              </span>

              {schoolProfile.schoolId && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-mono font-bold">
                  รหัส รร. {schoolProfile.schoolId}
                </span>
              )}
            </div>

            {/* School Name Headline */}
            <div className="flex items-center gap-3.5">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-pink-500 via-rose-500 to-orange-400 text-white shadow-md shadow-rose-500/20 flex items-center justify-center shrink-0">
                <School className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold font-prompt text-blue-600 uppercase tracking-wider">
                  แดชบอร์ดภาพรวมโรงเรียน • {schoolProfile.district || 'สพป.ยโสธร เขต 1'}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-prompt leading-tight truncate">
                  {schoolProfile.schoolName}
                </h1>
              </div>
            </div>

            {/* Schedule, Venue, Registration Window Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-sarabun">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50/90 border border-emerald-200/80 text-emerald-900 font-semibold">
                <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>วันแข่งเครือข่าย: <strong>{compDateLabel}</strong></span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50/90 border border-rose-200/80 text-rose-900 font-semibold">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>สนามแข่ง: <strong>{venueLabel}</strong></span>
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold ${
                  netStatus.registration.isOpen
                    ? 'bg-sky-50 border-sky-200 text-sky-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {netStatus.registration.isOpen ? (
                  <Clock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span>
                  รับสมัครเครือข่าย: <strong>{netStatus.registration.statusLabel}</strong>
                  {netStatus.registration.rangeText && netStatus.registration.startAt
                    ? ` (${netStatus.registration.rangeText})`
                    : ''}
                </span>
              </span>
            </div>

            {/* Network Announcement Strip */}
            {netStatus.networkAnnouncement && (
              <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-950 text-xs sm:text-sm font-sarabun flex items-start gap-2.5">
                <Megaphone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold font-prompt text-amber-800">
                    ประกาศจากกลุ่มเครือข่าย {schoolProfile.networkName}:{' '}
                  </span>
                  <span>{netStatus.networkAnnouncement}</span>
                </div>
              </div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-stretch gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentPath('/register')}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold font-prompt text-xs sm:text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>ลงทะเบียนเข้าแข่งขัน</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setCurrentPath('/participants')}
              className="px-5 py-2.5 rounded-2xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold font-prompt text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>ตรวจสอบรายชื่อ &amp; บัตรฯ</span>
            </button>

            {isScorerToo && (
              <button
                type="button"
                onClick={() => setCurrentPath('/my-tasks')}
                className="px-5 py-2.5 rounded-2xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold font-prompt text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>งานกรอกคะแนนของฉัน</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Bind-Gmail Banner (shown only when logged in without a linked Gmail yet) */}
      {!user.linkedGmail && canSelfBindGmail && (
        <div className="rounded-3xl bg-gradient-to-r from-indigo-50 via-sky-50 to-white border border-indigo-200/90 p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white border border-indigo-200 shadow-xs flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.05 3.04l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.51 0-.72-.06-1.42-.19-2.09H12z" />
                <path fill="#4285F4" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.31-2.57c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.9v2.65C4.58 19.74 8.03 22 12 22z" />
                <path fill="#FBBC05" d="M6.32 13.76A5.97 5.97 0 0 1 6 12c0-.61.11-1.2.32-1.76V7.59H2.9A9.98 9.98 0 0 0 2 12c0 1.61.39 3.13 1.07 4.41l3.25-2.65z" />
                <path fill="#34A853" d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.03 2 4.58 4.26 2.9 7.59l3.42 2.65c.8-2.4 3.04-4.18 5.68-4.18z" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold font-prompt text-slate-900">
                ยังไม่ได้ผูกบัญชี Google (Gmail)
              </p>
              <p className="text-xs text-slate-600 font-sarabun leading-relaxed">
                ผูก Gmail ตอนนี้เพื่อให้ครั้งถัดไปกดเข้าสู่ระบบด้วย Google ได้ในคลิกเดียว (ยืนยันผ่านหน้าต่าง Google อย่างปลอดภัย)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isBindingGmail}
            onClick={async () => {
              setIsBindingGmail(true);
              try {
                const res = await linkMyGmail();
                if (res.success) {
                  addToast(`ผูกบัญชี Gmail "${res.email}" เรียบร้อยแล้ว`, 'success');
                } else if (res.message) {
                  addToast(res.message, 'warning');
                }
              } finally {
                setIsBindingGmail(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-indigo-50 text-slate-900 border border-indigo-300 shadow-xs text-xs sm:text-sm font-extrabold font-prompt shrink-0 cursor-pointer transition-all disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.05 3.04l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.51 0-.72-.06-1.42-.19-2.09H12z" />
              <path fill="#4285F4" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.31-2.57c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.9v2.65C4.58 19.74 8.03 22 12 22z" />
              <path fill="#FBBC05" d="M6.32 13.76A5.97 5.97 0 0 1 6 12c0-.61.11-1.2.32-1.76V7.59H2.9A9.98 9.98 0 0 0 2 12c0 1.61.39 3.13 1.07 4.41l3.25-2.65z" />
              <path fill="#34A853" d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.03 2 4.58 4.26 2.9 7.59l3.42 2.65c.8-2.4 3.04-4.18 5.68-4.18z" />
            </svg>
            <span>{isBindingGmail ? 'กำลังเชื่อมต่อ Google...' : 'ผูก Gmail ทันที'}</span>
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4-STEP SCHOOL PROGRESS & LIVE NETWORK PIPELINE             */}
      {/* ========================================================= */}
      <div className="rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-extrabold font-prompt text-slate-800 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-500" />
            <span>ขั้นตอนดำเนินงานของโรงเรียนในกลุ่มเครือข่าย {schoolProfile.networkName}</span>
          </h2>
          <div className="flex flex-wrap items-center gap-1">
            {NETWORK_STAGE_OPTIONS.map((st, idx) => (
              <span
                key={st.id}
                className={`text-[10px] font-bold font-prompt px-2 py-0.5 rounded-full border ${
                  idx === stageStepIndex
                    ? `${st.badgeClass} ring-2 ring-blue-300`
                    : idx < stageStepIndex
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-50 text-slate-400 border-slate-200'
                }`}
              >
                {st.label}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {workflowSteps.map((step) => (
            <div
              key={step.num}
              className={`relative overflow-hidden rounded-2xl p-4 border flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5 ${step.palette.card}`}
            >
              {/* Vibrant top gradient accent strip */}
              <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${step.palette.bar}`} />

              <div className="flex items-start justify-between gap-2 pt-0.5">
                <div className="space-y-1">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold font-prompt ${step.palette.badge}`}>
                    ขั้นตอนที่ {step.num}
                  </span>
                  <h3 className={`text-sm font-extrabold font-prompt leading-snug ${step.palette.title}`}>
                    {step.title}
                  </h3>
                </div>
                {step.done ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Clock className={`w-4.5 h-4.5 shrink-0 mt-0.5 ${step.palette.icon}`} />
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/80">
                <span className="text-xs font-sarabun font-semibold text-slate-700 truncate">
                  {step.detail}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPath(step.path)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt shrink-0 cursor-pointer shadow-2xs transition-colors ${step.palette.btn}`}
                >
                  {step.actionLabel} →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ========================================================= */}
      {/* 4 KPI SUMMARY CARDS (CLICKABLE)                           */}
      {/* ========================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setCurrentPath('/participants')}
          className="text-left rounded-3xl p-4 sm:p-5 bg-white/95 backdrop-blur-xl border border-emerald-200/80 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-emerald-700">ทีมแข่งระดับเครือข่าย</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Layers className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black font-prompt text-slate-900 mt-2">
            {myNetworkRegs.length} <span className="text-xs font-semibold text-slate-500">รายการ</span>
          </p>
          <p className="text-[11px] text-slate-500 font-sarabun mt-1">
            ในเครือข่าย {schoolProfile.networkName || '-'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setCurrentPath('/participants')}
          className="text-left rounded-3xl p-4 sm:p-5 bg-white/95 backdrop-blur-xl border border-blue-200/80 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-blue-700">นักเรียน &amp; ครูผู้ฝึกสอน</span>
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Users className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black font-prompt text-slate-900 mt-2">
            {stats.studentCount} <span className="text-xs font-semibold text-slate-500">นร.</span>{' '}
            <span className="text-lg font-bold text-slate-400">/</span>{' '}
            {stats.teacherCount} <span className="text-xs font-semibold text-slate-500">ครู</span>
          </p>
          <p className="text-[11px] text-slate-500 font-sarabun mt-1">
            กดเพื่อแก้ไขรายชื่อและพิมพ์บัตร
          </p>
        </button>

        <button
          type="button"
          onClick={() => setCurrentPath('/school-photos')}
          className="text-left rounded-3xl p-4 sm:p-5 bg-white/95 backdrop-blur-xl border border-amber-200/80 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-amber-700">ความครบถ้วนรูปถ่าย</span>
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Camera className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black font-prompt text-slate-900 mt-2">
            {stats.photoPercent}%
          </p>
          <p className="text-[11px] text-slate-500 font-sarabun mt-1">
            {stats.totalPeople === 0
              ? 'ยังไม่มีรายชื่อผู้เข้าแข่งขัน'
              : stats.missingPhotoCount > 0
              ? `ยังขาดรูปถ่ายอีก ${stats.missingPhotoCount} คน`
              : 'อัปโหลดรูปภาพครบ 100% แล้ว'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTableStage('district')}
          className="text-left rounded-3xl p-4 sm:p-5 bg-white/95 backdrop-blur-xl border border-purple-200/80 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-purple-700">ตัวแทนระดับเขตฯ</span>
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Trophy className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black font-prompt text-slate-900 mt-2">
            {myDistrictTabRows.length} <span className="text-xs font-semibold text-slate-500">รายการ</span>
          </p>
          <p className="text-[11px] text-slate-500 font-sarabun mt-1">
            {mySelectedNetworkReps.length > 0 || myPendingDistrictCount > 0
              ? `รอโอน ${mySelectedNetworkReps.length} • รออนุมัติ ${myPendingDistrictCount} • อนุมัติแล้ว ${myDistrictEntries.length}`
              : `เหรียญเครือข่าย ${stats.myNetMedals} • เขตฯ ${stats.myDistMedals}`}
          </p>
        </button>
      </div>

      {/* ========================================================= */}
      {/* QUICK SHORTCUTS BAR                                        */}
      {/* ========================================================= */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { label: 'ลงทะเบียนเพิ่ม', path: '/register', icon: UserPlus },
          { label: 'รายชื่อ & พิมพ์บัตร', path: '/participants', icon: Printer },
          { label: 'อัปโหลดรูปที่ขาด', path: '/school-photos', icon: Camera },
          { label: 'ตาราง & สนามแข่ง', path: '/schedule', icon: Calendar },
          { label: 'ยื่นคำร้องแก้ไข', path: '/petitions', icon: FileEdit },
          { label: 'ผลแข่ง & เกียรติบัตร', path: '/results', icon: Award },
        ].map((btn) => {
          const BtnIcon = btn.icon;
          return (
            <button
              key={btn.path}
              type="button"
              onClick={() => setCurrentPath(btn.path)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200/90 text-xs font-bold font-prompt shadow-xs transition-all cursor-pointer"
            >
              <BtnIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>{btn.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* MY SCHOOL REGISTERED COMPETITIONS TABLE                   */}
      {/* ========================================================= */}
      <div className="rounded-3xl bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900">
              รายการแข่งขันที่โรงเรียนส่งเข้าร่วม
            </h2>
            <p className="text-xs text-slate-500 font-sarabun">
              แสดงข้อมูลเฉพาะโรงเรียน {schoolProfile.schoolName} ({schoolProfile.networkName || 'ไม่ระบุเครือข่าย'})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTableStage('network')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                tableStage === 'network'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ระดับเครือข่าย ({myNetworkRegs.length})
            </button>
            <button
              type="button"
              onClick={() => setTableStage('district')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                tableStage === 'district'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ตัวแทนระดับเขตฯ ({myDistrictTabRows.length})
            </button>
          </div>
        </div>

        {tableStage === 'district' && mySelectedNetworkReps.length > 0 && (
          <div className="mx-5 mt-3 p-3 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-sarabun flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              โรงเรียนได้รับเลือกเป็นตัวแทนเครือข่ายแล้ว <strong>{mySelectedNetworkReps.length}</strong> รายการ (รอแอดมินเครือข่ายกดโอนข้อมูลเมื่อระดับเขตพื้นที่เปิดรับ)
            </span>
          </div>
        )}

        {tableStage === 'district' && myPendingDistrictCount > 0 && (
          <div className="mx-5 mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-sarabun flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              มีตัวแทนของโรงเรียนจำนวน <strong>{myPendingDistrictCount}</strong> รายการ รอแอดมินเขตพื้นที่ตรวจสอบและกดอนุมัติ จึงจะเข้าถึงข้อมูลระดับเขตได้
            </span>
          </div>
        )}

        {activeRows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-bold font-prompt text-slate-700">
              {tableStage === 'network'
                ? `ยังไม่มีรายชื่อที่ส่งเข้าแข่งขันในระดับกลุ่มเครือข่าย (${schoolProfile.networkName || 'ไม่ระบุ'})`
                : 'ยังไม่มีรายการตัวแทนระดับเขตพื้นที่การศึกษา'}
            </p>
            <p className="text-xs text-slate-500 font-sarabun">
              {tableStage === 'network'
                ? 'กดปุ่มด้านล่างเพื่อเลือกกิจกรรมและลงทะเบียนส่งนักเรียนเข้าแข่งขันในกลุ่มเครือข่ายของท่าน'
                : 'รายชื่อตัวแทนระดับเขตจะปรากฏเมื่อเครือข่ายคัดเลือกอันดับ 1 โอนเข้าเขตฯ หรือสมัครรายการที่เขตเปิดรับตรง'}
            </p>
            {tableStage === 'network' && (
              <button
                type="button"
                onClick={() => setCurrentPath('/register')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt shadow-sm cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>ลงทะเบียนรายการแรก</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold font-prompt text-slate-500 uppercase">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">รายการแข่งขัน</th>
                  <th className="py-3 px-4">ระดับชั้น / หมวดหมู่</th>
                  <th className="py-3 px-4">นักเรียน &amp; ครู</th>
                  <th className="py-3 px-4">รูปถ่าย</th>
                  <th className="py-3 px-4">สถานะ / ผลแข่ง</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm font-sarabun">
                {activeRows.map((row, idx) => {
                  const { students, teachers } = normalizeEntryMembers(row, false);
                  const allM = [...students, ...teachers];
                  const photoReady = allM.filter((m) => m.photo).length;
                  const res =
                    tableStage === 'network'
                      ? networkResultMap[row.competitionName]
                      : districtResultMap[row.competitionName];

                  return (
                    <tr key={row.id || `${row.competitionName}-${idx}`} className="hover:bg-sky-50/40 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold font-prompt text-slate-800">
                        {row.competitionName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {row.studentLevel || row.level || '-'}
                        {row.group ? ` • ${row.group}` : ''}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        นร. <strong>{students.length}</strong> • ครู <strong>{teachers.length}</strong>
                      </td>
                      <td className="py-3 px-4">
                        {allM.length > 0 && photoReady === allM.length ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold font-prompt">
                            <CheckCircle2 className="w-3 h-3" />
                            ครบ ({photoReady}/{allM.length})
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCurrentPath('/school-photos')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold font-prompt hover:bg-amber-100 cursor-pointer"
                          >
                            ขาด {allM.length - photoReady} รูป
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {tableStage === 'district' ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {row._repStage === 'selected' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                                ⭐ ตัวแทนเครือข่าย (รอโอนเข้าเขตฯ)
                              </span>
                            ) : row._repStage === 'pending_approval' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold font-prompt">
                                📤 โอนเข้าเขตฯ แล้ว (รอเขตฯ อนุมัติ)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold font-prompt">
                                ✅ อนุมัติเข้าแข่งระดับเขตฯ แล้ว
                              </span>
                            )}
                            {(res || row._netResult) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold font-prompt">
                                {(res || row._netResult).score ? `${(res || row._netResult).score} คะแนน` : 'บันทึกผลแล้ว'}
                                {(res || row._netResult).rank ? ` (อันดับ ${(res || row._netResult).rank})` : ''}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {res ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                                {res.score ? `${res.score} คะแนน` : 'บันทึกผลแล้ว'}
                                {res.rank ? ` (อันดับ ${res.rank})` : ''}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500">
                                {row.transferredFromNetwork ? 'ตัวแทนเครือข่าย' : 'ลงทะเบียนแล้ว'}
                              </span>
                            )}
                            {res?.isTransferredToDistrict ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold font-prompt">
                                ✅ ตัวแทนเขตฯ (โอนแล้ว)
                              </span>
                            ) : res?.isSelectedForDistrict ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10.5px] font-bold font-prompt">
                                ⭐ ตัวแทนเข้าแข่งระดับเขตฯ
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setCurrentPath('/participants')}
                          className="px-3 py-1 rounded-full bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white text-xs font-bold font-prompt transition-colors cursor-pointer"
                        >
                          จัดการ
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default SchoolDashboard;
