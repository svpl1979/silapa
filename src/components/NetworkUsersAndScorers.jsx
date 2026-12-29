import React, { useState, useMemo } from 'react';
import {
  useAuth,
  ROLES,
  ROLE_META,
  getUserRoles,
  SCORER_QUOTA,
  countActiveScorers,
  getClaimedScorerAssignments,
} from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import { buildSchoolAdminStatusMap } from '../utils/userGroupUtils';
import {
  UserCog,
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  Ban,
  UserCheck,
  X,
  Save,
  School,
  ClipboardCheck,
  Key,
  Eye,
  EyeOff,
  AlertCircle,
  RotateCcw,
  Layers,
  Lock,
  Clock,
  Loader2,
} from 'lucide-react';
import RoleIcon from './RoleIcon';

const NetworkUsersAndScorers = ({ networkName, stageScope = 'network', canManage = false }) => {
  const {
    user,
    allUsers,
    createUser,
    updateUser,
    deleteUser,
    approveUser,
    rejectUser,
  } = useAuth();
  const { schools, enabledCompetitions } = useCompetition();
  const { addToast, confirmDialog } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL'); // 'ALL' | 'school_admin' | 'scorer' | 'multi' | 'pending'

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [compSearch, setCompSearch] = useState('');
  const [compGroupFilter, setCompGroupFilter] = useState('ALL');
  const [schoolPickerSearch, setSchoolPickerSearch] = useState('');
  const [busySchoolUid, setBusySchoolUid] = useState('');

  const [form, setForm] = useState({
    displayName: '',
    loginId: '',
    email: '',
    linkedGmail: '',
    phone: '',
    password: '',
    roles: [ROLES.SCORER],
    schoolId: '',
    schoolName: '',
    assignedStage: stageScope,
    assignedGroups: [],
    assignedCompetitions: [],
    status: 'active',
  });

  const networkSchools = useMemo(
    () => (schools || []).filter((s) => !networkName || s.network === networkName),
    [schools, networkName]
  );

  const scopedUsers = useMemo(() => {
    return (allUsers || []).filter((u) => {
      if (networkName && u.network !== networkName) return false;
      const roles = getUserRoles(u);
      const maxTier = Math.max(0, ...roles.map((r) => ROLE_META[r]?.tier ?? 0));
      return maxTier <= 1; // Only school_admin & scorer accounts in this panel
    });
  }, [allUsers, networkName]);

  const schoolAdminStatusMap = useMemo(
    () =>
      buildSchoolAdminStatusMap({
        schools: networkSchools,
        users: scopedUsers,
        getRolesFn: getUserRoles,
      }),
    [networkSchools, scopedUsers]
  );

  const schoolPickerCounts = useMemo(() => {
    let available = 0;
    let pending = 0;
    let active = 0;
    networkSchools.forEach((s) => {
      const info = schoolAdminStatusMap.get(s.id);
      if (!info) available += 1;
      else if (info.status === 'pending') pending += 1;
      else active += 1;
    });
    return { available, pending, active };
  }, [networkSchools, schoolAdminStatusMap]);

  const filteredNetworkSchools = useMemo(() => {
    const q = schoolPickerSearch.trim().toLowerCase();
    if (!q) return networkSchools;
    return networkSchools.filter(
      (s) =>
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.id || '').toLowerCase().includes(q)
    );
  }, [networkSchools, schoolPickerSearch]);

  const stats = useMemo(() => {
    return {
      total: scopedUsers.length,
      schoolAdmins: scopedUsers.filter((u) => getUserRoles(u).includes(ROLES.SCHOOL_ADMIN)).length,
      scorers: scopedUsers.filter((u) => getUserRoles(u).includes(ROLES.SCORER)).length,
      multiRole: scopedUsers.filter((u) => getUserRoles(u).length > 1).length,
      pending: scopedUsers.filter((u) => u.status === 'pending').length,
    };
  }, [scopedUsers]);

  const activeNetworkScorers = useMemo(
    () => countActiveScorers(allUsers, { stage: 'network', network: networkName }),
    [allUsers, networkName]
  );
  const isScorerQuotaFull = activeNetworkScorers >= SCORER_QUOTA.network;

  const claimedAssignments = useMemo(
    () =>
      getClaimedScorerAssignments(allUsers, {
        stage: stageScope === 'network' ? 'network' : (form.assignedStage || stageScope),
        network: networkName,
        excludeUid: editingTarget?.uid || null,
        competitions: enabledCompetitions,
      }),
    [allUsers, stageScope, form.assignedStage, networkName, editingTarget?.uid, enabledCompetitions]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedUsers.filter((u) => {
      const roles = getUserRoles(u);
      const matchRole =
        roleFilter === 'ALL'
          ? true
          : roleFilter === 'multi'
          ? roles.length > 1
          : roleFilter === 'pending'
          ? u.status === 'pending'
          : roles.includes(roleFilter);
      const matchSearch =
        !q ||
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.loginId || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.linkedGmail || '').toLowerCase().includes(q) ||
        (u.requestedGmail || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.schoolName || '').toLowerCase().includes(q) ||
        (u.assignedGroups || []).some((g) => g.toLowerCase().includes(q));
      return matchRole && matchSearch;
    });
  }, [scopedUsers, roleFilter, searchQuery]);

  const filteredPickerCompetitions = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return (enabledCompetitions || []).filter((c) => {
      const matchGroup = compGroupFilter === 'ALL' || c.group === compGroupFilter;
      const matchQ =
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.group || '').toLowerCase().includes(q);
      return matchGroup && matchQ;
    });
  }, [enabledCompetitions, compGroupFilter, compSearch]);

  const openCreateModal = (defaultRoles = [ROLES.SCORER]) => {
    setEditingTarget(null);
    setShowPassword(false);
    setCompSearch('');
    setCompGroupFilter('ALL');
    setSchoolPickerSearch('');
    setForm({
      displayName: '',
      loginId: '',
      email: '',
      linkedGmail: '',
      phone: '',
      password: '',
      roles: defaultRoles,
      schoolId: '',
      schoolName: '',
      assignedStage: stageScope,
      assignedGroups: [],
      assignedCompetitions: [],
      status: 'active',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (target, ensureScorer = false) => {
    const existingRoles = getUserRoles(target).filter((r) =>
      [ROLES.SCHOOL_ADMIN, ROLES.SCORER].includes(r)
    );
    const nextRoles =
      ensureScorer && !existingRoles.includes(ROLES.SCORER)
        ? [...existingRoles, ROLES.SCORER]
        : existingRoles.length > 0
        ? existingRoles
        : [ROLES.SCORER];

    setEditingTarget(target);
    setShowPassword(false);
    setCompSearch('');
    setCompGroupFilter('ALL');
    setSchoolPickerSearch('');
    setForm({
      displayName: target.displayName || '',
      loginId: target.loginId || target.email || '',
      email: target.email || '',
      linkedGmail: target.linkedGmail || target.requestedGmail || '',
      phone: target.phone || '',
      password: '',
      roles: nextRoles,
      schoolId: target.schoolId || '',
      schoolName: target.schoolName || '',
      assignedStage: target.assignedStage || stageScope,
      assignedGroups: Array.isArray(target.assignedGroups) ? target.assignedGroups : [],
      assignedCompetitions: Array.isArray(target.assignedCompetitions)
        ? target.assignedCompetitions
        : [],
      status: target.status || 'active',
    });
    setIsModalOpen(true);
  };

  const toggleRoleInForm = (roleKey) => {
    setForm((prev) => {
      const exists = prev.roles.includes(roleKey);
      if (exists && prev.roles.length === 1) {
        addToast('ต้องมีอย่างน้อย 1 บทบาท', 'warning');
        return prev;
      }
      return {
        ...prev,
        roles: exists ? prev.roles.filter((r) => r !== roleKey) : [...prev.roles, roleKey],
      };
    });
  };

  const handleSelectSchool = (schoolId, forceResetFields = false) => {
    const matched = networkSchools.find((s) => s.id === schoolId);
    if (!matched) {
      setForm((prev) => ({ ...prev, schoolId: '', schoolName: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      schoolId: matched.id,
      schoolName: matched.name,
      loginId: forceResetFields ? matched.id : (prev.loginId || matched.id),
      email: forceResetFields
        ? (matched.adminEmail || `${matched.id}@silapa.go.th`)
        : (prev.email || matched.adminEmail || `${matched.id}@silapa.go.th`),
      displayName: forceResetFields
        ? `แอดมิน ${matched.name}`
        : (prev.displayName || `แอดมิน ${matched.name}`),
    }));
  };

  const handleApprovePendingInPicker = async (existingUser) => {
    if (!existingUser || busySchoolUid) return;
    setBusySchoolUid(existingUser.uid);
    try {
      const res = await approveUser(existingUser.uid);
      if (!res?.success) {
        addToast(res?.message || 'ไม่สามารถอนุมัติบัญชีได้', 'error');
        return;
      }
      const gmailNote = res.linkedGmail ? ` และผูก Gmail (${res.linkedGmail})` : '';
      addToast(`อนุมัติ "${existingUser.displayName}"${gmailNote} เรียบร้อยแล้ว`, 'success');
    } finally {
      setBusySchoolUid('');
    }
  };

  const handleDeleteExistingInPicker = async (existingUser, schoolObj) => {
    if (!existingUser || busySchoolUid) return;
    const isPending = existingUser.status === 'pending';
    const ok = await confirmDialog({
      title: isPending
        ? 'ยกเลิกและลบคำขอสมัครแอดมินโรงเรียน'
        : 'ลบบัญชีแอดมินโรงเรียนเดิมเพื่อแต่งตั้งใหม่',
      message: isPending
        ? `ต้องการยกเลิกและลบคำขอของ "${existingUser.displayName}" (${schoolObj?.name || ''}) เพื่อให้คุณแต่งตั้ง/เพิ่มแอดมินโรงเรียนเองใช่หรือไม่?`
        : `ต้องการลบบัญชีเดิมของ "${existingUser.displayName}" (${schoolObj?.name || ''}) เพื่อแต่งตั้งผู้ดูแลใหม่ใช่หรือไม่?`,
      confirmText: isPending ? 'ยกเลิกและลบคำขอ' : 'ลบบัญชีเดิม',
      variant: 'danger',
    });
    if (!ok) return;

    setBusySchoolUid(existingUser.uid);
    try {
      const res = await deleteUser(existingUser.uid);
      if (!res?.success) {
        addToast(res?.message || 'ไม่สามารถลบบัญชีได้', 'error');
        return;
      }
      addToast(
        isPending
          ? `ยกเลิกและลบคำขอของ "${schoolObj?.name || existingUser.displayName}" แล้ว — เลือกโรงเรียนนี้เพื่อแต่งตั้งเองได้เลย`
          : `ลบบัญชีเดิมของ "${schoolObj?.name || existingUser.displayName}" แล้ว — แต่งตั้งผู้ดูแลใหม่ได้เลย`,
        'success'
      );
      if (schoolObj?.id) {
        handleSelectSchool(schoolObj.id, true);
      }
    } finally {
      setBusySchoolUid('');
    }
  };

  const toggleGroupAssignment = (group) => {
    setForm((prev) => {
      const exists = prev.assignedGroups.includes(group);
      return {
        ...prev,
        assignedGroups: exists
          ? prev.assignedGroups.filter((g) => g !== group)
          : [...prev.assignedGroups, group],
      };
    });
  };

  const toggleCompAssignment = (compId) => {
    setForm((prev) => {
      const exists = prev.assignedCompetitions.includes(compId);
      return {
        ...prev,
        assignedCompetitions: exists
          ? prev.assignedCompetitions.filter((id) => id !== compId)
          : [...prev.assignedCompetitions, compId],
      };
    });
  };

  const [isSavingUser, setIsSavingUser] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManage || isSavingUser) return;
    if (form.roles.includes(ROLES.SCHOOL_ADMIN) && !form.schoolName.trim()) {
      addToast('กรุณาเลือกโรงเรียนสำหรับบทบาทแอดมินโรงเรียน', 'warning');
      return;
    }
    if (!editingTarget && form.roles.includes(ROLES.SCHOOL_ADMIN) && form.schoolId) {
      const existing = schoolAdminStatusMap.get(form.schoolId);
      if (existing) {
        addToast(
          `โรงเรียนนี้มีสถานะ "${existing.badgeLabel}" อยู่แล้ว กรุณากดอนุมัติหรือยกเลิก/ลบรายการเดิมก่อน`,
          'warning'
        );
        return;
      }
    }

    const payload = {
      displayName: form.displayName.trim(),
      loginId: form.loginId.trim(),
      email: form.email.trim(),
      linkedGmail: form.linkedGmail.trim(),
      phone: form.phone.trim(),
      roles: form.roles,
      network: networkName,
      schoolId: form.roles.includes(ROLES.SCHOOL_ADMIN) ? form.schoolId : '',
      schoolName: form.roles.includes(ROLES.SCHOOL_ADMIN) ? form.schoolName : '',
      assignedStage: form.roles.includes(ROLES.SCORER)
        ? (stageScope === 'network' ? 'network' : (form.assignedStage || stageScope))
        : '',
      assignedGroups: form.roles.includes(ROLES.SCORER) ? form.assignedGroups : [],
      assignedCompetitions: form.roles.includes(ROLES.SCORER) ? form.assignedCompetitions : [],
      status: form.status,
    };

    if (editingTarget) {
      if (form.password.trim()) payload.password = form.password.trim();
      setIsSavingUser(true);
      try {
        const res = await updateUser(editingTarget.uid, payload, { competitions: enabledCompetitions });
        if (!res.success) {
          addToast(res.message || 'ไม่สามารถบันทึกการแก้ไขได้', 'error');
          return;
        }
        addToast(`อัปเดตบัญชีและสิทธิ์ของ "${form.displayName}" เรียบร้อยแล้ว`, 'success');
        setIsModalOpen(false);
      } finally {
        setIsSavingUser(false);
      }
    } else {
      if (!form.password.trim()) {
        addToast('กรุณากำหนดรหัสผ่านสำหรับบัญชีใหม่', 'warning');
        return;
      }
      setIsSavingUser(true);
      try {
        const res = await createUser(
          { ...payload, password: form.password.trim() },
          { competitions: enabledCompetitions }
        );
        if (!res.success) {
          addToast(res.message || 'ไม่สามารถสร้างบัญชีผู้ใช้ได้', 'error');
          return;
        }
        addToast(`สร้างบัญชี "${form.displayName}" เรียบร้อยแล้ว (บันทึก Firestore แล้ว)`, 'success');
        setIsModalOpen(false);
      } finally {
        setIsSavingUser(false);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="glass-panel p-5 rounded-3xl border border-slate-200/80 bg-white/95 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/20 flex items-center justify-center shrink-0">
            <UserCog className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-800">
              จัดการผู้ใช้ &amp; แต่งตั้งเจ้าหน้าที่บันทึกคะแนนเครือข่าย
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-sarabun mt-0.5">
              เครือข่าย {networkName || 'ทั้งหมด'} — แต่งตั้งเจ้าหน้าที่บันทึกคะแนนระดับเครือข่ายได้สูงสุด{' '}
              <strong className="text-purple-700">{SCORER_QUOTA.network} คน</strong> (แต่งตั้งเอง ไม่ต้องรับสมัคร) และดูแลบัญชีแอดมินโรงเรียน
            </p>
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isScorerQuotaFull}
              onClick={() => openCreateModal([ROLES.SCORER])}
              title={
                isScorerQuotaFull
                  ? `ครบโควตาเจ้าหน้าที่บันทึกคะแนนระดับเครือข่าย ${SCORER_QUOTA.network} คนแล้ว กรุณาลบหรือระงับบัญชีเดิมก่อนเพิ่มใหม่`
                  : `แต่งตั้งเจ้าหน้าที่บันทึกคะแนนระดับเครือข่าย (${activeNetworkScorers}/${SCORER_QUOTA.network} คน)`
              }
              className="px-4 py-2.5 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:from-slate-400 disabled:to-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>
                {isScorerQuotaFull
                  ? `ครบโควตาเจ้าหน้าที่คะแนน (${activeNetworkScorers}/${SCORER_QUOTA.network})`
                  : `เพิ่มเจ้าหน้าที่กรอกคะแนน (${activeNetworkScorers}/${SCORER_QUOTA.network})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal([ROLES.SCHOOL_ADMIN])}
              className="px-4 py-2.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs sm:text-sm font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <School className="w-4 h-4" />
              <span>เพิ่มแอดมินโรงเรียน</span>
            </button>
          </div>
        )}
      </div>

      {/* KPI Filter Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { id: 'ALL', label: 'ทั้งหมดในเครือข่าย', val: stats.total, cls: 'text-slate-900 border-blue-300 bg-white' },
          { id: ROLES.SCHOOL_ADMIN, label: 'แอดมินโรงเรียน', val: stats.schoolAdmins, cls: 'text-blue-700 border-blue-300 bg-blue-50/70' },
          {
            id: ROLES.SCORER,
            label: 'เจ้าหน้าที่กรอกคะแนน',
            val: `${activeNetworkScorers} / ${SCORER_QUOTA.network}`,
            sub: isScorerQuotaFull ? 'ครบโควตาแล้ว' : `เพิ่มได้อีก ${SCORER_QUOTA.network - activeNetworkScorers} คน`,
            cls: 'text-purple-700 border-purple-300 bg-purple-50/70',
          },
          { id: 'multi', label: 'ถือหลายบทบาท', val: stats.multiRole, cls: 'text-indigo-700 border-indigo-300 bg-indigo-50/70' },
          { id: 'pending', label: 'รออนุมัติบัญชี', val: stats.pending, cls: 'text-amber-700 border-amber-300 bg-amber-50/70' },
        ].map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setRoleFilter(k.id)}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
              roleFilter === k.id
                ? `${k.cls} ring-2 ring-blue-100 shadow-xs`
                : 'bg-white/90 border-slate-200/80 text-slate-600 hover:border-blue-200'
            }`}
          >
            <p className="text-[11px] font-bold font-prompt">{k.label}</p>
            <p className="text-xl font-extrabold font-prompt mt-0.5">{k.val}</p>
            {k.sub && (
              <p className={`text-[10.5px] font-semibold mt-0.5 ${isScorerQuotaFull ? 'text-rose-600' : 'text-purple-600'}`}>
                {k.sub}
              </p>
            )}
          </button>
        ))}
      </div>

      {/* Pending School Admin Applications Alert */}
      {stats.pending > 0 && roleFilter !== 'pending' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-amber-950 text-xs sm:text-sm font-sarabun">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold font-prompt text-amber-900">
                มีคำขอสมัครแอดมินโรงเรียนรออนุมัติ {stats.pending} รายการในเครือข่ายนี้
              </p>
              <p className="text-xs text-amber-800">
                ตรวจสอบรหัสโรงเรียนและ Gmail ที่แจ้งมา แล้วกด &quot;อนุมัติ&quot; เพื่อเปิดใช้งานและผูก Gmail ให้โรงเรียนได้ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRoleFilter('pending')}
            className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs font-prompt shrink-0 cursor-pointer transition-colors"
          >
            ดูรายการรออนุมัติ ({stats.pending})
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อผู้ใช้, รหัสโรงเรียน, Login ID, หมวดกิจกรรมที่รับผิดชอบ..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500 font-sarabun"
          />
        </div>
        {(searchQuery || roleFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setRoleFilter('ALL');
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ล้างตัวกรอง</span>
          </button>
        )}
      </div>

      {/* Users Grid */}
      {filteredUsers.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl border border-slate-200/80 text-center text-slate-400 space-y-2">
          <UserCog className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="font-prompt font-semibold text-slate-500">
            ยังไม่มีบัญชีผู้ใช้หรือเจ้าหน้าที่กรอกคะแนนในเงื่อนไขนี้
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredUsers.map((u) => {
            const roles = getUserRoles(u);
            const hasScorer = roles.includes(ROLES.SCORER);
            const groups = u.assignedGroups || [];
            const comps = u.assignedCompetitions || [];

            return (
              <div
                key={u.uid}
                className="glass-panel p-5 rounded-3xl bg-white/95 border border-slate-200/90 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold font-prompt text-slate-900 truncate">
                        {u.displayName}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-xs text-slate-500 font-sarabun">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                          ID: {u.loginId || u.email}
                        </span>
                        {u.schoolName && (
                          <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
                            <School className="w-3.5 h-3.5 shrink-0" />
                            <span>{u.schoolName}</span>
                          </span>
                        )}
                        {u.phone && (
                          <span className="text-slate-500">โทร: {u.phone}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        {u.linkedGmail ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                            <span>Gmail ที่ผูก: {u.linkedGmail}</span>
                          </span>
                        ) : u.requestedGmail ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                            <span>ขอผูก Gmail: {u.requestedGmail}</span>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {u.status === 'pending' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                        <AlertCircle className="w-3 h-3" />
                        รออนุมัติ
                      </span>
                    ) : u.status === 'suspended' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-300 shrink-0">
                        <Ban className="w-3 h-3" />
                        ระงับ
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        ใช้งาน
                      </span>
                    )}
                  </div>

                  {/* Multi-role Badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {roles.map((r) => {
                      const meta = ROLE_META[r];
                      if (!meta) return null;
                      return (
                        <span
                          key={r}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.colorBg} ${meta.colorText} ${meta.colorBorder}`}
                        >
                          <RoleIcon role={r} className="w-3.5 h-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Scorer Assignments Summary */}
                  {hasScorer && (
                    <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200/80 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-purple-900 font-bold font-prompt">
                        <span className="inline-flex items-center gap-1.5">
                          <ClipboardCheck className="w-3.5 h-3.5 text-purple-600" />
                          <span>กิจกรรมที่มอบหมายให้กรอกคะแนน</span>
                        </span>
                        <span className="text-[10.5px] text-purple-700">
                          {groups.length} หมวด • {comps.length} รายการเฉพาะ
                        </span>
                      </div>
                      {groups.length === 0 && comps.length === 0 ? (
                        <p className="flex items-center gap-1 text-[11px] text-amber-700 font-sarabun">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>ยังไม่ได้มอบหมายหมวดหมู่หรือรายการแข่งขัน</span>
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {groups.map((g) => (
                            <span
                              key={g}
                              className="px-2 py-0.5 rounded-full bg-white text-purple-800 border border-purple-200 text-[10.5px] font-bold font-prompt"
                            >
                              หมวด: {g}
                            </span>
                          ))}
                          {comps.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10.5px] font-bold font-prompt">
                              + {comps.length} รายการเฉพาะ
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions */}
                {canManage && (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {u.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await approveUser(u.uid);
                              if (!res?.success) {
                                addToast(res?.message || 'ไม่สามารถอนุมัติบัญชีได้', 'error');
                                return;
                              }
                              const gmailNote = res.linkedGmail ? ` และผูก Gmail (${res.linkedGmail})` : '';
                              addToast(`อนุมัติ "${u.displayName}"${gmailNote} เรียบร้อยแล้ว`, 'success');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            อนุมัติ{u.requestedGmail ? ' + ผูก Gmail' : ''}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await rejectUser(u.uid);
                              addToast(`ปฏิเสธ "${u.displayName}" แล้ว`, 'info');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                          >
                            ปฏิเสธ
                          </button>
                        </>
                      )}

                      {getUserRoles(u).includes(ROLES.SCORER) && (
                        <button
                          type="button"
                          onClick={() => openEditModal(u, true)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>มอบหมายกิจกรรม</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditModal(u, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>แก้ไข / ผูก Gmail</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {u.status !== 'pending' && u.uid !== user?.uid && (
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus = u.status === 'active' ? 'suspended' : 'active';
                            const res = await updateUser(
                              u.uid,
                              { status: nextStatus },
                              { competitions: enabledCompetitions }
                            );
                            if (!res.success) {
                              addToast(res.message, 'error');
                            } else {
                              addToast(
                                nextStatus === 'active'
                                  ? `เปิดใช้บัญชี "${u.displayName}" แล้ว`
                                  : `ระงับบัญชี "${u.displayName}" แล้ว`,
                                'info'
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-amber-50 text-slate-600 hover:text-amber-700 border border-slate-200 text-xs font-bold cursor-pointer"
                        >
                          {u.status === 'active' ? (
                            <>
                              <Ban className="w-3 h-3" />
                              <span>ระงับ</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3 h-3" />
                              <span>เปิดใช้</span>
                            </>
                          )}
                        </button>
                      )}

                      {u.uid !== user?.uid && (
                        <button
                          type="button"
                          onClick={async () => {
                            const isPending = u.status === 'pending';
                            const ok = await confirmDialog({
                              title: isPending ? 'ยกเลิกและลบคำขอสมัคร' : 'ยืนยันการลบบัญชีผู้ใช้',
                              message: isPending
                                ? `ต้องการยกเลิกและลบคำขอสมัครของ "${u.displayName}" ออกจากระบบหรือไม่? (หลังลบแล้วสามารถเพิ่มหรือแต่งตั้งเองได้ทันที)`
                                : `ต้องการลบบัญชี "${u.displayName}" ออกจากระบบหรือไม่?`,
                              confirmText: isPending ? 'ยกเลิกและลบคำขอ' : 'ลบบัญชี',
                              variant: 'danger',
                            });
                            if (!ok) return;
                            const res = await deleteUser(u.uid);
                            if (!res.success) addToast(res.message, 'error');
                            else addToast(isPending ? `ยกเลิกและลบคำขอ "${u.displayName}" เรียบร้อยแล้ว` : `ลบบัญชี "${u.displayName}" เรียบร้อยแล้ว`, 'info');
                          }}
                          className={`rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 cursor-pointer inline-flex items-center gap-1 font-bold text-xs ${
                            u.status === 'pending' ? 'px-2.5 py-1.5' : 'p-1.5'
                          }`}
                          title={u.status === 'pending' ? 'ยกเลิก / ลบคำขอสมัคร' : 'ลบบัญชี'}
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          {u.status === 'pending' && <span>ยกเลิก / ลบ</span>}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit & Assign Scorer Modal */}
      {isModalOpen && (() => {
        const isPureScorerModal = form.roles.length === 1 && form.roles[0] === ROLES.SCORER;
        const isPureSchoolModal = form.roles.length === 1 && form.roles[0] === ROLES.SCHOOL_ADMIN;
        const isLegacyMultiRole = Boolean(editingTarget && form.roles.length > 1);

        const modalTitle = editingTarget
          ? isPureScorerModal
            ? `แก้ไข & มอบหมายงานเจ้าหน้าที่คะแนน: ${editingTarget.displayName}`
            : isPureSchoolModal
            ? `แก้ไขบัญชีแอดมินโรงเรียน: ${editingTarget.displayName}`
            : `ตั้งค่าผู้ใช้ & มอบหมายงาน: ${editingTarget.displayName}`
          : isPureScorerModal
          ? 'แต่งตั้งเจ้าหน้าที่บันทึกคะแนน (ระดับเครือข่าย)'
          : 'เพิ่มบัญชีแอดมินโรงเรียน';

        const modalSubtitle = isPureScorerModal
          ? `เครือข่าย: ${networkName} • โควตา ${activeNetworkScorers}/${SCORER_QUOTA.network} คน (แต่งตั้งโดยแอดมินเครือข่าย)`
          : `เครือข่าย: ${networkName}`;

        return (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-200 max-w-2xl w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center ${
                  isPureSchoolModal
                    ? 'bg-gradient-to-br from-blue-600 to-cyan-600'
                    : 'bg-gradient-to-br from-purple-600 to-indigo-600'
                }`}>
                  {isPureSchoolModal ? <School className="w-5 h-5" /> : <ClipboardCheck className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 font-prompt">
                    {modalTitle}
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    {modalSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} autoComplete="off" className="space-y-4 text-sm font-sarabun max-h-[75vh] overflow-y-auto pr-1">
              {/* Role Display: Clean locked banner for dedicated Scorer / School Admin forms; checkboxes only for legacy multi-role accounts */}
              {isLegacyMultiRole ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold font-prompt text-slate-700">
                    บทบาทที่ถือในระบบ (บัญชีเดิมที่ถือหลายบทบาท) *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[ROLES.SCORER, ROLES.SCHOOL_ADMIN].map((r) => {
                      const meta = ROLE_META[r];
                      const checked = form.roles.includes(r);
                      return (
                        <label
                          key={r}
                          className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                            checked
                              ? `${meta.colorBg} ${meta.colorBorder} ring-2 ring-blue-100`
                              : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRoleInForm(r)}
                            className="mt-0.5 w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                          />
                          <div>
                            <p className="flex items-center gap-1.5 text-xs sm:text-sm font-bold font-prompt text-slate-900">
                              <RoleIcon role={r} className={`w-4 h-4 shrink-0 ${meta.colorText}`} />
                              <span>{meta.label}</span>
                            </p>
                            <p className="text-[11px] text-slate-500">{meta.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 flex-wrap ${
                  isPureSchoolModal
                    ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                    : 'bg-purple-50/70 border-purple-200 text-purple-900'
                }`}>
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold font-prompt">
                    <RoleIcon
                      role={isPureSchoolModal ? ROLES.SCHOOL_ADMIN : ROLES.SCORER}
                      className={`w-4 h-4 shrink-0 ${isPureSchoolModal ? 'text-blue-600' : 'text-purple-600'}`}
                    />
                    <span>
                      บทบาท: {isPureSchoolModal ? 'แอดมินโรงเรียน' : 'เจ้าหน้าที่บันทึกคะแนน (ระดับเครือข่าย)'}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold opacity-80">
                    {isPureSchoolModal ? 'จัดการข้อมูลการสมัครและเกียรติบัตรโรงเรียน' : `จำกัดไม่เกิน ${SCORER_QUOTA.network} คนต่อเครือข่าย`}
                  </span>
                </div>
              )}

              {/* School Picker if school_admin checked */}
              {form.roles.includes(ROLES.SCHOOL_ADMIN) && (
                <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold font-prompt text-blue-900 flex items-center gap-1.5">
                      <School className="w-4 h-4 text-blue-600" />
                      <span>โรงเรียนในเครือข่าย {networkName} ({networkSchools.length} แห่ง) *</span>
                    </label>
                    {!editingTarget && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold font-prompt">
                        <span className="px-2 py-0.5 rounded-full bg-white text-emerald-700 border border-emerald-200">
                          ว่าง {schoolPickerCounts.available}
                        </span>
                        {schoolPickerCounts.pending > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 border border-slate-300">
                            รออนุมัติ {schoolPickerCounts.pending}
                          </span>
                        )}
                        {schoolPickerCounts.active > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                            มีแอดมินแล้ว {schoolPickerCounts.active}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {editingTarget ? (
                    <select
                      value={form.schoolId}
                      onChange={(e) => handleSelectSchool(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-blue-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="">-- เลือกโรงเรียน ({networkSchools.length} แห่ง) --</option>
                      {networkSchools.map((s) => (
                        <option key={s.id} value={s.id}>
                          [{s.id}] {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      {networkSchools.length > 5 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={schoolPickerSearch}
                            onChange={(e) => setSchoolPickerSearch(e.target.value)}
                            placeholder="ค้นหาชื่อโรงเรียนหรือรหัส 10 หลัก..."
                            className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-white border border-blue-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                          />
                          {schoolPickerSearch && (
                            <button
                              type="button"
                              onClick={() => setSchoolPickerSearch('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                              aria-label="ล้างคำค้นหา"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                        {filteredNetworkSchools.length === 0 ? (
                          <div className="py-5 text-center text-xs text-slate-500 bg-white/80 rounded-xl border border-dashed border-slate-300">
                            ไม่พบโรงเรียนที่ตรงกับ &quot;{schoolPickerSearch}&quot;
                          </div>
                        ) : (
                          filteredNetworkSchools.map((s) => {
                            const info = schoolAdminStatusMap.get(s.id);
                            const isSelected = form.schoolId === s.id && !info;
                            const isBusy = info && busySchoolUid === info.user.uid;

                            if (!info) {
                              return (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => handleSelectSchool(s.id, true)}
                                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                    isSelected
                                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                      : 'bg-white hover:bg-blue-50 text-slate-800 border-slate-200'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-[13px] font-bold font-prompt truncate">
                                      [{s.id}] {s.name}
                                    </p>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold font-prompt shrink-0 ${
                                      isSelected
                                        ? 'bg-white/20 text-white'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    }`}
                                  >
                                    {isSelected ? 'เลือกแล้ว ✓' : 'ว่าง • เลือก'}
                                  </span>
                                </button>
                              );
                            }

                            const isPending = info.status === 'pending';
                            return (
                              <div
                                key={s.id}
                                className="px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="text-xs sm:text-[13px] font-bold font-prompt text-slate-600 truncate">
                                      [{s.id}] {s.name}
                                    </p>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-prompt bg-slate-200 text-slate-700 border border-slate-300 shrink-0">
                                      {isPending ? <Clock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                                      <span>{info.badgeLabel}</span>
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {isPending ? 'ผู้สมัคร:' : 'ผู้ดูแล:'}{' '}
                                    <strong className="text-slate-600">{info.user.displayName}</strong>
                                    {info.user.requestedGmail
                                      ? ` • ${info.user.requestedGmail}`
                                      : info.user.linkedGmail
                                      ? ` • ${info.user.linkedGmail}`
                                      : info.user.loginId
                                      ? ` • ID: ${info.user.loginId}`
                                      : ''}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                                  {isPending ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={Boolean(busySchoolUid)}
                                        onClick={() => handleApprovePendingInPicker(info.user)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                                      >
                                        {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                                        <span>อนุมัติ</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={Boolean(busySchoolUid)}
                                        onClick={() => handleDeleteExistingInPicker(info.user, s)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-600 border border-rose-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>ยกเลิก / ลบคำขอ</span>
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        disabled={Boolean(busySchoolUid)}
                                        onClick={() => openEditModal(info.user, false)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                        <span>แก้ไขเดิม</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={Boolean(busySchoolUid)}
                                        onClick={() => handleDeleteExistingInPicker(info.user, s)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-600 border border-rose-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                                      >
                                        {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                                        <span>ลบเพื่อตั้งใหม่</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Account Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    ชื่อ-นามสกุล / ชื่อแสดงผล *
                  </label>
                  <input
                    type="text"
                    name="silapa_net_user_display_name"
                    autoComplete="off"
                    required
                    value={form.displayName}
                    onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                    placeholder="เช่น ครูสมชาย ใจดี"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    ชื่อผู้ใช้ (Login ID) *
                  </label>
                  <input
                    type="text"
                    name="silapa_net_user_login_id"
                    autoComplete="off"
                    required
                    value={form.loginId}
                    onChange={(e) => setForm((p) => ({ ...p, loginId: e.target.value }))}
                    placeholder="เช่น scorer_thai1 หรือรหัสโรงเรียน"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    อีเมลติดต่อ
                  </label>
                  <input
                    type="email"
                    name="silapa_net_user_email"
                    autoComplete="off"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="user@silapa.go.th"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold font-prompt text-slate-700 mb-1 flex items-center gap-1">
                    <Key className="w-3.5 h-3.5 text-slate-400" />
                    <span>{editingTarget ? 'รหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)' : 'รหัสผ่าน *'}</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="silapa_net_user_new_password"
                      autoComplete="new-password"
                      required={!editingTarget}
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                      placeholder={editingTarget ? '••••••••' : 'อย่างน้อย 6 ตัวอักษร'}
                      className="w-full pl-3.5 pr-9 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Linked Gmail + Phone */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold font-prompt text-indigo-950 mb-1">
                      ผูกบัญชี Gmail (เข้าสู่ระบบด้วย Google)
                    </label>
                    <input
                      type="email"
                      name="silapa_net_user_linked_gmail"
                      autoComplete="off"
                      value={form.linkedGmail}
                      onChange={(e) => setForm((p) => ({ ...p, linkedGmail: e.target.value }))}
                      placeholder="example@gmail.com"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-indigo-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-prompt text-indigo-950 mb-1">
                      เบอร์โทรศัพท์ติดต่อ
                    </label>
                    <input
                      type="tel"
                      name="silapa_net_user_phone"
                      autoComplete="off"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="08x-xxx-xxxx"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-indigo-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                {editingTarget?.requestedGmail && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                    โรงเรียนแจ้งขอผูก Gmail ตอนสมัคร: <strong>{editingTarget.requestedGmail}</strong>
                  </p>
                )}
              </div>

              {/* Scorer Assignment Picker */}
              {form.roles.includes(ROLES.SCORER) && (() => {
                const availableGroups = COMPETITION_GROUPS.filter(
                  (g) =>
                    !claimedAssignments.claimedGroups[g] &&
                    !(claimedAssignments.claimedGroupsBySpecific[g]?.length > 0)
                );
                const allAvailableSelected =
                  availableGroups.length > 0 &&
                  availableGroups.every((g) => form.assignedGroups.includes(g));
                return (
                <div className="p-4 rounded-3xl bg-purple-50/75 border border-purple-200 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-purple-900 font-bold text-xs sm:text-sm font-prompt">
                      <Layers className="w-4 h-4 text-purple-600" />
                      <span>มอบหมายหมวดหมู่ / รายการแข่งขันสำหรับกรอกคะแนน (ระดับเครือข่าย)</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        isScorerQuotaFull && !editingTarget
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-purple-100 text-purple-800 border-purple-200'
                      }`}>
                        โควตาเครือข่าย: {activeNetworkScorers}/{SCORER_QUOTA.network} คน
                      </span>
                      <span className="text-[11px] font-bold text-purple-700 bg-white px-2.5 py-0.5 rounded-full border border-purple-200">
                        เลือกแล้ว {form.assignedGroups.length} หมวด • {form.assignedCompetitions.length} รายการ
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-purple-800/90 font-sarabun leading-relaxed">
                    หมวดหรือรายการที่เป็นสีเทาคือมีเจ้าหน้าที่รับผิดชอบแล้ว (ล็อกป้องกันบันทึกคะแนนซ้ำซ้อน • หากระงับหรือลบบัญชีเดิมระบบจะปลดล็อกคืนให้อัตโนมัติ)
                  </p>

                  {/* Multi-select Group Pills */}
                  <div>
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                      <p className="text-[11px] font-bold text-slate-600 font-prompt">
                        ๑. มอบหมายทั้งหมวดหมู่ / กลุ่มสาระ (ว่าง {availableGroups.length}/{COMPETITION_GROUPS.length} หมวด):
                      </p>
                      <button
                        type="button"
                        disabled={availableGroups.length === 0 && form.assignedGroups.length === 0}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            assignedGroups: allAvailableSelected ? [] : [...availableGroups],
                          }))
                        }
                        className="px-2.5 py-0.5 rounded-full bg-purple-100 hover:bg-purple-200 disabled:opacity-40 disabled:cursor-not-allowed text-purple-800 border border-purple-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                      >
                        {allAvailableSelected ? 'ล้างที่เลือก' : 'เลือกทุกหมวดที่ว่าง'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {COMPETITION_GROUPS.map((g) => {
                        const selected = form.assignedGroups.includes(g);
                        const groupOwner = claimedAssignments.claimedGroups[g];
                        const partialOwners = claimedAssignments.claimedGroupsBySpecific[g] || [];
                        const isLockedByOther = Boolean(groupOwner) || partialOwners.length > 0;
                        const ownerNames = groupOwner
                          ? groupOwner.displayName
                          : [...new Set(partialOwners.map((x) => x.displayName))].join(', ');
                        const isDisabled = isLockedByOther && !selected;

                        return (
                          <button
                            key={g}
                            type="button"
                            disabled={isDisabled}
                            title={
                              isDisabled
                                ? groupOwner
                                  ? `หมวด "${g}" มอบหมายให้ ${ownerNames} แล้ว (ล็อกป้องกันซ้ำซ้อน)`
                                  : `หมวด "${g}" มีรายการเฉพาะที่มอบหมายให้ ${ownerNames} แล้ว กรุณาเลือกรายการที่ยังว่างด้านล่าง`
                                : selected
                                ? `คลิกเพื่อยกเลิกการมอบหมายหมวด "${g}"`
                                : `คลิกเพื่อมอบหมายหมวด "${g}"`
                            }
                            onClick={() => {
                              if (isDisabled) return;
                              toggleGroupAssignment(g);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-prompt border transition-all ${
                              isDisabled
                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                : selected
                                ? isLockedByOther
                                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs cursor-pointer'
                                  : 'bg-purple-600 text-white border-purple-600 shadow-xs cursor-pointer'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300 cursor-pointer'
                            }`}
                          >
                            {isDisabled && <Lock className="w-3 h-3 shrink-0" />}
                            <span>
                              {selected ? '✓ ' : ''}
                              {g}
                            </span>
                            {isDisabled && (
                              <span className="text-[10px] font-normal text-slate-400">
                                ({groupOwner ? ownerNames : 'มีผู้รับผิดชอบบางรายการ'})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Specific Competitions Picker */}
                  <div className="space-y-2 pt-2 border-t border-purple-200/70">
                    <p className="text-[11px] font-bold text-slate-600 font-prompt">
                      ๒. หรือมอบหมายรายการแข่งขันเฉพาะเจาะจง:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={compSearch}
                        onChange={(e) => setCompSearch(e.target.value)}
                        placeholder="ค้นหารหัสหรือชื่อรายการ..."
                        className="px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-xs focus:outline-none focus:border-purple-500"
                      />
                      <select
                        value={compGroupFilter}
                        onChange={(e) => setCompGroupFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-xs focus:outline-none focus:border-purple-500 cursor-pointer"
                      >
                        <option value="ALL">-- กรองตามหมวดหมู่ --</option>
                        {COMPETITION_GROUPS.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>

                    <div className="max-h-44 overflow-y-auto rounded-2xl bg-white border border-purple-200/80 divide-y divide-slate-100 p-1">
                      {filteredPickerCompetitions.map((c) => {
                        const checked = form.assignedCompetitions.includes(c.id);
                        const coveredByGroup = form.assignedGroups.includes(c.group);
                        const compOwner = claimedAssignments.claimedCompetitions[c.id];
                        const lockedByOther = Boolean(compOwner) && !checked;
                        const rowDisabled = coveredByGroup || lockedByOther;
                        return (
                          <label
                            key={c.id}
                            title={
                              lockedByOther
                                ? `รายการนี้มอบหมายให้ ${compOwner.displayName} แล้ว (${compOwner.via === 'group' ? `ตามหมวด ${compOwner.group}` : 'รายการเฉพาะ'})`
                                : undefined
                            }
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                              lockedByOther
                                ? 'bg-slate-50/90 text-slate-400 cursor-not-allowed'
                                : 'hover:bg-purple-50/50 cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked || coveredByGroup}
                              disabled={rowDisabled}
                              onChange={() => {
                                if (rowDisabled) return;
                                toggleCompAssignment(c.id);
                              }}
                              className="w-3.5 h-3.5 rounded text-purple-600 disabled:opacity-50"
                            />
                            <span className="font-mono text-[11px] text-slate-400 shrink-0">
                              {c.code}
                            </span>
                            <span className={`truncate flex-1 ${lockedByOther ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                              {c.name} ({c.level})
                            </span>
                            {coveredByGroup ? (
                              <span className="text-[10px] text-purple-600 font-bold shrink-0">
                                (ตามหมวด)
                              </span>
                            ) : lockedByOther ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold shrink-0">
                                <Lock className="w-2.5 h-2.5 shrink-0" />
                                <span>{compOwner.displayName}</span>
                              </span>
                            ) : null}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
                );
              })()}

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-xs sm:text-sm cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className={`px-6 py-2.5 rounded-full text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    isPureSchoolModal
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700'
                      : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700'
                  }`}
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSavingUser
                      ? 'กำลังบันทึก...'
                      : editingTarget
                      ? 'บันทึกการตั้งค่า'
                      : isPureScorerModal
                      ? 'แต่งตั้งเจ้าหน้าที่คะแนน'
                      : 'สร้างบัญชีแอดมินโรงเรียน'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}
    </div>
  );
};

export default NetworkUsersAndScorers;
