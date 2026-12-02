import React, { useState, useMemo } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  Layers, Trophy, Users, Award, ShieldCheck, Search, 
  ChevronRight, ArrowRight, BookmarkCheck, School, Calendar, MapPin, Filter, UserPlus,
  Plus, Edit3, Trash2, X, Save, Printer, CheckCircle2, Ban
} from 'lucide-react';
import { ModernCategoryIcon, getCategoryMeta } from '../utils/topicIcons';
import { COMPETITION_GROUPS, GROUP_VENUE_MAP } from '../data/mockData';
import CompetitionPrintModal from '../components/CompetitionPrintModal';

const DEFAULT_LEVELS = [
  'ม.1-ม.6',
  'ม.1-ม.3',
  'ม.4-ม.6',
  'ป.1-ป.3',
  'ป.4-ป.6',
  'ป.1-ป.6',
];

const Categories = ({ setCurrentPath }) => {
  const {
    competitions,
    enabledCompetitions,
    settings,
    participants,
    results,
    addCompetition,
    updateCompetition,
    deleteCompetition,
    toggleCompetitionEnabled,
    bulkToggleCompetitionsEnabled,
  } = useCompetition();
  const { canManageAll, isAdmin } = useAuth();
  const { addToast, confirmDialog } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ทั้งหมด');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ENABLED' | 'DISABLED'
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printTargetGroup, setPrintTargetGroup] = useState('ALL');

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompId, setEditingCompId] = useState(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    group: COMPETITION_GROUPS[0],
    category: 'ทั่วไป',
    level: DEFAULT_LEVELS[0],
    venue: GROUP_VENUE_MAP[COMPETITION_GROUPS[0]] || '',
    maxParticipantsPerSchool: 1,
    maxTeachersPerSchool: 1,
    criteria: 'เกณฑ์คะแนนรวม 100 คะแนน (ทอง 80-100, เงิน 70-79, ทองแดง 60-69)',
    date: '14-17 พฤศจิกายน 2569',
    isEnabled: true,
  });

  const baseCompetitions = canManageAll ? competitions : enabledCompetitions;

  // Extract unique subject groups in official order
  const groups = useMemo(() => {
    const present = new Set(baseCompetitions.map(c => c.group).filter(Boolean));
    const official = COMPETITION_GROUPS.filter(g => present.has(g));
    const extras = [...present].filter(g => !COMPETITION_GROUPS.includes(g));
    return ['ทั้งหมด', ...official, ...extras];
  }, [baseCompetitions]);

  // Calculate statistics
  const goldCount = results.filter(r => r.awardLevel === 'เหรียญทอง').length;

  // Filter categories and competitions
  const filteredCompetitions = baseCompetitions.filter(comp => {
    const matchesGroup = selectedGroup === 'ทั้งหมด' || comp.group === selectedGroup;
    const matchesSearch = searchQuery.trim() === '' || 
      (comp.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (comp.code && comp.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (comp.group || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (comp.level && comp.level.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (comp.venue && comp.venue.toLowerCase().includes(searchQuery.toLowerCase()));
    const enabled = comp.isEnabled !== false;
    const matchesStatus = !canManageAll || statusFilter === 'ALL' || (statusFilter === 'ENABLED' ? enabled : !enabled);
    return matchesGroup && matchesSearch && matchesStatus;
  });

  // Group filtered competitions by category in official order
  const groupedCompetitions = useMemo(() => {
    const map = {};
    filteredCompetitions.forEach(comp => {
      if (!map[comp.group]) map[comp.group] = [];
      map[comp.group].push(comp);
    });
    const ordered = {};
    COMPETITION_GROUPS.forEach(g => {
      if (map[g]) ordered[g] = map[g];
    });
    Object.keys(map).forEach(g => {
      if (!ordered[g]) ordered[g] = map[g];
    });
    return ordered;
  }, [filteredCompetitions]);

  const handleOpenPrint = (groupName = 'ALL') => {
    setPrintTargetGroup(groupName === 'ทั้งหมด' ? 'ALL' : groupName);
    setIsPrintModalOpen(true);
  };

  // Handle Add in a specific group
  const handleOpenAddInGroup = (grpName) => {
    const targetGrp = grpName || COMPETITION_GROUPS[0];
    setEditingCompId(null);
    setFormData({
      code: `YS-${Math.floor(10 + Math.random() * 90)}`,
      name: '',
      group: targetGrp,
      category: 'ทั่วไป',
      level: DEFAULT_LEVELS[0],
      venue: GROUP_VENUE_MAP[targetGrp] || 'ศูนย์จัดการแข่งขันจังหวัดยโสธร',
      maxParticipantsPerSchool: 1,
      maxTeachersPerSchool: 1,
      criteria: 'เกณฑ์คะแนนรวม 100 คะแนน',
      date: '14-17 พฤศจิกายน 2569',
      isEnabled: true,
    });
    setIsModalOpen(true);
  };

  // Handle Edit
  const handleOpenEdit = (comp) => {
    setEditingCompId(comp.id);
    setFormData({
      code: comp.code || '',
      name: comp.name || '',
      group: comp.group || COMPETITION_GROUPS[0],
      category: comp.category || 'ทั่วไป',
      level: comp.level || DEFAULT_LEVELS[0],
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
      message: `ต้องการลบรายการแข่งขัน "${comp.name}" หรือไม่?`,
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
        nextState ? `เปิดใช้งานรายการ "${comp.name}" แล้ว` : `ปิดรายการ "${comp.name}" แล้ว`,
        nextState ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
    }
  };

  // Bulk toggle entire category
  const handleToggleGroup = async (grpName, items, nextEnabled) => {
    const ids = items.map(c => c.id);
    if (ids.length === 0) return;
    try {
      await bulkToggleCompetitionsEnabled(ids, nextEnabled);
      addToast(
        nextEnabled
          ? `เปิดใช้งานทั้งหมดในหมวด "${grpName}" (${ids.length} รายการ)`
          : `ปิดทั้งหมดในหมวด "${grpName}" (${ids.length} รายการ)`,
        nextEnabled ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะทั้งหมวด', 'error');
    }
  };

  return (
    <div className="space-y-8 py-2">
      
      {/* Top Header Banner - Light & Bright Theme */}
      <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-blue-50 via-cyan-50/90 to-sky-50 text-slate-800 shadow-sm relative overflow-hidden border border-blue-200/80">
        <div className="absolute -right-16 -bottom-16 w-80 h-80 bg-cyan-300/30 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -top-16 left-1/3 w-64 h-64 bg-blue-300/25 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/90 border border-blue-200/90 text-blue-700 text-xs font-semibold shadow-xs">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>ระบบจัดหมวดหมู่การแข่งขัน</span>
              {canManageAll && (
                <span className="ml-1 px-2 py-0.2 bg-blue-600 text-white rounded-full font-bold">แอดมินเต็มสิทธิ์</span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold font-prompt tracking-tight text-slate-800">
              หมวดหมู่รายการแข่งขัน <span className="text-blue-600">ศิลปหัตถกรรมนักเรียน</span>
            </h1>

            <p className="text-slate-600 text-xs sm:text-sm font-sarabun leading-relaxed">
              รวมรายการแข่งขันทั้งหมด จำแนกตามกลุ่มสาระการเรียนรู้และทักษะอาชีพ พร้อมสถิติผู้เข้าแข่งขัน สถานที่ และกำหนดการแข่งขัน
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => handleOpenPrint(selectedGroup)}
              className="px-4.5 py-3 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-sm shadow-xs flex items-center gap-2 cursor-pointer transition-all"
            >
              <Printer className="w-4.5 h-4.5 text-blue-600" />
              <span>พิมพ์รายการแยกหมวดหมู่</span>
            </button>

            {canManageAll && (
              <button
                onClick={() => handleOpenAddInGroup('')}
                className="px-5 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-500/20 flex items-center gap-2 cursor-pointer transition-all"
              >
                <Plus className="w-4.5 h-4.5" />
                <span>เพิ่มรายการแข่งขันใหม่</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Counter Cards with Modern Colorful Badges */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-5.5 rounded-2xl flex items-center gap-4 hover:border-blue-300 transition-all shadow-xs">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-blue-500 to-sky-600 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
            <Trophy className="w-6.5 h-6.5" />
          </div>
          <div>
            <p className="text-3xl font-black text-slate-800 font-prompt">{baseCompetitions.length}</p>
            <p className="text-sm font-semibold text-slate-600">
              {canManageAll ? `เปิด ${enabledCompetitions.length} / ${competitions.length} รายการ` : 'รายการแข่งขันที่เปิดรับสมัคร'}
            </p>
          </div>
        </div>

        <div className="glass-panel p-5.5 rounded-2xl flex items-center gap-4 hover:border-emerald-300 transition-all shadow-xs">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
            <Users className="w-6.5 h-6.5" />
          </div>
          <div>
            <p className="text-3xl font-black text-slate-800 font-prompt">{participants.length}</p>
            <p className="text-sm font-semibold text-slate-600">ผู้เข้าแข่งขันที่ลงทะเบียน</p>
          </div>
        </div>

        <div className="glass-panel p-5.5 rounded-2xl flex items-center gap-4 hover:border-amber-300 transition-all shadow-xs">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
            <Award className="w-6.5 h-6.5" />
          </div>
          <div>
            <p className="text-3xl font-black text-slate-800 font-prompt">{goldCount}</p>
            <p className="text-sm font-semibold text-slate-600">เหรียญทองที่ได้รับ</p>
          </div>
        </div>

        <div className="glass-panel p-5.5 rounded-2xl flex items-center gap-4 hover:border-sky-300 transition-all shadow-xs">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-sky-500 via-blue-500 to-cyan-500 text-white shadow-md shadow-sky-500/25 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6.5 h-6.5" />
          </div>
          <div>
            <p className="text-3xl font-black text-slate-800 font-prompt">{results.length}</p>
            <p className="text-sm font-semibold text-slate-600">เกียรติบัตรอนุมัติแล้ว</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="space-y-4">
        <div className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/80 space-y-3.5">
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="w-4.5 h-4.5 text-blue-600 shrink-0" />
              <span className="text-sm font-bold text-slate-800 font-prompt">
                เลือกหมวดหมู่ / กลุ่มสาระ
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold">
                {Math.max(0, groups.length - 1)} หมวดหมู่
              </span>
              {selectedGroup !== 'ทั้งหมด' && (
                <button
                  type="button"
                  onClick={() => setSelectedGroup('ทั้งหมด')}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer ml-1"
                >
                  แสดงทั้งหมด
                </button>
              )}
            </div>

            {/* Search Box & Admin Status Filter */}
            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
              {canManageAll && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer font-sarabun"
                >
                  <option value="ALL">สถานะ: ทั้งหมด</option>
                  <option value="ENABLED">เฉพาะที่เปิด</option>
                  <option value="DISABLED">เฉพาะที่ปิด</option>
                </select>
              )}
              <div className="relative flex-1 md:w-72">
                <Search className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="ค้นหากลุ่มสาระ, รายการ, ศูนย์แข่งขัน..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-sarabun"
                />
              </div>
            </div>
          </div>

          {/* Wrapped Category Filter Pills (All visible without horizontal scrolling) */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {groups.map((group) => {
              const isActive = selectedGroup === group;
              const statusMatched = baseCompetitions.filter((comp) => {
                const enabled = comp.isEnabled !== false;
                return !canManageAll || statusFilter === 'ALL' || (statusFilter === 'ENABLED' ? enabled : !enabled);
              });
              const count = group === 'ทั้งหมด'
                ? statusMatched.length
                : statusMatched.filter((comp) => comp.group === group).length;

              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedGroup(group)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 border ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-sky-600 text-white shadow-sm shadow-blue-500/20 border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700'
                  }`}
                >
                  <span>{group}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono leading-none ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Subject Group Cards Display */}
        <div className="space-y-6">
          {Object.keys(groupedCompetitions).length === 0 ? (
            <div className="glass-panel p-12 text-center rounded-3xl space-y-3">
              <Layers className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-700 font-prompt text-base">ไม่พบรายการแข่งขันในหมวดหมู่นี้</p>
              <p className="text-sm text-slate-500">ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่น</p>
            </div>
          ) : (
            Object.entries(groupedCompetitions).map(([grpName, items]) => {
              const meta = getCategoryMeta(grpName);
              const enabledInGroup = items.filter(c => c.isEnabled !== false).length;
              return (
              <div key={grpName} className="glass-panel rounded-3xl p-6 sm:p-7 space-y-4 border border-slate-200/80 shadow-xs">
                
                {/* Category Header with Modern Colorful Icon */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-4">
                    <ModernCategoryIcon group={grpName} size="md" />
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-bold text-slate-800 font-prompt">{grpName}</h2>
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${meta.badge} border ${meta.border}`}>
                          {canManageAll ? `เปิด ${enabledInGroup} / ${items.length} รายการ` : `${items.length} รายการ`}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5 font-sarabun">
                        {items[0]?.venue ? `ศูนย์จัดการแข่งขัน: ${items[0].venue}` : meta.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleOpenPrint(grpName)}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                      title={`พิมพ์รายการแข่งขันหมวด ${grpName}`}
                    >
                      <Printer className="w-4 h-4 text-blue-600" />
                      <span>พิมพ์หมวดนี้</span>
                    </button>

                    {canManageAll && (
                      <>
                        <button
                          onClick={() => handleToggleGroup(grpName, items, true)}
                          className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                          title="เปิดทุกรายการในหมวดนี้"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>เปิดทั้งหมวด</span>
                        </button>
                        <button
                          onClick={() => handleToggleGroup(grpName, items, false)}
                          className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                          title="ปิดทุกรายการในหมวดนี้"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>ปิดทั้งหมวด</span>
                        </button>
                        <button
                          onClick={() => handleOpenAddInGroup(grpName)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="เพิ่มรายการแข่งขันในหมวดหมู่นี้"
                        >
                          <Plus className="w-4 h-4" />
                          <span>เพิ่มรายการ</span>
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setCurrentPath(`/competitions?group=${encodeURIComponent(grpName)}`)}
                      className="px-4 py-2 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>เปิดหน้ารายการ ({items.length})</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Sub-competitions Grid inside Category */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                  {items.map((comp) => {
                    const isEnabled = comp.isEnabled !== false;
                    return (
                    <div 
                      key={comp.id}
                      className={`p-4.5 rounded-2xl border transition-all space-y-3 flex flex-col justify-between relative group ${
                        isEnabled
                          ? 'bg-white border-slate-200/80 hover:border-blue-300 hover:shadow-md'
                          : 'bg-slate-50/90 border-slate-200 opacity-75'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold font-mono px-2 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100">
                              {comp.code}
                            </span>
                            {canManageAll && (
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isEnabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-600 border border-rose-200'
                              }`}>
                                {isEnabled ? 'เปิด' : 'ปิด'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                              {comp.level}
                            </span>
                            {canManageAll && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isEnabled}
                                  onClick={(e) => { e.stopPropagation(); handleToggleEnabled(comp); }}
                                  title={isEnabled ? 'ปิดรายการ' : 'เปิดรายการ'}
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
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleOpenEdit(comp); }}
                                  className="p-1 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 cursor-pointer transition-colors"
                                  title="แก้ไข"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDelete(comp); }}
                                  className="p-1 rounded-md bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                                  title="ลบ"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <h3 className="font-bold text-slate-800 text-base font-prompt leading-snug line-clamp-2">
                          {comp.name}
                        </h3>

                        {comp.venue && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-600">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{comp.venue}</span>
                          </div>
                        )}
                        {comp.date && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-600">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{comp.date}</span>
                          </div>
                        )}
                      </div>

                      {/* Action Button */}
                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500 font-sarabun">
                          ทีมละ {comp.maxParticipantsPerSchool || comp.maxParticipants || 1} คน
                        </span>
                        <div className="flex items-center gap-2">
                          {canManageAll && (
                            <button
                              onClick={() => handleOpenEdit(comp)}
                              className="text-xs text-blue-600 font-bold hover:underline cursor-pointer"
                            >
                              แก้ไข
                            </button>
                          )}
                          <button
                            disabled={!isEnabled}
                            onClick={() => setCurrentPath(isAdmin ? `/register?competitionId=${comp.id}` : '/login')}
                            className={`text-sm font-bold flex items-center gap-1 ${
                              isEnabled
                                ? 'text-blue-600 hover:underline cursor-pointer'
                                : 'text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>{!isEnabled ? 'ปิดชั่วคราว' : isAdmin ? 'ลงทะเบียน' : 'เข้าสู่ระบบเพื่อลงทะเบียน'}</span>
                          </button>
                        </div>
                      </div>

                    </div>
                    );
                  })}
                </div>

              </div>
            );
          })
        )}
        </div>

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
                    placeholder="เช่น ART-01"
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
                    placeholder="เช่น การแข่งขันวาดภาพระบายสี"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    {DEFAULT_LEVELS.map(l => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สถานที่แข่งขัน</label>
                  <input
                    type="text"
                    value={formData.venue}
                    onChange={e => setFormData({ ...formData, venue: e.target.value })}
                    placeholder="เช่น หอประชุม ร.ร.อนุบาลยโสธร"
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
                <span className="text-xs font-bold text-slate-700">เปิดใช้งานรายการแข่งขันนี้</span>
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

export default Categories;
