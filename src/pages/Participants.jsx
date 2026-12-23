import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth, ROLES } from '../context/AuthContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import TeamMembersEditor from '../components/TeamMembersEditor';
import IdCardPrintModal from '../components/IdCardPrintModal';
import { getDistrictScheduleStatus, getNetworkScheduleStatus } from '../utils/scheduleUtils';
import {
  normalizeEntryMembers,
  flattenMembersForLegacyFields,
  estimatePayloadKB,
} from '../utils/memberUtils';
import { 
  Users, Search, Filter, Download, Trash2, CheckCircle2, UserPlus, Building2, School,
  Edit3, X, Save, Clock, Lock, Shield, Trophy, RotateCcw, Printer, CreditCard, Camera, Pin, Phone, Layers
} from 'lucide-react';

const Participants = ({ setCurrentPath, currentPath = '' }) => {
  const {
    participants,
    networkRegistrations,
    updateParticipant,
    deleteParticipant,
    updateNetworkRegistration,
    deleteNetworkRegistration,
    competitions,
    systemLocks,
    networkSchedules,
    settings,
  } = useCompetition();
  const { addToast, confirmDialog } = useToast();
  const { user, effectiveRole, isAdmin, isSchoolAdmin, isNetworkAdmin, canManageAll, roleMeta } = useAuth();

  const isPrivilegedAdmin = (roleMeta?.tier ?? 0) >= 3;
  const isNetworkScoped = effectiveRole === ROLES.NETWORK_ADMIN && Boolean(user?.network) && !canManageAll;

  const urlQueryParams = useMemo(() => {
    const qs = currentPath?.includes('?')
      ? currentPath.split('?')[1]
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
    return new URLSearchParams(qs);
  }, [currentPath]);

  const manualStageChoiceRef = useRef(false);
  const [stageView, setStageView] = useState(() => {
    if (isNetworkScoped) return 'network';
    const st = urlQueryParams.get('stage');
    if (st === 'network' || st === 'district') return st;
    return systemLocks?.districtCompetitionOpen ? 'district' : 'network';
  }); // 'district' | 'network'
  const [selectedNetwork, setSelectedNetwork] = useState(() => {
    if (isNetworkScoped && user?.network) return user.network;
    return (urlQueryParams.get('network') || '').trim() || 'ALL';
  });
  const [selectedCompId, setSelectedCompId] = useState(
    () => (urlQueryParams.get('competitionId') || '').trim()
  );

  useEffect(() => {
    setSelectedCompId((urlQueryParams.get('competitionId') || '').trim());
    if (isNetworkScoped) {
      setStageView('network');
      if (user?.network) setSelectedNetwork(user.network);
      return;
    }
    const st = urlQueryParams.get('stage');
    const net = (urlQueryParams.get('network') || '').trim();
    if (st === 'network' || st === 'district') {
      manualStageChoiceRef.current = true;
      setStageView(st);
    } else if (!manualStageChoiceRef.current) {
      setStageView(systemLocks?.districtCompetitionOpen ? 'district' : 'network');
    }
    if (net) {
      setSelectedNetwork(net);
    }
  }, [systemLocks?.districtCompetitionOpen, isNetworkScoped, user?.network, urlQueryParams]);
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [selectedSchool, setSelectedSchool] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const compGroupById = useMemo(
    () => new Map((competitions || []).map((c) => [c.id, c.group || 'อื่นๆ'])),
    [competitions]
  );
  const selectedCompMeta = useMemo(
    () => (selectedCompId ? (competitions || []).find((c) => String(c.id) === selectedCompId) || null : null),
    [selectedCompId, competitions]
  );
  const getRowGroup = (p) => p?.competitionGroup || compGroupById.get(p?.competitionId) || 'อื่นๆ';

  const getRowEditWindow = (row) => {
    if (row?._isNetworkRow) {
      return getNetworkScheduleStatus(networkSchedules, row.network, systemLocks).edit;
    }
    return getDistrictScheduleStatus(systemLocks).edit;
  };

  // Active banner edit window for the current tab + user context
  const activeStageEditWindow = useMemo(() => {
    if (stageView === 'network') {
      return getNetworkScheduleStatus(networkSchedules, user?.network || '', systemLocks).edit;
    }
    return getDistrictScheduleStatus(systemLocks).edit;
  }, [stageView, networkSchedules, user?.network, systemLocks]);

  const isEditClosed = !activeStageEditWindow.isOpen;
  const canBypassActiveBannerLock = isPrivilegedAdmin || (stageView === 'network' && effectiveRole === ROLES.NETWORK_ADMIN);

  // Strict row-level edit permission obeying District & Network timeframes
  // Transferred representatives act as fresh District registrations where schools can edit students & teachers
  const canModifyRow = (row) => {
    if (canManageAll) return true;
    const editWin = getRowEditWindow(row);
    if (effectiveRole === ROLES.NETWORK_ADMIN) {
      if (!user?.network || row.network !== user.network) return false;
      return row._isNetworkRow ? true : row.status === 'approved' && editWin.isOpen;
    }
    if (effectiveRole === ROLES.SCHOOL_ADMIN) {
      const ownsSchool =
        (user?.schoolId && row.schoolId && row.schoolId === user.schoolId) ||
        (!!user?.schoolName && row.schoolName === user.schoolName);
      if (!ownsSchool || !editWin.isOpen) return false;
      return row._isNetworkRow ? true : row.status === 'approved';
    }
    return false;
  };

  const isOwnSchoolRow = (row) =>
    Boolean(
      (user?.schoolId && row?.schoolId && String(row.schoolId).trim() === String(user.schoolId).trim()) ||
      (user?.schoolName && row?.schoolName && String(row.schoolName).trim() === String(user.schoolName).trim())
    );

  const canPrintRowCard = (row) =>
    canManageAll ||
    (effectiveRole === ROLES.NETWORK_ADMIN && Boolean(user?.network) && row.network === user.network) ||
    (effectiveRole === ROLES.SCHOOL_ADMIN && isOwnSchoolRow(row));

  const canDeleteRow = (row) => {
    if (canManageAll) return true;
    if (effectiveRole === ROLES.NETWORK_ADMIN) {
      return row._isNetworkRow && !!user?.network && row.network === user.network;
    }
    if (effectiveRole === ROLES.SCHOOL_ADMIN) {
      return canModifyRow(row) && !row.transferredFromNetwork;
    }
    return false;
  };

  const scopedDistrictParticipants = useMemo(
    () =>
      (participants || []).filter((p) => {
        if (!canManageAll && p.status !== 'approved') return false;
        if (isNetworkScoped && p.network !== user?.network) return false;
        return true;
      }),
    [participants, canManageAll, isNetworkScoped, user?.network]
  );

  const myPendingDistrictCount = useMemo(() => {
    if (canManageAll || !user) return 0;
    return (participants || []).filter((p) => {
      if (p.status !== 'pending') return false;
      if (isNetworkScoped) return p.network === user.network;
      if (effectiveRole === ROLES.SCHOOL_ADMIN) {
        return (
          (user?.schoolId && p.schoolId === user.schoolId) ||
          (Boolean(user?.schoolName) && p.schoolName === user.schoolName)
        );
      }
      return false;
    }).length;
  }, [participants, canManageAll, user, isNetworkScoped, effectiveRole]);

  const scopedNetworkRegistrations = useMemo(
    () => (isNetworkScoped ? networkRegistrations.filter((r) => r.network === user.network) : networkRegistrations),
    [networkRegistrations, isNetworkScoped, user?.network]
  );

  const activeSourceList = useMemo(() => {
    if (stageView === 'network') {
      return scopedNetworkRegistrations.map(r => ({
        ...r,
        phone: r.teacherPhone || r.phone || '',
        _isNetworkRow: true,
      }));
    }
    return scopedDistrictParticipants.map(p => ({ ...p, _isNetworkRow: false }));
  }, [stageView, scopedDistrictParticipants, scopedNetworkRegistrations]);

  // Edit Modal & ID Card Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editStudents, setEditStudents] = useState([]);
  const [editTeachers, setEditTeachers] = useState([]);
  const [idCardEntries, setIdCardEntries] = useState(null);
  const [editForm, setEditForm] = useState({
    competitionName: '',
    competitionId: '',
    schoolName: '',
    network: '',
    status: 'approved'
  });

  useEffect(() => {
    if (effectiveRole === ROLES.SCHOOL_ADMIN && user?.schoolName) {
      setSelectedSchool(user.schoolName);
    }
  }, [effectiveRole, user]);

  const availableNetworks = useMemo(() => {
    const nets = new Set(
      (networkRegistrations || []).map((r) => r.network).filter(Boolean)
    );
    if (selectedNetwork && selectedNetwork !== 'ALL') {
      nets.add(selectedNetwork);
    }
    return [...nets].sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
  }, [networkRegistrations, selectedNetwork]);

  const schools = useMemo(() => ['ALL', ...new Set(activeSourceList.map(p => p.schoolName).filter(Boolean))], [activeSourceList]);

  const availableGroups = useMemo(() => {
    const counts = new Map();
    activeSourceList.forEach((p) => {
      const grp = getRowGroup(p);
      counts.set(grp, (counts.get(grp) || 0) + 1);
    });
    const ordered = [];
    COMPETITION_GROUPS.forEach((g) => {
      if (counts.has(g)) ordered.push({ name: g, count: counts.get(g) });
    });
    counts.forEach((count, grp) => {
      if (!COMPETITION_GROUPS.includes(grp)) ordered.push({ name: grp, count });
    });
    return ordered;
  }, [activeSourceList, compGroupById]);

  const filteredParticipants = useMemo(() => {
    return activeSourceList.filter(p => {
      const textMatch = ((p.studentName || '') + ' ' + (p.teacherName || '') + ' ' + (p.schoolName || '') + ' ' + (p.competitionName || '') + ' ' + getRowGroup(p)).toLowerCase().includes(search.toLowerCase());
      const groupMatch = selectedGroup === 'ALL' || getRowGroup(p) === selectedGroup;
      const schoolMatch = selectedSchool === 'ALL' || p.schoolName === selectedSchool;
      const statusMatch = statusFilter === 'ALL' || p.status === statusFilter;
      const compMatch = !selectedCompId || String(p.competitionId || '') === selectedCompId;
      // Network admin filters by network unless super/district admin; URL/filter dropdown scopes network stage
      const networkMatch = (effectiveRole === ROLES.NETWORK_ADMIN && user?.network && !canManageAll)
        ? (p.network === user.network)
        : (stageView === 'network' && selectedNetwork !== 'ALL' ? p.network === selectedNetwork : true);
      return textMatch && groupMatch && schoolMatch && statusMatch && compMatch && networkMatch;
    });
  }, [activeSourceList, search, selectedGroup, selectedSchool, statusFilter, selectedCompId, effectiveRole, user, canManageAll, compGroupById, stageView, selectedNetwork]);

  const groupedParticipants = useMemo(() => {
    const map = new Map();
    filteredParticipants.forEach((p) => {
      const grp = getRowGroup(p);
      if (!map.has(grp)) map.set(grp, []);
      map.get(grp).push(p);
    });
    const ordered = [];
    COMPETITION_GROUPS.forEach((g) => {
      if (map.has(g)) ordered.push({ group: g, items: map.get(g) });
    });
    map.forEach((items, grp) => {
      if (!COMPETITION_GROUPS.includes(grp)) ordered.push({ group: grp, items });
    });
    return ordered;
  }, [filteredParticipants, compGroupById]);

  const printableParticipants = useMemo(
    () => filteredParticipants.filter(canPrintRowCard),
    [filteredParticipants, canManageAll, effectiveRole, user?.network, user?.schoolId, user?.schoolName]
  );

  const handleExportCSV = () => {
    if (filteredParticipants.length === 0) {
      addToast('ไม่มีข้อมูลสำหรับส่งออก', 'error');
      return;
    }
    const headers = ['ลำดับ', 'รายการแข่งขัน', 'ชื่อนักเรียน', 'โรงเรียน', 'กลุ่มโรงเรียน', 'ครูผู้ฝึกสอน', 'เบอร์โทร', 'สถานะ'];
    const rows = filteredParticipants.map((p, idx) => [
      idx + 1,
      `"${p.competitionName || ''}"`,
      `"${p.studentName || ''}"`,
      `"${p.schoolName || ''}"`,
      `"${p.network || ''}"`,
      `"${p.teacherName || ''}"`,
      `"${p.phone || ''}"`,
      `"${p.status === 'approved' ? 'อนุมัติแล้ว' : 'รอตรวจสอบ'}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `participants-silapa-2026.csv`;
    a.click();
    addToast('ส่งออก CSV เรียบร้อยแล้ว', 'success');
  };

  const [editingIsNetwork, setEditingIsNetwork] = useState(false);

  const handleOpenEdit = (p) => {
    if (!canModifyRow(p)) {
      const editWin = getRowEditWindow(p);
      addToast(
        !editWin.isOpen && !isPrivilegedAdmin
          ? editWin.reason
          : 'คุณสามารถแก้ไขได้เฉพาะรายชื่อในสังกัดของตนเองและในช่วงเวลาที่เปิดอนุญาตเท่านั้น',
        'error'
      );
      return;
    }
    const normalized = normalizeEntryMembers(p, true);
    setEditingId(p.id);
    setEditingIsNetwork(!!p._isNetworkRow);
    setEditStudents(normalized.students);
    setEditTeachers(normalized.teachers);
    setEditForm({
      competitionName: p.competitionName || '',
      competitionId: p.competitionId || '',
      schoolName: p.schoolName || '',
      network: p.network || '',
      status: p.status || 'approved'
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const rowEditWin = editingIsNetwork
      ? getNetworkScheduleStatus(networkSchedules, editForm.network, systemLocks).edit
      : getDistrictScheduleStatus(systemLocks).edit;
    const canBypassThisRow =
      isPrivilegedAdmin || (editingIsNetwork && effectiveRole === ROLES.NETWORK_ADMIN && editForm.network === user?.network);

    if (!rowEditWin.isOpen && !canBypassThisRow) {
      addToast(rowEditWin.reason || 'ระบบปิดการแก้ไข/เปลี่ยนตัวรายชื่อผู้เข้าแข่งขันแล้ว', 'error');
      setIsEditModalOpen(false);
      return;
    }
    const flattened = flattenMembersForLegacyFields(editStudents, editTeachers);
    if (flattened.students.length === 0 || flattened.teachers.length === 0) {
      addToast('กรุณากรอกรายชื่อนักเรียนอย่างน้อย 1 คน และครูผู้ฝึกสอนอย่างน้อย 1 คน', 'error');
      return;
    }
    if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
      addToast('ขนาดไฟล์รูปภาพรวมเกิน 850 KB กรุณาลดจำนวนหรือขนาดรูปถ่าย', 'error');
      return;
    }
    try {
      if (editingIsNetwork) {
        await updateNetworkRegistration(editingId, {
          ...(canManageAll
            ? {
                competitionName: editForm.competitionName,
                schoolName: editForm.schoolName,
                network: editForm.network,
              }
            : {}),
          ...flattened,
          ...(canManageAll || effectiveRole === ROLES.NETWORK_ADMIN ? { status: editForm.status } : {}),
        });
      } else {
        await updateParticipant(editingId, {
          ...(canManageAll ? editForm : {}),
          ...flattened,
        });
      }
      addToast('แก้ไขรายชื่อนักเรียน ครู และรูปถ่ายเรียบร้อยแล้ว', 'success');
      setIsEditModalOpen(false);
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการแก้ไขข้อมูล', 'error');
    }
  };

  const handleDelete = async (p) => {
    if (!canDeleteRow(p)) {
      addToast('คุณสามารถลบได้เฉพาะรายชื่อในสังกัดของตนเองและในช่วงเวลาที่เปิดอนุญาตเท่านั้น (ตัวแทนที่โอนจากเครือข่ายไม่สามารถลบได้ แต่แก้ไขรายชื่อได้)', 'error');
      return;
    }
    const ok = await confirmDialog({
      title: 'ลบรายชื่อผู้เข้าแข่งขัน',
      message: `คุณต้องการลบรายชื่อผู้เข้าแข่งขัน "${p.studentName || ''}" ใช่หรือไม่?`,
      confirmText: 'ลบรายชื่อ',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      if (p._isNetworkRow) {
        await deleteNetworkRegistration(p.id);
      } else {
        await deleteParticipant(p.id);
      }
      addToast('ลบรายการเรียบร้อยแล้ว', 'info');
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการลบรายการ', 'error');
    }
  };

  return (
    <div className="space-y-5 py-2">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
            <Users className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Registered Competitors</span>
              {canManageAll && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-bold border border-blue-200">
                  สิทธิ์แอดมิน: เพิ่ม/ลบ/แก้ไขได้ทุกโรงเรียน
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">รายชื่อผู้เข้าแข่งขันทั้งหมด</h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              ตรวจสอบข้อมูลและสถิติการส่งผู้เข้าแข่งขันของแต่ละโรงเรียน ({filteredParticipants.length} รายชื่อ)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* P13: Hide ID Card Print & CSV Export from unauthenticated guests */}
          {isAdmin && printableParticipants.length > 0 && (
            <button
              type="button"
              onClick={() => setIdCardEntries(printableParticipants)}
              className="px-4 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm sm:text-base font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>พิมพ์บัตรประจำตัว ({printableParticipants.length})</span>
            </button>
          )}

          {Boolean(user) && (
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm sm:text-base font-semibold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-blue-600" />
              <span>ส่งออก CSV</span>
            </button>
          )}

          {isAdmin ? (
            <button
              onClick={() => setCurrentPath('/register')}
              className="px-5 py-2.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 font-bold text-sm sm:text-base shadow-md flex items-center gap-2 cursor-pointer transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>เพิ่มผู้แข่งขัน</span>
            </button>
          ) : (
            <button
              onClick={() => setCurrentPath('/login')}
              className="px-4.5 py-2.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition-all shadow-xs"
              title="เข้าสู่ระบบด้วยบัญชีแอดมินโรงเรียนเพื่อเพิ่มผู้แข่งขัน"
            >
              <Lock className="w-4 h-4 text-blue-600" />
              <span>เข้าสู่ระบบเพื่อเพิ่มผู้แข่งขัน</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Filter Indicator Banner */}
      {effectiveRole === ROLES.SCHOOL_ADMIN && user?.schoolName && !canManageAll && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm font-sarabun">
          <div className="flex items-start sm:items-center gap-2 flex-wrap">
            <School className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              เข้าสู่ระบบในนาม <strong>{user.schoolName}</strong>
              {user.network && (
                <span className="ml-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold font-prompt">
                  <Building2 className="w-3 h-3 shrink-0" />
                  <span>สังกัดเครือข่าย: {user.network}</span>
                </span>
              )}{' '}
              —{' '}
              {stageView === 'district'
                ? 'รายการตัวแทนระดับเขตของโรงเรียนคุณ (ทั้งที่โอนจากเครือข่ายและสมัครตรง) สามารถกดปุ่ม "แก้ไข นร./ครู" เพื่อเปลี่ยนรายชื่อนักเรียน ครู และรูปถ่ายได้เหมือนการสมัครใหม่'
                : 'แสดงผู้เข้าแข่งขันระดับกลุ่มเครือข่ายของโรงเรียนท่าน'}
            </span>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setCurrentPath('/school-dashboard')}
              className="text-xs text-emerald-700 hover:underline font-bold font-prompt cursor-pointer"
            >
              ← แดชบอร์ด รร.
            </button>
            <button
              type="button"
              onClick={() => setSelectedSchool('ALL')}
              className="text-xs text-blue-600 underline font-bold cursor-pointer"
            >
              ดูทั้งหมด
            </button>
          </div>
        </div>
      )}

      {/* Active Edit Timeframe Banner */}
      {stageView === 'district' && myPendingDistrictCount > 0 && !canManageAll && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2.5 text-xs sm:text-sm font-sarabun">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            มีรายชื่อตัวแทนจากเครือข่าย/สมัครตรงจำนวน <strong>{myPendingDistrictCount}</strong> รายการ ที่อยู่ระหว่างรอแอดมินเขตพื้นที่ตรวจสอบและกดอนุมัติ (เมื่อเขตพื้นที่อนุมัติแล้ว โรงเรียนจึงจะสามารถเข้าถึง แก้ไข และพิมพ์บัตรประจำตัวระดับเขตได้)
          </span>
        </div>
      )}
      <div className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm font-sarabun shadow-xs ${
        isEditClosed
          ? 'bg-amber-50 border-amber-300 text-amber-900'
          : 'bg-blue-50/70 border-blue-200 text-blue-900'
      }`}>
        <div className="flex items-start sm:items-center gap-2.5">
          {isEditClosed ? (
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
          ) : (
            <Clock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
          )}
          <div>
            <p className="font-bold font-prompt">
              {stageView === 'network'
                ? `กรอบเวลาแก้ไขรายชื่อนักเรียนและครู (ระดับกลุ่มเครือข่าย${user?.network ? ` ${user.network}` : ''}): ${activeStageEditWindow.statusLabel}`
                : `กรอบเวลาแก้ไขรายชื่อนักเรียนและครู (ระดับเขตพื้นที่): ${activeStageEditWindow.statusLabel}`}
            </p>
            <p className="text-xs opacity-85 mt-0.5">
              {isEditClosed
                ? (canBypassActiveBannerLock
                    ? `${activeStageEditWindow.reason} • สิทธิ์ ${roleMeta?.labelShort} สามารถแก้ไขกรณีพิเศษได้`
                    : activeStageEditWindow.reason)
                : `ช่วงเวลาที่เปิดให้แก้ไข: ${activeStageEditWindow.rangeText}`}
            </p>
          </div>
        </div>
        {isEditClosed && isAdmin ? (
          <button
            type="button"
            onClick={() => setCurrentPath('/petitions')}
            className="px-4 py-1.5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold font-prompt shadow-xs shrink-0 self-start sm:self-auto cursor-pointer transition-colors"
          >
            ยื่นคำร้องแก้ไข / เปลี่ยนตัว →
          </button>
        ) : activeStageEditWindow.rangeText && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-slate-200 text-xs font-bold font-mono text-slate-800 shrink-0 self-start sm:self-auto">
            <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            <span>{activeStageEditWindow.rangeText}</span>
          </span>
        )}
      </div>

      {effectiveRole === ROLES.NETWORK_ADMIN && user?.network && !canManageAll && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 text-xs sm:text-sm font-sarabun">
          <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            เข้าสู่ระบบในนาม <strong>{user.network}</strong> (แสดงเฉพาะผู้เข้าแข่งขันในสังกัดกลุ่มเครือข่ายของท่าน)
          </span>
        </div>
      )}

      {/* Unified Stage Switcher, Filter & Search Toolbar */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-200/80 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="bg-slate-100/90 p-1 rounded-2xl inline-flex items-center gap-1 self-start sm:self-auto">
            {!isNetworkScoped && (
              <button
                type="button"
                onClick={() => { manualStageChoiceRef.current = true; setStageView('district'); }}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                  stageView === 'district'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>ตัวแทนระดับเขต ({scopedDistrictParticipants.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => { manualStageChoiceRef.current = true; setStageView('network'); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                stageView === 'network'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>ผู้สมัครระดับเครือข่าย ({scopedNetworkRegistrations.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
            {selectedCompId && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold font-prompt max-w-[300px]">
                <Trophy className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  รายการ: {selectedCompMeta ? `${selectedCompMeta.code} ${selectedCompMeta.name}` : selectedCompId}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCompId('')}
                  className="hover:text-rose-600 cursor-pointer shrink-0"
                  title="แสดงทุกรายการ"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {stageView === 'network' && selectedNetwork !== 'ALL' && !isNetworkScoped && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-prompt">
                <Building2 className="w-3 h-3 shrink-0" />
                <span>เครือข่าย: {selectedNetwork}</span>
                <button
                  type="button"
                  onClick={() => setSelectedNetwork('ALL')}
                  className="hover:text-rose-600 cursor-pointer"
                  title="ดูทุกเครือข่าย"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <span className="text-xs text-slate-500 font-sarabun">
              แสดง <strong className="text-slate-800">{filteredParticipants.length}</strong> รายชื่อ
            </span>
            {(search || selectedGroup !== 'ALL' || selectedSchool !== 'ALL' || statusFilter !== 'ALL' || Boolean(selectedCompId) || (!isNetworkScoped && stageView === 'network' && selectedNetwork !== 'ALL')) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedGroup('ALL');
                  setSelectedSchool('ALL');
                  setStatusFilter('ALL');
                  setSelectedCompId('');
                  if (!isNetworkScoped) setSelectedNetwork('ALL');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>
        </div>

        <div className={`grid grid-cols-1 sm:grid-cols-2 ${stageView === 'network' && !isNetworkScoped ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-2.5 pt-2 border-t border-slate-100`}>
          {stageView === 'network' && !isNetworkScoped && (
            <div className="relative">
              <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600" />
              <select
                value={selectedNetwork}
                onChange={(e) => setSelectedNetwork(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-emerald-50/50 border border-emerald-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer font-sarabun"
              >
                <option value="ALL">-- ทุกกลุ่มเครือข่าย ({availableNetworks.length}) --</option>
                {availableNetworks.map((net) => (
                  <option key={net} value={net}>{net}</option>
                ))}
              </select>
            </div>
          )}
          <div className="relative">
            <Search className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหานักเรียน, ครู, โรงเรียน, รายการ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <div className="relative">
            <Layers className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
            >
              <option value="ALL">-- ทุกหมวดหมู่ ({activeSourceList.length} รายการ) --</option>
              {availableGroups.map((g) => (
                <option key={g.name} value={g.name}>{g.name} ({g.count})</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <School className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
            >
              <option value="ALL">-- ทุกโรงเรียน ({schools.length - 1} แห่ง) --</option>
              {schools.filter(s => s !== 'ALL').map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
            >
              <option value="ALL">-- ทุกสถานะ --</option>
              <option value="approved">อนุมัติแล้ว</option>
              <option value="pending">รอตรวจสอบ</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs sm:text-[13px]">
            <thead className="bg-blue-50/80 text-slate-700 font-semibold border-b border-blue-100 text-xs">
              <tr>
                <th className="px-3 py-2.5 w-10 text-center whitespace-nowrap">#</th>
                <th className="px-3 py-2.5 min-w-[230px] max-w-[320px] whitespace-nowrap">รายการแข่งขัน</th>
                <th className="px-3 py-2.5 min-w-[180px] whitespace-nowrap">ผู้เข้าแข่งขัน (นักเรียน)</th>
                <th className="px-3 py-2.5 min-w-[160px] whitespace-nowrap">โรงเรียน / เครือข่าย</th>
                <th className="px-3 py-2.5 min-w-[130px] whitespace-nowrap">ครูผู้ฝึกสอน</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap">สถานะ</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap">จัดการ / พิมพ์บัตร</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sarabun text-slate-700">
              {filteredParticipants.length > 0 ? (
                groupedParticipants.map(({ group, items }) => (
                  <React.Fragment key={group}>
                    <tr className="bg-blue-50/75 border-y border-blue-100">
                      <td colSpan={7} className="px-3.5 py-2">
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
                    {items.map((p, idx) => {
                  const members = normalizeEntryMembers(p, false);
                  const photoCount = members.students.filter(s => s.photo).length + members.teachers.filter(t => t.photo).length;
                  const totalMembers = members.students.length + members.teachers.length;
                  const previewPhotos = [...members.students, ...members.teachers].filter(m => m.photo).slice(0, 3);
                  return (
                  <tr key={p.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-3 py-2.5 text-center align-middle font-mono text-slate-400 font-medium whitespace-nowrap">{idx + 1}</td>
                    <td className="px-3 py-2.5 align-middle font-normal text-slate-700 leading-snug min-w-[230px] max-w-[320px]">
                      <span className="block">{p.competitionName}</span>
                      {!p._isNetworkRow && p.transferredFromNetwork && (
                        <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-medium whitespace-nowrap">
                          <Trophy className="w-3 h-3 shrink-0" />
                          <span>ตัวแทนโอนจากเครือข่าย {p.transferredFromNetwork}</span>
                        </span>
                      )}
                      {!p._isNetworkRow && !p.transferredFromNetwork && p.registrationSource === 'direct_open_district' && (
                        <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10.5px] font-medium whitespace-nowrap">
                          <Pin className="w-3 h-3 shrink-0" />
                          <span>สมัครตรงระดับเขต</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 align-middle min-w-[180px]">
                      <span className="font-medium text-blue-700 block">{p.studentName}</span>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10.5px] font-medium whitespace-nowrap">
                          นักเรียน {members.students.length} คน • ครู {members.teachers.length} คน
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border whitespace-nowrap ${
                          photoCount > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'
                        }`}>
                          <Camera className="w-3 h-3 shrink-0" /> รูป {photoCount}/{totalMembers}
                        </span>
                        {previewPhotos.length > 0 && (
                          <span className="inline-flex items-center -space-x-1.5">
                            {previewPhotos.map((m, i) => (
                              <img
                                key={i}
                                src={m.photo}
                                alt=""
                                className="w-4.5 h-4.5 rounded-full object-cover border border-white shadow-2xs"
                              />
                            ))}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 align-middle min-w-[160px]">
                      <span className="text-slate-700 font-normal block">{p.schoolName}</span>
                      <span className="text-[11px] text-slate-500 font-normal">{p.network}</span>
                    </td>
                    <td className="px-3 py-2.5 align-middle min-w-[130px]">
                      <span className="block text-slate-700 font-normal">{p.teacherName}</span>
                      {p.phone && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono whitespace-nowrap">
                          <Phone className="w-3 h-3 shrink-0 text-slate-400" />
                          <span>{p.phone}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 align-middle text-center whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                        p.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {p.status === 'approved' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                            <span>อนุมัติแล้ว</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3 shrink-0 text-amber-600" />
                            <span>รอตรวจสอบ</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 align-middle text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1 flex-nowrap">
                        {isAdmin && canPrintRowCard(p) && (p._isNetworkRow || canManageAll || p.status === 'approved') && (
                          <button
                            type="button"
                            onClick={() => setIdCardEntries([p])}
                            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200 shrink-0 cursor-pointer transition-colors"
                            title="พิมพ์บัตรประจำตัวนักเรียนและครู"
                          >
                            <Printer className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        )}

                        {isAdmin && (
                          canModifyRow(p) ? (
                            <>
                              <button
                                onClick={() => handleOpenEdit(p)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                title="แก้ไขรายชื่อนักเรียน ครู และรูปถ่าย"
                              >
                                <Edit3 className="w-3 h-3 shrink-0" />
                                <span>แก้ไข นร./ครู</span>
                              </button>
                              {canDeleteRow(p) && (
                                <button
                                  onClick={() => handleDelete(p)}
                                  className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 shrink-0 cursor-pointer transition-colors"
                                  title="ลบ"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                </button>
                              )}
                            </>
                          ) : !getRowEditWindow(p).isOpen ? (
                            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 shrink-0" title={getRowEditWindow(p).reason || 'ปิดการแก้ไขรายชื่อตามกรอบเวลาแล้ว'}>
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                            </span>
                          ) : null
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
                  </React.Fragment>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400 text-sm sm:text-base font-sarabun">
                    ไม่พบรายชื่อผู้เข้าแข่งขันตรงตามคำค้นหา
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Participant & Photos Modal */}
      {isEditModalOpen && (() => {
        const comp = competitions.find(c => c.id === editForm.competitionId);
        const maxSt = Math.max(comp?.maxParticipantsPerSchool || 1, editStudents.length);
        const maxTc = Math.max(comp?.maxTeachersPerSchool || 1, editTeachers.length);
        return (
        <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-2xl w-full shadow-2xl border border-slate-100 space-y-4 my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Edit3 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold font-prompt text-slate-800">แก้ไขข้อมูลผู้เข้าแข่งขันและรูปถ่าย</h3>
                  <p className="text-xs text-slate-500 font-sarabun">อัปเดตรายชื่อนักเรียน ครู และรูปถ่ายสำหรับพิมพ์บัตรประจำตัว</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 font-sarabun text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รายการแข่งขัน</label>
                <input
                  type="text"
                  value={editForm.competitionName}
                  disabled={!canManageAll}
                  onChange={e => setEditForm({ ...editForm, competitionName: e.target.value })}
                  className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:border-blue-500 ${
                    !canManageAll ? 'bg-slate-100 border-slate-200 text-slate-600 font-semibold cursor-not-allowed' : 'bg-slate-50 border-slate-200'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">โรงเรียน</label>
                  <input
                    type="text"
                    value={editForm.schoolName}
                    disabled={!canManageAll}
                    onChange={e => setEditForm({ ...editForm, schoolName: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:border-blue-500 ${
                      !canManageAll ? 'bg-slate-100 border-slate-200 text-slate-600 font-semibold cursor-not-allowed' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">กลุ่มเครือข่าย</label>
                  <input
                    type="text"
                    value={editForm.network}
                    disabled={!canManageAll}
                    onChange={e => setEditForm({ ...editForm, network: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:border-blue-500 ${
                      !canManageAll ? 'bg-slate-100 border-slate-200 text-slate-600 font-semibold cursor-not-allowed' : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สถานะการสมัคร</label>
                  <select
                    value={editForm.status}
                    disabled={!canManageAll}
                    onChange={e => setEditForm({ ...editForm, status: e.target.value })}
                    className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:border-blue-500 ${
                      !canManageAll ? 'bg-slate-100 border-slate-200 text-slate-600 font-semibold cursor-not-allowed' : 'bg-slate-50 border-slate-200 cursor-pointer'
                    }`}
                  >
                    <option value="approved">อนุมัติแล้ว</option>
                    <option value="pending">รอตรวจสอบ</option>
                  </select>
                </div>
              </div>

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

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>บันทึกการแก้ไข</span>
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
        stageLabel={stageView === 'network' ? 'ระดับกลุ่มเครือข่าย' : 'ระดับเขตพื้นที่การศึกษา'}
        settings={settings}
        competitions={competitions}
      />

    </div>
  );
};

export default Participants;
