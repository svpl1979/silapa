import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  Trophy, Search, Filter, Layers, UserCheck, Calendar, MapPin, Users, ClipboardCheck,
  UserPlus, ChevronRight, Plus, Edit3, Trash2, X, Save, Sparkles, AlertCircle, Lock,
  Printer, CheckCircle2, Ban, LayoutGrid, GraduationCap, RotateCcw, ChevronDown, ChevronUp, ArrowRight
} from 'lucide-react';
import {
  ModernCategoryIcon,
  getCategoryMeta,
  getCategoryCardStyle,
  PastelCardWave,
} from '../utils/topicIcons';
import {
  COMPETITION_GROUPS,
  GROUP_VENUE_MAP,
  GRADE_LEVELS,
  COMPETITION_STAGES,
  getCompetitionStageMeta,
} from '../data/mockData';
import CompetitionPrintModal from '../components/CompetitionPrintModal';

const Competitions = ({ setCurrentPath, defaultViewMode = 'grid' }) => {
  const {
    competitions,
    enabledCompetitions,
    networkRegistrations,
    participants,
    systemLocks,
    settings,
    addCompetition,
    updateCompetition,
    deleteCompetition,
    toggleCompetitionEnabled,
    toggleCompetitionDirectDistrictReg,
    bulkToggleCompetitionsEnabled,
  } = useCompetition();
  const { canManageAll, user, isAdmin, roleMeta, canRegisterSchool, isScorer } = useAuth();
  const { addToast, confirmDialog } = useToast();

  const userTier = roleMeta?.tier ?? 0;
  const isSchoolRegistrar = Boolean(user) && Boolean(canRegisterSchool) && userTier === 1;
  const isNetworkAdmin = Boolean(user) && userTier === 2 && !canManageAll;
  const isPureScorer = Boolean(user) && Boolean(isScorer) && !canRegisterSchool && userTier < 2;

  const regCountByCompId = useMemo(() => {
    const counts = new Map();
    if (isNetworkAdmin) {
      (networkRegistrations || []).forEach((r) => {
        if (!r || r.status === 'rejected' || !r.competitionId) return;
        if (user?.network && r.network !== user.network) return;
        const key = String(r.competitionId);
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    } else if (canManageAll) {
      const source = systemLocks?.districtCompetitionOpen ? participants : networkRegistrations;
      (source || []).forEach((r) => {
        if (!r || r.status === 'rejected' || !r.competitionId) return;
        const key = String(r.competitionId);
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    }
    return counts;
  }, [
    isNetworkAdmin,
    canManageAll,
    networkRegistrations,
    participants,
    systemLocks?.districtCompetitionOpen,
    user?.network,
  ]);

  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const [viewMode, setViewMode] = useState(defaultViewMode); // 'grid' | 'grouped' | 'byLevel'
  const [search, setSearch] = useState(() => initialParams.get('search') || '');
  const [selectedGroup, setSelectedGroup] = useState(() => initialParams.get('group') || 'ALL');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [selectedCompLevel, setSelectedCompLevel] = useState('ALL'); // 'ALL' | 'both' | 'network' | 'district'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ENABLED' | 'DISABLED' (admin only)
  const [showCategoryGrid, setShowCategoryGrid] = useState(true);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printTargetGroup, setPrintTargetGroup] = useState('ALL');
  const resultsListRef = useRef(null);
  const categoryPanelRef = useRef(null);

  const scrollToResults = () => {
    setTimeout(() => {
      resultsListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const scrollToCategories = () => {
    setShowCategoryGrid(true);
    setTimeout(() => {
      categoryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  useEffect(() => {
    setViewMode(defaultViewMode);
  }, [defaultViewMode]);

  // Sync URL query params if user navigates here from Landing/Categories with query
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qGroup = params.get('group');
    const qSearch = params.get('search');
    if (qGroup) {
      setSelectedGroup(qGroup);
      if (qGroup !== 'ALL') scrollToResults();
    }
    if (qSearch !== null) setSearch(qSearch);
  }, [competitions]);

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompId, setEditingCompId] = useState(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    group: COMPETITION_GROUPS[0],
    category: 'ทั่วไป',
    level: GRADE_LEVELS[0],
    competitionLevel: 'both',
    venue: GROUP_VENUE_MAP[COMPETITION_GROUPS[0]] || '',
    maxParticipantsPerSchool: 1,
    maxTeachersPerSchool: 1,
    criteria: 'เกณฑ์คะแนนรวม 100 คะแนน (ทอง 80-100, เงิน 70-79, ทองแดง 60-69)',
    date: '14-17 พฤศจิกายน 2569',
    isEnabled: true,
  });

  const groups = useMemo(() => {
    const baseList = canManageAll ? competitions : enabledCompetitions;
    const present = new Set(baseList.map(c => c.group).filter(Boolean));
    const official = COMPETITION_GROUPS.filter(g => present.has(g) || canManageAll);
    const extras = [...present].filter(g => !COMPETITION_GROUPS.includes(g));
    return ['ALL', ...official, ...extras];
  }, [competitions, enabledCompetitions, canManageAll]);

  const levels = useMemo(() => {
    const baseList = canManageAll ? competitions : enabledCompetitions;
    const present = new Set(baseList.map(c => c.level).filter(Boolean));
    const ordered = GRADE_LEVELS.filter(l => present.has(l) || canManageAll);
    const extras = [...present].filter(l => !GRADE_LEVELS.includes(l));
    return ['ALL', ...ordered, ...extras];
  }, [competitions, enabledCompetitions, canManageAll]);

  const filteredCompetitions = useMemo(() => {
    const source = canManageAll ? competitions : enabledCompetitions;
    return source
      .filter(comp => {
        const matchSearch = (comp.name + ' ' + (comp.code || '') + ' ' + comp.group + ' ' + (comp.sourceCategory || '') + ' ' + (comp.level || '') + ' ' + (comp.venue || '')).toLowerCase().includes(search.toLowerCase());
        const matchGroup = selectedGroup === 'ALL' || comp.group === selectedGroup;
        const matchLevel = selectedLevel === 'ALL' || comp.level === selectedLevel;
        const compStage = comp.competitionLevel || 'district';
        const matchCompLevel = selectedCompLevel === 'ALL' || compStage === selectedCompLevel;
        const enabled = comp.isEnabled !== false;
        const matchStatus = !canManageAll || statusFilter === 'ALL' || (statusFilter === 'ENABLED' ? enabled : !enabled);
        return matchSearch && matchGroup && matchLevel && matchCompLevel && matchStatus;
      })
      .sort((a, b) => {
        const ga = COMPETITION_GROUPS.indexOf(a.group);
        const gb = COMPETITION_GROUPS.indexOf(b.group);
        const orderA = ga >= 0 ? ga : 999;
        const orderB = gb >= 0 ? gb : 999;
        if (orderA !== orderB) return orderA - orderB;
        const la = GRADE_LEVELS.indexOf(a.level);
        const lb = GRADE_LEVELS.indexOf(b.level);
        const lvlA = la >= 0 ? la : 999;
        const lvlB = lb >= 0 ? lb : 999;
        if (lvlA !== lvlB) return lvlA - lvlB;
        return (a.code || '').localeCompare(b.code || '');
      });
  }, [competitions, enabledCompetitions, canManageAll, search, selectedGroup, selectedLevel, selectedCompLevel, statusFilter]);

  const enabledCount = enabledCompetitions.length;
  const disabledCount = competitions.length - enabledCount;

  const groupedCompetitions = useMemo(() => {
    const map = {};
    filteredCompetitions.forEach((comp) => {
      if (!map[comp.group]) map[comp.group] = [];
      map[comp.group].push(comp);
    });
    const ordered = {};
    COMPETITION_GROUPS.forEach((g) => {
      if (map[g]) ordered[g] = map[g];
    });
    Object.keys(map).forEach((g) => {
      if (!ordered[g]) ordered[g] = map[g];
    });
    return ordered;
  }, [filteredCompetitions]);

  const levelGroupedCompetitions = useMemo(() => {
    const map = {};
    filteredCompetitions.forEach((comp) => {
      const lvl = comp.level || 'ไม่ระบุระดับชั้น';
      if (!map[lvl]) map[lvl] = [];
      map[lvl].push(comp);
    });
    const ordered = {};
    GRADE_LEVELS.forEach((l) => {
      if (map[l]) ordered[l] = map[l];
    });
    Object.keys(map).forEach((l) => {
      if (!ordered[l]) ordered[l] = map[l];
    });
    return ordered;
  }, [filteredCompetitions]);

  // Precomputed counts for Category and Grade Level grids
  const { groupCountsMap, levelCountsMap, hasActiveFilters } = useMemo(() => {
    const source = canManageAll ? competitions : enabledCompetitions;
    const baseFiltered = source.filter((c) => {
      const enabled = c.isEnabled !== false;
      const matchStatus = !canManageAll || statusFilter === 'ALL' || (statusFilter === 'ENABLED' ? enabled : !enabled);
      const matchStage = selectedCompLevel === 'ALL' || (c.competitionLevel || 'district') === selectedCompLevel;
      const q = search.trim().toLowerCase();
      const matchSearch = !q || (c.name + ' ' + (c.code || '') + ' ' + c.group + ' ' + (c.sourceCategory || '') + ' ' + (c.level || '') + ' ' + (c.venue || '')).toLowerCase().includes(q);
      return matchStatus && matchStage && matchSearch;
    });

    const gCounts = {};
    const forGroups = baseFiltered.filter(c => selectedLevel === 'ALL' || c.level === selectedLevel);
    gCounts.ALL = forGroups.length;
    groups.filter(g => g !== 'ALL').forEach(g => {
      gCounts[g] = forGroups.filter(c => c.group === g).length;
    });

    const lCounts = {};
    const forLevels = baseFiltered.filter(c => selectedGroup === 'ALL' || c.group === selectedGroup);
    lCounts.ALL = forLevels.length;
    levels.filter(l => l !== 'ALL').forEach(l => {
      lCounts[l] = forLevels.filter(c => c.level === l).length;
    });

    const active = Boolean(
      search.trim() ||
      selectedGroup !== 'ALL' ||
      selectedLevel !== 'ALL' ||
      selectedCompLevel !== 'ALL' ||
      statusFilter !== 'ALL'
    );

    return { groupCountsMap: gCounts, levelCountsMap: lCounts, hasActiveFilters: active };
  }, [competitions, enabledCompetitions, canManageAll, statusFilter, selectedCompLevel, search, selectedLevel, selectedGroup, groups, levels]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedGroup('ALL');
    setSelectedLevel('ALL');
    setSelectedCompLevel('ALL');
    setStatusFilter('ALL');
  };

  const handleOpenPrint = (group = selectedGroup) => {
    setPrintTargetGroup(group || 'ALL');
    setIsPrintModalOpen(true);
  };

  // Open Add Modal (optionally pre-selecting group)
  const handleOpenAdd = (preGroup = null, preLevel = null) => {
    setEditingCompId(null);
    const defaultGrp = preGroup || (selectedGroup !== 'ALL' ? selectedGroup : COMPETITION_GROUPS[0]);
    const defaultLvl = preLevel || (selectedLevel !== 'ALL' ? selectedLevel : GRADE_LEVELS[0]);
    setFormData({
      code: `YS-${Math.floor(10 + Math.random() * 90)}`,
      name: '',
      group: defaultGrp,
      category: 'ทั่วไป',
      level: defaultLvl,
      competitionLevel: selectedCompLevel !== 'ALL' ? selectedCompLevel : 'both',
      venue: GROUP_VENUE_MAP[defaultGrp] || 'ศูนย์จัดการแข่งขันจังหวัดยโสธร',
      maxParticipantsPerSchool: 1,
      maxTeachersPerSchool: 1,
      criteria: 'เกณฑ์คะแนนรวม 100 คะแนน (ทอง 80-100, เงิน 70-79, ทองแดง 60-69)',
      date: '14-17 พฤศจิกายน 2569',
      isEnabled: true,
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (comp) => {
    setEditingCompId(comp.id);
    setFormData({
      code: comp.code || '',
      name: comp.name || '',
      group: comp.group || COMPETITION_GROUPS[0],
      category: comp.category || 'ทั่วไป',
      level: comp.level || GRADE_LEVELS[0],
      competitionLevel: comp.competitionLevel || (String(comp.id || '').startsWith('nc-') ? 'both' : 'district'),
      venue: comp.venue || '',
      maxParticipantsPerSchool: comp.maxParticipantsPerSchool || comp.maxParticipants || 1,
      maxTeachersPerSchool: comp.maxTeachersPerSchool || 1,
      criteria: comp.criteria || 'เกณฑ์คะแนนรวม 100 คะแนน',
      date: comp.date || '14-17 พฤศจิกายน 2569',
      isEnabled: comp.isEnabled !== false,
    });
    setIsModalOpen(true);
  };

  // Save (Add or Update)
  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      addToast('กรุณากรอกรหัสและชื่อรายการแข่งขัน', 'error');
      return;
    }

    try {
      if (editingCompId) {
        await updateCompetition(editingCompId, formData);
        addToast('แก้ไขข้อมูลรายการแข่งขันเรียบร้อยแล้ว', 'success');
      } else {
        await addCompetition(formData);
        addToast('เพิ่มรายการแข่งขันใหม่เรียบร้อยแล้ว', 'success');
      }
      setIsModalOpen(false);
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการบันทึกรายการแข่งขัน', 'error');
    }
  };

  // Delete
  const handleDelete = async (comp) => {
    const ok = await confirmDialog({
      title: 'ลบรายการแข่งขัน',
      message: `ต้องการลบรายการแข่งขัน "${comp.name}" หรือไม่?\n(การลบนี้จะส่งผลต่อข้อมูลที่เกี่ยวข้อง)`,
      confirmText: 'ลบรายการ',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCompetition(comp.id);
      addToast(`ลบรายการแข่งขัน "${comp.name}" เรียบร้อยแล้ว`, 'info');
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการลบรายการแข่งขัน', 'error');
    }
  };

  // Toggle single competition
  const handleToggleEnabled = async (comp) => {
    const nextState = !(comp.isEnabled !== false);
    try {
      await toggleCompetitionEnabled(comp.id, nextState);
      addToast(
        nextState ? `เปิดใช้งานรายการ "${comp.name}" แล้ว` : `ปิดรายการ "${comp.name}" ชั่วคราวแล้ว`,
        nextState ? 'success' : 'info'
      );
    } catch (err) {
      addToast('ไม่สามารถเปลี่ยนสถานะรายการแข่งขันได้', 'error');
    }
  };

  // Toggle direct district registration for competitions without network representatives
  const handleToggleDirectDistrictReg = async (comp) => {
    const nextState = !Boolean(comp.allowDirectDistrictReg);
    try {
      await toggleCompetitionDirectDistrictReg(comp.id, nextState);
      addToast(
        nextState
          ? `เปิดรับสมัครตรงระดับเขต (ทุก รร. สมัครได้) สำหรับ "${comp.name}" แล้ว`
          : `ปิดรับสมัครตรงระดับเขต สำหรับ "${comp.name}" แล้ว`,
        nextState ? 'success' : 'info'
      );
    } catch {
      addToast('ไม่สามารถเปลี่ยนสถานะการรับสมัครตรงระดับเขตได้', 'error');
    }
  };

  // Bulk toggle filtered items
  const handleBulkToggleFiltered = async (nextEnabled) => {
    if (filteredCompetitions.length === 0) return;
    const ids = filteredCompetitions.map(c => c.id);
    try {
      await bulkToggleCompetitionsEnabled(ids, nextEnabled);
      addToast(
        nextEnabled
          ? `เปิดใช้งานรายการที่แสดงทั้ง ${ids.length} รายการแล้ว`
          : `ปิดรายการที่แสดงทั้ง ${ids.length} รายการแล้ว`,
        nextEnabled ? 'success' : 'info'
      );
    } catch (err) {
      addToast('เกิดข้อผิดพลาดในการอัปเดตสถานะหลายรายการ', 'error');
    }
  };

  // Modern "บริการหลักของระบบ DEVHUB-ME" style card for competition items
  const renderCompetitionCard = (comp, { showGroup = false } = {}) => {
    const isEnabled = comp.isEnabled !== false;
    const meta = getCategoryMeta(comp.group);
    const style = getCategoryCardStyle(comp.group);
    const Icon = meta.icon || Layers;
    const stageMeta = getCompetitionStageMeta(comp.competitionLevel || 'district');
    const maxStudents = comp.maxParticipantsPerSchool || comp.maxParticipants || 1;
    const maxTeachers = comp.maxTeachersPerSchool || 1;

    return (
      <div
        key={comp.id}
        className={`p-5 rounded-4xl border flex flex-col justify-between transition-all duration-200 group ${
          isEnabled
            ? 'bg-[#F8FBFF] border-blue-100 hover:border-blue-300 hover:bg-white hover:shadow-md hover:-translate-y-0.5'
            : 'bg-slate-50/50 border-slate-200/60 opacity-75'
        }`}
      >
        <div>
          {/* Top Row: Circular Gradient Icon + Level / Open Status Pills */}
          <div className="flex items-start justify-between gap-2 mb-4">
            <div
              className={`w-12 h-12 rounded-full bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-md ${style.iconShadow} group-hover:scale-105 transition-transform`}
            >
              <Icon className="w-5 h-5" strokeWidth={2} />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <span className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full border ${style.pill}`}>
                {comp.level}
              </span>
              <span
                className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full ${
                  isEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                }`}
              >
                {isEnabled ? 'เปิดรับสมัคร' : 'ปิดชั่วคราว'}
              </span>
            </div>
          </div>

          {/* Code & Stage Pill */}
          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-blue-700 border border-blue-200/80 font-mono">
              {comp.code}
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${stageMeta.badgeClass}`}>
              {stageMeta.shortLabel}
            </span>
            {isEnabled && comp.allowDirectDistrictReg && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                เปิดรับสมัครตรงระดับเขต (ทุก รร.)
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className="font-extrabold text-[15px] sm:text-base text-slate-900 font-prompt leading-snug mb-2 group-hover:text-blue-700 transition-colors">
            {comp.name}
          </h3>

          {/* Metadata */}
          <div className="text-xs text-slate-600 font-medium font-sarabun leading-relaxed space-y-1 mb-5">
            {showGroup && (
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">{meta.labelShort || comp.group}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>นักเรียน {maxStudents} คน • ครูผู้ฝึกสอน {maxTeachers} คน</span>
            </div>
            {comp.venue && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{comp.venue}</span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {/* Admin Controls (when privileged admin) */}
          {canManageAll && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-white border border-slate-200/80">
              <button
                type="button"
                role="switch"
                aria-checked={isEnabled}
                onClick={() => handleToggleEnabled(comp)}
                title={isEnabled ? 'คลิกเพื่อปิดรายการนี้' : 'คลิกเพื่อเปิดรายการนี้'}
                className="inline-flex items-center gap-2 cursor-pointer"
              >
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                    isEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
                      isEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span className={`text-[11px] font-bold ${isEnabled ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {isEnabled ? 'เปิดอยู่' : 'ปิดอยู่'}
                </span>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleToggleDirectDistrictReg(comp); }}
                  disabled={!isEnabled}
                  className={`px-2 py-1 rounded-xl text-[10px] font-bold border transition-colors ${
                    !isEnabled
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                      : comp.allowDirectDistrictReg
                      ? 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200 cursor-pointer'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200 cursor-pointer'
                  }`}
                  title="เปิด-ปิดรับสมัครตรงระดับเขตสำหรับรายการที่ไม่มีตัวแทนเครือข่าย"
                >
                  {comp.allowDirectDistrictReg ? 'รับตรงเขต: เปิด' : 'รับตรงเขต: ปิด'}
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleOpenEdit(comp); }}
                  className="p-1.5 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 cursor-pointer transition-colors"
                  title="แก้ไขรายการแข่งขัน"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleDelete(comp); }}
                  className="p-1.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                  title="ลบรายการแข่งขัน"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom Pill CTA Button (Role-Aware) */}
          {(() => {
            const teamCount = regCountByCompId.get(String(comp.id)) || 0;

            if (!user) {
              return (
                <button
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => setCurrentPath('/login')}
                  className={`w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-[13px] font-prompt transition-all flex items-center justify-center gap-2 ${
                    !isEnabled
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] hover:from-[#0284C7] hover:to-[#1D4ED8] text-white shadow-sm hover:shadow-md cursor-pointer'
                  }`}
                >
                  <span>{!isEnabled ? 'ปิดรับสมัครชั่วคราว' : 'เข้าสู่ระบบเพื่อสมัคร'}</span>
                  {isEnabled && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              );
            }

            if (isNetworkAdmin) {
              if (teamCount > 0) {
                return (
                  <button
                    type="button"
                    onClick={() => setCurrentPath(`/participants?stage=network&competitionId=${comp.id}`)}
                    className="w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-[13px] font-prompt transition-all flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-sm hover:shadow-md cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>ดู / แก้ไขผู้สมัคร ({teamCount} ทีม)</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() => setCurrentPath('/network?tab=registration')}
                  className="w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-[13px] font-prompt transition-all flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
                >
                  <span className="truncate">ยังไม่มีผู้สมัคร • ไปหน้าจัดการเครือข่าย</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              );
            }

            if (canManageAll) {
              return (
                <button
                  type="button"
                  onClick={() => setCurrentPath(`/participants?competitionId=${comp.id}`)}
                  className="w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-[13px] font-prompt transition-all flex items-center justify-center gap-2 bg-sky-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-sky-200 hover:border-blue-600 shadow-2xs transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>ดูรายชื่อผู้สมัคร ({teamCount} ทีม)</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              );
            }

            if (isPureScorer) {
              return (
                <button
                  type="button"
                  onClick={() => setCurrentPath('/my-tasks')}
                  className="w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-[13px] font-prompt transition-all flex items-center justify-center gap-2 bg-purple-50 hover:bg-purple-600 text-purple-700 hover:text-white border border-purple-200 hover:border-purple-600 cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>ไปหน้างานกรอกคะแนน</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              );
            }

            if (isSchoolRegistrar) {
              return (
                <button
                  type="button"
                  disabled={!isEnabled}
                  onClick={() =>
                    setCurrentPath(
                      `/register?competitionId=${comp.id}${comp.allowDirectDistrictReg ? '&stage=district' : ''}`
                    )
                  }
                  className={`w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-[13px] font-prompt transition-all flex items-center justify-center gap-2 ${
                    !isEnabled
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : comp.allowDirectDistrictReg
                      ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white shadow-sm hover:shadow-md cursor-pointer'
                      : 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] hover:from-[#0284C7] hover:to-[#1D4ED8] text-white shadow-sm hover:shadow-md cursor-pointer'
                  }`}
                >
                  <span>
                    {!isEnabled
                      ? 'ปิดรับสมัครชั่วคราว'
                      : comp.allowDirectDistrictReg
                      ? 'สมัครตรงระดับเขต (ทุก รร.)'
                      : 'สมัครรายการนี้'}
                  </span>
                  {isEnabled && <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              );
            }

            return null;
          })()}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 py-2">

      {/* Header with Modern Colorful Trophy Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Arts & Crafts • จังหวัดยโสธร</span>
              {canManageAll && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-bold border border-blue-200">
                  สิทธิ์ผู้ดูแล: เปิด/ปิด และแก้ไขได้ทุกรายการ
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">รายการแข่งขันทั้งหมด</h1>
            <p className="text-slate-600 text-sm sm:text-base font-sarabun">
              ผนวกรายการแข่งขัน {Math.max(0, groups.length - 1)} หมวดหมู่ • ครบทุกระดับชั้น ({filteredCompetitions.length} รายการ)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {/* Print By Category Button (Everyone) */}
          <button
            onClick={() => handleOpenPrint(selectedGroup)}
            className="px-4.5 py-2.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-sm shadow-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Printer className="w-4.5 h-4.5 text-blue-600" />
            <span>พิมพ์รายการแข่งขัน</span>
          </button>

          {/* Admin Add Competition Button */}
          {canManageAll && (
            <button
              onClick={() => handleOpenAdd()}
              className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-md shadow-emerald-500/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span>เพิ่มรายการแข่งขัน</span>
            </button>
          )}

          {!user ? (
            <button
              onClick={() => setCurrentPath('/login')}
              className="px-4.5 py-2.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer shadow-xs"
              title="เข้าสู่ระบบด้วยบัญชีแอดมินโรงเรียนเพื่อสมัครแข่งขัน"
            >
              <Lock className="w-4 h-4 text-blue-600" />
              <span>เข้าสู่ระบบเพื่อสมัครแข่งขัน</span>
            </button>
          ) : isNetworkAdmin ? (
            <button
              onClick={() => setCurrentPath('/network?tab=registration')}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-sm sm:text-base shadow-md shadow-emerald-500/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Users className="w-5 h-5" />
              <span>จัดการ / แก้ไขการสมัครในเครือข่าย</span>
            </button>
          ) : isPureScorer ? (
            <button
              onClick={() => setCurrentPath('/my-tasks')}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white font-bold text-sm sm:text-base shadow-md shadow-purple-500/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-5 h-5" />
              <span>ไปหน้างานกรอกคะแนน</span>
            </button>
          ) : isSchoolRegistrar ? (
            <button
              onClick={() => setCurrentPath('/register')}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700 text-white font-bold text-sm sm:text-base shadow-md shadow-blue-500/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <UserPlus className="w-5 h-5" />
              <span>สมัครรายการแข่งขัน</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Admin Enable/Disable Summary & Bulk Action Bar */}
      {canManageAll && (
        <div className="glass-panel p-4 rounded-2xl border border-blue-200/80 bg-blue-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-sarabun">
            <span className="font-bold text-slate-800 font-prompt">สถานะรายการในระบบ:</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              เปิดใช้งาน {enabledCount} รายการ
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold border border-rose-200">
              <Ban className="w-3.5 h-3.5" />
              ปิดรายการ {disabledCount} รายการ
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkToggleFiltered(true)}
              disabled={filteredCompetitions.length === 0}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              เปิดทั้งหมดที่แสดง ({filteredCompetitions.length})
            </button>
            <button
              type="button"
              onClick={() => handleBulkToggleFiltered(false)}
              disabled={filteredCompetitions.length === 0}
              className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              ปิดทั้งหมดที่แสดง ({filteredCompetitions.length})
            </button>
          </div>
        </div>
      )}

      {/* Organized 3-Part Filter, Grade Level Row & Category Grid */}
      <div ref={categoryPanelRef} className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/80 space-y-4 scroll-mt-24">
        {/* Part 1: Unified Top Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center gap-3">
          {/* Segmented View Switcher */}
          <div className="bg-slate-100/90 p-1 rounded-2xl inline-flex items-center gap-1 shrink-0 self-start xl:self-auto">
            <button
              type="button"
              onClick={() => {
                setViewMode('grid');
                scrollToResults();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>รายการ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('grouped');
                scrollToResults();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>แยกหมวด</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('byLevel');
                scrollToResults();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'byLevel'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>แยกระดับชั้น</span>
            </button>
          </div>

          {/* Search & Dropdown Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="ค้นหาชื่อรายการ, รหัส, ศูนย์แข่งขัน..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') scrollToResults();
                }}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm placeholder-slate-400 focus:outline-none focus:border-blue-500 font-sarabun"
              />
            </div>

            <div className="relative sm:w-48 shrink-0">
              <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={selectedCompLevel}
                onChange={(e) => {
                  setSelectedCompLevel(e.target.value);
                  scrollToResults();
                }}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 appearance-none cursor-pointer font-sarabun"
              >
                <option value="ALL">ทุกระดับการแข่งขัน</option>
                {COMPETITION_STAGES.map(st => (
                  <option key={st.id} value={st.id}>{st.shortLabel}</option>
                ))}
              </select>
            </div>

            {canManageAll && (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  scrollToResults();
                }}
                className="sm:w-44 shrink-0 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer font-sarabun"
              >
                <option value="ALL">สถานะ: ทั้งหมด ({competitions.length})</option>
                <option value="ENABLED">เฉพาะที่เปิด ({enabledCount})</option>
                <option value="DISABLED">เฉพาะที่ปิด ({disabledCount})</option>
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer transition-colors shrink-0"
                title="ล้างตัวกรองทั้งหมด"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>
        </div>

        {/* Part 2: Uniform Single-Row Grade Level Grid */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-indigo-800 font-prompt flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <span>ระดับชั้น</span>
              {selectedLevel !== 'ALL' && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-bold">
                  กำลังดู: {selectedLevel}
                </span>
              )}
            </span>
            <span className="text-[11px] text-slate-400 font-sarabun">
              แสดง {filteredCompetitions.length} รายการ
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
            {levels.map((lvl) => {
              const isActive = selectedLevel === lvl;
              const count = levelCountsMap[lvl] ?? 0;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(lvl);
                    scrollToResults();
                  }}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between gap-1.5 border ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-xs border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700'
                  }`}
                >
                  <span className="truncate font-prompt">{lvl === 'ALL' ? 'ทุกระดับ' : lvl}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Part 3: Uniform 4-Column Category Grid */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700 font-prompt flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>หมวดหมู่ / กลุ่มสาระ</span>
              </span>
              {selectedGroup !== 'ALL' && (
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold font-prompt">
                  {selectedGroup}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCategoryGrid(prev => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
            >
              <span>{showCategoryGrid ? 'ซ่อนหมวดหมู่' : `แสดงหมวดหมู่ (${groups.length - 1})`}</span>
              {showCategoryGrid ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showCategoryGrid && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {groups.map((grp, idx) => {
                const isActive = selectedGroup === grp;
                const count = groupCountsMap[grp] ?? 0;
                const meta = getCategoryMeta(grp);
                const style = getCategoryCardStyle(grp);
                const shortLabel = grp === 'ALL' ? 'ทั้งหมด' : (meta.labelShort || grp);
                const subtitle = grp === 'ALL'
                  ? 'รวมรายการแข่งขันทุกกลุ่มสาระ'
                  : (meta.description || `${count} รายการแข่งขัน`);
                const Icon = grp === 'ALL' ? LayoutGrid : (meta.icon || Layers);
                return (
                  <button
                    key={grp}
                    type="button"
                    title={grp === 'ALL' ? 'แสดงทุกหมวดหมู่' : grp}
                    onClick={() => {
                      setSelectedGroup(grp);
                      scrollToResults();
                    }}
                    className={`group relative overflow-hidden px-4 pt-3.5 pb-7 rounded-[26px] border transition-all duration-200 cursor-pointer flex items-start gap-3 text-left ${
                      isActive
                        ? `${style.activeBg} ${style.activeBorder} shadow-md -translate-y-1`
                        : `bg-white ${style.border} ${style.cardShadow} hover:-translate-y-1`
                    }`}
                  >
                    <span
                      className={`relative z-10 w-11 h-11 rounded-full bg-gradient-to-br ${style.circleGrad} text-white shadow-md ${style.iconShadow} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={2} />
                    </span>

                    <span className="relative z-10 min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5">
                        <span className={`truncate font-prompt font-extrabold text-[13.5px] sm:text-sm leading-tight text-slate-900 ${style.titleHover} transition-colors`}>
                          {shortLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold font-mono leading-tight border shrink-0 ${
                            isActive ? style.activePill : style.pill
                          }`}
                        >
                          {count}
                        </span>
                      </span>
                      <span className="block text-[11.5px] text-slate-600 font-medium font-sarabun truncate mt-0.5">
                        {subtitle}
                      </span>
                    </span>

                    <PastelCardWave
                      color={isActive ? style.activeWaveColor : style.waveColor}
                      opacity={isActive ? 0.95 : 0.82}
                      heightClass="h-7"
                      variant={idx % 4}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Competitions Display (Grouped View vs Flat Grid View) */}
      <div ref={resultsListRef} className="scroll-mt-24">
      {filteredCompetitions.length === 0 ? (
        <div className="text-center py-12 glass-panel rounded-2xl text-slate-500">
          ไม่พบรายการแข่งขันตรงตามเงื่อนไข
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-6">
          {Object.entries(groupedCompetitions).map(([grpName, items]) => {
            const meta = getCategoryMeta(grpName);
            const style = getCategoryCardStyle(grpName);
            const GroupIcon = meta.icon || Layers;
            const enabledInGroup = items.filter(c => c.isEnabled !== false).length;
            return (
              <div key={grpName} className="bg-white rounded-4xl p-6 sm:p-7 space-y-5 border border-slate-100 shadow-[0_20px_45px_-20px_rgba(37,99,235,0.15)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-md ${style.iconShadow}`}>
                      <GroupIcon className="w-5.5 h-5.5" strokeWidth={2} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-extrabold text-[#0F1E3D] font-prompt">{grpName}</h2>
                        <span className={`text-xs font-bold px-3 py-0.5 rounded-full border ${style.pill}`}>
                          {canManageAll ? `เปิด ${enabledInGroup} / ${items.length} รายการ` : `${items.length} รายการ`}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 font-sarabun">
                        {items[0]?.venue ? `ศูนย์จัดการแข่งขัน: ${items[0].venue}` : meta.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenPrint(grpName)}
                      className="px-4 py-2 rounded-full bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-600" />
                      <span>พิมพ์หมวดนี้</span>
                    </button>
                    {canManageAll && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await bulkToggleCompetitionsEnabled(items.map(c => c.id), true);
                            addToast(`เปิดทั้งหมดในหมวด "${grpName}" แล้ว`, 'success');
                          }}
                          className="px-3.5 py-2 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>เปิดทั้งหมวด</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await bulkToggleCompetitionsEnabled(items.map(c => c.id), false);
                            addToast(`ปิดทั้งหมดในหมวด "${grpName}" แล้ว`, 'info');
                          }}
                          className="px-3.5 py-2 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>ปิดทั้งหมวด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAdd(grpName)}
                          className="px-4 py-2 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>เพิ่มรายการ</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-1">
                  {items.map((comp) => renderCompetitionCard(comp, { showGroup: false }))}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'byLevel' ? (
        <div className="space-y-6">
          {Object.entries(levelGroupedCompetitions).map(([lvlName, items]) => {
            const enabledInLvl = items.filter(c => c.isEnabled !== false).length;
            return (
              <div key={lvlName} className="bg-white rounded-4xl p-6 sm:p-7 space-y-5 border border-slate-100 shadow-[0_20px_45px_-20px_rgba(37,99,235,0.15)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-extrabold text-[#0F1E3D] font-prompt">ระดับชั้น {lvlName}</h2>
                        <span className="text-xs font-bold px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {canManageAll ? `เปิด ${enabledInLvl} / ${items.length} รายการ` : `${items.length} รายการ`}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 font-sarabun">
                        ครอบคลุม {[...new Set(items.map(i => i.group))].length} หมวดหมู่/กลุ่มสาระการเรียนรู้
                      </p>
                    </div>
                  </div>
                  {canManageAll && (
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(null, lvlName)}
                      className="px-4 py-2 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 font-bold text-xs flex items-center gap-1 cursor-pointer self-start sm:self-auto shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>เพิ่มรายการระดับ {lvlName}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-1">
                  {items.map((comp) => renderCompetitionCard(comp, { showGroup: true }))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      /* Competitions Flat Grid */
      <div className="bg-white rounded-4xl p-6 sm:p-7 border border-slate-100 shadow-[0_20px_45px_-20px_rgba(37,99,235,0.15)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0F1E3D] font-prompt">
              {selectedGroup === 'ALL'
                ? `รายการแข่งขันทั้งหมด (${filteredCompetitions.length} รายการ)`
                : `${selectedGroup} (${filteredCompetitions.length} รายการ)`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium font-sarabun mt-0.5">
              {isNetworkAdmin
                ? 'ตรวจสอบเกณฑ์ จำนวนนักเรียน–ครู และคลิกดูหรือแก้ไข/ยกเลิกรายชื่อผู้สมัครในเครือข่ายของท่าน'
                : canManageAll
                ? 'ตรวจสอบเกณฑ์ เปิด–ปิดรายการ และคลิกดูรายชื่อผู้สมัครในแต่ละรายการแข่งขัน'
                : isPureScorer
                ? 'ตรวจสอบเกณฑ์และรายละเอียดรายการแข่งขันที่รับผิดชอบ'
                : 'เลือกรายการแข่งขันเพื่อตรวจสอบรายละเอียดและลงทะเบียนเข้าร่วมการแข่งขัน'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={scrollToCategories}
              className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>เลือกหมวดอื่น</span>
            </button>
            <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1.5 w-fit">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>พร้อมเปิดรับสมัครตามระบบ</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCompetitions.map((comp) => renderCompetitionCard(comp, { showGroup: true }))}
        </div>
      </div>
      )}
      </div>

      {/* Add / Edit Competition Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-100 space-y-5 my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  {editingCompId ? <Edit3 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-xl font-bold font-prompt text-slate-800">
                    {editingCompId ? 'แก้ไขรายการแข่งขัน' : 'เพิ่มรายการแข่งขันใหม่'}
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    สิทธิ์ระดับแอดมินสูงสุด / แอดมินเขตพื้นที่การศึกษา
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 font-sarabun text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">รหัสรายการ *</label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={e => setFormData({ ...formData, code: e.target.value })}
                    placeholder="เช่น TH-01"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อรายการแข่งขัน *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="เช่น คัดลายมือสื่อภาษาไทย"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">กลุ่มสาระการเรียนรู้</label>
                  <select
                    value={formData.group}
                    onChange={e => {
                      const nextGrp = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        group: nextGrp,
                        venue: !editingCompId && GROUP_VENUE_MAP[nextGrp] ? GROUP_VENUE_MAP[nextGrp] : prev.venue,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {COMPETITION_GROUPS.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ระดับชั้น</label>
                  <select
                    value={formData.level}
                    onChange={e => setFormData({ ...formData, level: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {formData.level && !GRADE_LEVELS.includes(formData.level) && (
                      <option value={formData.level}>{formData.level}</option>
                    )}
                    {GRADE_LEVELS.map(l => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ระดับการแข่งขัน</label>
                  <select
                    value={formData.competitionLevel || 'both'}
                    onChange={e => setFormData({ ...formData, competitionLevel: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {COMPETITION_STAGES.map(st => (
                      <option key={st.id} value={st.id}>{st.shortLabel}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ศูนย์จัดการแข่งขัน / สถานที่</label>
                  <input
                    type="text"
                    value={formData.venue}
                    onChange={e => setFormData({ ...formData, venue: e.target.value })}
                    placeholder="เช่น โรงเรียนยโสธรพิทยาคม"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">วันที่จัดแข่งขัน</label>
                  <input
                    type="text"
                    value={formData.date}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                    placeholder="เช่น 14-17 พฤศจิกายน 2569"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">จำนวนนักเรียน/ทีม (คน)</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.maxParticipantsPerSchool}
                    onChange={e => setFormData({ ...formData, maxParticipantsPerSchool: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">จำนวนครูฝึกสอน (คน)</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.maxTeachersPerSchool}
                    onChange={e => setFormData({ ...formData, maxTeachersPerSchool: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">เกณฑ์การตัดสิน / รายละเอียด</label>
                <textarea
                  rows="2"
                  value={formData.criteria}
                  onChange={e => setFormData({ ...formData, criteria: e.target.value })}
                  placeholder="เกณฑ์คะแนนและกติกา..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isEnabled}
                  onChange={e => setFormData({ ...formData, isEnabled: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600"
                />
                <span className="text-xs font-bold text-slate-700">เปิดใช้งานรายการแข่งขันนี้ (ให้โรงเรียนลงทะเบียนได้)</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingCompId ? 'บันทึกการแก้ไข' : 'เพิ่มรายการแข่งขัน'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print By Category Modal */}
      <CompetitionPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        initialGroup={printTargetGroup}
        competitions={canManageAll ? competitions : enabledCompetitions}
        settings={settings}
        isAdminView={canManageAll}
      />

    </div>
  );
};

export default Competitions;
