import React, { useState, useMemo, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCompetition, getScheduleKey } from '../context/CompetitionContext';
import { COMPETITION_GROUPS, GROUP_VENUE_MAP } from '../data/mockData';
import { MATCH_DAY_DOC_TYPES } from '../utils/matchDayDocsHtml';
import MatchDayDocsModal from '../components/MatchDayDocsModal';
import {
  FileText,
  Users,
  ClipboardCheck,
  Trophy,
  UserCheck,
  Printer,
  Search,
  Building2,
  Lock,
  RotateCcw,
  Calendar,
  MapPin,
  CheckSquare,
  Square,
  Award,
  ShieldAlert,
  LogIn,
  Home,
} from 'lucide-react';

const CARD_META = {
  checkin: {
    icon: Users,
    grad: 'from-blue-600 to-indigo-600',
    border: 'border-blue-200 hover:border-blue-400',
    pill: 'bg-blue-50 text-blue-700 border-blue-200',
    btn: 'bg-blue-600 hover:bg-blue-700 text-white',
    rowBtn: 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200',
  },
  scoresheet: {
    icon: ClipboardCheck,
    grad: 'from-emerald-600 to-teal-600',
    border: 'border-emerald-200 hover:border-emerald-400',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    rowBtn: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  summary: {
    icon: Trophy,
    grad: 'from-violet-600 to-purple-600',
    border: 'border-violet-200 hover:border-violet-400',
    pill: 'bg-violet-50 text-violet-700 border-violet-200',
    btn: 'bg-violet-600 hover:bg-violet-700 text-white',
    rowBtn: 'bg-violet-50 hover:bg-violet-100 text-violet-700 border-violet-200',
  },
  judge_signin: {
    icon: UserCheck,
    grad: 'from-amber-500 to-orange-600',
    border: 'border-amber-200 hover:border-amber-400',
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    btn: 'bg-amber-600 hover:bg-amber-700 text-white',
    rowBtn: 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200',
  },
};

const MatchDayDocs = ({ setCurrentPath }) => {
  const { user, roleMeta } = useAuth();
  const {
    enabledCompetitions,
    networkRegistrations,
    participants,
    networkResults,
    results,
    committees,
    networkGroups,
    competitionSchedules,
    systemLocks,
    settings,
  } = useCompetition();

  const userTier = roleMeta?.tier ?? 0;
  const isPrivilegedAdmin = userTier >= 3;
  const isNetworkAdmin = userTier === 2;
  const isNetworkScoped = isNetworkAdmin && Boolean(user?.network) && !isPrivilegedAdmin;
  const canAccessDocs = Boolean(user) && userTier >= 2;

  const [stageView, setStageView] = useState(() =>
    isNetworkScoped ? 'network' : systemLocks?.districtCompetitionOpen ? 'district' : 'network'
  );
  const [selectedNetwork, setSelectedNetwork] = useState(
    () => user?.network || networkGroups?.[0] || ''
  );

  useEffect(() => {
    if (isNetworkScoped && user?.network) {
      setStageView('network');
      setSelectedNetwork(user.network);
    }
  }, [isNetworkScoped, user?.network]);

  useEffect(() => {
    if (!selectedNetwork && Array.isArray(networkGroups) && networkGroups.length > 0) {
      setSelectedNetwork(networkGroups[0]);
    }
  }, [selectedNetwork, networkGroups]);

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [onlyWithTeams, setOnlyWithTeams] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDocType, setModalDocType] = useState('checkin');
  const [modalItems, setModalItems] = useState([]);

  // Build competition document bundles for current stage & network
  const competitionBundles = useMemo(() => {
    return (enabledCompetitions || []).map((comp) => {
      const key = getScheduleKey(
        stageView,
        comp.id,
        stageView === 'network' ? selectedNetwork : ''
      );
      const custom = competitionSchedules?.[key] || {};

      const teams =
        stageView === 'network'
          ? (networkRegistrations || []).filter(
              (r) =>
                r.competitionId === comp.id &&
                r.network === selectedNetwork &&
                r.status !== 'rejected'
            )
          : (participants || []).filter(
              (p) =>
                p.competitionId === comp.id &&
                p.status === 'approved' &&
                (!isNetworkScoped || p.network === user?.network)
            );

      const compResults =
        stageView === 'network'
          ? (networkResults || []).filter(
              (r) => r.competitionId === comp.id && r.network === selectedNetwork
            )
          : (results || []).filter(
              (r) =>
                r.competitionId === comp.id &&
                (!isNetworkScoped || r.network === user?.network)
            );

      const judges = (committees || []).filter((c) => {
        if ((c.status || 'approved') !== 'approved') return false;
        const cStage = c.stage === 'network' ? 'network' : 'district';
        if (cStage !== stageView) return false;
        if (stageView === 'network' && c.network && c.network !== selectedNetwork) return false;
        return c.competitionId ? c.competitionId === comp.id : c.group === comp.group;
      });

      return {
        comp,
        date: custom.date || '',
        startTime: custom.startTime || '',
        endTime: custom.endTime || '',
        venue: custom.venue || GROUP_VENUE_MAP[comp.group] || 'สนามแข่งขันตามประกาศ',
        room: custom.room || '',
        note: custom.note || '',
        teams,
        results: compResults,
        judges,
      };
    });
  }, [
    enabledCompetitions,
    competitionSchedules,
    stageView,
    selectedNetwork,
    networkRegistrations,
    participants,
    networkResults,
    results,
    committees,
    isNetworkScoped,
    user?.network,
  ]);

  const filteredBundles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return competitionBundles.filter((b) => {
      if (onlyWithTeams && b.teams.length === 0) return false;
      if (groupFilter !== 'ALL' && b.comp.group !== groupFilter) return false;
      if (q) {
        const hay = `${b.comp.code || ''} ${b.comp.name || ''} ${b.comp.group || ''} ${b.comp.level || ''} ${b.venue || ''} ${b.room || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [competitionBundles, onlyWithTeams, groupFilter, searchQuery]);

  // Combined approved committees in current scope (used for consolidated judge_signin roster)
  const combinedJudges = useMemo(() => {
    return (committees || []).filter((c) => {
      if ((c.status || 'approved') !== 'approved') return false;
      const cStage = c.stage === 'network' ? 'network' : 'district';
      if (cStage !== stageView) return false;
      if (stageView === 'network' && selectedNetwork && c.network && c.network !== selectedNetwork) {
        return false;
      }
      if (groupFilter !== 'ALL' && c.group && c.group !== groupFilter) return false;
      return true;
    });
  }, [committees, stageView, selectedNetwork, groupFilter]);

  const stats = useMemo(() => {
    const activeComps = competitionBundles.filter((b) => b.teams.length > 0).length;
    const totalTeams = competitionBundles.reduce((s, b) => s + b.teams.length, 0);
    const totalResults = competitionBundles.reduce((s, b) => s + b.results.length, 0);
    return {
      activeComps,
      totalTeams,
      totalResults,
      totalJudges: combinedJudges.length,
    };
  }, [competitionBundles, combinedJudges]);

  // Keep selection valid when filter changes
  useEffect(() => {
    const validSet = new Set(filteredBundles.map((b) => b.comp.id));
    setSelectedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [filteredBundles]);

  const selectedBundles = useMemo(() => {
    if (selectedIds.length === 0) return [];
    const set = new Set(selectedIds);
    return filteredBundles.filter((b) => set.has(b.comp.id));
  }, [filteredBundles, selectedIds]);

  const allFilteredSelected =
    filteredBundles.length > 0 && selectedIds.length === filteredBundles.length;

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredBundles.map((b) => b.comp.id));
    }
  };

  const toggleSelectOne = (compId) => {
    setSelectedIds((prev) =>
      prev.includes(compId) ? prev.filter((id) => id !== compId) : [...prev, compId]
    );
  };

  const openDocsModal = (docType, itemsToOpen) => {
    setModalDocType(docType);
    setModalItems(itemsToOpen);
    setModalOpen(true);
  };

  const formatDateShort = (iso) => {
    if (!iso) return 'รอกำหนดวัน';
    try {
      return new Date(iso).toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  if (!user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="glass-panel max-w-md w-full rounded-3xl border border-slate-200 bg-white/95 p-7 text-center shadow-lg space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-slate-900 font-prompt">
              กรุณาเข้าสู่ระบบแอดมินก่อน
            </h2>
            <p className="text-sm text-slate-600 font-sarabun leading-relaxed">
              ระบบเอกสารวันแข่งขันสงวนสิทธิ์เฉพาะแอดมินกลุ่มเครือข่าย แอดมินเขตพื้นที่ และแอดมินสูงสุดเท่านั้น บุคคลทั่วไปไม่สามารถเข้าถึงได้
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCurrentPath?.('/login')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold font-prompt shadow-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>เข้าสู่ระบบ</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath?.('/')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold font-prompt cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>กลับหน้าหลัก</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!canAccessDocs) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="glass-panel max-w-md w-full rounded-3xl border border-rose-200 bg-white/95 p-7 text-center shadow-lg space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-slate-900 font-prompt">
              ไม่มีสิทธิ์เข้าถึงระบบเอกสารวันแข่งขัน
            </h2>
            <p className="text-sm text-slate-600 font-sarabun leading-relaxed">
              สงวนสิทธิ์เฉพาะแอดมินกลุ่มเครือข่าย แอดมินเขตพื้นที่ และแอดมินสูงสุดเท่านั้น
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setCurrentPath?.('/')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold font-prompt cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>กลับหน้าหลัก</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-teal-500 text-white shadow-md shadow-indigo-500/25 flex items-center justify-center shrink-0">
            <FileText className="w-7 h-7" />
          </div>
          <div>
            <div className="text-indigo-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              Match-Day Official Documents Center
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              ศูนย์เอกสารวันแข่งขัน (ระดับเครือข่าย &amp; เขตพื้นที่)
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              เตรียมและจัดพิมพ์เอกสารมาตรฐาน 4 ชุดสำหรับวันแข่งขัน: รายงานตัว นร.-ครู, บันทึกคะแนน, สรุปผล และลงเวลากรรมการ
            </p>
          </div>
        </div>
      </div>

      {/* Stage & Network Switcher */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex bg-slate-100 p-1 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setStageView('network')}
            className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              stageView === 'network'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>ระดับศูนย์เครือข่าย</span>
          </button>

          {!isNetworkScoped && (
            <button
              type="button"
              onClick={() => setStageView('district')}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                stageView === 'district'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>ระดับเขตพื้นที่การศึกษา</span>
            </button>
          )}
        </div>

        {stageView === 'network' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold font-prompt text-slate-600">ศูนย์เครือข่าย:</span>
            {isNetworkScoped ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold font-sarabun">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{user.network}</span>
              </div>
            ) : (
              <select
                value={selectedNetwork}
                onChange={(e) => setSelectedNetwork(e.target.value)}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 cursor-pointer"
              >
                {(networkGroups || []).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* 4 Official Document Type Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {MATCH_DAY_DOC_TYPES.map((doc) => {
          const meta = CARD_META[doc.id] || CARD_META.checkin;
          const Icon = meta.icon;
          const targetItems = selectedBundles.length > 0 ? selectedBundles : filteredBundles;
          const isJudgeCard = doc.id === 'judge_signin';
          const badgeCount =
            doc.id === 'checkin'
              ? `${stats.totalTeams} ทีม`
              : doc.id === 'scoresheet'
              ? `${stats.activeComps} รายการมีทีม`
              : doc.id === 'summary'
              ? `${stats.totalResults} ผลคะแนน`
              : `${stats.totalJudges} กรรมการ`;

          return (
            <div
              key={doc.id}
              className={`bg-white/95 rounded-3xl border p-4 shadow-xs transition-all flex flex-col justify-between gap-3 ${meta.border}`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${meta.grad} text-white shadow-sm flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${meta.pill}`}
                  >
                    {badgeCount}
                  </span>
                </div>

                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 font-prompt leading-snug">
                    {doc.title}
                  </h2>
                  <p className="text-xs text-slate-500 font-sarabun mt-1 leading-relaxed">
                    {doc.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!isJudgeCard && targetItems.length === 0}
                onClick={() => openDocsModal(doc.id, targetItems)}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold font-prompt flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap ${meta.btn}`}
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isJudgeCard
                    ? `พิมพ์ลงเวลากรรมการ (${stats.totalJudges})`
                    : selectedBundles.length > 0
                    ? `พิมพ์ที่เลือก (${selectedBundles.length})`
                    : `พิมพ์ชุดที่กรอง (${filteredBundles.length})`}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Filters & Selection Controls */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัส, ชื่อรายการแข่งขัน, กลุ่มสาระ, สถานที่..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 cursor-pointer"
          >
            <option value="ALL">-- ทุกกลุ่มสาระ / หมวดหมู่ --</option>
            {COMPETITION_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold font-prompt text-slate-700 cursor-pointer shrink-0 whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyWithTeams}
              onChange={(e) => setOnlyWithTeams(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-blue-600"
            />
            <span>เฉพาะรายการที่มีทีมสมัคร</span>
          </label>

          {(searchQuery || groupFilter !== 'ALL' || !onlyWithTeams) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('ALL');
                setOnlyWithTeams(true);
              }}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>รีเซ็ต</span>
            </button>
          )}
        </div>

        {/* Selection Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs font-sarabun">
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={toggleSelectAll}
              disabled={filteredBundles.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold font-prompt cursor-pointer whitespace-nowrap"
            >
              {allFilteredSelected ? (
                <CheckSquare className="w-4 h-4 text-blue-600 shrink-0" />
              ) : (
                <Square className="w-4 h-4 text-slate-500 shrink-0" />
              )}
              <span>{allFilteredSelected ? 'ยกเลิกเลือกทั้งหมด' : 'เลือกทั้งหมดที่กรอง'}</span>
            </button>
            <span className="text-slate-500">
              แสดง <strong className="text-slate-800">{filteredBundles.length}</strong> รายการ
              {selectedBundles.length > 0 && (
                <span className="ml-2 text-blue-700 font-bold">
                  (เลือกไว้ {selectedBundles.length} รายการ)
                </span>
              )}
            </span>
          </div>

          {selectedBundles.length > 0 && (
            <button
              type="button"
              onClick={() => openDocsModal('checkin', selectedBundles)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold font-prompt cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>พิมพ์ชุดเอกสารที่เลือก ({selectedBundles.length} รายการ)</span>
            </button>
          )}
        </div>
      </div>

      {/* Competitions Table */}
      <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 font-prompt">
              <tr>
                <th className="px-3.5 py-3.5 w-10 text-center">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    aria-label="เลือกทั้งหมด"
                    className="text-slate-500 hover:text-blue-600 cursor-pointer"
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="px-3.5 py-3.5 min-w-[260px] whitespace-nowrap">รายการแข่งขัน / กลุ่มสาระ</th>
                <th className="px-3.5 py-3.5 min-w-[170px] whitespace-nowrap">กำหนดการ / สถานที่</th>
                <th className="px-3.5 py-3.5 text-center whitespace-nowrap">ความพร้อมข้อมูล</th>
                <th className="px-3.5 py-3.5 text-center whitespace-nowrap">พิมพ์เอกสารวันแข่ง (4 แบบ)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sarabun">
              {filteredBundles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                    ไม่พบรายการแข่งขันตามเงื่อนไขที่เลือก
                    {onlyWithTeams && (
                      <div className="mt-1.5 text-xs">
                        ลองนำเครื่องหมายถูกออกจาก "เฉพาะรายการที่มีทีมสมัคร" เพื่อพิมพ์แบบฟอร์มเปล่า
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                filteredBundles.map((b) => {
                  const isChecked = selectedIds.includes(b.comp.id);
                  return (
                    <tr
                      key={b.comp.id}
                      className={`hover:bg-blue-50/40 transition-colors ${
                        isChecked ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      <td className="px-3.5 py-3 text-center align-middle">
                        <button
                          type="button"
                          onClick={() => toggleSelectOne(b.comp.id)}
                          className="text-slate-400 hover:text-blue-600 cursor-pointer"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>

                      <td className="px-3.5 py-3 align-middle">
                        <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[11px] font-bold whitespace-nowrap">
                            {b.comp.code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold whitespace-nowrap">
                            {b.comp.level}
                          </span>
                        </div>
                        <div className="font-bold text-slate-900 font-prompt leading-snug">
                          {b.comp.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{b.comp.group}</div>
                      </td>

                      <td className="px-3.5 py-3 align-middle text-xs text-slate-600 space-y-1">
                        <div className="inline-flex items-center gap-1 whitespace-nowrap">
                          <Calendar className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <span>
                            {formatDateShort(b.date)}
                            {b.startTime ? ` • ${b.startTime}` : ''}
                          </span>
                        </div>
                        <div className="flex items-start gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            {b.venue}
                            {b.room ? ` (${b.room})` : ''}
                          </span>
                        </div>
                      </td>

                      <td className="px-3.5 py-3 align-middle text-center">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-center">
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold whitespace-nowrap">
                            {b.teams.length} ทีม
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-1">
                            <Award className="w-3 h-3 shrink-0" />
                            <span>ผล {b.results.length}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold whitespace-nowrap">
                            กรรมการ {b.judges.length}
                          </span>
                        </div>
                      </td>

                      <td className="px-3.5 py-3 align-middle text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 flex-nowrap">
                          {MATCH_DAY_DOC_TYPES.map((doc) => {
                            const meta = CARD_META[doc.id];
                            const Icon = meta.icon;
                            return (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => openDocsModal(doc.id, [b])}
                                title={doc.title}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold font-prompt cursor-pointer transition-colors whitespace-nowrap shrink-0 ${meta.rowBtn}`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span>{doc.shortTitle}</span>
                              </button>
                            );
                          })}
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

      {/* Match-Day Printable Documents Modal */}
      <MatchDayDocsModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialDocType={modalDocType}
        items={modalItems}
        combinedJudges={combinedJudges}
        stageView={stageView}
        selectedNetwork={selectedNetwork}
        groupLabel={groupFilter === 'ALL' ? 'ทุกหมวดหมู่ / ทุกกลุ่มสาระ' : groupFilter}
        settings={settings}
      />
    </div>
  );
};

export default MatchDayDocs;
