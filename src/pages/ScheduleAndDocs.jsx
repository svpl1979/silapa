import React, { useState, useMemo, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCompetition, getScheduleKey } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { COMPETITION_GROUPS, GROUP_VENUE_MAP } from '../data/mockData';
import { resolveCompetitionVenue, isCommitteeInScope } from '../utils/scheduleUtils';
import { getCategoryMeta, getCategoryCardStyle } from '../utils/topicIcons';
import MatchDayDocsModal from '../components/MatchDayDocsModal';
import {
  Calendar,
  Clock,
  MapPin,
  Printer,
  Search,
  Building2,
  Trophy,
  Edit3,
  Users,
  UserCheck,
  X,
  Save,
  Layers,
  RotateCcw,
  FileText,
  Lock,
} from 'lucide-react';

const ScheduleAndDocs = ({ currentPath = '' }) => {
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
    networkSchedules,
    saveCompetitionSchedule,
    bulkSaveCompetitionSchedules,
    systemLocks,
    settings,
  } = useCompetition();
  const { addToast } = useToast();

  const userTier = roleMeta?.tier ?? 0;
  const isPrivilegedAdmin = userTier >= 3;
  const isNetworkAdmin = userTier === 2;
  const isNetworkScoped = isNetworkAdmin && Boolean(user?.network) && !isPrivilegedAdmin;
  const canAccessMatchDayDocs = Boolean(user) && userTier >= 2;

  const urlQueryParams = useMemo(() => {
    const qs = currentPath?.includes('?')
      ? currentPath.split('?')[1]
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
    return new URLSearchParams(qs);
  }, [currentPath]);

  const [stageView, setStageView] = useState(() => {
    if (isNetworkScoped) return 'network';
    const st = urlQueryParams.get('stage');
    if (st === 'network' || st === 'district') return st;
    return systemLocks?.districtCompetitionOpen ? 'district' : 'network';
  });
  const [selectedNetwork, setSelectedNetwork] = useState(() => {
    if (isNetworkScoped && user?.network) return user.network;
    const net = (urlQueryParams.get('network') || '').trim();
    return net || user?.network || networkGroups[0] || '';
  });

  useEffect(() => {
    if (isNetworkScoped && user?.network) {
      setStageView('network');
      setSelectedNetwork(user.network);
      return;
    }
    const st = urlQueryParams.get('stage');
    if (st === 'network' || st === 'district') setStageView(st);
    const net = (urlQueryParams.get('network') || '').trim();
    if (net) setSelectedNetwork(net);
  }, [isNetworkScoped, user?.network, urlQueryParams]);
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [onlyWithTeams, setOnlyWithTeams] = useState(false);

  // Edit Single Schedule Modal
  const [editingComp, setEditingComp] = useState(null);
  const [form, setForm] = useState({
    date: '',
    startTime: '',
    endTime: '',
    venue: '',
    room: '',
    note: '',
  });
  const [isSaving, setIsSaving] = useState(false);

  // Bulk Group Schedule Modal
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkForm, setBulkForm] = useState({
    group: COMPETITION_GROUPS[0] || '',
    date: '',
    startTime: '',
    endTime: '',
    venue: '',
  });

  // Printable Match-Day Docs Modal (4 official match-day sheets)
  const [docsModalItems, setDocsModalItems] = useState(null);

  const canEditActiveStage =
    stageView === 'district'
      ? isPrivilegedAdmin
      : isPrivilegedAdmin || (isNetworkAdmin && (!user?.network || user.network === selectedNetwork));

  const scheduleRows = useMemo(() => {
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
                r.status === 'approved'
            )
          : (participants || []).filter(
              (p) =>
                p.competitionId === comp.id &&
                p.status === 'approved' &&
                (!isNetworkScoped || p.network === user?.network)
            );
      const judges = (committees || []).filter((c) =>
        isCommitteeInScope(c, {
          stageView,
          selectedNetwork,
          competitionId: comp.id,
          compGroup: comp.group,
        })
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

      return {
        comp,
        date: custom.date || '',
        startTime: custom.startTime || '',
        endTime: custom.endTime || '',
        venue: resolveCompetitionVenue({
          stageView,
          group: comp.group,
          customVenue: custom.venue,
          selectedNetwork,
          networkSchedules,
          groupVenueMap: GROUP_VENUE_MAP,
        }),
        room: custom.room || '',
        note: custom.note || '',
        hasCustomSchedule: Boolean(custom.date || custom.startTime || custom.venue || custom.room),
        teams,
        results: compResults,
        judges,
      };
    });
  }, [enabledCompetitions, competitionSchedules, networkSchedules, stageView, selectedNetwork, networkRegistrations, participants, networkResults, results, committees, isNetworkScoped, user?.network]);

  const combinedJudges = useMemo(() => {
    return (committees || []).filter((c) =>
      isCommitteeInScope(c, {
        stageView,
        selectedNetwork,
        groupFilter,
      })
    );
  }, [committees, stageView, selectedNetwork, groupFilter]);

  const uniqueDates = useMemo(() => {
    const set = new Set();
    scheduleRows.forEach((r) => {
      if (r.date) set.add(r.date);
    });
    return [...set].sort();
  }, [scheduleRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scheduleRows.filter((r) => {
      if (onlyWithTeams && r.teams.length === 0) return false;
      if (groupFilter !== 'ALL' && r.comp.group !== groupFilter) return false;
      if (dateFilter !== 'ALL' && r.date !== dateFilter) return false;
      if (q) {
        const hay = `${r.comp.code || ''} ${r.comp.name || ''} ${r.comp.group || ''} ${r.venue || ''} ${r.room || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scheduleRows, onlyWithTeams, groupFilter, dateFilter, searchQuery]);

  const openEditModal = (row) => {
    setEditingComp(row.comp);
    setForm({
      date: row.date || '',
      startTime: row.startTime || '',
      endTime: row.endTime || '',
      venue: row.hasCustomSchedule
        ? (row.venue || '')
        : stageView === 'network'
          ? (networkSchedules?.[selectedNetwork]?.venueName || '')
          : (GROUP_VENUE_MAP[row.comp.group] || ''),
      room: row.room || '',
      note: row.note || '',
    });
  };

  const handleSaveSingle = async (e) => {
    e.preventDefault();
    if (!editingComp || !canEditActiveStage) return;
    if (form.startTime && form.endTime && form.endTime < form.startTime) {
      addToast('เวลาสิ้นสุดต้องไม่น้อยกว่าเวลาเริ่มต้น', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      await saveCompetitionSchedule(
        stageView,
        editingComp.id,
        stageView === 'network' ? selectedNetwork : '',
        {
          date: form.date,
          startTime: form.startTime,
          endTime: form.endTime,
          venue: form.venue.trim(),
          room: form.room.trim(),
          note: form.note.trim(),
          updatedBy: user?.displayName || user?.email || 'แอดมิน',
        }
      );
      addToast(`บันทึกตารางแข่ง "${editingComp.name}" เรียบร้อยแล้ว`, 'success');
      setEditingComp(null);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกตารางแข่ง', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBulkGroup = async (e) => {
    e.preventDefault();
    if (!canEditActiveStage) return;
    const targets = (enabledCompetitions || []).filter((c) => c.group === bulkForm.group);
    if (targets.length === 0) return;

    setIsSaving(true);
    try {
      const entries = targets.map((comp) => {
        const key = getScheduleKey(
          stageView,
          comp.id,
          stageView === 'network' ? selectedNetwork : ''
        );
        const existing = competitionSchedules?.[key] || {};
        return {
          stage: stageView,
          competitionId: comp.id,
          network: stageView === 'network' ? selectedNetwork : '',
          patch: {
            ...existing,
            ...(bulkForm.date ? { date: bulkForm.date } : {}),
            ...(bulkForm.startTime ? { startTime: bulkForm.startTime } : {}),
            ...(bulkForm.endTime ? { endTime: bulkForm.endTime } : {}),
            ...(bulkForm.venue.trim() ? { venue: bulkForm.venue.trim() } : {}),
            updatedBy: user?.displayName || user?.email || 'แอดมิน',
          },
        };
      });
      await bulkSaveCompetitionSchedules(entries);
      addToast(`กำหนดตารางแข่งหมวด "${bulkForm.group}" (${targets.length} รายการ) เรียบร้อยแล้ว`, 'success');
      setIsBulkOpen(false);
    } catch {
      addToast('เกิดข้อผิดพลาดในการกำหนดตารางยกหมวดหมู่', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const formatThaiDateShort = (isoDate) => {
    if (!isoDate) return 'ยังไม่กำหนดวัน';
    try {
      return new Date(isoDate + 'T00:00:00').toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoDate;
    }
  };

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-teal-500 via-emerald-600 to-cyan-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
            <Calendar className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>{canAccessMatchDayDocs ? 'Competition Schedule & Match-Day Docs' : 'Competition Schedule & Venues'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              {canAccessMatchDayDocs ? 'ตารางแข่ง สถานที่ & เอกสารวันแข่ง' : 'ตารางแข่งและสถานที่แข่งขัน'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              {canAccessMatchDayDocs
                ? 'กำหนดวัน-เวลา ห้องแข่งขัน พิมพ์ตารางแข่ง และพิมพ์เอกสารวันแข่งขันทั้ง 4 แบบสำหรับแอดมิน'
                : 'ตรวจสอบวัน-เวลา สนามแข่งขัน และห้องแข่งขันในระดับกลุ่มเครือข่ายและระดับเขตพื้นที่'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          {canEditActiveStage && (
            <button
              type="button"
              onClick={() => {
                const grp = groupFilter !== 'ALL' ? groupFilter : COMPETITION_GROUPS[0] || '';
                setBulkForm({
                  group: grp,
                  date: '',
                  startTime: '',
                  endTime: '',
                  venue:
                    stageView === 'network'
                      ? (networkSchedules?.[selectedNetwork]?.venueName || '')
                      : (GROUP_VENUE_MAP[grp] || ''),
                });
                setIsBulkOpen(true);
              }}
              className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>กำหนดตารางยกหมวดหมู่</span>
            </button>
          )}
          {canAccessMatchDayDocs && (
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={() => setDocsModalItems(filteredRows)}
              className="px-4 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>ชุดเอกสารวันแข่ง (4 แบบ)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-blue-600" />
            <span>พิมพ์ตารางแข่ง</span>
          </button>
        </div>
      </div>

      {/* Stage Switcher + Filters */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex bg-slate-100 p-1 rounded-2xl w-fit">
            <button
              type="button"
              onClick={() => setStageView('network')}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
                stageView === 'network'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>ระดับศูนย์เครือข่าย</span>
            </button>
            {!isNetworkScoped && (
              <button
                type="button"
                onClick={() => setStageView('district')}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
                  stageView === 'district'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>ระดับเขตพื้นที่การศึกษา</span>
              </button>
            )}
          </div>

          {stageView === 'network' && (
            <div className="flex items-center gap-2">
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
                  {networkGroups.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัส, ชื่อรายการแข่งขัน, สถานที่, ห้องสอบ..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 font-sarabun"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 cursor-pointer"
          >
            <option value="ALL">-- ทุกหมวดหมู่ --</option>
            {COMPETITION_GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 cursor-pointer"
          >
            <option value="ALL">-- ทุกวันแข่ง --</option>
            {uniqueDates.map((d) => (
              <option key={d} value={d}>{formatThaiDateShort(d)}</option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold font-prompt text-slate-700 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={onlyWithTeams}
              onChange={(e) => setOnlyWithTeams(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-emerald-600"
            />
            <span>เฉพาะรายการที่มีทีมสมัคร</span>
          </label>

          {(searchQuery || groupFilter !== 'ALL' || dateFilter !== 'ALL' || onlyWithTeams) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('ALL');
                setDateFilter('ALL');
                setOnlyWithTeams(false);
              }}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ล้าง</span>
            </button>
          )}
        </div>
      </div>

      {/* Print Header (visible only when printing full table) */}
      {!docsModalItems && (
        <div className="hidden print:block text-center mb-4">
          <h2 className="text-lg font-bold font-prompt">
            ตารางกำหนดการและสถานที่แข่งขัน งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
          </h2>
          <p className="text-xs text-slate-600">
            {stageView === 'network' ? `ระดับศูนย์เครือข่าย: ${selectedNetwork}` : 'ระดับเขตพื้นที่การศึกษา'}
          </p>
        </div>
      )}

      {/* Schedule Grid */}
      {filteredRows.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center text-slate-400">
          ไม่พบรายการแข่งขันตามเงื่อนไขที่เลือก
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRows.map((row) => {
            const catMeta = getCategoryMeta(row.comp.group);
            const catStyle = getCategoryCardStyle(row.comp.group);
            const CatIcon = catMeta.icon || Calendar;
            return (
              <div
                key={row.comp.id}
                className="glass-panel p-5 rounded-3xl bg-white/95 border border-slate-200/90 hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[11px] font-bold">
                      {row.comp.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10.5px] font-bold font-prompt">
                        {row.comp.level}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold font-prompt ${
                        row.date ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {row.date ? formatThaiDateShort(row.date) : 'รอกำหนดวัน'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${catStyle.circleGrad} text-white flex items-center justify-center shrink-0`}>
                      <CatIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm sm:text-base font-prompt text-slate-900 line-clamp-2 leading-snug">
                        {row.comp.name}
                      </h3>
                      <p className="text-xs text-slate-500 font-sarabun mt-0.5">{row.comp.group}</p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 font-sarabun space-y-1 pt-2 border-t border-slate-100">
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span>
                        เวลา: {row.startTime ? `${row.startTime}${row.endTime ? ` – ${row.endTime} น.` : ' น.'}` : 'รอกำหนดเวลา'}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>
                        {row.venue}
                        {row.room ? ` (ห้อง: ${row.room})` : ''}
                      </span>
                    </p>
                    <p className="flex items-center gap-3 pt-0.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-indigo-500" />
                        ทีม: <strong className="text-slate-800">{row.teams.length}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-amber-500" />
                        กรรมการ: <strong className="text-slate-800">{row.judges.length}</strong>
                      </span>
                    </p>
                  </div>
                </div>

                {(canAccessMatchDayDocs || canEditActiveStage) && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 no-print">
                    {canAccessMatchDayDocs ? (
                      <button
                        type="button"
                        onClick={() => setDocsModalItems([row])}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold font-prompt cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>เอกสารวันแข่ง</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {canEditActiveStage && (
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>กำหนดเวลา/สถานที่</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 1: Edit Single Competition Schedule */}
      {editingComp && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto no-print"
          onClick={() => !isSaving && setEditingComp(null)}
        >
          <form
            onSubmit={handleSaveSingle}
            onClick={(e) => e.stopPropagation()}
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-200 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 font-prompt">กำหนดวัน-เวลา &amp; สถานที่แข่งขัน</h3>
                <p className="text-xs text-slate-500 font-sarabun">[{editingComp.code}] {editingComp.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingComp(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm font-sarabun">
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">วันที่แข่งขัน</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">เวลาเริ่ม</label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">เวลาสิ้นสุด</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">สถานที่ / โรงเรียนสนามสอบ</label>
                <input
                  type="text"
                  value={form.venue}
                  onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                  placeholder="เช่น โรงเรียนอนุบาลยโสธร"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">อาคาร / ห้องแข่ง</label>
                  <input
                    type="text"
                    value={form.room}
                    onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))}
                    placeholder="เช่น อาคาร 3 ห้อง 302"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">หมายเหตุหน้างาน</label>
                  <input
                    type="text"
                    value={form.note}
                    onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                    placeholder="เช่น รายงานตัวก่อน 08.30 น."
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingComp(null)}
                className="px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold font-prompt cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกตาราง'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Bulk Group Schedule */}
      {isBulkOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto no-print"
          onClick={() => !isSaving && setIsBulkOpen(false)}
        >
          <form
            onSubmit={handleSaveBulkGroup}
            onClick={(e) => e.stopPropagation()}
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-200 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 font-prompt">กำหนดวัน-เวลา &amp; สถานที่ยกหมวดหมู่</h3>
              <button
                type="button"
                onClick={() => setIsBulkOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm font-sarabun">
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">เลือกหมวดหมู่ *</label>
                <select
                  value={bulkForm.group}
                  onChange={(e) =>
                    setBulkForm((p) => ({
                      ...p,
                      group: e.target.value,
                      venue:
                        stageView === 'district'
                          ? (GROUP_VENUE_MAP[e.target.value] || p.venue)
                          : p.venue,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
                >
                  {COMPETITION_GROUPS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">วันที่แข่ง (ใช้กับทุกรายการในหมวด)</label>
                <input
                  type="date"
                  value={bulkForm.date}
                  onChange={(e) => setBulkForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">เวลาเริ่ม</label>
                  <input
                    type="time"
                    value={bulkForm.startTime}
                    onChange={(e) => setBulkForm((p) => ({ ...p, startTime: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">เวลาสิ้นสุด</label>
                  <input
                    type="time"
                    value={bulkForm.endTime}
                    onChange={(e) => setBulkForm((p) => ({ ...p, endTime: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">สถานที่แข่งขัน</label>
                <input
                  type="text"
                  value={bulkForm.venue}
                  onChange={(e) => setBulkForm((p) => ({ ...p, venue: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsBulkOpen(false)}
                className="px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold font-prompt cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer"
              >
                {isSaving ? 'กำลังบันทึก...' : 'ใช้กับทั้งหมวดหมู่'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: Printable Match-Day Docs Suite (4 แบบเอกสารวันแข่ง — Admin Only) */}
      {canAccessMatchDayDocs && (
        <MatchDayDocsModal
          isOpen={Boolean(docsModalItems)}
          onClose={() => setDocsModalItems(null)}
          initialDocType="checkin"
          items={docsModalItems || []}
          combinedJudges={combinedJudges}
          stageView={stageView}
          selectedNetwork={selectedNetwork}
          groupLabel={groupFilter === 'ALL' ? 'ทุกหมวดหมู่ / ทุกกลุ่มสาระ' : groupFilter}
          settings={settings}
        />
      )}
    </div>
  );
};

export default ScheduleAndDocs;
