import React, { useState, useMemo, useEffect } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import TeamMembersEditor from '../components/TeamMembersEditor';
import IdCardPrintModal from '../components/IdCardPrintModal';
import NetworkScheduleControl from '../components/NetworkScheduleControl';
import NetworkUsersAndScorers from '../components/NetworkUsersAndScorers';
import NetworkDashboardOverview from '../components/NetworkDashboardOverview';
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
  Calendar, Clock, UserCheck, UserCog, Medal, Check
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
  'เหรียญทอง':    'bg-amber-50 text-amber-700 border-amber-300',
  'เหรียญเงิน':  'bg-slate-100 text-slate-600 border-slate-300',
  'เหรียญทองแดง':'bg-orange-50 text-orange-700 border-orange-300',
  'เข้าร่วม':    'bg-slate-50 text-slate-500 border-slate-200',
};

// ────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const cfg = STATUS_MAP[status] || STATUS_MAP.pending;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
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

// ────────────────────────────────────────────────────────────
// TAB 1: REGISTRATION — School Admin ลงทะเบียน | Network Admin อนุมัติ
// ────────────────────────────────────────────────────────────
const TabRegistration = ({ selectedNetwork, effectiveRole, user, onOpenSchedule }) => {
  const { addToast } = useToast();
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
  const [searchQuery, setSearchQuery] = useState('');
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

  const filtered = useMemo(() => {
    let list = networkRegistrations.filter(r => r.network === selectedNetwork);
    // School Admin sees own school first/by default if desired, or can view all in their network read-only
    if (filterStatus !== 'all') list = list.filter(r => r.status === filterStatus);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(r =>
        (r.studentName || '').toLowerCase().includes(q) ||
        (r.schoolName || '').toLowerCase().includes(q) ||
        (r.competitionName || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [networkRegistrations, selectedNetwork, filterStatus, searchQuery]);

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
    if (!window.confirm(`ต้องการลบรายชื่อ "${reg.studentName}" หรือไม่?`)) return;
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

        {(searchQuery || filterStatus !== 'all') && (
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setFilterStatus('all'); }}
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

        {filtered.length > 0 && (
          <button
            type="button"
            onClick={() => setIdCardEntries(filtered)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs shrink-0"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>พิมพ์บัตรประจำตัว ({filtered.length})</span>
          </button>
        )}
      </div>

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
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">รายการแข่งขัน *</label>
              <select
                value={form.competitionId}
                onChange={e => setForm(f => ({ ...f, competitionId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-400 font-sarabun"
                required
              >
                <option value="">-- เลือกรายการแข่งขัน --</option>
                {groupedEnabledComps.map(([grpName, comps]) => (
                  <optgroup key={grpName} label={grpName}>
                    {comps.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} | {c.name} ({c.level}) • นักเรียน {c.maxParticipantsPerSchool || 1} / ครู {c.maxTeachersPerSchool || 1}{chosenSchoolRegCompIds.has(c.id) ? ' ✓ [สมัครแล้ว]' : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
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
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">รายการ / นักเรียน</th>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider hidden sm:table-cell">โรงเรียน / ครู</th>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">สถานะ</th>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">จัดการ / บัตร</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sarabun">
              {filtered.length === 0 ? (
                <tr><td colSpan={4} className="py-12 text-center text-slate-400">ยังไม่มีรายการลงทะเบียน</td></tr>
              ) : filtered.map(r => {
                const isOwnSchool = isSchool && r.schoolName === userSchool?.name;
                const isOwnSchoolPending = isOwnSchool && r.status === 'pending';
                const members = normalizeEntryMembers(r, false);
                const photoCount = members.students.filter(s => s.photo).length + members.teachers.filter(t => t.photo).length;
                const totalMembers = members.students.length + members.teachers.length;
                return (
                <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800 font-prompt">{r.competitionName}</p>
                    <p className="text-slate-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <Users className="w-3 h-3 shrink-0" />
                      <span>{r.studentName}</span>
                      {r.studentLevel && <span className="text-slate-400">({r.studentLevel})</span>}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                        นักเรียน {members.students.length} • ครู {members.teachers.length}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        photoCount > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                      }`}>
                        <Camera className="w-2.5 h-2.5" /> รูป {photoCount}/{totalMembers}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                      <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{r.schoolName}</span>
                    </p>
                    <p className="text-slate-400">ครู{r.teacherName}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setIdCardEntries([r])}
                        title="พิมพ์บัตรประจำตัวนักเรียนและครู"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        <span>พิมพ์บัตร</span>
                      </button>

                      {(isNetwork || isOwnSchool) && (
                        isEditLocked ? (
                          <span
                            title={netSchedule.edit.reason || 'ปิดการแก้ไขรายชื่อตามกรอบเวลาแล้ว'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-[11px] font-bold"
                          >
                            <Lock className="w-3 h-3" />
                            <span>ล็อกแก้ไข</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditMembersModal(r)}
                            title="แก้ไขรายชื่อ / อัปโหลดรูปถ่าย"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>รูปถ่าย/รายชื่อ</span>
                          </button>
                        )
                      )}

                      {isNetwork && r.status === 'pending' && (
                        <>
                          <button onClick={() => handleApprove(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 cursor-pointer">
                            <Check className="w-3.5 h-3.5" />
                            <span>อนุมัติ</span>
                          </button>
                          <button onClick={() => handleReject(r.id)}
                            aria-label="ปฏิเสธ"
                            className="inline-flex items-center justify-center px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[11px] font-bold hover:bg-red-100 cursor-pointer">
                            <X className="w-3.5 h-3.5" />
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
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-2xl w-full shadow-2xl border border-slate-200 max-h-[88vh] overflow-y-auto space-y-4">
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
  const { addToast } = useToast();
  const { roleMeta } = useAuth();
  const {
    networkRegistrations, networkResults,
    saveNetworkResult, toggleSelectForDistrict,
    transferSelectedToDistrict, recalcNetworkRanks,
    systemLocks,
  } = useCompetition();

  const isAdminOverride = (roleMeta?.tier ?? 1) >= 3;
  const isDistrictClosed = !systemLocks?.districtCompetitionOpen;
  const isScoringLocked = !systemLocks?.allowNetworkScoring && !isAdminOverride;
  const isTransferLocked = (isDistrictClosed || !systemLocks?.allowTransferToDistrict) && !isAdminOverride;

  const isNetwork = [ROLES.NETWORK_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.CENTRAL_ADMIN, ROLES.SUPER_ADMIN].includes(effectiveRole);
  const [editingId, setEditingId] = useState(null);
  const [scoreInput, setScoreInput] = useState('');
  const [filterComp, setFilterComp] = useState('all');
  const [isTransferring, setIsTransferring] = useState(false);

  // Approved registrations in this network
  const approvedRegs = networkRegistrations.filter(
    r => r.network === selectedNetwork && r.status === 'approved'
  );

  // Unique competitions in this network
  const competitionOptions = [...new Map(approvedRegs.map(r => [r.competitionId, r])).values()];

  const filteredRegs = filterComp === 'all'
    ? approvedRegs
    : approvedRegs.filter(r => r.competitionId === filterComp);

  const getResult = (regId) => networkResults.find(r => r.networkRegId === regId);

  const handleSaveScore = async (reg) => {
    if (!isNetwork) {
      addToast('สิทธิ์การบันทึกคะแนนเป็นของแอดมินศูนย์เครือข่าย', 'error');
      return;
    }
    if (isScoringLocked) {
      addToast('ระบบปิดการบันทึกคะแนนระดับกลุ่มเครือข่ายตามกรอบเวลาแล้ว', 'error');
      return;
    }
    const score = parseFloat(scoreInput);
    if (isNaN(score) || score < 0 || score > 100) {
      addToast('คะแนนต้องอยู่ระหว่าง 0-100', 'error'); return;
    }
    try {
      await saveNetworkResult({
        networkRegId: reg.id,
        competitionId: reg.competitionId,
        competitionName: reg.competitionName,
        network: reg.network,
        schoolName: reg.schoolName,
        studentName: reg.studentName,
        teacherName: reg.teacherName,
        score,
        isSelectedForDistrict: getResult(reg.id)?.isSelectedForDistrict || false,
        isTransferredToDistrict: getResult(reg.id)?.isTransferredToDistrict || false,
      });
      addToast(`บันทึกคะแนน ${reg.studentName} เรียบร้อยแล้ว (จัดอันดับและเหรียญตามเกณฑ์อัตโนมัติ)`, 'success');
      setEditingId(null);
      setScoreInput('');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกคะแนน', 'error');
    }
  };

  const handleSelectAllRank1 = async () => {
    if (!isNetwork) return;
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
      r => r.network === selectedNetwork && r.rank === 1 && r.isSelectedForDistrict && !r.isTransferredToDistrict
    );
    if (selected.length === 0) {
      addToast('ยังไม่ได้เลือกตัวแทนชนะเลิศ (อันดับ 1) เพื่อโอนย้าย', 'error'); return;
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

  const scoredCount      = approvedRegs.filter(reg => Boolean(getResult(reg.id))).length;
  const selectedCount    = networkResults.filter(r => r.network === selectedNetwork && r.rank === 1 && r.isSelectedForDistrict && !r.isTransferredToDistrict).length;
  const transferredCount = networkResults.filter(r => r.network === selectedNetwork && r.isTransferredToDistrict).length;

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

      {/* Filter + Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative">
          <Filter className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <select
            value={filterComp} onChange={e => setFilterComp(e.target.value)}
            className="pl-8 pr-7 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 appearance-none cursor-pointer font-sarabun focus:outline-none focus:border-blue-400"
          >
            <option value="all">ทุกรายการแข่งขัน</option>
            {competitionOptions.map(c => (
              <option key={c.competitionId} value={c.competitionId}>{c.competitionName}</option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isNetwork && onOpenTransfer && (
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

          {isNetwork && !isScoringLocked && (
            <button
              type="button"
              onClick={handleSelectAllRank1}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs cursor-pointer transition-all"
            >
              <Star className="w-3.5 h-3.5 text-amber-500" />
              <span>เลือกอันดับ 1 ทุกรายการเป็นตัวแทน</span>
            </button>
          )}

          {isNetwork && selectedCount > 0 && (
            isTransferLocked ? (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 text-amber-800 font-bold text-xs border border-amber-200 select-none">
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
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 disabled:opacity-60 text-white font-bold text-xs shadow-md shadow-blue-500/20 cursor-pointer transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{isTransferring ? 'กำลังโอนข้อมูล...' : `โอนย้าย ${selectedCount} ตัวแทน → ระดับเขตฯ`}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-500 font-sarabun">
        * เกณฑ์เหรียญรางวัลตามระดับคะแนน: เหรียญทอง (80-100) · เหรียญเงิน (70-79) · เหรียญทองแดง (60-69)
      </p>

      {/* Results Table */}
      <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden">
        {filteredRegs.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            ยังไม่มีผู้เข้าแข่งขัน (อนุมัติ) ในกลุ่มนี้
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">รายการ / นักเรียน</th>
                  <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider hidden sm:table-cell">โรงเรียน</th>
                  <th className="text-center px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">คะแนน</th>
                  <th className="text-center px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">อันดับ / รางวัล</th>
                  <th className="text-center px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">ตัวแทนเขตฯ</th>
                  {isNetwork && <th className="text-left px-4 py-3 text-slate-400 font-semibold uppercase tracking-wider">จัดการ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sarabun">
                {filteredRegs.map(reg => {
                  const res = getResult(reg.id);
                  const isEditing = editingId === reg.id;
                  return (
                    <tr key={reg.id} className={`hover:bg-slate-50/60 transition-colors ${res?.isSelectedForDistrict ? 'bg-blue-50/30' : ''}`}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-800 font-prompt">{reg.competitionName}</p>
                        <p className="text-slate-500 mt-0.5">{reg.studentName}</p>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <p className="inline-flex items-center gap-1.5 text-slate-700">
                          <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>{reg.schoolName}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isEditing ? (
                          <input
                            type="number" min="0" max="100" step="0.5"
                            value={scoreInput} onChange={e => setScoreInput(e.target.value)}
                            placeholder="0–100"
                            className="w-20 px-2 py-1 rounded-lg border border-blue-300 text-center focus:outline-none text-slate-800 bg-white"
                            autoFocus
                          />
                        ) : (
                          <span className={`text-lg font-extrabold font-prompt ${res ? 'text-slate-800' : 'text-slate-300'}`}>
                            {res ? res.score : '—'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {res ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-extrabold text-slate-700 font-prompt">#{res.rank}</span>
                            <AwardBadge level={res.awardLevel} />
                          </div>
                        ) : (
                          <span className="text-slate-300 text-lg">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {res?.isTransferredToDistrict ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />โอนย้ายแล้ว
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
                      {isNetwork && (
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <div className="flex gap-1.5">
                              <button onClick={() => handleSaveScore(reg)}
                                className="px-3 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold hover:bg-blue-700 cursor-pointer">
                                บันทึก
                              </button>
                              <button onClick={() => { setEditingId(null); setScoreInput(''); }}
                                className="px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] cursor-pointer">
                                ยกเลิก
                              </button>
                            </div>
                          ) : isScoringLocked ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-medium border border-slate-200">
                              <Lock className="w-3 h-3 text-slate-400" />
                              <span>ล็อกคะแนน</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => { setEditingId(reg.id); setScoreInput(res?.score ?? ''); }}
                              className="flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-blue-50 hover:border-blue-300 cursor-pointer transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              {res ? 'แก้ไขคะแนน' : 'บันทึกคะแนน'}
                            </button>
                          )}
                        </td>
                      )}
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
    toggleSelectForDistrict,
    transferSelectedToDistrict,
    systemLocks,
  } = useCompetition();

  const isNetwork = [ROLES.NETWORK_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.CENTRAL_ADMIN, ROLES.SUPER_ADMIN].includes(effectiveRole);
  const isAdminOverride = (roleMeta?.tier ?? 1) >= 3;
  const isDistrictClosed = !systemLocks?.districtCompetitionOpen;
  const isTransferLocked = (isDistrictClosed || !systemLocks?.allowTransferToDistrict) && !isAdminOverride;

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'ready' | 'needs_selection' | 'transferred' | 'unscored'
  const [transferringCompId, setTransferringCompId] = useState(null);
  const [isTransferringAll, setIsTransferringAll] = useState(false);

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
      addToast(`โอนตัวแทนรายการ "${card.competitionName}" จำนวน ${res.transferredCount} ทีม เข้าสู่ระดับเขตฯ เรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการโอนตัวแทนรายการนี้', 'error');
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
      addToast(`โอนตัวแทนทั้งหมด ${res.transferredCount} ทีม เข้าสู่ระดับเขตพื้นที่เรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการโอนตัวแทนเข้าสู่ระดับเขตฯ', 'error');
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
          {isAdminOverride && (
            <span className="px-2.5 py-1 rounded-full bg-white/85 border border-amber-300 text-amber-900 text-[10px] font-bold shrink-0">
              สิทธิ์แอดมินเขต/สูงสุด: โอนได้ทันที
            </span>
          )}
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
        <div className="glass-panel p-10 rounded-2xl border border-slate-200 text-center space-y-2 text-xs text-slate-400 font-sarabun">
          <Trophy className="w-8 h-8 mx-auto text-slate-300" />
          <p className="font-bold text-slate-600 font-prompt text-sm">ไม่พบรายการแข่งขันตามเงื่อนไขที่เลือก</p>
          <p>ตรวจสอบว่ามีผู้เข้าแข่งขันที่อนุมัติแล้วในกลุ่ม {selectedNetwork} หรือปรับตัวกรองด้านบน</p>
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

                          {isTransferred ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>โอนเข้าเขตแล้ว</span>
                            </span>
                          ) : res && res.rank === 1 ? (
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
                          ) : res ? (
                            <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 text-[11px]">
                              เฉพาะชนะเลิศอันดับ 1
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 text-[11px]">
                              รอคะแนน
                            </span>
                          )}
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
  const { user, effectiveRole, isAdmin, roleMeta, can, canScoreTasks } = useAuth();
  const { networkGroups, committees } = useCompetition();
  const isPrivilegedAdmin = (roleMeta?.tier ?? 0) >= 3;
  const isScopedToUserNetwork = !isPrivilegedAdmin && !!user?.network;
  const isNetworkAdminOrHigher = (roleMeta?.tier ?? 0) >= 2;

  const [selectedNetwork, setSelectedNetwork] = useState(
    user?.network || networkGroups[0] || ''
  );
  const [activeTab, setActiveTab] = useState(() =>
    (roleMeta?.tier ?? 0) >= 2 ? 'dashboard' : 'registration'
  );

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

  const TABS = isNetworkAdminOrHigher
    ? [
        { id: 'dashboard',    label: 'ภาพรวมงาน', icon: BarChart2 },
        { id: 'registration', label: 'ลงทะเบียน & อนุมัติ', icon: UserPlus },
        { id: 'results',      label: 'บันทึกผลคะแนนเครือข่าย', icon: Trophy },
        { id: 'transfer',     label: 'โอนตัวแทนเข้าเขตฯ (แยกรายการ)', icon: Send },
        { id: 'users',        label: 'ผู้ใช้ & เจ้าหน้าที่คะแนน', icon: UserCog },
        { id: 'schedule',     label: 'กรอบเวลารับสมัคร & แก้ไข', icon: Calendar },
        ...(isPrivilegedAdmin ? [{ id: 'overview', label: 'ภาพรวมทุกกลุ่ม (18 กลุ่ม)', icon: BarChart2 }] : []),
      ]
    : [
        { id: 'registration', label: 'ลงทะเบียนเข้าเครือข่าย', icon: UserPlus },
        { id: 'results',      label: 'ผลการแข่งขันเครือข่าย', icon: Trophy },
        { id: 'schedule',     label: 'กรอบเวลารับสมัคร & แก้ไข', icon: Calendar },
      ];

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-slate-300" />
        </div>
        <div className="text-center">
          <h2 className="text-slate-600 font-bold font-prompt text-lg">กรุณาเข้าสู่ระบบก่อนใช้งาน</h2>
          <p className="text-slate-400 text-xs mt-1">หน้านี้ต้องมีสิทธิ์อย่างน้อยระดับแอดมินโรงเรียน</p>
        </div>
        <button onClick={() => setCurrentPath('/login')}
          className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer">
          เข้าสู่ระบบ
        </button>
      </div>
    );
  }

  if (!can('register_students') && !isNetworkAdminOrHigher && canScoreTasks) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-purple-600" />
        </div>
        <div className="text-center space-y-1 max-w-md px-4">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">หน้านี้สำหรับแอดมินโรงเรียนและแอดมินเครือข่าย</h2>
          <p className="text-slate-500 text-xs font-sarabun">บัญชีเจ้าหน้าที่กรอกคะแนนสามารถเข้ากรอกคะแนนได้ที่เมนู &quot;งานของฉัน&quot;</p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentPath('/my-tasks')}
          className="px-5 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
        >
          ไปหน้างานของฉัน
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">

      {/* Header with Modern Colorful Badge */}
      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-sky-500 to-cyan-400 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-xs font-semibold uppercase tracking-wider mb-0.5">
              <span>Network Group Competition System</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              การแข่งขันระดับกลุ่มเครือข่ายสถานศึกษา
            </h1>
            <p className="text-slate-500 text-xs mt-0.5 font-sarabun">
              ระบบลงทะเบียน · บันทึกผล · คัดเลือกตัวแทน → ระดับเขตพื้นที่การศึกษา
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCurrentPath('/committees?stage=network')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold font-prompt shadow-xs transition-all cursor-pointer self-start sm:self-auto shrink-0"
        >
          <UserCheck className="w-4 h-4 text-emerald-600" />
          <span>รับสมัคร/อนุมัติกรรมการเครือข่าย</span>
          {pendingNetJudges > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10.5px] font-bold">
              รอตรวจ {pendingNetJudges}
            </span>
          )}
        </button>
      </div>

      {/* Unified Toolbar: Tabs Navigation + Network Selector */}
      <div className="glass-panel p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const tabColors = {
              dashboard:    { grad: 'from-blue-600 to-indigo-600', text: 'text-blue-600', bg: 'bg-blue-50' },
              registration: { grad: 'from-emerald-500 to-teal-600', text: 'text-emerald-600', bg: 'bg-emerald-50' },
              results:      { grad: 'from-amber-400 via-orange-500 to-yellow-500', text: 'text-amber-600', bg: 'bg-amber-50' },
              transfer:     { grad: 'from-blue-600 via-cyan-500 to-teal-500', text: 'text-blue-600', bg: 'bg-blue-50' },
              users:        { grad: 'from-purple-600 via-indigo-600 to-blue-600', text: 'text-purple-600', bg: 'bg-purple-50' },
              schedule:     { grad: 'from-rose-500 to-pink-500', text: 'text-rose-600', bg: 'bg-rose-50' },
              overview:     { grad: 'from-blue-600 to-sky-500', text: 'text-blue-600', bg: 'bg-blue-50' },
            }[tab.id] || { grad: 'from-blue-500 to-sky-600', text: 'text-blue-600', bg: 'bg-blue-50' };

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap
                  ${isActive
                    ? 'bg-white text-slate-800 shadow-sm border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
              >
                <div className={`w-5.5 h-5.5 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive ? `bg-gradient-to-tr ${tabColors.grad} text-white shadow-2xs` : `${tabColors.bg} ${tabColors.text}`
                }`}>
                  <Icon className="w-3 h-3" />
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Network Selector (hide on overview tab) */}
        {activeTab !== 'overview' && (
          <div className="flex items-center gap-2.5 flex-wrap">
            <label className="text-xs font-bold text-slate-600 shrink-0 font-prompt">กลุ่มเครือข่าย:</label>
            {isScopedToUserNetwork ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 font-sarabun">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>{selectedNetwork}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white text-emerald-700 border border-emerald-200">
                  ล็อกตามสังกัดของคุณ
                </span>
              </div>
            ) : (
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={selectedNetwork}
                  onChange={e => setSelectedNetwork(e.target.value)}
                  className="pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer appearance-none min-w-[210px] font-sarabun"
                >
                  {networkGroups.map(net => (
                    <option key={net} value={net}>{net}</option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'dashboard' && (
          <NetworkDashboardOverview
            selectedNetwork={selectedNetwork}
            onSwitchTab={(tabId) => setActiveTab(tabId)}
            setCurrentPath={setCurrentPath}
            canManage={isNetworkAdminOrHigher}
          />
        )}
        {activeTab === 'registration' && (
          <TabRegistration
            selectedNetwork={selectedNetwork}
            effectiveRole={effectiveRole}
            user={user}
            onOpenSchedule={() => setActiveTab('schedule')}
          />
        )}
        {activeTab === 'results' && (
          <TabResults
            selectedNetwork={selectedNetwork}
            effectiveRole={effectiveRole}
            onOpenTransfer={isNetworkAdminOrHigher ? () => setActiveTab('transfer') : undefined}
          />
        )}
        {activeTab === 'transfer' && (
          <TabTransferToDistrict
            selectedNetwork={selectedNetwork}
            effectiveRole={effectiveRole}
            onGoToResults={() => setActiveTab('results')}
          />
        )}
        {activeTab === 'users' && (
          <NetworkUsersAndScorers
            networkName={selectedNetwork}
            stageScope="network"
            canManage={isNetworkAdminOrHigher}
          />
        )}
        {activeTab === 'schedule' && (
          <NetworkScheduleControl
            networkName={selectedNetwork}
            canEdit={isNetworkAdminOrHigher}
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
