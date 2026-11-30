import React, { useMemo } from 'react';
import { useCompetition, getWorkflowKey, getScheduleKey } from '../context/CompetitionContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { normalizeEntryMembers } from '../utils/memberUtils';
import {
  CheckCircle2,
  Clock,
  UserPlus,
  UserCheck,
  ClipboardCheck,
  FileEdit,
  Camera,
  Calendar,
  Building2,
  School,
  Users,
  Trophy,
  Download,
  Lock,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

const NetworkDashboardOverview = ({ selectedNetwork, onSwitchTab, setCurrentPath, canManage }) => {
  const {
    competitions,
    networkRegistrations,
    networkResults,
    committees,
    changeRequests,
    scoringWorkflows,
    competitionSchedules,
    systemLocks,
    toggleSystemLock,
  } = useCompetition();
  const { addToast } = useToast();
  const { roleMeta } = useAuth();

  const canToggleLocks = (roleMeta?.tier ?? 0) >= 2 && canManage;

  const netRegs = useMemo(
    () => (networkRegistrations || []).filter((r) => r.network === selectedNetwork && r.status !== 'rejected'),
    [networkRegistrations, selectedNetwork]
  );

  const stats = useMemo(() => {
    const approvedRegs = netRegs.filter((r) => r.status === 'approved');
    const pendingRegs = netRegs.filter((r) => r.status === 'pending');

    const schoolSet = new Set();
    const compSet = new Set();
    let totalStudents = 0;
    let totalTeachers = 0;
    let teamsMissingPhotos = 0;

    netRegs.forEach((r) => {
      if (r.schoolName) schoolSet.add(r.schoolName);
      if (r.competitionId) compSet.add(r.competitionId);
      const norm = normalizeEntryMembers(r);
      totalStudents += norm.students.length;
      totalTeachers += norm.teachers.length;
      if (norm.students.some((s) => !s.photo) || norm.teachers.some((t) => !t.photo)) {
        teamsMissingPhotos += 1;
      }
    });

    const pendingJudges = (committees || []).filter(
      (c) => (c.stage || 'district') === 'network' && c.network === selectedNetwork && (c.status || 'approved') === 'pending'
    ).length;

    const approvedJudges = (committees || []).filter(
      (c) => (c.stage || 'district') === 'network' && c.network === selectedNetwork && (c.status || 'approved') === 'approved'
    );

    const activeCompsWithoutJudges = [...compSet].filter((compId) => {
      const comp = (competitions || []).find((c) => c.id === compId);
      return !approvedJudges.some((j) =>
        j.competitionId ? j.competitionId === compId : j.group === comp?.group
      );
    }).length;

    const submittedScores = [...compSet].filter((compId) => {
      const key = getWorkflowKey('network', compId, selectedNetwork);
      return scoringWorkflows?.[key]?.status === 'submitted';
    }).length;

    const publishedOrConfirmed = [...compSet].filter((compId) => {
      const key = getWorkflowKey('network', compId, selectedNetwork);
      return ['published', 'confirmed'].includes(scoringWorkflows?.[key]?.status);
    }).length;

    const pendingPetitions = (changeRequests || []).filter(
      (r) => r.stage === 'network' && r.network === selectedNetwork && r.status === 'pending'
    ).length;

    const unscheduledActiveComps = [...compSet].filter((compId) => {
      const key = getScheduleKey('network', compId, selectedNetwork);
      return !competitionSchedules?.[key]?.date;
    }).length;

    const netScoresCount = (networkResults || []).filter((r) => r.network === selectedNetwork).length;

    return {
      compCount: compSet.size,
      schoolCount: schoolSet.size,
      teamCount: netRegs.length,
      approvedCount: approvedRegs.length,
      totalStudents,
      totalTeachers,
      pendingRegs: pendingRegs.length,
      pendingJudges,
      activeCompsWithoutJudges,
      submittedScores,
      publishedOrConfirmed,
      pendingPetitions,
      teamsMissingPhotos,
      unscheduledActiveComps,
      netScoresCount,
    };
  }, [
    netRegs,
    committees,
    competitions,
    scoringWorkflows,
    changeRequests,
    competitionSchedules,
    networkResults,
    selectedNetwork,
  ]);

  // 4-Stage Progress Indicator (Draft 5.1)
  const currentPhaseIndex = useMemo(() => {
    if (systemLocks?.districtCompetitionOpen || stats.publishedOrConfirmed > 0) return 3; // หลังแข่ง
    if (stats.netScoresCount > 0 || stats.submittedScores > 0) return 2; // วันแข่ง
    if (stats.teamCount > 0 || systemLocks?.allowRegistration) return 1; // รับสมัคร
    return 0; // เตรียมงาน
  }, [systemLocks, stats]);

  const phases = [
    { label: '๑. เตรียมงาน', desc: 'ตั้งค่าระบบและตารางแข่ง' },
    { label: '๒. รับสมัคร', desc: 'โรงเรียนส่งรายชื่อ & กรรมการ' },
    { label: '๓. วันแข่ง', desc: 'กรอกคะแนน & ส่งตรวจสอบ' },
    { label: '๔. หลังแข่ง', desc: 'ประกาศผล โอนตัวแทน & เกียรติบัตร' },
  ];

  const todoCards = [
    {
      title: 'ใบสมัครทีมรออนุมัติ',
      count: stats.pendingRegs,
      unit: 'ทีม',
      icon: UserPlus,
      color: 'from-blue-500 to-sky-600',
      bg: stats.pendingRegs > 0 ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200 bg-white',
      onClick: () => onSwitchTab?.('registration'),
    },
    {
      title: 'กรรมการรออนุมัติ',
      count: stats.pendingJudges,
      unit: 'ท่าน',
      icon: UserCheck,
      color: 'from-emerald-500 to-teal-600',
      bg: stats.pendingJudges > 0 ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white',
      onClick: () => setCurrentPath('/committees?stage=network'),
    },
    {
      title: 'รายการที่ยังไม่มีกรรมการ',
      count: stats.activeCompsWithoutJudges,
      unit: 'รายการ',
      icon: AlertCircle,
      color: 'from-amber-500 to-orange-500',
      bg: stats.activeCompsWithoutJudges > 0 ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-white',
      onClick: () => setCurrentPath('/committees?stage=network'),
    },
    {
      title: 'ผลคะแนนส่งรอตรวจสอบ',
      count: stats.submittedScores,
      unit: 'รายการ',
      icon: ClipboardCheck,
      color: 'from-purple-600 to-indigo-600',
      bg: stats.submittedScores > 0 ? 'border-purple-300 bg-purple-50/40' : 'border-slate-200 bg-white',
      onClick: () => setCurrentPath('/my-tasks'),
    },
    {
      title: 'คำร้องแก้ไข / เปลี่ยนตัว',
      count: stats.pendingPetitions,
      unit: 'คำร้อง',
      icon: FileEdit,
      color: 'from-rose-500 to-pink-600',
      bg: stats.pendingPetitions > 0 ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200 bg-white',
      onClick: () => setCurrentPath('/petitions'),
    },
    {
      title: 'ทีมที่ยังขาดรูปถ่าย / รอจัดตาราง',
      count: stats.teamsMissingPhotos + stats.unscheduledActiveComps,
      unit: 'รายการ',
      icon: Camera,
      color: 'from-cyan-500 to-blue-500',
      bg: stats.teamsMissingPhotos > 0 ? 'border-cyan-300 bg-cyan-50/40' : 'border-slate-200 bg-white',
      onClick: () => setCurrentPath(stats.teamsMissingPhotos > 0 ? '/school-photos' : '/schedule'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. 4-Stage Progress Bar */}
      <div className="glass-panel p-5 rounded-3xl border border-slate-200/80 bg-white/95 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base sm:text-lg font-extrabold font-prompt text-slate-800 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            <span>สถานะความคืบหน้าการแข่งขัน — ศูนย์เครือข่าย {selectedNetwork}</span>
          </h2>
          <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold font-prompt">
            ช่วงปัจจุบัน: {phases[currentPhaseIndex]?.label}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {phases.map((ph, idx) => {
            const done = idx < currentPhaseIndex;
            const current = idx === currentPhaseIndex;
            return (
              <div
                key={ph.label}
                className={`p-3.5 rounded-2xl border transition-all ${
                  current
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-500/20'
                    : done
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-xs sm:text-sm font-prompt">{ph.label}</span>
                  {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  {current && <Clock className="w-4 h-4 text-white shrink-0" />}
                </div>
                <p className={`text-[11px] font-sarabun mt-0.5 ${current ? 'text-emerald-100' : 'opacity-80'}`}>
                  {ph.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Actionable "สิ่งที่ต้องทำ" (To-Do Cards) */}
      <div className="space-y-2.5">
        <h3 className="text-sm sm:text-base font-extrabold font-prompt text-slate-800 px-1">
          สิ่งที่ต้องดำเนินการ (คลิกเพื่อเข้าไปจัดการ)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {todoCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.onClick}
                className={`p-4 rounded-3xl border text-left transition-all hover:shadow-md hover:-translate-y-0.5 cursor-pointer flex items-center justify-between gap-3 ${card.bg}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${card.color} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold font-prompt text-slate-600 truncate">{card.title}</p>
                    <p className="text-xl font-extrabold font-prompt text-slate-900">
                      {card.count}{' '}
                      <span className="text-xs font-normal text-slate-500">{card.unit}</span>
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. 5 Summary Numbers */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'กิจกรรมที่มีทีมสมัคร', val: stats.compCount, icon: Trophy, color: 'text-blue-600' },
          { label: 'โรงเรียนเข้าร่วม', val: stats.schoolCount, icon: School, color: 'text-emerald-600' },
          { label: 'จำนวนทีมทั้งหมด', val: stats.teamCount, icon: Building2, color: 'text-indigo-600' },
          { label: 'นักเรียนรวม', val: stats.totalStudents, icon: Users, color: 'text-rose-600' },
          { label: 'ครูผู้ฝึกสอนรวม', val: stats.totalTeachers, icon: UserCheck, color: 'text-amber-600' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="glass-panel p-4 rounded-2xl border border-slate-200/80 bg-white text-center space-y-1">
              <Icon className={`w-5 h-5 mx-auto ${item.color}`} />
              <p className="text-2xl font-extrabold font-prompt text-slate-900">{item.val}</p>
              <p className="text-[11px] font-bold text-slate-500 font-prompt">{item.label}</p>
            </div>
          );
        })}
      </div>

      {/* 4. Quick Service Switches */}
      <div className="glass-panel p-5 rounded-3xl border border-slate-200/80 bg-white/95 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm sm:text-base font-extrabold font-prompt text-slate-800">
            สถานะบริการที่เปิดอยู่ &amp; สวิตช์เปิด–ปิดด่วน
          </h3>
          <button
            type="button"
            onClick={() => onSwitchTab?.('schedule')}
            className="text-xs font-bold font-prompt text-blue-600 hover:underline cursor-pointer"
          >
            ตั้งค่ากรอบเวลาละเอียด →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { key: 'allowRegistration', label: 'รับสมัครทีมเข้าแข่งขัน' },
            { key: 'allowEditParticipants', label: 'แก้ไข/เปลี่ยนตัวรายชื่อ' },
            { key: 'allowDownloadCertificates', label: 'ดาวน์โหลดเกียรติบัตร', icon: Download },
            { key: 'allowViewResults', label: 'ดูผลการแข่งขัน', icon: Trophy },
          ].map((svc) => {
            const isOpen = Boolean(systemLocks?.[svc.key]);
            return (
              <button
                key={svc.key}
                type="button"
                disabled={!canToggleLocks}
                onClick={async () => {
                  if (!canToggleLocks) return;
                  await toggleSystemLock(svc.key, !isOpen);
                  addToast(
                    !isOpen ? `เปิด "${svc.label}" แล้ว` : `ปิด "${svc.label}" ไว้ชั่วคราวแล้ว`,
                    !isOpen ? 'success' : 'info'
                  );
                }}
                className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${
                  isOpen
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                } ${canToggleLocks ? 'cursor-pointer hover:shadow-xs' : 'cursor-default'}`}
              >
                <span className="text-xs font-bold font-prompt truncate">{svc.label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  isOpen ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                }`}>
                  {isOpen ? 'เปิดอยู่' : 'ปิดไว้'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default NetworkDashboardOverview;
