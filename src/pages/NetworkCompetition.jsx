import React, { useState, useMemo, useEffect } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition, getTopScoreTieInfo } from '../context/CompetitionContext';
import { computeAwardLevel } from '../firebase/firestore';
import { useToast } from '../context/ToastContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import TeamMembersEditor from '../components/TeamMembersEditor';
import IdCardPrintModal from '../components/IdCardPrintModal';
import NetworkScheduleControl from '../components/NetworkScheduleControl';
import NetworkUsersAndScorers from '../components/NetworkUsersAndScorers';
import NetworkDashboardOverview from '../components/NetworkDashboardOverview';
import DirectOfflineRepModal from '../components/DirectOfflineRepModal';
import networkHeroBg from '../assets/network-hero-bg.webp';
import { getNetworkScheduleStatus } from '../utils/scheduleUtils';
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
  Building2, UserPlus, Trophy, Award, CheckCircle2, Send,
  ArrowRight, Users, Filter, Search, ChevronDown, Star,
  AlertCircle, ClipboardList, XCircle, Edit3, BarChart2,
  Layers, Lock, School, RotateCcw, Printer, CreditCard, Camera, X, Save,
  Calendar, Clock, UserCheck, UserCog, Medal, Check, Megaphone, Undo2,
  ShieldCheck, ChevronRight, FileCheck2, AlertTriangle
} from 'lucide-react';

// ────────────────────────────────────────────────────────────
// Constants
// ────────────────────────────────────────────────────────────
const STATUS_MAP = {
  pending:  { label: 'รอการอนุมัติ',  bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200',  icon: AlertCircle },
  approved: { label: 'อนุมัติแล้ว',   bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', icon: CheckCircle2 },
  rejected: { label: 'ไม่อนุมัติ',    bg: 'bg-red-50',     text: 'text-red-600',     border: 'border-red-200',     icon: XCircle },
};

const AWARD_MAP = {
  'เหรียญทอง':          'bg-amber-50 text-amber-700 border-amber-300',
  'เหรียญเงิน':        'bg-slate-100 text-slate-600 border-slate-300',
  'เหรียญทองแดง':      'bg-orange-50 text-orange-700 border-orange-300',
  'เข้าร่วม':          'bg-slate-50 text-slate-500 border-slate-200',
  'เข้าร่วมการแข่งขัน': 'bg-slate-50 text-slate-500 border-slate-200',
};

// ────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const cfg = STATUS_MAP[status] || STATUS_MAP.pending;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <Icon className="w-3 h-3 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
};

const AwardBadge = ({ level }) => {
  const medalColor =
    level === 'เหรียญทอง'
      ? 'text-amber-500'
      : level === 'เหรียญเงิน'
      ? 'text-slate-400'
      : 'text-orange-500';
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${AWARD_MAP[level] || 'bg-slate-50 text-slate-500 border-slate-200'}`}>
      <Medal className={`w-3 h-3 shrink-0 ${medalColor}`} />
      <span>{level}</span>
    </span>
  );
};

const groupItemsByCategory = (items = [], getGroup) => {
  const map = new Map();
  items.forEach((item) => {
    const grp = getGroup(item) || 'อื่นๆ';
    if (!map.has(grp)) map.set(grp, []);
    map.get(grp).push(item);
  });
  const ordered = [];
  COMPETITION_GROUPS.forEach((g) => {
    if (map.has(g)) ordered.push({ group: g, items: map.get(g) });
  });
  map.forEach((groupItems, grp) => {
    if (!COMPETITION_GROUPS.includes(grp)) ordered.push({ group: grp, items: groupItems });
  });
  return ordered;
};

// ────────────────────────────────────────────────────────────
// TAB 1: REGISTRATION — School Admin ลงทะเบียน | Network Admin อนุมัติ
// ────────────────────────────────────────────────────────────
const TabRegistration = ({ selectedNetwork, effectiveRole, user, onOpenSchedule }) => {
  const { addToast, confirmDialog } = useToast();
  const { roleMeta } = useAuth();
  const {
    competitions,
    enabledCompetitions,
    schools,
    networkRegistrations,
    addNetworkRegistration,
    updateNetworkRegistration,
    deleteNetworkRegistration,
    systemLocks,
    networkSchedules,
    settings
  } = useCompetition();

  const groupedEnabledComps = useMemo(() => {
    const map = {};
    enabledCompetitions.forEach((c) => {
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
  }, [enabledCompetitions]);

  const isSchool  = effectiveRole === ROLES.SCHOOL_ADMIN;
  const isNetwork = [ROLES.NETWORK_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.CENTRAL_ADMIN, ROLES.SUPER_ADMIN].includes(effectiveRole);
  const isAdminOverride = isNetwork || (roleMeta?.tier ?? 1) >= 3;

  const netSchedule = useMemo(
    () => getNetworkScheduleStatus(networkSchedules, selectedNetwork, systemLocks),
    [networkSchedules, selectedNetwork, systemLocks]
  );

  const isRegistrationLocked = !netSchedule.registration.isOpen && !isAdminOverride;
  const isEditLocked = !netSchedule.edit.isOpen && !isAdminOverride;

  const schoolsInSelectedNetwork = useMemo(
    () => schools.filter(s => s.network === selectedNetwork),
    [schools, selectedNetwork]
  );

  // Use logged-in user's school for School Admin; allow picking school in network for Network/District Admin
  const userSchool = useMemo(() => {
    if (isSchool && user?.schoolName) {
      return schools.find(s => s.name === user.schoolName || s.id === user.schoolId) || {
        id: user.schoolId || `sch-${user.schoolName}`,
        name: user.schoolName,
        network: user.network || selectedNetwork,
      };
    }
    return schoolsInSelectedNetwork[0] || null;
  }, [isSchool, user, schools, schoolsInSelectedNetwork, selectedNetwork]);

  const [showForm, setShowForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterGroup, setFilterGroup] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [formGroupFilter, setFormGroupFilter] = useState('ALL');
  const [formCompSearch, setFormCompSearch] = useState('');
  const [form, setForm] = useState({
    competitionId: '',
    schoolId: userSchool?.id || '',
    schoolName: userSchool?.name || '',
    network: selectedNetwork,
  });
  const [students, setStudents] = useState(() => [createEmptyStudent()]);
  const [teachers, setTeachers] = useState(() => [createEmptyTeacher()]);
  const [idCardEntries, setIdCardEntries] = useState(null);
  const [editingReg, setEditingReg] = useState(null);
  const [editStudents, setEditStudents] = useState([]);
  const [editTeachers, setEditTeachers] = useState([]);

  const selectedFormComp = useMemo(
    () => enabledCompetitions.find(c => c.id === form.competitionId) || competitions.find(c => c.id === form.competitionId),
    [enabledCompetitions, competitions, form.competitionId]
  );

  // Sync dynamic student/teacher slot count when competition selection changes
  useEffect(() => {
    if (!selectedFormComp) return;
    const targetStudents = getInitialSlotCount(selectedFormComp.maxParticipantsPerSchool || 1, 6);
    const targetTeachers = getInitialSlotCount(selectedFormComp.maxTeachersPerSchool || 1, 4);
    setStudents(prev =>
      resizeMemberSlots(prev, targetStudents, () => createEmptyStudent(selectedFormComp.level || ''))
    );
    setTeachers(prev => resizeMemberSlots(prev, targetTeachers, createEmptyTeacher));
  }, [selectedFormComp?.id, selectedFormComp?.maxParticipantsPerSchool, selectedFormComp?.maxTeachersPerSchool, selectedFormComp?.level]);

  useEffect(() => {
    setForm(f => ({
      ...f,
      network: selectedNetwork,
      schoolId: userSchool?.id || '',
      schoolName: userSchool?.name || '',
    }));
  }, [selectedNetwork, userSchool]);

  const compGroupById = useMemo(
    () => new Map((competitions || []).map((c) => [c.id, c.group || 'อื่นๆ'])),
    [competitions]
  );

  const getRegGroup = (r) => r?.competitionGroup || compGroupById.get(r?.competitionId) || 'อื่นๆ';

  const networkRegBase = useMemo(
    () => networkRegistrations.filter((r) => r.network === selectedNetwork),
    [networkRegistrations, selectedNetwork]
  );

  const availableGroups = useMemo(
    () =>
      groupItemsByCategory(networkRegBase, getRegGroup).map(({ group, items }) => ({
        name: group,
        count: items.length,
      })),
    [networkRegBase, compGroupById]
  );

  const filtered = useMemo(() => {
    let list = networkRegBase;
    if (filterGroup !== 'ALL') list = list.filter((r) => getRegGroup(r) === filterGroup);
    if (filterStatus !== 'all') list = list.filter((r) => r.status === filterStatus);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter((r) =>
        (r.studentName || '').toLowerCase().includes(q) ||
        (r.schoolName || '').toLowerCase().includes(q) ||
        (r.competitionName || '').toLowerCase().includes(q) ||
        getRegGroup(r).toLowerCase().includes(q)
      );
    }
    return list;
  }, [networkRegBase, filterGroup, filterStatus, searchQuery, compGroupById]);

  const groupedFiltered = useMemo(
    () => groupItemsByCategory(filtered, getRegGroup),
    [filtered, compGroupById]
  );

  const printableFiltered = useMemo(
    () => (isNetwork ? filtered : filtered.filter((r) => isSchool && r.schoolName === userSchool?.name)),
    [filtered, isNetwork, isSchool, userSchool?.name]
  );

  const activeChosenSchool = isSchool
    ? userSchool
    : schoolsInSelectedNetwork.find(s => s.id === form.schoolId) || userSchool;

  const chosenSchoolRegCompIds = useMemo(() => {
    const sId = activeChosenSchool?.id;
    const sName = activeChosenSchool?.name || form.schoolName;
    return new Set(
      networkRegistrations
        .filter(
          r =>
            r.status !== 'rejected' &&
            ((sId && r.schoolId && r.schoolId === sId) || (sName && r.schoolName === sName))
        )
        .map(r => r.competitionId)
        .filter(Boolean)
    );
  }, [networkRegistrations, activeChosenSchool, form.schoolName]);

  const isFormDuplicate = Boolean(form.competitionId && chosenSchoolRegCompIds.has(form.competitionId));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isRegistrationLocked) {
      addToast('ระบบปิดรับการลงทะเบียนตามกรอบเวลาแล้ว', 'error');
      return;
    }
    const flattened = flattenMembersForLegacyFields(students, teachers);
    if (!form.competitionId || flattened.students.length === 0 || flattened.teachers.length === 0) {
      addToast('กรุณาเลือกรายการ และกรอกชื่อนักเรียนอย่างน้อย 1 คน กับครูอย่างน้อย 1 คน', 'error');
      return;
    }
    if (isFormDuplicate) {
      addToast(`โรงเรียน ${activeChosenSchool?.name || form.schoolName} ได้ลงทะเบียนรายการนี้ไปแล้ว (ห้ามสมัครซ้ำ)`, 'error');
      return;
    }
    if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
      addToast('ขนาดไฟล์รูปภาพรวมเกิน 850 KB กรุณาลดจำนวนหรือขนาดรูปถ่าย', 'error');
      return;
    }
    const comp = selectedFormComp;
    const chosenSchool = activeChosenSchool;

    const autoApprove = isNetwork;
    try {
      await addNetworkRegistration({
        competitionId: form.competitionId,
        competitionName: comp ? `${comp.name} (${comp.level})` : '',
        competitionCode: comp?.code || '',
        group: comp?.group || '',
        network: selectedNetwork,
        schoolId: chosenSchool?.id || '',
        schoolName: chosenSchool?.name || form.schoolName,
        ...flattened,
        status: autoApprove ? 'approved' : 'pending',
        approvedAt: autoApprove ? new Date().toISOString() : null,
      });
      addToast(
        autoApprove
          ? 'ลงทะเบียนผู้แข่งขันเข้ากลุ่มเครือข่ายเรียบร้อยแล้ว (อนุมัติอัตโนมัติ)'
          : 'ลงทะเบียนเรียบร้อยแล้ว รอการอนุมัติจากแอดมินกลุ่มเครือข่าย',
        'success'
      );
      setShowForm(false);
      setForm(f => ({ ...f, competitionId: '' }));
      setStudents([createEmptyStudent()]);
      setTeachers([createEmptyTeacher()]);
    } catch (err) {
      addToast(err?.message || 'เกิดข้อผิดพลาดในการลงทะเบียน', 'error');
    }
  };

  const openEditMembersModal = (reg) => {
    if (isEditLocked) {
      addToast(netSchedule.edit.reason || 'ปิดการแก้ไขรายชื่อนักเรียนและครูตามกรอบเวลาแล้ว', 'error');
      return;
    }
    const normalized = normalizeEntryMembers(reg, true);
    setEditingReg(reg);
    setEditStudents(normalized.students);
    setEditTeachers(normalized.teachers);
  };

  const handleSaveEditMembers = async (e) => {
    e.preventDefault();
    if (!editingReg) return;
    if (isEditLocked) {
      addToast(netSchedule.edit.reason || 'ปิดการแก้ไขรายชื่อนักเรียนและครูตามกรอบเวลาแล้ว', 'error');
      setEditingReg(null);
      return;
    }
    const flattened = flattenMembersForLegacyFields(editStudents, editTeachers);
    if (flattened.students.length === 0 || flattened.teachers.length === 0) {
      addToast('กรุณากรอกรายชื่อนักเรียนอย่างน้อย 1 คน และครูอย่างน้อย 1 คน', 'error');
      return;
    }
    if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
      addToast('ขนาดไฟล์รูปภาพรวมเกิน 850 KB กรุณาลดจำนวนหรือขนาดรูปถ่าย', 'error');
      return;
    }
    try {
      await updateNetworkRegistration(editingReg.id, flattened);
      addToast('อัปเดตรายชื่อและรูปถ่ายสำหรับบัตรประจำตัวเรียบร้อยแล้ว', 'success');
      setEditingReg(null);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    }
  };

  const handleApprove = async (id) => {
    await updateNetworkRegistration(id, { status: 'approved' });
    addToast('อนุมัติการลงทะเบียนเรียบร้อยแล้ว', 'success');
  };

  const handleReject = async (id) => {
    await updateNetworkRegistration(id, { status: 'rejected' });
    addToast('ปฏิเสธการลงทะเบียนแล้ว', 'error');
  };

  const handleDeleteReg = async (reg) => {
    const ok = await confirmDialog({
      title: 'ลบรายการลงทะเบียน',
      message: `ต้องการลบรายชื่อ "${reg.studentName}" หรือไม่?`,
      confirmText: 'ลบรายชื่อ',
      variant: 'danger',
    });
    if (!ok) return;
    await deleteNetworkRegistration(reg.id);
    addToast('ลบรายการลงทะเบียนเรียบร้อยแล้ว', 'info');
  };

  const pendingCount = networkRegistrations.filter(r => r.network === selectedNetwork && r.status === 'pending').length;

  return (
    <div className="space-y-4">
      {/* Network Timeframes Strip */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs font-sarabun">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
          <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
            netSchedule.registration.isOpen
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-rose-50/80 border-rose-200 text-rose-900'
          }`}>
            <div className="min-w-0">
              <div className="font-bold font-prompt flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>เปิดรับสมัครกลุ่ม {selectedNetwork}:</span>
                <span>{netSchedule.registration.statusLabel}</span>
              </div>
              <p className="text-[11px] opacity-80 truncate mt-0.5">{netSchedule.registration.rangeText}</p>
            </div>
          </div>

          <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
            netSchedule.edit.isOpen
              ? 'bg-amber-50/70 border-amber-200 text-amber-900'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}>
            <div className="min-w-0">
              <div className="font-bold font-prompt flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span>แก้ไขรายชื่อนักเรียน/ครู:</span>
                <span>{netSchedule.edit.statusLabel}</span>
              </div>
              <p className="text-[11px] opacity-80 truncate mt-0.5">{netSchedule.edit.rangeText}</p>
            </div>
          </div>
        </div>

        {isNetwork && onOpenSchedule && (
          <button
            type="button"
            onClick={onOpenSchedule}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold font-prompt text-xs cursor-pointer shrink-0"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>ตั้งค่ากรอบเวลากลุ่ม</span>
          </button>
        )}
      </div>

      {/* Registration Locked Banner */}
      {!netSchedule.registration.isOpen && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3 shadow-xs">
          <Lock className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs font-sarabun flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-bold font-prompt text-rose-900">
                ปิดรับลงทะเบียนผู้เข้าแข่งขัน ({netSchedule.registration.statusLabel})
              </p>
              {isAdminOverride && (
                <span className="px-2 py-0.5 rounded-full bg-rose-200 text-rose-900 text-[10px] font-bold">
                  สิทธิ์แอดมินเครือข่าย: สามารถบันทึกได้
                </span>
              )}
            </div>
            <p className="text-rose-700 mt-0.5">
              {netSchedule.registration.reason}
              {netSchedule.registration.rangeText && ` • กรอบเวลา: ${netSchedule.registration.rangeText}`}
            </p>
          </div>
        </div>
      )}

      {/* Action Bar */}
      <div className="glass-panel p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        {(isSchool || isNetwork) && (
          isRegistrationLocked ? (
            <div className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs border border-slate-200 select-none shrink-0">
              <Lock className="w-4 h-4 text-rose-500" />
              <span>ปิดรับสมัครแล้ว</span>
            </div>
          ) : (
            <button
              onClick={() => setShowForm(prev => !prev)}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all cursor-pointer shadow-xs shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSchool ? 'ลงทะเบียนนักเรียน (รร.ตนเอง)' : 'เพิ่มผู้สมัครในกลุ่มเครือข่าย'}</span>
            </button>
          )
        )}
        <div className="flex-1 relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text" placeholder="ค้นหาชื่อนักเรียน, โรงเรียน, รายการ..."
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-400 font-sarabun"
          />
        </div>
        <div className="relative">
          <select
            value={filterGroup} onChange={e => setFilterGroup(e.target.value)}
            className="w-full sm:w-auto pl-3 pr-7 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 appearance-none cursor-pointer font-sarabun"
          >
            <option value="ALL">ทุกหมวดหมู่ ({networkRegBase.length})</option>
            {availableGroups.map((g) => (
              <option key={g.name} value={g.name}>{g.name} ({g.count})</option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>
        <div className="relative">
          <select
            value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            className="w-full sm:w-auto pl-3 pr-7 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 appearance-none cursor-pointer font-sarabun"
          >
            <option value="all">ทุกสถานะ</option>
            <option value="pending">รอการอนุมัติ</option>
            <option value="approved">อนุมัติแล้ว</option>
            <option value="rejected">ไม่อนุมัติ</option>
          </select>
          <ChevronDown className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        {(searchQuery || filterGroup !== 'ALL' || filterStatus !== 'all') && (
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setFilterGroup('ALL'); setFilterStatus('all'); }}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ล้าง</span>
          </button>
        )}

        {isNetwork && pendingCount > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold shrink-0">
            <AlertCircle className="w-3.5 h-3.5" />
            รอการอนุมัติ {pendingCount} รายการ
          </span>
        )}

        {printableFiltered.length > 0 && (
          <button
            type="button"
            onClick={() => setIdCardEntries(printableFiltered)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs shrink-0"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>พิมพ์บัตรประจำตัว ({printableFiltered.length})</span>
          </button>
        )}
      </div>

      {availableGroups.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <span className="text-[11px] font-bold font-prompt text-slate-500 mr-1">หมวดหมู่:</span>
          <button
            type="button"
            onClick={() => setFilterGroup('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-bold font-prompt cursor-pointer transition-all ${
              filterGroup === 'ALL'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-blue-50/70 text-blue-700 hover:bg-blue-100 border border-blue-200/80'
            }`}
          >
            ทั้งหมด ({networkRegBase.length})
          </button>
          {availableGroups.map((g) => (
            <button
              key={g.name}
              type="button"
              onClick={() => setFilterGroup(g.name)}
              className={`px-3 py-1 rounded-full text-xs font-bold font-prompt cursor-pointer transition-all ${
                filterGroup === g.name
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {g.name} ({g.count})
            </button>
          ))}
        </div>
      )}

      {/* Registration Form */}
      {showForm && (isSchool || isNetwork) && (
        <div className="glass-panel p-5 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-4">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-blue-600" />
            <span>ลงทะเบียนผู้แข่งขันในกลุ่มเครือข่าย {selectedNetwork}</span>
          </h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">กลุ่มเครือข่าย</label>
              <input
                type="text"
                value={selectedNetwork}
                disabled
                className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold cursor-not-allowed font-sarabun"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">โรงเรียน *</label>
              {isSchool ? (
                <input
                  type="text"
                  value={userSchool?.name || ''}
                  disabled
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold cursor-not-allowed font-sarabun"
                />
              ) : (
                <select
                  value={form.schoolId}
                  onChange={e => {
                    const sch = schoolsInSelectedNetwork.find(s => s.id === e.target.value);
                    setForm(f => ({ ...f, schoolId: e.target.value, schoolName: sch?.name || '' }));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-400 font-sarabun"
                  required
                >
                  {schoolsInSelectedNetwork.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="sm:col-span-2 space-y-2">
              <label className="font-semibold text-slate-700 block">รายการแข่งขัน *</label>
              {/* Filter by Subject Group + Keyword Search for fast selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={formGroupFilter}
                  onChange={(e) => {
                    setFormGroupFilter(e.target.value);
                    setForm((f) => ({ ...f, competitionId: '' }));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-prompt focus:outline-none focus:bg-white focus:border-blue-400 cursor-pointer"
                >
                  <option value="ALL">ทุกกลุ่มสาระ / หมวดหมู่ ({enabledCompetitions.length} รายการ)</option>
                  {groupedEnabledComps.map(([grpName, comps]) => (
                    <option key={grpName} value={grpName}>
                      {grpName} ({comps.length} รายการ)
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={formCompSearch}
                    onChange={(e) => setFormCompSearch(e.target.value)}
                    placeholder="พิมพ์ค้นหาชื่อรายการ, รหัส หรือระดับชั้น..."
                    className="w-full pl-8 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-sarabun focus:outline-none focus:bg-white focus:border-blue-400"
                  />
                  {formCompSearch && (
                    <button
                      type="button"
                      onClick={() => setFormCompSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="ล้างคำค้นหา"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {(() => {
                const q = formCompSearch.trim().toLowerCase();
                const filteredGroups = groupedEnabledComps
                  .filter(([grpName]) => formGroupFilter === 'ALL' || grpName === formGroupFilter)
                  .map(([grpName, comps]) => [
                    grpName,
                    q
                      ? comps.filter(
                          (c) =>
                            (c.name || '').toLowerCase().includes(q) ||
                            (c.code || '').toLowerCase().includes(q) ||
                            (c.level || '').toLowerCase().includes(q) ||
                            grpName.toLowerCase().includes(q)
                        )
                      : comps,
                  ])
                  .filter(([, comps]) => comps.length > 0);
                const totalMatched = filteredGroups.reduce((sum, [, comps]) => sum + comps.length, 0);

                return (
                  <select
                    value={form.competitionId}
                    onChange={(e) => setForm((f) => ({ ...f, competitionId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-400 font-sarabun"
                    required
                  >
                    <option value="">
                      {totalMatched > 0
                        ? `-- เลือกรายการแข่งขัน (พบ ${totalMatched} รายการ) --`
                        : '-- ไม่พบรายการที่ตรงกับคำค้นหา --'}
                    </option>
                    {filteredGroups.map(([grpName, comps]) => (
                      <optgroup key={grpName} label={`${grpName} (${comps.length})`}>
                        {comps.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} | {c.name} ({c.level}) • นักเรียน {c.maxParticipantsPerSchool || 1} / ครู {c.maxTeachersPerSchool || 1}
                            {chosenSchoolRegCompIds.has(c.id) ? ' ✓ [สมัครแล้ว]' : ''}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                );
              })()}
              {isFormDuplicate && (
                <p className="mt-1.5 text-[11px] font-bold text-rose-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>โรงเรียนนี้ลงทะเบียนรายการดังกล่าวไปแล้ว (ห้ามสมัครซ้ำ หากต้องการแก้รายชื่อให้กดแก้ไขจากตารางด้านล่าง)</span>
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <TeamMembersEditor
                compact
                maxStudents={selectedFormComp?.maxParticipantsPerSchool || 1}
                maxTeachers={selectedFormComp?.maxTeachersPerSchool || 1}
                students={students}
                setStudents={setStudents}
                teachers={teachers}
                setTeachers={setTeachers}
                defaultLevel={selectedFormComp?.level || ''}
              />
            </div>
            <div className="sm:col-span-2 flex gap-2 pt-1">
              <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 cursor-pointer">
                ส่งลงทะเบียน
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-5 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200 cursor-pointer">
                ยกเลิก
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Registrations Table */}
      <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider whitespace-nowrap">รายการ / นักเรียน</th>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider hidden sm:table-cell whitespace-nowrap">โรงเรียน / ครู</th>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider whitespace-nowrap">สถานะ</th>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider whitespace-nowrap">จัดการ / บัตร</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sarabun">
              {filtered.length === 0 ? (
                <tr><td colSpan={4} className="py-12 text-center text-slate-400">ยังไม่มีรายการลงทะเบียน</td></tr>
              ) : groupedFiltered.map(({ group, items }) => (
                <React.Fragment key={group}>
                  <tr className="bg-blue-50/80 border-y border-blue-100">
                    <td colSpan={4} className="px-4 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold font-prompt text-blue-800">
                          <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>{group}</span>
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                          {items.length} รายการ
                        </span>
                      </div>
                    </td>
                  </tr>
                  {items.map(r => {
                const isOwnSchool = isSchool && r.schoolName === userSchool?.name;
                const isOwnSchoolPending = isOwnSchool && r.status === 'pending';
                const members = normalizeEntryMembers(r, false);
                const photoCount = members.students.filter(s => s.photo).length + members.teachers.filter(t => t.photo).length;
                const totalMembers = members.students.length + members.teachers.length;
                return (
                <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3 align-middle">
                    <p className="font-bold text-slate-800 font-prompt">{r.competitionName}</p>
                    <p className="text-slate-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <Users className="w-3 h-3 shrink-0" />
                      <span>{r.studentName}</span>
                      {r.studentLevel && <span className="text-slate-400">({r.studentLevel})</span>}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold whitespace-nowrap">
                        นักเรียน {members.students.length} • ครู {members.teachers.length}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                        photoCount > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                      }`}>
                        <Camera className="w-2.5 h-2.5 shrink-0" /> รูป {photoCount}/{totalMembers}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-middle hidden sm:table-cell">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                      <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{r.schoolName}</span>
                    </p>
                    <p className="text-slate-400">ครู{r.teacherName}</p>
                  </td>
                  <td className="px-4 py-3 align-middle whitespace-nowrap">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 align-middle whitespace-nowrap">
                    <div className="flex items-center gap-1.5 flex-nowrap">
                      {(isNetwork || isOwnSchool) && (
                        <button
                          type="button"
                          onClick={() => setIdCardEntries([r])}
                          title="พิมพ์บัตรประจำตัวนักเรียนและครู"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Printer className="w-3 h-3 shrink-0" />
                          <span>พิมพ์บัตร</span>
                        </button>
                      )}

                      {(isNetwork || isOwnSchool) && (
                        isEditLocked ? (
                          <span
                            title={netSchedule.edit.reason || 'ปิดการแก้ไขรายชื่อตามกรอบเวลาแล้ว'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-bold whitespace-nowrap shrink-0"
                          >
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>ล็อกแก้ไข</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditMembersModal(r)}
                            title="แก้ไขรายชื่อ / อัปโหลดรูปถ่าย"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3 shrink-0" />
                            <span>รูปถ่าย/รายชื่อ</span>
                          </button>
                        )
                      )}

                      {isNetwork && r.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold whitespace-nowrap shrink-0 hover:bg-emerald-700 cursor-pointer">
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>อนุมัติ</span>
                          </button>
                          <button onClick={() => handleReject(r.id)}
                            aria-label="ปฏิเสธ"
                            className="inline-flex items-center justify-center px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[11px] font-bold shrink-0 hover:bg-red-100 cursor-pointer">
                            <X className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </>
                      )}
                      {isNetwork && r.status !== 'pending' && (
                        <button onClick={() => handleDeleteReg(r)}
                          className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-400 text-[11px] hover:text-red-500 hover:border-red-200 cursor-pointer">
                          ลบ
                        </button>
                      )}
                      {!isNetwork && isOwnSchoolPending && (
                        <button onClick={() => handleDeleteReg(r)}
                          className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[11px] font-bold hover:bg-red-100 cursor-pointer">
                          ยกเลิกสมัคร
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Members & Photos Modal */}
      {editingReg && (() => {
        const comp = competitions.find(c => c.id === editingReg.competitionId);
        const maxSt = Math.max(comp?.maxParticipantsPerSchool || 1, editStudents.length);
        const maxTc = Math.max(comp?.maxTeachersPerSchool || 1, editTeachers.length);
        return (
          <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-2xl w-full shadow-2xl border border-slate-200 my-auto max-h-[90dvh] overflow-y-auto space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold font-prompt text-slate-800">
                    แก้ไขรายชื่อและรูปถ่ายสำหรับบัตรประจำตัว
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    {editingReg.competitionName} • {editingReg.schoolName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingReg(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEditMembers} className="space-y-4">
                <TeamMembersEditor
                  compact
                  maxStudents={maxSt}
                  maxTeachers={maxTc}
                  students={editStudents}
                  setStudents={setEditStudents}
                  teachers={editTeachers}
                  setTeachers={setEditTeachers}
                  defaultLevel={comp?.level || ''}
                />
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingReg(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>บันทึกรายชื่อและรูปถ่าย</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ID Card Print Modal */}
      <IdCardPrintModal
        isOpen={!!idCardEntries}
        onClose={() => setIdCardEntries(null)}
        entries={idCardEntries || []}
        stageLabel="ระดับกลุ่มเครือข่าย"
        settings={settings}
        competitions={competitions}
      />
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// TAB 2: RESULTS & SELECTION — บันทึกผลคะแนน + คัดเลือกตัวแทน
// ────────────────────────────────────────────────────────────
const TabResults = ({ selectedNetwork, effectiveRole, onOpenTransfer }) => {
  const { addToast, confirmDialog } = useToast();
  const { user, roleMeta } = useAuth();
  const {
    competitions,
    networkRegistrations, networkResults,
    saveNetworkResult, toggleSelectForDistrict,
    transferSelectedToDistrict,
    systemLocks, isCompetitionPublished, isCompetitionOfficiallyConfirmed,
    publishCompetitionResult, unpublishCompetitionResult, updateScoringWorkflow,
  } = useCompetition();

  const isAdminOverride = (roleMeta?.tier ?? 1) >= 3;
  const isDistrictClosed = !systemLocks?.districtCompetitionOpen;
  const isScoringLocked = !systemLocks?.allowNetworkScoring && !isAdminOverride;
  // Never allow transferring into District when District competition or transfer gate is closed
  const isTransferLocked = isDistrictClosed || !systemLocks?.allowTransferToDistrict;

  const isNetwork = [ROLES.NETWORK_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.CENTRAL_ADMIN, ROLES.SUPER_ADMIN].includes(effectiveRole);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [selectedCompId, setSelectedCompId] = useState('');
  const [draftScores, setDraftScores] = useState({});
  const [savingRegId, setSavingRegId] = useState(null);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);

  const compMetaById = useMemo(
    () => new Map((competitions || []).map((c) => [c.id, c])),
    [competitions]
  );
  const getRegGroup = (r) => r?.competitionGroup || compMetaById.get(r?.competitionId)?.group || 'อื่นๆ';
  const getResult = (regId) => networkResults.find((r) => r.networkRegId === regId);

  // Approved registrations in this network
  const approvedRegs = useMemo(
    () => networkRegistrations.filter((r) => r.network === selectedNetwork && r.status === 'approved'),
    [networkRegistrations, selectedNetwork]
  );

  // Organize approved teams cleanly into Category -> Competition
  const categorySections = useMemo(() => {
    const byGroup = new Map();
    approvedRegs.forEach((reg) => {
      const grp = getRegGroup(reg);
      if (!byGroup.has(grp)) byGroup.set(grp, new Map());
      const compMap = byGroup.get(grp);
      if (!compMap.has(reg.competitionId)) {
        const meta = compMetaById.get(reg.competitionId);
        compMap.set(reg.competitionId, {
          competitionId: reg.competitionId,
          competitionName: reg.competitionName || meta?.name || reg.competitionId,
          code: reg.competitionCode || meta?.code || '',
          level: reg.studentLevel || meta?.level || '',
          group: grp,
          regs: [],
        });
      }
      compMap.get(reg.competitionId).regs.push(reg);
    });

    const orderedNames = [
      ...COMPETITION_GROUPS.filter((g) => byGroup.has(g)),
      ...[...byGroup.keys()].filter((g) => !COMPETITION_GROUPS.includes(g)),
    ];

    return orderedNames.map((grp) => {
      const compList = [...byGroup.get(grp).values()].map((comp) => {
        const compResults = networkResults.filter(
          (nr) => nr.network === selectedNetwork && nr.competitionId === comp.competitionId
        );
        const scored = comp.regs.filter((rg) => {
          const r = getResult(rg.id);
          return r && ((r.attendanceStatus === 'absent' || r.attendanceStatus === 'disqualified') || (r.score !== null && r.score !== undefined && r.score !== ''));
        }).length;
        const topTie = getTopScoreTieInfo(compResults);
        const isPub = isCompetitionPublished('network', comp.competitionId, selectedNetwork);
        const isConf = isCompetitionOfficiallyConfirmed('network', comp.competitionId, selectedNetwork);
        return {
          ...comp,
          scored,
          compResults,
          hasTopScoreTie: topTie.hasTopScoreTie,
          isPub,
          isConf,
        };
      });
      return {
        group: grp,
        teamCount: compList.reduce((sum, c) => sum + c.regs.length, 0),
        competitions: compList,
      };
    });
  }, [approvedRegs, compMetaById, networkResults, selectedNetwork, isCompetitionPublished, isCompetitionOfficiallyConfirmed]);

  // Keep selectedGroup and selectedCompId valid when switching networks or categories
  useEffect(() => {
    if (categorySections.length === 0) {
      setSelectedGroup('');
      setSelectedCompId('');
      return;
    }
    const matchedGrp = categorySections.find((s) => s.group === selectedGroup) || categorySections[0];
    if (matchedGrp.group !== selectedGroup) {
      setSelectedGroup(matchedGrp.group);
    }
    const validComp = matchedGrp.competitions.find((c) => c.competitionId === selectedCompId);
    if (!validComp) {
      setSelectedCompId(matchedGrp.competitions[0]?.competitionId || '');
    }
  }, [categorySections, selectedGroup, selectedCompId]);

  const activeCategory = useMemo(
    () => categorySections.find((s) => s.group === selectedGroup) || null,
    [categorySections, selectedGroup]
  );

  const activeCompetition = useMemo(
    () => activeCategory?.competitions.find((c) => c.competitionId === selectedCompId) || null,
    [activeCategory, selectedCompId]
  );

  // Sync draftScores whenever active competition or stored scores change
  useEffect(() => {
    if (!activeCompetition) {
      setDraftScores({});
      return;
    }
    const nextDraft = {};
    activeCompetition.regs.forEach((reg) => {
      const res = getResult(reg.id);
      if (res && (res.attendanceStatus || 'competed') === 'competed' && res.score !== undefined && res.score !== null) {
        nextDraft[reg.id] = String(res.score);
      } else {
        nextDraft[reg.id] = '';
      }
    });
    setDraftScores(nextDraft);
  }, [activeCompetition?.competitionId, selectedNetwork, networkResults]);

  const activeCompResults = useMemo(() => {
    if (!activeCompetition) return [];
    return networkResults.filter(
      (r) => r.network === selectedNetwork && r.competitionId === activeCompetition.competitionId
    );
  }, [activeCompetition, networkResults, selectedNetwork]);

  const activeTopTie = useMemo(() => {
    const info = getTopScoreTieInfo(activeCompResults);
    return { ...info, tiedIdSet: new Set(info.tiedIds || []) };
  }, [activeCompResults]);

  const activePublished = Boolean(activeCompetition?.isPub);
  const activeConfirmed = Boolean(activeCompetition?.isConf);
  const canEditActiveComp = Boolean(
    activeCompetition && isNetwork && !isScoringLocked && !activePublished && !activeConfirmed
  );

  const activeSortedRegs = useMemo(() => {
    if (!activeCompetition) return [];
    return [...activeCompetition.regs].sort((a, b) => {
      const ra = getResult(a.id);
      const rb = getResult(b.id);
      const attA = ra?.attendanceStatus || 'competed';
      const attB = rb?.attendanceStatus || 'competed';
      if (attA !== 'competed' && attB === 'competed') return 1;
      if (attA === 'competed' && attB !== 'competed') return -1;
      if (ra?.rank && rb?.rank) return ra.rank - rb.rank;
      if (ra?.rank && !rb?.rank) return -1;
      if (!ra?.rank && rb?.rank) return 1;
      return String(a.schoolName || '').localeCompare(String(b.schoolName || ''), 'th');
    });
  }, [activeCompetition, networkResults]);

  const persistSingleRegScore = async (reg, scoreNum, { silent = false } = {}) => {
    if (!isNetwork) {
      addToast('สิทธิ์การบันทึกคะแนนเป็นของแอดมินศูนย์เครือข่าย', 'error');
      return false;
    }
    if (isScoringLocked) {
      addToast('ระบบปิดการบันทึกคะแนนระดับกลุ่มเครือข่ายตามกรอบเวลาแล้ว', 'error');
      return false;
    }
    if (
      isCompetitionOfficiallyConfirmed('network', reg.competitionId, selectedNetwork) ||
      isCompetitionPublished('network', reg.competitionId, selectedNetwork)
    ) {
      addToast('รายการนี้ประกาศผล/ยืนยันผลแล้ว กรุณากด "ยกเลิกประกาศผล" ก่อนแก้ไขคะแนน', 'error');
      return false;
    }
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      addToast('คะแนนต้องอยู่ระหว่าง 0-100', 'error');
      return false;
    }
    const prevRes = getResult(reg.id);
    if (
      prevRes &&
      (prevRes.attendanceStatus || 'competed') === 'competed' &&
      Number(prevRes.score) === scoreNum
    ) {
      return true;
    }
    await saveNetworkResult({
      networkRegId: reg.id,
      competitionId: reg.competitionId,
      competitionName: reg.competitionName,
      network: reg.network,
      schoolId: reg.schoolId || '',
      schoolName: reg.schoolName,
      studentName: reg.studentName,
      teacherName: reg.teacherName,
      score: scoreNum,
      attendanceStatus: 'competed',
      isSelectedForDistrict: prevRes?.isSelectedForDistrict || false,
      isTransferredToDistrict: prevRes?.isTransferredToDistrict || false,
    });
    const actorName = user?.displayName || 'แอดมินเครือข่าย';
    await updateScoringWorkflow(
      'network',
      reg.competitionId,
      selectedNetwork,
      { lastSavedAt: new Date().toISOString(), lastSavedBy: actorName },
      {
        by: actorName,
        action: 'บันทึก/แก้คะแนน',
        detail: `${reg.schoolName}: ${prevRes?.score ?? 'ว่าง'} → ${scoreNum}`,
      }
    );
    if (!silent) {
      addToast(`บันทึกอัตโนมัติ: ${reg.schoolName} (${scoreNum} คะแนน)`, 'success');
    }
    return true;
  };

  const handleScoreBlurSave = async (reg) => {
    if (!canEditActiveComp) return;
    const raw = draftScores[reg.id];
    if (raw === undefined || raw === '') return;
    const existingRes = getResult(reg.id);
    if (existingRes && (existingRes.attendanceStatus === 'absent' || existingRes.attendanceStatus === 'disqualified')) {
      return;
    }
    const num = parseFloat(raw);
    if (isNaN(num) || num < 0 || num > 100) {
      addToast('คะแนนต้องอยู่ระหว่าง 0–100', 'warning');
      return;
    }
    setSavingRegId(reg.id);
    try {
      await persistSingleRegScore(reg, num);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกคะแนน', 'error');
    } finally {
      setSavingRegId(null);
    }
  };

  const handleSaveAllActiveComp = async () => {
    if (!activeCompetition || !canEditActiveComp) return;
    const validRegs = activeCompetition.regs.filter((reg) => {
      const res = getResult(reg.id);
      if (res && (res.attendanceStatus === 'absent' || res.attendanceStatus === 'disqualified')) return false;
      const num = parseFloat(draftScores[reg.id]);
      return !isNaN(num) && num >= 0 && num <= 100;
    });
    if (validRegs.length === 0) {
      addToast('กรุณากรอกคะแนนที่ถูกต้อง (0–100) อย่างน้อย 1 ทีม', 'warning');
      return;
    }
    setIsSavingAll(true);
    try {
      for (const reg of validRegs) {
        const num = parseFloat(draftScores[reg.id]);
        await persistSingleRegScore(reg, num, { silent: true });
      }
      addToast(`บันทึกคะแนน ${validRegs.length} ทีมเรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกคะแนนทั้งหมด', 'error');
    } finally {
      setIsSavingAll(false);
    }
  };

  const handleSelectAllRank1 = async () => {
    if (!isNetwork) return;
    const rank1Unselected = networkResults.filter(
      (r) =>
        r.network === selectedNetwork &&
        (r.attendanceStatus || 'competed') === 'competed' &&
        r.rank === 1 &&
        !r.isSelectedForDistrict &&
        !r.isTransferredToDistrict
    );
    const eligible = [];
    let skippedTies = 0;
    const checkedComp = new Set();
    rank1Unselected.forEach((r) => {
      const compGroup = networkResults.filter(
        (x) => x.network === selectedNetwork && x.competitionId === r.competitionId
      );
      if (getTopScoreTieInfo(compGroup).hasTopScoreTie) {
        if (!checkedComp.has(r.competitionId)) {
          skippedTies += 1;
          checkedComp.add(r.competitionId);
        }
      } else {
        eligible.push(r);
      }
    });

    if (eligible.length === 0) {
      addToast(
        skippedTies > 0
          ? `ไม่สามารถเลือกตัวแทนได้ (${skippedTies} รายการมีคะแนนอันดับ 1 เท่ากัน กรุณาปรับคะแนนให้มีผู้ชนะเพียงทีมเดียวก่อน)`
          : 'ไม่มีผู้ได้อันดับ 1 ที่ยังไม่ได้เลือกในกลุ่มนี้',
        skippedTies > 0 ? 'warning' : 'info'
      );
      return;
    }
    try {
      await Promise.all(eligible.map((r) => toggleSelectForDistrict(r.id, true)));
      addToast(
        skippedTies > 0
          ? `เลือกตัวแทน ${eligible.length} รายการแล้ว (ข้าม ${skippedTies} รายการที่มีคะแนนอันดับ 1 เท่ากัน)`
          : `เลือกผู้ชนะอันดับ 1 ทั้งหมด ${eligible.length} รายการเป็นตัวแทนกลุ่มแล้ว`,
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'เกิดข้อผิดพลาดในการเลือกตัวแทน', 'error');
    }
  };

  const handleTransfer = async () => {
    if (!isNetwork) {
      addToast('แอดมินโรงเรียนไม่มีสิทธิ์โอนเข้าแข่งขันระดับเขตพื้นที่', 'error');
      return;
    }
    if (isTransferLocked) {
      addToast(
        isDistrictClosed
          ? (systemLocks?.districtClosedNote || 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล รอการแข่งขันระดับศูนย์เครือข่ายแล้วเสร็จ')
          : 'ระบบปิดการโอนย้ายตัวแทนตามกรอบเวลาแล้ว',
        'error'
      );
      return;
    }
    const selected = networkResults.filter(
      (r) => r.network === selectedNetwork && r.rank === 1 && r.isSelectedForDistrict && !r.isTransferredToDistrict
    );
    if (selected.length === 0) {
      addToast('ยังไม่ได้เลือกตัวแทนชนะเลิศ (อันดับ 1) เพื่อโอนย้าย', 'error');
      return;
    }
    setIsTransferring(true);
    try {
      const res = await transferSelectedToDistrict(selectedNetwork);
      addToast(`โอนย้ายตัวแทน ${res.transferredCount} รายการเข้าสู่ระดับเขตพื้นที่เรียบร้อยแล้ว 🎉`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการโอนย้ายตัวแทน', 'error');
    } finally {
      setIsTransferring(false);
    }
  };

  const scoredCount = approvedRegs.filter((reg) => Boolean(getResult(reg.id))).length;
  const selectedCount = networkResults.filter((r) => r.network === selectedNetwork && r.rank === 1 && r.isSelectedForDistrict && !r.isTransferredToDistrict).length;
  const transferredCount = networkResults.filter((r) => r.network === selectedNetwork && r.isTransferredToDistrict).length;

  return (
    <div className="space-y-4">
      {/* Scoring / Transfer Lock Banners (Network Admin+ only for district transfer lock) */}
      {isNetwork && !systemLocks?.allowNetworkScoring && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-xs">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs font-sarabun flex-1">
            <div className="flex items-center gap-2">
              <p className="font-bold font-prompt text-amber-900">
                ระบบบันทึกคะแนนระดับกลุ่มเครือข่ายถูกปิดอยู่ตามกรอบเวลา
              </p>
              {isAdminOverride && (
                <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                  สิทธิ์แอดมิน: สามารถบันทึกได้
                </span>
              )}
            </div>
            <p className="text-amber-700 mt-0.5">
              {systemLocks?.networkScoringNote || 'ยังไม่ถึงช่วงเวลาบันทึกคะแนนระดับกลุ่มเครือข่าย หรือการประมวลผลเสร็จสิ้นแล้ว'}
              {systemLocks?.networkScoringDeadline && ` • กำหนดการ: ${systemLocks.networkScoringDeadline}`}
            </p>
          </div>
        </div>
      )}

      {isNetwork && (isDistrictClosed || !systemLocks?.allowTransferToDistrict) && (
        <div className={`p-3.5 rounded-2xl border flex items-start sm:items-center gap-3 text-xs font-sarabun ${
          isDistrictClosed
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}>
          <Lock className={`w-4.5 h-4.5 shrink-0 mt-0.5 sm:mt-0 ${isDistrictClosed ? 'text-amber-600' : 'text-slate-500'}`} />
          <div className="flex-1">
            <p className="font-bold font-prompt">
              {isDistrictClosed
                ? 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล'
                : 'ระบบปิดการโอนย้ายตัวแทนเข้าสู่ระดับเขตพื้นที่ตามกรอบเวลา'}
            </p>
            <p className="opacity-90 mt-0.5">
              {isDistrictClosed
                ? (systemLocks?.districtClosedNote || 'รอให้การแข่งขันระดับศูนย์เครือข่ายแล้วเสร็จ และแอดมินเขต/แอดมินสูงสุดกดเปิดรับโอนข้อมูลก่อน (เครือข่ายสามารถบันทึกผลคะแนนและคัดเลือกตัวแทนรอไว้ได้)')
                : (systemLocks?.transferDeadline ? `กำหนดการเดิม: ${systemLocks.transferDeadline}` : '')}
            </p>
          </div>
          {isAdminOverride && (
            <span className="px-2.5 py-1 rounded-full bg-white/80 border border-amber-300 text-amber-900 text-[10px] font-bold shrink-0">
              สิทธิ์แอดมินเขต/สูงสุด: โอนย้ายกรณีพิเศษได้
            </span>
          )}
        </div>
      )}

      {/* Summary Bar */}
      {isNetwork ? (
        <div className="grid grid-cols-3 gap-3">
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 flex items-center gap-3">
            <ClipboardList className="w-5 h-5 text-slate-400 shrink-0" />
            <div>
              <p className="text-lg font-extrabold text-slate-800 font-prompt">{approvedRegs.length}</p>
              <p className="text-[11px] text-slate-500">ผู้เข้าแข่งขัน (อนุมัติ)</p>
            </div>
          </div>
          <div className="glass-panel p-4 rounded-2xl border border-blue-200 bg-blue-50/40 flex items-center gap-3">
            <Star className="w-5 h-5 text-blue-500 shrink-0" />
            <div>
              <p className="text-lg font-extrabold text-blue-700 font-prompt">{selectedCount}</p>
              <p className="text-[11px] text-slate-500">รอโอนย้ายสู่ระดับเขต</p>
            </div>
          </div>
          <div className="glass-panel p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <div>
              <p className="text-lg font-extrabold text-emerald-700 font-prompt">{transferredCount}</p>
              <p className="text-[11px] text-slate-500">โอนย้ายแล้ว</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 flex items-center gap-3">
            <ClipboardList className="w-5 h-5 text-slate-400 shrink-0" />
            <div>
              <p className="text-lg font-extrabold text-slate-800 font-prompt">{approvedRegs.length}</p>
              <p className="text-[11px] text-slate-500">ผู้เข้าแข่งขันในกลุ่ม (อนุมัติ)</p>
            </div>
          </div>
          <div className="glass-panel p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex items-center gap-3">
            <Trophy className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-lg font-extrabold text-emerald-700 font-prompt">{scoredCount}</p>
              <p className="text-[11px] text-slate-500">ประกาศผลคะแนนแล้ว</p>
            </div>
          </div>
          <div className="glass-panel p-4 rounded-2xl border border-blue-100 bg-blue-50/40 flex items-center gap-2.5 text-[11px] text-slate-600 font-sarabun">
            <Lock className="w-4 h-4 text-blue-600 shrink-0" />
            <span>สิทธิ์คัดเลือกและโอนตัวแทนเข้าแข่งขันระดับเขตพื้นที่เป็นของแอดมินศูนย์เครือข่าย</span>
          </div>
        </div>
      )}

      {/* Global Quick Transfer / Select-All Action Strip */}
      {isNetwork && approvedRegs.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onOpenTransfer && (
            <button
              type="button"
              onClick={onOpenTransfer}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs cursor-pointer transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>ไปหน้าโอนตัวแทนแยกรายการ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {!isScoringLocked && (
            <button
              type="button"
              onClick={handleSelectAllRank1}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs cursor-pointer transition-all"
            >
              <Star className="w-3.5 h-3.5 text-amber-500" />
              <span>เลือกอันดับ 1 ทุกรายการเป็นตัวแทน</span>
            </button>
          )}

          {selectedCount > 0 && (
            isTransferLocked ? (
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs border border-amber-200 select-none">
                <Lock className="w-4 h-4 text-amber-600" />
                <span>
                  {isDistrictClosed
                    ? `รอเปิดระดับเขตพื้นที่เพื่อโอนข้อมูล (${selectedCount} ตัวแทน)`
                    : `ปิดโอนย้ายตัวแทน (${selectedCount} คน)`}
                </span>
              </div>
            ) : (
              <button
                onClick={handleTransfer}
                disabled={isTransferring}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 disabled:opacity-60 text-white font-bold text-xs shadow-md shadow-blue-500/20 cursor-pointer transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{isTransferring ? 'กำลังโอนข้อมูล...' : `โอนย้าย ${selectedCount} ตัวแทน → ระดับเขตฯ`}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      )}

      {categorySections.length === 0 ? (
        <div className="glass-panel rounded-2xl border border-slate-200 py-14 text-center text-slate-400 text-xs font-sarabun">
          ยังไม่มีผู้เข้าแข่งขันที่ได้รับอนุมัติในกลุ่มเครือข่ายนี้ (กรุณาอนุมัติรายชื่อในแท็บ &quot;ลงทะเบียน &amp; อนุมัติ&quot; ก่อน)
        </div>
      ) : (
        <div className="space-y-4">
          {/* Step 1: Select Category & Step 2: Select Competition */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 space-y-3 bg-white/95">
            <div className="space-y-2">
              <p className="text-xs font-extrabold font-prompt text-slate-800 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] flex items-center justify-center shrink-0">1</span>
                <span>เลือกหมวดหมู่การแข่งขัน</span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {categorySections.map((sec) => {
                  const active = sec.group === selectedGroup;
                  return (
                    <button
                      key={sec.group}
                      type="button"
                      onClick={() => {
                        setSelectedGroup(sec.group);
                        setSelectedCompId(sec.competitions[0]?.competitionId || '');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt border transition-all cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300'
                      }`}
                    >
                      {sec.group} ({sec.competitions.length} รายการ • {sec.teamCount} ทีม)
                    </button>
                  );
                })}
              </div>
            </div>

            {activeCategory && (
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <p className="text-xs font-extrabold font-prompt text-slate-800 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center shrink-0">2</span>
                  <span>เลือกรายการแข่งขันในหมวด {activeCategory.group}</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {activeCategory.competitions.map((comp) => {
                    const active = comp.competitionId === selectedCompId;
                    return (
                      <button
                        key={comp.competitionId}
                        type="button"
                        onClick={() => setSelectedCompId(comp.competitionId)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                          active
                            ? 'bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-100 shadow-xs'
                            : 'bg-white border-slate-200 hover:border-emerald-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[10.5px] font-bold">
                            {comp.code || comp.competitionId}
                          </span>
                          <div className="flex items-center gap-1">
                            {comp.hasTopScoreTie && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold">
                                อันดับ 1 ซ้ำ
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                comp.isPub
                                  ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {comp.isPub ? 'ประกาศแล้ว' : `${comp.scored}/${comp.regs.length} ทีม`}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs font-bold font-prompt text-slate-800 line-clamp-2 leading-snug">
                          {comp.competitionName}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Direct Inline Score Entry for Selected Competition */}
          {activeCompetition && (
            <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden bg-white">
              <div className="p-4 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-lg bg-blue-600 text-white font-mono text-[11px] font-bold">
                      {activeCompetition.code || activeCompetition.competitionId}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 font-prompt">
                      {activeCompetition.group}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                      {activeCompetition.regs.length} ทีม
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold font-prompt text-slate-900 mt-1">
                    {activeCompetition.competitionName}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-sarabun">
                    พิมพ์คะแนน (0–100) แล้วคลิกออกจากช่องเพื่อบันทึกอัตโนมัติ หรือกดปุ่มบันทึกคะแนนทั้งหมด • เกณฑ์: ทอง (80+) · เงิน (70–79) · ทองแดง (60–69)
                  </p>
                </div>

                {isNetwork && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canEditActiveComp && (
                      <button
                        type="button"
                        disabled={isSavingAll}
                        onClick={handleSaveAllActiveComp}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSavingAll ? 'กำลังบันทึก...' : 'บันทึกคะแนนทั้งหมด'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        const compName = activeCompetition.competitionName;
                        const actorName = user?.displayName || 'แอดมินเครือข่าย';
                        if (activePublished) {
                          const ok = await confirmDialog({
                            title: 'ยกเลิกประกาศผลรายการนี้',
                            message: `ต้องการยกเลิกประกาศผล "${compName}" ชั่วคราว เพื่อแก้ไขคะแนนและประกาศใหม่หรือไม่?`,
                            confirmText: 'ยกเลิกประกาศผล',
                            variant: 'warning',
                          });
                          if (!ok) return;
                          await unpublishCompetitionResult('network', activeCompetition.competitionId, selectedNetwork, actorName);
                          addToast(`ยกเลิกประกาศผล "${compName}" แล้ว สามารถแก้ไขคะแนนได้`, 'info');
                        } else {
                          if (activeTopTie.hasTopScoreTie) {
                            addToast(
                              `ไม่สามารถประกาศผลได้ เนื่องจากมีคะแนนสูงสุดอันดับ 1 เท่ากัน (${activeTopTie.topScore} คะแนน) กรุณาปรับคะแนนให้มีผู้ชนะเพียงทีมเดียวก่อน`,
                              'error'
                            );
                            return;
                          }
                          const ok = await confirmDialog({
                            title: 'ประกาศผลการแข่งขัน',
                            message: `ยืนยันประกาศผล "${compName}" ต่อสาธารณะและโรงเรียนในเครือข่ายใช่หรือไม่?`,
                            confirmText: 'ประกาศผลรายการนี้',
                            variant: 'success',
                          });
                          if (!ok) return;
                          try {
                            await publishCompetitionResult('network', activeCompetition.competitionId, selectedNetwork, actorName);
                            addToast(`ประกาศผล "${compName}" เรียบร้อยแล้ว`, 'success');
                          } catch (err) {
                            addToast(err?.message || 'ไม่สามารถประกาศผลได้', 'error');
                          }
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                        activePublished
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-xs'
                      }`}
                    >
                      {activePublished ? <Undo2 className="w-3.5 h-3.5" /> : <Megaphone className="w-3.5 h-3.5" />}
                      <span>{activePublished ? 'ประกาศผลแล้ว • ยกเลิกเพื่อแก้ไข' : 'ประกาศผลรายการนี้'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Lock & Top-Score Tie Banners */}
              {(activePublished || activeConfirmed) && (
                <div className="mx-4 mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-sarabun flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    รายการนี้ <strong>{activeConfirmed ? 'ยืนยันผลเป็นทางการแล้ว' : 'ประกาศผลการแข่งขันแล้ว'}</strong> — ล็อกการแก้ไขคะแนนชั่วคราว (กดปุ่ม &quot;ยกเลิกเพื่อแก้ไข&quot; ด้านบนก่อนหากต้องการเปลี่ยนคะแนน)
                  </span>
                </div>
              )}

              {activeTopTie.hasTopScoreTie && (
                <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-sarabun flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>คะแนนอันดับ 1 เท่ากัน ({activeTopTie.topScore} คะแนน จำนวน {activeTopTie.tiedTeams.length} ทีม):</strong>{' '}
                    คะแนนอันดับ 1 ต้องไม่เท่ากัน กรุณาปรับคะแนนให้มีผู้ชนะอันดับ 1 เพียงทีมเดียวก่อนจึงจะเลือกเป็นตัวแทนเขตฯ และประกาศผลได้
                  </span>
                </div>
              )}

              <div className="overflow-x-auto mt-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-100">
                      <th className="text-center px-3 py-3 text-slate-500 font-bold w-24">อันดับ</th>
                      <th className="text-left px-4 py-3 text-slate-500 font-bold">โรงเรียน</th>
                      <th className="text-left px-4 py-3 text-slate-500 font-bold">ผู้เข้าแข่งขัน (นักเรียน / ครู)</th>
                      <th className="text-center px-4 py-3 text-slate-500 font-bold w-36">คะแนน (0–100)</th>
                      <th className="text-center px-4 py-3 text-slate-500 font-bold">เหรียญรางวัล</th>
                      <th className="text-center px-4 py-3 text-slate-500 font-bold">ตัวแทนเขตฯ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sarabun">
                    {activeSortedRegs.map((reg, idx) => {
                      const rawRes = getResult(reg.id);
                      const res = (isNetwork || activePublished) ? rawRes : null;
                      const attStatus = res?.attendanceStatus || 'competed';
                      const isAbsent = attStatus === 'absent';
                      const isDQ = attStatus === 'disqualified';
                      const draftVal = draftScores[reg.id] ?? '';
                      const numVal = parseFloat(draftVal);
                      const liveMedal = isAbsent
                        ? 'ไม่มาแข่ง'
                        : isDQ
                        ? 'ถูกตัดสิทธิ์'
                        : !isNaN(numVal) && numVal >= 0 && numVal <= 100
                        ? computeAwardLevel(numVal, 'competed')
                        : res?.awardLevel || '';
                      const isTiedTop = Boolean(res?.id && activeTopTie.tiedIdSet.has(res.id));

                      return (
                        <tr
                          key={reg.id}
                          className={`transition-colors ${
                            isTiedTop
                              ? 'bg-rose-50/40 hover:bg-rose-50/60'
                              : res?.isSelectedForDistrict
                              ? 'bg-blue-50/35 hover:bg-blue-50/50'
                              : 'hover:bg-slate-50/60'
                          }`}
                        >
                          <td className="px-3 py-3 text-center font-mono font-bold text-slate-700">
                            {isAbsent || isDQ ? (
                              <span className="text-slate-400">-</span>
                            ) : isTiedTop ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300 text-[10.5px] font-bold font-prompt whitespace-nowrap">
                                #1 ร่วม
                              </span>
                            ) : res?.rank ? (
                              `#${res.rank}`
                            ) : (
                              <span className="text-slate-300">{idx + 1}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <p className="inline-flex items-center gap-1.5 font-bold text-slate-800 font-prompt">
                              <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span>{reg.schoolName}</span>
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-slate-800 font-medium">{reg.studentName}</p>
                            {reg.teacherName && (
                              <p className="text-[11px] text-slate-400">ครู: {reg.teacherName}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {isNetwork ? (
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                disabled={!canEditActiveComp || isAbsent || isDQ || savingRegId === reg.id}
                                value={isAbsent ? '' : draftVal}
                                onChange={(e) =>
                                  setDraftScores((prev) => ({ ...prev, [reg.id]: e.target.value }))
                                }
                                onBlur={() => handleScoreBlurSave(reg)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    e.currentTarget.blur();
                                  }
                                }}
                                placeholder={isAbsent ? 'ไม่มาแข่ง' : isDQ ? 'ตัดสิทธิ์' : '0 - 100'}
                                className={`w-24 px-2.5 py-1.5 rounded-xl border text-center font-mono font-bold text-sm focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 ${
                                  isTiedTop
                                    ? 'border-rose-400 bg-rose-50/70 text-rose-900 focus:border-rose-500'
                                    : 'border-slate-300 bg-slate-50 text-slate-900 focus:bg-white focus:border-blue-500'
                                }`}
                              />
                            ) : (
                              <span className={`text-base font-extrabold font-prompt ${res ? 'text-slate-800' : 'text-slate-300'}`}>
                                {res ? res.score : '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {liveMedal ? (
                              <AwardBadge level={liveMedal} />
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {res?.isTransferredToDistrict ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3" />โอนย้ายแล้ว
                              </span>
                            ) : res && isNetwork && isTiedTop ? (
                              <span className="text-rose-600 text-[11px] font-bold">
                                ปรับคะแนนแยกอันดับ 1 ก่อน
                              </span>
                            ) : res && isNetwork && res.rank === 1 ? (
                              <button
                                onClick={async () => {
                                  try {
                                    await toggleSelectForDistrict(res.id, !res.isSelectedForDistrict);
                                  } catch (err) {
                                    addToast(err?.message || 'คัดเลือกได้เฉพาะอันดับ 1 เท่านั้น', 'error');
                                  }
                                }}
                                className={`px-3 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-all
                                  ${res.isSelectedForDistrict
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400 hover:text-blue-700'
                                  }`}
                              >
                                {res.isSelectedForDistrict ? '⭐ ชนะเลิศ (ตัวแทน)' : '+ เลือกอันดับ 1'}
                              </button>
                            ) : res && isNetwork ? (
                              <span className="text-slate-400 text-[11px]" title="คัดเลือกได้เฉพาะโรงเรียนที่ชนะเลิศอันดับ 1 ของกิจกรรม">
                                เฉพาะชนะเลิศอันดับ 1
                              </span>
                            ) : res ? (
                              res.isSelectedForDistrict && res.rank === 1
                                ? <span className="text-[11px] font-bold text-blue-600">⭐ ตัวแทนเครือข่าย</span>
                                : <span className="text-slate-300 text-[11px]">—</span>
                            ) : (
                              <span className="text-slate-300 text-[11px]">รอบันทึกคะแนน</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <DirectOfflineRepModal
        isOpen={showOfflineRepModal}
        onClose={() => setShowOfflineRepModal(false)}
        selectedNetwork={selectedNetwork}
        isTransferLocked={isTransferLocked}
        isDistrictClosed={isDistrictClosed}
      />
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// TAB 2B: TRANSFER TO DISTRICT — หน้าคัดเลือกตัวแทนและโอนเข้าเขตฯ (แยกรายกิจกรรม)
// เฉพาะแอดมินกลุ่มเครือข่ายขึ้นไปเท่านั้น (แอดมินโรงเรียนไม่มีสิทธิ์)
// ────────────────────────────────────────────────────────────
const TabTransferToDistrict = ({ selectedNetwork, effectiveRole, onGoToResults }) => {
  const { addToast } = useToast();
  const { roleMeta } = useAuth();
  const {
    competitions,
    networkRegistrations,
    networkResults,
    participants,
    toggleSelectForDistrict,
    transferSelectedToDistrict,
    systemLocks,
  } = useCompetition();

  const isNetwork = [ROLES.NETWORK_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.CENTRAL_ADMIN, ROLES.SUPER_ADMIN].includes(effectiveRole);
  const isDistrictClosed = !systemLocks?.districtCompetitionOpen;
  // Strict gate: nobody can transfer to District until District competition & transfer gate are explicitly open
  const isTransferLocked = isDistrictClosed || !systemLocks?.allowTransferToDistrict;

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'ready' | 'needs_selection' | 'transferred' | 'unscored'
  const [transferringCompId, setTransferringCompId] = useState(null);
  const [isTransferringAll, setIsTransferringAll] = useState(false);
  const [showOfflineRepModal, setShowOfflineRepModal] = useState(false);

  // Group approved registrations + results by competitionId
  const competitionCards = useMemo(() => {
    const approvedRegs = networkRegistrations.filter(
      r => r.network === selectedNetwork && r.status === 'approved'
    );
    const resultsInNet = networkResults.filter(r => r.network === selectedNetwork);

    const compMap = new Map();
    const ensureComp = (compId, fallbackName, fallbackCode, fallbackGroup) => {
      const key = compId || fallbackName || 'unknown';
      if (!compMap.has(key)) {
        const meta = competitions.find(c => c.id === compId) || {};
        compMap.set(key, {
          competitionId: compId,
          competitionCode: meta.code || fallbackCode || '',
          competitionName: meta.name ? `${meta.name}${meta.level ? ` (${meta.level})` : ''}` : (fallbackName || 'ไม่ระบุรายการ'),
          group: meta.group || fallbackGroup || 'อื่นๆ',
          level: meta.level || '',
          entries: [],
          seenRegIds: new Set(),
        });
      }
      return compMap.get(key);
    };

    approvedRegs.forEach((reg) => {
      const bucket = ensureComp(reg.competitionId, reg.competitionName, reg.competitionCode, reg.group);
      const res = resultsInNet.find(r => r.networkRegId === reg.id) || null;
      bucket.seenRegIds.add(reg.id);
      bucket.entries.push({ reg, res });
    });

    // Include any scored result whose registration might be missing/archived
    resultsInNet.forEach((res) => {
      const bucket = ensureComp(res.competitionId, res.competitionName, '', '');
      if (res.networkRegId && bucket.seenRegIds.has(res.networkRegId)) return;
      bucket.entries.push({
        reg: {
          id: res.networkRegId || res.id,
          competitionId: res.competitionId,
          competitionName: res.competitionName,
          network: res.network,
          schoolName: res.schoolName,
          studentName: res.studentName,
          teacherName: res.teacherName,
        },
        res,
      });
    });

    return Array.from(compMap.values())
      .map((item) => {
        const sortedEntries = [...item.entries].sort((a, b) => {
          if (a.res && b.res) {
            const ra = a.res.rank || 999;
            const rb = b.res.rank || 999;
            if (ra !== rb) return ra - rb;
            return (b.res.score || 0) - (a.res.score || 0);
          }
          if (a.res) return -1;
          if (b.res) return 1;
          return (a.reg.schoolName || '').localeCompare(b.reg.schoolName || '');
        });

        const scoredEntries = sortedEntries.filter(e => Boolean(e.res));
        const readyEntries = sortedEntries.filter(
          e => e.res?.rank === 1 && e.res?.isSelectedForDistrict && !e.res?.isTransferredToDistrict
        );
        const transferredEntries = sortedEntries.filter(e => e.res?.isTransferredToDistrict);

        let compStatus = 'unscored';
        if (readyEntries.length > 0) compStatus = 'ready';
        else if (transferredEntries.length > 0) compStatus = 'transferred';
        else if (scoredEntries.length > 0) compStatus = 'needs_selection';

        return {
          ...item,
          entries: sortedEntries,
          scoredEntries,
          readyEntries,
          transferredEntries,
          compStatus,
        };
      })
      .sort((a, b) => {
        const ga = COMPETITION_GROUPS.indexOf(a.group);
        const gb = COMPETITION_GROUPS.indexOf(b.group);
        const orderA = ga >= 0 ? ga : 999;
        const orderB = gb >= 0 ? gb : 999;
        if (orderA !== orderB) return orderA - orderB;
        return (a.competitionCode || a.competitionName).localeCompare(b.competitionCode || b.competitionName);
      });
  }, [networkRegistrations, networkResults, selectedNetwork, competitions]);

  const availableGroups = useMemo(() => {
    const present = new Set(competitionCards.map(c => c.group).filter(Boolean));
    const ordered = COMPETITION_GROUPS.filter(g => present.has(g));
    const extras = [...present].filter(g => !COMPETITION_GROUPS.includes(g));
    return ['ALL', ...ordered, ...extras];
  }, [competitionCards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return competitionCards.filter((card) => {
      if (groupFilter !== 'ALL' && card.group !== groupFilter) return false;
      if (statusFilter !== 'all' && card.compStatus !== statusFilter) return false;
      if (q) {
        const hitHeader =
          (card.competitionName || '').toLowerCase().includes(q) ||
          (card.competitionCode || '').toLowerCase().includes(q) ||
          (card.group || '').toLowerCase().includes(q);
        const hitEntry = card.entries.some(
          ({ reg }) =>
            (reg.schoolName || '').toLowerCase().includes(q) ||
            (reg.studentName || '').toLowerCase().includes(q)
        );
        if (!hitHeader && !hitEntry) return false;
      }
      return true;
    });
  }, [competitionCards, groupFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const totalComps = competitionCards.length;
    const scoredComps = competitionCards.filter(c => c.scoredEntries.length > 0).length;
    const readyComps = competitionCards.filter(c => c.readyEntries.length > 0).length;
    const transferredComps = competitionCards.filter(c => c.transferredEntries.length > 0).length;
    const totalReadyTeams = competitionCards.reduce((sum, c) => sum + c.readyEntries.length, 0);
    return { totalComps, scoredComps, readyComps, transferredComps, totalReadyTeams };
  }, [competitionCards]);

  if (!isNetwork) {
    return (
      <div className="glass-panel p-8 rounded-3xl border border-amber-200 bg-amber-50/70 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-extrabold font-prompt text-slate-800">
          เฉพาะแอดมินศูนย์เครือข่าย (และเขตพื้นที่) เท่านั้น
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 font-sarabun max-w-xl mx-auto">
          แอดมินโรงเรียนไม่มีสิทธิ์โอนเข้าแข่งขันระดับเขตพื้นที่ — สิทธิ์นี้เป็นของแอดมินระดับเครือข่ายที่จะคัดเลือกตัวแทน (โรงเรียนที่ชนะในแต่ละกิจกรรม) เพื่อโอนข้อมูลเข้าสู่การแข่งขันระดับเขตพื้นที่
        </p>
      </div>
    );
  }

  const handleToggleRep = async (resItem) => {
    if (!resItem || resItem.isTransferredToDistrict) return;
    if (resItem.rank !== 1) {
      addToast('คัดเลือกเป็นตัวแทนระดับเครือข่ายได้เฉพาะโรงเรียนที่ชนะเลิศ (อันดับ 1) เท่านั้น', 'error');
      return;
    }
    try {
      const next = !resItem.isSelectedForDistrict;
      await toggleSelectForDistrict(resItem.id, next);
      addToast(
        next
          ? `เลือก ${resItem.schoolName} (${resItem.studentName}) เป็นตัวแทนระดับเขตแล้ว`
          : `ยกเลิกการเลือก ${resItem.schoolName} เป็นตัวแทนแล้ว`,
        'info'
      );
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถปรับสถานะตัวแทนได้', 'error');
    }
  };

  const handleSelectRank1ForCompetition = async (card) => {
    const rank1 = card.scoredEntries.filter(
      e => e.res?.rank === 1 && !e.res?.isSelectedForDistrict && !e.res?.isTransferredToDistrict
    );
    if (rank1.length === 0) {
      addToast('ผู้ชนะอันดับ 1 ของรายการนี้ถูกเลือกหรือโอนแล้ว', 'info');
      return;
    }
    try {
      await Promise.all(rank1.map(e => toggleSelectForDistrict(e.res.id, true)));
      addToast(`เลือกอันดับ 1 รายการ "${card.competitionName}" เป็นตัวแทนเรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการเลือกอันดับ 1', 'error');
    }
  };

  const handleSelectAllRank1 = async () => {
    const rank1Unselected = networkResults.filter(
      r => r.network === selectedNetwork && r.rank === 1 && !r.isSelectedForDistrict && !r.isTransferredToDistrict
    );
    if (rank1Unselected.length === 0) {
      addToast('ไม่มีผู้ได้อันดับ 1 ที่ยังไม่ได้เลือกในกลุ่มนี้', 'info');
      return;
    }
    try {
      await Promise.all(rank1Unselected.map(r => toggleSelectForDistrict(r.id, true)));
      addToast(`เลือกผู้ชนะอันดับ 1 ทั้งหมด ${rank1Unselected.length} รายการเป็นตัวแทนกลุ่มแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการเลือกตัวแทนอัตโนมัติ', 'error');
    }
  };

  const handleTransferCompetition = async (card) => {
    if (isTransferLocked) {
      addToast(
        isDistrictClosed
          ? (systemLocks?.districtClosedNote || 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล รอการแข่งขันระดับศูนย์เครือข่ายแล้วเสร็จ')
          : 'ระบบปิดการโอนย้ายตัวแทนตามกรอบเวลาแล้ว',
        'error'
      );
      return;
    }
    if (card.readyEntries.length === 0) {
      addToast('กรุณาเลือกโรงเรียนตัวแทนในรายการนี้ก่อนโอนข้อมูล', 'error');
      return;
    }
    setTransferringCompId(card.competitionId);
    try {
      const res = await transferSelectedToDistrict(selectedNetwork, card.competitionId);
      addToast(`ส่งตัวแทนรายการ "${card.competitionName}" จำนวน ${res.transferredCount} ทีม เข้าสู่ระดับเขตฯ แล้ว (รอแอดมินเขตฯ ตรวจสอบและอนุมัติ)`, 'success');
    } catch (err) {
      addToast(err?.message || 'เกิดข้อผิดพลาดในการโอนตัวแทนรายการนี้', 'error');
    } finally {
      setTransferringCompId(null);
    }
  };

  const handleTransferAllSelected = async () => {
    if (isTransferLocked) {
      addToast(
        isDistrictClosed
          ? (systemLocks?.districtClosedNote || 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล รอการแข่งขันระดับศูนย์เครือข่ายแล้วเสร็จ')
          : 'ระบบปิดการโอนย้ายตัวแทนตามกรอบเวลาแล้ว',
        'error'
      );
      return;
    }
    if (stats.totalReadyTeams === 0) {
      addToast('ยังไม่ได้เลือกตัวแทนเพื่อโอนย้าย', 'error');
      return;
    }
    setIsTransferringAll(true);
    try {
      const res = await transferSelectedToDistrict(selectedNetwork);
      addToast(`ส่งตัวแทนทั้งหมด ${res.transferredCount} ทีม เข้าสู่ระดับเขตพื้นที่แล้ว (รอแอดมินเขตฯ ตรวจสอบและอนุมัติทีละรายการ)`, 'success');
    } catch (err) {
      addToast(err?.message || 'เกิดข้อผิดพลาดในการโอนตัวแทนเข้าสู่ระดับเขตฯ', 'error');
    } finally {
      setIsTransferringAll(false);
    }
  };

  const compStatusBadge = (status, readyCount, transferredCount) => {
    if (status === 'ready') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
          <Star className="w-3 h-3 text-blue-600" />
          <span>พร้อมโอน {readyCount} ทีม</span>
        </span>
      );
    }
    if (status === 'transferred') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
          <CheckCircle2 className="w-3 h-3" />
          <span>โอนเข้าเขตแล้ว ({transferredCount})</span>
        </span>
      );
    }
    if (status === 'needs_selection') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold">
          <AlertCircle className="w-3 h-3" />
          <span>รอเลือกตัวแทน</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-bold">
        <Clock className="w-3 h-3" />
        <span>รอบันทึกคะแนน</span>
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Rank #1 Winner-Only Rule Explainer Banner */}
      <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-900 flex items-start sm:items-center gap-3 text-xs font-sarabun">
        <Trophy className="w-4.5 h-4.5 text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
        <p>
          <strong>เกณฑ์คัดเลือกตัวแทน:</strong> คัดเลือกและโอนข้อมูลเข้าสู่ระดับเขตพื้นที่ได้เฉพาะโรงเรียนที่{' '}
          <strong className="text-blue-700">ได้รับรางวัลชนะเลิศ (อันดับ 1)</strong> ของแต่ละกิจกรรมเท่านั้น (โรงเรียนที่แข่งระดับเครือข่ายไม่ต้องสมัครซ้ำที่ระดับเขต)
        </p>
      </div>

      {/* Gate Status Banner */}
      {(isDistrictClosed || !systemLocks?.allowTransferToDistrict) && (
        <div className={`p-3.5 rounded-2xl border flex items-start sm:items-center gap-3 text-xs font-sarabun ${
          isDistrictClosed
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}>
          <Lock className={`w-4.5 h-4.5 shrink-0 mt-0.5 sm:mt-0 ${isDistrictClosed ? 'text-amber-600' : 'text-slate-500'}`} />
          <div className="flex-1">
            <p className="font-bold font-prompt">
              {isDistrictClosed
                ? 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล — สามารถคัดเลือกโรงเรียนตัวแทนรอไว้ล่วงหน้าได้'
                : 'ระบบปิดการโอนย้ายตัวแทนเข้าสู่ระดับเขตพื้นที่ตามกรอบเวลา'}
            </p>
            <p className="opacity-90 mt-0.5">
              {isDistrictClosed
                ? (systemLocks?.districtClosedNote || 'รอให้แอดมินเขต/แอดมินสูงสุดเปิดประตูรับโอนข้อมูลระดับเขต จากนั้นกดปุ่มโอนแยกรายการได้ทันที')
                : (systemLocks?.transferDeadline ? `กำหนดการเดิม: ${systemLocks.transferDeadline}` : '')}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/85 border border-amber-300 text-amber-900 text-[10px] font-bold shrink-0">
            ล็อกการโอนจนกว่าเขตจะเปิดรับ
          </span>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-4 rounded-2xl border border-slate-200 flex items-center gap-3">
          <Layers className="w-5 h-5 text-slate-500 shrink-0" />
          <div>
            <p className="text-lg font-extrabold text-slate-800 font-prompt">{stats.totalComps}</p>
            <p className="text-[11px] text-slate-500">รายการที่มีผู้สมัคร</p>
          </div>
        </div>
        <div className="glass-panel p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-center gap-3">
          <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
          <div>
            <p className="text-lg font-extrabold text-amber-700 font-prompt">{stats.scoredComps}</p>
            <p className="text-[11px] text-slate-500">บันทึกคะแนนแล้ว</p>
          </div>
        </div>
        <div className="glass-panel p-4 rounded-2xl border border-blue-200 bg-blue-50/40 flex items-center gap-3">
          <Star className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <p className="text-lg font-extrabold text-blue-700 font-prompt">{stats.readyComps}</p>
            <p className="text-[11px] text-slate-500">กิจกรรมพร้อมโอน ({stats.totalReadyTeams} ทีม)</p>
          </div>
        </div>
        <div className="glass-panel p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="text-lg font-extrabold text-emerald-700 font-prompt">{stats.transferredComps}</p>
            <p className="text-[11px] text-slate-500">โอนเข้าเขตแล้ว (กิจกรรม)</p>
          </div>
        </div>
      </div>

      {/* Filter & Bulk Toolbar */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหากิจกรรม, รหัส, โรงเรียน, นักเรียน..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-400 font-sarabun"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 cursor-pointer font-sarabun focus:outline-none focus:border-blue-400"
          >
            <option value="ALL">ทุกกลุ่มสาระ ({competitionCards.length})</option>
            {availableGroups.filter(g => g !== 'ALL').map(g => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 cursor-pointer font-sarabun focus:outline-none focus:border-blue-400"
          >
            <option value="all">ทุกสถานะรายการ</option>
            <option value="ready">พร้อมโอนเข้าเขต</option>
            <option value="needs_selection">รอเลือกตัวแทน</option>
            <option value="transferred">โอนเข้าเขตแล้ว</option>
            <option value="unscored">รอบันทึกคะแนน</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOfflineRepModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-sm shadow-emerald-500/20 cursor-pointer transition-all"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>กรอกตัวแทนตรง (แข่งนอกระบบแล้ว)</span>
          </button>

          <button
            type="button"
            onClick={handleSelectAllRank1}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs cursor-pointer transition-all"
          >
            <Star className="w-3.5 h-3.5 text-amber-500" />
            <span>เลือกอันดับ 1 ทุกรายการ</span>
          </button>

          {stats.totalReadyTeams > 0 && (
            isTransferLocked ? (
              <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs border border-amber-200 select-none">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>รอเปิดระดับเขต ({stats.totalReadyTeams} ทีม)</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleTransferAllSelected}
                disabled={isTransferringAll}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 disabled:opacity-60 text-white font-bold text-xs shadow-md shadow-blue-500/20 cursor-pointer transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isTransferringAll ? 'กำลังโอนทั้งหมด...' : `โอนทั้งหมดที่เลือก (${stats.totalReadyTeams} ทีม) → เขตฯ`}</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Per-Competition Transfer Cards */}
      {filteredCards.length === 0 ? (
        <div className="glass-panel p-10 rounded-2xl border border-slate-200 text-center space-y-3 text-xs text-slate-500">
          <Trophy className="w-9 h-9 mx-auto text-slate-300" />
          <div className="space-y-1">
            <p className="font-bold text-slate-700 text-sm">ไม่พบรายการแข่งขันตามเงื่อนไขที่เลือก</p>
            <p>หากเครือข่ายจัดการแข่งขันนอกระบบแล้ว สามารถกดปุ่มด้านล่างเพื่อกรอกตัวแทนตรงทีละรายการได้ทันที</p>
          </div>
          <button
            type="button"
            onClick={() => setShowOfflineRepModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-sm cursor-pointer transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>กรอกตัวแทนตรง (แข่งนอกระบบแล้ว)</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredCards.map((card) => {
            const hasUnselectedRank1 = card.scoredEntries.some(
              e => e.res?.rank === 1 && !e.res?.isSelectedForDistrict && !e.res?.isTransferredToDistrict
            );
            const isCardTransferring = transferringCompId === card.competitionId;

            return (
              <div
                key={card.competitionId || card.competitionName}
                className="glass-panel rounded-2xl border border-slate-200/90 overflow-hidden bg-white shadow-xs"
              >
                {/* Competition Header */}
                <div className="p-4 bg-slate-50/80 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                      {card.competitionCode && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-mono font-bold">
                          {card.competitionCode}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 font-semibold font-sarabun">
                        {card.group}
                      </span>
                      {compStatusBadge(card.compStatus, card.readyEntries.length, card.transferredEntries.length)}
                    </div>
                    <h3 className="font-extrabold text-slate-800 font-prompt text-sm sm:text-base leading-snug">
                      {card.competitionName}
                    </h3>
                  </div>

                  {/* Per-Competition Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {card.scoredEntries.length === 0 ? (
                      <button
                        type="button"
                        onClick={onGoToResults}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>ไปบันทึกคะแนน →</span>
                      </button>
                    ) : (
                      <>
                        {hasUnselectedRank1 && (
                          <button
                            type="button"
                            onClick={() => handleSelectRank1ForCompetition(card)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer transition-colors"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-500" />
                            <span>เลือกอันดับ 1</span>
                          </button>
                        )}

                        {card.readyEntries.length > 0 && (
                          isTransferLocked ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold select-none">
                              <Lock className="w-3.5 h-3.5 text-amber-600" />
                              <span>รอเขตเปิดรับโอน ({card.readyEntries.length})</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleTransferCompetition(card)}
                              disabled={isCardTransferring}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>
                                {isCardTransferring
                                  ? 'กำลังโอน...'
                                  : `โอนรายการนี้ (${card.readyEntries.length}) → ระดับเขตฯ`}
                              </span>
                            </button>
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Entries Ranked List */}
                <div className="divide-y divide-slate-100">
                  {card.entries.map(({ reg, res }) => {
                    const isRank1 = res?.rank === 1;
                    const isSelected = Boolean(res?.isSelectedForDistrict);
                    const isTransferred = Boolean(res?.isTransferredToDistrict);

                    return (
                      <div
                        key={reg.id || res?.id}
                        className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs transition-colors ${
                          isTransferred
                            ? 'bg-emerald-50/40'
                            : isSelected
                            ? 'bg-blue-50/40'
                            : isRank1
                            ? 'bg-amber-50/30'
                            : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold font-prompt shrink-0 border ${
                            isRank1
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : res
                              ? 'bg-slate-100 text-slate-700 border-slate-200'
                              : 'bg-slate-50 text-slate-300 border-slate-100'
                          }`}>
                            {res ? `#${res.rank}` : '—'}
                          </div>

                          <div className="min-w-0 font-sarabun">
                            <p className="flex items-center gap-1.5 font-bold text-slate-800 font-prompt min-w-0">
                              <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span className="truncate">{reg.schoolName}</span>
                              {isRank1 && (
                                <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  ชนะเลิศเครือข่าย
                                </span>
                              )}
                              {(reg.directOfflineEntry || res?.directOfflineEntry) && (
                                <span className="shrink-0 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold">
                                  กรอกตัวแทนตรง
                                </span>
                              )}
                            </p>
                            <p className="text-slate-600 truncate mt-0.5">
                              {reg.studentName}
                              {reg.teacherName && <span className="text-slate-400"> • ครู {reg.teacherName}</span>}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          {res ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-extrabold font-prompt text-slate-800">{res.score}</span>
                              <AwardBadge level={res.awardLevel} />
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">ยังไม่บันทึกคะแนน</span>
                          )}

                          {(() => {
                            const distEntry = (participants || []).find(
                              (p) =>
                                p.sourceNetworkRegId === reg.id ||
                                (res?.id && p.sourceNetworkResultId === res.id)
                            );
                            if (isTransferred) {
                              if (distEntry?.status === 'approved') {
                                return (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>เขตฯ อนุมัติแล้ว</span>
                                  </span>
                                );
                              }
                              return (
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold">
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  <span>โอนแล้ว • รอเขตฯ อนุมัติ</span>
                                </span>
                              );
                            }
                            if (res && res.rank === 1) {
                              return (
                                <div className="flex flex-col items-end gap-1">
                                  {res.districtReturnNote && (
                                    <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                                      เขตฯ ส่งกลับ: {res.districtReturnNote}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleToggleRep(res)}
                                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                                      isSelected
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400 hover:text-blue-700'
                                    }`}
                                  >
                                    {isSelected ? '⭐ ตัวแทนชนะเลิศ' : '+ เลือกเป็นตัวแทน'}
                                  </button>
                                </div>
                              );
                            }
                            if (res) {
                              return (
                                <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 text-[11px]">
                                  เฉพาะชนะเลิศอันดับ 1
                                </span>
                              );
                            }
                            return (
                              <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 text-[11px]">
                                รอคะแนน
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DirectOfflineRepModal
        isOpen={showOfflineRepModal}
        onClose={() => setShowOfflineRepModal(false)}
        selectedNetwork={selectedNetwork}
        isTransferLocked={isTransferLocked}
        isDistrictClosed={isDistrictClosed}
      />
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// TAB 3: OVERVIEW — Summary dashboard for all networks
// ────────────────────────────────────────────────────────────
const TabOverview = ({ onSelectNetwork }) => {
  const { networkRegistrations, networkResults, networkGroups } = useCompetition();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {networkGroups.map(net => {
          const regs = networkRegistrations.filter(r => r.network === net);
          const approved = regs.filter(r => r.status === 'approved').length;
          const pending  = regs.filter(r => r.status === 'pending').length;
          const res      = networkResults.filter(r => r.network === net);
          const transferred = res.filter(r => r.isTransferredToDistrict).length;

          return (
            <div
              key={net}
              onClick={() => onSelectNetwork && onSelectNetwork(net)}
              className="glass-panel p-5 rounded-2xl border border-slate-200 space-y-3 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
                  <p className="font-bold text-slate-800 font-prompt text-sm truncate group-hover:text-blue-600 transition-colors">{net}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xl font-extrabold font-prompt text-slate-800">{regs.length}</p>
                  <p className="text-slate-400">ลงทะเบียน</p>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-100">
                  <p className="text-xl font-extrabold font-prompt text-emerald-700">{approved}</p>
                  <p className="text-slate-400">อนุมัติแล้ว</p>
                </div>
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-100">
                  <p className="text-xl font-extrabold font-prompt text-amber-600">{pending}</p>
                  <p className="text-slate-400">รอการอนุมัติ</p>
                </div>
                <div className="p-2 rounded-xl bg-blue-50 border border-blue-100">
                  <p className="text-xl font-extrabold font-prompt text-blue-600">{transferred}</p>
                  <p className="text-slate-400">โอนสู่เขตแล้ว</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ────────────────────────────────────────────────────────────
const NetworkCompetition = ({ setCurrentPath, currentPath = '' }) => {
  const {
    user,
    effectiveRole,
    isAdmin,
    isDistrictAdmin,
    isSuperAdmin,
    roleMeta,
    can,
    canScoreTasks,
    canEditNetworkData,
  } = useAuth();
  const { networkGroups, committees } = useCompetition();
  const isPrivilegedAdmin = (roleMeta?.tier ?? 0) >= 3;
  const isScopedToUserNetwork = !isPrivilegedAdmin && !!user?.network;
  const isNetworkAdminOrHigher = (roleMeta?.tier ?? 0) >= 2;

  const [selectedNetwork, setSelectedNetwork] = useState(
    user?.network || networkGroups[0] || ''
  );
  const canManageCurrentNetwork = canEditNetworkData(selectedNetwork);
  const isDistrictReadOnly = isDistrictAdmin && !isSuperAdmin && !canManageCurrentNetwork;
  const isDistrictEmergencyMode = isDistrictAdmin && !isSuperAdmin && canManageCurrentNetwork;
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    const queryStr = currentPath.includes('?') ? currentPath.split('?')[1] : window.location.search;
    const params = new URLSearchParams(queryStr);
    const networkParam = params.get('network');
    if (networkParam && !isScopedToUserNetwork && networkGroups.includes(networkParam)) {
      setSelectedNetwork(networkParam);
    }
    const tabParam = params.get('tab');
    const validTabs = ['dashboard', 'registration', 'results', 'transfer', 'users', 'schedule', 'overview'];
    if (tabParam && validTabs.includes(tabParam)) {
      if (tabParam === 'overview' && !isPrivilegedAdmin) return;
      if ((tabParam === 'users' || tabParam === 'dashboard') && !isNetworkAdminOrHigher) return;
      setActiveTab(tabParam);
    }
  }, [currentPath, isPrivilegedAdmin, isNetworkAdminOrHigher, isScopedToUserNetwork, networkGroups]);

  useEffect(() => {
    if (isScopedToUserNetwork && user?.network) {
      setSelectedNetwork(user.network);
    } else if (!selectedNetwork && networkGroups.length > 0) {
      setSelectedNetwork(networkGroups[0]);
    }
  }, [isScopedToUserNetwork, user, networkGroups, selectedNetwork]);

  const pendingNetJudges = useMemo(
    () =>
      (committees || []).filter(
        (c) =>
          (c.stage || 'district') === 'network' &&
          c.network === selectedNetwork &&
          (c.status || 'approved') === 'pending'
      ).length,
    [committees, selectedNetwork]
  );

  const TABS = [
    { id: 'dashboard',    label: 'ภาพรวมงาน', icon: BarChart2 },
    { id: 'schedule',     label: 'กรอบเวลารับสมัคร & แก้ไข', icon: Calendar },
    { id: 'users',        label: 'ผู้ใช้ & เจ้าหน้าที่คะแนน', icon: UserCog },
    { id: 'registration', label: 'ลงทะเบียน & อนุมัติ', icon: UserPlus },
    { id: 'results',      label: 'บันทึกผลคะแนนเครือข่าย', icon: Trophy },
    { id: 'transfer',     label: 'โอนตัวแทนเข้าเขตฯ (แยกรายการ)', icon: Send },
    ...(isPrivilegedAdmin ? [{ id: 'overview', label: 'ภาพรวมทุกกลุ่ม (18 กลุ่ม)', icon: BarChart2 }] : []),
  ];

  if (!user || !isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-slate-300" />
        </div>
        <div className="text-center space-y-1 max-w-md px-4">
          <h2 className="text-slate-700 font-bold font-prompt text-lg">กรุณาเข้าสู่ระบบก่อนใช้งาน</h2>
          <p className="text-slate-500 text-xs font-sarabun">
            หน้านี้สงวนสิทธิ์เฉพาะแอดมินกลุ่มเครือข่าย แอดมินเขตพื้นที่ และแอดมินสูงสุด
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentPath('/login')}
          className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer"
        >
          เข้าสู่ระบบ
        </button>
      </div>
    );
  }

  if (!isNetworkAdminOrHigher) {
    const isSchoolUser = can('register_students');
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-amber-600" />
        </div>
        <div className="text-center space-y-1.5 max-w-md px-4">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">
            สงวนสิทธิ์เฉพาะแอดมินกลุ่มเครือข่ายและผู้ดูแลระดับเขตขึ้นไป
          </h2>
          <p className="text-slate-500 text-xs sm:text-sm font-sarabun leading-relaxed">
            บัญชีแอดมินโรงเรียนและเจ้าหน้าที่บันทึกคะแนนไม่สามารถเข้าถึงศูนย์จัดการกลุ่มเครือข่ายได้
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {isSchoolUser ? (
            <>
              <button
                type="button"
                onClick={() => setCurrentPath('/school-dashboard')}
                className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer shadow-xs"
              >
                ไปแดชบอร์ดโรงเรียน
              </button>
              <button
                type="button"
                onClick={() => setCurrentPath('/register')}
                className="px-5 py-2.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt cursor-pointer"
              >
                ลงทะเบียนแข่งขัน
              </button>
            </>
          ) : canScoreTasks ? (
            <button
              type="button"
              onClick={() => setCurrentPath('/my-tasks')}
              className="px-5 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold font-prompt cursor-pointer"
            >
              ไปหน้างานของฉัน
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCurrentPath('/')}
              className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-prompt cursor-pointer"
            >
              กลับหน้าแรก
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">

      {/* Bespoke Sky & School Network Hero Banner (Dynamic for all 18 Networks) */}
      <div
        className="relative overflow-hidden rounded-3xl border border-sky-200/90 shadow-lg shadow-sky-500/15 bg-cover bg-no-repeat px-5 py-5 sm:px-7 sm:py-6"
        style={{
          backgroundImage: `url(${networkHeroBg})`,
          backgroundPosition: 'right 55%',
        }}
      >
        {/* Subtle left-side luminous veil for razor-sharp Thai text contrast while keeping school & flowers vibrant */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/70 via-sky-50/35 to-transparent" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
            {/* Glossy Sky-Blue Squircle Badge with Soft White Halo */}
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-blue-600 text-white ring-4 sm:ring-[6px] ring-white/85 shadow-lg shadow-blue-500/30 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-7 h-7 sm:w-8 sm:h-8 drop-shadow-xs" />
            </div>

            <div className="min-w-0 space-y-2">
              {/* Top Vivid Pills */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 text-white text-[11px] sm:text-xs font-extrabold font-prompt shadow-md shadow-blue-500/25">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>การแข่งขันระดับกลุ่มเครือข่ายสถานศึกษา</span>
                </span>
                {activeTab !== 'overview' && isScopedToUserNetwork && (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 text-amber-950 text-[11px] sm:text-xs font-extrabold font-prompt shadow-md shadow-amber-500/20">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>ล็อกตามสังกัดของคุณ</span>
                  </span>
                )}
                {activeTab !== 'overview' && !isScopedToUserNetwork && (
                  <div className="relative inline-flex items-center">
                    <select
                      value={selectedNetwork}
                      onChange={e => setSelectedNetwork(e.target.value)}
                      aria-label="เลือกกลุ่มเครือข่าย"
                      className="pl-3.5 pr-8 py-1 rounded-full bg-white/95 hover:bg-white border border-sky-300 text-xs font-extrabold text-blue-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer appearance-none font-prompt transition-colors"
                    >
                      {networkGroups.map(net => (
                        <option key={net} value={net} className="text-slate-800 bg-white">
                          เปลี่ยนเครือข่าย: {net}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-blue-600 pointer-events-none" />
                  </div>
                )}
              </div>

              {/* Bold Two-Tone Headline with Golden Accent Underline & Playful Sparkle */}
              <div className="relative inline-block">
                <h1 className="text-2xl sm:text-3xl md:text-[34px] font-extrabold font-prompt tracking-tight leading-tight flex items-baseline flex-wrap gap-x-2">
                  {activeTab === 'overview' ? (
                    <span className="text-[#153E75] drop-shadow-[0_2px_0_rgba(255,255,255,0.9)]">
                      ภาพรวมทุกกลุ่มเครือข่าย (18 กลุ่ม)
                    </span>
                  ) : (
                    <>
                      <span className="text-[#153E75] drop-shadow-[0_2px_0_rgba(255,255,255,0.95)]">
                        กลุ่มเครือข่าย
                      </span>
                      <span className="relative inline-flex items-center gap-1.5">
                        <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-500 bg-clip-text text-transparent drop-shadow-[0_2px_0_rgba(255,255,255,0.85)]">
                          {selectedNetwork}
                        </span>
                        {/* Playful fresh-green sparkle accent */}
                        <svg className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-500 -mt-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                          <path d="M5 9L9 4" />
                          <path d="M11 12L17 9" />
                          <path d="M10 17L15 17" />
                        </svg>
                      </span>
                    </>
                  )}
                </h1>
                {/* Sleek Golden Brush Underline */}
                <div className="mt-0.5 h-1 w-44 sm:w-56 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-transparent opacity-90" />
              </div>

              {/* Frosted White Subtitle Pill */}
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-sky-200/80 shadow-xs text-[11.5px] sm:text-xs font-bold font-sarabun text-slate-700">
                  <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>ระบบลงทะเบียน · บันทึกผลคะแนน · คัดเลือกตัวแทนสู่ระดับเขตพื้นที่การศึกษา</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right White Pill CTA Button */}
          <button
            type="button"
            onClick={() => setCurrentPath('/committees?stage=network')}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full bg-white/95 hover:bg-white text-emerald-700 border border-white shadow-lg shadow-sky-900/15 text-xs sm:text-[13px] font-extrabold font-prompt transition-all hover:-translate-y-0.5 cursor-pointer self-start lg:self-center shrink-0"
          >
            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>รับสมัคร/อนุมัติกรรมการเครือข่าย</span>
            {pendingNetJudges > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10.5px] font-extrabold">
                รอตรวจ {pendingNetJudges}
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-emerald-500 shrink-0" />
          </button>
        </div>
      </div>

      {/* District Admin Read-Only vs Emergency Override Banner */}
      {activeTab !== 'overview' && isDistrictReadOnly && (
        <div className="rounded-2xl px-4 py-3 bg-sky-50/95 border border-sky-200 text-sky-900 flex items-start sm:items-center gap-2.5 text-xs font-sarabun shadow-2xs">
          <Lock className="w-4 h-4 text-sky-600 shrink-0 mt-0.5 sm:mt-0" />
          <p className="leading-relaxed">
            <strong className="font-prompt font-extrabold">โหมดดูติดตามเท่านั้น (Read-Only):</strong>{' '}
            แอดมินเขตพื้นที่สามารถดูภาพรวมและตรวจสอบความคืบหน้าของเครือข่าย {selectedNetwork} ได้ แต่ไม่สามารถแก้ไขข้อมูลแทนเครือข่าย (หากมีกรณีฉุกเฉินให้แอดมินสูงสุดเปิดสิทธิ์ชั่วคราวที่เมนูจัดการผู้ใช้งาน)
          </p>
        </div>
      )}
      {activeTab !== 'overview' && isDistrictEmergencyMode && (
        <div className="rounded-2xl px-4 py-3 bg-amber-50/95 border border-amber-300 text-amber-950 flex items-start sm:items-center gap-2.5 text-xs font-sarabun shadow-2xs">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
          <p className="leading-relaxed">
            <strong className="font-prompt font-extrabold">โหมดช่วยแก้ไขฉุกเฉิน:</strong>{' '}
            คุณได้รับอนุญาตจากแอดมินสูงสุดให้ช่วยจัดการข้อมูลเครือข่าย {selectedNetwork} เป็นกรณีพิเศษ
          </p>
        </div>
      )}

      {/* Vibrant Full-Width Tab Navigation */}
      <div className="bg-white/95 backdrop-blur-md p-2 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const tabColors = {
              dashboard:    { grad: 'from-blue-600 to-indigo-600', shadow: 'shadow-blue-500/25', text: 'text-blue-600', bg: 'bg-blue-50' },
              registration: { grad: 'from-emerald-500 to-teal-600', shadow: 'shadow-emerald-500/25', text: 'text-emerald-600', bg: 'bg-emerald-50' },
              results:      { grad: 'from-amber-500 to-orange-500', shadow: 'shadow-amber-500/25', text: 'text-amber-600', bg: 'bg-amber-50' },
              transfer:     { grad: 'from-sky-500 to-cyan-600', shadow: 'shadow-sky-500/25', text: 'text-sky-600', bg: 'bg-sky-50' },
              users:        { grad: 'from-purple-600 to-indigo-600', shadow: 'shadow-purple-500/25', text: 'text-purple-600', bg: 'bg-purple-50' },
              schedule:     { grad: 'from-rose-500 to-pink-500', shadow: 'shadow-rose-500/25', text: 'text-rose-600', bg: 'bg-rose-50' },
              overview:     { grad: 'from-blue-600 to-sky-500', shadow: 'shadow-blue-500/25', text: 'text-blue-600', bg: 'bg-blue-50' },
            }[tab.id] || { grad: 'from-blue-500 to-sky-600', shadow: 'shadow-blue-500/25', text: 'text-blue-600', bg: 'bg-blue-50' };

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold font-prompt transition-all cursor-pointer whitespace-nowrap
                  ${isActive
                    ? `bg-gradient-to-r ${tabColors.grad} text-white shadow-md ${tabColors.shadow}`
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
              >
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive ? 'bg-white/20 text-white' : `${tabColors.bg} ${tabColors.text}`
                }`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'dashboard' && (
          <NetworkDashboardOverview
            selectedNetwork={selectedNetwork}
            onSwitchTab={(tabId) => setActiveTab(tabId)}
            setCurrentPath={setCurrentPath}
            canManage={canManageCurrentNetwork}
          />
        )}
        {activeTab === 'registration' && (
          <TabRegistration
            selectedNetwork={selectedNetwork}
            effectiveRole={isDistrictReadOnly ? ROLES.SCHOOL_ADMIN : effectiveRole}
            user={user}
            onOpenSchedule={() => setActiveTab('schedule')}
          />
        )}
        {activeTab === 'results' && (
          <TabResults
            selectedNetwork={selectedNetwork}
            effectiveRole={isDistrictReadOnly ? ROLES.SCHOOL_ADMIN : effectiveRole}
            onOpenTransfer={canManageCurrentNetwork ? () => setActiveTab('transfer') : undefined}
          />
        )}
        {activeTab === 'transfer' && (
          isDistrictReadOnly ? (
            <div className="glass-panel rounded-3xl p-8 text-center border border-sky-200 bg-white/95 space-y-2">
              <Lock className="w-8 h-8 text-sky-500 mx-auto" />
              <h3 className="text-base font-extrabold font-prompt text-slate-800">
                สงวนสิทธิ์การโอนตัวแทนไว้สำหรับแอดมินเครือข่าย {selectedNetwork}
              </h3>
              <p className="text-xs text-slate-500 font-sarabun max-w-md mx-auto">
                แอดมินเขตพื้นที่อยู่ในโหมดดูติดตามเท่านั้น หากเครือข่ายมีเหตุฉุกเฉินไม่สามารถโอนตัวแทนเองได้ กรุณาให้แอดมินสูงสุดเปิดสิทธิ์แก้ไขฉุกเฉินให้เป็นรายกรณี
              </p>
            </div>
          ) : (
            <TabTransferToDistrict
              selectedNetwork={selectedNetwork}
              effectiveRole={effectiveRole}
              onGoToResults={() => setActiveTab('results')}
            />
          )
        )}
        {activeTab === 'users' && (
          <NetworkUsersAndScorers
            networkName={selectedNetwork}
            stageScope="network"
            canManage={canManageCurrentNetwork}
          />
        )}
        {activeTab === 'schedule' && (
          <NetworkScheduleControl
            networkName={selectedNetwork}
            canEdit={canManageCurrentNetwork}
            user={user}
          />
        )}
        {activeTab === 'overview' && (
          <TabOverview
            onSelectNetwork={(net) => {
              setSelectedNetwork(net);
              setActiveTab('registration');
            }}
          />
        )}
      </div>
    </div>
  );
};

export default NetworkCompetition;
