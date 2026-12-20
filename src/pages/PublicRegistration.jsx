import React, { useState, useEffect, useMemo } from 'react';
import { useCompetition, getScheduleKey } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth, ROLES } from '../context/AuthContext';
import { COMPETITION_GROUPS, GRADE_LEVELS, getCompetitionStageMeta } from '../data/mockData';
import TeamMembersEditor from '../components/TeamMembersEditor';
import IdCardPrintModal from '../components/IdCardPrintModal';
import { getDistrictScheduleStatus, getNetworkScheduleStatus } from '../utils/scheduleUtils';
import { ensureActiveFirebaseSession } from '../firebase/authService';
import { getCategoryMeta, getCategoryCardStyle } from '../utils/topicIcons';
import {
  createEmptyStudent,
  createEmptyTeacher,
  getInitialSlotCount,
  resizeMemberSlots,
  normalizeEntryMembers,
  flattenMembersForLegacyFields,
  estimatePayloadKB,
} from '../utils/memberUtils';
import {
  UserPlus, Trophy, Building2, User, CheckCircle2, Lock,
  LogIn, Shield, School, AlertCircle, ArrowRight, ArrowLeft, Check,
  Edit3, Send, Users, CreditCard, RotateCcw, Clock, Layers, GraduationCap, Search,
  LayoutGrid, Star, BookOpen, Award, AlertTriangle, Camera
} from 'lucide-react';

const GRADE_ICON_MAP = {
  ALL: LayoutGrid,
  'ปฐมวัย': Star,
  'ป.1-ป.3': BookOpen,
  'ป.4-ป.6': GraduationCap,
  'ป.1-ป.6': Layers,
  'ม.1-ม.3': Award,
  'ป.1-ม.3': Trophy,
};

const PublicRegistration = ({ setCurrentPath, currentPath = '' }) => {
  const {
    competitions,
    enabledCompetitions,
    directDistrictCompetitions,
    networkRegistrations,
    participants,
    addParticipant,
    addNetworkRegistration,
    schools,
    systemLocks,
    networkSchedules,
    competitionSchedules,
    settings,
    loading,
  } = useCompetition();
  const { addToast } = useToast();
  const { user, effectiveRole, isAdmin, roleMeta, canRegisterSchool, canScoreTasks } = useAuth();

  const isPrivilegedAdmin = (roleMeta?.tier ?? 0) >= 3;
  const isNetworkAdminOnly = effectiveRole === ROLES.NETWORK_ADMIN;
  const isSchoolAdminOnly = effectiveRole === ROLES.SCHOOL_ADMIN;
  const canPickMultipleSchools = isNetworkAdminOnly || isPrivilegedAdmin;

  const queryParams = useMemo(() => {
    const q = currentPath.includes('?') ? currentPath.split('?')[1] : window.location.search;
    return new URLSearchParams(q);
  }, [currentPath]);

  const queryCompId = queryParams.get('competitionId');
  const queryStage = queryParams.get('stage');
  const initialCompId = queryCompId || (enabledCompetitions[0]?.id || '');

  const [regTarget, setRegTarget] = useState(() =>
    queryStage === 'district' ? 'district' : 'network'
  ); // 'network' | 'district'
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [compSearch, setCompSearch] = useState('');
  const [selectedCompId, setSelectedCompId] = useState(initialCompId);
  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [customSchoolName, setCustomSchoolName] = useState('');
  const [networkName, setNetworkName] = useState('');
  const [students, setStudents] = useState(() => [createEmptyStudent()]);
  const [teachers, setTeachers] = useState(() => [createEmptyTeacher()]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSubmittedEntry, setLastSubmittedEntry] = useState(null);
  const [showIdCardModal, setShowIdCardModal] = useState(false);
  const [activeStep, setActiveStep] = useState(1);

  const filledMembers = useMemo(
    () => flattenMembersForLegacyFields(students, teachers),
    [students, teachers]
  );

  // Sync URL query params (?competitionId=...&stage=district)
  useEffect(() => {
    if (queryStage === 'district' && (isPrivilegedAdmin || directDistrictCompetitions.length > 0)) {
      setRegTarget('district');
    } else if (!queryStage && !isPrivilegedAdmin) {
      setRegTarget('network');
    }
    if (queryCompId) {
      setSelectedCompId(queryCompId);
    }
  }, [queryStage, queryCompId, isPrivilegedAdmin, directDistrictCompetitions.length]);

  // Non-privileged roles can register directly to district ONLY when district has opened direct-registration competitions
  useEffect(() => {
    if (!isPrivilegedAdmin && regTarget === 'district' && directDistrictCompetitions.length === 0) {
      setRegTarget('network');
    }
  }, [isPrivilegedAdmin, regTarget, directDistrictCompetitions.length]);

  const activeTargetStage =
    isPrivilegedAdmin || (regTarget === 'district' && directDistrictCompetitions.length > 0)
      ? regTarget
      : 'network';

  // Competition pool: direct district mode for schools/network shows only competitions opened by District Admin
  const stageCompetitions = useMemo(() => {
    if (!isPrivilegedAdmin && activeTargetStage === 'district') {
      return directDistrictCompetitions;
    }
    return enabledCompetitions;
  }, [isPrivilegedAdmin, activeTargetStage, directDistrictCompetitions, enabledCompetitions]);

  // Sync default selected competition once competitions finish loading
  useEffect(() => {
    if ((!selectedCompId || !stageCompetitions.some(c => c.id === selectedCompId)) && stageCompetitions.length > 0) {
      setSelectedCompId(stageCompetitions[0].id);
    }
  }, [stageCompetitions, selectedCompId]);

  // Filter schools for Network Admin to their own network
  const availableSchools = useMemo(() => {
    if (isNetworkAdminOnly && user?.network) {
      return schools.filter(s => s.network === user.network);
    }
    return schools;
  }, [schools, isNetworkAdminOnly, user]);

  // Sync school & network by role
  useEffect(() => {
    if (isSchoolAdminOnly && user?.schoolName) {
      const found = schools.find(s => s.id === user.schoolId || s.name === user.schoolName);
      setCustomSchoolName(found?.name || user.schoolName);
      setNetworkName(found?.network || user.network || '');
      if (found) setSelectedSchoolId(found.id);
      return;
    }

    if (isNetworkAdminOnly && user?.network) {
      setNetworkName(user.network);
      const currentInNet = availableSchools.find(s => s.id === selectedSchoolId);
      const target = currentInNet || availableSchools[0];
      if (target) {
        if (target.id !== selectedSchoolId) setSelectedSchoolId(target.id);
        setCustomSchoolName(target.name);
      }
      return;
    }

    const sch = availableSchools.find(s => s.id === selectedSchoolId) || availableSchools[0];
    if (sch) {
      if (sch.id !== selectedSchoolId) setSelectedSchoolId(sch.id);
      setCustomSchoolName(sch.name);
      setNetworkName(sch.network);
    }
  }, [selectedSchoolId, user, schools, availableSchools, isSchoolAdminOnly, isNetworkAdminOnly]);

  const filteredEnabledComps = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return stageCompetitions.filter((c) => {
      const matchGroup = groupFilter === 'ALL' || c.group === groupFilter;
      const matchLevel = levelFilter === 'ALL' || c.level === levelFilter;
      const matchSearch =
        !q ||
        `${c.name || ''} ${c.code || ''} ${c.group || ''} ${c.level || ''}`.toLowerCase().includes(q);
      return matchGroup && matchLevel && matchSearch;
    });
  }, [stageCompetitions, groupFilter, levelFilter, compSearch]);

  const { groupOptionsWithCount, levelOptionsWithCount } = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    const matchesQuery = (c) =>
      !q || `${c.name || ''} ${c.code || ''} ${c.group || ''} ${c.level || ''}`.toLowerCase().includes(q);

    const bySearch = stageCompetitions.filter(matchesQuery);
    const forGroupCounts = levelFilter === 'ALL' ? bySearch : bySearch.filter(c => c.level === levelFilter);
    const presentGroups = new Set(stageCompetitions.map(c => c.group).filter(Boolean));
    const orderedGroups = [
      ...COMPETITION_GROUPS.filter(g => presentGroups.has(g)),
      ...[...presentGroups].filter(g => !COMPETITION_GROUPS.includes(g)),
    ];
    const gOpts = [
      { key: 'ALL', label: 'ทั้งหมด', count: forGroupCounts.length },
      ...orderedGroups.map(g => ({
        key: g,
        label: getCategoryMeta(g).labelShort || g,
        fullLabel: g,
        count: forGroupCounts.filter(c => c.group === g).length,
      })),
    ];

    const forLevelCounts = groupFilter === 'ALL' ? bySearch : bySearch.filter(c => c.group === groupFilter);
    const presentLevels = new Set(stageCompetitions.map(c => c.level).filter(Boolean));
    const orderedLevels = [
      ...GRADE_LEVELS.filter(l => presentLevels.has(l)),
      ...[...presentLevels].filter(l => !GRADE_LEVELS.includes(l)),
    ];
    const lOpts = [
      { key: 'ALL', label: 'ทุกระดับ', count: forLevelCounts.length },
      ...orderedLevels.map(l => ({
        key: l,
        label: l,
        count: forLevelCounts.filter(c => c.level === l).length,
      })),
    ];

    return { groupOptionsWithCount: gOpts, levelOptionsWithCount: lOpts };
  }, [stageCompetitions, groupFilter, levelFilter, compSearch]);

  // Smoothly switch selectedCompId if groupFilter / levelFilter / compSearch excludes current selection
  useEffect(() => {
    if (filteredEnabledComps.length > 0 && !filteredEnabledComps.some(c => c.id === selectedCompId)) {
      setSelectedCompId(filteredEnabledComps[0].id);
    }
  }, [filteredEnabledComps, selectedCompId]);

  const groupedEnabledComps = useMemo(() => {
    const map = {};
    filteredEnabledComps.forEach((c) => {
      if (!map[c.group]) map[c.group] = [];
      map[c.group].push(c);
    });
    const ordered = [];
    COMPETITION_GROUPS.forEach((g) => {
      if (map[g]) ordered.push([g, map[g]]);
    });
    Object.keys(map).forEach((g) => {
      if (!COMPETITION_GROUPS.includes(g)) ordered.push([g, map[g]]);
    });
    return ordered;
  }, [filteredEnabledComps]);

  const selectedComp = competitions.find(c => c.id === selectedCompId);
  const isSelectedCompDisabled = selectedComp && selectedComp.isEnabled === false;

  // Member Bank from previous registrations of the current school (for 1-click reuse)
  const schoolMemberBank = useMemo(() => {
    const activeSchool = (customSchoolName || user?.schoolName || '').trim();
    if (!activeSchool) return { students: [], teachers: [] };
    const schoolRegs = [...(networkRegistrations || []), ...(participants || [])].filter(
      (r) => r.status !== 'rejected' && r.schoolName === activeSchool
    );
    const stuMap = new Map();
    const teaMap = new Map();
    schoolRegs.forEach((reg) => {
      const norm = normalizeEntryMembers(reg);
      norm.students.forEach((s) => {
        const key = (s.name || '').trim().toLowerCase();
        if (key && (!stuMap.has(key) || (!stuMap.get(key).photo && s.photo))) {
          stuMap.set(key, { name: s.name.trim(), photo: s.photo || '' });
        }
      });
      norm.teachers.forEach((t) => {
        const key = (t.name || '').trim().toLowerCase();
        if (key && (!teaMap.has(key) || (!teaMap.get(key).photo && t.photo))) {
          teaMap.set(key, { name: t.name.trim(), phone: t.phone || '', photo: t.photo || '' });
        }
      });
    });
    return {
      students: Array.from(stuMap.values()),
      teachers: Array.from(teaMap.values()),
    };
  }, [customSchoolName, user?.schoolName, networkRegistrations, participants]);

  // Schedule time-conflict detection across same-school registrations
  const timeConflicts = useMemo(() => {
    const activeSchool = (customSchoolName || user?.schoolName || '').trim();
    if (!activeSchool || !selectedCompId) return [];
    const curSchedKey = getScheduleKey(
      activeTargetStage,
      selectedCompId,
      activeTargetStage === 'network' ? networkName : ''
    );
    const curSched = competitionSchedules?.[curSchedKey];
    if (!curSched?.date || !curSched?.startTime) return [];

    const toMins = (t) => {
      if (!t || !t.includes(':')) return null;
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const curStart = toMins(curSched.startTime);
    const curEnd = toMins(curSched.endTime) ?? (curStart + 60);
    if (curStart === null) return [];

    const enteredNames = [
      ...students.map((s) => (s.name || '').trim().toLowerCase()),
      ...teachers.map((t) => (t.name || '').trim().toLowerCase()),
    ].filter(Boolean);
    if (enteredNames.length === 0) return [];

    const conflicts = [];
    const sameSchoolEntries = [...(networkRegistrations || []), ...(participants || [])].filter(
      (r) =>
        r.status !== 'rejected' &&
        r.schoolName === activeSchool &&
        r.competitionId !== selectedCompId
    );

    sameSchoolEntries.forEach((entry) => {
      const otherStage = entry.stage === 'district' || entry.sourceNetworkRegId ? 'district' : 'network';
      const otherKey = getScheduleKey(
        otherStage,
        entry.competitionId,
        otherStage === 'network' ? entry.network || networkName : ''
      );
      const otherSched = competitionSchedules?.[otherKey];
      if (!otherSched?.date || otherSched.date !== curSched.date || !otherSched.startTime) return;
      const oStart = toMins(otherSched.startTime);
      const oEnd = toMins(otherSched.endTime) ?? (oStart + 60);
      if (oStart === null) return;
      const overlaps = curStart < oEnd && oStart < curEnd;
      if (!overlaps) return;

      const norm = normalizeEntryMembers(entry);
      const otherMembers = [...norm.students, ...norm.teachers];
      otherMembers.forEach((m) => {
        const mName = (m.name || '').trim();
        if (mName && enteredNames.includes(mName.toLowerCase())) {
          conflicts.push({
            person: mName,
            otherComp: entry.competitionName,
            time: `${otherSched.startTime}${otherSched.endTime ? `–${otherSched.endTime}` : ''}`,
          });
        }
      });
    });

    return conflicts;
  }, [
    customSchoolName,
    user?.schoolName,
    selectedCompId,
    activeTargetStage,
    networkName,
    competitionSchedules,
    students,
    teachers,
    networkRegistrations,
    participants,
  ]);

  const handleQuickInsertStudent = (item) => {
    const maxStu = selectedComp?.maxParticipantsPerSchool || 1;
    const lockedLevel = selectedComp?.level || '';
    if (students.some((s) => (s.name || '').trim().toLowerCase() === item.name.toLowerCase())) {
      addToast(`มีชื่อ "${item.name}" อยู่ในทีมนี้แล้ว`, 'info');
      return;
    }
    const emptyIdx = students.findIndex((s) => !(s.name || '').trim());
    if (emptyIdx !== -1) {
      setStudents((prev) =>
        prev.map((s, i) =>
          i === emptyIdx ? { ...s, name: item.name, level: lockedLevel, photo: item.photo || s.photo } : s
        )
      );
      addToast(`ดึงข้อมูล "${item.name}" ลงช่องนักเรียนเรียบร้อย`, 'success');
    } else if (students.length < maxStu) {
      setStudents((prev) => [...prev, { name: item.name, level: lockedLevel, photo: item.photo || '' }]);
      addToast(`เพิ่ม "${item.name}" เข้าทีมเรียบร้อย`, 'success');
    } else {
      addToast(`ครบโควตานักเรียนสูงสุด (${maxStu} คน) แล้ว`, 'warning');
    }
  };

  const handleQuickInsertTeacher = (item) => {
    const maxTea = selectedComp?.maxTeachersPerSchool || 1;
    if (teachers.some((t) => (t.name || '').trim().toLowerCase() === item.name.toLowerCase())) {
      addToast(`มีชื่อครู "${item.name}" อยู่ในทีมนี้แล้ว`, 'info');
      return;
    }
    const emptyIdx = teachers.findIndex((t) => !(t.name || '').trim());
    if (emptyIdx !== -1) {
      setTeachers((prev) =>
        prev.map((t, i) =>
          i === emptyIdx ? { ...t, name: item.name, phone: item.phone || t.phone, photo: item.photo || t.photo } : t
        )
      );
      addToast(`ดึงข้อมูลครู "${item.name}" ลงช่องครูเรียบร้อย`, 'success');
    } else if (teachers.length < maxTea) {
      setTeachers((prev) => [...prev, { name: item.name, phone: item.phone || '', photo: item.photo || '' }]);
      addToast(`เพิ่มครู "${item.name}" เข้าทีมเรียบร้อย`, 'success');
    } else {
      addToast(`ครบโควตาครูสูงสุด (${maxTea} คน) แล้ว`, 'warning');
    }
  };

  // Dynamically resize student & teacher slots when the selected competition changes
  useEffect(() => {
    if (!selectedComp) return;
    const targetStudents = getInitialSlotCount(selectedComp.maxParticipantsPerSchool || 1, 6);
    const targetTeachers = getInitialSlotCount(selectedComp.maxTeachersPerSchool || 1, 4);
    setStudents((prev) =>
      resizeMemberSlots(prev, targetStudents, () => createEmptyStudent(selectedComp.level || ''))
    );
    setTeachers((prev) => resizeMemberSlots(prev, targetTeachers, createEmptyTeacher));
  }, [selectedComp?.id, selectedComp?.maxParticipantsPerSchool, selectedComp?.maxTeachersPerSchool, selectedComp?.level]);

  const activeRegWindow = useMemo(() => {
    if (activeTargetStage === 'district') {
      return getDistrictScheduleStatus(systemLocks).registration;
    }
    return getNetworkScheduleStatus(networkSchedules, networkName, systemLocks).registration;
  }, [activeTargetStage, networkSchedules, networkName, systemLocks]);

  // Duplicate prevention: detect competitions already registered by this school (non-rejected)
  const { registeredCompIdsSet, existingDuplicateEntry } = useMemo(() => {
    const list = activeTargetStage === 'district' ? participants : networkRegistrations;
    const activeSchoolId = isSchoolAdminOnly ? (user?.schoolId || selectedSchoolId) : selectedSchoolId;
    const isSameSchool = (item) =>
      (activeSchoolId && item.schoolId && item.schoolId === activeSchoolId) ||
      (customSchoolName && item.schoolName === customSchoolName);

    const matchingSchoolItems = list.filter(
      item => item.status !== 'rejected' && isSameSchool(item)
    );
    const idSet = new Set(matchingSchoolItems.map(item => item.competitionId).filter(Boolean));
    const dup = selectedCompId
      ? matchingSchoolItems.find(item => item.competitionId === selectedCompId) || null
      : null;

    return { registeredCompIdsSet: idSet, existingDuplicateEntry: dup };
  }, [
    activeTargetStage,
    participants,
    networkRegistrations,
    isSchoolAdminOnly,
    user?.schoolId,
    selectedSchoolId,
    customSchoolName,
    selectedCompId,
  ]);

  const isRegistrationClosed = !activeRegWindow.isOpen;
  const canBypassRegLock = activeTargetStage === 'district'
    ? isPrivilegedAdmin
    : (isPrivilegedAdmin || isNetworkAdminOnly);

  // ────────────────────────────────────────────────────────────
  // ACCESS GUARD: General public cannot add data. Must be logged in as School Admin+
  // ────────────────────────────────────────────────────────────
  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-8 sm:py-12 px-4 space-y-6">
        <div className="glass-panel p-8 sm:p-10 rounded-3xl shadow-xl border border-blue-200/80 bg-white/95 text-center space-y-6">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-blue-600 via-sky-500 to-cyan-400 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-500/25">
            <Lock className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>สิทธิ์การลงทะเบียนเฉพาะเจ้าหน้าที่</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              ต้องเข้าสู่ระบบก่อนลงทะเบียน
            </h2>
            <p className="text-sm sm:text-base text-slate-600 font-sarabun leading-relaxed max-w-md mx-auto">
              การลงทะเบียนผู้เข้าแข่งขันและครูผู้ฝึกสอน อนุญาตเฉพาะ <strong className="text-blue-700 font-bold">แอดมินโรงเรียน</strong> หรือผู้ดูแลระบบที่ได้รับการแต่งตั้งเท่านั้น
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/60 text-left text-xs sm:text-sm text-slate-700 font-sarabun space-y-2.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-blue-600 shrink-0 mt-0.5" />
              <span><strong>แอดมินโรงเรียน (School Admin):</strong> ส่งรายชื่อเข้าแข่งขันระดับกลุ่มเครือข่ายของตนเองก่อน เพื่อคัดเลือกตัวแทนสู่ระดับเขต</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-sky-600 shrink-0 mt-0.5" />
              <span><strong>บุคคลทั่วไป:</strong> สามารถตรวจสอบรายชื่อผู้เข้าแข่งขัน ดูผลการแข่งขัน และดาวน์โหลดเกียรติบัตรได้ตามปกติ</span>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => setCurrentPath('/login')}
              className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-bold font-prompt text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <LogIn className="w-4.5 h-4.5" />
              <span>เข้าสู่ระบบแอดมินโรงเรียน</span>
            </button>
            <button
              onClick={() => setCurrentPath('/competitions')}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold font-prompt text-sm cursor-pointer transition-colors"
            >
              ดูรายการแข่งขันทั้งหมด
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user && !canRegisterSchool) {
    return (
      <div className="max-w-xl mx-auto py-8 sm:py-12 px-4 space-y-6">
        <div className="glass-panel p-8 sm:p-10 rounded-3xl shadow-xl border border-purple-200/80 bg-white/95 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 font-prompt">
              บัญชีเจ้าหน้าที่กรอกคะแนนไม่สามารถลงทะเบียนทีมได้
            </h2>
            <p className="text-sm text-slate-600 font-sarabun">
              หากต้องการลงทะเบียนทีมเข้าแข่งขัน กรุณาให้แอดมินเครือข่ายเพิ่มบทบาท &quot;แอดมินโรงเรียน&quot; ให้กับบัญชีนี้
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {canScoreTasks && (
              <button
                type="button"
                onClick={() => setCurrentPath('/my-tasks')}
                className="px-6 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white font-bold font-prompt text-sm cursor-pointer"
              >
                ไปหน้างานของฉัน (กรอกคะแนน)
              </button>
            )}
            <button
              type="button"
              onClick={() => setCurrentPath('/')}
              className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold font-prompt text-sm cursor-pointer"
            >
              กลับหน้าแรก
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      addToast('กรุณาเข้าสู่ระบบด้วยบัญชีแอดมินโรงเรียนก่อนลงทะเบียน', 'error');
      setCurrentPath('/login');
      return;
    }

    if (isRegistrationClosed && !canBypassRegLock) {
      addToast(activeRegWindow.reason || 'ระบบปิดรับสมัครผู้เข้าแข่งขันแล้วตามกรอบเวลากำหนด', 'error');
      return;
    }

    const flattened = flattenMembersForLegacyFields(students, teachers);
    if (!selectedCompId || flattened.students.length === 0 || flattened.teachers.length === 0) {
      addToast('กรุณากรอกรายชื่อนักเรียนอย่างน้อย 1 คน และครูผู้ฝึกสอนอย่างน้อย 1 คน', 'error');
      return;
    }

    if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
      addToast('ขนาดไฟล์รูปภาพรวมเกินขีดจำกัด (850 KB) กรุณาลดจำนวนหรือขนาดรูปถ่าย', 'error');
      return;
    }

    if (isSelectedCompDisabled) {
      addToast('รายการแข่งขันนี้ถูกปิดรับสมัครชั่วคราว กรุณาเลือกรายการที่เปิดใช้งานอยู่', 'error');
      return;
    }

    if (existingDuplicateEntry) {
      addToast('โรงเรียนนี้ได้ลงทะเบียนรายการแข่งขันนี้ไปแล้ว (ห้ามสมัครซ้ำ) หากต้องการแก้ไขกรุณาไปที่รายการเดิม', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      // Ensure Firebase Auth session & authProfiles/{uid} are active before Firestore write
      await ensureActiveFirebaseSession(user);
      const targetStage = activeTargetStage;

      if (targetStage === 'network') {
        const autoApprove = isNetworkAdminOnly || isPrivilegedAdmin;
        const created = await addNetworkRegistration({
          competitionId: selectedCompId,
          competitionName: `${selectedComp?.name || ''} ${selectedComp?.level || ''}`.trim(),
          competitionCode: selectedComp?.code || '',
          group: selectedComp?.group || '',
          schoolId: String(user?.schoolId || user?.code || selectedSchoolId || ''),
          schoolName: customSchoolName,
          network: networkName,
          ...flattened,
          status: autoApprove ? 'approved' : 'pending',
          approvedAt: autoApprove ? new Date().toISOString() : null,
        });

        setLastSubmittedEntry({ entry: created, stage: 'network' });
        addToast(
          autoApprove
            ? 'ลงทะเบียนเข้าสู่ระดับกลุ่มเครือข่ายเรียบร้อยแล้ว (อนุมัติอัตโนมัติ)'
            : 'ส่งใบสมัครระดับกลุ่มเครือข่ายเรียบร้อยแล้ว รอแอดมินเครือข่ายตรวจสอบอนุมัติ',
          'success'
        );
      } else {
        if (!isPrivilegedAdmin && !selectedComp?.allowDirectDistrictReg) {
          addToast('รายการนี้ไม่ได้เปิดรับสมัครตรงระดับเขต ต้องสมัครผ่านกลุ่มเครือข่ายก่อน', 'error');
          setIsSubmitting(false);
          return;
        }
        const created = await addParticipant({
          competitionId: selectedCompId,
          competitionName: `${selectedComp?.name || ''} ${selectedComp?.level || ''}`.trim(),
          competitionCode: selectedComp?.code || '',
          group: selectedComp?.group || '',
          schoolId: isSchoolAdminOnly ? (user?.schoolId || selectedSchoolId) : selectedSchoolId,
          schoolName: customSchoolName,
          network: networkName,
          ...flattened,
          stage: 'district',
          status: isPrivilegedAdmin ? 'approved' : 'pending',
          districtApprovalStatus: isPrivilegedAdmin ? 'approved' : 'pending',
          registrationSource: isPrivilegedAdmin ? 'district_admin' : 'direct_open_district',
        });

        setLastSubmittedEntry({ entry: created, stage: 'district' });
        addToast(
          isPrivilegedAdmin
            ? 'ลงทะเบียนเข้าระดับเขตพื้นที่ (กรณีพิเศษ) เรียบร้อยแล้ว!'
            : 'ส่งใบสมัครตรงระดับเขตพื้นที่เรียบร้อยแล้ว รอแอดมินเขตพื้นที่ตรวจสอบและอนุมัติ',
          'success'
        );
      }
    } catch (err) {
      addToast(err?.message || 'เกิดข้อผิดพลาดในการลงทะเบียน', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterAnother = () => {
    const targetStudents = getInitialSlotCount(selectedComp?.maxParticipantsPerSchool || 1, 6);
    const targetTeachers = getInitialSlotCount(selectedComp?.maxTeachersPerSchool || 1, 4);
    setStudents(resizeMemberSlots([], targetStudents, () => createEmptyStudent(selectedComp?.level || '')));
    setTeachers(resizeMemberSlots([], targetTeachers, createEmptyTeacher));
    setLastSubmittedEntry(null);
    setActiveStep(1);
  };

  const skipSchoolStep = Boolean(isSchoolAdminOnly && customSchoolName && networkName);

  const handleNextFromStep1 = () => {
    if (filteredEnabledComps.length === 0 && enabledCompetitions.length > 0) {
      addToast('ไม่พบรายการแข่งขันในหมวดหมู่และระดับชั้นที่เลือก', 'error');
      return;
    }
    if (!selectedCompId || enabledCompetitions.length === 0) {
      addToast('กรุณาเลือกรายการแข่งขันก่อนไปขั้นตอนถัดไป', 'error');
      return;
    }
    if (isSelectedCompDisabled) {
      addToast('รายการแข่งขันนี้ถูกปิดรับสมัครชั่วคราว กรุณาเลือกรายการที่เปิดใช้งานอยู่', 'error');
      return;
    }
    // P15: Allow Network/District/Super Admins to advance to Step 2 so they can pick a different school
    if (existingDuplicateEntry && !canPickMultipleSchools) {
      addToast('โรงเรียนนี้ได้ลงทะเบียนรายการแข่งขันนี้ไปแล้ว (ห้ามสมัครซ้ำ) หากต้องการแก้ไขกรุณาไปที่รายการเดิม', 'error');
      return;
    }
    setActiveStep(skipSchoolStep ? 3 : 2);
  };

  const handleNextFromStep2 = () => {
    if (!customSchoolName || !networkName) {
      addToast('กรุณาตรวจสอบชื่อโรงเรียนและกลุ่มเครือข่ายให้ครบถ้วน', 'error');
      return;
    }
    if (existingDuplicateEntry) {
      addToast(`โรงเรียน "${customSchoolName}" ได้ลงทะเบียนรายการนี้ไปแล้ว (ห้ามสมัครซ้ำ) กรุณาเลือกโรงเรียนอื่น`, 'error');
      return;
    }
    setActiveStep(3);
  };

  const handleNextFromStep3 = () => {
    if (filledMembers.students.length === 0 || filledMembers.teachers.length === 0) {
      addToast('กรุณากรอกรายชื่อนักเรียนอย่างน้อย 1 คน และครูผู้ฝึกสอนอย่างน้อย 1 คน', 'error');
      return;
    }
    if (estimatePayloadKB(filledMembers.students, filledMembers.teachers) > 850) {
      addToast('ขนาดไฟล์รูปภาพรวมเกินขีดจำกัด (850 KB) กรุณาลดจำนวนหรือขนาดรูปถ่าย', 'error');
      return;
    }
    setActiveStep(4);
  };

  const registrationTimelineSteps = [
    { step: 1, title: 'เลือกรายการแข่งขัน', subtitle: 'กำหนดกิจกรรมและระดับชั้นที่ต้องการส่งเข้าแข่งขัน' },
    ...(!skipSchoolStep
      ? [{ step: 2, title: 'สังกัดโรงเรียน & เครือข่าย', subtitle: 'ยืนยันข้อมูลสถานศึกษาและกลุ่มเครือข่ายต้นสังกัด' }]
      : []),
    { step: 3, title: 'รายชื่อนักเรียน ครู และรูปถ่าย', subtitle: 'กรอกผู้เข้าแข่งขัน ครูผู้ฝึกสอน และอัปโหลดรูปติดบัตร' },
    { step: 4, title: 'ตรวจสอบ & ยืนยันส่งสมัคร', subtitle: 'ทบทวนความถูกต้องก่อนส่งเข้าสู่ระบบ' },
  ].map((s, idx) => ({ ...s, displayStep: idx + 1 }));

  const payloadKB = estimatePayloadKB(filledMembers.students, filledMembers.teachers);
  const rawSchoolLabel = user?.schoolName || customSchoolName || '';
  const headerSchoolLabel = rawSchoolLabel
    ? (/^(โรงเรียน|ร\.ร\.)/.test(rawSchoolLabel.trim()) ? rawSchoolLabel.trim() : `โรงเรียน${rawSchoolLabel.trim()}`)
    : '';
  const headerNetworkLabel = user?.network || networkName || '';

  return (
    <div className="w-full py-2 sm:py-3 space-y-5">

      {/* Title Header with Signature Gradient Icon Badge & Right-Side School Identity */}
      <div className="border-b border-slate-200 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
            <UserPlus className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-emerald-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              <span>Competition Registration</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">ลงทะเบียนผู้แข่งขัน</h1>
            <p className="text-slate-600 text-sm sm:text-base font-sarabun">
              {isPrivilegedAdmin
                ? 'เลือกลงทะเบียนระดับกลุ่มเครือข่าย หรือบันทึกตัวแทนระดับเขตพื้นที่ (กรณีพิเศษ)'
                : 'ส่งรายชื่อนักเรียนเข้าแข่งขันระดับกลุ่มเครือข่าย เพื่อคัดเลือกตัวแทนสู่ระดับเขตพื้นที่'}
            </p>
          </div>
        </div>

        {(headerSchoolLabel || headerNetworkLabel) && (
          <div className="px-4 py-2.5 rounded-2xl bg-white/85 backdrop-blur-md border border-pink-200/80 shadow-xs flex items-center gap-3 self-start lg:self-auto shrink-0 max-w-full">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-500 via-rose-500 to-fuchsia-500 text-white shadow-sm shadow-pink-500/25 flex items-center justify-center shrink-0">
              <School className="w-5 h-5" />
            </div>
            <div className="text-left lg:text-right min-w-0">
              {headerSchoolLabel && (
                <p className="text-base sm:text-xl font-extrabold font-prompt text-pink-600 leading-tight truncate">
                  {headerSchoolLabel}
                </p>
              )}
              {headerNetworkLabel && (
                <p className="text-xs sm:text-sm font-semibold text-slate-600 font-sarabun mt-0.5 truncate">
                  กลุ่มเครือข่าย: {headerNetworkLabel}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3-Step Horizontal Process Timeline Cards */}
      <div className="relative">
        <div className="hidden sm:block absolute top-6 left-12 right-12 h-0.5 bg-gradient-to-r from-blue-300 via-emerald-200 to-slate-200 pointer-events-none" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 relative z-10">
          {[
            {
              num: '1',
              title: 'สมัครแข่งขัน',
              desc: 'กรอกรายชื่อนักเรียน ครู และรูปถ่าย',
              badge: 'ขั้นตอนของคุณตอนนี้',
              active: true,
              cardCls: 'bg-white/95 border-blue-200 shadow-sm ring-1 ring-blue-100',
              dotCls: 'bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-sm shadow-blue-500/30',
              badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
            },
            {
              num: '2',
              title: 'เครือข่ายอนุมัติ & ตัดสินผล',
              desc: 'แอดมินเครือข่ายตรวจรายชื่อและบันทึกคะแนน',
              badge: 'รอดำเนินการ',
              active: false,
              cardCls: 'bg-white/80 border-slate-200/80',
              dotCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
              badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            },
            {
              num: '3',
              title: 'แอดมินเครือข่ายโอนเข้าเขตฯ',
              desc: 'คัดเลือกผู้ชนะแต่ละกิจกรรมเข้าสู่ระดับเขตฯ',
              badge: 'สิทธิ์เครือข่าย',
              active: false,
              cardCls: 'bg-white/80 border-slate-200/80',
              dotCls: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
              badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
            },
          ].map((item) => (
            <div
              key={item.num}
              className={`rounded-2xl border p-3.5 sm:p-4 flex sm:flex-col items-start gap-3 sm:gap-2 backdrop-blur-sm transition-all ${item.cardCls}`}
            >
              <div className="flex items-center justify-between sm:w-full gap-2">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold font-prompt shrink-0 ${item.dotCls}`}>
                  {item.num}
                </div>
                <span className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border font-prompt whitespace-nowrap shrink-0 ${item.badgeCls}`}>
                  {item.badge}
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 sm:hidden mb-0.5">
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border font-prompt whitespace-nowrap shrink-0 ${item.badgeCls}`}>
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-800 font-prompt leading-snug">
                  {item.title}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 font-sarabun mt-0.5 leading-snug">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Unified Compact School & Registration Schedule Card */}
      <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xs p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs font-sarabun">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-500/20">
            <School className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-bold text-slate-900 font-prompt text-sm truncate">
                {user?.displayName || 'ผู้ดูแลระบบ'}
              </p>
              <span className="px-2 py-0.5 rounded-full text-[10.5px] bg-blue-50 text-blue-700 font-bold border border-blue-200 shrink-0 whitespace-nowrap">
                {roleMeta?.label || 'แอดมินโรงเรียน'}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {user?.schoolName
                ? `สังกัด: ${user.schoolName} (${user.network || ''})`
                : user?.network
                  ? `ดูแลกลุ่มเครือข่าย: ${user.network}`
                  : 'สิทธิ์ระดับเขตพื้นที่/ส่วนกลาง สามารถระบุโรงเรียนและระดับการสมัครได้'}
            </p>
          </div>
        </div>

        <div className={`px-3.5 py-2 rounded-xl border flex items-center justify-between lg:justify-end gap-3 shrink-0 ${isRegistrationClosed
          ? 'bg-amber-50/80 border-amber-200 text-amber-900'
          : 'bg-slate-50 border-slate-200/80 text-slate-700'
          }`}>
          <div className="flex items-center gap-2 min-w-0">
            <Clock className={`w-3.5 h-3.5 shrink-0 ${isRegistrationClosed ? 'text-amber-600' : 'text-blue-600'}`} />
            <div className="flex flex-col md:flex-row md:items-center md:gap-2 text-xs leading-tight">
              <span className="font-bold font-prompt whitespace-nowrap">
                {activeTargetStage === 'district' ? 'รับสมัครระดับเขตฯ:' : `รับสมัคร (${networkName || 'เครือข่าย'}):`}
              </span>
              <span className="text-slate-600 md:whitespace-nowrap">{activeRegWindow.rangeText}</span>
            </div>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold font-prompt shrink-0 whitespace-nowrap ${activeRegWindow.isOpen
            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            : 'bg-rose-100 text-rose-800 border border-rose-200'
            }`}>
            {activeRegWindow.statusLabel}
          </span>
        </div>
      </div>

      {/* Registration Locked Notice for School/Network Admin */}
      {isRegistrationClosed && !canBypassRegLock && (
        <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 border-2 border-amber-300 text-amber-900 space-y-2 shadow-xs">
          <div className="flex items-center gap-2.5 font-bold font-prompt text-amber-800 text-base">
            <Lock className="w-5 h-5 text-amber-600 shrink-0" />
            <span>ปิดรับสมัครผู้เข้าแข่งขัน ({activeRegWindow.statusLabel})</span>
          </div>
          <p className="text-xs sm:text-sm font-sarabun text-amber-800 leading-relaxed">
            {activeRegWindow.reason}
          </p>
          {activeRegWindow.rangeText && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold font-prompt border border-amber-300/80">
              <span>⏱️ กรอบเวลารับสมัคร: {activeRegWindow.rangeText}</span>
            </div>
          )}
        </div>
      )}

      {/* Privileged Override Notice for Network / District / Super Admin */}
      {isRegistrationClosed && canBypassRegLock && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-sarabun flex items-center gap-2.5 shadow-xs">
          <Shield className="w-4.5 h-4.5 text-blue-600 shrink-0" />
          <span>
            ขณะนี้อยู่นอกกรอบเวลารับสมัครทั่วไปแล้ว ({activeRegWindow.statusLabel}) แต่คุณเข้าถึงในฐานะ <strong>{roleMeta?.labelShort}</strong> สามารถลงทะเบียนกรณีพิเศษได้
          </span>
        </div>
      )}

      {/* Success Screen with Instant ID Card Printing */}
      {lastSubmittedEntry ? (
        <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-emerald-200 bg-white space-y-5 text-center shadow-sm">
          {/* Completed 4-Step Mini Timeline Strip */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 pb-1">
            {[1, 2, 3, 4].map((n, idx) => (
              <React.Fragment key={n}>
                <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-2xs">
                  <Check className="w-3.5 h-3.5" />
                </div>
                {idx < 3 && <div className="w-6 sm:w-10 h-0.5 bg-emerald-400 rounded-full" />}
              </React.Fragment>
            ))}
          </div>

          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 font-prompt">
              บันทึกข้อมูลลงทะเบียนเรียบร้อยแล้ว!
            </h2>
            <p className="text-sm text-slate-600 font-sarabun">
              รายการ: <strong className="text-slate-800">{lastSubmittedEntry.entry?.competitionName}</strong>
            </p>
            <p className="text-xs text-slate-500 font-sarabun">
              โรงเรียน {lastSubmittedEntry.entry?.schoolName} • นักเรียน {lastSubmittedEntry.entry?.students?.length || 1} คน • ครูผู้ฝึกสอน {lastSubmittedEntry.entry?.teachers?.length || 1} คน
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowIdCardModal(true)}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm font-prompt shadow-md flex items-center gap-2 cursor-pointer"
            >
              <CreditCard className="w-4.5 h-4.5" />
              <span>พิมพ์บัตรประจำตัวนักเรียน / ครู</span>
            </button>

            <button
              type="button"
              onClick={handleRegisterAnother}
              className="px-5 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-sm font-prompt flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ลงทะเบียนรายการอื่นเพิ่ม</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentPath(lastSubmittedEntry.stage === 'district' || (roleMeta?.tier ?? 0) < 2 ? '/participants' : '/network')}
              className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm font-prompt flex items-center gap-2 cursor-pointer"
            >
              <span>ดูรายชื่อทั้งหมด</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : isRegistrationClosed && !canBypassRegLock ? (
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-amber-200 bg-white/95 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="text-base sm:text-lg font-extrabold font-prompt text-slate-800">
              ยังไม่เปิดให้กรอกแบบฟอร์มลงทะเบียน ({activeRegWindow.statusLabel})
            </h3>
            <p className="text-xs sm:text-sm font-sarabun text-slate-600 leading-relaxed">
              {activeRegWindow.reason}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setCurrentPath('/competitions')}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt shadow-xs transition-colors cursor-pointer"
            >
              ดูรายการแข่งขันทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath('/participants')}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-prompt transition-colors cursor-pointer"
            >
              ตรวจสอบรายชื่อผู้สมัคร
            </button>
          </div>
        </div>
      ) : (
        /* Vertical 4-Step Interactive Timeline Card Flow */
        <form onSubmit={handleSubmit} className="space-y-1">
          {registrationTimelineSteps.map((stepMeta, idx) => {
            const isCompleted = activeStep > stepMeta.step;
            const isCurrent = activeStep === stepMeta.step;
            const isUpcoming = activeStep < stepMeta.step;
            const isLast = idx === registrationTimelineSteps.length - 1;

            return (
              <div key={stepMeta.step} className="flex gap-3 sm:gap-4 items-stretch">
                {/* Left Vertical Timeline Rail & Step Node */}
                <div className="flex flex-col items-center shrink-0 pt-4">
                  <button
                    type="button"
                    disabled={!isCompleted}
                    onClick={() => isCompleted && setActiveStep(stepMeta.step)}
                    title={isCompleted ? `ย้อนกลับไปแก้ไขขั้นตอนที่ ${stepMeta.step}` : stepMeta.title}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold font-prompt transition-all shrink-0 ${isCompleted
                      ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30 cursor-pointer hover:scale-105'
                      : isCurrent
                        ? 'bg-gradient-to-br from-blue-600 to-sky-500 text-white ring-4 ring-blue-100 shadow-md shadow-blue-500/25'
                        : 'bg-white text-slate-400 border-2 border-slate-200 cursor-default'
                      }`}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : stepMeta.displayStep}
                  </button>
                  {!isLast && (
                    <div
                      className={`w-0.5 flex-1 my-1.5 rounded-full transition-colors ${isCompleted ? 'bg-emerald-300' : isCurrent ? 'bg-blue-200' : 'bg-slate-200/80'
                        }`}
                    />
                  )}
                </div>

                {/* Right Timeline Card Body */}
                <div className={`flex-1 min-w-0 ${isLast ? '' : 'pb-3.5'}`}>
                  <div
                    className={`rounded-3xl border transition-all duration-200 ${isCurrent
                      ? 'bg-white/95 backdrop-blur-md border-blue-200 shadow-[0_14px_34px_-14px_rgba(37,99,235,0.2)] p-4 sm:p-6'
                      : isCompleted
                        ? 'bg-white/85 backdrop-blur-sm border-emerald-200/80 hover:border-emerald-300 p-3.5 sm:p-4 shadow-2xs'
                        : 'bg-white/65 backdrop-blur-xs border-slate-200/80 p-3.5 sm:p-4 opacity-80'
                      }`}
                  >
                    {/* Timeline Card Header */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[10.5px] font-extrabold font-prompt uppercase tracking-wider px-2 py-0.5 rounded-full border ${isCompleted
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : isCurrent
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}>
                            ขั้นตอนที่ {stepMeta.displayStep}
                          </span>
                          <h3 className={`font-extrabold font-prompt ${isCurrent ? 'text-base sm:text-lg text-slate-900' : 'text-sm text-slate-800'
                            }`}>
                            {stepMeta.title}
                          </h3>
                        </div>
                        {isCurrent && (
                          <p className="text-xs text-slate-500 font-sarabun mt-1">
                            {stepMeta.subtitle}
                          </p>
                        )}
                      </div>

                      {isCompleted && (
                        <button
                          type="button"
                          onClick={() => setActiveStep(stepMeta.step)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold font-prompt cursor-pointer shrink-0 transition-colors"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>แก้ไข</span>
                        </button>
                      )}
                    </div>

                  {/* ── STEP 1 CONTENT ── */}
                  {stepMeta.step === 1 && (
                    isCurrent ? (
                      <div className="mt-4 space-y-4">
                        {/* Mode Switcher when District Admin opens direct registration for specific competitions (School Admin / Public only, not Network Admin) */}
                        {!isPrivilegedAdmin && !isNetworkAdminOnly && directDistrictCompetitions.length > 0 && (
                          <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                            <p className="text-xs font-bold text-amber-900 font-prompt flex items-center gap-1.5">
                              <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>เลือกรูปแบบการลงทะเบียน (พบ {directDistrictCompetitions.length} รายการที่เขตฯ เปิดรับสมัครตรง)</span>
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-sarabun">
                              <button
                                type="button"
                                onClick={() => setRegTarget('network')}
                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  activeTargetStage === 'network'
                                    ? 'bg-white border-blue-400 text-blue-900 ring-2 ring-blue-100 font-bold shadow-2xs'
                                    : 'bg-white/60 border-amber-200/80 text-slate-600 hover:bg-white'
                                }`}
                              >
                                <div className="font-prompt">สมัครระดับกลุ่มเครือข่าย ({enabledCompetitions.length} รายการ)</div>
                                <div className="text-[11px] font-normal text-slate-500 mt-0.5">ขั้นตอนปกติ — แข่งคัดเลือกในเครือข่ายก่อนโอนเข้าเขต</div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setRegTarget('district')}
                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  activeTargetStage === 'district'
                                    ? 'bg-white border-amber-500 text-amber-950 ring-2 ring-amber-200 font-bold shadow-2xs'
                                    : 'bg-white/60 border-amber-200/80 text-slate-600 hover:bg-white'
                                }`}
                              >
                                <div className="font-prompt">สมัครตรงระดับเขต ({directDistrictCompetitions.length} รายการที่เขตฯ เปิดรับ)</div>
                                <div className="text-[11px] font-normal text-slate-500 mt-0.5">สำหรับรายการที่ไม่มีตัวแทนเครือข่าย ทุกโรงเรียนสมัครได้</div>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Part A: 1-Click Category Filter Grid with Colorful Gradient Icons */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700 font-prompt">
                              <Layers className="w-4 h-4 text-blue-600" />
                              <span>๑.๑ เลือกหมวดหมู่ / กลุ่มสาระ</span>
                            </span>
                            {(groupFilter !== 'ALL' || levelFilter !== 'ALL' || compSearch.trim()) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setGroupFilter('ALL');
                                  setLevelFilter('ALL');
                                  setCompSearch('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>ล้างตัวกรอง</span>
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                            {groupOptionsWithCount.map((opt) => {
                              const isActive = groupFilter === opt.key;
                              const meta = getCategoryMeta(opt.key);
                              const style = getCategoryCardStyle(opt.key);
                              const CatIcon = opt.key === 'ALL' ? LayoutGrid : (meta.icon || Layers);
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  title={opt.fullLabel || opt.label}
                                  onClick={() => setGroupFilter(opt.key)}
                                  className={`px-2.5 py-2 rounded-2xl border flex items-center gap-2 text-left transition-all duration-150 cursor-pointer group ${
                                    isActive
                                      ? `${style.activeBg} ${style.activeBorder} shadow-sm -translate-y-0.5`
                                      : `bg-white ${style.border} hover:shadow-xs hover:-translate-y-0.5 ${opt.count === 0 ? 'opacity-55' : ''}`
                                  }`}
                                >
                                  <span
                                    className={`w-7 h-7 rounded-full bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-xs ${style.iconShadow} group-hover:scale-105 transition-transform`}
                                  >
                                    <CatIcon className="w-3.5 h-3.5" strokeWidth={2.2} />
                                  </span>
                                  <span className={`font-prompt text-xs font-extrabold truncate flex-1 text-slate-800 ${style.titleHover} transition-colors`}>
                                    {opt.label}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono leading-none border shrink-0 ${
                                      isActive ? style.activePill : style.pill
                                    }`}
                                  >
                                    {opt.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Part B: 1-Click Grade Level Filter Pills with Icons */}
                        <div className="space-y-2.5 pt-3 border-t border-slate-100">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-800 font-prompt">
                            <GraduationCap className="w-4 h-4 text-indigo-600" />
                            <span>๑.๒ เลือกระดับชั้น</span>
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                            {levelOptionsWithCount.map((opt) => {
                              const isActive = levelFilter === opt.key;
                              const LvlIcon = GRADE_ICON_MAP[opt.key] || GraduationCap;
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => setLevelFilter(opt.key)}
                                  className={`px-2.5 py-2 rounded-2xl text-xs font-bold transition-all duration-150 cursor-pointer flex items-center justify-between gap-1.5 border group ${
                                    isActive
                                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm border-indigo-600 -translate-y-0.5'
                                      : opt.count === 0
                                      ? 'bg-slate-50 text-slate-400 border-slate-200/70 hover:bg-slate-100'
                                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 hover:-translate-y-0.5'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                      isActive
                                        ? 'bg-white/20 text-white'
                                        : opt.count === 0
                                        ? 'bg-slate-100 text-slate-400'
                                        : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                                    }`}>
                                      <LvlIcon className="w-3.5 h-3.5" />
                                    </span>
                                    <span className="truncate font-prompt">{opt.label}</span>
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none shrink-0 ${
                                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                                  }`}>
                                    {opt.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Part C: Competition Selector + Inline Quick Search */}
                        <div className="space-y-2.5 pt-3 border-t border-slate-100">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 font-prompt">
                                <Trophy className="w-4 h-4 text-blue-600" />
                                <span>๑.๓ เลือกรายการแข่งขัน *</span>
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                                พบ {filteredEnabledComps.length} รายการ
                              </span>
                            </div>

                            <div className="relative sm:w-64">
                              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                type="text"
                                placeholder="ค้นหาชื่อหรือรหัสรายการ..."
                                value={compSearch}
                                onChange={(e) => setCompSearch(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white font-sarabun"
                              />
                            </div>
                          </div>

                          {isSelectedCompDisabled && (
                            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-sarabun flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                              <span>
                                รายการ <strong>{selectedComp.name}</strong> ถูกผู้ดูแลระบบปิดรับสมัครชั่วคราว กรุณาเลือกรายการแข่งขันอื่นที่เปิดใช้งานอยู่
                              </span>
                            </div>
                          )}

                          {loading && enabledCompetitions.length === 0 ? (
                            <div className="p-6 rounded-2xl bg-blue-50/60 border border-blue-100 text-blue-700 text-xs sm:text-sm font-sarabun flex items-center justify-center gap-2.5">
                              <span className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                              <span className="font-prompt font-bold">กำลังโหลดรายการแข่งขัน...</span>
                            </div>
                          ) : enabledCompetitions.length === 0 ? (
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-sarabun flex items-start gap-2.5">
                              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold font-prompt text-amber-900">ยังไม่มีรายการแข่งขันที่เปิดรับสมัครในขณะนี้</p>
                                <p className="text-amber-800 mt-0.5">ผู้ดูแลระบบอยู่ระหว่างเตรียมนำเข้ารายการแข่งขันชุดใหม่</p>
                              </div>
                            </div>
                          ) : filteredEnabledComps.length === 0 ? (
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-sarabun flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2">
                                <AlertCircle className="w-4.5 h-4.5 text-amber-600 shrink-0" />
                                <span>ไม่พบรายการแข่งขันตามหมวดหมู่และระดับชั้นที่เลือก</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setGroupFilter('ALL');
                                  setLevelFilter('ALL');
                                  setCompSearch('');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold font-prompt text-xs cursor-pointer self-start sm:self-auto"
                              >
                                แสดงทุกรายการ
                              </button>
                            </div>
                          ) : (
                            <select
                              value={isSelectedCompDisabled ? '' : selectedCompId}
                              onChange={(e) => setSelectedCompId(e.target.value)}
                              className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 focus:bg-white font-sarabun"
                              required
                            >
                              {isSelectedCompDisabled && (
                                <option value="" disabled>-- กรุณาเลือกรายการแข่งขันที่เปิดใช้งาน --</option>
                              )}
                              {groupedEnabledComps.map(([grpName, compsInGrp]) => (
                                <optgroup key={grpName} label={grpName}>
                                  {compsInGrp.map((comp) => (
                                    <option key={comp.id} value={comp.id}>
                                      [{comp.level}] {comp.code} - {comp.name} ({getCompetitionStageMeta(comp.competitionLevel || 'district').shortLabel}){registeredCompIdsSet.has(comp.id) ? ' ✓ [สมัครแล้ว]' : ''}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          )}

                          {existingDuplicateEntry && (
                            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-sarabun flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex items-start gap-2">
                                <AlertCircle className="w-4.5 h-4.5 text-rose-600 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-bold font-prompt text-rose-800">
                                    โรงเรียน {customSchoolName} ได้ลงทะเบียนรายการนี้ไปแล้ว (ห้ามสมัครซ้ำ)
                                  </p>
                                  <p className="text-rose-700 mt-0.5">
                                    1 โรงเรียนสมัครได้ 1 ทีมต่อรายการ • หากต้องการเปลี่ยนตัวนักเรียน/ครู หรือรูปถ่าย กรุณาแก้ไขที่รายการเดิม
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setCurrentPath(activeTargetStage === 'district' || (roleMeta?.tier ?? 0) < 2 ? '/participants' : '/network')}
                                className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold font-prompt text-xs cursor-pointer shrink-0 self-start sm:self-auto"
                              >
                                ไปแก้ไขรายชื่อเดิม →
                              </button>
                            </div>
                          )}

                          {selectedComp && !isSelectedCompDisabled && filteredEnabledComps.length > 0 && (() => {
                            const selMeta = getCategoryMeta(selectedComp.group);
                            const selStyle = getCategoryCardStyle(selectedComp.group);
                            const SelIcon = selMeta.icon || Layers;
                            return (
                              <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 flex flex-wrap items-center justify-between gap-2 text-xs font-sarabun">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <span className={`w-8 h-8 rounded-full bg-gradient-to-br ${selStyle.circleGrad} text-white flex items-center justify-center shrink-0 shadow-xs ${selStyle.iconShadow}`}>
                                    <SelIcon className="w-4 h-4" strokeWidth={2.2} />
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono font-bold text-[11px]">
                                    {selectedComp.code}
                                  </span>
                                  <span className="font-bold text-slate-800">{selectedComp.group}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-white text-indigo-700 border border-indigo-200 font-bold text-[11px]">
                                    {selectedComp.level}
                                  </span>
                                </div>
                                <span className="text-blue-800 font-bold font-prompt text-[11px]">
                                  โควต้า: นักเรียนสูงสุด {selectedComp.maxParticipantsPerSchool || 1} คน • ครู {selectedComp.maxTeachersPerSchool || 1} คน
                                </span>
                              </div>
                            );
                          })()}
                        </div>

                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={handleNextFromStep1}
                            disabled={Boolean(existingDuplicateEntry && !canPickMultipleSchools)}
                            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm font-prompt shadow-sm transition-colors ${
                              existingDuplicateEntry && !canPickMultipleSchools
                                ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                                : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                            }`}
                          >
                            <span>
                              {existingDuplicateEntry && !canPickMultipleSchools
                                ? 'สมัครรายการนี้แล้ว (ห้ามซ้ำ)'
                                : existingDuplicateEntry && canPickMultipleSchools
                                ? 'ขั้นตอนถัดไป (เลือกโรงเรียนอื่น)'
                                : 'ขั้นตอนถัดไป'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : isCompleted ? (
                        <div className="mt-2 pt-2 border-t border-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs font-sarabun">
                          <p className="font-bold text-slate-800 truncate">
                            [{selectedComp?.level || '-'}] {selectedComp?.code ? `${selectedComp.code} - ` : ''}{selectedComp?.name || 'ยังไม่เลือกรายการ'}
                          </p>
                          {selectedComp && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10.5px] font-bold shrink-0">
                              นักเรียน {selectedComp.maxParticipantsPerSchool || 1} / ครู {selectedComp.maxTeachersPerSchool || 1}
                            </span>
                          )}
                        </div>
                      ) : null
                    )}

                    {/* ── STEP 2 CONTENT ── */}
                    {stepMeta.step === 2 && (
                      isCurrent ? (
                        <div className="mt-4 space-y-4">
                          {isPrivilegedAdmin && (
                            <div className="space-y-2 pb-3 border-b border-slate-100">
                              <label className="text-xs sm:text-sm font-bold text-slate-800 font-prompt block">
                                ระดับการส่งรายชื่อ (สำหรับผู้ดูแลระดับเขต/สูงสุด)
                              </label>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-sarabun">
                                <button
                                  type="button"
                                  onClick={() => setRegTarget('network')}
                                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${regTarget === 'network'
                                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-200 font-bold'
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                >
                                  <div className="font-prompt">ระดับกลุ่มเครือข่าย (ขั้นตอนปกติ)</div>
                                  <div className="text-[11px] font-normal text-slate-500 mt-0.5">แข่งขันคัดเลือกในกลุ่มเครือข่ายก่อนโอนเข้าเขต</div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRegTarget('district')}
                                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${regTarget === 'district'
                                    ? 'bg-blue-50 border-blue-400 text-blue-900 ring-2 ring-blue-200 font-bold'
                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                >
                                  <div className="font-prompt">ระดับเขตพื้นที่โดยตรง (กรณีพิเศษ)</div>
                                  <div className="text-[11px] font-normal text-slate-500 mt-0.5">เพิ่มตัวแทนเข้าแข่งระดับเขตโดยตรง</div>
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 font-prompt">
                              <Building2 className="w-4 h-4 text-blue-600" />
                              <span>โรงเรียนต้นสังกัด &amp; กลุ่มเครือข่าย *</span>
                            </label>
                            {(isSchoolAdminOnly || isNetworkAdminOnly) && (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                                <Lock className="w-3.5 h-3.5 text-blue-600" />
                                <span>{isSchoolAdminOnly ? 'ระบุตามโรงเรียนของคุณ' : `ล็อกกลุ่ม ${user?.network}`}</span>
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <select
                                value={selectedSchoolId}
                                onChange={(e) => setSelectedSchoolId(e.target.value)}
                                disabled={isSchoolAdminOnly && !!user?.schoolName}
                                className={`w-full px-4 py-3 rounded-2xl border text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun ${isSchoolAdminOnly && user?.schoolName ? 'bg-slate-100 border-slate-200 cursor-not-allowed font-bold' : 'bg-slate-50 border-slate-200 focus:bg-white'
                                  }`}
                              >
                                {availableSchools.map((sch) => (
                                  <option key={sch.id} value={sch.id}>{sch.name}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <input
                                type="text"
                                value={networkName}
                                onChange={(e) => setNetworkName(e.target.value)}
                                disabled={isSchoolAdminOnly || isNetworkAdminOnly}
                                className={`w-full px-4 py-3 rounded-2xl border text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun ${isSchoolAdminOnly || isNetworkAdminOnly ? 'bg-slate-100 border-slate-200 cursor-not-allowed font-bold' : 'bg-slate-50 border-slate-200 focus:bg-white'
                                  }`}
                                placeholder="กลุ่มเครือข่ายโรงเรียน"
                                required
                              />
                            </div>
                          </div>

                          <div className="pt-1 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveStep(1)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                            >
                              <ArrowLeft className="w-4 h-4" />
                              <span>ย้อนกลับ</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleNextFromStep2}
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-sm cursor-pointer transition-colors"
                            >
                              <span>ยืนยันสังกัด &amp; ถัดไป</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : isCompleted ? (
                        <div className="mt-2 pt-2 border-t border-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs font-sarabun">
                          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                            <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>{customSchoolName || '-'} • {networkName || '-'}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold">
                            {isPrivilegedAdmin && regTarget === 'district' ? 'ระดับเขตพื้นที่' : 'ระดับกลุ่มเครือข่าย'}
                          </span>
                        </div>
                      ) : isUpcoming ? (
                        <p className="mt-1.5 text-[11px] text-slate-400 font-sarabun truncate">
                          {customSchoolName ? `เตรียมส่งในนาม: ${customSchoolName} (${networkName})` : 'รอระบุโรงเรียนและกลุ่มเครือข่าย'}
                        </p>
                      ) : null
                    )}

                    {/* ── STEP 3 CONTENT ── */}
                    {stepMeta.step === 3 && (
                      isCurrent ? (
                        <div className="mt-4 space-y-4">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 font-prompt">
                              <User className="w-4 h-4 text-blue-600" />
                              <span>ข้อมูลนักเรียน ครูผู้ฝึกสอน และรูปถ่ายสำหรับพิมพ์บัตร *</span>
                            </label>
                            <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                              กรอกแล้ว: นักเรียน {filledMembers.students.length} คน • ครู {filledMembers.teachers.length} คน
                            </span>
                          </div>

                          {/* Quick Reuse from School Member Bank */}
                          {(schoolMemberBank.students.length > 0 || schoolMemberBank.teachers.length > 0) && (
                            <div className="p-3.5 rounded-2xl bg-sky-50/75 border border-sky-200/80 space-y-2 text-xs">
                              <p className="font-bold font-prompt text-sky-900 flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-sky-600" />
                                <span>ดึงรายชื่อนักเรียน/ครูที่โรงเรียนเคยกรอกไว้แล้ว (คลิกเพื่อใส่ชื่อและรูปอัตโนมัติ)</span>
                              </p>
                              {schoolMemberBank.students.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-500">นักเรียนเดิม:</span>
                                  {schoolMemberBank.students.slice(0, 12).map((s) => (
                                      <button
                                        key={s.name}
                                        type="button"
                                        onClick={() => handleQuickInsertStudent(s)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-sarabun cursor-pointer transition-colors"
                                      >
                                        <span>+ {s.name}</span>
                                        {s.photo && <Camera className="w-3 h-3 shrink-0" />}
                                      </button>
                                  ))}
                                </div>
                              )}
                              {schoolMemberBank.teachers.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-500">ครูเดิม:</span>
                                  {schoolMemberBank.teachers.slice(0, 12).map((t) => (
                                    <button
                                      key={t.name}
                                      type="button"
                                      onClick={() => handleQuickInsertTeacher(t)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold font-sarabun cursor-pointer transition-colors"
                                    >
                                      <span>+ {t.name}</span>
                                      {t.photo && <Camera className="w-3 h-3 shrink-0" />}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Schedule Time Conflict Warning */}
                          {timeConflicts.length > 0 && (
                            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-sarabun flex items-start gap-2.5">
                              <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                              <div className="space-y-0.5">
                                <p className="font-bold font-prompt text-amber-900">
                                  พบเวลาแข่งขันชนกันกับกิจกรรมอื่นที่ลงสมัครไว้แล้ว
                                </p>
                                {timeConflicts.map((c, idx) => (
                                  <p key={idx}>
                                    • <strong>{c.person}</strong> ลงแข่ง &quot;{c.otherComp}&quot; เวลา {c.time} น. ตรงกัน
                                  </p>
                                ))}
                              </div>
                            </div>
                          )}

                          <TeamMembersEditor
                            maxStudents={selectedComp?.maxParticipantsPerSchool || 1}
                            maxTeachers={selectedComp?.maxTeachersPerSchool || 1}
                            students={students}
                            setStudents={setStudents}
                            teachers={teachers}
                            setTeachers={setTeachers}
                            defaultLevel={selectedComp?.level || ''}
                          />

                          <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setActiveStep(skipSchoolStep ? 1 : 2)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                            >
                              <ArrowLeft className="w-4 h-4" />
                              <span>ย้อนกลับ</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleNextFromStep3}
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-sm cursor-pointer transition-colors"
                            >
                              <span>ตรวจสอบข้อมูลและยืนยัน</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : isCompleted ? (
                        <div className="mt-2 pt-2 border-t border-emerald-100 text-xs font-sarabun text-slate-700 space-y-1">
                          <p className="font-bold text-slate-800">
                            นักเรียน {filledMembers.students.length} คน • ครูผู้ฝึกสอน {filledMembers.teachers.length} คน
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {filledMembers.students.map(s => s.name).join(', ')}
                          </p>
                        </div>
                      ) : isUpcoming ? (
                        <p className="mt-1.5 text-[11px] text-slate-400 font-sarabun">
                          กรอกรายชื่อนักเรียน (สูงสุด {selectedComp?.maxParticipantsPerSchool || 1} คน) และครู (สูงสุด {selectedComp?.maxTeachersPerSchool || 1} คน)
                        </p>
                      ) : null
                    )}

                    {/* ── STEP 4 CONTENT ── */}
                    {stepMeta.step === 4 && (
                      isCurrent ? (
                        <div className="mt-4 space-y-4">
                          {/* Review Summary Card */}
                          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-3 text-xs font-sarabun">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200/80">
                              <div>
                                <p className="text-[11px] text-slate-400 font-bold uppercase font-prompt">รายการแข่งขัน</p>
                                <p className="font-bold text-slate-900 font-prompt mt-0.5">
                                  {selectedComp?.code ? `[${selectedComp.code}] ` : ''}{selectedComp?.name} ({selectedComp?.level})
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] text-slate-400 font-bold uppercase font-prompt">โรงเรียน &amp; เครือข่าย</p>
                                <p className="inline-flex items-center gap-1.5 font-bold text-slate-900 font-prompt mt-0.5">
                                  <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  <span>{customSchoolName} • {networkName}</span>
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <p className="text-[11px] font-bold text-blue-700 font-prompt flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5" />
                                  <span>นักเรียนผู้เข้าแข่งขัน ({filledMembers.students.length} คน)</span>
                                </p>
                                <div className="space-y-1.5">
                                  {filledMembers.students.map((st, sIdx) => (
                                    <div key={sIdx} className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200/80">
                                      {st.photo ? (
                                        <img src={st.photo} alt={st.name} className="w-7 h-7 rounded-lg object-cover shrink-0 border border-slate-200" />
                                      ) : (
                                        <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-[10px] font-bold shrink-0">
                                          {sIdx + 1}
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <p className="font-bold text-slate-800 truncate">{st.name}</p>
                                        {st.level && <p className="text-[10.5px] text-slate-400">{st.level}</p>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <p className="text-[11px] font-bold text-emerald-700 font-prompt flex items-center gap-1">
                                  <User className="w-3.5 h-3.5" />
                                  <span>ครูผู้ฝึกสอน ({filledMembers.teachers.length} คน)</span>
                                </p>
                                <div className="space-y-1.5">
                                  {filledMembers.teachers.map((tc, tIdx) => (
                                    <div key={tIdx} className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200/80">
                                      {tc.photo ? (
                                        <img src={tc.photo} alt={tc.name} className="w-7 h-7 rounded-lg object-cover shrink-0 border border-slate-200" />
                                      ) : (
                                        <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                                          {tIdx + 1}
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <p className="font-bold text-slate-800 truncate">{tc.name}</p>
                                        {tc.phone && <p className="text-[10.5px] text-slate-400">โทร {tc.phone}</p>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
                              <span>ขนาดข้อมูลรูปถ่ายรวม: <strong className={payloadKB > 850 ? 'text-rose-600' : 'text-emerald-700'}>{payloadKB} KB</strong> / 850 KB</span>
                              <span>สถานะหลังส่ง: <strong>{(isNetworkAdminOnly || isPrivilegedAdmin) ? 'อนุมัติอัตโนมัติ' : 'ส่งให้แอดมินเครือข่ายอนุมัติ'}</strong></span>
                            </div>
                          </div>

                          {/* Final Submit Actions */}
                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setActiveStep(3)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                            >
                              <ArrowLeft className="w-4 h-4" />
                              <span>กลับไปแก้ไข</span>
                            </button>

                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => setCurrentPath('/competitions')}
                                className="px-4 py-2.5 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="submit"
                                disabled={isSubmitting || (isRegistrationClosed && !canBypassRegLock) || isSelectedCompDisabled || enabledCompetitions.length === 0}
                                className={`px-6 py-2.5 rounded-full font-bold text-xs sm:text-sm shadow-md flex items-center gap-2 transition-colors ${(isRegistrationClosed && !canBypassRegLock) || isSelectedCompDisabled
                                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                                  : 'bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white cursor-pointer'
                                  }`}
                              >
                                {isRegistrationClosed && !canBypassRegLock ? (
                                  <>
                                    <Lock className="w-4 h-4" />
                                    <span>{activeRegWindow.statusLabel}</span>
                                  </>
                                ) : isSubmitting ? (
                                  'กำลังลงทะเบียน...'
                                ) : (
                                  <>
                                    <Send className="w-4 h-4" />
                                    <span>{regTarget === 'district' && isPrivilegedAdmin ? 'บันทึกเข้าเขตพื้นที่' : 'ส่งสมัครเข้ากลุ่มเครือข่าย'}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : isUpcoming ? (
                        <p className="mt-1.5 text-[11px] text-slate-400 font-sarabun">
                          ตรวจสอบรายชื่อนักเรียน ครู และยืนยันส่งใบสมัครเข้าสู่ระบบกลุ่มเครือข่าย
                        </p>
                      ) : null
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </form>
      )}

      <IdCardPrintModal
        isOpen={showIdCardModal && !!lastSubmittedEntry?.entry}
        onClose={() => setShowIdCardModal(false)}
        entries={lastSubmittedEntry?.entry ? [lastSubmittedEntry.entry] : []}
        stageLabel={
          lastSubmittedEntry?.stage === 'district'
            ? 'ระดับเขตพื้นที่การศึกษา'
            : 'ระดับกลุ่มเครือข่าย'
        }
        settings={settings}
        competitions={competitions}
      />
    </div>
  );
};

export default PublicRegistration;
