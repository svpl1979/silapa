import React, { useState, useMemo, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth, ROLES } from '../context/AuthContext';
import { normalizeEntryMembers } from '../utils/memberUtils';
import { getCategoryMeta, getCategoryCardStyle, PastelCardWave } from '../utils/topicIcons';
import {
  ClipboardList, CheckCircle2, AlertCircle, Users, School, Building2, Building,
  Search, ChevronRight, ArrowLeft, ChevronDown, ChevronUp, UserPlus, Lock,
  Layers, Filter
} from 'lucide-react';

const RegistrationSummary = ({ setCurrentPath }) => {
  const {
    enabledCompetitions,
    participants,
    networkRegistrations,
    networkGroups,
  } = useCompetition();
  const { user, roleMeta, effectiveRoles, isNetworkAdmin, isDistrictAdmin, isSuperAdmin } = useAuth();

  const tier = roleMeta?.tier ?? 0;
  const isPureNetworkAdmin =
    Boolean(user) &&
    tier === 2 &&
    !isDistrictAdmin &&
    !isSuperAdmin &&
    Boolean(user.network);
  const isPureSchoolAdmin =
    Boolean(user) &&
    tier === 1 &&
    effectiveRoles.includes(ROLES.SCHOOL_ADMIN) &&
    Boolean(user.network);

  // Stage & Network scope (respects strict Network-vs-District isolation)
  const [stageView, setStageView] = useState(() =>
    isPureNetworkAdmin || isPureSchoolAdmin ? 'network' : 'district'
  );
  const [selectedNetwork, setSelectedNetwork] = useState(() =>
    isPureNetworkAdmin || isPureSchoolAdmin ? user?.network || 'ALL' : 'ALL'
  );

  // Keep locked network admin strictly scoped to their own network
  useEffect(() => {
    if (isPureNetworkAdmin && user?.network) {
      setStageView('network');
      setSelectedNetwork(user.network);
    } else if (isPureSchoolAdmin && user?.network && stageView === 'network' && selectedNetwork === 'ALL') {
      setSelectedNetwork(user.network);
    }
  }, [isPureNetworkAdmin, isPureSchoolAdmin, user?.network, stageView, selectedNetwork]);

  // View state: null = Category Cards Grid, string = Drill-down into that category group
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupFilter, setGroupFilter] = useState('all'); // 'all' | 'has_reg' | 'has_empty'
  const [itemFilter, setItemFilter] = useState('all');   // 'all' | 'registered' | 'unregistered'
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedCompId, setExpandedCompId] = useState(null);

  // Reset drill-down search/expand when switching category or stage
  useEffect(() => {
    setItemFilter('all');
    setSearchTerm('');
    setExpandedCompId(null);
  }, [selectedGroup]);

  // Active registration entries for current stage & network scope
  const activeEntries = useMemo(() => {
    if (stageView === 'network') {
      const list = Array.isArray(networkRegistrations) ? networkRegistrations : [];
      if (selectedNetwork && selectedNetwork !== 'ALL') {
        return list.filter((r) => r.network === selectedNetwork);
      }
      return list;
    }
    return Array.isArray(participants) ? participants : [];
  }, [stageView, selectedNetwork, networkRegistrations, participants]);

  // Map competitionId -> list of registrations
  const entriesByCompId = useMemo(() => {
    const map = new Map();
    activeEntries.forEach((entry) => {
      if (!entry?.competitionId) return;
      const key = String(entry.competitionId);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    });
    return map;
  }, [activeEntries]);

  // Build per-category summary cards from enabledCompetitions
  const categorySummaries = useMemo(() => {
    const groupMap = new Map();

    (enabledCompetitions || []).forEach((comp) => {
      const grp = comp.group || 'ไม่ระบุหมวดหมู่';
      if (!groupMap.has(grp)) {
        groupMap.set(grp, {
          group: grp,
          competitions: [],
          totalComps: 0,
          registeredComps: 0,
          unregisteredComps: 0,
          totalTeams: 0,
          approvedTeams: 0,
          pendingTeams: 0,
          totalStudents: 0,
          totalTeachers: 0,
        });
      }
      const bucket = groupMap.get(grp);
      const compEntries = entriesByCompId.get(String(comp.id)) || [];
      let compStudents = 0;
      let compTeachers = 0;
      let compApproved = 0;
      let compPending = 0;

      compEntries.forEach((entry) => {
        const norm = normalizeEntryMembers(entry, false);
        compStudents += norm.students.length;
        compTeachers += norm.teachers.length;
        const st = entry.status || 'approved';
        if (st === 'pending') compPending += 1;
        else if (st !== 'rejected') compApproved += 1;
      });

      const hasReg = compEntries.length > 0;
      bucket.totalComps += 1;
      if (hasReg) bucket.registeredComps += 1;
      else bucket.unregisteredComps += 1;
      bucket.totalTeams += compEntries.length;
      bucket.approvedTeams += compApproved;
      bucket.pendingTeams += compPending;
      bucket.totalStudents += compStudents;
      bucket.totalTeachers += compTeachers;

      bucket.competitions.push({
        ...comp,
        entries: compEntries,
        teamCount: compEntries.length,
        approvedCount: compApproved,
        pendingCount: compPending,
        studentCount: compStudents,
        teacherCount: compTeachers,
        hasReg,
      });
    });

    return Array.from(groupMap.values());
  }, [enabledCompetitions, entriesByCompId]);

  // Overall KPI totals across all categories
  const overallStats = useMemo(() => {
    return categorySummaries.reduce(
      (acc, cat) => {
        acc.totalComps += cat.totalComps;
        acc.registeredComps += cat.registeredComps;
        acc.unregisteredComps += cat.unregisteredComps;
        acc.totalTeams += cat.totalTeams;
        acc.totalStudents += cat.totalStudents;
        acc.totalTeachers += cat.totalTeachers;
        return acc;
      },
      {
        totalComps: 0,
        registeredComps: 0,
        unregisteredComps: 0,
        totalTeams: 0,
        totalStudents: 0,
        totalTeachers: 0,
      }
    );
  }, [categorySummaries]);

  const registeredPct =
    overallStats.totalComps > 0
      ? Math.round((overallStats.registeredComps / overallStats.totalComps) * 100)
      : 0;

  // Filtered category cards (Level 1)
  const visibleCategories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return categorySummaries.filter((cat) => {
      if (groupFilter === 'has_reg' && cat.registeredComps === 0) return false;
      if (groupFilter === 'has_empty' && cat.unregisteredComps === 0) return false;
      if (!q) return true;
      if (cat.group.toLowerCase().includes(q)) return true;
      return cat.competitions.some(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.code || '').toLowerCase().includes(q)
      );
    });
  }, [categorySummaries, groupFilter, searchTerm]);

  // Active category object (Level 2)
  const activeCategory = useMemo(
    () => categorySummaries.find((c) => c.group === selectedGroup) || null,
    [categorySummaries, selectedGroup]
  );

  // Filtered competitions inside selected category (Level 2)
  const visibleCompetitions = useMemo(() => {
    if (!activeCategory) return [];
    const q = searchTerm.trim().toLowerCase();
    return activeCategory.competitions.filter((comp) => {
      if (itemFilter === 'registered' && !comp.hasReg) return false;
      if (itemFilter === 'unregistered' && comp.hasReg) return false;
      if (!q) return true;
      return (
        (comp.name || '').toLowerCase().includes(q) ||
        (comp.level || '').toLowerCase().includes(q) ||
        (comp.code || '').toLowerCase().includes(q) ||
        comp.entries.some((e) => (e.schoolName || '').toLowerCase().includes(q))
      );
    });
  }, [activeCategory, itemFilter, searchTerm]);

  const scopeBadgeText =
    stageView === 'network'
      ? selectedNetwork && selectedNetwork !== 'ALL'
        ? `กลุ่มเครือข่าย ${selectedNetwork}`
        : 'ระดับกลุ่มเครือข่าย (ทุกเครือข่าย)'
      : 'ระดับเขตพื้นที่การศึกษา';

  return (
    <div className="space-y-5 py-2">
      {/* Header Banner */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-slate-200/80 bg-white/95 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-sky-500 to-cyan-400 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900">
                สรุปการลงทะเบียนเข้าแข่งขันรายหมวดหมู่
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold font-prompt">
                {stageView === 'network' ? <Building2 className="w-3 h-3" /> : <Building className="w-3 h-3" />}
                <span>{scopeBadgeText}</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-sarabun mt-0.5">
              ตรวจสอบจำนวนรายการที่มีผู้สมัครและรายการที่ยังไม่มีผู้สมัครแยกตามหมวดหมู่ คลิกการ์ดเพื่อดูรายละเอียดแต่ละรายการ
            </p>
          </div>
        </div>

        {/* Stage & Network Filter Controls */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {isPureNetworkAdmin ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 font-prompt">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>เครือข่าย {user?.network}</span>
            </div>
          ) : (
            <>
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setStageView('network');
                    if (isPureSchoolAdmin && user?.network) setSelectedNetwork(user.network);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-prompt transition-all cursor-pointer ${
                    stageView === 'network'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ระดับเครือข่าย
                </button>
                <button
                  type="button"
                  onClick={() => setStageView('district')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-prompt transition-all cursor-pointer ${
                    stageView === 'district'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ระดับเขตพื้นที่
                </button>
              </div>

              {stageView === 'network' && (
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <select
                    value={selectedNetwork}
                    onChange={(e) => setSelectedNetwork(e.target.value)}
                    className="pl-8 pr-7 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold font-prompt text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="ALL">ทุกกลุ่มเครือข่าย ({(networkGroups || []).length})</option>
                    {(networkGroups || []).map((net) => (
                      <option key={net} value={net}>
                        {net}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Top 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel rounded-2xl p-4 border border-slate-200/80 bg-white/95">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-slate-500">รายการเปิดแข่งทั้งหมด</span>
            <Layers className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-extrabold font-prompt text-slate-900 mt-1">
            {overallStats.totalComps} <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
          <p className="text-[11px] text-slate-500 font-sarabun mt-0.5">
            แยกตาม {categorySummaries.length} หมวดหมู่
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-emerald-200 bg-emerald-50/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-emerald-700">รายการที่มีผู้สมัครแล้ว</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold font-prompt text-emerald-800 mt-1">
            {overallStats.registeredComps}{' '}
            <span className="text-xs font-semibold text-emerald-600">({registeredPct}%)</span>
          </p>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-emerald-200/70 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${registeredPct}%` }}
            />
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-amber-200 bg-amber-50/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-amber-800">รายการที่ยังไม่มีผู้สมัคร</span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold font-prompt text-amber-900 mt-1">
            {overallStats.unregisteredComps}{' '}
            <span className="text-xs font-normal text-amber-700">รายการ</span>
          </p>
          <p className="text-[11px] text-amber-700 font-sarabun mt-0.5">
            {overallStats.unregisteredComps === 0 ? 'ครบทุกรายการแล้ว!' : 'คลิกหมวดหมู่เพื่อตรวจสอบรายการว่าง'}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-blue-200 bg-blue-50/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-prompt text-blue-700">จำนวนทีมที่สมัครรวม</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold font-prompt text-blue-900 mt-1">
            {overallStats.totalTeams} <span className="text-xs font-normal text-blue-700">ทีม</span>
          </p>
          <p className="text-[11px] text-blue-700 font-sarabun mt-0.5">
            นักเรียน {overallStats.totalStudents} คน · ครู {overallStats.totalTeachers} คน
          </p>
        </div>
      </div>

      {/* ================================================================
          LEVEL 1: CATEGORY SUMMARY CARDS GRID
         ================================================================ */}
      {!activeCategory ? (
        <div className="space-y-4">
          {/* Search & Quick Filter Bar */}
          <div className="glass-panel rounded-2xl p-3.5 border border-slate-200/80 bg-white/95 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาหมวดหมู่ หรือชื่อรายการแข่งขัน..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun focus:outline-none focus:bg-white focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all', label: `ทุกหมวด (${categorySummaries.length})` },
                {
                  id: 'has_reg',
                  label: `มีผู้สมัครแล้ว (${categorySummaries.filter((c) => c.registeredComps > 0).length})`,
                },
                {
                  id: 'has_empty',
                  label: `ยังมีรายการว่าง (${categorySummaries.filter((c) => c.unregisteredComps > 0).length})`,
                },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGroupFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt transition-all cursor-pointer ${
                    groupFilter === f.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cards Grid */}
          {visibleCategories.length === 0 ? (
            <div className="glass-panel rounded-3xl p-12 text-center border border-slate-200 bg-white/95">
              <p className="text-sm font-bold font-prompt text-slate-500">ไม่พบหมวดหมู่ที่ตรงกับเงื่อนไขการค้นหา</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleCategories.map((cat, idx) => {
                const meta = getCategoryMeta(cat.group);
                const style = getCategoryCardStyle(cat.group);
                const Icon = meta.icon || Layers;
                const pct = cat.totalComps > 0 ? Math.round((cat.registeredComps / cat.totalComps) * 100) : 0;

                return (
                  <button
                    key={cat.group}
                    type="button"
                    onClick={() => setSelectedGroup(cat.group)}
                    className={`group relative overflow-hidden rounded-3xl bg-white/95 border p-5 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-lg cursor-pointer ${style.border} ${style.cardShadow}`}
                  >
                    <PastelCardWave color={style.waveColor} opacity={0.7} heightClass="h-9" variant={idx} />

                    <div className="relative z-10 space-y-3.5">
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-md ${style.iconShadow} group-hover:scale-105 transition-transform`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className={`text-sm sm:text-base font-extrabold font-prompt text-slate-900 leading-snug line-clamp-2 ${style.titleHover}`}>
                              {cat.group}
                            </h2>
                            <p className="text-[11px] font-sarabun text-slate-500 mt-0.5">
                              ทั้งหมด {cat.totalComps} รายการ · {cat.totalTeams} ทีม
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 group-hover:text-blue-600 transition-all shrink-0 mt-1" />
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-prompt">
                          <span className="text-slate-500 font-semibold">ความครอบคลุมการสมัคร</span>
                          <span className="font-extrabold text-slate-700">{pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              pct === 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-blue-500' : 'bg-slate-300'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Registered vs Unregistered Count Pills */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200/80 px-3 py-2">
                          <p className="text-[10.5px] font-bold font-prompt text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>มีผู้สมัครแล้ว</span>
                          </p>
                          <p className="text-lg font-extrabold font-prompt text-emerald-800 leading-tight mt-0.5">
                            {cat.registeredComps}{' '}
                            <span className="text-[11px] font-normal text-emerald-600">รายการ</span>
                          </p>
                        </div>

                        <div
                          className={`rounded-2xl border px-3 py-2 ${
                            cat.unregisteredComps > 0
                              ? 'bg-amber-50/90 border-amber-200/80'
                              : 'bg-slate-50 border-slate-200/70'
                          }`}
                        >
                          <p
                            className={`text-[10.5px] font-bold font-prompt flex items-center gap-1 ${
                              cat.unregisteredComps > 0 ? 'text-amber-700' : 'text-slate-500'
                            }`}
                          >
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>ยังไม่มีผู้สมัคร</span>
                          </p>
                          <p
                            className={`text-lg font-extrabold font-prompt leading-tight mt-0.5 ${
                              cat.unregisteredComps > 0 ? 'text-amber-800' : 'text-slate-500'
                            }`}
                          >
                            {cat.unregisteredComps}{' '}
                            <span className="text-[11px] font-normal opacity-80">รายการ</span>
                          </p>
                        </div>
                      </div>

                      {/* Footer hint */}
                      <div className="flex items-center justify-between pt-0.5 text-[11px] font-prompt">
                        <span className="text-slate-500">
                          นร. {cat.totalStudents} คน · ครู {cat.totalTeachers} คน
                        </span>
                        <span className="font-bold text-blue-600 group-hover:underline">
                          ดูรายละเอียด →
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ================================================================
           LEVEL 2: DRILL-DOWN COMPETITION LIST FOR SELECTED CATEGORY
           ================================================================ */
        <div className="space-y-4">
          {/* Back & Category Header */}
          <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-slate-200/80 bg-white/95 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-prompt transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>กลับหน้าหมวดหมู่</span>
              </button>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900 truncate">
                  {activeCategory.group}
                </h2>
                <p className="text-xs text-slate-500 font-sarabun">
                  ทั้งหมด {activeCategory.totalComps} รายการ · มีผู้สมัคร{' '}
                  <span className="text-emerald-700 font-bold">{activeCategory.registeredComps}</span> · ยังไม่มีผู้สมัคร{' '}
                  <span className="text-amber-700 font-bold">{activeCategory.unregisteredComps}</span> · รวม{' '}
                  <span className="text-blue-700 font-bold">{activeCategory.totalTeams}</span> ทีม
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCurrentPath('/register')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt shadow-xs transition-colors cursor-pointer self-start md:self-auto shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>ไปหน้าลงทะเบียน</span>
            </button>
          </div>

          {/* Filter & Search inside Category */}
          <div className="glass-panel rounded-2xl p-3.5 border border-slate-200/80 bg-white/95 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาชื่อรายการ, ระดับชั้น หรือชื่อโรงเรียน..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun focus:outline-none focus:bg-white focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <Filter className="w-3.5 h-3.5 text-slate-400 mr-0.5 hidden sm:block" />
              {[
                { id: 'all', label: `ทั้งหมด (${activeCategory.totalComps})` },
                { id: 'registered', label: `มีผู้สมัคร (${activeCategory.registeredComps})` },
                { id: 'unregistered', label: `ไม่มีผู้สมัคร (${activeCategory.unregisteredComps})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setItemFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt transition-all cursor-pointer ${
                    itemFilter === f.id
                      ? f.id === 'registered'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : f.id === 'unregistered'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Competitions List with Expandable Teams Detail */}
          <div className="space-y-2.5">
            {visibleCompetitions.length === 0 ? (
              <div className="glass-panel rounded-2xl p-10 text-center border border-slate-200 bg-white/95">
                <p className="text-sm font-bold font-prompt text-slate-500">ไม่มีรายการแข่งขันในเงื่อนไขที่เลือก</p>
              </div>
            ) : (
              visibleCompetitions.map((comp, idx) => {
                const isExpanded = expandedCompId === comp.id;
                return (
                  <div
                    key={comp.id}
                    className={`glass-panel rounded-2xl border bg-white/95 overflow-hidden transition-all ${
                      comp.hasReg ? 'border-emerald-200/80' : 'border-amber-200/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedCompId(isExpanded ? null : comp.id)}
                      className="w-full px-4 sm:px-5 py-3.5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold font-prompt text-slate-900">
                              {comp.name}
                            </span>
                            {comp.level && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold font-sarabun">
                                {comp.level}
                              </span>
                            )}
                          </div>
                          {comp.hasReg ? (
                            <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                              นักเรียน {comp.studentCount} คน · ครูผู้ฝึกสอน {comp.teacherCount} คน
                              {comp.pendingCount > 0 && (
                                <span className="ml-2 text-amber-600 font-semibold">
                                  (รออนุมัติ {comp.pendingCount} ทีม)
                                </span>
                              )}
                            </p>
                          ) : (
                            <p className="text-xs text-amber-700 font-sarabun mt-0.5">
                              ยังไม่มีโรงเรียนลงทะเบียนเข้าแข่งขันในรายการนี้
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                        {comp.hasReg ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold font-prompt">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>สมัครแล้ว {comp.teamCount} ทีม</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-extrabold font-prompt">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>ยังไม่มีผู้สมัคร</span>
                          </span>
                        )}
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {/* Expanded Registered Teams Detail */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-slate-50/70 px-4 sm:px-5 py-3.5">
                        {comp.entries.length === 0 ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2">
                            <p className="text-xs text-slate-500 font-sarabun">
                              รายการนี้ยังไม่มีทีมที่ลงทะเบียน สามารถเข้าไปเพิ่มรายชื่อผู้เข้าแข่งขันได้ที่หน้าลงทะเบียน
                            </p>
                            <button
                              type="button"
                              onClick={() => setCurrentPath('/register')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer self-start sm:self-auto"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>ลงทะเบียนรายการนี้</span>
                            </button>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-left text-slate-500 border-b border-slate-200 font-prompt">
                                  <th className="py-2 pr-3 w-8 text-center">#</th>
                                  <th className="py-2 pr-3">โรงเรียน / เครือข่าย</th>
                                  <th className="py-2 pr-3">ผู้เข้าแข่งขัน (นักเรียน)</th>
                                  <th className="py-2 pr-3">ครูผู้ฝึกสอน</th>
                                  <th className="py-2 text-center">สถานะ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 font-sarabun">
                                {comp.entries.map((entry, eIdx) => {
                                  const norm = normalizeEntryMembers(entry, false);
                                  const st = entry.status || 'approved';
                                  return (
                                    <tr key={entry.id || eIdx} className="hover:bg-white/70">
                                      <td className="py-2 pr-3 text-center font-mono text-slate-400">
                                        {eIdx + 1}
                                      </td>
                                      <td className="py-2 pr-3">
                                        <div className="flex items-center gap-1.5 text-slate-800 font-semibold">
                                          <School className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                          <span>{entry.schoolName || '-'}</span>
                                        </div>
                                        {entry.network && (
                                          <p className="text-[11px] text-slate-500 pl-5">{entry.network}</p>
                                        )}
                                      </td>
                                      <td className="py-2 pr-3 text-slate-700">
                                        {norm.students.length > 0
                                          ? norm.students.map((s) => s.name).join(', ')
                                          : entry.studentName || '-'}
                                      </td>
                                      <td className="py-2 pr-3 text-slate-600">
                                        {norm.teachers.length > 0
                                          ? norm.teachers.map((t) => t.name).join(', ')
                                          : entry.teacherName || '-'}
                                      </td>
                                      <td className="py-2 text-center">
                                        {st === 'pending' ? (
                                          <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-prompt text-[10.5px] font-bold">
                                            รออนุมัติ
                                          </span>
                                        ) : st === 'rejected' ? (
                                          <span className="inline-block px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-prompt text-[10.5px] font-bold">
                                            ไม่อนุมัติ
                                          </span>
                                        ) : (
                                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-prompt text-[10.5px] font-bold">
                                            อนุมัติแล้ว
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default RegistrationSummary;
