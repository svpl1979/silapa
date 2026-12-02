import React, { useState, useMemo, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCompetition, getWorkflowKey } from '../context/CompetitionContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import { normalizeEntryMembers } from '../utils/memberUtils';
import { getEffectiveServiceFlag } from '../utils/scheduleUtils';
import {
  BarChart3,
  Download,
  Printer,
  School,
  Building2,
  Layers,
  Trophy,
  Search,
  Lock,
  RotateCcw,
  Medal,
  Users,
} from 'lucide-react';

const ReportsHub = () => {
  const { user, roleMeta } = useAuth();
  const {
    schools,
    networkGroups,
    enabledCompetitions,
    networkRegistrations,
    networkResults,
    participants,
    results,
    scoringWorkflows,
    isCompetitionPublished,
    systemLocks,
    networkSchedules,
  } = useCompetition();

  const isNetworkScoped = (roleMeta?.tier ?? 0) === 2 && Boolean(user?.network);
  const isPrivilegedViewer = (roleMeta?.tier ?? 0) >= 2;

  const [reportTab, setReportTab] = useState('schools'); // 'schools' | 'networks' | 'categories'
  const [stageView, setStageView] = useState(() =>
    isNetworkScoped ? 'network' : systemLocks?.districtCompetitionOpen ? 'district' : 'network'
  );
  const [networkFilter, setNetworkFilter] = useState(() =>
    isNetworkScoped ? user.network : 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isNetworkScoped && user?.network) {
      setStageView('network');
      setNetworkFilter(user.network);
      if (reportTab === 'networks') {
        setReportTab('schools');
      }
    }
  }, [isNetworkScoped, user?.network, reportTab]);

  const effectiveNetworkFilter = isNetworkScoped ? user.network : networkFilter;
  const canSeeMedals =
    isPrivilegedViewer ||
    getEffectiveServiceFlag(
      stageView,
      effectiveNetworkFilter,
      'allowViewResults',
      systemLocks,
      networkSchedules
    );

  const activeRegistrations = useMemo(() => {
    const base = stageView === 'network' ? networkRegistrations : participants;
    return (base || []).filter(
      (r) =>
        r.status !== 'rejected' &&
        (effectiveNetworkFilter === 'ALL' || r.network === effectiveNetworkFilter)
    );
  }, [stageView, networkRegistrations, participants, effectiveNetworkFilter]);

  const activeResults = useMemo(() => {
    const base = stageView === 'network' ? networkResults : results;
    return (base || []).filter(
      (r) =>
        (r.attendanceStatus || 'competed') === 'competed' &&
        (effectiveNetworkFilter === 'ALL' || r.network === effectiveNetworkFilter) &&
        (isPrivilegedViewer || isCompetitionPublished(stageView, r.competitionId, r.network || ''))
    );
  }, [stageView, networkResults, results, effectiveNetworkFilter, isPrivilegedViewer, isCompetitionPublished]);

  // 1. School Medal Standings
  const schoolReportRows = useMemo(() => {
    const map = new Map();
    const ensureSchool = (name, network = '') => {
      if (!name) return null;
      if (!map.has(name)) {
        map.set(name, {
          schoolName: name,
          network,
          teams: 0,
          students: 0,
          teachers: 0,
          gold: 0,
          silver: 0,
          bronze: 0,
          participate: 0,
        });
      }
      return map.get(name);
    };

    if (isNetworkScoped && user?.network) {
      (schools || [])
        .filter((s) => s.network === user.network)
        .forEach((s) => ensureSchool(s.name, s.network));
    }

    activeRegistrations.forEach((reg) => {
      const row = ensureSchool(reg.schoolName, reg.network || '');
      if (!row) return;
      row.teams += 1;
      const norm = normalizeEntryMembers(reg);
      row.students += norm.students.length;
      row.teachers += norm.teachers.length;
    });

    if (canSeeMedals) {
      activeResults.forEach((res) => {
        const row = ensureSchool(res.schoolName, res.network || '');
        if (!row) return;
        if (res.awardLevel === 'เหรียญทอง') row.gold += 1;
        else if (res.awardLevel === 'เหรียญเงิน') row.silver += 1;
        else if (res.awardLevel === 'เหรียญทองแดง') row.bronze += 1;
        else if (res.awardLevel === 'เข้าร่วม' || res.awardLevel === 'เข้าร่วมการแข่งขัน') row.participate += 1;
      });
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter((r) => !q || (r.schoolName || '').toLowerCase().includes(q) || (r.network || '').toLowerCase().includes(q))
      .sort((a, b) => {
        if (b.gold !== a.gold) return b.gold - a.gold;
        if (b.silver !== a.silver) return b.silver - a.silver;
        if (b.bronze !== a.bronze) return b.bronze - a.bronze;
        return b.teams - a.teams;
      });
  }, [activeRegistrations, activeResults, canSeeMedals, searchQuery, isNetworkScoped, user?.network, schools]);

  // Network Overview Strip for Network Admin
  const myNetworkOverview = useMemo(() => {
    if (!isNetworkScoped || !user?.network) return null;
    const netSchools = (schools || []).filter((s) => s.network === user.network);
    const joinedSet = new Set(activeRegistrations.map((r) => r.schoolName).filter(Boolean));
    let totalStudents = 0;
    let totalTeachers = 0;
    activeRegistrations.forEach((r) => {
      const norm = normalizeEntryMembers(r);
      totalStudents += norm.students.length;
      totalTeachers += norm.teachers.length;
    });
    return {
      totalSchools: netSchools.length,
      joinedSchools: joinedSet.size,
      totalTeams: activeRegistrations.length,
      totalStudents,
      totalTeachers,
      gold: canSeeMedals ? activeResults.filter((r) => r.awardLevel === 'เหรียญทอง').length : 0,
      silver: canSeeMedals ? activeResults.filter((r) => r.awardLevel === 'เหรียญเงิน').length : 0,
      bronze: canSeeMedals ? activeResults.filter((r) => r.awardLevel === 'เหรียญทองแดง').length : 0,
    };
  }, [isNetworkScoped, user?.network, schools, activeRegistrations, activeResults, canSeeMedals]);

  // 2. Network Summary Rows (18 Networks)
  const networkReportRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (networkGroups || [])
      .filter((n) => (!isNetworkScoped || n === user?.network) && (!q || n.toLowerCase().includes(q)))
      .map((netName) => {
        const regs = (networkRegistrations || []).filter(
          (r) => r.status !== 'rejected' && r.network === netName
        );
        const resList = (networkResults || []).filter(
          (r) =>
            r.network === netName &&
            (r.attendanceStatus || 'competed') === 'competed' &&
            (isPrivilegedViewer || isCompetitionPublished('network', r.competitionId, netName))
        );
        const schoolSet = new Set(regs.map((r) => r.schoolName).filter(Boolean));
        const compSet = new Set(regs.map((r) => r.competitionId).filter(Boolean));
        let students = 0;
        let teachers = 0;
        regs.forEach((r) => {
          const norm = normalizeEntryMembers(r);
          students += norm.students.length;
          teachers += norm.teachers.length;
        });
        const confirmed = [...compSet].filter((cId) => {
          const key = getWorkflowKey('network', cId, netName);
          return ['published', 'confirmed'].includes(scoringWorkflows?.[key]?.status);
        }).length;

        return {
          network: netName,
          totalSchoolsInNet: (schools || []).filter((s) => s.network === netName).length,
          joinedSchools: schoolSet.size,
          teams: regs.length,
          students,
          teachers,
          confirmed,
          activeComps: compSet.size,
          gold: canSeeMedals ? resList.filter((r) => r.awardLevel === 'เหรียญทอง').length : '-',
          silver: canSeeMedals ? resList.filter((r) => r.awardLevel === 'เหรียญเงิน').length : '-',
          bronze: canSeeMedals ? resList.filter((r) => r.awardLevel === 'เหรียญทองแดง').length : '-',
        };
      });
  }, [networkGroups, networkRegistrations, networkResults, schools, scoringWorkflows, canSeeMedals, searchQuery]);

  // 3. Category Breakdown Rows (21 Categories)
  const categoryReportRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPETITION_GROUPS.filter((g) => !q || g.toLowerCase().includes(q)).map((group) => {
      const compsInGroup = (enabledCompetitions || []).filter((c) => c.group === group);
      const compIdSet = new Set(compsInGroup.map((c) => c.id));
      const regs = activeRegistrations.filter((r) => r.group === group || compIdSet.has(r.competitionId));
      const resList = activeResults.filter((r) => compIdSet.has(r.competitionId));
      let students = 0;
      let teachers = 0;
      regs.forEach((r) => {
        const norm = normalizeEntryMembers(r);
        students += norm.students.length;
        teachers += norm.teachers.length;
      });
      return {
        group,
        totalComps: compsInGroup.length,
        teams: regs.length,
        students,
        teachers,
        gold: canSeeMedals ? resList.filter((r) => r.awardLevel === 'เหรียญทอง').length : '-',
        silver: canSeeMedals ? resList.filter((r) => r.awardLevel === 'เหรียญเงิน').length : '-',
        bronze: canSeeMedals ? resList.filter((r) => r.awardLevel === 'เหรียญทองแดง').length : '-',
      };
    });
  }, [enabledCompetitions, activeRegistrations, activeResults, canSeeMedals, searchQuery]);

  const handleExportExcelCSV = () => {
    let headers = [];
    let rows = [];
    let fileName = 'silapa-report.csv';

    if (reportTab === 'schools') {
      headers = ['อันดับ', 'โรงเรียน', 'ศูนย์เครือข่าย', 'ทีม', 'นักเรียน', 'ครู', 'เหรียญทอง', 'เหรียญเงิน', 'เหรียญทองแดง', 'เข้าร่วม'];
      rows = schoolReportRows.map((r, i) => [
        i + 1,
        r.schoolName,
        r.network,
        r.teams,
        r.students,
        r.teachers,
        canSeeMedals ? r.gold : '-',
        canSeeMedals ? r.silver : '-',
        canSeeMedals ? r.bronze : '-',
        canSeeMedals ? r.participate : '-',
      ]);
      fileName = `school-medals-${stageView}.csv`;
    } else if (reportTab === 'networks') {
      headers = ['ศูนย์เครือข่าย', 'โรงเรียนทั้งหมด', 'เข้าร่วมแข่ง', 'ทีม', 'นักเรียน', 'ครู', 'ประกาศผลแล้ว', 'เหรียญทอง', 'เหรียญเงิน', 'เหรียญทองแดง'];
      rows = networkReportRows.map((r) => [
        r.network,
        r.totalSchoolsInNet,
        r.joinedSchools,
        r.teams,
        r.students,
        r.teachers,
        `${r.confirmed}/${r.activeComps}`,
        r.gold,
        r.silver,
        r.bronze,
      ]);
      fileName = 'networks-summary.csv';
    } else {
      headers = ['หมวดหมู่ / กลุ่มสาระ', 'จำนวนรายการ', 'จำนวนทีม', 'นักเรียน', 'ครู', 'เหรียญทอง', 'เหรียญเงิน', 'เหรียญทองแดง'];
      rows = categoryReportRows.map((r) => [
        r.group,
        r.totalComps,
        r.teams,
        r.students,
        r.teachers,
        r.gold,
        r.silver,
        r.bronze,
      ]);
      fileName = `categories-summary-${stageView}.csv`;
    }

    const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25 flex items-center justify-center shrink-0">
            <BarChart3 className="w-7 h-7" />
          </div>
          <div>
            <div className="text-indigo-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              Competition Reports &amp; Medal Standings
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              ศูนย์รายงาน &amp; สรุปเหรียญรางวัลรายโรงเรียน
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              สรุปจำนวนทีม นักเรียน ครู เหรียญรางวัลแยกตามโรงเรียน ศูนย์เครือข่าย และกลุ่มสาระ พร้อมส่งออก Excel/PDF
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcelCSV}
            className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ส่งออก Excel (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-blue-600" />
            <span>พิมพ์รายงาน / PDF</span>
          </button>
        </div>
      </div>

      {!canSeeMedals && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-sarabun flex items-center gap-2 no-print">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>ขณะนี้ยังปิดการแสดงผลเหรียญรางวัลสำหรับบุคคลทั่วไป (แสดงเฉพาะสถิติจำนวนทีมและผู้เข้าร่วม)</span>
        </div>
      )}

      {myNetworkOverview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
          <div className="p-4 rounded-3xl bg-white/95 border border-emerald-200/80 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-xs font-bold font-prompt">โรงเรียนในเครือข่าย</span>
              <School className="w-4 h-4 shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-prompt text-slate-900">
              {myNetworkOverview.joinedSchools}
              <span className="text-sm font-semibold text-slate-400"> / {myNetworkOverview.totalSchools} แห่ง</span>
            </p>
            <p className="text-[11px] text-slate-500 font-sarabun truncate">
              ส่งรายชื่อเข้าร่วมในเครือข่าย {user.network}
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-white/95 border border-blue-200/80 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-blue-700">
              <span className="text-xs font-bold font-prompt">ทีมที่ลงทะเบียน</span>
              <Trophy className="w-4 h-4 shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-prompt text-slate-900">
              {myNetworkOverview.totalTeams}
              <span className="text-sm font-semibold text-slate-400"> ทีม</span>
            </p>
            <p className="text-[11px] text-slate-500 font-sarabun">
              {stageView === 'network' ? 'รอบคัดเลือกระดับเครือข่าย' : 'ตัวแทนระดับเขตฯ ของเครือข่าย'}
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-white/95 border border-indigo-200/80 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-indigo-700">
              <span className="text-xs font-bold font-prompt">นักเรียน &amp; ครูในเครือข่าย</span>
              <Users className="w-4 h-4 shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-prompt text-slate-900">
              {myNetworkOverview.totalStudents}
              <span className="text-sm font-semibold text-slate-400"> คน</span>
            </p>
            <p className="text-[11px] text-slate-500 font-sarabun">
              ครูผู้ฝึกสอนรวม {myNetworkOverview.totalTeachers} ท่าน
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-white/95 border border-amber-200/80 shadow-xs space-y-1">
            <div className="flex items-center justify-between text-amber-700">
              <span className="text-xs font-bold font-prompt">สรุปเหรียญรางวัล</span>
              <Medal className="w-4 h-4 shrink-0" />
            </div>
            <p className="text-lg sm:text-xl font-extrabold font-prompt text-slate-900">
              {myNetworkOverview.gold} ทอง · {myNetworkOverview.silver} เงิน · {myNetworkOverview.bronze} ทองแดง
            </p>
            <p className="text-[11px] text-slate-500 font-sarabun">
              เฉพาะโรงเรียนในเครือข่าย {user.network}
            </p>
          </div>
        </div>
      )}

      {/* Tabs & Filters */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-2xl w-fit">
            {[
              {
                id: 'schools',
                label: isNetworkScoped ? 'สรุปรายโรงเรียนในเครือข่าย' : 'สรุปเหรียญรายโรงเรียน',
                icon: School,
              },
              ...(!isNetworkScoped
                ? [{ id: 'networks', label: 'สรุปรวม 18 ศูนย์เครือข่าย', icon: Building2 }]
                : []),
              { id: 'categories', label: 'สรุปรายกลุ่มสาระ (21 หมวด)', icon: Layers },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setReportTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
                    reportTab === t.id ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {reportTab !== 'networks' && (
            <div className="inline-flex bg-slate-100 p-1 rounded-2xl w-fit">
              <button
                type="button"
                onClick={() => setStageView('network')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt cursor-pointer ${
                  stageView === 'network' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                }`}
              >
                ระดับเครือข่าย
              </button>
              {!isNetworkScoped && (
                <button
                  type="button"
                  onClick={() => setStageView('district')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt cursor-pointer ${
                    stageView === 'district' ? 'bg-blue-600 text-white' : 'text-slate-600'
                  }`}
                >
                  ระดับเขตพื้นที่
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อโรงเรียน, ศูนย์เครือข่าย, หรือกลุ่มสาระ..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-indigo-500 font-sarabun"
            />
          </div>

          {reportTab !== 'networks' && (
            isNetworkScoped ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold font-sarabun shrink-0">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>เครือข่าย: {user.network} (เฉพาะในสังกัด)</span>
              </div>
            ) : (
              <select
                value={networkFilter}
                onChange={(e) => setNetworkFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 cursor-pointer"
              >
                <option value="ALL">-- ทุกศูนย์เครือข่าย --</option>
                {networkGroups.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            )
          )}

          {(searchQuery || (!isNetworkScoped && networkFilter !== 'ALL')) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                if (!isNetworkScoped) setNetworkFilter('ALL');
              }}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ล้าง</span>
            </button>
          )}
        </div>
      </div>

      {/* Report Tables */}
      <div className="glass-panel rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          {reportTab === 'schools' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-indigo-50/80 border-b border-slate-200 text-xs font-prompt text-slate-700">
                  <th className="px-4 py-3.5 text-center w-14">#</th>
                  <th className="px-4 py-3.5 text-left">โรงเรียน</th>
                  <th className="px-4 py-3.5 text-left">ศูนย์เครือข่าย</th>
                  <th className="px-3 py-3.5 text-center">ทีม</th>
                  <th className="px-3 py-3.5 text-center">นักเรียน</th>
                  <th className="px-3 py-3.5 text-center">ครู</th>
                  <th className="px-3 py-3.5 text-center text-amber-700">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-amber-500" /><span>ทอง</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center text-slate-600">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-slate-400" /><span>เงิน</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center text-orange-700">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-orange-500" /><span>ทองแดง</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center">เข้าร่วม</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sarabun">
                {schoolReportRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      ยังไม่มีข้อมูลโรงเรียนที่ส่งเข้าแข่งขันในเงื่อนไขนี้
                    </td>
                  </tr>
                ) : (
                  schoolReportRows.map((r, i) => (
                    <tr key={r.schoolName} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-center font-mono font-bold text-slate-500">{i + 1}</td>
                      <td className="px-4 py-3 font-bold font-prompt text-slate-900">{r.schoolName}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{r.network || '-'}</td>
                      <td className="px-3 py-3 text-center font-bold">{r.teams}</td>
                      <td className="px-3 py-3 text-center">{r.students}</td>
                      <td className="px-3 py-3 text-center">{r.teachers}</td>
                      <td className="px-3 py-3 text-center font-bold text-amber-600">{canSeeMedals ? r.gold : '-'}</td>
                      <td className="px-3 py-3 text-center font-bold text-slate-600">{canSeeMedals ? r.silver : '-'}</td>
                      <td className="px-3 py-3 text-center font-bold text-orange-600">{canSeeMedals ? r.bronze : '-'}</td>
                      <td className="px-3 py-3 text-center text-slate-500">{canSeeMedals ? r.participate : '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {reportTab === 'networks' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-emerald-50/80 border-b border-slate-200 text-xs font-prompt text-slate-700">
                  <th className="px-4 py-3.5 text-left">ศูนย์เครือข่าย</th>
                  <th className="px-3 py-3.5 text-center">รร.ทั้งหมด</th>
                  <th className="px-3 py-3.5 text-center">รร.ร่วมแข่ง</th>
                  <th className="px-3 py-3.5 text-center">ทีม</th>
                  <th className="px-3 py-3.5 text-center">นักเรียน</th>
                  <th className="px-3 py-3.5 text-center">ครู</th>
                  <th className="px-3 py-3.5 text-center">ประกาศผลแล้ว</th>
                  <th className="px-3 py-3.5 text-center text-amber-700">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-amber-500" /><span>ทอง</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center text-slate-600">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-slate-400" /><span>เงิน</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center text-orange-700">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-orange-500" /><span>ทองแดง</span></span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sarabun">
                {networkReportRows.map((r) => (
                  <tr key={r.network} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold font-prompt text-slate-900">{r.network}</td>
                    <td className="px-3 py-3 text-center text-slate-500">{r.totalSchoolsInNet}</td>
                    <td className="px-3 py-3 text-center font-bold text-emerald-700">{r.joinedSchools}</td>
                    <td className="px-3 py-3 text-center font-bold">{r.teams}</td>
                    <td className="px-3 py-3 text-center">{r.students}</td>
                    <td className="px-3 py-3 text-center">{r.teachers}</td>
                    <td className="px-3 py-3 text-center font-mono text-xs font-bold text-blue-700">
                      {r.confirmed} / {r.activeComps}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-amber-600">{r.gold}</td>
                    <td className="px-3 py-3 text-center font-bold text-slate-600">{r.silver}</td>
                    <td className="px-3 py-3 text-center font-bold text-orange-600">{r.bronze}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportTab === 'categories' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-blue-50/80 border-b border-slate-200 text-xs font-prompt text-slate-700">
                  <th className="px-4 py-3.5 text-left">หมวดหมู่ / กลุ่มสาระการเรียนรู้</th>
                  <th className="px-3 py-3.5 text-center">รายการเปิดรับ</th>
                  <th className="px-3 py-3.5 text-center">ทีมสมัคร</th>
                  <th className="px-3 py-3.5 text-center">นักเรียน</th>
                  <th className="px-3 py-3.5 text-center">ครู</th>
                  <th className="px-3 py-3.5 text-center text-amber-700">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-amber-500" /><span>ทอง</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center text-slate-600">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-slate-400" /><span>เงิน</span></span>
                  </th>
                  <th className="px-3 py-3.5 text-center text-orange-700">
                    <span className="inline-flex items-center justify-center gap-1"><Medal className="w-3.5 h-3.5 text-orange-500" /><span>ทองแดง</span></span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sarabun">
                {categoryReportRows.map((r) => (
                  <tr key={r.group} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold font-prompt text-slate-900">{r.group}</td>
                    <td className="px-3 py-3 text-center">{r.totalComps}</td>
                    <td className="px-3 py-3 text-center font-bold text-blue-700">{r.teams}</td>
                    <td className="px-3 py-3 text-center">{r.students}</td>
                    <td className="px-3 py-3 text-center">{r.teachers}</td>
                    <td className="px-3 py-3 text-center font-bold text-amber-600">{r.gold}</td>
                    <td className="px-3 py-3 text-center font-bold text-slate-600">{r.silver}</td>
                    <td className="px-3 py-3 text-center font-bold text-orange-600">{r.bronze}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportsHub;
