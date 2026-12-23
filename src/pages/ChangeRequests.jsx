import React, { useState, useMemo, useEffect } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { normalizeEntryMembers } from '../utils/memberUtils';
import {
  FileEdit,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Building2,
  Trophy,
  Lock,
  Printer,
  X,
  ArrowRight,
  Search,
  RotateCcw,
  Trash2,
} from 'lucide-react';

const PETITION_TYPES = {
  spelling: {
    id: 'spelling',
    label: 'แก้ไขคำสะกด / คำนำหน้า / ระดับชั้น',
    short: 'แก้ไขคำสะกด',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    desc: 'คนเดิม — ยื่นได้ตลอดเวลา แม้ยืนยันผลเป็นทางการแล้ว',
  },
  substitute: {
    id: 'substitute',
    label: 'เปลี่ยนตัวผู้เข้าแข่งขัน (คนใหม่แทนคนเดิม)',
    short: 'เปลี่ยนตัว',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    desc: 'ยื่นได้หลังปิดรับสมัคร (ห้ามเปลี่ยนตัวหลังยืนยันผลเป็นทางการ)',
  },
  add_member: {
    id: 'add_member',
    label: 'เพิ่มสมาชิกใหม่ (ภายในโควตา)',
    short: 'เพิ่มสมาชิก',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    desc: 'ยื่นได้หลังปิดรับสมัคร (ห้ามเพิ่มใหม่หลังยืนยันผลเป็นทางการ)',
  },
};

const PETITION_STATUS = {
  pending: { label: 'รอตรวจสอบ / อนุมัติ', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },
  approved: { label: 'อนุมัติและอัปเดตแล้ว', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  rejected: { label: 'ไม่อนุมัติ', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
};

const ChangeRequests = ({ setCurrentPath }) => {
  const { user, roleMeta, canRegisterSchool, canScoreTasks } = useAuth();
  const {
    competitions,
    networkRegistrations,
    participants,
    changeRequests,
    addChangeRequest,
    approveChangeRequest,
    rejectChangeRequest,
    deleteChangeRequest,
    isCompetitionOfficiallyConfirmed,
  } = useCompetition();
  const { addToast, confirmDialog, promptDialog } = useToast();

  const userTier = roleMeta?.tier ?? 0;
  const isPrivilegedAdmin = userTier >= 3;
  const isNetworkAdmin = userTier === 2;
  const isSchoolAdmin = userTier === 1 && canRegisterSchool;

  const [stageFilter, setStageFilter] = useState(() => (isNetworkAdmin ? 'network' : 'ALL'));
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    if (isNetworkAdmin) {
      setStageFilter('network');
      setModalStage('network');
    }
  }, [isNetworkAdmin]);
  const [searchQuery, setSearchQuery] = useState('');

  // Submit Petition Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalStage, setModalStage] = useState('network');
  const [selectedEntryId, setSelectedEntryId] = useState('');
  const [petitionType, setPetitionType] = useState('spelling');
  const [memberRole, setMemberRole] = useState('student'); // 'student' | 'teacher'
  const [memberIndex, setMemberIndex] = useState(0);
  const [newName, setNewName] = useState('');
  const [newLevel, setNewLevel] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Printable Slip State
  const [printItem, setPrintItem] = useState(null);

  // Scope visible changeRequests by role
  const visibleRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (changeRequests || []).filter((req) => {
      if (isSchoolAdmin) {
        const matchSchool =
          (user?.schoolId && req.schoolId === user.schoolId) ||
          (user?.schoolName && req.schoolName === user.schoolName);
        if (!matchSchool) return false;
      } else if (isNetworkAdmin && user?.network) {
        if (req.network !== user.network) return false;
      }
      if (stageFilter !== 'ALL' && req.stage !== stageFilter) return false;
      if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
      if (q) {
        const hay = `${req.schoolName || ''} ${req.competitionName || ''} ${req.summaryLine || ''} ${req.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [changeRequests, isSchoolAdmin, isNetworkAdmin, user, stageFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const base = visibleRequests;
    return {
      total: base.length,
      pending: base.filter((r) => r.status === 'pending').length,
      approved: base.filter((r) => r.status === 'approved').length,
      rejected: base.filter((r) => r.status === 'rejected').length,
    };
  }, [visibleRequests]);

  // Available entries for submitting petition
  const availableEntries = useMemo(() => {
    const raw = modalStage === 'network' ? networkRegistrations : participants;
    return (raw || []).filter((e) => {
      if (modalStage === 'district' && !isPrivilegedAdmin) {
        if (e.status !== 'approved') return false;
      } else if (e.status === 'rejected') {
        return false;
      }
      if (isSchoolAdmin) {
        return (
          (user?.schoolId && e.schoolId === user.schoolId) ||
          (user?.schoolName && e.schoolName === user.schoolName)
        );
      }
      if (isNetworkAdmin && user?.network) {
        return e.network === user.network;
      }
      return true;
    });
  }, [modalStage, networkRegistrations, participants, isSchoolAdmin, isNetworkAdmin, user]);

  const selectedEntry = useMemo(
    () => availableEntries.find((e) => e.id === selectedEntryId) || null,
    [availableEntries, selectedEntryId]
  );

  const selectedComp = useMemo(
    () => (competitions || []).find((c) => c.id === selectedEntry?.competitionId) || null,
    [competitions, selectedEntry]
  );

  const isSelectedCompConfirmed = useMemo(() => {
    if (!selectedEntry) return false;
    return isCompetitionOfficiallyConfirmed(
      modalStage,
      selectedEntry.competitionId,
      modalStage === 'network' ? selectedEntry.network : ''
    );
  }, [selectedEntry, modalStage, isCompetitionOfficiallyConfirmed]);

  const entryMembers = useMemo(() => {
    if (!selectedEntry) return { students: [], teachers: [] };
    return normalizeEntryMembers(selectedEntry);
  }, [selectedEntry]);

  const syncInitialMemberFields = (entry, mRole = memberRole, idx = 0) => {
    if (!entry) return;
    const norm = normalizeEntryMembers(entry);
    const list = mRole === 'teacher' ? norm.teachers : norm.students;
    const target = list[idx];
    if (target) {
      setNewName(target.name || '');
      setNewLevel(target.level || '');
      setNewPhone(target.phone || '');
    } else {
      setNewName('');
      setNewLevel('');
      setNewPhone('');
    }
  };

  const openNewPetitionModal = () => {
    const defaultList = networkRegistrations.filter((e) =>
      isSchoolAdmin
        ? (user?.schoolId && e.schoolId === user.schoolId) || (user?.schoolName && e.schoolName === user.schoolName)
        : isNetworkAdmin && user?.network
        ? e.network === user.network
        : true
    );
    const firstEntry = defaultList[0] || null;
    setModalStage('network');
    setSelectedEntryId(firstEntry?.id || '');
    setPetitionType('spelling');
    setMemberRole('student');
    setMemberIndex(0);
    setReason('');
    if (firstEntry) {
      syncInitialMemberFields(firstEntry, 'student', 0);
    } else {
      setNewName('');
      setNewLevel('');
      setNewPhone('');
    }
    setIsModalOpen(true);
  };

  const canReviewPetition = (req) => {
    if (isPrivilegedAdmin) return true;
    if (isNetworkAdmin && req.stage === 'network' && (!user?.network || req.network === user.network)) {
      return true;
    }
    return false;
  };

  const handleSubmitPetition = async (e) => {
    e.preventDefault();
    if (!selectedEntry) {
      addToast('กรุณาเลือกรายการแข่งขันของทีมที่ต้องการยื่นคำร้อง', 'warning');
      return;
    }
    if (isSelectedCompConfirmed && petitionType !== 'spelling') {
      addToast('รายการนี้ยืนยันผลเป็นทางการแล้ว สามารถยื่นได้เฉพาะ "แก้ไขคำสะกด" เท่านั้น', 'error');
      return;
    }
    if (!newName.trim() || !reason.trim()) {
      addToast('กรุณากรอกชื่อ-นามสกุลที่ถูกต้อง และเหตุผลประกอบคำร้อง', 'warning');
      return;
    }

    const studentsCopy = entryMembers.students.map((s) => ({ ...s }));
    const teachersCopy = entryMembers.teachers.map((t) => ({ ...t }));
    const oldList = memberRole === 'teacher' ? teachersCopy : studentsCopy;

    let oldLabel = '';
    let newLabel = '';
    let nextStudents = studentsCopy;
    let nextTeachers = teachersCopy;

    if (petitionType === 'add_member') {
      const maxQuota =
        memberRole === 'teacher'
          ? selectedComp?.maxTeachers || 3
          : selectedComp?.maxStudents || 5;
      if (oldList.length >= maxQuota) {
        addToast(`ไม่สามารถเพิ่ม${memberRole === 'teacher' ? 'ครู' : 'นักเรียน'}เกินโควตา (${maxQuota} คน)`, 'error');
        return;
      }
      oldLabel = '(ไม่มีสมาชิกเดิม — ขอเพิ่มใหม่)';
      if (memberRole === 'teacher') {
        nextTeachers = [...teachersCopy, { name: newName.trim(), phone: newPhone.trim(), photo: '' }];
        newLabel = `ครู: ${newName.trim()}${newPhone ? ` (${newPhone.trim()})` : ''}`;
      } else {
        const lvl = newLevel.trim() || selectedComp?.defaultLevel || selectedEntry.studentLevel || '';
        nextStudents = [...studentsCopy, { name: newName.trim(), level: lvl, photo: '' }];
        newLabel = `นักเรียน: ${newName.trim()}${lvl ? ` (${lvl})` : ''}`;
      }
    } else {
      const target = oldList[memberIndex];
      if (!target) {
        addToast('ไม่พบสมาชิกเดิมที่ต้องการแก้ไข/เปลี่ยนตัว', 'error');
        return;
      }
      oldLabel =
        memberRole === 'teacher'
          ? `ครู: ${target.name}${target.phone ? ` (${target.phone})` : ''}`
          : `นักเรียน: ${target.name}${target.level ? ` (${target.level})` : ''}`;

      if (memberRole === 'teacher') {
        nextTeachers = teachersCopy.map((t, i) =>
          i === memberIndex ? { ...t, name: newName.trim(), phone: newPhone.trim() } : t
        );
        newLabel = `ครู: ${newName.trim()}${newPhone ? ` (${newPhone.trim()})` : ''}`;
      } else {
        const lvl = newLevel.trim() || target.level || selectedEntry.studentLevel || '';
        nextStudents = studentsCopy.map((s, i) =>
          i === memberIndex
            ? {
                ...s,
                name: newName.trim(),
                level: lvl,
                ...(petitionType === 'substitute' ? { photo: '' } : {}),
              }
            : s
        );
        newLabel = `นักเรียน: ${newName.trim()}${lvl ? ` (${lvl})` : ''}`;
      }
    }

    setIsSubmitting(true);
    try {
      await addChangeRequest({
        type: petitionType,
        typeLabel: PETITION_TYPES[petitionType].short,
        stage: modalStage,
        entryId: selectedEntry.id,
        competitionId: selectedEntry.competitionId,
        competitionName: selectedEntry.competitionName,
        schoolId: selectedEntry.schoolId || '',
        schoolName: selectedEntry.schoolName || '',
        network: selectedEntry.network || '',
        memberRole,
        oldValue: oldLabel,
        newValue: newLabel,
        summaryLine: `${oldLabel} → ${newLabel}`,
        newStudents: nextStudents,
        newTeachers: nextTeachers,
        reason: reason.trim(),
        requestedBy: user?.displayName || user?.email || selectedEntry.schoolName,
      });
      setIsModalOpen(false);
      addToast('ยื่นคำร้องเรียบร้อยแล้ว รอแอดมินเครือข่าย/เขตพื้นที่ตรวจสอบอนุมัติ', 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการยื่นคำร้อง', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user || !canRegisterSchool) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-blue-600" />
        </div>
        <div className="text-center space-y-1 max-w-md px-4">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">
            กรุณาเข้าสู่ระบบด้วยบัญชีโรงเรียน หรือแอดมินเครือข่าย/เขต
          </h2>
          <p className="text-slate-500 text-xs sm:text-sm font-sarabun">
            หน้านี้สำหรับยื่นและอนุมัติคำร้องขอแก้ไขคำสะกด เปลี่ยนตัว หรือเพิ่มสมาชิก
          </p>
        </div>
        <div className="flex gap-2">
          {canScoreTasks && (
            <button
              type="button"
              onClick={() => setCurrentPath('/my-tasks')}
              className="px-5 py-2 rounded-full bg-purple-600 text-white text-xs font-bold cursor-pointer"
            >
              ไปหน้างานของฉัน
            </button>
          )}
          <button
            type="button"
            onClick={() => setCurrentPath(user ? '/' : '/login')}
            className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer"
          >
            {user ? 'กลับหน้าแรก' : 'เข้าสู่ระบบ'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/25 flex items-center justify-center shrink-0">
            <FileEdit className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-orange-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Amendment &amp; Substitution Petitions</span>
              {(isNetworkAdmin || isPrivilegedAdmin) && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-amber-100 text-amber-800 font-bold border border-amber-200">
                  สิทธิ์แอดมิน: อนุมัติและอัปเดตชื่ออัตโนมัติ
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              คำร้องแก้ไขคำสะกด / เปลี่ยนตัว / เพิ่มสมาชิก
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              แก้ไขคำสะกดยื่นได้ตลอดแม้ยืนยันผลแล้ว • เปลี่ยนตัวและเพิ่มใหม่ยื่นได้ก่อนยืนยันผลเป็นทางการ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewPetitionModal}
          className="px-5 py-2.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-2 cursor-pointer self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>ยื่นคำร้องใหม่</span>
        </button>
      </div>

      {/* Rules Legend Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 no-print">
        {Object.values(PETITION_TYPES).map((t) => (
          <div key={t.id} className="glass-panel p-4 rounded-2xl border border-slate-200/80 bg-white/95 space-y-1">
            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${t.badge}`}>
              {t.short}
            </span>
            <p className="text-xs sm:text-sm font-bold text-slate-800 font-prompt">{t.label}</p>
            <p className="text-xs text-slate-500 font-sarabun">{t.desc}</p>
          </div>
        ))}
      </div>

      {/* KPI Strip + Filter */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาโรงเรียน, รายการแข่งขัน, ชื่อเดิม/ชื่อใหม่, เหตุผล..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-orange-500 font-sarabun"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: `ทั้งหมด (${stats.total})` },
              { id: 'pending', label: `รอตรวจสอบ (${stats.pending})` },
              { id: 'approved', label: `อนุมัติแล้ว (${stats.approved})` },
              { id: 'rejected', label: `ไม่อนุมัติ (${stats.rejected})` },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold font-prompt cursor-pointer ${
                  statusFilter === s.id
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}

            {!isNetworkAdmin && (
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold font-prompt text-slate-700 cursor-pointer"
              >
                <option value="ALL">ทุกระดับ</option>
                <option value="network">ระดับเครือข่าย</option>
                <option value="district">ระดับเขตพื้นที่</option>
              </select>
            )}

            {(searchQuery || statusFilter !== 'ALL' || stageFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setStageFilter('ALL');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ล้าง</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Petitions List */}
      <div className="space-y-3.5 no-print">
        {visibleRequests.length === 0 ? (
          <div className="glass-panel p-14 rounded-3xl border border-slate-200/80 text-center space-y-2">
            <FileEdit className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-prompt font-bold text-slate-500">ยังไม่มีคำร้องในเงื่อนไขนี้</p>
          </div>
        ) : (
          visibleRequests.map((req) => {
            const tMeta = PETITION_TYPES[req.type] || PETITION_TYPES.spelling;
            const sMeta = PETITION_STATUS[req.status] || PETITION_STATUS.pending;
            const SIcon = sMeta.icon;
            const canReview = canReviewPetition(req);

            return (
              <div
                key={req.id}
                className={`glass-panel p-5 rounded-3xl bg-white/95 border space-y-3 ${
                  req.status === 'pending'
                    ? 'border-amber-300 ring-2 ring-amber-100/70'
                    : 'border-slate-200/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${tMeta.badge}`}>
                      {tMeta.short}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${sMeta.cls}`}>
                      <SIcon className="w-3 h-3" />
                      <span>{sMeta.label}</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 font-prompt">
                      {req.stage === 'network' ? `เครือข่าย: ${req.network}` : 'ระดับเขตพื้นที่'}
                    </span>
                  </div>

                  <span className="text-[11px] text-slate-400 font-mono">
                    ยื่นเมื่อ {new Date(req.requestedAt).toLocaleString('th-TH')}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold font-prompt text-slate-900">
                    {req.schoolName} — {req.competitionName}
                  </h3>
                </div>

                {/* Old -> New Comparison Box */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm font-sarabun">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-[10.5px] font-bold text-slate-400 block font-prompt">ข้อมูลเดิม</span>
                    <span className="text-slate-700 font-medium">{req.oldValue}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                    <span className="text-[10.5px] font-bold text-emerald-700 block font-prompt">ข้อมูลใหม่ที่ขอปรับ</span>
                    <span className="text-emerald-950 font-bold">{req.newValue}</span>
                  </div>
                </div>

                <div className="text-xs text-slate-600 font-sarabun space-y-1">
                  <p>
                    <strong className="text-slate-800">เหตุผล:</strong> {req.reason} •{' '}
                    <span className="text-slate-400">ผู้ยื่น: {req.requestedBy}</span>
                  </p>
                  {req.status !== 'pending' && req.reviewedBy && (
                    <p className="text-slate-500">
                      ผู้พิจารณา: <strong>{req.reviewedBy}</strong>
                      {req.reviewNote ? ` • หมายเหตุ: ${req.reviewNote}` : ''}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintItem(req)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-prompt cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>พิมพ์ใบคำร้อง</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {canReview && req.status === 'pending' && (() => {
                      const isLockedByConfirm =
                        isCompetitionOfficiallyConfirmed(
                          req.stage || 'network',
                          req.competitionId,
                          req.stage === 'network' ? req.network || '' : ''
                        ) && req.type !== 'spelling';
                      return (
                      <>
                        {isLockedByConfirm && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[11px] font-bold">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>ยืนยันผลแล้ว — อนุมัติเปลี่ยนตัวไม่ได้</span>
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isLockedByConfirm}
                          onClick={async () => {
                            try {
                              await approveChangeRequest(req.id, user?.displayName || 'แอดมิน');
                              addToast('อนุมัติคำร้องและอัปเดตรายชื่อเรียบร้อยแล้ว', 'success');
                            } catch (err) {
                              addToast(err?.message || 'เกิดข้อผิดพลาดในการอนุมัติคำร้อง', 'error');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer disabled:cursor-not-allowed"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>อนุมัติและอัปเดตทันที</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const note = await promptDialog({
                              title: 'ระบุเหตุผลที่ไม่อนุมัติคำร้อง',
                              message: 'กรุณาระบุเหตุผลหรือคำแนะนำเพิ่มเติม (เว้นว่างได้):',
                              placeholder: 'เช่น ข้อมูลเอกสารยังไม่ครบถ้วน...',
                              confirmText: 'บันทึกไม่อนุมัติ',
                              variant: 'danger',
                            });
                            if (note === null) return;
                            await rejectChangeRequest(req.id, user?.displayName || 'แอดมิน', note.trim());
                            addToast('บันทึกไม่อนุมัติคำร้องแล้ว', 'info');
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>ไม่อนุมัติ</span>
                        </button>
                      </>
                      );
                    })()}

                    {(canReview || req.status === 'pending') && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmDialog({
                            title: 'ลบคำร้องขอเปลี่ยนแปลง',
                            message: 'ต้องการลบคำร้องนี้ใช่หรือไม่?',
                            confirmText: 'ลบคำร้อง',
                            variant: 'danger',
                          });
                          if (!ok) return;
                          await deleteChangeRequest(req.id);
                          addToast('ลบคำร้องแล้ว', 'info');
                        }}
                        className="p-1.5 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 cursor-pointer"
                        title="ลบคำร้อง"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Submit Petition Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto no-print"
          onClick={() => !isSubmitting && setIsModalOpen(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-200 max-w-xl w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white flex items-center justify-center">
                  <FileEdit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 font-prompt">
                    ยื่นคำร้องแก้ไข / เปลี่ยนตัว / เพิ่มสมาชิก
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    ส่งให้แอดมินตรวจสอบและอัปเดตรายชื่อในระบบ
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPetition} className="space-y-3.5 text-sm font-sarabun max-h-[75vh] overflow-y-auto pr-1">
              {/* Stage Picker */}
              <div className={`grid gap-2 ${isNetworkAdmin ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {[
                  { id: 'network', label: 'ระดับศูนย์เครือข่าย', icon: Building2 },
                  ...(!isNetworkAdmin ? [{ id: 'district', label: 'ระดับเขตพื้นที่', icon: Trophy }] : []),
                ].map((st) => {
                  const StIcon = st.icon;
                  const active = modalStage === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setModalStage(st.id);
                        const list = (st.id === 'network' ? networkRegistrations : participants).filter((e) =>
                          isSchoolAdmin
                            ? (user?.schoolId && e.schoolId === user.schoolId) || (user?.schoolName && e.schoolName === user.schoolName)
                            : isNetworkAdmin && user?.network
                            ? e.network === user.network
                            : true
                        );
                        const first = list[0] || null;
                        setSelectedEntryId(first?.id || '');
                        setMemberIndex(0);
                        syncInitialMemberFields(first, memberRole, 0);
                      }}
                      className={`p-2.5 rounded-2xl border text-xs font-bold font-prompt flex items-center justify-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-blue-50 text-blue-700 border-blue-400 ring-2 ring-blue-100'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      <StIcon className="w-4 h-4" />
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Team Entry Select */}
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  เลือกรายการแข่งขันของทีม *
                </label>
                <select
                  required
                  value={selectedEntryId}
                  onChange={(e) => {
                    setSelectedEntryId(e.target.value);
                    const nextEntry = availableEntries.find((x) => x.id === e.target.value);
                    setMemberIndex(0);
                    syncInitialMemberFields(nextEntry, memberRole, 0);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm cursor-pointer"
                >
                  <option value="">-- เลือกทีม ({availableEntries.length} รายการ) --</option>
                  {availableEntries.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.schoolName} • {e.competitionName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Confirmed Status Banner */}
              {selectedEntry && isSelectedCompConfirmed && (
                <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-xs flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>
                    รายการนี้ <strong>ยืนยันผลเป็นทางการแล้ว</strong> — ยื่นได้เฉพาะ <strong>&quot;แก้ไขคำสะกด&quot;</strong> (ห้ามเปลี่ยนตัวหรือเพิ่มสมาชิกใหม่)
                  </span>
                </div>
              )}

              {/* Petition Type */}
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  ประเภทคำร้อง *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.values(PETITION_TYPES).map((t) => {
                    const locked = isSelectedCompConfirmed && t.id !== 'spelling';
                    const active = petitionType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={locked}
                        onClick={() => setPetitionType(t.id)}
                        className={`p-2 rounded-xl border text-[11px] font-bold font-prompt transition-all ${
                          locked
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                            : active
                            ? 'bg-orange-50 text-orange-800 border-orange-400 ring-2 ring-orange-100 cursor-pointer'
                            : 'bg-white text-slate-600 border-slate-200 cursor-pointer'
                        }`}
                      >
                        {locked ? '🔒 ' : ''}
                        {t.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Member Role + Target */}
              {selectedEntry && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                        กลุ่มบุคคล
                      </label>
                      <select
                        value={memberRole}
                        onChange={(e) => {
                          setMemberRole(e.target.value);
                          setMemberIndex(0);
                          if (petitionType !== 'add_member') {
                            syncInitialMemberFields(selectedEntry, e.target.value, 0);
                          } else {
                            setNewName('');
                            setNewLevel('');
                            setNewPhone('');
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm cursor-pointer"
                      >
                        <option value="student">นักเรียนผู้เข้าแข่งขัน</option>
                        <option value="teacher">ครูผู้ฝึกสอน</option>
                      </select>
                    </div>

                    {petitionType !== 'add_member' && (
                      <div>
                        <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                          เลือกคนเดิมที่ต้องการ{petitionType === 'spelling' ? 'แก้คำสะกด' : 'เปลี่ยนตัว'}
                        </label>
                        <select
                          value={memberIndex}
                          onChange={(e) => {
                            const idx = Number(e.target.value);
                            setMemberIndex(idx);
                            syncInitialMemberFields(selectedEntry, memberRole, idx);
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm cursor-pointer"
                        >
                          {(memberRole === 'teacher' ? entryMembers.teachers : entryMembers.students).map((m, idx) => (
                            <option key={idx} value={idx}>
                              {idx + 1}. {m.name || '(ไม่ระบุ)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                        ชื่อ-นามสกุลที่ถูกต้อง (ใหม่) *
                      </label>
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="ระบุคำนำหน้า ชื่อ-นามสกุล"
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-orange-500"
                      />
                    </div>

                    {memberRole === 'student' ? (
                      <div>
                        <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                          ระดับชั้น (ตามรายการ)
                        </label>
                        <input
                          type="text"
                          value={newLevel}
                          onChange={(e) => setNewLevel(e.target.value)}
                          placeholder={selectedComp?.defaultLevel || 'เช่น ป.4-ป.6'}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                          เบอร์ติดต่อครู
                        </label>
                        <input
                          type="tel"
                          value={newPhone}
                          onChange={(e) => setNewPhone(e.target.value)}
                          placeholder="08x-xxx-xxxx"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  เหตุผลความจำเป็นในการยื่นคำร้อง *
                </label>
                <textarea
                  rows={2}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="เช่น สะกดนามสกุลผิดจากบัตรประชาชน / นักเรียนเจ็บป่วยไม่สามารถร่วมแข่งขันได้..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-orange-500 resize-y"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-xs sm:text-sm cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedEntry}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{isSubmitting ? 'กำลังส่งคำร้อง...' : 'ส่งคำร้อง'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Petition Slip Modal */}
      {printItem && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setPrintItem(null)}
        >
          <div
            className="bg-white p-6 sm:p-8 rounded-3xl max-w-xl w-full my-auto max-h-[90dvh] overflow-y-auto space-y-5 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between no-print border-b border-slate-100 pb-3">
              <h3 className="font-bold font-prompt text-slate-800">ใบคำร้องขอเปลี่ยนแปลงข้อมูลผู้เข้าแข่งขัน</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-full bg-blue-600 text-white text-xs font-bold font-prompt flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>พิมพ์เอกสาร</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintItem(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border border-slate-300 rounded-2xl p-6 space-y-4 text-slate-900 text-sm font-sarabun">
              <div className="text-center space-y-1">
                <h2 className="text-lg font-bold font-prompt">
                  บันทึกคำร้อง{(PETITION_TYPES[printItem.type] || PETITION_TYPES.spelling).short} งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
                </h2>
                <p className="text-xs text-slate-600">
                  {printItem.stage === 'network' ? `ระดับศูนย์เครือข่าย (${printItem.network})` : 'ระดับเขตพื้นที่การศึกษา'}
                </p>
              </div>

              <div className="space-y-2 text-xs sm:text-sm">
                <p><strong>โรงเรียน:</strong> {printItem.schoolName}</p>
                <p><strong>รายการแข่งขัน:</strong> {printItem.competitionName}</p>
                <p><strong>ประเภทคำร้อง:</strong> {(PETITION_TYPES[printItem.type] || PETITION_TYPES.spelling).label}</p>
                <p><strong>ข้อมูลเดิม:</strong> {printItem.oldValue}</p>
                <p><strong>ขอแก้ไข/เปลี่ยนเป็น:</strong> {printItem.newValue}</p>
                <p><strong>เหตุผล:</strong> {printItem.reason}</p>
                <p><strong>สถานะ:</strong> {(PETITION_STATUS[printItem.status] || PETITION_STATUS.pending).label}</p>
              </div>

              <div className="grid grid-cols-2 gap-6 pt-8 text-center text-xs">
                <div>
                  <p>ลงชื่อ .......................................................</p>
                  <p className="mt-1">({printItem.requestedBy || 'ผู้ยื่นคำร้อง'})</p>
                  <p className="text-slate-500">ผู้ยื่นคำร้อง</p>
                </div>
                <div>
                  <p>ลงชื่อ .......................................................</p>
                  <p className="mt-1">({printItem.reviewedBy || 'ผู้อนุมัติ'})</p>
                  <p className="text-slate-500">แอดมินผู้พิจารณาอนุมัติ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChangeRequests;
