import React, { useState, useMemo, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth, ROLES } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Building, Trophy, Users, Award, CheckCircle2,
  Calendar, MapPin, Search, Filter, Palette,
  Sparkles, ChevronRight, Lock, Save, Edit3,
  ExternalLink, Layers, ShieldCheck, Printer, BarChart3,
  Plus, Trash2, School, Building2, UserPlus, Key, Mail,
  User, X, AlertCircle, Phone, Clock, Ban, UserCheck
} from 'lucide-react';
import CompetitionPrintModal from '../components/CompetitionPrintModal';
import SystemLocksControl from '../components/SystemLocksControl';
import { getNetworkScheduleStatus } from '../utils/scheduleUtils';
import {
  COMPETITION_GROUPS,
  GROUP_VENUE_MAP,
  GRADE_LEVELS,
  COMPETITION_STAGES,
  getCompetitionStageMeta,
} from '../data/mockData';

const DistrictManagement = ({ setCurrentPath, currentPath }) => {
  const {
    competitions, enabledCompetitions, directDistrictCompetitions, participants, networkRegistrations, results, networkResults, committees,
    updateParticipant, deleteParticipant, saveResult, settings,
    systemLocks, networkSchedules, setDistrictCompetitionOpen,
    schools, networkGroups, addSchool, updateSchool, deleteSchool,
    addNetworkGroup, deleteNetworkGroup,
    addCompetition, updateCompetition, deleteCompetition,
    toggleCompetitionEnabled, toggleCompetitionDirectDistrictReg, bulkToggleCompetitionsEnabled,
  } = useCompetition();

  const {
    user, effectiveRole, can, isDistrictAdmin, isSuperAdmin,
    allUsers, appointNetworkAdmin, deleteAppointedUser
  } = useAuth();
  
  const { addToast } = useToast();

  // Read initial tab from currentPath or URL query
  const getTabFromUrl = (pathString) => {
    if (typeof window === 'undefined') return 'schools';
    const target = pathString || window.location.pathname + window.location.search;
    const search = target.includes('?') ? target.split('?')[1] : '';
    if (search) {
      const params = new URLSearchParams(search);
      const tabParam = params.get('tab');
      if (['schools', 'networks', 'competitions', 'representatives', 'scoring', 'schedule'].includes(tabParam)) {
        return tabParam;
      }
    }
    return 'schools';
  };

  const [activeTab, setActiveTab] = useState(() => getTabFromUrl(currentPath)); // 'schools' | 'networks' | 'competitions' | 'representatives' | 'scoring'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNetwork, setSelectedNetwork] = useState('ALL');

  // Sync tab with external navigation or URL change
  useEffect(() => {
    const urlTab = getTabFromUrl(currentPath);
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [currentPath]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (setCurrentPath) {
      setCurrentPath(`/district?tab=${tab}`);
    }
  };


  // Networks list (sorted numerically 1 to 18)
  const allNetworksList = useMemo(() => {
    const fromSchools = schools.map(s => s.network).filter(Boolean);
    const combined = [...new Set([...networkGroups, ...fromSchools])];
    return combined.sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
  }, [schools, networkGroups]);

  // -------------------------------------------------------------
  // MODAL / FORM STATES
  // -------------------------------------------------------------
  // School Form Modal
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [editingSchoolId, setEditingSchoolId] = useState(null);
  const [schoolForm, setSchoolForm] = useState({ name: '', code: '', network: '', phone: '', address: '' });

  // Network Modal
  const [newNetworkName, setNewNetworkName] = useState('');
  const [showAddNetworkInput, setShowAddNetworkInput] = useState(false);

  // Appoint Network Admin Modal
  const [appointModalOpen, setAppointModalOpen] = useState(false);
  const [appointForm, setAppointForm] = useState({
    displayName: '',
    email: '',
    loginId: '',
    password: '',
    network: allNetworksList[0] || '',
  });

  // Competition Form Modal & Filters
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [editingCompId, setEditingCompId] = useState(null);
  const [compSearch, setCompSearch] = useState('');
  const [compGroupFilter, setCompGroupFilter] = useState('ALL');
  const [compLevelFilter, setCompLevelFilter] = useState('ALL');
  const [compStageFilter, setCompStageFilter] = useState('ALL');
  const [compStatusFilter, setCompStatusFilter] = useState('ALL');
  const [compPrintModalOpen, setCompPrintModalOpen] = useState(false);
  const [compForm, setCompForm] = useState({
    code: '',
    name: '',
    group: COMPETITION_GROUPS[0],
    category: 'ทั่วไป',
    level: GRADE_LEVELS[0],
    competitionLevel: 'both',
    venue: GROUP_VENUE_MAP[COMPETITION_GROUPS[0]] || '',
    date: '14-17 พฤศจิกายน 2569',
    maxParticipantsPerSchool: 1,
    maxTeachersPerSchool: 1,
    criteria: 'เกณฑ์คะแนนรวม 100 คะแนน (ทอง 80-100, เงิน 70-79, ทองแดง 60-69)',
    isEnabled: true,
  });

  // Scoring state
  const [scoringId, setScoringId] = useState(null);
  const [scoreVal, setScoreVal] = useState('');
  const [awardVal, setAwardVal] = useState('เหรียญทอง');

  // -------------------------------------------------------------
  // HANDLERS: Schools
  // -------------------------------------------------------------
  const handleOpenAddSchool = () => {
    setEditingSchoolId(null);
    setSchoolForm({ name: '', code: '', network: allNetworksList[0] || '', phone: '', address: '' });
    setSchoolModalOpen(true);
  };

  const handleOpenEditSchool = (sch) => {
    setEditingSchoolId(sch.id);
    setSchoolForm({
      name: sch.name || '',
      code: sch.code || '',
      network: sch.network || '',
      phone: sch.phone || '',
      address: sch.address || '',
    });
    setSchoolModalOpen(true);
  };

  const handleSaveSchool = async (e) => {
    e.preventDefault();
    if (!schoolForm.name.trim() || !schoolForm.network) {
      addToast('กรุณาระบุชื่อโรงเรียนและกลุ่มเครือข่าย', 'error');
      return;
    }
    try {
      if (editingSchoolId) {
        await updateSchool(editingSchoolId, schoolForm);
        addToast('แก้ไขข้อมูลโรงเรียนเรียบร้อยแล้ว', 'success');
      } else {
        await addSchool(schoolForm);
        addToast('เพิ่มโรงเรียนเข้าสู่ระบบเขตพื้นที่เรียบร้อยแล้ว', 'success');
      }
      setSchoolModalOpen(false);
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูลโรงเรียน', 'error');
    }
  };

  const handleDeleteSchool = async (id, name) => {
    if (window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบโรงเรียน "${name}" ออกจากระบบ?`)) {
      try {
        await deleteSchool(id);
        addToast('ลบข้อมูลโรงเรียนเรียบร้อยแล้ว', 'info');
      } catch (err) {
        addToast('เกิดข้อผิดพลาดในการลบโรงเรียน', 'error');
      }
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: Network Groups & Appointing Admins
  // -------------------------------------------------------------
  const handleAddNetwork = async () => {
    if (!newNetworkName.trim()) return;
    await addNetworkGroup(newNetworkName.trim());
    addToast(`เพิ่มกลุ่มเครือข่าย "${newNetworkName}" เรียบร้อยแล้ว`, 'success');
    setNewNetworkName('');
    setShowAddNetworkInput(false);
  };

  const handleDeleteNetwork = async (name) => {
    const count = schools.filter(s => s.network === name).length;
    if (count > 0) {
      if (!window.confirm(`กลุ่มเครือข่าย "${name}" มีโรงเรียนสังกัดอยู่ ${count} แห่ง ต้องการลบจริงหรือไม่?`)) {
        return;
      }
    }
    await deleteNetworkGroup(name);
    addToast(`ลบกลุ่มเครือข่าย "${name}" เรียบร้อยแล้ว`, 'info');
  };

  const handleAppointNetworkAdmin = async (e) => {
    e.preventDefault();
    if (!appointForm.displayName || !appointForm.email || !appointForm.password || !appointForm.network) {
      addToast('กรุณากรอกข้อมูลให้ครบถ้วน', 'error');
      return;
    }

    const res = appointNetworkAdmin({
      ...appointForm,
      loginId: appointForm.loginId || appointForm.email.split('@')[0],
    });

    if (res.success) {
      addToast(`แต่งตั้ง ${appointForm.displayName} เป็นแอดมินกลุ่ม "${appointForm.network}" สำเร็จ!`, 'success');
      setAppointModalOpen(false);
      setAppointForm({ displayName: '', email: '', loginId: '', password: '', network: allNetworksList[0] || '' });
    } else {
      addToast(res.message, 'error');
    }
  };

  const handleRemoveAppointedAdmin = (uid, name) => {
    if (window.confirm(`ต้องการยกเลิกสิทธิ์แอดมินกลุ่มเครือข่ายของ "${name}" ใช่หรือไม่?`)) {
      deleteAppointedUser(uid);
      addToast('ยกเลิกสิทธิ์เรียบร้อยแล้ว', 'info');
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: Competitions
  // -------------------------------------------------------------
  const handleOpenAddComp = () => {
    setEditingCompId(null);
    const defaultGrp = compGroupFilter !== 'ALL' ? compGroupFilter : COMPETITION_GROUPS[0];
    const defaultLvl = compLevelFilter !== 'ALL' ? compLevelFilter : GRADE_LEVELS[0];
    setCompForm({
      code: `YS-${Date.now().toString().slice(-3)}`,
      name: '',
      group: defaultGrp,
      category: 'ทั่วไป',
      level: defaultLvl,
      competitionLevel: compStageFilter !== 'ALL' ? compStageFilter : 'both',
      venue: GROUP_VENUE_MAP[defaultGrp] || 'ศูนย์จัดการแข่งขันจังหวัดยโสธร',
      date: '14-17 พฤศจิกายน 2569',
      maxParticipantsPerSchool: 1,
      maxTeachersPerSchool: 1,
      criteria: 'เกณฑ์คะแนนรวม 100 คะแนน (ทอง 80-100, เงิน 70-79, ทองแดง 60-69)',
      isEnabled: true,
    });
    setCompModalOpen(true);
  };

  const handleOpenEditComp = (comp) => {
    setEditingCompId(comp.id);
    setCompForm({
      ...comp,
      group: comp.group || COMPETITION_GROUPS[0],
      level: comp.level || GRADE_LEVELS[0],
      competitionLevel: comp.competitionLevel || (String(comp.id || '').startsWith('nc-') ? 'both' : 'district'),
      maxParticipantsPerSchool: comp.maxParticipantsPerSchool || comp.maxParticipants || 1,
      maxTeachersPerSchool: comp.maxTeachersPerSchool || 1,
      isEnabled: comp.isEnabled !== false,
    });
    setCompModalOpen(true);
  };

  const handleSaveComp = async (e) => {
    e.preventDefault();
    if (!compForm.name.trim() || !compForm.code.trim()) {
      addToast('กรุณากรอกรหัสและชื่อรายการแข่งขัน', 'error');
      return;
    }
    try {
      if (editingCompId) {
        await updateCompetition(editingCompId, compForm);
        addToast('แก้ไขข้อมูลรายการแข่งขันเรียบร้อยแล้ว', 'success');
      } else {
        await addCompetition(compForm);
        addToast('เพิ่มรายการแข่งขันระดับเขตใหม่เรียบร้อยแล้ว', 'success');
      }
      setCompModalOpen(false);
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการบันทึกรายการแข่งขัน', 'error');
    }
  };

  const handleDeleteComp = async (id, name) => {
    if (window.confirm(`ต้องการลบรายการแข่งขัน "${name}" หรือไม่?`)) {
      await deleteCompetition(id);
      addToast('ลบรายการแข่งขันเรียบร้อยแล้ว', 'info');
    }
  };

  const handleToggleCompEnabled = async (comp) => {
    const nextState = !(comp.isEnabled !== false);
    try {
      await toggleCompetitionEnabled(comp.id, nextState);
      addToast(
        nextState ? `เปิดใช้งาน "${comp.name}" แล้ว` : `ปิดรายการ "${comp.name}" แล้ว`,
        nextState ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
    }
  };

  const handleToggleDirectDistrictReg = async (comp) => {
    const nextState = !Boolean(comp.allowDirectDistrictReg);
    try {
      await toggleCompetitionDirectDistrictReg(comp.id, nextState);
      addToast(
        nextState
          ? `เปิดปุ่มรับสมัครตรงระดับเขต (ทุกโรงเรียนสมัครได้) สำหรับ "${comp.name}" แล้ว`
          : `ปิดรับสมัครตรงระดับเขต สำหรับ "${comp.name}" แล้ว (รับเฉพาะตัวแทนเครือข่าย)`,
        nextState ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการตั้งค่าปุ่มรับสมัครระดับเขต', 'error');
    }
  };

  const filteredDistrictComps = useMemo(() => {
    return competitions
      .filter(comp => {
        const matchGroup = compGroupFilter === 'ALL' || comp.group === compGroupFilter;
        const matchLevel = compLevelFilter === 'ALL' || comp.level === compLevelFilter;
        const stage = comp.competitionLevel || 'district';
        const matchStage = compStageFilter === 'ALL' || stage === compStageFilter;
        const enabled = comp.isEnabled !== false;
        const matchStatus =
          compStatusFilter === 'ALL' ||
          (compStatusFilter === 'ENABLED'
            ? enabled
            : compStatusFilter === 'DISABLED'
            ? !enabled
            : compStatusFilter === 'DIRECT_DISTRICT'
            ? Boolean(comp.allowDirectDistrictReg)
            : true);
        const q = compSearch.trim().toLowerCase();
        const matchSearch = !q ||
          (comp.name || '').toLowerCase().includes(q) ||
          (comp.code || '').toLowerCase().includes(q) ||
          (comp.group || '').toLowerCase().includes(q) ||
          (comp.level || '').toLowerCase().includes(q) ||
          (comp.venue || '').toLowerCase().includes(q);
        return matchGroup && matchLevel && matchStage && matchStatus && matchSearch;
      })
      .sort((a, b) => {
        const ga = COMPETITION_GROUPS.indexOf(a.group);
        const gb = COMPETITION_GROUPS.indexOf(b.group);
        const oa = ga >= 0 ? ga : 999;
        const ob = gb >= 0 ? gb : 999;
        if (oa !== ob) return oa - ob;
        const la = GRADE_LEVELS.indexOf(a.level);
        const lb = GRADE_LEVELS.indexOf(b.level);
        const lvlA = la >= 0 ? la : 999;
        const lvlB = lb >= 0 ? lb : 999;
        if (lvlA !== lvlB) return lvlA - lvlB;
        return (a.code || '').localeCompare(b.code || '');
      });
  }, [competitions, compGroupFilter, compLevelFilter, compStageFilter, compStatusFilter, compSearch]);

  const handleBulkDistrictCompToggle = async (nextEnabled) => {
    if (filteredDistrictComps.length === 0) return;
    const ids = filteredDistrictComps.map(c => c.id);
    try {
      await bulkToggleCompetitionsEnabled(ids, nextEnabled);
      addToast(
        nextEnabled
          ? `เปิดใช้งานรายการที่แสดงทั้ง ${ids.length} รายการแล้ว`
          : `ปิดรายการที่แสดงทั้ง ${ids.length} รายการแล้ว`,
        nextEnabled ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: Scoring (บันทึกคะแนนระดับเขต + สร้างผลอย่างเป็นทางการ & เลขเกียรติบัตร)
  // -------------------------------------------------------------
  const handleSaveScore = async (participant) => {
    const numScore = Number(scoreVal);
    if (isNaN(numScore) || numScore < 0 || numScore > 100) {
      addToast('กรุณาระบุคะแนนระหว่าง 0 ถึง 100', 'error');
      return;
    }
    try {
      await updateParticipant(participant.id, {
        score: numScore,
        awardLevel: awardVal,
        status: 'approved',
      });

      const savedRes = await saveResult({
        participantId: participant.id,
        competitionId: participant.competitionId,
        competitionName: participant.competitionName,
        studentName: participant.studentName,
        schoolName: participant.schoolName,
        network: participant.network,
        teacherName: participant.teacherName || '',
        score: numScore,
        awardLevel: awardVal,
        rank: 1,
        isRepresentative: true,
      });

      setScoringId(null);
      addToast(`บันทึกผลคะแนนระดับเขตและออกเลขเกียรติบัตร ${savedRes?.certNumber || ''} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการบันทึกคะแนน', 'error');
    }
  };

  // Filtered schools
  const filteredSchools = useMemo(() => {
    return schools.filter(s => {
      const matchNetwork = selectedNetwork === 'ALL' || s.network === selectedNetwork;
      const matchSearch = !searchQuery ||
        (s.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.code && s.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (s.network && s.network.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchNetwork && matchSearch;
    });
  }, [schools, selectedNetwork, searchQuery]);

  // Appointed network admins
  const appointedNetworkAdmins = useMemo(() => {
    return allUsers.filter(u => u.role === ROLES.NETWORK_ADMIN);
  }, [allUsers]);

  // -------------------------------------------------------------
  // GUARD: District Admin or Super Admin Only
  // (Executed after all hooks to strictly adhere to React Hook rules)
  // -------------------------------------------------------------
  if (!can('district_dashboard')) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-blue-600" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">สงวนสิทธิ์เฉพาะแอดมินเขตพื้นที่และแอดมินสูงสุด</h2>
          <p className="text-slate-500 text-xs font-sarabun">หน้านี้เข้าถึงได้เฉพาะระดับแอดมินเขตพื้นที่ (ระดับ 3) ขึ้นไปเท่านั้น</p>
        </div>
        <button
          onClick={() => setCurrentPath('/')}
          className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
        >
          กลับหน้าแรก
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      
      {/* Top Header Banner - Clean Light Blue & White Theme */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-50 via-cyan-50/90 to-sky-50 p-6 sm:p-8 text-slate-800 shadow-sm border border-blue-200/80">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-cyan-300/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -top-16 left-1/3 w-64 h-64 bg-blue-300/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-100/90 border border-blue-200/90 text-xs font-semibold text-blue-700 shadow-xs">
              <Building className="w-3.5 h-3.5 text-blue-600" />
              <span>ศูนย์อำนวยการและจัดการแข่งขันระดับเขตพื้นที่การศึกษา</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-prompt tracking-tight text-slate-800">
              {settings?.districtName || 'สพป. ยโสธร เขต ๑'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-sarabun max-w-2xl leading-relaxed">
              เตรียมความพร้อมการแข่งขัน: จัดการรายชื่อโรงเรียน, กลุ่มเครือข่าย, แต่งตั้งแอดมินกลุ่มเครือข่าย, และจัดการรายการแข่งขัน
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentPath('/committees?stage=district')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-indigo-50/80 border border-indigo-200 text-indigo-700 font-bold text-xs transition-all shadow-xs cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-indigo-600" />
              <span>รับสมัคร/อนุมัติกรรมการเขต</span>
              {(committees || []).filter(c => (c.stage || 'district') === 'district' && (c.status || 'approved') === 'pending').length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10.5px] font-bold">
                  รอตรวจ {(committees || []).filter(c => (c.stage || 'district') === 'district' && (c.status || 'approved') === 'pending').length}
                </span>
              )}
            </button>
            <button
              onClick={() => setCurrentPath('/admin/designer')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-blue-50/80 border border-blue-200 text-blue-700 font-bold text-xs transition-all shadow-xs cursor-pointer"
            >
              <Palette className="w-4 h-4 text-blue-600" />
              <span>ออกแบบเกียรติบัตร</span>
            </button>
            <button
              onClick={() => setCurrentPath('/results')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-bold text-xs transition-all shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              <span>ประกาศผลระดับเขต</span>
            </button>
          </div>
        </div>
      </div>

      {/* Competition Status & District Gate Banner (Controlled by District / Super Admin) */}
      <div className={`p-4 sm:p-5 rounded-3xl border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
        systemLocks?.districtCompetitionOpen
          ? 'bg-emerald-50/60 border-emerald-200'
          : 'bg-amber-50/70 border-amber-200'
      }`}>
        <div className="flex items-start sm:items-center gap-3">
          <div className={`w-11 h-11 rounded-2xl text-white flex items-center justify-center font-bold shadow-md shrink-0 ${
            systemLocks?.districtCompetitionOpen
              ? 'bg-gradient-to-tr from-emerald-600 to-teal-500'
              : 'bg-gradient-to-tr from-amber-500 to-orange-500'
          }`}>
            {systemLocks?.districtCompetitionOpen ? <CheckCircle2 className="w-5.5 h-5.5" /> : <Lock className="w-5.5 h-5.5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold font-prompt text-slate-800">
                สถานะการแข่งขันระดับเขตพื้นที่:
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold font-prompt border ${
                systemLocks?.districtCompetitionOpen
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border-amber-300'
              }`}>
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    systemLocks?.districtCompetitionOpen ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}></span>
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${
                    systemLocks?.districtCompetitionOpen ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}></span>
                </span>
                <span>
                  {systemLocks?.districtCompetitionOpen
                    ? 'เปิดแข่งขันระดับเขต & เปิดรับโอนข้อมูลแล้ว'
                    : 'ปิดไว้ก่อน (รอระดับเครือข่ายแข่งขันเสร็จ)'}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-600 font-sarabun mt-1">
              {systemLocks?.districtCompetitionOpen
                ? 'ศูนย์เครือข่ายสามารถโอนตัวแทนเข้าสู่ระดับเขตได้แล้ว และกรรมการเขตสามารถบันทึกคะแนนได้'
                : 'ระบบปิดการรับโอนข้อมูลและแข่งขันระดับเขตไว้ชั่วคราว รอให้ศูนย์เครือข่ายทั้ง 18 กลุ่มแข่งเสร็จสิ้นก่อนเปิดรับโอน'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              const nextVal = !systemLocks?.districtCompetitionOpen;
              await setDistrictCompetitionOpen(nextVal);
              addToast(
                nextVal
                  ? 'เปิดการแข่งขันระดับเขตพื้นที่ & เปิดรับโอนข้อมูลจากเครือข่ายแล้ว'
                  : 'ปิดการแข่งขันระดับเขตพื้นที่ไว้ชั่วคราวแล้ว',
                nextVal ? 'success' : 'info'
              );
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold font-prompt transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
              systemLocks?.districtCompetitionOpen
                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {systemLocks?.districtCompetitionOpen ? <Lock className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>
              {systemLocks?.districtCompetitionOpen
                ? 'ปิดระดับเขตไว้ชั่วคราว'
                : 'เปิดระดับเขต & รับโอนข้อมูล'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPath('/network')}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>ดูระดับเครือข่าย</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('schedule')}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold font-prompt border border-rose-200 transition-all flex items-center gap-1.5 cursor-pointer"
            title="กำหนดกรอบเวลาเปิดรับสมัครและแก้ไขรายชื่อระดับเขตพื้นที่"
          >
            <Clock className="w-3.5 h-3.5 text-rose-600" />
            <span>กรอบเวลาเขต</span>
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setCurrentPath('/admin')}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold font-prompt border border-slate-200 transition-all flex items-center gap-1.5 cursor-pointer"
              title="ศูนย์ผู้ดูแลสูงสุด"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>ศูนย์ผู้ดูแลสูงสุด</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Overview (Clickable Shortcuts) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div
          onClick={() => handleTabChange('schools')}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1 hover:border-blue-300 hover:shadow-md cursor-pointer transition-all"
        >
          <p className="text-[10px] font-bold uppercase text-slate-400">โรงเรียนในเขตพื้นที่</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-blue-700 font-prompt">{schools.length}</span>
            <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-bold">แห่ง</span>
          </div>
          <p className="text-[10px] text-slate-500 font-sarabun">มีสิทธิ์ส่งแข่งขัน</p>
        </div>

        <div
          onClick={() => handleTabChange('networks')}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1 hover:border-emerald-300 hover:shadow-md cursor-pointer transition-all"
        >
          <p className="text-[10px] font-bold uppercase text-slate-400">กลุ่มเครือข่าย</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-emerald-700 font-prompt">{allNetworksList.length}</span>
            <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">กลุ่ม</span>
          </div>
          <p className="text-[10px] text-slate-500 font-sarabun">ศูนย์ประสานงาน</p>
        </div>

        <div
          onClick={() => handleTabChange('networks')}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1 hover:border-blue-300 hover:shadow-md cursor-pointer transition-all"
        >
          <p className="text-[10px] font-bold uppercase text-slate-400">แอดมินเครือข่ายแต่งตั้ง</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-blue-700 font-prompt">{appointedNetworkAdmins.length}</span>
            <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-bold">ท่าน</span>
          </div>
          <p className="text-[10px] text-slate-500 font-sarabun">แต่งตั้งโดยเขตพื้นที่</p>
        </div>

        <div
          onClick={() => handleTabChange('competitions')}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1 hover:border-sky-300 hover:shadow-md cursor-pointer transition-all"
        >
          <p className="text-[10px] font-bold uppercase text-slate-400">รายการแข่งขัน</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-sky-700 font-prompt">{competitions.length}</span>
            <span className="text-[10px] text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full font-bold">รายการ</span>
          </div>
          <p className="text-[10px] text-slate-500 font-sarabun">ทุกกลุ่มสาระ</p>
        </div>

        <div
          onClick={() => handleTabChange('representatives')}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1 col-span-2 lg:col-span-1 hover:border-amber-300 hover:shadow-md cursor-pointer transition-all"
        >
          <p className="text-[10px] font-bold uppercase text-slate-400">ตัวแทนแข่งขันระดับเขต</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-amber-600 font-prompt">{participants.length}</span>
            <span className="text-[10px] text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full font-bold">คน/ทีม</span>
          </div>
          <p className="text-[10px] text-slate-500 font-sarabun">โอนจากเครือข่าย</p>
        </div>
      </div>

      {/* Main Tabs Navigation — Uniform 6-Column Grid (Always Visible) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-2 rounded-2xl bg-slate-100/90 border border-slate-200/80">
        <button
          onClick={() => handleTabChange('schools')}
          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'schools'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-700 bg-white/80 hover:bg-white border border-slate-200/70'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <School className={`w-4 h-4 shrink-0 ${activeTab === 'schools' ? 'text-white' : 'text-blue-600'}`} />
            <span className="truncate font-prompt">๑. โรงเรียน</span>
          </span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono shrink-0 ${
            activeTab === 'schools' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'
          }`}>{schools.length}</span>
        </button>

        <button
          onClick={() => handleTabChange('networks')}
          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'networks'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-700 bg-white/80 hover:bg-white border border-slate-200/70'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Building2 className={`w-4 h-4 shrink-0 ${activeTab === 'networks' ? 'text-white' : 'text-emerald-600'}`} />
            <span className="truncate font-prompt">๒. เครือข่าย</span>
          </span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono shrink-0 ${
            activeTab === 'networks' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
          }`}>{allNetworksList.length}</span>
        </button>

        <button
          onClick={() => handleTabChange('competitions')}
          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'competitions'
              ? 'bg-amber-500 text-white shadow-sm'
              : 'text-slate-700 bg-white/80 hover:bg-white border border-slate-200/70'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Layers className={`w-4 h-4 shrink-0 ${activeTab === 'competitions' ? 'text-white' : 'text-amber-600'}`} />
            <span className="truncate font-prompt">๓. รายการแข่งขัน</span>
          </span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono shrink-0 ${
            activeTab === 'competitions' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'
          }`}>{competitions.length}</span>
        </button>

        <button
          onClick={() => handleTabChange('representatives')}
          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'representatives'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-700 bg-white/80 hover:bg-white border border-slate-200/70'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Users className={`w-4 h-4 shrink-0 ${activeTab === 'representatives' ? 'text-white' : 'text-cyan-600'}`} />
            <span className="truncate font-prompt">๔. ตัวแทนเขต</span>
          </span>
          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono shrink-0 ${
            activeTab === 'representatives' ? 'bg-white/20 text-white' : 'bg-cyan-50 text-cyan-700'
          }`}>{participants.length}</span>
        </button>

        <button
          onClick={() => handleTabChange('scoring')}
          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'scoring'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
              : 'text-slate-700 bg-white/80 hover:bg-white border border-slate-200/70'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Award className={`w-4 h-4 shrink-0 ${activeTab === 'scoring' ? 'text-white' : 'text-amber-600'}`} />
            <span className="truncate font-prompt">๕. บันทึกคะแนนเขต</span>
          </span>
        </button>

        <button
          onClick={() => handleTabChange('schedule')}
          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'schedule'
              ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm'
              : 'text-slate-700 bg-white/80 hover:bg-white border border-slate-200/70'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Clock className={`w-4 h-4 shrink-0 ${activeTab === 'schedule' ? 'text-white' : 'text-rose-600'}`} />
            <span className="truncate font-prompt">๖. กรอบเวลาเขต</span>
          </span>
        </button>
      </div>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 1: SCHOOLS MANAGEMENT (จัดการข้อมูลโรงเรียน) */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'schools' && (
        <div className="space-y-4">
          
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto flex-1">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อโรงเรียน หรือรหัสโรงเรียน..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-500 font-sarabun"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label className="text-xs font-bold text-slate-500 whitespace-nowrap">กลุ่มเครือข่าย:</label>
                <select
                  value={selectedNetwork}
                  onChange={(e) => setSelectedNetwork(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer font-sarabun"
                >
                  <option value="ALL">ทุกกลุ่มเครือข่าย</option>
                  {allNetworksList.map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={handleOpenAddSchool}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer w-full sm:w-auto justify-center"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มโรงเรียนใหม่</span>
            </button>
          </div>

          {/* Schools Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                  <tr>
                    <th className="py-3.5 px-4">#</th>
                    <th className="py-3.5 px-4">รหัส / ชื่อโรงเรียน</th>
                    <th className="py-3.5 px-4">กลุ่มเครือข่ายสถานศึกษา</th>
                    <th className="py-3.5 px-4">สถานะแอดมินโรงเรียน</th>
                    <th className="py-3.5 px-4">เบอร์ติดต่อ</th>
                    <th className="py-3.5 px-4 text-center">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sarabun">
                  {filteredSchools.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        ไม่พบข้อมูลโรงเรียนตามเงื่อนไขที่ระบุ
                      </td>
                    </tr>
                  ) : (
                    filteredSchools.map((sch, idx) => {
                      const adminUser = allUsers.find(u => u.schoolName === sch.name && u.role === ROLES.SCHOOL_ADMIN);
                      return (
                        <tr key={sch.id || idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 text-slate-400 font-medium">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-800 text-sm">{sch.name}</div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="text-[11px] text-slate-400 font-mono">รหัส: {sch.code || sch.id}</span>
                              {sch.size && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                  {sch.size}
                                </span>
                              )}
                              {sch.district && (
                                <span className="text-[10px] text-slate-400">
                                  • {sch.district}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs border border-blue-100">
                              <Building2 className="w-3.5 h-3.5" />
                              <span>{sch.network}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {adminUser ? (
                              <div className="space-y-0.5">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  adminUser.status === 'active'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>{adminUser.displayName}</span>
                                </span>
                                <div className="text-[10px] text-slate-400 pl-1">{adminUser.email}</div>
                              </div>
                            ) : sch.adminEmail ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                  <span>อีเมลผู้ประสานงาน</span>
                                </span>
                                <div className="text-[10px] text-slate-500 pl-1">{sch.adminEmail}</div>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">
                                <span>ยังไม่มีผู้สมัครแอดมิน</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{sch.phone || '-'}</td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleOpenEditSchool(sch)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 transition-colors cursor-pointer"
                                title="แก้ไขข้อมูลโรงเรียน"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteSchool(sch.id, sch.name)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 text-slate-600 hover:text-red-700 transition-colors cursor-pointer"
                                title="ลบโรงเรียน"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 2: NETWORKS & APPOINT NETWORK ADMINS */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'networks' && (
        <div className="space-y-6">
          
          {/* Section A: Network Groups Management */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base font-prompt flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-600" />
                  <span>รายชื่อกลุ่มเครือข่ายสถานศึกษาทั้งหมด ({allNetworksList.length} กลุ่ม)</span>
                </h3>
                <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                  จัดสรรกลุ่มโรงเรียนเพื่อจัดแข่งขันระดับกลุ่มเครือข่าย ก่อนคัดเลือกตัวแทนเข้าสู่ระดับเขต
                </p>
              </div>

              {!showAddNetworkInput ? (
                <button
                  onClick={() => setShowAddNetworkInput(true)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs border border-blue-200 transition-all cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มกลุ่มเครือข่าย</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newNetworkName}
                    onChange={(e) => setNewNetworkName(e.target.value)}
                    placeholder="ระบุชื่อกลุ่มเครือข่ายใหม่..."
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-500 font-sarabun"
                  />
                  <button
                    onClick={handleAddNetwork}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    บันทึก
                  </button>
                  <button
                    onClick={() => setShowAddNetworkInput(false)}
                    className="px-2 py-1.5 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                </div>
              )}
            </div>

            {/* Network Groups Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allNetworksList.map(net => {
                const count = schools.filter(s => s.network === net).length;
                const admin = appointedNetworkAdmins.find(u => u.network === net);
                const netStatus = getNetworkScheduleStatus(networkSchedules, net, systemLocks);
                const netRegCount = (networkRegistrations || []).filter(r => r.network === net).length;
                const netDistrictCount = (participants || []).filter(p => p.network === net && p.transferredFromNetwork).length;
                return (
                  <div key={net} className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 flex items-start justify-between gap-3 hover:border-emerald-300 transition-colors">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                          <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>{net}</span>
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-prompt border ${netStatus.stageMeta.badgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${netStatus.stageMeta.dotClass}`} />
                          <span>{netStatus.stageMeta.label}</span>
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <span>สังกัด <strong>{count}</strong> โรงเรียน</span>
                        <span>•</span>
                        <span>สมัคร <strong>{netRegCount}</strong> ทีม</span>
                        <span>•</span>
                        <span className="text-teal-700">โอนเขตฯ <strong>{netDistrictCount}</strong></span>
                      </div>

                      {(netStatus.competitionDateText || netStatus.venueName) && (
                        <div className="text-[11px] text-slate-600 font-sarabun flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          {netStatus.competitionDateText && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{netStatus.competitionDateText}</span>
                            </span>
                          )}
                          {netStatus.venueName && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                              <span className="truncate">{netStatus.venueName}</span>
                            </span>
                          )}
                        </div>
                      )}

                      <div className="text-[11px] pt-0.5">
                        {admin ? (
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>แอดมิน: {admin.displayName}</span>
                          </span>
                        ) : (
                          <span className="text-amber-600 font-medium">ยังไม่แต่งตั้งแอดมิน</span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteNetwork(net)}
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                      title="ลบกลุ่มเครือข่าย"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section B: Appointed Network Admins Table */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base font-prompt flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-emerald-600" />
                  <span>แต่งตั้งและจัดการแอดมินกลุ่มเครือข่าย</span>
                </h3>
                <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                  ตามระเบียบ: แอดมินเขตพื้นที่เป็นผู้แต่งตั้ง เพิ่ม และมอบหมายสิทธิ์แอดมินกลุ่มเครือข่ายเอง
                </p>
              </div>

              <button
                onClick={() => setAppointModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer self-start"
              >
                <Plus className="w-4 h-4" />
                <span>+ แต่งตั้งแอดมินกลุ่มเครือข่าย</span>
              </button>
            </div>

            {/* Appointed Network Admins List */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">ชื่อ-นามสกุล ผู้ดูแล</th>
                    <th className="py-3 px-4">กลุ่มเครือข่ายที่มอบหมาย</th>
                    <th className="py-3 px-4">ชื่อผู้ใช้ (Login ID) / อีเมล</th>
                    <th className="py-3 px-4">รหัสผ่านเริ่มต้น</th>
                    <th className="py-3 px-4 text-center">จัดการสิทธิ์</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sarabun">
                  {appointedNetworkAdmins.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400">
                        ยังไม่มีแอดมินกลุ่มเครือข่ายที่แต่งตั้งในระบบ
                      </td>
                    </tr>
                  ) : (
                    appointedNetworkAdmins.map((adm, idx) => (
                      <tr key={adm.uid} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 text-slate-400 font-medium">{idx + 1}</td>
                        <td className="py-3 px-4 font-bold text-slate-800">{adm.displayName}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-xs border border-emerald-200">
                            <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{adm.network}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-slate-700 font-bold">{adm.loginId || adm.email}</div>
                          <div className="text-[10px] text-slate-400">{adm.email}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {adm.password ? '••••••••' : '-'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => handleRemoveAppointedAdmin(adm.uid, adm.displayName)}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            ถอนสิทธิ์
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 3: COMPETITIONS MANAGEMENT */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'competitions' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-800 text-base font-prompt flex items-center gap-2 flex-wrap">
                <Trophy className="w-5 h-5 text-blue-600" />
                <span>รายการแข่งขันจังหวัดยโสธร ({competitions.length} รายการ)</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  เปิด {enabledCompetitions.length}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                  ปิด {competitions.length - enabledCompetitions.length}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                  รับสมัครตรงเขต {directDistrictCompetitions.length}
                </span>
              </h3>
              <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                เปิด-ปิดรายการแข่งขัน กำหนดศูนย์แข่งขัน ระดับชั้น เกณฑ์ และพิมพ์รายการแยกหมวดหมู่
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setCompPrintModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs transition-all cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์รายการแยกหมวดหมู่</span>
              </button>
              <button
                onClick={handleOpenAddComp}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มรายการแข่งขัน</span>
              </button>
            </div>
          </div>

          {/* Search, Group, Level, Stage, Status Filter & Bulk Toggle Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="ค้นหารหัส, ชื่อรายการ, ศูนย์..."
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 font-sarabun"
                />
              </div>
              <select
                value={compGroupFilter}
                onChange={(e) => setCompGroupFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-500 font-sarabun cursor-pointer"
              >
                <option value="ALL">-- ทุกหมวดหมู่ ({COMPETITION_GROUPS.length} หมวด) --</option>
                {COMPETITION_GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <select
                value={compLevelFilter}
                onChange={(e) => setCompLevelFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-500 font-sarabun cursor-pointer"
              >
                <option value="ALL">-- ทุกระดับชั้น --</option>
                {GRADE_LEVELS.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <select
                value={compStageFilter}
                onChange={(e) => setCompStageFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-500 font-sarabun cursor-pointer"
              >
                <option value="ALL">-- ทุกระดับการแข่งขัน --</option>
                {COMPETITION_STAGES.map(st => (
                  <option key={st.id} value={st.id}>{st.shortLabel}</option>
                ))}
              </select>
              <select
                value={compStatusFilter}
                onChange={(e) => setCompStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-500 font-sarabun cursor-pointer"
              >
                <option value="ALL">สถานะ: ทั้งหมด ({competitions.length})</option>
                <option value="ENABLED">เฉพาะที่เปิด ({enabledCompetitions.length})</option>
                <option value="DISABLED">เฉพาะที่ปิด ({competitions.length - enabledCompetitions.length})</option>
                <option value="DIRECT_DISTRICT">เปิดรับสมัครตรงเขต ({directDistrictCompetitions.length})</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500 font-sarabun">
                แสดงผล <strong className="text-slate-800">{filteredDistrictComps.length}</strong> รายการ
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleBulkDistrictCompToggle(true)}
                  disabled={filteredDistrictComps.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold cursor-pointer transition-colors"
                >
                  เปิดทั้งหมดที่แสดง
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkDistrictCompToggle(false)}
                  disabled={filteredDistrictComps.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold cursor-pointer transition-colors"
                >
                  ปิดทั้งหมดที่แสดง
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDistrictComps.map((comp) => {
              const isEnabled = comp.isEnabled !== false;
              const stageMeta = getCompetitionStageMeta(comp.competitionLevel || 'district');
              return (
              <div
                key={comp.id}
                className={`p-5 rounded-3xl border shadow-xs space-y-3 flex flex-col justify-between transition-all ${
                  isEnabled ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                      {comp.group || comp.category}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-sarabun">
                        {comp.level}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isEnabled}
                        onClick={() => handleToggleCompEnabled(comp)}
                        title={isEnabled ? 'คลิกเพื่อปิดรายการ' : 'คลิกเพื่อเปิดรายการ'}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                          isEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                            isEnabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-mono text-slate-400 font-bold">{comp.code}</span>
                    <div className="flex items-center gap-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${stageMeta.badgeClass}`}>
                        {stageMeta.shortLabel}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                      }`}>
                        {isEnabled ? 'เปิดใช้งาน' : 'ปิดรายการ'}
                      </span>
                    </div>
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm font-prompt mt-1">{comp.name}</h4>
                  
                  <div className="space-y-1 mt-2 text-xs text-slate-500 font-sarabun">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{comp.venue || 'ศูนย์จัดการแข่งขันจังหวัดยโสธร'}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{comp.date || 'กำหนดการแข่งขันระดับเขต'}</span>
                    </p>
                  </div>

                  {/* Direct District Registration Switch (for competitions without network representatives) */}
                  <div className={`mt-3 px-3 py-2 rounded-2xl border flex items-center justify-between gap-2 text-[11px] font-sarabun ${
                    comp.allowDirectDistrictReg
                      ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                      : 'bg-slate-50/80 border-slate-200/80 text-slate-600'
                  }`}>
                    <span className="font-bold font-prompt leading-tight">
                      {comp.allowDirectDistrictReg
                        ? 'เปิดรับสมัครตรงระดับเขต (ทุก รร. สมัครได้)'
                        : 'รับเฉพาะตัวแทนจากเครือข่าย'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(comp.allowDirectDistrictReg)}
                      disabled={!isEnabled}
                      onClick={() => handleToggleDirectDistrictReg(comp)}
                      title={comp.allowDirectDistrictReg ? 'คลิกเพื่อปิดรับสมัครตรงระดับเขต' : 'คลิกเพื่อเปิดรับสมัครตรงระดับเขตสำหรับทุกโรงเรียน'}
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                        !isEnabled
                          ? 'bg-slate-200 cursor-not-allowed'
                          : comp.allowDirectDistrictReg
                          ? 'bg-amber-500 cursor-pointer'
                          : 'bg-slate-300 cursor-pointer'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                          comp.allowDirectDistrictReg ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500 text-[11px] font-medium">
                    นร. {comp.maxParticipantsPerSchool || comp.maxParticipants || 1} / ครู {comp.maxTeachersPerSchool || 1} คน
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditComp(comp)}
                      className="p-1.5 bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                      title="แก้ไข"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteComp(comp.id, comp.name)}
                      className="p-1.5 bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                      title="ลบ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 4: NETWORK REPRESENTATIVES */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'representatives' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold text-sm text-slate-800 font-prompt">
                รายชื่อตัวแทนที่ผ่านการคัดเลือกจากกลุ่มเครือข่ายเข้าสู่ระดับเขต ({participants.length} คน/ทีม)
              </span>
              <p className="text-[11px] text-slate-500 font-sarabun mt-0.5">
                รอโอนจากเครือข่ายอีก {networkResults.filter(r => r.isSelectedForDistrict && !r.isTransferredToDistrict).length} รายการ
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentPath('/network?tab=transfer')}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer transition-colors"
            >
              ไปหน้าโอนตัวแทนเครือข่าย →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase">
                <tr>
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">ผู้เข้าแข่งขัน</th>
                  <th className="py-3 px-4">รายการแข่งขัน</th>
                  <th className="py-3 px-4">โรงเรียน / กลุ่มเครือข่าย</th>
                  <th className="py-3 px-4">ครูผู้ฝึกสอน</th>
                  <th className="py-3 px-4 text-center">ผลรอบเครือข่าย</th>
                  <th className="py-3 px-4 text-center w-20">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sarabun">
                {participants.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 text-slate-400 font-medium">{idx + 1}</td>
                    <td className="py-3 px-4 font-bold text-slate-800">{item.studentName}</td>
                    <td className="py-3 px-4 text-blue-700 font-semibold">{item.competitionName}</td>
                    <td className="py-3 px-4">
                      <div>{item.schoolName}</div>
                      <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold mt-0.5">
                        {item.network}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{item.teacherName || '-'}</td>
                    <td className="py-3 px-4 text-center">
                      {item.networkScore !== undefined && item.networkScore !== null ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>อันดับ #{item.networkRank || 1} ({item.networkScore} คะแนน)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>ตัวแทนระดับเขต</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={async () => {
                          if (window.confirm(`ต้องการลบตัวแทน "${item.studentName}" หรือไม่?`)) {
                            await deleteParticipant(item.id);
                            addToast('ลบตัวแทนเรียบร้อยแล้ว', 'info');
                          }
                        }}
                        className="p-1.5 bg-slate-50 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                        title="ลบตัวแทน"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 5: SCORING & AWARDS */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'scoring' && (
        <div className="space-y-4">
          {!systemLocks?.allowDistrictScoring && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <p className="font-bold text-xs font-prompt">
                    ระบบบันทึกคะแนนระดับเขตถูกล็อกอยู่ (ปิดการบันทึกตามกรอบเวลา)
                  </p>
                  <p className="text-[11px] text-amber-700 font-sarabun">
                    {systemLocks?.districtScoringNote || 'ยังไม่ถึงช่วงเวลาบันทึกคะแนนระดับเขตพื้นที่ หรือการตัดสินสิ้นสุดแล้ว'}
                    {systemLocks?.districtScoringDeadline && ` • กำหนดการ: ${systemLocks.districtScoringDeadline}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleTabChange('locks')}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs font-prompt cursor-pointer shrink-0 transition-all shadow-xs"
              >
                จัดการกรอบเวลา / ปลดล็อก
              </button>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-700" />
                <span className="font-bold text-sm text-blue-900 font-prompt">
                  ระบบตัดสินและบันทึกคะแนนระดับเขตพื้นที่การศึกษา
                </span>
              </div>
              <span className="text-xs text-blue-600 font-sarabun">
                เกณฑ์: เหรียญทอง (80-100), เหรียญเงิน (70-79), เหรียญทองแดง (60-69)
              </span>
            </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                <tr>
                  <th className="py-3 px-4">ผู้เข้าแข่งขัน</th>
                  <th className="py-3 px-4">รายการแข่งขัน</th>
                  <th className="py-3 px-4">โรงเรียน</th>
                  <th className="py-3 px-4">คะแนน</th>
                  <th className="py-3 px-4">เหรียญรางวัล</th>
                  <th className="py-3 px-4 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sarabun">
                {participants.map((item) => {
                  const isEditing = scoringId === item.id;
                  const officialResult = results.find(r => r.participantId === item.id);
                  const displayScore = officialResult?.score ?? item.score;
                  const displayAward = officialResult?.awardLevel ?? item.awardLevel;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-800">
                        <div>{item.studentName}</div>
                        {officialResult?.certNumber && (
                          <span className="inline-block mt-0.5 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                            {officialResult.certNumber}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-blue-700 font-semibold">{item.competitionName}</td>
                      <td className="py-3 px-4 text-slate-600">{item.schoolName}</td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <input
                            type="number"
                            value={scoreVal}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setScoreVal(e.target.value);
                              if (val >= 80) setAwardVal('เหรียญทอง');
                              else if (val >= 70) setAwardVal('เหรียญเงิน');
                              else if (val >= 60) setAwardVal('เหรียญทองแดง');
                              else setAwardVal('เข้าร่วม');
                            }}
                            min="0"
                            max="100"
                            className="w-20 px-2 py-1 border border-blue-300 rounded-lg text-xs font-bold text-center focus:outline-none"
                          />
                        ) : (
                          <span className="font-extrabold text-slate-800 text-sm">
                            {displayScore !== undefined && displayScore !== null ? `${displayScore} คะแนน` : '-'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <select
                            value={awardVal}
                            onChange={(e) => setAwardVal(e.target.value)}
                            className="px-2 py-1 border border-blue-300 rounded-lg text-xs font-bold bg-white"
                          >
                            <option value="เหรียญทอง">🥇 เหรียญทอง</option>
                            <option value="เหรียญเงิน">🥈 เหรียญเงิน</option>
                            <option value="เหรียญทองแดง">🥉 เหรียญทองแดง</option>
                            <option value="เข้าร่วม">เข้าร่วมการแข่งขัน</option>
                          </select>
                        ) : (
                          displayAward ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              {displayAward}
                            </span>
                          ) : (
                            <span className="text-slate-400">ยังไม่ระบุ</span>
                          )
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleSaveScore(item)}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-xs cursor-pointer"
                            >
                              บันทึก
                            </button>
                            <button
                              onClick={() => setScoringId(null)}
                              className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setScoringId(item.id);
                              setScoreVal(displayScore ?? '');
                              setAwardVal(displayAward ?? 'เหรียญทอง');
                            }}
                            className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-bold text-xs cursor-pointer"
                          >
                            {officialResult ? 'แก้ไขคะแนน' : 'ลงคะแนน'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {/* TAB 6: DISTRICT SCHEDULE & LOCKS (กรอบเวลาเปิดรับสมัคร & แก้ไขระดับเขต) */}
      {activeTab === 'schedule' && (
        <SystemLocksControl />
      )}

      {/* Notice if someone navigates to ?tab=locks */}
      {activeTab === 'locks' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
          <Clock className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-bold text-slate-800 font-prompt">การเปิด-ปิดระบบและกรอบเวลารวมศูนย์อยู่ที่หน้าผู้ดูแลสูงสุด</h3>
          <button
            type="button"
            onClick={() => setCurrentPath('/admin')}
            className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
          >
            ไปที่หน้าตั้งค่าระบบ &amp; กรอบเวลา
          </button>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODAL 1: ADD / EDIT SCHOOL */}
      {/* ──────────────────────────────────────────────────────────── */}
      {schoolModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base font-prompt flex items-center gap-2">
                <School className="w-5 h-5 text-blue-600" />
                <span>{editingSchoolId ? 'แก้ไขข้อมูลโรงเรียน' : 'เพิ่มโรงเรียนเข้าสู่ระบบเขตพื้นที่'}</span>
              </h3>
              <button
                onClick={() => setSchoolModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSchool} className="space-y-3.5 text-xs font-sarabun">
              <div>
                <label className="text-slate-700 block mb-1 font-semibold">ชื่อโรงเรียน *</label>
                <input
                  type="text"
                  value={schoolForm.name}
                  onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })}
                  placeholder="เช่น โรงเรียนบ้านทุ่งสว่างพัฒนา"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">รหัสโรงเรียน</label>
                  <input
                    type="text"
                    value={schoolForm.code}
                    onChange={(e) => setSchoolForm({ ...schoolForm, code: e.target.value })}
                    placeholder="เช่น SCH045"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">เบอร์โทรติดต่อ</label>
                  <input
                    type="text"
                    value={schoolForm.phone}
                    onChange={(e) => setSchoolForm({ ...schoolForm, phone: e.target.value })}
                    placeholder="045-xxxxxx"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-700 block mb-1 font-semibold">สังกัดกลุ่มเครือข่ายสถานศึกษา *</label>
                <select
                  value={schoolForm.network}
                  onChange={(e) => setSchoolForm({ ...schoolForm, network: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 cursor-pointer font-bold"
                  required
                >
                  <option value="">-- เลือกกลุ่มเครือข่าย --</option>
                  {allNetworksList.map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-700 block mb-1 font-semibold">ที่อยู่ / ตำบล</label>
                <input
                  type="text"
                  value={schoolForm.address}
                  onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                  placeholder="ตำบล/อำเภอ ในเขตพื้นที่"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSchoolModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md cursor-pointer"
                >
                  บันทึกข้อมูลโรงเรียน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODAL 2: APPOINT NETWORK ADMIN */}
      {/* ──────────────────────────────────────────────────────────── */}
      {appointModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base font-prompt flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                <span>แต่งตั้งแอดมินกลุ่มเครือข่ายสถานศึกษา</span>
              </h3>
              <button
                onClick={() => setAppointModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 font-sarabun">
              แอดมินเขตพื้นที่สามารถสร้างบัญชีและมอบหมายกลุ่มเครือข่าย เพื่อให้แอดมินกลุ่มทำหน้าที่อนุมัติและตัดสินผลระดับเครือข่าย
            </p>

            <form onSubmit={handleAppointNetworkAdmin} autoComplete="off" className="space-y-3.5 text-xs font-sarabun">
              <div>
                <label className="text-slate-700 block mb-1 font-semibold">ชื่อ-นามสกุล ผู้ได้รับการแต่งตั้ง *</label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="silapa_appoint_display_name"
                    autoComplete="off"
                    value={appointForm.displayName}
                    onChange={(e) => setAppointForm({ ...appointForm, displayName: e.target.value })}
                    placeholder="เช่น ศน.สมพงษ์ ประสานมิตร"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-700 block mb-1 font-semibold">มอบหมายกลุ่มเครือข่ายสถานศึกษา *</label>
                <div className="relative">
                  <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    value={appointForm.network}
                    onChange={(e) => setAppointForm({ ...appointForm, network: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-bold cursor-pointer"
                    required
                  >
                    {allNetworksList.map(n => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-700 block mb-1 font-semibold">อีเมลติดต่อ *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    name="silapa_appoint_email"
                    autoComplete="off"
                    value={appointForm.email}
                    onChange={(e) => setAppointForm({ ...appointForm, email: e.target.value })}
                    placeholder="network.admin@silapa.go.th"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">ชื่อผู้ใช้ (Login ID)</label>
                  <input
                    type="text"
                    name="silapa_appoint_login_id"
                    autoComplete="off"
                    value={appointForm.loginId}
                    onChange={(e) => setAppointForm({ ...appointForm, loginId: e.target.value })}
                    placeholder="เช่น network1"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">รหัสผ่านเริ่มต้น *</label>
                  <div className="relative">
                    <Key className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      name="silapa_appoint_new_password"
                      autoComplete="new-password"
                      value={appointForm.password}
                      onChange={(e) => setAppointForm({ ...appointForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 font-mono"
                      required
                      minLength={6}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAppointModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md cursor-pointer"
                >
                  บันทึกการแต่งตั้ง
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODAL 3: ADD / EDIT COMPETITION */}
      {/* ──────────────────────────────────────────────────────────── */}
      {compModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-base font-prompt flex items-center gap-2">
                <Trophy className="w-5 h-5 text-blue-600" />
                <span>{editingCompId ? 'แก้ไขรายการแข่งขัน' : 'เพิ่มรายการแข่งขันระดับเขต'}</span>
              </h3>
              <button
                onClick={() => setCompModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveComp} className="space-y-3.5 text-xs font-sarabun">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">รหัสรายการ *</label>
                  <input
                    type="text"
                    value={compForm.code}
                    onChange={(e) => setCompForm({ ...compForm, code: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-mono font-bold"
                    required
                  />
                </div>

                <div className="col-span-2">
                  <label className="text-slate-700 block mb-1 font-semibold">กลุ่มสาระการเรียนรู้ *</label>
                  <select
                    value={compForm.group}
                    onChange={(e) => {
                      const nextGrp = e.target.value;
                      setCompForm(prev => ({
                        ...prev,
                        group: nextGrp,
                        venue: !editingCompId && GROUP_VENUE_MAP[nextGrp] ? GROUP_VENUE_MAP[nextGrp] : prev.venue,
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 cursor-pointer"
                    required
                  >
                    {COMPETITION_GROUPS.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-700 block mb-1 font-semibold">ชื่อรายการแข่งขัน *</label>
                <input
                  type="text"
                  value={compForm.name}
                  onChange={(e) => setCompForm({ ...compForm, name: e.target.value })}
                  placeholder="เช่น คัดลายมือสื่อภาษาไทย"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-bold"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">ระดับชั้น / ช่วงชั้น</label>
                  <select
                    value={compForm.level}
                    onChange={(e) => setCompForm({ ...compForm, level: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 cursor-pointer font-bold"
                  >
                    {compForm.level && !GRADE_LEVELS.includes(compForm.level) && (
                      <option value={compForm.level}>{compForm.level}</option>
                    )}
                    {GRADE_LEVELS.map(l => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">ระดับการแข่งขัน</label>
                  <select
                    value={compForm.competitionLevel || 'both'}
                    onChange={(e) => setCompForm({ ...compForm, competitionLevel: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 cursor-pointer font-bold"
                  >
                    {COMPETITION_STAGES.map(st => (
                      <option key={st.id} value={st.id}>{st.shortLabel}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">จำนวนนักเรียน/ทีม (คน)</label>
                  <input
                    type="number"
                    value={compForm.maxParticipantsPerSchool || 1}
                    onChange={(e) => setCompForm({ ...compForm, maxParticipantsPerSchool: Number(e.target.value) })}
                    min="1"
                    max="50"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 text-center font-bold"
                  />
                </div>
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">จำนวนครูฝึกสอน (คน)</label>
                  <input
                    type="number"
                    value={compForm.maxTeachersPerSchool || 1}
                    onChange={(e) => setCompForm({ ...compForm, maxTeachersPerSchool: Number(e.target.value) })}
                    min="1"
                    max="20"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 text-center font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">สถานที่แข่งขัน / ศูนย์จัดการแข่งขัน</label>
                  <input
                    type="text"
                    value={compForm.venue}
                    onChange={(e) => setCompForm({ ...compForm, venue: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-slate-700 block mb-1 font-semibold">กำหนดวันเวลาแข่งขัน</label>
                  <input
                    type="text"
                    value={compForm.date}
                    onChange={(e) => setCompForm({ ...compForm, date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={compForm.isEnabled !== false}
                  onChange={(e) => setCompForm({ ...compForm, isEnabled: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600"
                />
                <span className="font-bold text-slate-700">เปิดใช้งานรายการแข่งขันนี้</span>
              </label>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md cursor-pointer"
                >
                  บันทึกรายการแข่งขัน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print By Category Modal */}
      <CompetitionPrintModal
        isOpen={compPrintModalOpen}
        onClose={() => setCompPrintModalOpen(false)}
        initialGroup={compGroupFilter}
        competitions={competitions}
        settings={settings}
        isAdminView={true}
      />

    </div>
  );
};

export default DistrictManagement;
