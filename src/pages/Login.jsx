import React, { useState, useMemo, useEffect } from 'react';
import { useAuth, getDefaultLanding, ROLES, getUserRoles } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { SCHOOLS_LIST } from '../data/schoolsData.js';
import { getDistrictScheduleStatus, getNetworkScheduleStatus } from '../utils/scheduleUtils';
import {
  buildNetworkDirectoryData,
  filterAndSortNetworkCards,
  buildNetworkHubLinks,
  getNetworkTheme,
  parseNetworkLabel,
  validateAccountNetworkMatch,
} from '../utils/networkHubUtils';
import silapaEmblem from '../assets/silapa74-emblem.webp';
import {
  LogIn, Key, Award, School, Building2, Building, CheckCircle2,
  Trophy, Calendar, Clock, Layers, ArrowRight, ArrowLeft, ShieldCheck,
  Eye, EyeOff, Sparkles, ClipboardCheck, AlertCircle, Lock, MapPin,
  Search, X
} from 'lucide-react';

const GoogleLogo = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.05 3.04l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.51 0-.72-.06-1.42-.19-2.09H12z" />
    <path fill="#4285F4" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.31-2.57c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.9v2.65C4.58 19.74 8.03 22 12 22z" />
    <path fill="#FBBC05" d="M6.32 13.76A5.97 5.97 0 0 1 6 12c0-.61.11-1.2.32-1.76V7.59H2.9A9.98 9.98 0 0 0 2 12c0 1.61.39 3.13 1.07 4.41l3.25-2.65z" />
    <path fill="#34A853" d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.03 2 4.58 4.26 2.9 7.59l3.42 2.65c.8-2.4 3.04-4.18 5.68-4.18z" />
  </svg>
);

const ROLE_LOGIN_CONFIG = {
  school: {
    badge: 'School Admin',
    title: 'แอดมินโรงเรียน',
    subtitle: 'เข้าสู่ระบบด้วยรหัสโรงเรียน + รหัสผ่านที่ตั้งไว้ หรือเข้าด้วย Gmail ที่ผูกไว้',
    label: 'รหัสโรงเรียน (10 หลัก) *',
    placeholder: 'ระบุรหัสโรงเรียน 10 หลัก (เช่น 1035430069)',
    passwordPlaceholder: 'ระบุรหัสผ่านที่ตั้งไว้ตอนสมัคร',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: School,
  },
  scorer: {
    badge: 'Scoring Officer',
    title: 'เจ้าหน้าที่กรอกคะแนน',
    subtitle: 'เข้าสู่ระบบเพื่อกรอกคะแนนในกิจกรรมที่ได้รับมอบหมาย',
    label: 'ชื่อผู้ใช้เจ้าหน้าที่กรอกคะแนน *',
    placeholder: 'ระบุชื่อผู้ใช้เจ้าหน้าที่กรอกคะแนน',
    passwordPlaceholder: 'ระบุรหัสผ่านเจ้าหน้าที่กรอกคะแนน',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: ClipboardCheck,
  },
  network: {
    badge: 'Network Admin',
    title: 'แอดมินศูนย์เครือข่าย',
    subtitle: 'เข้าสู่ระบบจัดการแข่งขันและคัดเลือกตัวแทนศูนย์เครือข่าย',
    label: 'ชื่อผู้ใช้แอดมินศูนย์เครือข่าย *',
    placeholder: 'ระบุชื่อผู้ใช้แอดมินเครือข่าย',
    passwordPlaceholder: 'ระบุรหัสผ่านแอดมินศูนย์เครือข่าย',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Building2,
  },
  district: {
    badge: 'District Admin',
    title: 'แอดมินระดับเขตพื้นที่',
    subtitle: 'เข้าสู่ระบบบริหารจัดการการแข่งขันระดับเขตพื้นที่',
    label: 'ชื่อผู้ใช้แอดมินระดับเขตพื้นที่ *',
    placeholder: 'ระบุชื่อผู้ใช้แอดมินเขตพื้นที่',
    passwordPlaceholder: 'ระบุรหัสผ่านแอดมินเขตพื้นที่',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Building,
  },
  super_admin: {
    badge: 'Super Admin',
    title: 'Super Admin',
    subtitle: 'เข้าสู่ระบบผู้ดูแลระบบสูงสุดและตั้งค่าทั้งหมด',
    label: 'ชื่อผู้ใช้ Super Admin *',
    placeholder: 'ระบุชื่อผู้ใช้ผู้ดูแลระบบสูงสุด',
    passwordPlaceholder: 'ระบุรหัสผ่านผู้ดูแลระบบสูงสุด',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: ShieldCheck,
  },
};

const Login = ({ setCurrentPath, currentPath = '' }) => {
  const { login, loginWithGoogle, logout, allUsers } = useAuth();
  const { settings, systemLocks, networkGroups, networkSchedules, schools, networkRegistrations } = useCompetition();
  const { addToast, alertDialog } = useToast();

  const allSchools = useMemo(
    () => (Array.isArray(schools) && schools.length > 0 ? schools : SCHOOLS_LIST),
    [schools]
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedHelperNetwork, setSelectedHelperNetwork] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [unregisteredSchool, setUnregisteredSchool] = useState(null);
  const [networkMismatchAccount, setNetworkMismatchAccount] = useState(null);
  const [roleMismatchAccount, setRoleMismatchAccount] = useState(null);
  const [gateSearch, setGateSearch] = useState('');

  const queryParams = useMemo(() => {
    const queryStr = currentPath.includes('?') ? currentPath.split('?')[1] : window.location.search;
    return new URLSearchParams(queryStr);
  }, [currentPath]);

  const selectedRole = queryParams.get('role') || '';
  const networkParam = (queryParams.get('network') || '').trim();
  const isExecutivePortal = selectedRole === 'district' || selectedRole === 'super_admin';
  const requiresNetworkSelection = !networkParam && !isExecutivePortal;

  useEffect(() => {
    setNetworkMismatchAccount(null);
    setUnregisteredSchool(null);
    setRoleMismatchAccount(null);
  }, [networkParam, selectedRole]);

  const schoolsInNetworkParam = useMemo(() => {
    if (!networkParam) return [];
    return allSchools
      .filter((s) => s.network === networkParam)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'th'));
  }, [allSchools, networkParam]);

  const gateNetworkCards = useMemo(() => {
    if (!requiresNetworkSelection) return [];
    const built = buildNetworkDirectoryData({
      networkGroups,
      schools: allSchools,
      networkSchedules,
      systemLocks,
      networkRegistrations,
    });
    return filterAndSortNetworkCards(built, {
      query: gateSearch,
      filter: 'all',
      sortMode: 'number',
    });
  }, [requiresNetworkSelection, networkGroups, allSchools, networkSchedules, systemLocks, networkRegistrations, gateSearch]);

  useEffect(() => {
    if (selectedRole !== 'network') {
      setSelectedHelperNetwork('');
      return;
    }
    if (networkParam) {
      setSelectedHelperNetwork(networkParam);
      const adminUser = (allUsers || []).find(
        (u) =>
          u.status !== 'rejected' &&
          u.network === networkParam &&
          getUserRoles(u).includes(ROLES.NETWORK_ADMIN)
      );
      if (adminUser) {
        setEmail(adminUser.loginId || adminUser.email || '');
        setPassword('');
      }
    }
  }, [selectedRole, networkParam, allUsers]);

  const roleConfig = ROLE_LOGIN_CONFIG[selectedRole] || {
    badge: 'Admin Portal',
    title: 'เข้าสู่ระบบผู้ดูแล',
    subtitle: 'เข้าสู่ระบบด้วยชื่อผู้ใช้/รหัสโรงเรียน หรือบัญชี Google (Gmail) ที่ผูกไว้',
    label: 'ชื่อผู้ใช้ / รหัสโรงเรียน *',
    placeholder: 'รหัสโรงเรียน 10 หลัก หรือชื่อผู้ใช้',
    passwordPlaceholder: 'ระบุรหัสผ่านของคุณ',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-100',
    icon: School,
  };
  const RoleFieldIcon = roleConfig.icon;

  const distSchedule = useMemo(() => getDistrictScheduleStatus(systemLocks), [systemLocks]);
  const isDistrictOpen = !!systemLocks?.districtCompetitionOpen;

  // All 18 networks sorted numerically for Option 2 Network Helper
  const allNetworksList = useMemo(() => {
    const fromSchools = SCHOOLS_LIST.map((s) => s.network).filter(Boolean);
    return [...new Set([...(networkGroups || []), ...fromSchools])].sort(
      (a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0)
    );
  }, [networkGroups]);

  // Matched appointed Network Admin when using Option 2 helper dropdown
  const helperNetworkAdmin = useMemo(() => {
    if (!selectedHelperNetwork) return null;
    return (allUsers || []).find(
      (u) =>
        u.status !== 'rejected' &&
        u.network === selectedHelperNetwork &&
        getUserRoles(u).includes(ROLES.NETWORK_ADMIN)
    ) || null;
  }, [allUsers, selectedHelperNetwork]);

  const helperNetSchedule = useMemo(
    () =>
      selectedHelperNetwork
        ? getNetworkScheduleStatus(networkSchedules, selectedHelperNetwork, systemLocks)
        : null,
    [networkSchedules, selectedHelperNetwork, systemLocks]
  );

  // Unified active network identity (from ?network= query OR helper dropdown)
  const activeNetworkName = networkParam || selectedHelperNetwork || '';
  const activeNetMeta = useMemo(() => parseNetworkLabel(activeNetworkName), [activeNetworkName]);
  const activeNetTheme = useMemo(() => getNetworkTheme(activeNetworkName), [activeNetworkName]);
  const activeNetSchedule = useMemo(
    () =>
      activeNetworkName
        ? getNetworkScheduleStatus(networkSchedules, activeNetworkName, systemLocks)
        : null,
    [networkSchedules, activeNetworkName, systemLocks]
  );
  const activeNetSchoolCount = useMemo(
    () =>
      activeNetworkName
        ? allSchools.filter((s) => s.network === activeNetworkName).length
        : 0,
    [allSchools, activeNetworkName]
  );

  const isActiveNetworkOpen = Boolean(
    activeNetSchedule?.isCompetitionOpen && activeNetSchedule?.stageMeta?.id !== 'inactive'
  );
  const isBlockedByInactiveNetwork = Boolean(
    networkParam &&
      selectedRole !== 'network' &&
      selectedRole !== 'district' &&
      selectedRole !== 'super_admin' &&
      !isActiveNetworkOpen
  );

  const showInactiveNetworkAlert = (netMeta, fullNetName, roleKey = selectedRole) => {
    const roleLabel =
      roleKey === 'scorer'
        ? 'เจ้าหน้าที่กรอกคะแนน'
        : roleKey === 'school'
          ? 'แอดมินโรงเรียน'
          : 'โรงเรียนหรือเจ้าหน้าที่';
    alertDialog({
      title: `กลุ่มเครือข่าย ${netMeta.displayName} ยังไม่เปิดการแข่งขัน`,
      message: `ขณะนี้กลุ่มเครือข่าย ${fullNetName} อยู่ในสถานะ "รอเปิด" ยังไม่สามารถเข้าสู่ระบบในฐานะ${roleLabel}ได้ กรุณารอแอดมินกลุ่มเครือข่ายเปิดการแข่งขันก่อน (หากท่านเป็นแอดมินเครือข่ายนี้ กรุณาเลือกสิทธิ์ "แอดมินศูนย์เครือข่าย" เพื่อเข้าเปิดระบบ)`,
      confirmText: 'รับทราบ',
      variant: 'warning',
    });
  };

  const handleSelectHelperNetwork = (netName) => {
    setSelectedHelperNetwork(netName);
    if (!netName) return;
    const adminUser = (allUsers || []).find(
      (u) =>
        u.status !== 'rejected' &&
        u.network === netName &&
        getUserRoles(u).includes(ROLES.NETWORK_ADMIN)
    );
    if (adminUser) {
      setEmail(adminUser.loginId || adminUser.email || '');
      setPassword('');
    }
  };

  // Check if current input matches a real school in Yasothon 1
  const matchedSchool = useMemo(() => {
    const trimmed = (email || '').trim();
    if (!trimmed) return null;
    return allSchools.find(s => s.id === trimmed || s.code === trimmed || s.name === trimmed);
  }, [allSchools, email]);

  const isSchoolNetworkMismatch = Boolean(
    networkParam && matchedSchool && matchedSchool.network && matchedSchool.network !== networkParam
  );

  const handleSchoolIdChange = (val) => {
    setEmail(val);
    setUnregisteredSchool(null);
    setNetworkMismatchAccount(null);
    setRoleMismatchAccount(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUnregisteredSchool(null);
    setNetworkMismatchAccount(null);
    setRoleMismatchAccount(null);

    if (isExecutivePortal && matchedSchool) {
      const msg =
        selectedRole === 'super_admin'
          ? 'ช่องทางนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบสูงสุด (Super Admin) ที่ได้รับแต่งตั้งเท่านั้น ไม่สามารถใช้รหัสโรงเรียนเข้าสู่ระบบได้'
          : 'ช่องทางนี้สงวนสิทธิ์เฉพาะแอดมินระดับเขตพื้นที่การศึกษาที่ได้รับแต่งตั้งเท่านั้น บัญชีโรงเรียนกรุณาเข้าสู่ระบบผ่านการ์ดกลุ่มเครือข่ายของท่าน';
      setRoleMismatchAccount({
        displayName: matchedSchool.name,
        actualRoleLabel: 'แอดมินโรงเรียน',
        actualNetwork: matchedSchool.network || '',
        suggestedPortal: 'school',
        message: msg,
      });
      addToast(msg, 'error');
      return;
    }

    if (isBlockedByInactiveNetwork) {
      showInactiveNetworkAlert(activeNetMeta, networkParam, selectedRole);
      return;
    }

    if (isSchoolNetworkMismatch) {
      const msg = `โรงเรียน${matchedSchool.name} สังกัดกลุ่มเครือข่าย ${matchedSchool.network} ไม่ใช่ ${networkParam} กรุณาเข้าสู่ระบบผ่านเครือข่ายของโรงเรียน`;
      addToast(msg, 'error');
      return;
    }

    const res = await login(email, password, { expectedPortalRole: selectedRole });
    if (res.success) {
      if (networkParam) {
        const netCheck = validateAccountNetworkMatch({
          user: res.user,
          expectedNetwork: networkParam,
          schools: allSchools,
        });
        if (!netCheck.ok) {
          logout();
          setNetworkMismatchAccount({
            displayName: res.user?.displayName || res.user?.schoolName || res.user?.email || '',
            actualNetwork: netCheck.actualNetwork,
          });
          addToast(netCheck.message, 'error');
          return;
        }
      }
      addToast(`เข้าสู่ระบบสำเร็จ: ${res.user?.displayName || ''}`, 'success');
      const target = getDefaultLanding(res.user);
      setCurrentPath(target);
    } else {
      if (res.roleMismatch) {
        setRoleMismatchAccount({
          displayName: res.accountSummary?.displayName || '',
          actualRoleLabel: res.actualRoleLabel || '',
          actualNetwork: res.accountSummary?.network || '',
          suggestedPortal: res.suggestedPortal || '',
          message: res.message,
        });
      } else if (res.needsSchoolRegistration && res.school && !isExecutivePortal) {
        setUnregisteredSchool(res.school);
      }
      addToast(res.message, 'error');
    }
  };

  const handleGoogleLogin = async () => {
    if (isGoogleLoading) return;
    if (isBlockedByInactiveNetwork) {
      showInactiveNetworkAlert(activeNetMeta, networkParam, selectedRole);
      return;
    }
    setNetworkMismatchAccount(null);
    setRoleMismatchAccount(null);
    setIsGoogleLoading(true);
    try {
      const res = await loginWithGoogle({ expectedPortalRole: selectedRole });
      if (res.success) {
        if (networkParam) {
          const netCheck = validateAccountNetworkMatch({
            user: res.user,
            expectedNetwork: networkParam,
            schools: allSchools,
          });
          if (!netCheck.ok) {
            logout();
            setNetworkMismatchAccount({
              displayName: res.user?.displayName || res.user?.schoolName || res.user?.email || '',
              actualNetwork: netCheck.actualNetwork,
            });
            addToast(netCheck.message, 'error');
            return;
          }
        }
        addToast(`เข้าสู่ระบบด้วย Gmail สำเร็จ: ${res.user?.displayName || ''}`, 'success');
        setCurrentPath(getDefaultLanding(res.user));
      } else if (res.roleMismatch) {
        setRoleMismatchAccount({
          displayName: res.accountSummary?.displayName || '',
          actualRoleLabel: res.actualRoleLabel || '',
          actualNetwork: res.accountSummary?.network || '',
          suggestedPortal: res.suggestedPortal || '',
          message: res.message,
        });
        addToast(res.message, 'error');
      } else if (res.message) {
        addToast(res.message, 'warning');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // GATE 1: Require picking a network card before School / Network / Scorer login
  if (requiresNetworkSelection) {
    const rolePathSuffix = selectedRole ? `role=${selectedRole}&` : '';
    const buildCardTarget = (netName) =>
      selectedRole
        ? `/login?${rolePathSuffix}network=${encodeURIComponent(netName)}`
        : buildNetworkHubLinks(netName).hub;

    return (
      <div className="w-full py-2 sm:py-4 space-y-5 font-trirong">
        <section className="rounded-4xl bg-white/75 backdrop-blur-2xl border border-white/85 ring-1 ring-inset ring-white/60 shadow-[0_22px_55px_-20px_rgba(15,44,103,0.18)] p-5 sm:p-7 space-y-5">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPath('/')}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 hover:bg-blue-50 text-slate-700 border border-slate-200/90 text-xs font-bold font-prompt cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>กลับหน้าแรก</span>
                </button>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-extrabold font-prompt ${roleConfig.badgeClass}`}>
                  <RoleFieldIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{selectedRole ? roleConfig.title : 'เลือกกลุ่มเครือข่ายก่อนเข้าสู่ระบบ'}</span>
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black font-prompt text-slate-900">
                เลือกกลุ่มเครือข่ายของท่านก่อนเข้าสู่ระบบ
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 font-sarabun">
                ระบบล็อกโรงเรียนและบัญชีเจ้าหน้าที่ไว้ตามสังกัดเครือข่าย กรุณาเลือกการ์ดกลุ่มเครือข่ายที่ถูกต้องเพื่อป้องกันการเข้าผิดกลุ่ม
              </p>
            </div>

            {/* Smart Search */}
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={gateSearch}
                onChange={(e) => setGateSearch(e.target.value)}
                placeholder="ค้นหาชื่อโรงเรียน / รหัส 10 หลัก / เครือข่าย..."
                className="w-full pl-10 pr-9 py-2.5 rounded-full bg-white/95 border border-slate-200/90 text-xs sm:text-sm font-sarabun text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 shadow-xs"
              />
              {gateSearch && (
                <button
                  type="button"
                  onClick={() => setGateSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 18 Network Cards Grid */}
          {gateNetworkCards.length === 0 ? (
            <div className="rounded-4xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500 font-sarabun space-y-2">
              <p>ไม่พบโรงเรียนหรือกลุ่มเครือข่ายที่ตรงกับ &quot;{gateSearch}&quot;</p>
              <button
                type="button"
                onClick={() => setGateSearch('')}
                className="px-4 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold font-prompt text-blue-700 hover:bg-blue-50 cursor-pointer"
              >
                แสดงทั้ง 18 เครือข่าย
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
              {gateNetworkCards.map((c) => {
                const netTheme = getNetworkTheme(c.netName);
                const matchedSchools = c.matchedSchools || [];
                const allowInactiveEntry = selectedRole === 'network';
                const isBlockedInactive = !c.isActive && !allowInactiveEntry;
                return (
                  <button
                    key={c.netName}
                    type="button"
                    onClick={() => {
                      if (isBlockedInactive) {
                        showInactiveNetworkAlert(
                          { displayName: c.displayName },
                          c.netName,
                          selectedRole
                        );
                        return;
                      }
                      setCurrentPath(buildCardTarget(c.netName));
                    }}
                    className={`group relative overflow-hidden text-left rounded-3xl p-4 sm:p-5 backdrop-blur-xl border-2 transition-all duration-250 flex flex-col justify-between gap-3 cursor-pointer hover:-translate-y-1 ${netTheme.cardBg} ${
                      c.isActive
                        ? `${netTheme.cardBorderActive} ${netTheme.cardShadowActive}`
                        : `${netTheme.cardBorder} ${netTheme.cardShadow}`
                    }`}
                  >
                    {/* Decorative color glow orb */}
                    <div
                      className={`pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full blur-2xl transition-transform duration-300 group-hover:scale-125 ${netTheme.orbGlow}`}
                    />

                    <div className="relative z-10 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-11 h-11 rounded-2xl font-extrabold text-base flex items-center justify-center shrink-0 bg-gradient-to-br ${netTheme.emblemGradient} text-white shadow-md ring-2 ring-white/80 group-hover:scale-105 transition-transform`}
                          >
                            {c.numberBadge || <Building2 className="w-5 h-5" />}
                          </div>
                          <span className={`text-xs font-extrabold ${netTheme.accentText}`}>
                            เครือข่ายที่ {c.numberBadge || '-'}
                          </span>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border shadow-2xs ${
                            c.isActive
                              ? c.status.stageMeta.badgeClass
                              : 'bg-white/90 text-slate-600 border-slate-200/90'
                          }`}
                        >
                          {c.isActive ? (
                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${c.status.stageMeta.dotClass}`} />
                              <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${c.status.stageMeta.dotClass}`} />
                            </span>
                          ) : (
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                          )}
                          <span>{c.isActive ? c.status.stageMeta.label : 'รอเปิด'}</span>
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words">
                        {c.displayName}
                      </h3>

                      {matchedSchools.length > 0 && gateSearch.trim() && (
                        <div className="px-2.5 py-1.5 rounded-2xl bg-white/90 border border-blue-200 text-[11px] text-blue-900 flex items-center gap-1.5 shadow-2xs">
                          <School className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="break-words font-semibold">
                            พบ: {matchedSchools[0].name}
                            {matchedSchools.length > 1 ? ` (+${matchedSchools.length - 1})` : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className={`relative z-10 pt-2.5 border-t ${netTheme.dividerBorder} flex items-center justify-between gap-2 text-xs`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/85 border border-white text-slate-700 font-semibold shadow-2xs shrink-0">
                        <School className={`w-3.5 h-3.5 ${netTheme.accentText}`} />
                        <span>{c.schoolCount} โรงเรียน</span>
                      </span>
                      {isBlockedInactive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 text-slate-500 border border-slate-200/90 text-[11px] font-bold shrink-0">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>ยังไม่เปิดระบบ</span>
                        </span>
                      ) : !c.isActive && allowInactiveEntry ? (
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold border shadow-2xs transition-all shrink-0 ${netTheme.softPill}`}>
                          <span>แอดมินเข้าเปิดระบบ</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold transition-all shrink-0 ${netTheme.ctaPill}`}>
                          <span>เข้าสู่ระบบ</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Discreet District & Super Admin Entry Bar */}
          <div className="pt-3 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs font-prompt">
            <span className="text-slate-500 font-sarabun">
              สำหรับผู้ดูแลระดับเขตพื้นที่การศึกษา / ผู้ดูแลระบบสูงสุด:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPath('/login?role=district')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold cursor-pointer transition-colors"
              >
                <Building className="w-3.5 h-3.5" />
                <span>เข้าสู่ระบบแอดมินเขตพื้นที่</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentPath('/login?role=super_admin')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Super Admin</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-[960px] mx-auto min-h-[calc(100vh-110px)] flex items-center justify-center py-2 px-3 sm:px-4">
      <div className="relative w-full rounded-[30px] overflow-hidden bg-white shadow-[0_28px_70px_-20px_rgba(15,44,103,0.22),0_0_0_1px_rgba(226,232,240,0.9)] grid grid-cols-1 lg:grid-cols-2 items-stretch">

        {/* ── LEFT COLUMN: Light-Luxury Pearl & Sky Showcase ── */}
        <div className="bg-gradient-to-br from-[#F8FBFF] via-[#EDF5FF] to-[#E6F1FF] text-slate-800 p-5 sm:p-7 border-b lg:border-b-0 lg:border-r border-slate-200/70 relative flex flex-col justify-between gap-4 overflow-hidden">
          {/* Soft Pearl / Gold Radial Backlight */}
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-72 bg-amber-200/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-16 w-64 h-64 bg-sky-300/25 rounded-full blur-3xl pointer-events-none" />

          {/* Top Editorial Crest Showcase */}
          <div className="relative z-10 flex flex-col items-center text-center gap-2 pt-1">
            <div className="relative flex items-center justify-center py-1">
              {/* Concentric Subtle Halo Rings */}
              <div className="w-44 h-44 sm:w-48 sm:h-48 rounded-full border border-amber-300/35 bg-white/45 backdrop-blur-xs shadow-[0_0_45px_rgba(251,191,36,0.18)] absolute pointer-events-none" />
              <div className="w-52 h-52 sm:w-56 sm:h-56 rounded-full border border-sky-200/45 absolute pointer-events-none" />
              <img
                src={silapaEmblem}
                alt="การแข่งขันศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ สพป.ยโสธร เขต ๑"
                className="relative z-10 max-h-[190px] sm:max-h-[210px] w-auto mx-auto object-contain drop-shadow-[0_14px_26px_rgba(15,44,103,0.16)]"
              />
            </div>

            <p className="text-[10.5px] font-bold tracking-[0.12em] uppercase text-amber-700/90 font-prompt flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
              <span>ศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔ • สพป.ยโสธร เขต ๑</span>
            </p>
          </div>

          {/* Network Identity Showcase Card OR Default Date Card */}
          <div className="relative z-10">
            {activeNetworkName ? (
              <div
                className={`relative overflow-hidden rounded-3xl p-4 sm:p-5 text-white bg-gradient-to-br ${activeNetTheme.heroGradient} ${activeNetTheme.heroShadow} border border-white/30 space-y-3`}
              >
                <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
                <div className="relative z-10 flex items-center gap-3.5">
                  <div className={`w-14 h-14 rounded-2xl bg-white/95 ${activeNetTheme.emblemText} font-prompt font-black text-2xl shadow-md ring-4 ring-white/25 flex items-center justify-center shrink-0`}>
                    {activeNetMeta.numberBadge || <Building2 className="w-7 h-7" />}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-[10.5px] font-bold font-prompt text-white">
                      <Sparkles className="w-3 h-3 text-amber-200 shrink-0" />
                      <span>กลุ่มเครือข่ายที่ {activeNetMeta.numberBadge || '-'}</span>
                    </span>
                    <h3 className="text-lg sm:text-xl font-black font-prompt text-white leading-snug break-words">
                      {activeNetMeta.displayName}
                    </h3>
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-1 gap-1.5 text-[11.5px] font-sarabun bg-white/15 backdrop-blur-xs border border-white/20 rounded-2xl px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-white/90">
                      <Calendar className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                      <span className="font-semibold">
                        {activeNetSchedule?.competitionDateText || 'รอเครือข่ายกำหนดวันแข่งขัน'}
                      </span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/95 text-slate-800 text-[10px] font-extrabold font-prompt shrink-0">
                      {activeNetSchedule?.isCompetitionOpen && activeNetSchedule?.stageMeta?.id !== 'inactive'
                        ? activeNetSchedule.stageMeta.label
                        : 'รอเปิดระบบ'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-white/90 truncate">
                    <MapPin className="w-3.5 h-3.5 text-rose-200 shrink-0" />
                    <span className="truncate">
                      {activeNetSchedule?.venueName || 'สนามแข่งประจำกลุ่มเครือข่าย'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-white/90">
                    <School className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                    <span>โรงเรียนในสังกัด {activeNetSchoolCount} แห่ง</span>
                  </div>
                </div>

                <p className="relative z-10 text-[11px] font-sarabun text-white/90 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span>กรุณาตรวจสอบชื่อกลุ่มเครือข่ายก่อนเข้าสู่ระบบ</span>
                </p>
              </div>
            ) : (
              <div className="relative overflow-hidden p-4 rounded-2xl bg-white/90 backdrop-blur-md border border-white shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14),0_0_0_1px_rgba(226,232,240,0.8)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-prompt border ${isDistrictOpen
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}>
                    {isDistrictOpen ? <Trophy className="w-3 h-3 text-amber-500" /> : <Building2 className="w-3 h-3" />}
                    <span>{isDistrictOpen ? 'ระดับเขตพื้นที่การศึกษา' : 'ระดับศูนย์เครือข่าย'}</span>
                  </span>
                </div>

                <h3 className="text-[14px] sm:text-[15px] font-extrabold font-prompt text-slate-900 leading-snug">
                  {isDistrictOpen
                    ? 'การแข่งขันศิลปหัตถกรรมนักเรียน ระดับเขตพื้นที่'
                    : 'การแข่งขันศิลปหัตถกรรมนักเรียน ระดับศูนย์เครือข่าย'}
                </h3>

                {/* Clean Highlighted Competition Date Box */}
                <div className="px-3 py-2.5 rounded-xl bg-slate-50/90 border border-slate-100 flex items-center gap-2.5">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isDistrictOpen ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                    }`}>
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] text-slate-500 font-sarabun leading-none">
                      วันแข่งขัน
                    </p>
                    <p className="text-xs sm:text-[13px] font-bold font-prompt text-slate-900 mt-1">
                      {isDistrictOpen
                        ? (settings?.districtDate || '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙')
                        : (settings?.networkDate || '๑ – ๑๐ พฤศจิกายน ๒๕๖๙')}
                    </p>
                  </div>
                </div>

                {/* Concise Status Hairline */}
                <div className="pt-0.5 flex items-center gap-1.5 text-[11px] font-sarabun">
                  {isDistrictOpen ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-emerald-700 font-medium">
                        เปิดรับโอนตัวแทนจากศูนย์เครือข่ายเข้าสู่ระดับเขตแล้ว
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="text-slate-600">
                        <strong className="text-amber-700">ระดับเขตพื้นที่:</strong> ปิดไว้ชั่วคราว รอศูนย์เครือข่ายแข่งเสร็จ
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Minimal Bottom Strip */}
          <div className="relative z-10 pt-1 flex items-center justify-between gap-2 text-[11px] font-sarabun">
            <div className="flex items-center gap-1.5 text-slate-600">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                รับสมัครเขต:{' '}
                <strong className={distSchedule.registration.isOpen ? 'text-emerald-700' : 'text-rose-600'}>
                  {distSchedule.registration.statusLabel}
                </strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCurrentPath('/competitions')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-[#0F2C67] text-slate-700 hover:text-white border border-slate-200/90 font-bold font-prompt text-[11px] transition-all shadow-xs cursor-pointer"
            >
              <Layers className="w-3 h-3" />
              <span>รายการแข่งขัน</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* ── RIGHT COLUMN: Executive Minimal Login Form ── */}
        <div className="bg-white p-5 sm:p-7 space-y-3.5 flex flex-col justify-center">

          {networkParam && (
            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setCurrentPath(`/network-hub?network=${encodeURIComponent(networkParam)}`)}
                className={`inline-flex items-center gap-1 text-[11.5px] font-bold font-prompt hover:underline cursor-pointer ${activeNetTheme.accentText}`}
              >
                <span>← กลับหน้าเครือข่าย {activeNetMeta.displayName}</span>
              </button>
            </div>
          )}

          {/* Executive Header */}
          <div className="text-center space-y-1.5">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold tracking-[0.14em] uppercase font-prompt ${roleConfig.badgeClass}`}>
              <RoleFieldIcon className="w-3 h-3 shrink-0" />
              <span>{roleConfig.badge}</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-prompt tracking-tight">
              {roleConfig.title}
            </h2>
            {activeNetworkName && (
              <div className="flex justify-center pt-0.5">
                <span className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-xs sm:text-[13px] font-extrabold font-prompt shadow-2xs ${activeNetTheme.badgeClass}`}>
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    กลุ่มเครือข่ายที่ {activeNetMeta.numberBadge || '-'} • {activeNetMeta.displayName}
                  </span>
                </span>
              </div>
            )}
            <p className="text-xs text-slate-500 font-sarabun">
              {roleConfig.subtitle}
            </p>
          </div>

          {/* Executive Portal Strict Access Notice */}
          {isExecutivePortal && (
            <div className={`p-3 rounded-2xl border text-xs font-sarabun flex items-start gap-2.5 ${
              selectedRole === 'super_admin'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-indigo-50 border-indigo-200 text-indigo-900'
            }`}>
              <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${selectedRole === 'super_admin' ? 'text-amber-600' : 'text-indigo-600'}`} />
              <p className="leading-relaxed">
                {selectedRole === 'super_admin'
                  ? 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบสูงสุด (Super Admin) ที่ได้รับแต่งตั้งเท่านั้น — บัญชีแอดมินเขต แอดมินเครือข่าย โรงเรียน และกรรมการไม่สามารถเข้าผ่านหน้านี้ได้'
                  : 'สงวนสิทธิ์เฉพาะแอดมินระดับเขตพื้นที่การศึกษาที่ได้รับแต่งตั้งเท่านั้น — บัญชีแอดมินเครือข่าย แอดมินโรงเรียน และกรรมการไม่สามารถเข้าผ่านหน้านี้ได้'}
              </p>
            </div>
          )}

          {/* Role Mismatch Denial Alert Card */}
          {roleMismatchAccount && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 space-y-2.5 text-xs font-sarabun">
              <div className="flex items-start gap-2 text-rose-900">
                <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold font-prompt">ปฏิเสธการเข้าสู่ระบบ (สิทธิ์ไม่ตรงกับช่องทาง)</p>
                  {roleMismatchAccount.displayName && (
                    <p>
                      บัญชี <strong>{roleMismatchAccount.displayName}</strong>
                      {roleMismatchAccount.actualRoleLabel ? ` (${roleMismatchAccount.actualRoleLabel})` : ''}
                    </p>
                  )}
                  <p className="leading-relaxed">{roleMismatchAccount.message}</p>
                </div>
              </div>
              {roleMismatchAccount.suggestedPortal && (
                <button
                  type="button"
                  onClick={() => {
                    const nextParams = new URLSearchParams();
                    nextParams.set('role', roleMismatchAccount.suggestedPortal);
                    if (
                      roleMismatchAccount.actualNetwork &&
                      ['network', 'school', 'scorer'].includes(roleMismatchAccount.suggestedPortal)
                    ) {
                      nextParams.set('network', roleMismatchAccount.actualNetwork);
                    }
                    setCurrentPath(`/login?${nextParams.toString()}`);
                  }}
                  className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold font-prompt text-xs cursor-pointer transition-colors"
                >
                  ไปหน้าเข้าสู่ระบบสำหรับ{roleMismatchAccount.actualRoleLabel || 'บทบาทของคุณ'} →
                </button>
              )}
            </div>
          )}

          {/* Inactive Network Warning Banner (for direct URL access by School / Scorer) */}
          {isBlockedByInactiveNetwork && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-sarabun flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold font-prompt">
                  กลุ่มเครือข่าย {activeNetMeta.displayName} ยังไม่เปิดการแข่งขัน
                </p>
                <p className="leading-relaxed">
                  ยังอยู่ในสถานะ &quot;รอเปิด&quot; กรุณารอแอดมินกลุ่มเครือข่ายเปิดการแข่งขันก่อน หรือหากท่านเป็นแอดมินเครือข่าย{' '}
                  <button
                    type="button"
                    onClick={() => setCurrentPath(`/login?role=network&network=${encodeURIComponent(networkParam)}`)}
                    className="font-bold font-prompt text-amber-800 underline cursor-pointer"
                  >
                    คลิกเข้าสู่ระบบแอดมินเครือข่ายที่นี่
                  </button>
                </p>
              </div>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">

            {/* Network-scoped School Picker when coming from a Network Hub as School Admin */}
            {networkParam && selectedRole === 'school' && schoolsInNetworkParam.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-slate-700 block font-bold text-xs font-sarabun">
                  เลือกโรงเรียนในกลุ่มเครือข่าย {networkParam}
                </label>
                <div className="relative">
                  <School className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-600 pointer-events-none" />
                  <select
                    value={matchedSchool && matchedSchool.network === networkParam ? matchedSchool.id : ''}
                    onChange={(e) => {
                      if (e.target.value) handleSchoolIdChange(e.target.value);
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-blue-50/60 border border-blue-200/90 text-slate-800 text-xs sm:text-sm font-sarabun focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="">— เลือกโรงเรียนเพื่อกรอกรหัส 10 หลักอัตโนมัติ —</option>
                    {schoolsInNetworkParam.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.name} ({sch.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Option 2 Helper: Optional 18-Network Dropdown (hidden when already inside a specific network) */}
            {selectedRole === 'network' && !networkParam && (
              <div className="space-y-1.5">
                <label className="text-slate-700 block font-bold text-xs font-sarabun">
                  เลือกกลุ่มเครือข่าย (ตัวช่วยกรอกชื่อผู้ใช้ — ไม่บังคับ)
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 pointer-events-none" />
                  <select
                    value={selectedHelperNetwork}
                    onChange={(e) => handleSelectHelperNetwork(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/90 text-slate-800 text-xs sm:text-sm font-sarabun focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="">— เลือกกลุ่มเครือข่ายเพื่อดึงชื่อผู้ใช้ หรือพิมพ์เองด้านล่าง —</option>
                    {allNetworksList.map((net) => (
                      <option key={net} value={net}>
                        กลุ่มเครือข่าย {net}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedHelperNetwork && (allUsers || []).length > 0 && (
                  helperNetworkAdmin ? (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-emerald-800 font-sarabun min-w-0 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">
                          แอดมิน: <strong className="font-prompt">{helperNetworkAdmin.displayName}</strong>
                        </span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-mono text-[10.5px] font-bold shrink-0">
                        {helperNetworkAdmin.loginId || helperNetworkAdmin.email}
                      </span>
                    </div>
                  ) : (
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-sarabun flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>ยังไม่ได้แต่งตั้งบัญชีแอดมินสำหรับกลุ่มนี้ สามารถพิมพ์ชื่อผู้ใช้ด้านล่าง หรือเข้าด้วย Google (Gmail) ที่ผูกไว้ได้</span>
                    </div>
                  )
                )}
              </div>
            )}

            {/* Username / School ID Field */}
            <div>
              <label className="text-slate-700 block mb-1.5 font-bold text-xs font-sarabun">
                {roleConfig.label}
              </label>
              <div className="relative">
                <RoleFieldIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  list={!selectedRole || selectedRole === 'school' ? 'schools-login-list' : undefined}
                  value={email}
                  onChange={(e) => handleSchoolIdChange(e.target.value)}
                  placeholder={roleConfig.placeholder}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-slate-50/60 border border-slate-200/90 text-slate-800 text-xs sm:text-sm shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 focus:bg-white font-sarabun transition-all"
                  required
                  autoComplete="off"
                />
              </div>

              {/* Datalist for autocomplete (strictly scoped to selected network when set) */}
              <datalist id="schools-login-list">
                {(networkParam ? schoolsInNetworkParam : allSchools).map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name} ({sch.network}) — รหัส {sch.id}
                  </option>
                ))}
              </datalist>

              {/* Mismatched Authenticated Account Banner */}
              {networkMismatchAccount && (
                <div className="mt-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-2 text-xs font-sarabun">
                  <div className="flex items-start gap-2 text-rose-900">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      บัญชี <strong>{networkMismatchAccount.displayName}</strong> สังกัดกลุ่มเครือข่าย{' '}
                      <strong>{networkMismatchAccount.actualNetwork}</strong> ไม่ใช่ <strong>{networkParam}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPath(
                        `/login?role=${selectedRole || 'school'}&network=${encodeURIComponent(networkMismatchAccount.actualNetwork)}`
                      )
                    }
                    className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold font-prompt text-xs cursor-pointer transition-colors"
                  >
                    ไปหน้าเข้าสู่ระบบเครือข่าย {networkMismatchAccount.actualNetwork} →
                  </button>
                </div>
              )}

              {/* Live Matched School Preview / Mismatch Warning (hidden on District & Super Admin portals) */}
              {!isExecutivePortal && matchedSchool && isSchoolNetworkMismatch ? (
                <div className="mt-1.5 px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-bold font-prompt block">
                        โรงเรียน{matchedSchool.name} ไม่อยู่ในเครือข่าย {networkParam}
                      </span>
                      <span className="text-[11px] block mt-0.5">
                        โรงเรียนนี้สังกัดกลุ่มเครือข่าย <strong>{matchedSchool.network}</strong> กรุณาเข้าสู่ระบบผ่านเครือข่ายที่ถูกต้อง
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPath(
                        `/login?role=${selectedRole || 'school'}&network=${encodeURIComponent(matchedSchool.network)}`
                      )
                    }
                    className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold font-prompt text-[11.5px] cursor-pointer transition-colors"
                  >
                    ไปหน้าเข้าสู่ระบบเครือข่าย {matchedSchool.network} →
                  </button>
                </div>
              ) : !isExecutivePortal && matchedSchool ? (
                <div className="mt-1.5 px-3 py-2 rounded-xl bg-blue-50/90 border border-blue-200 text-xs text-blue-900 space-y-1.5 animate-fadeIn">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800 font-prompt block truncate">{matchedSchool.name}</span>
                        <span className="text-slate-500 text-[10.5px] block">{matchedSchool.network} • {matchedSchool.district}</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10.5px] font-bold font-prompt shrink-0">
                      {matchedSchool.id}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-blue-200/70 text-[11px]">
                    <span className="text-slate-600">เข้าใช้งานครั้งแรก?</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPath(
                          `/register-admin?schoolId=${matchedSchool.id}&network=${encodeURIComponent(matchedSchool.network)}`
                        )
                      }
                      className="font-bold text-blue-700 hover:underline font-prompt cursor-pointer"
                    >
                      สมัครแอดมินโรงเรียน →
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {!isExecutivePortal && unregisteredSchool && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs font-sarabun">
                <div className="flex items-start gap-2 text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    โรงเรียน <strong>{unregisteredSchool.name}</strong> ยังไม่มีบัญชีที่อนุมัติแล้ว หรือรหัสผ่านไม่ถูกต้อง — หากยังไม่เคยสมัคร กรุณาสมัครแอดมินโรงเรียนเพื่อรอแอดมินอนุมัติ
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPath(
                      `/register-admin?schoolId=${unregisteredSchool.id}${
                        unregisteredSchool.network ? `&network=${encodeURIComponent(unregisteredSchool.network)}` : ''
                      }`
                    )
                  }
                  className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold font-prompt text-xs cursor-pointer transition-colors"
                >
                  สมัครแอดมินโรงเรียน {unregisteredSchool.name} ({unregisteredSchool.id}) →
                </button>
              </div>
            )}

            {/* Password Field */}
            <div>
              <label className="text-slate-700 block mb-1.5 font-bold text-xs font-sarabun flex items-center justify-between">
                <span>รหัสผ่าน *</span>
              </label>
              <div className="relative">
                <Key className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={roleConfig.passwordPlaceholder}
                  className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-slate-50/60 border border-slate-200/90 text-slate-800 text-xs sm:text-sm shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 focus:bg-white font-sarabun transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Executive Gradient Submit Button */}
            <div className="pt-1 space-y-2.5">
              <button
                type="submit"
                className={`w-full py-3 rounded-2xl bg-gradient-to-r ${activeNetworkName
                  ? activeNetTheme.submitGradient
                  : 'from-[#0F2C67] via-[#1D4ED8] to-[#0284C7] hover:from-[#0A204D] hover:via-[#1E40AF] hover:to-[#0369A1]'
                  } hover:brightness-105 text-white font-bold text-sm transition-all shadow-[0_12px_24px_-8px_rgba(29,78,216,0.4)] cursor-pointer flex items-center justify-center gap-2 font-prompt`}
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {activeNetworkName ? `เข้าสู่ระบบ • ${activeNetMeta.displayName}` : 'เข้าสู่ระบบ'}
                </span>
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200/80" />
                <span className="px-2.5 text-[11px] font-sarabun text-slate-400">หรือเข้าด้วยบัญชีที่ผูกไว้</span>
                <div className="flex-grow border-t border-slate-200/80" />
              </div>

              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 font-prompt disabled:opacity-60"
              >
                <GoogleLogo />
                <span>{isGoogleLoading ? 'กำลังเชื่อมต่อ Google...' : 'เข้าสู่ระบบด้วย Google (Gmail)'}</span>
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-center text-slate-400 font-sarabun">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>ระบบจะคงการเข้าสู่ระบบไว้จนกว่าคุณจะกดออกจากระบบ (หากยังไม่ได้ผูก Gmail สามารถกดปุ่มผูก Gmail ได้หลังล็อกอินด้วยรหัสผ่าน)</span>
              </p>
            </div>

          </form>

          {/* Footer Link */}
          <div className="pt-2.5 border-t border-slate-100 text-center">
            {isExecutivePortal ? (
              <p className="text-slate-500 text-xs font-sarabun">
                สำหรับแอดมินเครือข่าย / แอดมินโรงเรียน:{' '}
                <button
                  type="button"
                  onClick={() => setCurrentPath('/')}
                  className="text-blue-700 font-bold hover:underline cursor-pointer font-prompt"
                >
                  กลับไปเลือกกลุ่มเครือข่าย →
                </button>
              </p>
            ) : (
              <p className="text-slate-500 text-xs font-sarabun">
                โรงเรียนเข้าใช้งานครั้งแรก?{' '}
                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams();
                    if (matchedSchool?.id && !isSchoolNetworkMismatch) params.set('schoolId', matchedSchool.id);
                    const regNet = matchedSchool && !isSchoolNetworkMismatch ? matchedSchool.network : networkParam;
                    if (regNet) params.set('network', regNet);
                    const qs = params.toString();
                    setCurrentPath(qs ? `/register-admin?${qs}` : '/register-admin');
                  }}
                  className="text-blue-700 font-bold hover:underline cursor-pointer font-prompt"
                >
                  สมัครแอดมินโรงเรียน (ใช้รหัสโรงเรียน 10 หลัก)
                </button>
              </p>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default Login;

