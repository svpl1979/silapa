import React, { useState, useMemo, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import { getCategoryMeta, getCategoryCardStyle } from '../utils/topicIcons';
import {
  Users,
  Plus,
  Trash2,
  Edit3,
  Briefcase,
  Phone,
  Award,
  X,
  Save,
  Search,
  Filter,
  RotateCcw,
  Building2,
  Trophy,
  CheckCircle2,
  XCircle,
  Clock,
  UserPlus,
  Lock,
  Unlock,
  Printer,
  Sparkles,
  FileText,
} from 'lucide-react';

const STATUS_BADGE_MAP = {
  approved: {
    label: 'อนุมัติแล้ว',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  pending: {
    label: 'รอตรวจสอบ/อนุมัติ',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock,
  },
  rejected: {
    label: 'ไม่อนุมัติ',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
  },
};

const POSITIONS = [
  'ประธานกรรมการตัดสิน',
  'กรรมการตัดสิน',
  'กรรมการและเลขานุการ',
  'กรรมการดำเนินงาน',
];

const Committees = ({ setCurrentPath, currentPath = '' }) => {
  const {
    committees,
    addCommittee,
    updateCommittee,
    deleteCommittee,
    enabledCompetitions,
    schools,
    networkGroups,
    systemLocks,
    toggleSystemLock,
  } = useCompetition();
  const { addToast, confirmDialog, promptDialog } = useToast();
  const { user, roleMeta } = useAuth();

  const userTier = roleMeta?.tier ?? 0;
  const isDistrictOrSuper = userTier >= 3;
  const isNetworkAdmin = userTier === 2;

  const queryParams = useMemo(() => {
    const queryStr = currentPath.includes('?')
      ? currentPath.split('?')[1]
      : window.location.search;
    return new URLSearchParams(queryStr || '');
  }, [currentPath]);

  const initialStageParam = queryParams.get('stage');
  const [stageView, setStageView] = useState(() => {
    if (isNetworkAdmin) return 'network';
    if (initialStageParam === 'network' || initialStageParam === 'district') {
      return initialStageParam;
    }
    return systemLocks?.districtCompetitionOpen ? 'district' : 'network';
  });

  useEffect(() => {
    if (isNetworkAdmin) {
      setStageView('network');
      return;
    }
    const st = queryParams.get('stage');
    if (st === 'network' || st === 'district') {
      setStageView(st);
    }
  }, [queryParams, isNetworkAdmin]);

  // Filters
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [networkFilter, setNetworkFilter] = useState(() =>
    isNetworkAdmin && user?.network ? user.network : 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    if (isNetworkAdmin && user?.network && stageView === 'network') {
      setNetworkFilter(user.network);
    }
  }, [isNetworkAdmin, user, stageView]);

  // Modals
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [adminForm, setAdminForm] = useState({
    name: '',
    position: 'กรรมการตัดสิน',
    group: COMPETITION_GROUPS[0] || '',
    competitionId: '',
    workplace: '',
    phone: '',
    stage: 'network',
    network: '',
    expertise: '',
    status: 'approved',
    rejectReason: '',
  });

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applyForm, setApplyForm] = useState({
    stage: 'network',
    network: '',
    name: '',
    workplace: '',
    phone: '',
    position: 'กรรมการตัดสิน',
    group: COMPETITION_GROUPS[0] || '',
    competitionId: '',
    expertise: '',
  });

  // Permissions helpers
  const canManageStage = (st) => {
    if (st === 'district') return isDistrictOrSuper;
    return isDistrictOrSuper || isNetworkAdmin;
  };

  const canManageRecord = (com) => {
    const st = com.stage || 'district';
    if (st === 'district') return isDistrictOrSuper;
    if (isDistrictOrSuper) return true;
    if (isNetworkAdmin && user?.network) {
      return com.network === user.network;
    }
    return false;
  };

  const isNetworkRegOpen = systemLocks?.allowNetworkCommitteeReg !== false;
  const isDistrictRegOpen = systemLocks?.allowDistrictCommitteeReg !== false;
  const isActiveStageOpenForApply =
    stageView === 'district' ? isDistrictRegOpen : isNetworkRegOpen;
  const canManageActiveStage = canManageStage(stageView);

  // Auto-open Apply Modal when navigated with ?apply=1
  useEffect(() => {
    if (queryParams.get('apply') === '1') {
      const targetStage =
        initialStageParam === 'district' || initialStageParam === 'network'
          ? initialStageParam
          : isNetworkRegOpen
          ? 'network'
          : 'district';
      openApplyModal(targetStage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  // Helper: normalize records for display (legacy records default to district + approved)
  const normalizedCommittees = useMemo(
    () =>
      (committees || []).map((c) => ({
        ...c,
        stage: c.stage === 'network' ? 'network' : 'district',
        status: c.status || 'approved',
      })),
    [committees]
  );

  // Stage counts across tabs
  const networkStageCount = useMemo(
    () =>
      normalizedCommittees.filter(
        (c) =>
          c.stage === 'network' &&
          (!isNetworkAdmin || !user?.network || c.network === user.network)
      ).length,
    [normalizedCommittees, isNetworkAdmin, user]
  );
  const networkPendingBadge = useMemo(
    () =>
      normalizedCommittees.filter(
        (c) =>
          c.stage === 'network' &&
          c.status === 'pending' &&
          (!isNetworkAdmin || !user?.network || c.network === user.network)
      ).length,
    [normalizedCommittees, isNetworkAdmin, user]
  );
  const districtStageCount = useMemo(
    () => normalizedCommittees.filter((c) => c.stage === 'district').length,
    [normalizedCommittees]
  );
  const districtPendingBadge = useMemo(
    () =>
      normalizedCommittees.filter(
        (c) => c.stage === 'district' && c.status === 'pending'
      ).length,
    [normalizedCommittees]
  );

  // Records scoped to active stage (+ Network Admin network scope)
  const stageRecords = useMemo(() => {
    return normalizedCommittees.filter((c) => {
      if (c.stage !== stageView) return false;
      if (stageView === 'network' && isNetworkAdmin && user?.network) {
        return c.network === user.network;
      }
      return true;
    });
  }, [normalizedCommittees, stageView, isNetworkAdmin, user]);

  const stageStats = useMemo(() => {
    return {
      total: stageRecords.length,
      approved: stageRecords.filter((c) => c.status === 'approved').length,
      pending: stageRecords.filter((c) => c.status === 'pending').length,
      rejected: stageRecords.filter((c) => c.status === 'rejected').length,
    };
  }, [stageRecords]);

  const filteredCommittees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stageRecords
      .filter((com) => {
        const matchGroup = groupFilter === 'ALL' || com.group === groupFilter;
        const matchNet =
          stageView !== 'network' ||
          networkFilter === 'ALL' ||
          com.network === networkFilter;
        const matchStatus =
          statusFilter === 'ALL' || com.status === statusFilter;
        const matchSearch =
          !q ||
          (com.name || '').toLowerCase().includes(q) ||
          (com.position || '').toLowerCase().includes(q) ||
          (com.group || '').toLowerCase().includes(q) ||
          (com.competitionName || '').toLowerCase().includes(q) ||
          (com.workplace || '').toLowerCase().includes(q) ||
          (com.network || '').toLowerCase().includes(q) ||
          (com.phone || '').toLowerCase().includes(q);
        return matchGroup && matchNet && matchStatus && matchSearch;
      })
      .sort((a, b) => {
        const order = { pending: 0, approved: 1, rejected: 2 };
        return (order[a.status] ?? 1) - (order[b.status] ?? 1);
      });
  }, [stageRecords, search, groupFilter, networkFilter, statusFilter, stageView]);

  const pendingInFiltered = useMemo(
    () =>
      filteredCommittees.filter(
        (c) => c.status === 'pending' && canManageRecord(c)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredCommittees, isDistrictOrSuper, isNetworkAdmin, user]
  );

  // Competitions filtered by group for the two modals
  const applyGroupCompetitions = useMemo(
    () =>
      (enabledCompetitions || []).filter((c) => c.group === applyForm.group),
    [enabledCompetitions, applyForm.group]
  );
  const adminGroupCompetitions = useMemo(
    () =>
      (enabledCompetitions || []).filter((c) => c.group === adminForm.group),
    [enabledCompetitions, adminForm.group]
  );

  const openApplyModal = (preferredStage = stageView) => {
    const lockedNet = user?.network || networkGroups[0] || '';
    const defaultGroup =
      groupFilter !== 'ALL' ? groupFilter : COMPETITION_GROUPS[0] || '';
    setApplyForm({
      stage: preferredStage,
      network: preferredStage === 'network' ? lockedNet : '',
      name: '',
      workplace: user?.schoolName || '',
      phone: '',
      position: 'กรรมการตัดสิน',
      group: defaultGroup,
      competitionId: '',
      expertise: '',
    });
    setIsApplyModalOpen(true);
  };

  const handleOpenAddAdmin = () => {
    const defaultNet =
      stageView === 'network'
        ? user?.network ||
          (networkFilter !== 'ALL' ? networkFilter : networkGroups[0] || '')
        : '';
    setEditingId(null);
    setAdminForm({
      name: '',
      position: 'กรรมการตัดสิน',
      group: groupFilter !== 'ALL' ? groupFilter : COMPETITION_GROUPS[0] || '',
      competitionId: '',
      workplace: '',
      phone: '',
      stage: isNetworkAdmin ? 'network' : stageView,
      network: defaultNet,
      expertise: '',
      status: 'approved',
      rejectReason: '',
    });
    setIsAdminModalOpen(true);
  };

  const handleOpenEditAdmin = (com) => {
    setEditingId(com.id);
    setAdminForm({
      name: com.name || '',
      position: com.position || 'กรรมการตัดสิน',
      group: com.group || COMPETITION_GROUPS[0] || '',
      competitionId: com.competitionId || '',
      workplace: com.workplace || '',
      phone: com.phone || '',
      stage: com.stage || 'district',
      network: com.network || user?.network || networkGroups[0] || '',
      expertise: com.expertise || '',
      status: com.status || 'approved',
      rejectReason: com.rejectReason || '',
    });
    setIsAdminModalOpen(true);
  };

  const handleSubmitApply = async (e) => {
    e.preventDefault();
    const targetStage = applyForm.stage;
    const isTargetOpen =
      targetStage === 'district' ? isDistrictRegOpen : isNetworkRegOpen;
    if (!isTargetOpen && !canManageStage(targetStage)) {
      addToast(
        `ระบบรับสมัครกรรมการระดับ${
          targetStage === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'
        }ปิดชั่วคราวแล้ว`,
        'error'
      );
      return;
    }

    if (!applyForm.name.trim() || !applyForm.workplace.trim() || !applyForm.phone.trim()) {
      addToast('กรุณากรอกชื่อ-นามสกุล โรงเรียน/หน่วยงาน และเบอร์โทรศัพท์ให้ครบถ้วน', 'warning');
      return;
    }

    const netVal =
      targetStage === 'network'
        ? user?.network || applyForm.network
        : '';
    if (targetStage === 'network' && !netVal) {
      addToast('กรุณาเลือกศูนย์เครือข่ายที่ต้องการสมัครเป็นกรรมการ', 'warning');
      return;
    }

    // Duplicate guard
    const dup = normalizedCommittees.find(
      (c) =>
        c.status !== 'rejected' &&
        c.stage === targetStage &&
        c.group === applyForm.group &&
        (c.competitionId || '') === (applyForm.competitionId || '') &&
        (c.name || '').trim().toLowerCase() === applyForm.name.trim().toLowerCase()
    );
    if (dup) {
      addToast('พบรายชื่อผู้สมัครซ้ำในระดับและกลุ่มรายการแข่งขันเดียวกันแล้ว', 'error');
      return;
    }

    const chosenComp = (enabledCompetitions || []).find(
      (c) => c.id === applyForm.competitionId
    );

    setIsSubmitting(true);
    try {
      await addCommittee({
        name: applyForm.name.trim(),
        workplace: applyForm.workplace.trim(),
        phone: applyForm.phone.trim(),
        position: applyForm.position,
        group: applyForm.group,
        competitionId: chosenComp?.id || '',
        competitionName: chosenComp ? `${chosenComp.name} (${chosenComp.level})` : '',
        stage: targetStage,
        network: netVal,
        expertise: applyForm.expertise.trim(),
        roleType: 'judge',
        status: 'pending',
        source: 'self_register',
        submittedBy: user?.email || user?.displayName || applyForm.name.trim(),
        submittedAt: new Date().toISOString(),
      });
      setStageView(targetStage);
      setIsApplyModalOpen(false);
      addToast(
        `ส่งใบสมัครกรรมการระดับ${
          targetStage === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'
        }เรียบร้อยแล้ว รอแอดมินตรวจสอบและอนุมัติ`,
        'success'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการส่งใบสมัคร', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAdmin = async (e) => {
    e.preventDefault();
    if (!adminForm.name.trim()) {
      addToast('กรุณาระบุชื่อ-นามสกุลกรรมการ', 'warning');
      return;
    }
    const targetStage = isNetworkAdmin ? 'network' : adminForm.stage;
    const netVal =
      targetStage === 'network'
        ? isNetworkAdmin && user?.network
          ? user.network
          : adminForm.network
        : '';
    if (targetStage === 'network' && !netVal) {
      addToast('กรุณาเลือกศูนย์เครือข่าย', 'warning');
      return;
    }

    const chosenComp = (enabledCompetitions || []).find(
      (c) => c.id === adminForm.competitionId
    );
    const nowIso = new Date().toISOString();
    const reviewerName = user?.displayName || user?.email || 'แอดมิน';

    setIsSubmitting(true);
    try {
      const payload = {
        name: adminForm.name.trim(),
        position: adminForm.position,
        group: adminForm.group,
        competitionId: chosenComp?.id || '',
        competitionName: chosenComp ? `${chosenComp.name} (${chosenComp.level})` : '',
        workplace: adminForm.workplace.trim(),
        phone: adminForm.phone.trim(),
        stage: targetStage,
        network: netVal,
        expertise: adminForm.expertise.trim(),
        roleType: 'judge',
        status: adminForm.status || 'approved',
        rejectReason: adminForm.status === 'rejected' ? adminForm.rejectReason.trim() : '',
        ...(adminForm.status === 'approved'
          ? { approvedAt: nowIso, approvedBy: reviewerName }
          : {}),
      };

      if (editingId) {
        await updateCommittee(editingId, payload);
        addToast('แก้ไขและอัปเดตข้อมูลกรรมการเรียบร้อยแล้ว', 'success');
      } else {
        await addCommittee({
          ...payload,
          source: 'admin_added',
          submittedBy: reviewerName,
          submittedAt: nowIso,
        });
        addToast('เพิ่มรายชื่อกรรมการเรียบร้อยแล้ว', 'success');
      }
      setStageView(targetStage);
      setIsAdminModalOpen(false);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async (com) => {
    if (!canManageRecord(com)) return;
    try {
      await updateCommittee(com.id, {
        status: 'approved',
        rejectReason: '',
        approvedAt: new Date().toISOString(),
        approvedBy: user?.displayName || user?.email || 'แอดมิน',
      });
      addToast(`อนุมัติกรรมการ "${com.name}" เรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการอนุมัติ', 'error');
    }
  };

  const handleReject = async (com) => {
    if (!canManageRecord(com)) return;
    const reason = await promptDialog({
      title: `ระบุเหตุผลที่ไม่อนุมัติ "${com.name}"`,
      message: 'กรุณาระบุเหตุผลประกอบการพิจารณา (เว้นว่างได้):',
      placeholder: 'เช่น รายการนี้มีจำนวนกรรมการครบตามเกณฑ์แล้ว...',
      defaultValue: com.rejectReason || '',
      confirmText: 'บันทึกไม่อนุมัติ',
      variant: 'danger',
    });
    if (reason === null) return;
    try {
      await updateCommittee(com.id, {
        status: 'rejected',
        rejectReason: reason.trim(),
        reviewedAt: new Date().toISOString(),
        reviewedBy: user?.displayName || user?.email || 'แอดมิน',
      });
      addToast(`ปรับสถานะ "${com.name}" เป็นไม่อนุมัติแล้ว`, 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกสถานะ', 'error');
    }
  };

  const handleResetPending = async (com) => {
    if (!canManageRecord(com)) return;
    try {
      await updateCommittee(com.id, {
        status: 'pending',
        approvedAt: null,
        approvedBy: '',
      });
      addToast(`ส่ง "${com.name}" กลับไปรอตรวจสอบใหม่แล้ว`, 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
    }
  };

  const handleBulkApprove = async () => {
    if (!canManageActiveStage || pendingInFiltered.length === 0) return;
    const ok = await confirmDialog({
      title: 'อนุมัติกรรมการทั้งหมด',
      message: `ต้องการอนุมัติผู้สมัครกรรมการทั้งหมด ${pendingInFiltered.length} รายการที่แสดงอยู่ใช่หรือไม่?`,
      confirmText: `อนุมัติทั้งหมด (${pendingInFiltered.length})`,
      variant: 'primary',
    });
    if (!ok) {
      return;
    }
    const nowIso = new Date().toISOString();
    const reviewer = user?.displayName || user?.email || 'แอดมิน';
    try {
      await Promise.all(
        pendingInFiltered.map((c) =>
          updateCommittee(c.id, {
            status: 'approved',
            rejectReason: '',
            approvedAt: nowIso,
            approvedBy: reviewer,
          })
        )
      );
      addToast(`อนุมัติกรรมการจำนวน ${pendingInFiltered.length} ท่านเรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการอนุมัติทั้งหมด', 'error');
    }
  };

  const handleDelete = async (com) => {
    if (!canManageRecord(com)) return;
    const ok = await confirmDialog({
      title: 'ลบรายชื่อกรรมการ',
      message: `ต้องการลบรายชื่อ "${com.name}" ออกจากระบบกรรมการ?`,
      confirmText: 'ลบรายชื่อ',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCommittee(com.id);
      addToast('ลบรายชื่อกรรมการเรียบร้อยแล้ว', 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการลบรายการ', 'error');
    }
  };

  const handleToggleStageRecruitment = async () => {
    if (!canManageActiveStage) return;
    const lockKey =
      stageView === 'district'
        ? 'allowDistrictCommitteeReg'
        : 'allowNetworkCommitteeReg';
    const nextVal = !isActiveStageOpenForApply;
    try {
      await toggleSystemLock(lockKey, nextVal);
      addToast(
        nextVal
          ? `เปิดรับสมัครกรรมการระดับ${stageView === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'}แล้ว`
          : `ปิดรับสมัครกรรมการระดับ${stageView === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'}ไว้ชั่วคราวแล้ว`,
        nextVal ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการสลับสถานะรับสมัคร', 'error');
    }
  };

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
            <Users className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Judge Recruitment &amp; Approval</span>
              {canManageActiveStage && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-bold border border-blue-200">
                  {stageView === 'network'
                    ? 'สิทธิ์แอดมินเครือข่าย/เขต: เพิ่ม·แก้ไข·ตรวจสอบ·อนุมัติได้'
                    : 'สิทธิ์แอดมินเขต/สูงสุด: เพิ่ม·แก้ไข·ตรวจสอบ·อนุมัติได้'}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              รับสมัคร &amp; จัดการกรรมการตัดสิน
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              สมัครเป็นกรรมการตัดสินและตรวจสอบรายชื่อแยกตามระดับศูนย์เครือข่าย และระดับเขตพื้นที่การศึกษา
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            disabled={!isActiveStageOpenForApply && !canManageActiveStage}
            onClick={() => openApplyModal(stageView)}
            className={`px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-2 transition-all ${
              !isActiveStageOpenForApply && !canManageActiveStage
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                : stageView === 'network'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white cursor-pointer'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white cursor-pointer'
            }`}
          >
            {isActiveStageOpenForApply ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            <span>
              {isActiveStageOpenForApply
                ? 'สมัครเป็นกรรมการตัดสิน'
                : 'ปิดรับสมัครกรรมการชั่วคราว'}
            </span>
          </button>

          {canManageActiveStage && (
            <>
              <button
                type="button"
                onClick={handleOpenAddAdmin}
                className="px-4 py-2.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs sm:text-sm font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่ม/แต่งตั้งกรรมการ</span>
              </button>

              <button
                type="button"
                onClick={handleToggleStageRecruitment}
                className={`px-3.5 py-2.5 rounded-full font-bold text-xs font-prompt border flex items-center gap-1.5 cursor-pointer transition-all ${
                  isActiveStageOpenForApply
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                }`}
                title="เปิด–ปิดรับสมัครกรรมการในระดับนี้"
              >
                {isActiveStageOpenForApply ? (
                  <Unlock className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>
                  {isActiveStageOpenForApply
                    ? 'เปิดรับสมัครอยู่ • กดปิด'
                    : 'ปิดรับสมัคร • กดเปิด'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>พิมพ์รายชื่อ</span>
          </button>
        </div>
      </div>

      {/* Prominent 2-Stage Switcher Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap items-center gap-2 bg-white/90 p-1.5 rounded-3xl border border-slate-200/80 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setStageView('network');
              setStatusFilter('ALL');
            }}
            className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-2 transition-all cursor-pointer ${
              stageView === 'network'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>ระดับศูนย์เครือข่าย ({networkStageCount})</span>
            {networkPendingBadge > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-300 text-amber-950">
                รอตรวจ {networkPendingBadge}
              </span>
            )}
          </button>

          {!isNetworkAdmin && (
            <button
              type="button"
              onClick={() => {
                setStageView('district');
                setStatusFilter('ALL');
              }}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-2 transition-all cursor-pointer ${
                stageView === 'district'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>ระดับเขตพื้นที่การศึกษา ({districtStageCount})</span>
              {districtPendingBadge > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-300 text-amber-950">
                  รอตรวจ {districtPendingBadge}
                </span>
              )}
            </button>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt border self-start sm:self-auto ${
            isActiveStageOpenForApply
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {isActiveStageOpenForApply ? (
            <Sparkles className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          <span>
            {isActiveStageOpenForApply
              ? `กำลังเปิดรับสมัครกรรมการระดับ${
                  stageView === 'district' ? 'เขตพื้นที่' : 'ศูนย์เครือข่าย'
                }`
              : `ปิดรับสมัครกรรมการระดับ${
                  stageView === 'district' ? 'เขตพื้นที่' : 'ศูนย์เครือข่าย'
                }ชั่วคราว`}
          </span>
        </span>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-white border-blue-300 ring-2 ring-blue-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-blue-200'
          }`}
        >
          <p className="text-xs font-bold text-slate-500 font-prompt">ผู้สมัคร &amp; กรรมการทั้งหมด</p>
          <p className="text-2xl font-extrabold font-prompt text-slate-900 mt-1">
            {stageStats.total} <span className="text-xs font-normal text-slate-500">ท่าน</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'approved'
              ? 'bg-emerald-50/90 border-emerald-300 ring-2 ring-emerald-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-emerald-200'
          }`}
        >
          <p className="text-xs font-bold text-emerald-700 font-prompt">อนุมัติแล้ว</p>
          <p className="text-2xl font-extrabold font-prompt text-emerald-700 mt-1">
            {stageStats.approved} <span className="text-xs font-normal text-emerald-600">ท่าน</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'pending'
              ? 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-amber-200'
          }`}
        >
          <p className="text-xs font-bold text-amber-700 font-prompt">รอตรวจสอบ / อนุมัติ</p>
          <p className="text-2xl font-extrabold font-prompt text-amber-700 mt-1">
            {stageStats.pending} <span className="text-xs font-normal text-amber-600">ท่าน</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'rejected'
              ? 'bg-rose-50/90 border-rose-300 ring-2 ring-rose-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-rose-200'
          }`}
        >
          <p className="text-xs font-bold text-rose-700 font-prompt">ไม่อนุมัติ</p>
          <p className="text-2xl font-extrabold font-prompt text-rose-700 mt-1">
            {stageStats.rejected} <span className="text-xs font-normal text-rose-600">ท่าน</span>
          </p>
        </button>
      </div>

      {/* Unified Search, Network, Group & Status Filter Toolbar */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อกรรมการ, ตำแหน่ง, รายการแข่งขัน, โรงเรียน/หน่วยงาน, เบอร์โทร..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          {stageView === 'network' && (
            isNetworkAdmin && user?.network ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-sarabun shrink-0">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>เครือข่าย: {user.network}</span>
              </div>
            ) : (
              <div className="relative sm:w-56">
                <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={networkFilter}
                  onChange={(e) => setNetworkFilter(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 cursor-pointer font-sarabun"
                >
                  <option value="ALL">-- ทุกศูนย์เครือข่าย --</option>
                  {networkGroups.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            )
          )}

          <div className="relative sm:w-60">
            <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer font-sarabun"
            >
              <option value="ALL">-- ทุกกลุ่มสาระ/หมวดหมู่ --</option>
              {COMPETITION_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `ทั้งหมด (${stageStats.total})` },
              { id: 'approved', label: `อนุมัติแล้ว (${stageStats.approved})` },
              { id: 'pending', label: `รอตรวจสอบ (${stageStats.pending})` },
              { id: 'rejected', label: `ไม่อนุมัติ (${stageStats.rejected})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                  statusFilter === pill.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}

            {(search || groupFilter !== 'ALL' || statusFilter !== 'ALL' || (!isNetworkAdmin && networkFilter !== 'ALL')) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setGroupFilter('ALL');
                  setStatusFilter('ALL');
                  if (!isNetworkAdmin) setNetworkFilter('ALL');
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>

          {canManageActiveStage && pendingInFiltered.length > 0 && (
            <button
              type="button"
              onClick={handleBulkApprove}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt shadow-sm transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>อนุมัติทั้งหมดที่กรอง ({pendingInFiltered.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCommittees.length > 0 ? (
          filteredCommittees.map((com) => {
            const catMeta = getCategoryMeta(com.group);
            const catStyle = getCategoryCardStyle(com.group);
            const CatIcon = catMeta.icon || Award;
            const statusCfg = STATUS_BADGE_MAP[com.status] || STATUS_BADGE_MAP.approved;
            const StatusIcon = statusCfg.icon;
            const canEditThis = canManageRecord(com);

            return (
              <div
                key={com.id}
                className={`glass-panel p-5 sm:p-6 rounded-3xl bg-white/95 border flex flex-col justify-between space-y-3.5 hover:shadow-md hover:-translate-y-0.5 transition-all relative group ${
                  com.status === 'pending'
                    ? 'border-amber-300/90 ring-2 ring-amber-100/70'
                    : com.status === 'rejected'
                    ? 'border-rose-200/80 opacity-80'
                    : 'border-slate-200/90 hover:border-blue-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges Row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${statusCfg.cls}`}
                    >
                      <StatusIcon className="w-3 h-3 shrink-0" />
                      <span>{statusCfg.label}</span>
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border font-prompt ${
                          com.source === 'self_register'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {com.source === 'self_register' ? 'สมัครออนไลน์' : 'แต่งตั้งโดยแอดมิน'}
                      </span>
                      {com.stage === 'network' && com.network && (
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-prompt max-w-[140px] truncate">
                          {com.network}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Identity Header */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full bg-gradient-to-br ${catStyle.circleGrad} text-white flex items-center justify-center shrink-0 shadow-sm ${catStyle.iconShadow} group-hover:scale-105 transition-transform`}
                    >
                      <CatIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 inline-block">
                        {com.position}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 font-prompt truncate mt-0.5">
                        {com.name}
                      </h3>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="text-xs sm:text-sm text-slate-600 space-y-1.5 font-sarabun pt-2.5 border-t border-slate-100">
                    <div className="flex items-start gap-2">
                      <Award className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>กลุ่มสาระ: {com.group}</span>
                    </div>
                    {com.competitionName && (
                      <div className="flex items-start gap-2">
                        <Trophy className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">รายการเฉพาะ: {com.competitionName}</span>
                      </div>
                    )}
                    {com.workplace && (
                      <div className="flex items-start gap-2">
                        <Briefcase className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>สังกัด: {com.workplace}</span>
                      </div>
                    )}
                    {com.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="font-sarabun tabular-nums">โทร: {com.phone}</span>
                      </div>
                    )}
                    {com.expertise && (
                      <div className="flex items-start gap-2">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-500 line-clamp-2">{com.expertise}</span>
                      </div>
                    )}
                    {com.status === 'rejected' && com.rejectReason && (
                      <div className="mt-1 p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                        เหตุผลที่ไม่อนุมัติ: {com.rejectReason}
                      </div>
                    )}
                    {com.status === 'approved' && com.approvedBy && (
                      <p className="text-[11px] text-emerald-700/80 pt-0.5">
                        อนุมัติโดย: {com.approvedBy}
                      </p>
                    )}
                  </div>
                </div>

                {/* Admin Review & Edit Actions */}
                {canEditThis && (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5 no-print">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {com.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApprove(com)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer shadow-xs transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>อนุมัติ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(com)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>ไม่อนุมัติ</span>
                          </button>
                        </>
                      )}

                      {com.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleResetPending(com)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                          title="ส่งกลับไปสถานะรอตรวจสอบ"
                        >
                          <Clock className="w-3 h-3" />
                          <span>รอตรวจ</span>
                        </button>
                      )}

                      {com.status === 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleApprove(com)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer shadow-xs transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>อนุมัติอีกครั้ง</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditAdmin(com)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 text-xs font-bold cursor-pointer transition-colors"
                        title="ตรวจสอบ / แก้ไขข้อมูล"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>แก้ไข</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(com)}
                        className="p-1.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                        title="ลบ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="col-span-full text-center py-14 glass-panel rounded-3xl border border-slate-200/80 space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-prompt font-bold text-slate-500">
              ยังไม่มีรายชื่อหรือใบสมัครกรรมการตัดสินในเงื่อนไขนี้
            </p>
            {isActiveStageOpenForApply && (
              <button
                type="button"
                onClick={() => openApplyModal(stageView)}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>สมัครเป็นกรรมการตัดสิน</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* MODAL 1: สมัครเป็นกรรมการตัดสิน (SELF REGISTRATION)         */}
      {/* ========================================================= */}
      {isApplyModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !isSubmitting && setIsApplyModalOpen(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-100 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 font-prompt">
                    สมัครเป็นกรรมการตัดสิน
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    ส่งใบสมัครให้แอดมินระดับนั้นตรวจสอบและอนุมัติแต่งตั้ง
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsApplyModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitApply} className="space-y-3.5 text-sm font-sarabun max-h-[72vh] overflow-y-auto pr-1">
              {/* Stage Picker */}
              <div>
                <label className="text-slate-800 block mb-1.5 font-bold text-xs font-prompt">
                  ระดับการแข่งขันที่สมัคร *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      id: 'network',
                      label: 'ระดับศูนย์เครือข่าย',
                      open: isNetworkRegOpen || canManageStage('network'),
                      icon: Building2,
                    },
                    {
                      id: 'district',
                      label: 'ระดับเขตพื้นที่การศึกษา',
                      open: isDistrictRegOpen || canManageStage('district'),
                      icon: Trophy,
                    },
                  ].map((st) => {
                    const StIcon = st.icon;
                    const active = applyForm.stage === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!st.open}
                        onClick={() =>
                          setApplyForm((p) => ({
                            ...p,
                            stage: st.id,
                            network:
                              st.id === 'network'
                                ? user?.network || p.network || networkGroups[0] || ''
                                : '',
                          }))
                        }
                        className={`p-2.5 rounded-2xl border text-xs font-bold font-prompt flex items-center justify-center gap-1.5 transition-all ${
                          !st.open
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                            : active
                            ? st.id === 'network'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-400 ring-2 ring-emerald-100 cursor-pointer'
                              : 'bg-blue-50 text-blue-700 border-blue-400 ring-2 ring-blue-100 cursor-pointer'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <StIcon className="w-4 h-4 shrink-0" />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Network selector when stage = network */}
              {applyForm.stage === 'network' && (
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ศูนย์เครือข่ายที่สังกัด / ประสงค์ปฏิบัติหน้าที่ *
                  </label>
                  {user?.network ? (
                    <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{user.network}</span>
                    </div>
                  ) : (
                    <select
                      required
                      value={applyForm.network}
                      onChange={(e) =>
                        setApplyForm((p) => ({ ...p, network: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="">-- เลือกศูนย์เครือข่าย --</option>
                      {networkGroups.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  ชื่อ-นามสกุล ผู้สมัคร *
                </label>
                <input
                  type="text"
                  required
                  value={applyForm.name}
                  onChange={(e) =>
                    setApplyForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="ระบุคำนำหน้า ชื่อ-นามสกุล"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    โรงเรียน / หน่วยงานต้นสังกัด *
                  </label>
                  <input
                    type="text"
                    required
                    list="silapa-schools-datalist"
                    value={applyForm.workplace}
                    onChange={(e) =>
                      setApplyForm((p) => ({ ...p, workplace: e.target.value }))
                    }
                    placeholder="เช่น โรงเรียนอนุบาลยโสธร"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                  />
                  <datalist id="silapa-schools-datalist">
                    {(schools || []).map((s) => (
                      <option key={s.id || s.name} value={s.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    เบอร์โทรศัพท์ติดต่อ *
                  </label>
                  <input
                    type="tel"
                    required
                    value={applyForm.phone}
                    onChange={(e) =>
                      setApplyForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="08x-xxx-xxxx"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ตำแหน่งที่ประสงค์สมัคร
                  </label>
                  <select
                    value={applyForm.position}
                    onChange={(e) =>
                      setApplyForm((p) => ({ ...p, position: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    หมวดหมู่ / กลุ่มสาระ *
                  </label>
                  <select
                    value={applyForm.group}
                    onChange={(e) =>
                      setApplyForm((p) => ({
                        ...p,
                        group: e.target.value,
                        competitionId: '',
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {COMPETITION_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  รายการแข่งขันเฉพาะ (ถ้าประสงค์ระบุ)
                </label>
                <select
                  value={applyForm.competitionId}
                  onChange={(e) =>
                    setApplyForm((p) => ({ ...p, competitionId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="">ไม่ระบุเฉพาะเจาะจง (ตัดสินได้ทุกรายการในหมวด)</option>
                  {applyGroupCompetitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.level}] {c.code} - {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  ความเชี่ยวชาญ / ประสบการณ์การเป็นกรรมการ / หมายเหตุ
                </label>
                <textarea
                  rows={2}
                  value={applyForm.expertise}
                  onChange={(e) =>
                    setApplyForm((p) => ({ ...p, expertise: e.target.value }))
                  }
                  placeholder="เช่น เคยเป็นกรรมการตัดสินระดับเขต ปี 2567–2568, ครูผู้สอนวิชาเอก..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 resize-y"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsApplyModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSubmitting ? 'กำลังส่งใบสมัคร...' : 'ส่งใบสมัครกรรมการ'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: ADMIN เพิ่ม / แก้ไข / ตรวจสอบและอนุมัติ         */}
      {/* ========================================================= */}
      {isAdminModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !isSubmitting && setIsAdminModalOpen(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-100 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 font-prompt">
                {editingId
                  ? 'แก้ไข & ตรวจสอบข้อมูลกรรมการตัดสิน'
                  : 'เพิ่ม / แต่งตั้งกรรมการตัดสิน'}
              </h3>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsAdminModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdmin} className="space-y-3.5 text-sm font-sarabun max-h-[72vh] overflow-y-auto pr-1">
              {/* Stage */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ระดับการแข่งขัน
                  </label>
                  <select
                    disabled={isNetworkAdmin}
                    value={isNetworkAdmin ? 'network' : adminForm.stage}
                    onChange={(e) =>
                      setAdminForm((p) => ({
                        ...p,
                        stage: e.target.value,
                        network:
                          e.target.value === 'network'
                            ? p.network || networkGroups[0] || ''
                            : '',
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
                  >
                    <option value="network">ระดับศูนย์เครือข่าย</option>
                    {!isNetworkAdmin && <option value="district">ระดับเขตพื้นที่การศึกษา</option>}
                  </select>
                </div>

                {(isNetworkAdmin || adminForm.stage === 'network') && (
                  <div>
                    <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                      ศูนย์เครือข่าย *
                    </label>
                    <select
                      disabled={isNetworkAdmin && Boolean(user?.network)}
                      value={
                        isNetworkAdmin && user?.network
                          ? user.network
                          : adminForm.network
                      }
                      onChange={(e) =>
                        setAdminForm((p) => ({ ...p, network: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
                    >
                      <option value="">-- เลือกศูนย์เครือข่าย --</option>
                      {networkGroups.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  ชื่อ-นามสกุล *
                </label>
                <input
                  type="text"
                  required
                  value={adminForm.name}
                  onChange={(e) =>
                    setAdminForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="เช่น ดร.สมเกียรติ ปัญญาวงศ์"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ตำแหน่งในการแข่งขัน
                  </label>
                  <select
                    value={adminForm.position}
                    onChange={(e) =>
                      setAdminForm((p) => ({ ...p, position: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    กลุ่มรายการแข่งขัน
                  </label>
                  <select
                    value={adminForm.group}
                    onChange={(e) =>
                      setAdminForm((p) => ({
                        ...p,
                        group: e.target.value,
                        competitionId: '',
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {adminForm.group && !COMPETITION_GROUPS.includes(adminForm.group) && (
                      <option value={adminForm.group}>{adminForm.group}</option>
                    )}
                    {COMPETITION_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  รายการแข่งขันเฉพาะ (ถ้ามี)
                </label>
                <select
                  value={adminForm.competitionId}
                  onChange={(e) =>
                    setAdminForm((p) => ({ ...p, competitionId: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="">ไม่ระบุเฉพาะเจาะจง (ทุกรายการในหมวด)</option>
                  {adminGroupCompetitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.level}] {c.code} - {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    หน่วยงาน / โรงเรียนต้นสังกัด
                  </label>
                  <input
                    type="text"
                    list="silapa-admin-schools-datalist"
                    value={adminForm.workplace}
                    onChange={(e) =>
                      setAdminForm((p) => ({ ...p, workplace: e.target.value }))
                    }
                    placeholder="เช่น โรงเรียนอนุบาลยโสธร"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                  />
                  <datalist id="silapa-admin-schools-datalist">
                    {(schools || []).map((s) => (
                      <option key={s.id || s.name} value={s.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    เบอร์โทรศัพท์
                  </label>
                  <input
                    type="tel"
                    value={adminForm.phone}
                    onChange={(e) =>
                      setAdminForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="08x-xxx-xxxx"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  ความเชี่ยวชาญ / หมายเหตุ
                </label>
                <input
                  type="text"
                  value={adminForm.expertise}
                  onChange={(e) =>
                    setAdminForm((p) => ({ ...p, expertise: e.target.value }))
                  }
                  placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ผลการตรวจสอบ / อนุมัติ
                  </label>
                  <select
                    value={adminForm.status}
                    onChange={(e) =>
                      setAdminForm((p) => ({ ...p, status: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm font-bold focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="approved">อนุมัติแล้ว</option>
                    <option value="pending">รอตรวจสอบ</option>
                    <option value="rejected">ไม่อนุมัติ</option>
                  </select>
                </div>

                {adminForm.status === 'rejected' && (
                  <div>
                    <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                      เหตุผลที่ไม่อนุมัติ
                    </label>
                    <input
                      type="text"
                      value={adminForm.rejectReason}
                      onChange={(e) =>
                        setAdminForm((p) => ({ ...p, rejectReason: e.target.value }))
                      }
                      placeholder="ระบุเหตุผล..."
                      className="w-full px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsAdminModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Committees;
