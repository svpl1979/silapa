import React, { useState, useMemo, useEffect } from 'react';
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
import {
  groupUsersByRole,
  sortUsersForDisplay,
  buildSchoolAdminStatusMap,
} from '../utils/userGroupUtils';
import {
  generateReadablePassword,
  buildUniqueNetworkLoginId,
  buildNetworkCoverageRows,
  extractVaultPasswordMap,
} from '../utils/networkAdminCredsUtils';
import {
  getAdminCredentialsVault,
  saveAdminCredentialEntries,
  deleteAdminCredentialEntry,
} from '../firebase/firestore';
import NetworkCredsPrintModal from '../components/NetworkCredsPrintModal';
import {
  Search, Shield, ShieldCheck, Building2, School,
  ChevronDown, UserCog, Lock, CheckCircle2, AlertCircle, Filter,
  Plus, Edit3, Trash2, Ban, UserCheck, X, Save, Eye, EyeOff, Key, RotateCcw, ClipboardCheck,
  Layers, Globe, LayoutList, Printer, KeyRound, Sparkles, Copy, Check, Loader2, AlertTriangle
} from 'lucide-react';
import RoleIcon from '../components/RoleIcon';

const ROLE_ORDER = [ROLES.SUPER_ADMIN, ROLES.DISTRICT_ADMIN, ROLES.NETWORK_ADMIN, ROLES.SCHOOL_ADMIN, ROLES.SCORER];

const RoleBadge = ({ role }) => {
  const meta = ROLE_META[role];
  if (!meta) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold ${meta.colorBg} ${meta.colorText} ${meta.colorBorder} border shadow-xs`}>
      <RoleIcon role={role} className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
};

const StatusBadge = ({ status }) => {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>ใช้งาน</span>
      </span>
    );
  }
  if (status === 'suspended') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold bg-slate-100 text-slate-700 border border-slate-300">
        <Ban className="w-3.5 h-3.5" />
        <span>ระงับชั่วคราว</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold bg-red-50 text-red-700 border border-red-200">
        <X className="w-3.5 h-3.5" />
        <span>ปฏิเสธ</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-bold bg-amber-50 text-amber-700 border border-amber-200">
      <AlertCircle className="w-3.5 h-3.5" />
      <span>รออนุมัติ</span>
    </span>
  );
};

const UserManagement = ({ setCurrentPath }) => {
  const {
    user, can, allUsers,
    approveUser, rejectUser,
    createUser, updateUser, deleteUser
  } = useAuth();
  const { schools, networkGroups, enabledCompetitions, settings } = useCompetition();
  const { addToast, confirmDialog } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeRoleTab, setActiveRoleTab] = useState(ROLES.SUPER_ADMIN);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterNetwork, setFilterNetwork] = useState('all');

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isDistrictScorerModal, setIsDistrictScorerModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState('');
  const isActorSuperAdmin = useMemo(
    () => getUserRoles(user).includes(ROLES.SUPER_ADMIN),
    [user]
  );

  const activeDistrictScorers = useMemo(
    () => countActiveScorers(allUsers, { stage: 'district' }),
    [allUsers]
  );
  const isDistrictScorerFull = activeDistrictScorers >= SCORER_QUOTA.district;

  const [formData, setFormData] = useState({
    roles: [ROLES.NETWORK_ADMIN],
    displayName: '',
    loginId: '',
    email: '',
    linkedGmail: '',
    phone: '',
    password: '',
    network: '',
    schoolId: '',
    schoolName: '',
    assignedStage: 'network',
    assignedGroups: [],
    assignedCompetitions: [],
    allowNetworkOverride: false,
    overrideNetworks: [],
    status: 'active',
  });

  const networks = useMemo(() => {
    const fromUsers = allUsers.filter(u => u.network).map(u => u.network);
    const combined = [...new Set([...(networkGroups || []), ...fromUsers])];
    return combined.sort((a, b) => (parseInt(a, 10) || 999) - (parseInt(b, 10) || 999));
  }, [allUsers, networkGroups]);

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      s =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.id || '').toLowerCase().includes(q) ||
        (s.code || '').toLowerCase().includes(q) ||
        (s.network || '').toLowerCase().includes(q)
    );
  }, [schools, schoolSearch]);

  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allUsers.filter(u => {
      const matchSearch =
        !q ||
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.linkedGmail || '').toLowerCase().includes(q) ||
        (u.requestedGmail || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.loginId || '').toLowerCase().includes(q) ||
        (u.schoolName || '').toLowerCase().includes(q) ||
        (u.schoolId || '').toLowerCase().includes(q) ||
        (u.network || '').toLowerCase().includes(q);
      const matchStatus = filterStatus === 'all' || u.status === filterStatus;
      const matchNet = filterNetwork === 'all' || u.network === filterNetwork;
      return matchSearch && matchStatus && matchNet;
    });
  }, [allUsers, searchQuery, filterStatus, filterNetwork]);

  const { tabCounts, tabPendingCounts } = useMemo(() => {
    const counts = { all: baseFiltered.length };
    const pendings = { all: 0 };
    ROLE_ORDER.forEach((r) => {
      counts[r] = 0;
      pendings[r] = 0;
    });
    baseFiltered.forEach((u) => {
      const roles = getUserRoles(u);
      const isPending = u.status === 'pending';
      if (isPending) pendings.all += 1;
      ROLE_ORDER.forEach((r) => {
        if (roles.includes(r)) {
          counts[r] += 1;
          if (isPending) pendings[r] += 1;
        }
      });
    });
    return { tabCounts: counts, tabPendingCounts: pendings };
  }, [baseFiltered]);

  const filtered = useMemo(() => {
    if (activeRoleTab === 'all') return sortUsersForDisplay(baseFiltered);
    return baseFiltered.filter((u) => getUserRoles(u).includes(activeRoleTab));
  }, [baseFiltered, activeRoleTab]);

  const activeGroupData = useMemo(() => {
    if (activeRoleTab === 'all') return null;
    const sections = groupUsersByRole(filtered, {
      filterRole: activeRoleTab,
      includeEmpty: true,
      getRolesFn: getUserRoles,
    });
    return sections[0] || null;
  }, [filtered, activeRoleTab]);

  // Network Admin 18-network coverage & protected Firestore credentials vault (District/Super Admin only)
  const [generatedPasswords, setGeneratedPasswords] = useState({});
  const [vaultLoading, setVaultLoading] = useState(false);
  const [coverageFilter, setCoverageFilter] = useState('all'); // 'all' | 'has_admin' | 'missing'
  const [generatingNetwork, setGeneratingNetwork] = useState('');
  const [batchGenProgress, setBatchGenProgress] = useState(null);
  const [isCredsPrintModalOpen, setIsCredsPrintModalOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState('');

  const canAccessCredsVault = can('user_management');

  useEffect(() => {
    if (!canAccessCredsVault || !user?.uid) return;
    let active = true;
    setVaultLoading(true);
    getAdminCredentialsVault()
      .then((items) => {
        if (!active) return;
        const map = extractVaultPasswordMap(items);
        if (Object.keys(map).length > 0) {
          setGeneratedPasswords((prev) => ({ ...map, ...prev }));
        }
      })
      .finally(() => {
        if (active) setVaultLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canAccessCredsVault, user?.uid]);

  const networkCoverageRows = useMemo(
    () =>
      buildNetworkCoverageRows({
        networkGroups: networks,
        schools,
        allUsers,
        getRolesFn: getUserRoles,
      }),
    [networks, schools, allUsers]
  );

  const schoolAdminStatusMap = useMemo(
    () =>
      buildSchoolAdminStatusMap({
        schools,
        users: allUsers,
        getRolesFn: getUserRoles,
      }),
    [schools, allUsers]
  );

  const networkCoverageStats = useMemo(() => {
    const total = networkCoverageRows.length;
    const withAdmin = networkCoverageRows.filter((r) => r.hasAdmin).length;
    const missing = total - withAdmin;
    let generatedCount = 0;
    let unsavedAdminCount = 0;
    networkCoverageRows.forEach((r) => {
      r.admins.forEach((a) => {
        if (generatedPasswords[a.uid]) generatedCount += 1;
        else unsavedAdminCount += 1;
      });
    });
    return { total, withAdmin, missing, generatedCount, unsavedAdminCount };
  }, [networkCoverageRows, generatedPasswords]);

  const filteredCoverageRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return networkCoverageRows.filter((row) => {
      if (filterNetwork !== 'all' && row.netName !== filterNetwork) return false;
      if (coverageFilter === 'has_admin' && !row.hasAdmin) return false;
      if (coverageFilter === 'missing' && row.hasAdmin) return false;
      if (filterStatus !== 'all') {
        if (!row.admins.some((a) => a.status === filterStatus)) return false;
      }
      if (q) {
        const hitNet =
          row.netName.toLowerCase().includes(q) ||
          row.displayName.toLowerCase().includes(q);
        const hitAdmin = row.admins.some(
          (a) =>
            (a.displayName || '').toLowerCase().includes(q) ||
            (a.loginId || '').toLowerCase().includes(q) ||
            (a.email || '').toLowerCase().includes(q) ||
            (a.linkedGmail || '').toLowerCase().includes(q) ||
            (a.phone || '').toLowerCase().includes(q)
        );
        if (!hitNet && !hitAdmin) return false;
      }
      return true;
    });
  }, [networkCoverageRows, filterNetwork, coverageFilter, filterStatus, searchQuery]);

  const openCreateModal = (defaultRole = ROLES.NETWORK_ADMIN, defaultStage = 'network', prefill = null) => {
    const isDistrictScorer = defaultRole === ROLES.SCORER && defaultStage === 'district';
    setEditingUser(null);
    setIsDistrictScorerModal(isDistrictScorer);
    setShowPassword(Boolean(prefill?.password));
    setSchoolSearch('');
    setFormData({
      roles: [defaultRole],
      displayName: prefill?.displayName || '',
      loginId: prefill?.loginId || '',
      email: prefill?.email || '',
      linkedGmail: '',
      phone: '',
      password: prefill?.password || '',
      network: prefill?.network || (isDistrictScorer ? '' : (networks[0] || '')),
      schoolId: '',
      schoolName: '',
      assignedStage: defaultRole === ROLES.SCORER ? defaultStage : 'network',
      assignedGroups: [],
      assignedCompetitions: [],
      allowNetworkOverride: false,
      overrideNetworks: [],
      status: 'active',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (target) => {
    setEditingUser(target);
    setIsDistrictScorerModal(false);
    setShowPassword(false);
    setSchoolSearch('');
    const targetRoles = getUserRoles(target);
    setFormData({
      roles: targetRoles.length > 0 ? targetRoles : [ROLES.SCHOOL_ADMIN],
      displayName: target.displayName || '',
      loginId: target.loginId || target.email || '',
      email: target.email || '',
      linkedGmail: target.linkedGmail || target.requestedGmail || '',
      phone: target.phone || '',
      password: '',
      network: target.network || '',
      schoolId: target.schoolId || target.code || '',
      schoolName: target.schoolName || '',
      assignedStage: target.assignedStage || 'network',
      assignedGroups: Array.isArray(target.assignedGroups) ? target.assignedGroups : [],
      assignedCompetitions: Array.isArray(target.assignedCompetitions) ? target.assignedCompetitions : [],
      allowNetworkOverride: Boolean(target.allowNetworkOverride),
      overrideNetworks: Array.isArray(target.overrideNetworks) ? target.overrideNetworks : [],
      status: target.status || 'active',
    });
    setIsModalOpen(true);
  };

  const toggleFormRole = (roleKey) => {
    if (editingUser && editingUser.uid === user?.uid && roleKey === ROLES.SUPER_ADMIN) {
      return;
    }
    setFormData(prev => {
      const exists = prev.roles.includes(roleKey);
      if (exists && prev.roles.length === 1) {
        addToast('ต้องมีอย่างน้อย 1 บทบาท', 'warning');
        return prev;
      }
      return {
        ...prev,
        roles: exists ? prev.roles.filter(r => r !== roleKey) : [...prev.roles, roleKey],
      };
    });
  };

  const handleSelectSchool = (selectedSchoolId) => {
    const matched = schools.find(s => s.id === selectedSchoolId || s.code === selectedSchoolId);
    if (!matched) {
      setFormData(prev => ({ ...prev, schoolId: selectedSchoolId }));
      return;
    }
    setFormData(prev => ({
      ...prev,
      schoolId: matched.id,
      schoolName: matched.name,
      network: matched.network || prev.network,
      loginId: prev.loginId || matched.id,
      email: prev.email || matched.adminEmail || `${matched.id}@silapa.go.th`,
      displayName: prev.displayName || `แอดมิน ${matched.name}`,
    }));
  };

  const [isSavingUser, setIsSavingUser] = useState(false);

  const handleSubmitModal = async (e) => {
    e.preventDefault();
    if (isSavingUser) return;
    const hasSchool = formData.roles.includes(ROLES.SCHOOL_ADMIN);
    const hasNetwork = formData.roles.includes(ROLES.NETWORK_ADMIN);
    const hasScorer = formData.roles.includes(ROLES.SCORER);
    const needNet = hasSchool || hasNetwork || (hasScorer && formData.assignedStage !== 'district');

    if ((hasNetwork || (hasScorer && formData.assignedStage !== 'district')) && !formData.network) {
      addToast('กรุณาเลือกกลุ่มเครือข่าย', 'error');
      return;
    }

    if (editingUser) {
      const payload = {
        displayName: formData.displayName,
        loginId: formData.loginId,
        email: formData.email,
        linkedGmail: formData.linkedGmail,
        phone: formData.phone,
        roles: formData.roles,
        status: formData.status,
        network: needNet ? formData.network : '',
        schoolId: hasSchool ? formData.schoolId : '',
        schoolName: hasSchool ? formData.schoolName : '',
        assignedStage: hasScorer ? formData.assignedStage : '',
        assignedGroups: hasScorer ? formData.assignedGroups : [],
        assignedCompetitions: hasScorer ? formData.assignedCompetitions : [],
        allowNetworkOverride:
          isActorSuperAdmin &&
          formData.roles.includes(ROLES.DISTRICT_ADMIN) &&
          !formData.roles.includes(ROLES.SUPER_ADMIN)
            ? Boolean(formData.allowNetworkOverride)
            : false,
        overrideNetworks:
          isActorSuperAdmin &&
          formData.roles.includes(ROLES.DISTRICT_ADMIN) &&
          !formData.roles.includes(ROLES.SUPER_ADMIN) &&
          formData.allowNetworkOverride
            ? formData.overrideNetworks
            : [],
      };
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }
      setIsSavingUser(true);
      try {
        const res = await updateUser(editingUser.uid, payload, { competitions: enabledCompetitions });
        if (!res.success) {
          addToast(res.message || 'ไม่สามารถบันทึกการแก้ไขได้', 'error');
          return;
        }
        if (formData.password.trim()) {
          const nextPw = formData.password.trim();
          setGeneratedPasswords((prev) => ({ ...prev, [editingUser.uid]: nextPw }));
          if (formData.roles.includes(ROLES.NETWORK_ADMIN)) {
            saveAdminCredentialEntries({
              [editingUser.uid]: {
                password: nextPw,
                loginId: formData.loginId,
                network: needNet ? formData.network : '',
                displayName: formData.displayName,
                updatedAt: new Date().toISOString(),
              },
            }).catch((err) => console.warn('Vault save warning:', err?.code || err));
          }
        }
        addToast(`บันทึกข้อมูลบัญชี "${formData.displayName}" เรียบร้อยแล้ว`, 'success');
        setIsModalOpen(false);
      } finally {
        setIsSavingUser(false);
      }
    } else {
      if (!formData.password.trim()) {
        addToast('กรุณากำหนดรหัสผ่านสำหรับบัญชีใหม่', 'error');
        return;
      }
      setIsSavingUser(true);
      try {
        const createdPw = formData.password.trim();
        const res = await createUser(
          {
            ...formData,
            network: needNet ? formData.network : '',
            assignedStage: hasScorer ? formData.assignedStage : '',
            password: createdPw,
          },
          { competitions: enabledCompetitions }
        );
        if (!res.success) {
          addToast(res.message || 'ไม่สามารถสร้างบัญชีผู้ใช้ได้', 'error');
          return;
        }
        if (res.user?.uid) {
          setGeneratedPasswords((prev) => ({ ...prev, [res.user.uid]: createdPw }));
          if (hasNetwork) {
            saveAdminCredentialEntries({
              [res.user.uid]: {
                password: createdPw,
                loginId: res.user.loginId || formData.loginId,
                network: res.user.network || formData.network,
                displayName: res.user.displayName || formData.displayName,
                updatedAt: new Date().toISOString(),
              },
            }).catch((err) => console.warn('Vault save warning:', err?.code || err));
          }
        }
        addToast(`เพิ่มบัญชี "${formData.displayName}" สำเร็จ (บันทึก Firestore แล้ว)`, 'success');
        setIsModalOpen(false);
      } finally {
        setIsSavingUser(false);
      }
    }
  };

  const handleGenerateSingleNetworkAdmin = async (row) => {
    if (!row || generatingNetwork || batchGenProgress) return;
    setGeneratingNetwork(row.netName);
    try {
      const existingIds = allUsers.flatMap((u) => [u.loginId, u.email].filter(Boolean));
      const loginId = buildUniqueNetworkLoginId(row.netName, existingIds);
      const password = generateReadablePassword(8);
      const numPad = row.numberBadge ? String(row.numberBadge).padStart(2, '0') : 'x';
      const uid = `usr-net${numPad}-${Date.now()}`;
      const res = await createUser(
        {
          uid,
          roles: [ROLES.NETWORK_ADMIN],
          displayName: row.defaultDisplayName,
          loginId,
          email: `${loginId}@silapa.go.th`,
          password,
          network: row.netName,
          status: 'active',
        },
        { competitions: enabledCompetitions }
      );
      if (!res.success) {
        addToast(res.message || `ไม่สามารถสร้างบัญชีให้เครือข่าย ${row.netName} ได้`, 'error');
        return;
      }
      const savedUid = res.user?.uid || uid;
      setGeneratedPasswords((prev) => ({ ...prev, [savedUid]: password }));
      await saveAdminCredentialEntries({
        [savedUid]: {
          password,
          loginId,
          network: row.netName,
          displayName: row.defaultDisplayName,
          updatedAt: new Date().toISOString(),
        },
      }).catch((err) => console.warn('Vault save warning:', err?.code || err));
      addToast(`สร้างแอดมิน "${row.netName}" สำเร็จ • ID: ${loginId} / รหัส: ${password} (บันทึกคลังลับแล้ว)`, 'success');
    } finally {
      setGeneratingNetwork('');
    }
  };

  const handleGenerateMissingNetworkAdmins = async () => {
    const missingRows = networkCoverageRows.filter((r) => !r.hasAdmin);
    if (missingRows.length === 0 || batchGenProgress) return;
    const ok = await confirmDialog({
      title: `สร้างบัญชีแอดมินให้ ${missingRows.length} เครือข่ายที่ยังไม่มี?`,
      message: `ระบบจะสร้างชื่อผู้ใช้ (เช่น net01, net02, ...) และสุ่มรหัสผ่านที่อ่านง่ายขนาด 8 ตัวอักษรให้เฉพาะเครือข่ายที่ยังไม่มีแอดมินทั้ง ${missingRows.length} กลุ่ม และเปิดหน้าต่างพิมพ์ใบแจกให้ทันทีเมื่อสร้างเสร็จ`,
      confirmText: `สร้างทั้ง ${missingRows.length} บัญชี`,
      variant: 'info',
    });
    if (!ok) return;

    const usedIds = allUsers.flatMap((u) => [u.loginId, u.email].filter(Boolean));
    const newlyCreatedPasswords = {};
    const vaultEntries = {};
    let successCount = 0;
    let failCount = 0;
    const baseTs = Date.now();
    const nowIso = new Date().toISOString();

    for (let i = 0; i < missingRows.length; i += 1) {
      const row = missingRows[i];
      setBatchGenProgress({ current: i + 1, total: missingRows.length, currentName: row.netName });
      const loginId = buildUniqueNetworkLoginId(row.netName, usedIds);
      usedIds.push(loginId, `${loginId}@silapa.go.th`);
      const password = generateReadablePassword(8);
      const numPad = row.numberBadge ? String(row.numberBadge).padStart(2, '0') : 'x';
      const uid = `usr-net${numPad}-${baseTs}-${i}`;

      // eslint-disable-next-line no-await-in-loop
      const res = await createUser(
        {
          uid,
          roles: [ROLES.NETWORK_ADMIN],
          displayName: row.defaultDisplayName,
          loginId,
          email: `${loginId}@silapa.go.th`,
          password,
          network: row.netName,
          status: 'active',
        },
        { competitions: enabledCompetitions }
      );
      if (res.success) {
        const savedUid = res.user?.uid || uid;
        successCount += 1;
        newlyCreatedPasswords[savedUid] = password;
        vaultEntries[savedUid] = {
          password,
          loginId,
          network: row.netName,
          displayName: row.defaultDisplayName,
          updatedAt: nowIso,
        };
      } else {
        failCount += 1;
      }
    }

    setBatchGenProgress(null);
    if (successCount > 0) {
      setGeneratedPasswords((prev) => ({ ...prev, ...newlyCreatedPasswords }));
      await saveAdminCredentialEntries(vaultEntries).catch((err) =>
        console.warn('Vault batch save warning:', err?.code || err)
      );
      addToast(
        failCount > 0
          ? `สร้างสำเร็จ ${successCount} บัญชี (ไม่สำเร็จ ${failCount} บัญชี) — บันทึกคลังลับและเปิดหน้าพิมพ์แล้ว`
          : `สร้างบัญชีแอดมินเครือข่ายครบทั้ง ${successCount} กลุ่มแล้ว — บันทึกคลังลับและพร้อมพิมพ์/PDF`,
        failCount > 0 ? 'warning' : 'success'
      );
      setIsCredsPrintModalOpen(true);
    } else {
      addToast('ไม่สามารถสร้างบัญชีได้ กรุณาลองออกจากระบบแล้วเข้าสู่ระบบใหม่', 'error');
    }
  };

  const handleResetUnsavedNetworkAdmins = async () => {
    const unsaved = [];
    networkCoverageRows.forEach((row) => {
      row.admins.forEach((admin) => {
        if (!generatedPasswords[admin.uid]) {
          unsaved.push({ admin, row });
        }
      });
    });
    if (unsaved.length === 0 || batchGenProgress) return;
    const ok = await confirmDialog({
      title: `รีเซ็ตและบันทึกรหัสผ่าน ${unsaved.length} บัญชีเข้าคลังลับ?`,
      message: `ระบบจะสุ่มรหัสผ่านใหม่ให้อัตโนมัติเฉพาะบัญชีแอดมินเครือข่ายที่ยังไม่มีรหัสในคลัง (${unsaved.length} บัญชี) และบันทึกลงคลังลับสำหรับแอดมินเขต/แอดมินสูงสุด เพื่อเปิดดู สั่งพิมพ์ หรือดาวน์โหลด PDF ย้อนหลังได้ตลอดเวลา (รหัสเดิมของบัญชีกลุ่มนี้จะถูกแทนที่ทันที)`,
      confirmText: `รีเซ็ตทั้ง ${unsaved.length} บัญชี`,
      variant: 'warning',
    });
    if (!ok) return;

    const newPasswords = {};
    const vaultEntries = {};
    let successCount = 0;
    let failCount = 0;
    const nowIso = new Date().toISOString();

    for (let i = 0; i < unsaved.length; i += 1) {
      const { admin, row } = unsaved[i];
      setBatchGenProgress({ current: i + 1, total: unsaved.length, currentName: row.netName });
      const newPassword = generateReadablePassword(8);
      // eslint-disable-next-line no-await-in-loop
      const res = await updateUser(
        admin.uid,
        { password: newPassword },
        { competitions: enabledCompetitions }
      );
      if (res.success) {
        successCount += 1;
        newPasswords[admin.uid] = newPassword;
        vaultEntries[admin.uid] = {
          password: newPassword,
          loginId: admin.loginId || admin.email || '',
          network: row.netName,
          displayName: admin.displayName || row.defaultDisplayName,
          updatedAt: nowIso,
        };
      } else {
        failCount += 1;
      }
    }

    setBatchGenProgress(null);
    if (successCount > 0) {
      setGeneratedPasswords((prev) => ({ ...prev, ...newPasswords }));
      await saveAdminCredentialEntries(vaultEntries).catch((err) =>
        console.warn('Vault batch save warning:', err?.code || err)
      );
      addToast(
        failCount > 0
          ? `รีเซ็ตและบันทึกเข้าคลังลับสำเร็จ ${successCount} บัญชี (ไม่สำเร็จ ${failCount})`
          : `รีเซ็ตและบันทึกรหัสผ่าน ${successCount} บัญชีเข้าคลังลับแล้ว — พร้อมพิมพ์/PDF`,
        failCount > 0 ? 'warning' : 'success'
      );
      setIsCredsPrintModalOpen(true);
    } else {
      addToast('ไม่สามารถรีเซ็ตรหัสผ่านได้ กรุณาลองออกจากระบบแล้วเข้าสู่ระบบใหม่', 'error');
    }
  };

  const handleResetNetworkAdminPassword = async (target) => {
    if (!target || generatingNetwork || batchGenProgress) return;
    const ok = await confirmDialog({
      title: 'สุ่มรหัสผ่านใหม่ (Gen รหัสใหม่)',
      message: `ต้องการเปลี่ยนรหัสผ่านใหม่ให้บัญชี "${target.displayName}" (${target.loginId || target.email}) หรือไม่?\nรหัสผ่านเดิมจะใช้งานไม่ได้ทันที และระบบจะแสดงรหัสผ่านใหม่ไว้สำหรับพิมพ์แจก`,
      confirmText: 'Gen รหัสผ่านใหม่',
      variant: 'warning',
    });
    if (!ok) return;

    const newPassword = generateReadablePassword(8);
    setGeneratingNetwork(target.uid);
    try {
      const res = await updateUser(
        target.uid,
        { password: newPassword },
        { competitions: enabledCompetitions }
      );
      if (!res.success) {
        addToast(res.message || 'ไม่สามารถเปลี่ยนรหัสผ่านได้', 'error');
        return;
      }
      setGeneratedPasswords((prev) => ({ ...prev, [target.uid]: newPassword }));
      await saveAdminCredentialEntries({
        [target.uid]: {
          password: newPassword,
          loginId: target.loginId || target.email || '',
          network: target.network || '',
          displayName: target.displayName || '',
          updatedAt: new Date().toISOString(),
        },
      }).catch((err) => console.warn('Vault save warning:', err?.code || err));
      addToast(`Gen รหัสผ่านใหม่ให้ "${target.displayName}" แล้ว • รหัสใหม่: ${newPassword} (บันทึกคลังลับแล้ว)`, 'success');
    } finally {
      setGeneratingNetwork('');
    }
  };

  const handleCopyCreds = async (admin, netName, plainPassword) => {
    const siteUrl = typeof window !== 'undefined' ? window.location.origin : 'https://silapa.web.app';
    const text = [
      `กลุ่มเครือข่าย: ${netName}`,
      `ชื่อผู้ดูแล: ${admin.displayName || '-'}`,
      `เข้าสู่ระบบ: ${siteUrl}/login?role=network`,
      `ชื่อผู้ใช้ (ID): ${admin.loginId || admin.email || '-'}`,
      plainPassword ? `รหัสผ่าน: ${plainPassword}` : `รหัสผ่าน: (ใช้รหัสเดิมที่ตั้งไว้)`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUid(admin.uid);
      addToast(`คัดลอกข้อมูลเข้าใช้ "${netName}" แล้ว`, 'success');
      setTimeout(() => setCopiedUid((prev) => (prev === admin.uid ? '' : prev)), 1800);
    } catch {
      addToast('ไม่สามารถคัดลอกได้', 'error');
    }
  };

  const handleToggleSuspend = async (target) => {
    if (target.uid === user?.uid) return;
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    const res = await updateUser(target.uid, { status: nextStatus }, { competitions: enabledCompetitions });
    if (!res.success) {
      addToast(res.message || 'ไม่สามารถเปลี่ยนสถานะได้', 'error');
      return;
    }
    addToast(
      nextStatus === 'active'
        ? `เปิดใช้งานบัญชี "${target.displayName}" เรียบร้อย`
        : `ระงับการใช้งานบัญชี "${target.displayName}" ชั่วคราวแล้ว`,
      nextStatus === 'active' ? 'success' : 'info'
    );
  };

  const handleDeleteUser = async (target) => {
    if (target.uid === user?.uid) return;
    const ok = await confirmDialog({
      title: 'ยืนยันการลบบัญชีถาวร',
      message: `ยืนยันการลบบัญชี "${target.displayName}" (${ROLE_META[target.role]?.label}) ออกจากระบบอย่างถาวร?`,
      confirmText: 'ลบบัญชีถาวร',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    const res = await deleteUser(target.uid);
    if (!res.success) {
      addToast(res.message || 'ไม่สามารถลบบัญชีได้', 'error');
      return;
    }
    deleteAdminCredentialEntry(target.uid).catch(() => {});
    setGeneratedPasswords((prev) => {
      if (!(target.uid in prev)) return prev;
      const next = { ...prev };
      delete next[target.uid];
      return next;
    });
    addToast(`ลบบัญชี "${target.displayName}" เรียบร้อยแล้ว`, 'info');
  };

  const handleApprove = async (target) => {
    const res = await approveUser(target.uid);
    if (!res?.success) {
      addToast(res?.message || 'ไม่สามารถอนุมัติบัญชีได้', 'error');
      return;
    }
    const gmailNote = res.linkedGmail ? ` และผูก Gmail (${res.linkedGmail})` : '';
    addToast(`อนุมัติบัญชี "${target.displayName}"${gmailNote} เรียบร้อยแล้ว`, 'success');
  };

  const handleReject = async (target) => {
    await rejectUser(target.uid);
    addToast(`ปฏิเสธบัญชี "${target.displayName}" แล้ว`, 'info');
  };

  // Guard: District Admin or Super Admin
  if (!can('user_management')) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Lock className="w-12 h-12 text-slate-300" />
        <h2 className="text-slate-600 font-bold font-prompt text-lg">ไม่มีสิทธิ์เข้าถึงหน้านี้</h2>
        <p className="text-slate-400 text-xs">เฉพาะแอดมินเขตพื้นที่ หรือแอดมินสูงสุด (Super Admin) เท่านั้น</p>
        <button onClick={() => setCurrentPath('/')} className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer">
          กลับหน้าแรก
        </button>
      </div>
    );
  }

  const isEditingSelf = editingUser && editingUser.uid === user?.uid;

  return (
    <div className="space-y-6 py-2">

      {/* Header Card */}
      <div className="glass-panel p-5 sm:p-6 rounded-3xl bg-white/92 backdrop-blur-md border border-white/80 shadow-sm flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-yellow-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
            <UserCog className="w-7 h-7" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/90 text-amber-800 text-[11px] font-bold font-prompt">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{isActorSuperAdmin ? 'Super Admin' : 'District Admin'}</span>
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-prompt">
                Access Control
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900 leading-snug">
              จัดการผู้ใช้งาน &amp; อนุมัติแอดมินโรงเรียน
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-sarabun leading-relaxed">
              อนุมัติบัญชี ผูก Gmail รีเซ็ตรหัสผ่าน แต่งตั้งเจ้าหน้าที่คะแนน และจัดการสิทธิ์ผู้ใช้งานทั้งระบบ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 xl:justify-end">
          <button
            type="button"
            disabled={isDistrictScorerFull}
            onClick={() => openCreateModal(ROLES.SCORER, 'district')}
            title={
              isDistrictScorerFull
                ? `ครบโควตาเจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่ ${SCORER_QUOTA.district} คนแล้ว กรุณาลบหรือระงับบัญชีเดิมก่อนเพิ่มใหม่`
                : `แต่งตั้งเจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่โดยตรง (${activeDistrictScorers}/${SCORER_QUOTA.district} คน)`
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:from-slate-400 disabled:to-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm font-prompt shadow-sm shadow-indigo-500/20 cursor-pointer transition-all whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4 shrink-0" />
            <span>
              {isDistrictScorerFull
                ? `เจ้าหน้าที่คะแนนเขตเต็ม (${activeDistrictScorers}/${SCORER_QUOTA.district})`
                : `แต่งตั้งเจ้าหน้าที่คะแนนเขต (${activeDistrictScorers}/${SCORER_QUOTA.district})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => openCreateModal(ROLES.NETWORK_ADMIN)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-sm shadow-blue-500/20 cursor-pointer transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>เพิ่มผู้ใช้งาน / แอดมิน</span>
          </button>
        </div>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {ROLE_ORDER.map(role => {
          const meta = ROLE_META[role];
          const count = allUsers.filter(u => getUserRoles(u).includes(role)).length;
          const isActive = activeRoleTab === role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => setActiveRoleTab(role)}
              className={`glass-panel p-4 sm:p-5 rounded-3xl bg-white/95 flex items-center gap-3.5 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all text-left
                ${isActive ? `${meta.colorBg} ${meta.colorBorder} border-2 ring-2 ring-white/80 shadow-md` : 'border border-slate-200/90'}`}
            >
              <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${meta.colorBg} ${meta.colorBorder} border shadow-xs`}>
                <RoleIcon role={role} className={`w-5 h-5 ${meta.colorText}`} />
              </div>
              <div className="min-w-0">
                <p className={`text-2xl font-extrabold font-prompt ${meta.colorText}`}>{count}</p>
                <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-tight">{meta.label}</p>
                {role === ROLES.SCORER && (
                  <p className="text-[10.5px] text-purple-700 font-semibold mt-0.5 leading-tight">
                    เขต {activeDistrictScorers}/{SCORER_QUOTA.district} • เครือข่าย ≤ {SCORER_QUOTA.network}/กลุ่ม
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Pending Applications Alert */}
      {(() => {
        const pendingCount = allUsers.filter((u) => u.status === 'pending').length;
        if (pendingCount === 0 || filterStatus === 'pending') return null;
        return (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-amber-950 text-xs sm:text-sm font-sarabun">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold font-prompt text-amber-900">
                  มีคำขอสมัครแอดมินโรงเรียนรออนุมัติ {pendingCount} รายการ
                </p>
                <p className="text-xs text-amber-800">
                  ตรวจสอบรหัสโรงเรียนและ Gmail ที่แจ้งขอผูก แล้วกด &quot;อนุมัติ&quot; หรือ &quot;แก้ไข / ผูก Gmail&quot; ได้ทันที
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const pendingUsers = allUsers.filter((u) => u.status === 'pending');
                const allSchool = pendingUsers.every((u) => getUserRoles(u).includes(ROLES.SCHOOL_ADMIN));
                setFilterStatus('pending');
                setActiveRoleTab(allSchool ? ROLES.SCHOOL_ADMIN : 'all');
              }}
              className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs font-prompt shrink-0 cursor-pointer transition-colors"
            >
              ดูคำขอรออนุมัติ ({pendingCount})
            </button>
          </div>
        );
      })()}

      {/* Filters + Search Toolbar */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-200/80 space-y-2.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหาชื่อ, ชื่อผู้ใช้ (loginId), อีเมล, โรงเรียน, เครือข่าย..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          {/* Status filter */}
          <div className="relative md:w-48">
            <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
            >
              <option value="all">ทุกสถานะบัญชี</option>
              <option value="active">ใช้งาน (Active)</option>
              <option value="pending">รออนุมัติ (Pending)</option>
              <option value="suspended">ระงับชั่วคราว (Suspended)</option>
              <option value="rejected">ถูกปฏิเสธ (Rejected)</option>
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {/* Network filter */}
          <div className="relative md:w-56">
            <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={filterNetwork}
              onChange={e => setFilterNetwork(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
            >
              <option value="all">ทุกกลุ่มเครือข่าย</option>
              {networks.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {(searchQuery || filterStatus !== 'all' || filterNetwork !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFilterStatus('all');
                setFilterNetwork('all');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1 pt-0.5">
          <div className="flex items-center gap-2 flex-wrap text-[11.5px] text-slate-500 font-sarabun">
            <span>
              แท็บนี้แสดง <strong className="text-slate-800">{filtered.length}</strong> บัญชี
              {(searchQuery || filterStatus !== 'all' || filterNetwork !== 'all') && (
                <> (ตรงเงื่อนไขรวมทุกแท็บ <strong className="text-slate-800">{baseFiltered.length}</strong> จาก {allUsers.length} บัญชี)</>
              )}
            </span>
            {activeRoleTab !== 'all' && baseFiltered.length > filtered.length && (searchQuery || filterStatus !== 'all' || filterNetwork !== 'all') && (
              <button
                type="button"
                onClick={() => setActiveRoleTab('all')}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
              >
                <span>พบอีก {baseFiltered.length - filtered.length} บัญชีในแท็บอื่น — ดูในแท็บทั้งหมด</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Role Tab Bar */}
      <div
        role="tablist"
        aria-label="แท็บแยกประเภทแอดมินและผู้ใช้งาน"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white/92 backdrop-blur-md border border-slate-200/90 shadow-xs overflow-x-auto"
      >
        {ROLE_ORDER.map((role) => {
          const meta = ROLE_META[role];
          const isActive = activeRoleTab === role;
          const count = tabCounts[role] ?? 0;
          const pending = tabPendingCounts[role] ?? 0;
          return (
            <button
              key={role}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveRoleTab(role)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold font-prompt whitespace-nowrap shrink-0 cursor-pointer transition-all border ${
                isActive
                  ? `${meta.colorBg} ${meta.colorText} ${meta.colorBorder} shadow-xs`
                  : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <RoleIcon role={role} className={`w-4 h-4 shrink-0 ${isActive ? meta.colorText : 'text-slate-400'}`} />
              <span>{meta.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isActive
                    ? 'bg-white/90 text-slate-800 border border-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
              {pending > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold animate-pulse">
                  รอ {pending}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          role="tab"
          aria-selected={activeRoleTab === 'all'}
          onClick={() => setActiveRoleTab('all')}
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold font-prompt whitespace-nowrap shrink-0 cursor-pointer transition-all border ${
            activeRoleTab === 'all'
              ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
              : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
          }`}
        >
          <LayoutList className={`w-4 h-4 shrink-0 ${activeRoleTab === 'all' ? 'text-white' : 'text-slate-400'}`} />
          <span>ทั้งหมด</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeRoleTab === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {tabCounts.all}
          </span>
          {tabPendingCounts.all > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold animate-pulse">
              รอ {tabPendingCounts.all}
            </span>
          )}
        </button>
      </div>

      {/* Active Tab Panel */}
      {(() => {
        const tableHead = (
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs sm:text-sm">
              <th className="text-left px-5 py-3 text-slate-600 font-bold uppercase tracking-wider">ชื่อ-นามสกุล / บัญชีผู้ใช้</th>
              <th className="text-left px-5 py-3 text-slate-600 font-bold uppercase tracking-wider">บทบาท (Role)</th>
              <th className="text-left px-5 py-3 text-slate-600 font-bold uppercase tracking-wider hidden md:table-cell">สังกัด / เครือข่าย</th>
              <th className="text-left px-5 py-3 text-slate-600 font-bold uppercase tracking-wider">สถานะ</th>
              <th className="text-left px-5 py-3 text-slate-600 font-bold uppercase tracking-wider">จัดการ</th>
            </tr>
          </thead>
        );

        const renderUserRow = (u) => {
          const isSelf = u.uid === user?.uid;
          const isTargetSuper = getUserRoles(u).includes(ROLES.SUPER_ADMIN);
          const canModifyRow = isActorSuperAdmin || !isTargetSuper;
          return (
            <tr key={u.uid} className={`hover:bg-slate-50/70 transition-colors ${u.status === 'pending' ? 'bg-amber-50/40' : 'bg-white/60'}`}>
              {/* Name + LoginId + Email + Linked/Requested Gmail */}
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-slate-900 font-prompt text-sm sm:text-base">{u.displayName}</p>
                  {isSelf && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold font-prompt">
                      บัญชีของคุณ
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  {u.loginId && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs border border-slate-200 font-semibold">
                      ID: {u.loginId}
                    </span>
                  )}
                  {u.phone && (
                    <span className="text-slate-500 text-xs">โทร: {u.phone}</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                  {u.linkedGmail ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <span>Gmail ที่ผูก: {u.linkedGmail}</span>
                    </span>
                  ) : u.requestedGmail ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                      <span>ขอผูก Gmail: {u.requestedGmail}</span>
                    </span>
                  ) : (
                    <span className="text-slate-400 text-xs">{u.email || 'ยังไม่ผูก Gmail'}</span>
                  )}
                </div>
              </td>

              {/* Role */}
              <td className="px-5 py-3.5">
                <div className="flex flex-wrap gap-1">
                  {getUserRoles(u).map(r => (
                    <RoleBadge key={r} role={r} />
                  ))}
                </div>
              </td>

              {/* Affiliation */}
              <td className="px-5 py-3.5 hidden md:table-cell">
                {(() => {
                  const hasGroups = Array.isArray(u.assignedGroups) && u.assignedGroups.length > 0;
                  const isScorer = getUserRoles(u).includes(ROLES.SCORER);
                  const stageLabel =
                    u.assignedStage === 'district'
                      ? 'บันทึกคะแนนระดับเขตพื้นที่'
                      : u.assignedStage === 'both'
                      ? 'บันทึกคะแนนเครือข่าย + เขตพื้นที่'
                      : 'บันทึกคะแนนระดับเครือข่าย';
                  return (
                    <div className="flex flex-col items-start gap-1 text-sm">
                      {isScorer && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-bold font-prompt">
                          <ClipboardCheck className="w-3 h-3 text-purple-600 shrink-0" />
                          <span>{stageLabel}</span>
                        </span>
                      )}
                      {u.schoolName && (
                        <p className="inline-flex items-center gap-1.5 text-slate-800 font-medium">
                          <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>{u.schoolName}</span>
                        </p>
                      )}
                      {u.network && (
                        <p className="inline-flex items-center gap-1.5 text-slate-600">
                          <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{u.network}</span>
                        </p>
                      )}
                      {hasGroups && (
                        <p className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                          <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                          <span>{u.assignedGroups.join(', ')}</span>
                        </p>
                      )}
                      {!isScorer && !u.schoolName && !u.network && !hasGroups && (
                        <p className="inline-flex items-center gap-1.5 text-slate-400 italic">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span>ทั้งเขตพื้นที่ฯ</span>
                        </p>
                      )}
                    </div>
                  );
                })()}
              </td>

              {/* Status */}
              <td className="px-5 py-3.5">
                <StatusBadge status={u.status} />
              </td>

              {/* Actions */}
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {u.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleApprove(u)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer transition-colors shadow-xs"
                      >
                        อนุมัติ{u.requestedGmail ? ' + ผูก Gmail' : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(u)}
                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 font-bold text-xs hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                      >
                        ปฏิเสธ
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    disabled={!canModifyRow}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-bold text-xs hover:bg-blue-100 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    title="แก้ไขข้อมูล / ผูก Gmail / เปลี่ยนสิทธิ์ / รีเซ็ตรหัสผ่าน"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>แก้ไข / ผูก Gmail</span>
                  </button>

                  {u.status !== 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleToggleSuspend(u)}
                      disabled={isSelf || !canModifyRow}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                        u.status === 'active'
                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      }`}
                      title={u.status === 'active' ? 'ระงับบัญชีชั่วคราว' : 'เปิดใช้งานบัญชีอีกครั้ง'}
                    >
                      {u.status === 'active' ? (
                        <>
                          <Ban className="w-3.5 h-3.5" />
                          <span>ระงับ</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>เปิดใช้</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteUser(u)}
                    disabled={isSelf || !canModifyRow}
                    className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    title="ลบบัญชี"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          );
        };

        if (activeRoleTab === 'all') {
          return (
            <section className="glass-panel rounded-3xl overflow-hidden border border-slate-200 shadow-xs bg-white/92">
              <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
                    <LayoutList className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-extrabold font-prompt text-slate-800">
                        ผู้ใช้งานทั้งหมดทุกบทบาท
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200 text-xs font-bold font-prompt">
                        {filtered.length} บัญชี
                      </span>
                    </div>
                    <p className="text-[11.5px] text-slate-500 font-sarabun">
                      เรียงตามสถานะ (รออนุมัติขึ้นก่อน) และหมายเลขกลุ่มเครือข่าย 1 → 18
                    </p>
                  </div>
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="py-14 px-6 text-center bg-white/80">
                  <p className="text-slate-500 font-prompt font-bold text-sm sm:text-base">
                    ไม่พบผู้ใช้งานที่ตรงตามเงื่อนไข
                  </p>
                  <p className="text-slate-400 font-sarabun text-xs mt-1">
                    ลองเปลี่ยนคำค้นหาหรือกด &quot;ล้างตัวกรอง&quot; เพื่อดูบัญชีทั้งหมด
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm sm:text-base">
                    {tableHead}
                    <tbody className="divide-y divide-slate-100 font-sarabun">
                      {filtered.map((u) => renderUserRow(u))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        }

        const group = activeGroupData;
        const meta = group ? ROLE_META[group.role] : ROLE_META[activeRoleTab];
        if (!meta) return null;

        // Specialized 18-Network Coverage Roster & Credential Generator for NETWORK_ADMIN tab
        if (activeRoleTab === ROLES.NETWORK_ADMIN) {
          const { total, withAdmin, missing, generatedCount, unsavedAdminCount } = networkCoverageStats;
          return (
            <section
              className={`glass-panel rounded-3xl overflow-hidden border shadow-xs bg-white/92 transition-all ${meta.colorBorder}`}
            >
              {/* Header */}
              <div className={`w-full px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 border-b ${meta.colorBg} ${meta.colorBorder}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-center shrink-0">
                    <RoleIcon role={activeRoleTab} className={`w-5 h-5 ${meta.colorText}`} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className={`text-base sm:text-lg font-extrabold font-prompt ${meta.colorText}`}>
                        {meta.label}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold font-prompt">
                        มีแอดมินแล้ว {withAdmin} / {total} เครือข่าย
                      </span>
                      {missing > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold font-prompt">
                          ยังไม่มีแอดมิน {missing} เครือข่าย
                        </span>
                      )}
                      {generatedCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold font-prompt">
                          พร้อมพิมพ์รหัสใหม่ {generatedCount} บัญชี
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-slate-600 font-sarabun">
                      ตรวจสอบสถานะครบทั้ง {total} กลุ่มเครือข่าย • กด Gen ชื่อผู้ใช้และรหัสผ่านอัตโนมัติ และพิมพ์ใบแจกสำหรับการประชุมได้ทันที
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {missing > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(batchGenProgress) || Boolean(generatingNetwork)}
                      onClick={handleGenerateMissingNetworkAdmins}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white text-xs font-bold font-prompt shadow-sm shadow-emerald-500/20 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Gen บัญชีที่ยังไม่มี ({missing} เครือข่าย)</span>
                    </button>
                  )}

                  {unsavedAdminCount > 0 && !vaultLoading && (
                    <button
                      type="button"
                      disabled={Boolean(batchGenProgress) || Boolean(generatingNetwork)}
                      onClick={handleResetUnsavedNetworkAdmins}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold font-prompt shadow-sm shadow-amber-500/20 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap transition-all"
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>รีเซ็ต &amp; บันทึกรหัส ({unsavedAdminCount} บัญชี)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsCredsPrintModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt shadow-sm shadow-blue-500/20 cursor-pointer whitespace-nowrap transition-all"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>พิมพ์ / PDF ใบแจก (A4)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCreateModal(ROLES.NETWORK_ADMIN, 'network')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-bold font-prompt shadow-2xs cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Plus className={`w-3.5 h-3.5 ${meta.colorText}`} />
                    <span>เพิ่มแอดมินกลุ่มเครือข่าย</span>
                  </button>
                </div>
              </div>

              {/* Batch Progress Strip */}
              {batchGenProgress && (
                <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-900 font-prompt min-w-0">
                    <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
                    <span className="truncate">
                      กำลังสร้างบัญชีเครือข่าย {batchGenProgress.currentName} ({batchGenProgress.current}/{batchGenProgress.total})...
                    </span>
                  </div>
                  <div className="w-32 h-2 rounded-full bg-emerald-200 overflow-hidden shrink-0">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-300"
                      style={{
                        width: `${Math.round((batchGenProgress.current / batchGenProgress.total) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Coverage Quick Filter Bar */}
              <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: `ทั้งหมด (${total})`, activeCls: 'bg-slate-800 text-white border-slate-800' },
                    { id: 'has_admin', label: `มีแอดมินแล้ว (${withAdmin})`, activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                    { id: 'missing', label: `ยังไม่มีแอดมิน (${missing})`, activeCls: 'bg-amber-500 text-white border-amber-500' },
                  ].map((chip) => {
                    const isSelected = coverageFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setCoverageFilter(chip.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt border transition-all cursor-pointer ${
                          isSelected
                            ? `${chip.activeCls} shadow-2xs`
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs text-slate-500 font-sarabun">
                  แสดง <strong className="text-slate-800">{filteredCoverageRows.length}</strong> จาก {total} กลุ่มเครือข่าย
                </span>
              </div>

              {/* Coverage Table */}
              {filteredCoverageRows.length === 0 ? (
                <div className="py-12 px-6 text-center bg-white/80 space-y-2">
                  <p className="text-slate-500 font-prompt font-bold text-sm sm:text-base">
                    ไม่พบกลุ่มเครือข่ายที่ตรงตามเงื่อนไข
                  </p>
                  <button
                    type="button"
                    onClick={() => setCoverageFilter('all')}
                    className="px-4 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt cursor-pointer"
                  >
                    แสดงทุกกลุ่มเครือข่าย ({total})
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/90 text-xs sm:text-[13px]">
                        <th className="text-left px-5 py-3 text-slate-600 font-bold w-64">กลุ่มเครือข่าย</th>
                        <th className="text-left px-4 py-3 text-slate-600 font-bold w-40">สถานะความพร้อม</th>
                        <th className="text-left px-4 py-3 text-slate-600 font-bold">บัญชีแอดมิน / ชื่อผู้ใช้ (ID) / รหัสผ่านล่าสุด</th>
                        <th className="text-left px-5 py-3 text-slate-600 font-bold w-80">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-sarabun">
                      {filteredCoverageRows.map((row) => {
                        const isBusyRow = generatingNetwork === row.netName;
                        const existingIds = allUsers.flatMap((u) => [u.loginId, u.email].filter(Boolean));
                        const suggestedId = buildUniqueNetworkLoginId(row.netName, existingIds);

                        if (!row.hasAdmin) {
                          return (
                            <tr key={row.netName} className="bg-amber-50/35 hover:bg-amber-50/65 transition-colors">
                              <td className="px-5 py-3.5 align-middle">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 font-extrabold font-prompt text-sm flex items-center justify-center shrink-0">
                                    {row.numberBadge || '-'}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 font-prompt text-sm sm:text-[15px] leading-snug">
                                      {row.displayName}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {row.schoolCount} โรงเรียนในสังกัด
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold whitespace-nowrap">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>ยังไม่มีแอดมิน</span>
                                </span>
                              </td>
                              <td className="px-4 py-3.5 align-middle text-xs text-slate-500">
                                ยังไม่ได้สร้างบัญชี (ID แนะนำ: <span className="font-mono font-bold text-slate-700">{suggestedId}</span>)
                              </td>
                              <td className="px-5 py-3.5 align-middle">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    disabled={Boolean(batchGenProgress) || Boolean(generatingNetwork)}
                                    onClick={() => handleGenerateSingleNetworkAdmin(row)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-colors"
                                  >
                                    {isBusyRow ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>{isBusyRow ? 'กำลังสร้าง...' : 'Gen อัตโนมัติ'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(batchGenProgress)}
                                    onClick={() =>
                                      openCreateModal(ROLES.NETWORK_ADMIN, 'network', {
                                        network: row.netName,
                                        displayName: row.defaultDisplayName,
                                        loginId: suggestedId,
                                        email: `${suggestedId}@silapa.go.th`,
                                        password: generateReadablePassword(8),
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs cursor-pointer transition-colors"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>กำหนดเอง</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return row.admins.map((admin, idx) => {
                          const isSelf = admin.uid === user?.uid;
                          const isTargetSuper = getUserRoles(admin).includes(ROLES.SUPER_ADMIN);
                          const canModifyRow = isActorSuperAdmin || !isTargetSuper;
                          const plainPw = generatedPasswords[admin.uid] || '';
                          const isBusyAdmin = generatingNetwork === admin.uid;

                          return (
                            <tr
                              key={admin.uid}
                              className={`hover:bg-slate-50/70 transition-colors ${
                                admin.status === 'pending' ? 'bg-amber-50/35' : 'bg-white/75'
                              }`}
                            >
                              <td className="px-5 py-3.5 align-middle">
                                <div className="flex items-center gap-3">
                                  <div className={`w-9 h-9 rounded-xl font-extrabold font-prompt text-sm flex items-center justify-center shrink-0 ${
                                    idx === 0
                                      ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-2xs'
                                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                                  }`}>
                                    {row.numberBadge || '-'}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 font-prompt text-sm sm:text-[15px] leading-snug">
                                      {row.displayName}
                                      {idx > 0 && (
                                        <span className="ml-1.5 text-[10.5px] font-normal text-slate-500">(แอดมินคนที่ {idx + 1})</span>
                                      )}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {row.schoolCount} โรงเรียนในสังกัด
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                <div className="flex flex-col items-start gap-1">
                                  <StatusBadge status={admin.status} />
                                </div>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-bold text-slate-900 font-prompt text-sm sm:text-[15px]">
                                    {admin.displayName}
                                  </p>
                                  {isSelf && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold font-prompt">
                                      บัญชีของคุณ
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs border border-slate-200 font-mono font-bold">
                                    ID: {admin.loginId || admin.email}
                                  </span>
                                  {plainPw ? (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-xs border border-emerald-300 font-mono font-extrabold">
                                      PW: {plainPw}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-amber-700">
                                      (ยังไม่ได้บันทึกรหัสในคลังลับ — กด Gen รหัสใหม่เพื่อบันทึกและพิมพ์/PDF)
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCreds(admin, row.netName, plainPw)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 text-[11px] font-bold cursor-pointer transition-colors"
                                    title="คัดลอก ID และรหัสผ่าน"
                                  >
                                    {copiedUid === admin.uid ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-600" />
                                        <span className="text-emerald-700">คัดลอกแล้ว</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>คัดลอก</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                  {admin.linkedGmail ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                      <span>Gmail ที่ผูก: {admin.linkedGmail}</span>
                                    </span>
                                  ) : admin.requestedGmail ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                                      <span>ขอผูก Gmail: {admin.requestedGmail}</span>
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">{admin.email || 'ยังไม่ผูก Gmail'}</span>
                                  )}
                                </div>
                              </td>

                              <td className="px-5 py-3.5 align-middle">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {admin.status === 'pending' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleApprove(admin)}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 cursor-pointer transition-colors"
                                      >
                                        อนุมัติ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleReject(admin)}
                                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 font-bold text-xs hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                                      >
                                        ปฏิเสธ
                                      </button>
                                    </>
                                  )}

                                  <button
                                    type="button"
                                    disabled={!canModifyRow || Boolean(batchGenProgress) || Boolean(generatingNetwork)}
                                    onClick={() => handleResetNetworkAdminPassword(admin)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    title="สุ่มรหัสผ่านใหม่เพื่อพิมพ์แจกในที่ประชุม"
                                  >
                                    {isBusyAdmin ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <KeyRound className="w-3.5 h-3.5" />
                                    )}
                                    <span>Gen รหัสใหม่</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openEditModal(admin)}
                                    disabled={!canModifyRow}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-bold text-xs hover:bg-blue-100 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>แก้ไข / ผูก Gmail</span>
                                  </button>

                                  {admin.status !== 'pending' && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleSuspend(admin)}
                                      disabled={isSelf || !canModifyRow}
                                      className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                        admin.status === 'active'
                                          ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-amber-50 hover:text-amber-700'
                                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                      }`}
                                      title={admin.status === 'active' ? 'ระงับบัญชีชั่วคราว' : 'เปิดใช้งานบัญชีอีกครั้ง'}
                                    >
                                      {admin.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(admin)}
                                    disabled={isSelf || !canModifyRow}
                                    className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    title="ลบบัญชี"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>

                                  {idx === row.admins.length - 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openCreateModal(ROLES.NETWORK_ADMIN, 'network', {
                                          network: row.netName,
                                          displayName: `${row.defaultDisplayName} (สำรอง)`,
                                          loginId: suggestedId,
                                          email: `${suggestedId}@silapa.go.th`,
                                          password: generateReadablePassword(8),
                                        })
                                      }
                                      className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition-colors"
                                      title={`เพิ่มแอดมินสำรองให้เครือข่าย ${row.netName}`}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        });
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        }

        const canQuickAdd = isActorSuperAdmin || activeRoleTab !== ROLES.SUPER_ADMIN;
        const isDistrictScorerAdd = activeRoleTab === ROLES.SCORER;
        const quickAddDisabled = isDistrictScorerAdd && isDistrictScorerFull;
        const otherMatchesCount = Math.max(0, baseFiltered.length - filtered.length);

        return (
          <section
            className={`glass-panel rounded-3xl overflow-hidden border shadow-xs bg-white/92 transition-all ${meta.colorBorder}`}
          >
            {/* Active Tab Panel Header */}
            <div className={`w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b ${meta.colorBg} ${meta.colorBorder}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-center shrink-0">
                  <RoleIcon role={activeRoleTab} className={`w-5 h-5 ${meta.colorText}`} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className={`text-base sm:text-lg font-extrabold font-prompt ${meta.colorText}`}>
                      {meta.label}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-slate-700 border border-slate-200/80 text-xs font-bold font-prompt">
                      {filtered.length} บัญชี
                    </span>
                    {group && group.pendingCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold font-prompt animate-pulse">
                        รออนุมัติ {group.pendingCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11.5px] text-slate-600 font-sarabun truncate">
                    ระดับ {meta.tier} • {meta.description}
                  </p>
                </div>
              </div>

              {canQuickAdd && (
                <button
                  type="button"
                  disabled={quickAddDisabled}
                  onClick={() => openCreateModal(activeRoleTab, isDistrictScorerAdd ? 'district' : 'network')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-200/90 text-xs font-bold font-prompt shadow-2xs cursor-pointer disabled:cursor-not-allowed shrink-0 self-start sm:self-auto whitespace-nowrap transition-colors"
                >
                  <Plus className={`w-3.5 h-3.5 ${meta.colorText}`} />
                  <span>
                    {activeRoleTab === ROLES.SCORER
                      ? quickAddDisabled
                        ? `โควตาเขตเต็ม (${activeDistrictScorers}/${SCORER_QUOTA.district})`
                        : 'แต่งตั้งเจ้าหน้าที่คะแนนเขต'
                      : `เพิ่ม${meta.label}`}
                  </span>
                </button>
              )}
            </div>

            {/* Active Tab Body */}
            {filtered.length === 0 ? (
              <div className="px-5 py-12 text-center space-y-2.5 bg-white/80">
                <p className="text-sm sm:text-base text-slate-500 font-prompt font-bold">
                  {(searchQuery || filterStatus !== 'all' || filterNetwork !== 'all')
                    ? `ไม่พบบัญชีในแท็บ "${meta.label}" ที่ตรงตามเงื่อนไข`
                    : `ยังไม่มีบัญชีในกลุ่ม "${meta.label}"`}
                </p>
                <p className="text-xs text-slate-400 font-sarabun">
                  {canQuickAdd && !(searchQuery || filterStatus !== 'all' || filterNetwork !== 'all')
                    ? 'กดปุ่ม “+ เพิ่ม...” ด้านขวาบนเพื่อสร้างบัญชีแรกได้เลย'
                    : 'ลองเลือกแท็บอื่น หรือล้างตัวกรองเพื่อดูบัญชีทั้งหมด'}
                </p>
                {otherMatchesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveRoleTab('all')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
                  >
                    <span>พบอีก {otherMatchesCount} บัญชีในแท็บอื่น — ดูทั้งหมด</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm sm:text-base">
                  {tableHead}
                  <tbody className="divide-y divide-slate-100 font-sarabun">
                    {group?.subGroups
                      ? group.subGroups.map((sub) => (
                          <React.Fragment key={sub.key}>
                            <tr className="bg-slate-100/80 border-t border-slate-200/70">
                              <td colSpan={5} className="px-5 py-2">
                                <div className="flex items-center gap-2 text-xs font-bold font-prompt text-slate-700">
                                  {sub.type === 'district' ? (
                                    <Globe className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                  ) : sub.type === 'both' ? (
                                    <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                  ) : (
                                    <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  )}
                                  <span>{sub.label}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 text-[10.5px]">
                                    {sub.users.length} บัญชี
                                  </span>
                                </div>
                              </td>
                            </tr>
                            {sub.users.map((u) => renderUserRow(u))}
                          </React.Fragment>
                        ))
                      : filtered.map((u) => renderUserRow(u))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })()}

      {/* Role Description Legend */}
      <div className="glass-panel p-5 rounded-2xl space-y-3.5">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 font-prompt">
          <Shield className="w-5 h-5 text-slate-500" />
          <span>คำอธิบายสิทธิ์แต่ละระดับ</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {ROLE_ORDER.map(role => {
            const meta = ROLE_META[role];
            return (
              <div key={role} className={`p-3.5 rounded-2xl border ${meta.colorBg} ${meta.colorBorder}`}>
                <p className={`font-bold text-sm ${meta.colorText} flex items-center gap-1.5`}>
                  <RoleIcon role={role} className="w-4 h-4 shrink-0" />
                  <span>ระดับ {meta.tier}: {meta.label}</span>
                </p>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 font-sarabun leading-relaxed">{meta.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200 max-w-lg w-full space-y-5 shadow-2xl my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                  isDistrictScorerModal && !editingUser
                    ? 'bg-purple-50 border-purple-200 text-purple-600'
                    : 'bg-amber-50 border-amber-200 text-amber-600'
                }`}>
                  {editingUser ? (
                    <Edit3 className="w-5 h-5" />
                  ) : isDistrictScorerModal ? (
                    <ClipboardCheck className="w-5 h-5" />
                  ) : (
                    <Plus className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 font-prompt">
                    {editingUser
                      ? 'แก้ไขข้อมูล & สิทธิ์ผู้ใช้งาน'
                      : isDistrictScorerModal
                      ? 'แต่งตั้งเจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่'
                      : 'เพิ่มผู้ใช้งาน / แอดมินใหม่'}
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    {editingUser
                      ? `แก้ไขบัญชี ${editingUser.displayName}`
                      : isDistrictScorerModal
                      ? `แต่งตั้งโดยแอดมินเขต / แอดมินสูงสุด • โควตา ${activeDistrictScorers}/${SCORER_QUOTA.district} คน`
                      : 'สร้างบัญชีแอดมินทุกระดับ (บันทึกลง Firestore)'}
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

            <form onSubmit={handleSubmitModal} autoComplete="off" className="space-y-4 text-sm font-sarabun max-h-[75vh] overflow-y-auto pr-1">
              {/* Role Banner for Dedicated District Scorer Modal OR Multi-Role Selector for General User Modal */}
              {isDistrictScorerModal && !editingUser ? (
                <div className="p-3 rounded-2xl bg-purple-50/75 border border-purple-200 flex items-center justify-between gap-2 flex-wrap text-purple-900">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold font-prompt">
                    <RoleIcon role={ROLES.SCORER} className="w-4 h-4 shrink-0 text-purple-600" />
                    <span>บทบาท: เจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่</span>
                  </div>
                  <span className="text-[11px] font-semibold text-purple-700">
                    ไม่สังกัดเครือข่าย • สูงสุด {SCORER_QUOTA.district} คน
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-slate-800 block mb-1.5 font-bold text-xs sm:text-sm">
                      บทบาทที่ถือในระบบ (เลือกได้หลายบทบาทพร้อมกัน) *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ROLE_ORDER.filter((r) => isActorSuperAdmin || r !== ROLES.SUPER_ADMIN).map(r => {
                        const meta = ROLE_META[r];
                        const checked = formData.roles.includes(r);
                        const disabledSelf = isEditingSelf && r === ROLES.SUPER_ADMIN;
                        return (
                          <label
                            key={r}
                            className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                              checked
                                ? `${meta.colorBg} ${meta.colorBorder} ring-2 ring-blue-100`
                                : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                            } ${disabledSelf ? 'opacity-60 cursor-not-allowed' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={disabledSelf}
                              onChange={() => toggleFormRole(r)}
                              className="w-4 h-4 rounded text-blue-600"
                            />
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold font-prompt text-slate-800">
                              <RoleIcon role={r} className={`w-3.5 h-3.5 shrink-0 ${meta.colorText}`} />
                              <span>{meta.label}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-800 block mb-1.5 font-bold text-xs sm:text-sm">สถานะบัญชี *</label>
                    <select
                      value={formData.status}
                      disabled={isEditingSelf}
                      onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 disabled:opacity-60 cursor-pointer"
                    >
                      <option value="active">✅ ใช้งานปกติ (Active)</option>
                      <option value="pending">⏳ รออนุมัติ (Pending)</option>
                      <option value="suspended">⛔ ระงับชั่วคราว (Suspended)</option>
                      <option value="rejected">❌ ปฏิเสธ (Rejected)</option>
                    </select>
                  </div>
                </div>
              )}

              {isEditingSelf && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  หมายเหตุ: เพื่อป้องกันการล็อกตัวเองออกจากระบบ คุณไม่สามารถลดสิทธิ์หรือระงับบัญชีแอดมินสูงสุดที่กำลังใช้งานอยู่ได้
                </p>
              )}

              {/* Display Name */}
              <div>
                <label className="text-slate-800 block mb-1.5 font-bold text-xs sm:text-sm">ชื่อ-นามสกุล / ชื่อแสดงผล *</label>
                <input
                  type="text"
                  name="silapa_user_display_name"
                  autoComplete="off"
                  value={formData.displayName}
                  onChange={e => setFormData(prev => ({ ...prev, displayName: e.target.value }))}
                  placeholder="เช่น ศน.สมศักดิ์ รักเรียน หรือ แอดมินโรงเรียน..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              {/* Login ID + Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-slate-800 block mb-1.5 font-bold text-xs sm:text-sm">ชื่อผู้ใช้ (Login ID) *</label>
                  <input
                    type="text"
                    name="silapa_user_login_id"
                    autoComplete="off"
                    value={formData.loginId}
                    onChange={e => setFormData(prev => ({ ...prev, loginId: e.target.value }))}
                    placeholder="เช่น net2 หรือ 1035430001"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm font-mono focus:outline-none focus:border-blue-500"
                    required
                  />
                  {(() => {
                    const normId = formData.loginId.trim().toLowerCase();
                    const loginIdConflict = normId
                      ? allUsers.find(
                          u => u.uid !== editingUser?.uid && u.loginId && u.loginId.trim().toLowerCase() === normId
                        )
                      : null;
                    if (!loginIdConflict) return null;
                    return (
                      <p className="flex items-center gap-1 text-[11px] font-semibold text-rose-600 mt-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>ชื่อผู้ใช้ "{formData.loginId.trim()}" ถูกใช้งานแล้ว ({loginIdConflict.displayName || loginIdConflict.uid}) กรุณาเปลี่ยนชื่อผู้ใช้ใหม่</span>
                      </p>
                    );
                  })()}
                </div>
                <div>
                  <label className="text-slate-800 block mb-1.5 font-bold text-xs sm:text-sm">อีเมลติดต่อ</label>
                  <input
                    type="email"
                    name="silapa_user_email"
                    autoComplete="off"
                    value={formData.email}
                    onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="user@silapa.go.th"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Explicit Linked Gmail + Phone */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-indigo-950 block mb-1 font-bold text-xs sm:text-sm">
                      ผูกบัญชี Gmail (เข้าสู่ระบบด้วย Google)
                    </label>
                    <input
                      type="email"
                      name="silapa_user_linked_gmail"
                      autoComplete="off"
                      value={formData.linkedGmail}
                      onChange={e => setFormData(prev => ({ ...prev, linkedGmail: e.target.value }))}
                      placeholder="example@gmail.com"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-indigo-200 text-slate-800 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-indigo-950 block mb-1 font-bold text-xs sm:text-sm">
                      เบอร์โทรศัพท์ติดต่อ
                    </label>
                    <input
                      type="tel"
                      name="silapa_user_phone"
                      autoComplete="off"
                      value={formData.phone}
                      onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="08x-xxx-xxxx"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-indigo-200 text-slate-800 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                {editingUser?.requestedGmail && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                    โรงเรียนแจ้งขอผูก Gmail ตอนสมัคร: <strong>{editingUser.requestedGmail}</strong> (เว้นว่างในช่องด้านบนหากต้องการยกเลิกการผูก Gmail)
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="text-slate-800 mb-1.5 font-bold text-xs sm:text-sm flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-slate-500" />
                  <span>
                    {editingUser ? 'รหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยนรหัสผ่าน)' : 'รหัสผ่าน *'}
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="silapa_user_new_password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={e => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    placeholder={editingUser ? '•••••••• (กรอกเฉพาะเมื่อต้องการรีเซ็ต)' : 'กำหนดรหัสผ่านอย่างน้อย 6 ตัวอักษร'}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                    required={!editingUser}
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Conditional Scorer Assignment (shown before network selector so district-only scorers do not need a network) */}
              {formData.roles.includes(ROLES.SCORER) && (() => {
                const distUsed = countActiveScorers(allUsers, {
                  stage: 'district',
                  excludeUid: editingUser?.uid || null,
                });
                const netUsed = formData.network
                  ? countActiveScorers(allUsers, {
                      stage: 'network',
                      network: formData.network,
                      excludeUid: editingUser?.uid || null,
                    })
                  : 0;
                const needDistrictQuota = formData.assignedStage === 'district' || formData.assignedStage === 'both';
                const needNetworkQuota = formData.assignedStage === 'network' || formData.assignedStage === 'both';
                const claimedMap = getClaimedScorerAssignments(allUsers, {
                  stage: formData.assignedStage,
                  network: formData.network,
                  excludeUid: editingUser?.uid || null,
                  competitions: enabledCompetitions,
                });
                const availableGroups = COMPETITION_GROUPS.filter(
                  (g) => !claimedMap.claimedGroups[g] && !(claimedMap.claimedGroupsBySpecific[g]?.length > 0)
                );
                const allAvailableSelected =
                  availableGroups.length > 0 &&
                  availableGroups.every((g) => formData.assignedGroups.includes(g));
                return (
                  <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-purple-900 font-bold text-xs sm:text-sm flex items-center gap-1.5">
                        <ClipboardCheck className="w-4 h-4 text-purple-600" />
                        <span>
                          {isDistrictScorerModal && !editingUser
                            ? 'หมวดกิจกรรมที่รับผิดชอบ (ระดับเขตพื้นที่)'
                            : 'ระดับและหมวดกิจกรรมเจ้าหน้าที่บันทึกคะแนน'}
                        </span>
                      </label>
                      {!(isDistrictScorerModal && !editingUser) && (
                        <select
                          value={formData.assignedStage}
                          onChange={(e) => {
                            const nextStage = e.target.value;
                            setFormData((prev) => ({
                              ...prev,
                              assignedStage: nextStage,
                              network:
                                nextStage === 'district' &&
                                !prev.roles.includes(ROLES.NETWORK_ADMIN) &&
                                !prev.roles.includes(ROLES.SCHOOL_ADMIN)
                                  ? ''
                                  : prev.network || networks[0] || '',
                            }));
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-xs font-bold text-purple-800 cursor-pointer"
                        >
                          <option value="district">ระดับเขตพื้นที่ (สูงสุด {SCORER_QUOTA.district} คน)</option>
                          <option value="network">ระดับเครือข่าย (สูงสุด {SCORER_QUOTA.network} คน/เครือข่าย)</option>
                          <option value="both">ทั้งสองระดับ</option>
                        </select>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      {needDistrictQuota && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full border ${
                            distUsed >= SCORER_QUOTA.district
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-white text-purple-800 border-purple-200'
                          }`}
                        >
                          โควตาระดับเขตพื้นที่: {distUsed}/{SCORER_QUOTA.district} คน
                          {distUsed >= SCORER_QUOTA.district ? ' (เต็มแล้ว)' : ''}
                        </span>
                      )}
                      {needNetworkQuota && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full border ${
                            formData.network && netUsed >= SCORER_QUOTA.network
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-white text-emerald-800 border-emerald-200'
                          }`}
                        >
                          โควตาเครือข่าย{formData.network ? ` (${formData.network})` : ''}: {formData.network ? `${netUsed}/${SCORER_QUOTA.network} คน` : 'กรุณาเลือกเครือข่าย'}
                          {formData.network && netUsed >= SCORER_QUOTA.network ? ' (เต็มแล้ว)' : ''}
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200">
                        ว่าง {availableGroups.length}/{COMPETITION_GROUPS.length} หมวด
                      </span>
                      <button
                        type="button"
                        disabled={availableGroups.length === 0 && formData.assignedGroups.length === 0}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            assignedGroups: allAvailableSelected ? [] : [...availableGroups],
                          }))
                        }
                        className="ml-auto px-2.5 py-0.5 rounded-full bg-purple-100 hover:bg-purple-200 disabled:opacity-40 disabled:cursor-not-allowed text-purple-800 border border-purple-200 text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        {allAvailableSelected ? 'ล้างที่เลือก' : 'เลือกทุกหมวดที่ว่าง'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {COMPETITION_GROUPS.map(g => {
                        const active = formData.assignedGroups.includes(g);
                        const groupOwner = claimedMap.claimedGroups[g];
                        const partialOwners = claimedMap.claimedGroupsBySpecific[g] || [];
                        const isLockedByOther = Boolean(groupOwner) || partialOwners.length > 0;
                        const ownerNames = groupOwner
                          ? groupOwner.displayName
                          : [...new Set(partialOwners.map((x) => x.displayName))].join(', ');
                        const isDisabled = isLockedByOther && !active;

                        return (
                          <button
                            key={g}
                            type="button"
                            disabled={isDisabled}
                            title={
                              isDisabled
                                ? groupOwner
                                  ? `หมวด "${g}" มอบหมายให้ ${ownerNames} แล้ว (ล็อกป้องกันซ้ำซ้อน)`
                                  : `หมวด "${g}" มีรายการเฉพาะที่มอบหมายให้ ${ownerNames} แล้ว`
                                : active
                                ? `คลิกเพื่อยกเลิกการมอบหมายหมวด "${g}"`
                                : `คลิกเพื่อมอบหมายหมวด "${g}"`
                            }
                            onClick={() => {
                              if (isDisabled) return;
                              setFormData(prev => ({
                                ...prev,
                                assignedGroups: active
                                  ? prev.assignedGroups.filter(x => x !== g)
                                  : [...prev.assignedGroups, g],
                              }));
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                              isDisabled
                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                : active
                                ? isLockedByOther
                                  ? 'bg-rose-600 text-white border-rose-600 cursor-pointer'
                                  : 'bg-purple-600 text-white border-purple-600 cursor-pointer'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300 cursor-pointer'
                            }`}
                          >
                            {isDisabled && <Lock className="w-3 h-3 shrink-0" />}
                            <span>{active ? '✓ ' : ''}{g}</span>
                            {isDisabled && (
                              <span className="text-[10px] font-normal text-slate-400">
                                ({groupOwner ? ownerNames : 'มีผู้รับผิดชอบบางรายการ'})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-purple-700 leading-relaxed">
                      หมวดสีเทาคือกิจกรรมที่มีเจ้าหน้าที่รับผิดชอบแล้ว (ล็อกป้องกันบันทึกซ้ำซ้อน • หากระงับหรือลบบัญชีเดิมระบบจะปลดล็อกคืนให้อัตโนมัติ)
                    </p>
                  </div>
                );
              })()}

              {/* Conditional Network Affiliation (hidden & not required for pure District Scorers) */}
              {(formData.roles.includes(ROLES.NETWORK_ADMIN) ||
                (formData.roles.includes(ROLES.SCORER) && formData.assignedStage !== 'district')) && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <label className="text-emerald-900 font-bold text-xs sm:text-sm flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    <span>เลือกกลุ่มเครือข่ายที่รับผิดชอบ *</span>
                  </label>
                  <select
                    value={formData.network}
                    onChange={e => setFormData(prev => ({ ...prev, network: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 text-slate-800 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                    required={
                      formData.roles.includes(ROLES.NETWORK_ADMIN) ||
                      (formData.roles.includes(ROLES.SCORER) && formData.assignedStage !== 'district')
                    }
                  >
                    <option value="">-- เลือกกลุ่มเครือข่าย --</option>
                    {networks.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              )}

              {formData.roles.includes(ROLES.SCHOOL_ADMIN) && (
                <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
                  <label className="text-blue-900 font-bold text-xs sm:text-sm flex items-center gap-1.5">
                    <School className="w-4 h-4 text-blue-600" />
                    <span>เลือกโรงเรียนในสังกัด (หรือกรอกเอง)</span>
                  </label>
                  <input
                    type="text"
                    value={schoolSearch}
                    onChange={e => setSchoolSearch(e.target.value)}
                    placeholder="พิมพ์ค้นหาชื่อโรงเรียน / รหัสโรงเรียน..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                  />
                  <select
                    value={formData.schoolId}
                    onChange={e => handleSelectSchool(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-blue-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="">-- เลือกโรงเรียน ({filteredSchools.length} แห่ง) --</option>
                    {filteredSchools.map(s => {
                      const info = !editingUser ? schoolAdminStatusMap.get(s.id) : null;
                      return (
                        <option key={s.id} value={s.id}>
                          [{s.id}] {s.name} ({s.network}){info ? ` — [${info.badgeLabel}]` : ''}
                        </option>
                      );
                    })}
                  </select>
                  {!editingUser && formData.schoolId && schoolAdminStatusMap.get(formData.schoolId) && (() => {
                    const info = schoolAdminStatusMap.get(formData.schoolId);
                    const isPending = info.status === 'pending';
                    return (
                      <div className="p-3 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold font-prompt">
                            โรงเรียนนี้มีสถานะ &quot;{info.badgeLabel}&quot;: {info.user.displayName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {info.user.requestedGmail || info.user.linkedGmail || `ID: ${info.user.loginId || info.user.email}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {isPending && (
                            <button
                              type="button"
                              onClick={async () => {
                                await handleApprove(info.user);
                                setIsModalOpen(false);
                              }}
                              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              อนุมัติทันที
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await handleDeleteUser(info.user);
                            }}
                            className="px-3 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-bold text-[11px] cursor-pointer"
                          >
                            {isPending ? 'ยกเลิก / ลบคำขอ' : 'ลบรายการเดิมเพื่อตั้งใหม่'}
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={formData.schoolName}
                      onChange={e => setFormData(prev => ({ ...prev, schoolName: e.target.value }))}
                      placeholder="ชื่อโรงเรียน"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                    />
                    <select
                      value={formData.network}
                      onChange={e => setFormData(prev => ({ ...prev, network: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="">-- เครือข่ายสังกัด --</option>
                      {networks.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {(formData.roles.includes(ROLES.DISTRICT_ADMIN) || formData.roles.includes(ROLES.SUPER_ADMIN)) && (
                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs sm:text-sm text-sky-800 flex items-center gap-2 font-medium">
                  <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>สิทธิ์ครอบคลุมทั้งเขตพื้นที่การศึกษา (สพป.ยโสธร เขต ๑)</span>
                </div>
              )}

              {isActorSuperAdmin && formData.roles.includes(ROLES.DISTRICT_ADMIN) && !formData.roles.includes(ROLES.SUPER_ADMIN) && (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2.5">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.allowNetworkOverride)}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          allowNetworkOverride: e.target.checked,
                          overrideNetworks: e.target.checked ? prev.overrideNetworks : [],
                        }))
                      }
                      className="mt-1 w-4 h-4 rounded accent-amber-600 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <span className="block text-xs sm:text-sm font-extrabold font-prompt text-amber-900">
                        อนุญาตช่วยแก้ไขข้อมูลระดับเครือข่าย (กรณีฉุกเฉิน)
                      </span>
                      <span className="block text-[11px] font-sarabun text-amber-800/90 mt-0.5">
                        ค่าปกติแอดมินเขตฯ จะเข้าดูข้อมูลเครือข่ายได้แบบ Read-Only เท่านั้น เปิดสิทธิ์นี้ชั่วคราวเมื่อเครือข่ายต้องการความช่วยเหลือ และสามารถปิดคืนได้ทันที
                      </span>
                    </div>
                  </label>

                  {formData.allowNetworkOverride && (
                    <div className="pt-2 border-t border-amber-200/70 space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-1.5">
                        <span className="text-[11px] font-bold font-prompt text-amber-900">
                          ขอบเขตเครือข่ายที่อนุญาต (ไม่เลือกเลย = ทุกเครือข่าย):
                        </span>
                        {formData.overrideNetworks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, overrideNetworks: [] }))}
                            className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                          >
                            ล้างเพื่ออนุญาตทุกเครือข่าย
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                        {networks.map((net) => {
                          const picked = formData.overrideNetworks.includes(net);
                          return (
                            <button
                              key={net}
                              type="button"
                              onClick={() =>
                                setFormData((prev) => ({
                                  ...prev,
                                  overrideNetworks: picked
                                    ? prev.overrideNetworks.filter((n) => n !== net)
                                    : [...prev.overrideNetworks, net],
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                picked
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-white text-slate-600 border-amber-200 hover:border-amber-400'
                              }`}
                            >
                              {picked ? '✓ ' : ''}{net}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className={`px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                    isDistrictScorerModal && !editingUser
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSavingUser
                      ? 'กำลังบันทึก...'
                      : editingUser
                      ? 'บันทึกการแก้ไข'
                      : isDistrictScorerModal
                      ? 'แต่งตั้งเจ้าหน้าที่คะแนนเขต'
                      : 'สร้างบัญชีผู้ใช้'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <NetworkCredsPrintModal
        isOpen={isCredsPrintModalOpen}
        onClose={() => setIsCredsPrintModalOpen(false)}
        coverageRows={networkCoverageRows}
        generatedPasswords={generatedPasswords}
        districtName={settings?.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1'}
        academicYear={settings?.academicYear || '2569'}
        siteUrl={typeof window !== 'undefined' ? window.location.origin : 'https://silapa.web.app'}
      />

    </div>
  );
};

export default UserManagement;
