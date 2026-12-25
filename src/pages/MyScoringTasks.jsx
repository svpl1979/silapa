import React, { useState, useMemo, useEffect } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition, getWorkflowKey, getScheduleKey, getTopScoreTieInfo } from '../context/CompetitionContext';
import { subscribeCompetitionResults } from '../firebase/firestore';
import { useToast } from '../context/ToastContext';
import { GROUP_VENUE_MAP, COMPETITION_GROUPS } from '../data/mockData';
import { resolveCompetitionVenue } from '../utils/scheduleUtils';
import { getCategoryMeta, getCategoryCardStyle } from '../utils/topicIcons';
import {
  ClipboardCheck,
  Search,
  Trophy,
  Building2,
  Users,
  UserCheck,
  Printer,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Save,
  MapPin,
  Award,
  RotateCcw,
  Send,
  Ban,
  UserX,
  AlertTriangle,
  History,
  MessageSquare,
  ShieldCheck,
  ArrowUpDown,
  Lightbulb,
  Check,
} from 'lucide-react';

const computeMedal = (scoreNum, attendanceStatus = 'competed') => {
  if (attendanceStatus === 'absent') return 'ไม่มาแข่ง';
  if (attendanceStatus === 'disqualified') return 'ถูกตัดสิทธิ์';
  if (scoreNum === null || scoreNum === undefined || isNaN(scoreNum)) return '';
  if (scoreNum >= 80) return 'เหรียญทอง';
  if (scoreNum >= 70) return 'เหรียญเงิน';
  if (scoreNum >= 60) return 'เหรียญทองแดง';
  return 'เข้าร่วมการแข่งขัน';
};

const MEDAL_BADGE = {
  'เหรียญทอง': 'bg-amber-100 text-amber-800 border-amber-300',
  'เหรียญเงิน': 'bg-slate-100 text-slate-700 border-slate-300',
  'เหรียญทองแดง': 'bg-orange-100 text-orange-800 border-orange-300',
  'เข้าร่วม': 'bg-slate-50 text-slate-500 border-slate-200',
  'เข้าร่วมการแข่งขัน': 'bg-slate-50 text-slate-600 border-slate-200',
  'ไม่มาแข่ง': 'bg-slate-100 text-slate-600 border-slate-300',
  'ถูกตัดสิทธิ์': 'bg-rose-100 text-rose-700 border-rose-300',
};

const WORKFLOW_BADGES = {
  unscored: { label: 'ยังไม่กรอก', cls: 'bg-slate-100 text-slate-700 border-slate-300', icon: Clock },
  partial: { label: 'กรอกบางส่วน', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },
  ready: { label: 'กรอกครบ-รอส่ง', cls: 'bg-sky-50 text-sky-700 border-sky-200', icon: ClipboardCheck },
  submitted: { label: 'ส่งรอตรวจสอบ', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Send },
  returned: { label: 'ถูกส่งกลับให้แก้', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: AlertTriangle },
  published: { label: 'ประกาศผลแล้ว', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  confirmed: { label: 'ยืนยันเป็นทางการ', cls: 'bg-teal-600 text-white border-teal-600', icon: ShieldCheck },
  no_teams: { label: 'ยังไม่มีทีมสมัคร', cls: 'bg-slate-50 text-slate-400 border-slate-200', icon: Users },
};

const formatTimeOnly = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
};

const formatDateTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

const MyScoringTasks = ({ setCurrentPath }) => {
  const { user, effectiveRoles, roleMeta, canScoreTasks } = useAuth();
  const {
    enabledCompetitions,
    networkRegistrations,
    networkResults,
    participants,
    results,
    committees,
    networkGroups,
    saveNetworkResult,
    deleteNetworkResult,
    recalcNetworkRanks,
    saveResult,
    deleteResult,
    recalcDistrictRanks,
    scoringWorkflows,
    updateScoringWorkflow,
    mergeLiveCompetitionResults,
    competitionSchedules,
    networkSchedules,
    systemLocks,
    issuedCertificates,
  } = useCompetition();
  const { addToast, confirmDialog, promptDialog } = useToast();

  const effectiveTier = roleMeta?.tier ?? 0;
  const isPrivilegedAdmin = effectiveTier >= 3;
  const isNetworkAdmin = effectiveTier === 2;
  const isAdminReviewer = isNetworkAdmin || isPrivilegedAdmin;
  const isTier1Scorer = effectiveTier === 1;

  const [stageView, setStageView] = useState(() => {
    if (isTier1Scorer && user?.assignedStage === 'district') return 'district';
    if (isPrivilegedAdmin && systemLocks?.districtCompetitionOpen) return 'district';
    return 'network';
  });

  useEffect(() => {
    if (!isTier1Scorer) return;
    if (user?.assignedStage === 'district') {
      setStageView('district');
    } else if (!user?.assignedStage || user?.assignedStage === 'network') {
      setStageView('network');
    }
  }, [isTier1Scorer, user?.assignedStage]);

  const [selectedNetwork, setSelectedNetwork] = useState(
    () => user?.network || networkGroups[0] || ''
  );

  useEffect(() => {
    if ((isTier1Scorer || isNetworkAdmin) && user?.network) {
      setSelectedNetwork(user.network);
    } else if (!selectedNetwork && networkGroups.length > 0) {
      setSelectedNetwork(networkGroups[0]);
    }
  }, [isTier1Scorer, isNetworkAdmin, user, networkGroups, selectedNetwork]);

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedCompId, setSelectedCompId] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('score');
  const [draftScores, setDraftScores] = useState({});
  const [noteDraft, setNoteDraft] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [isSavingAll, setIsSavingAll] = useState(false);

  const assignedCompIds = useMemo(() => new Set(user?.assignedCompetitions || []), [user]);
  const assignedGroupSet = useMemo(() => new Set(user?.assignedGroups || []), [user]);

  const assignedBaseComps = useMemo(
    () =>
      (enabledCompetitions || []).filter((c) => {
        if (isTier1Scorer) {
          return assignedCompIds.has(c.id) || assignedGroupSet.has(c.group);
        }
        return true;
      }),
    [enabledCompetitions, isTier1Scorer, assignedCompIds, assignedGroupSet]
  );

  const tasks = useMemo(() => {
    return assignedBaseComps
      .map((comp) => {
        const teams =
          stageView === 'network'
            ? (networkRegistrations || []).filter(
                (r) =>
                  r.competitionId === comp.id &&
                  r.network === selectedNetwork &&
                  r.status === 'approved'
              )
            : (participants || []).filter(
                (p) => p.competitionId === comp.id && p.status === 'approved'
              );

        const scoredItems =
          stageView === 'network'
            ? (networkResults || []).filter(
                (r) =>
                  r.competitionId === comp.id &&
                  r.network === selectedNetwork &&
                  teams.some((t) => t.id === r.networkRegId)
              )
            : (results || []).filter(
                (r) =>
                  r.competitionId === comp.id &&
                  teams.some((t) => t.id === r.participantId)
              );

        const wfKey = getWorkflowKey(
          stageView,
          comp.id,
          stageView === 'network' ? selectedNetwork : ''
        );
        const workflow = scoringWorkflows?.[wfKey] || {
          status: 'draft',
          noteToAdmin: '',
          adminReturnNote: '',
          history: [],
        };

        const teamCount = teams.length;
        const filledCount = teams.filter((team) => {
          const r =
            stageView === 'network'
              ? scoredItems.find((x) => x.networkRegId === team.id)
              : scoredItems.find((x) => x.participantId === team.id);
          if (!r) return false;
          const att = r.attendanceStatus || 'competed';
          if (att === 'absent' || att === 'disqualified') return true;
          return r.score !== null && r.score !== undefined && r.score !== '' && !isNaN(Number(r.score));
        }).length;

        const wfStatus = workflow.status || 'draft';
        let displayStatus = wfStatus;
        if (wfStatus === 'draft') {
          if (teamCount === 0) displayStatus = 'no_teams';
          else if (filledCount === 0) displayStatus = 'unscored';
          else if (filledCount < teamCount) displayStatus = 'partial';
          else displayStatus = 'ready';
        }

        const schedKey = getScheduleKey(stageView, comp.id, stageView === 'network' ? selectedNetwork : '');
        const sched = competitionSchedules?.[schedKey] || null;
        const baseVenue = resolveCompetitionVenue({
          stageView,
          group: comp.group,
          customVenue: sched?.venue,
          selectedNetwork,
          networkSchedules,
          groupVenueMap: GROUP_VENUE_MAP,
        });
        const venueStr = sched?.room ? `${baseVenue} (${sched.room})` : baseVenue;
        const scheduleDate = sched?.date || '';
        const scheduleTime = sched?.startTime
          ? `${sched.startTime}${sched.endTime ? `–${sched.endTime}` : ''} น.`
          : '';

        return {
          comp,
          teams,
          scoredItems,
          teamCount,
          filledCount,
          unfilledCount: Math.max(0, teamCount - filledCount),
          workflow,
          wfStatus,
          displayStatus,
          venue: venueStr,
          scheduleDate,
          scheduleTime,
        };
      })
      .filter((t) => t.teamCount > 0);
  }, [
    assignedBaseComps,
    stageView,
    networkRegistrations,
    networkResults,
    participants,
    results,
    scoringWorkflows,
    competitionSchedules,
    networkSchedules,
    selectedNetwork,
  ]);

  const summary = useMemo(() => {
    const byStatus = {
      unscored: 0,
      partial: 0,
      ready: 0,
      submitted: 0,
      returned: 0,
      published: 0,
    };
    tasks.forEach((t) => {
      if (t.displayStatus === 'published' || t.displayStatus === 'confirmed') {
        byStatus.published += 1;
      } else if (byStatus[t.displayStatus] !== undefined) {
        byStatus[t.displayStatus] += 1;
      }
    });
    const unscoredOrPartial = byStatus.unscored + byStatus.partial + byStatus.ready + byStatus.returned;
    return {
      totalAssigned: tasks.length,
      unscoredOrPartial,
      submitted: byStatus.submitted,
      published: byStatus.published,
      byStatus,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const order = {
      returned: 0,
      submitted: 1,
      partial: 2,
      unscored: 3,
      ready: 4,
      published: 5,
      confirmed: 6,
      no_teams: 7,
    };
    return tasks
      .filter((t) => {
        const matchGroup = groupFilter === 'ALL' || t.comp.group === groupFilter;
        const matchStatus =
          statusFilter === 'ALL'
            ? true
            : statusFilter === 'pending_work'
            ? ['unscored', 'partial', 'ready', 'returned'].includes(t.displayStatus)
            : statusFilter === 'published'
            ? ['published', 'confirmed'].includes(t.displayStatus)
            : t.displayStatus === statusFilter;
        const matchQ =
          !q ||
          (t.comp.name || '').toLowerCase().includes(q) ||
          (t.comp.code || '').toLowerCase().includes(q) ||
          (t.comp.group || '').toLowerCase().includes(q);
        return matchGroup && matchStatus && matchQ;
      })
      .sort((a, b) => (order[a.displayStatus] ?? 9) - (order[b.displayStatus] ?? 9));
  }, [tasks, groupFilter, statusFilter, searchQuery]);

  const availableGroups = useMemo(() => {
    const counts = new Map();
    tasks.forEach((t) => {
      const grp = t.comp?.group || 'อื่นๆ';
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
  }, [tasks]);

  const groupedFilteredTasks = useMemo(() => {
    const map = new Map();
    filteredTasks.forEach((t) => {
      const grp = t.comp?.group || 'อื่นๆ';
      if (!map.has(grp)) map.set(grp, []);
      map.get(grp).push(t);
    });
    const ordered = [];
    COMPETITION_GROUPS.forEach((g) => {
      if (map.has(g)) ordered.push({ group: g, items: map.get(g) });
    });
    map.forEach((items, grp) => {
      if (!COMPETITION_GROUPS.includes(grp)) ordered.push({ group: grp, items });
    });
    return ordered;
  }, [filteredTasks]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.comp.id === selectedCompId) || null,
    [tasks, selectedCompId]
  );

  // Real-time listener for the currently opened competition's scores (Upgrade Item 7)
  useEffect(() => {
    if (!selectedCompId) return undefined;
    const netScope = stageView === 'network' ? selectedNetwork : '';
    const unsubscribe = subscribeCompetitionResults(stageView, selectedCompId, netScope, (liveItems) => {
      mergeLiveCompetitionResults(stageView, selectedCompId, netScope, liveItems);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [selectedCompId, stageView, selectedNetwork, mergeLiveCompetitionResults]);

  // Sync draftScores and noteDraft when opening a competition
  useEffect(() => {
    if (!activeTask) return;
    const map = {};
    activeTask.teams.forEach((team) => {
      const res =
        stageView === 'network'
          ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
          : activeTask.scoredItems.find((r) => r.participantId === team.id);
      if (res && (res.attendanceStatus || 'competed') === 'competed' && res.score !== undefined && res.score !== null) {
        map[team.id] = String(res.score);
      }
    });
    setDraftScores(map);
    setNoteDraft(activeTask.workflow?.noteToAdmin || '');
  }, [activeTask?.comp?.id, stageView, selectedNetwork]);

  // Edit Permissions per Draft 5.2
  const isTimeWindowClosed =
    !isAdminReviewer &&
    (stageView === 'network'
      ? systemLocks?.allowNetworkScoring === false
      : systemLocks?.allowDistrictScoring === false);

  const isScorerLockedByWorkflow =
    !isAdminReviewer &&
    activeTask &&
    ['submitted', 'published', 'confirmed'].includes(activeTask.wfStatus);

  const isLockedByPublished =
    Boolean(activeTask && activeTask.wfStatus === 'published');

  const isAdminLockedByConfirm =
    Boolean(activeTask && activeTask.wfStatus === 'confirmed');

  const canEditScoresNow =
    Boolean(activeTask) &&
    !isTimeWindowClosed &&
    !isScorerLockedByWorkflow &&
    !isLockedByPublished &&
    !isAdminLockedByConfirm;

  const activeTopTie = useMemo(() => {
    const info = activeTask ? getTopScoreTieInfo(activeTask.scoredItems) : { hasTopScoreTie: false, topScore: null, tiedIds: [], tiedTeams: [] };
    return { ...info, tiedIdSet: new Set(info.tiedIds || []) };
  }, [activeTask]);

  const matchingCommittees = useMemo(() => {
    if (!activeTask) return [];
    return (committees || []).filter((c) => {
      if ((c.status || 'approved') !== 'approved') return false;
      const cStage = c.stage === 'network' ? 'network' : 'district';
      if (cStage !== stageView) return false;
      if (stageView === 'network' && c.network && c.network !== selectedNetwork) {
        return false;
      }
      if (c.competitionId) return c.competitionId === activeTask.comp.id;
      return c.group === activeTask.comp.group;
    });
  }, [committees, activeTask, stageView, selectedNetwork]);

  const actorName = user?.displayName || user?.email || 'เจ้าหน้าที่';
  const wfNetScope = stageView === 'network' ? selectedNetwork : '';

  const persistTeamResult = async (team, { score, attendanceStatus = 'competed', dqReason = '', manualRank = undefined }, auditActionLabel = null) => {
    if (!activeTask) return;
    const nowIso = new Date().toISOString();
    const existingRes =
      stageView === 'network'
        ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
        : activeTask.scoredItems.find((r) => r.participantId === team.id);

    const payloadBase = {
      competitionId: activeTask.comp.id,
      competitionName: `${activeTask.comp.name} (${activeTask.comp.level})`,
      schoolName: team.schoolName,
      studentName: team.studentName,
      teacherName: team.teacherName || '',
      attendanceStatus,
      dqReason: attendanceStatus === 'disqualified' ? dqReason : '',
      // P10: Preserve original score as evidence when disqualified; only clear for absent
      score: attendanceStatus === 'absent' ? null : (score ?? existingRes?.score ?? null),
      ...(manualRank !== undefined ? { manualRank } : {}),
      scoredBy: actorName,
      scoredAt: nowIso,
    };

    if (stageView === 'network') {
      await saveNetworkResult({
        networkRegId: team.id,
        network: selectedNetwork,
        ...payloadBase,
      });
    } else {
      await saveResult({
        participantId: team.id,
        network: team.network || '',
        rank: existingRes?.rank || 1,
        isRepresentative: existingRes?.isRepresentative || false,
        ...payloadBase,
      });
      await recalcDistrictRanks(activeTask.comp.id);
    }

    const oldDisplay = existingRes
      ? (existingRes.attendanceStatus === 'absent'
          ? 'ไม่มาแข่ง'
          : existingRes.attendanceStatus === 'disqualified'
          ? 'ตัดสิทธิ์'
          : `${existingRes.score ?? '-'}`)
      : 'ว่าง';
    const newDisplay =
      attendanceStatus === 'absent'
        ? 'ไม่มาแข่ง'
        : attendanceStatus === 'disqualified'
        ? `ตัดสิทธิ์${dqReason ? ` (${dqReason})` : ''}`
        : `${score}`;

    await updateScoringWorkflow(
      stageView,
      activeTask.comp.id,
      wfNetScope,
      { lastSavedAt: nowIso, lastSavedBy: actorName },
      auditActionLabel || {
        by: actorName,
        action: attendanceStatus === 'competed' ? 'บันทึก/แก้คะแนน' : newDisplay,
        detail: `${team.schoolName}: ${oldDisplay} → ${newDisplay}`,
      }
    );
  };

  const handleScoreBlurAutoSave = async (team) => {
    if (!canEditScoresNow) return;
    const raw = draftScores[team.id];
    if (raw === undefined || raw === '') return;
    const num = parseFloat(raw);
    if (isNaN(num) || num < 0 || num > 100) return;

    const existingRes =
      stageView === 'network'
        ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
        : activeTask.scoredItems.find((r) => r.participantId === team.id);

    // P2: Never overwrite absent/disqualified status via score input blur
    if (
      existingRes &&
      (existingRes.attendanceStatus === 'disqualified' || existingRes.attendanceStatus === 'absent')
    ) {
      return;
    }

    if (
      existingRes &&
      (existingRes.attendanceStatus || 'competed') === 'competed' &&
      Number(existingRes.score) === num
    ) {
      return; // unchanged
    }

    setSavingId(team.id);
    try {
      await persistTeamResult(team, { score: num, attendanceStatus: 'competed' });
      addToast(`บันทึกอัตโนมัติ: ${team.schoolName} (${num} คะแนน)`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกคะแนนอัตโนมัติ', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleAbsent = async (team) => {
    if (!canEditScoresNow) return;
    const existingRes =
      stageView === 'network'
        ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
        : activeTask.scoredItems.find((r) => r.participantId === team.id);
    const isAlreadyAbsent = existingRes?.attendanceStatus === 'absent';
    const nextStatus = isAlreadyAbsent ? 'competed' : 'absent';

    setSavingId(team.id);
    try {
      if (nextStatus === 'absent') {
        setDraftScores((prev) => ({ ...prev, [team.id]: '' }));
        await persistTeamResult(team, { score: null, attendanceStatus: 'absent' });
        addToast(`บันทึก "${team.schoolName}" เป็นไม่มาแข่งเรียบร้อย (ไม่นับอันดับและไม่ได้เกียรติบัตร)`, 'info');
      } else {
        // P7: Unchecking absent clears the result record so the team returns to blank/unscored instead of 0
        if (existingRes?.id) {
          if (stageView === 'network') {
            await deleteNetworkResult(existingRes.id);
          } else {
            await deleteResult(existingRes.id);
          }
        }
        setDraftScores((prev) => ({ ...prev, [team.id]: '' }));
        await updateScoringWorkflow(
          stageView,
          activeTask.comp.id,
          wfNetScope,
          { lastSavedAt: new Date().toISOString(), lastSavedBy: actorName },
          {
            by: actorName,
            action: 'ยกเลิกสถานะไม่มาแข่ง',
            detail: `${team.schoolName}: ไม่มาแข่ง → รอกรอกคะแนน`,
          }
        );
        addToast(`ยกเลิกสถานะไม่มาแข่งของ "${team.schoolName}" แล้ว กรุณากรอกคะแนน`, 'info');
      }
    } catch {
      addToast('เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleDisqualified = async (team) => {
    if (!isAdminReviewer || !canEditScoresNow) return;
    const existingRes =
      stageView === 'network'
        ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
        : activeTask.scoredItems.find((r) => r.participantId === team.id);
    const isAlreadyDQ = existingRes?.attendanceStatus === 'disqualified';

    if (isAlreadyDQ) {
      setSavingId(team.id);
      try {
        const restoreScore = existingRes?.score ?? 0;
        await persistTeamResult(team, { score: restoreScore, attendanceStatus: 'competed' });
        setDraftScores((prev) => ({ ...prev, [team.id]: String(restoreScore) }));
        addToast(`ยกเลิกการตัดสิทธิ์ "${team.schoolName}" แล้ว`, 'info');
      } finally {
        setSavingId(null);
      }
      return;
    }

    const reason = await promptDialog({
      title: `ยืนยันการตัดสิทธิ์ทีม "${team.schoolName}"`,
      message: 'หมายเหตุ: ทีมที่ถูกตัดสิทธิ์ (ผิดกติกา) จะไม่ได้รับรางวัลและเกียรติบัตรทั้งนักเรียนและครู\n\nระบุเหตุผลประกอบการตัดสิทธิ์ (ถ้ามี):',
      placeholder: 'เช่น ผิดเงื่อนไขจำนวนผู้เข้าแข่งขันหรืออุปกรณ์...',
      defaultValue: existingRes?.dqReason || '',
      confirmText: 'บันทึกตัดสิทธิ์',
      variant: 'danger',
    });
    if (reason === null) return;

    setSavingId(team.id);
    try {
      await persistTeamResult(team, {
        score: existingRes?.score ?? null,
        attendanceStatus: 'disqualified',
        dqReason: reason.trim(),
      });
      addToast(`บันทึกตัดสิทธิ์ "${team.schoolName}" เรียบร้อยแล้ว`, 'warning');
    } finally {
      setSavingId(null);
    }
  };

  const handleManualTieRankChange = async (team, newManualRank) => {
    if (!canEditScoresNow) return;
    const existingRes =
      stageView === 'network'
        ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
        : activeTask.scoredItems.find((r) => r.participantId === team.id);
    if (!existingRes) return;
    const parsedRank = Number(newManualRank);
    if (isNaN(parsedRank) || parsedRank < 1) return;

    await persistTeamResult(
      team,
      {
        score: existingRes.score,
        attendanceStatus: existingRes.attendanceStatus || 'competed',
        manualRank: parsedRank,
      },
      {
        by: actorName,
        action: 'ปรับอันดับคะแนนเท่ากัน',
        detail: `${team.schoolName} → ลำดับที่ต้องการ #${parsedRank}`,
      }
    );
    if (stageView === 'network') {
      await recalcNetworkRanks(activeTask.comp.id, selectedNetwork);
    }
    addToast(`ปรับลำดับ ${team.schoolName} เรียบร้อยแล้ว`, 'success');
  };

  const handleSaveNoteBlur = async () => {
    if (!activeTask || !canEditScoresNow) return;
    if ((activeTask.workflow?.noteToAdmin || '') === noteDraft.trim()) return;
    await updateScoringWorkflow(
      stageView,
      activeTask.comp.id,
      wfNetScope,
      {
        noteToAdmin: noteDraft.trim(),
        lastSavedAt: new Date().toISOString(),
        lastSavedBy: actorName,
      },
      {
        by: actorName,
        action: 'บันทึกหมายเหตุถึงแอดมิน',
        detail: noteDraft.trim() || '(ล้างหมายเหตุ)',
      }
    );
    addToast('บันทึกหมายเหตุถึงแอดมินแล้ว', 'success');
  };

  const handleSaveAll = async () => {
    if (!activeTask || !canEditScoresNow) return;
    const validTeams = activeTask.teams.filter((team) => {
      const num = parseFloat(draftScores[team.id]);
      return !isNaN(num) && num >= 0 && num <= 100;
    });
    if (validTeams.length === 0) {
      addToast('ยังไม่มีช่องคะแนนที่กรอกถูกต้อง (0–100)', 'warning');
      return;
    }

    setIsSavingAll(true);
    try {
      for (const team of validTeams) {
        const num = parseFloat(draftScores[team.id]);
        await persistTeamResult(team, { score: num, attendanceStatus: 'competed' });
      }
      addToast(`บันทึกคะแนนเรียบร้อย ${validTeams.length} ทีม (ยังไม่ประกาศผลจนกว่าจะกดปุ่มประกาศผล)`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกคะแนนทั้งหมด', 'error');
    } finally {
      setIsSavingAll(false);
    }
  };

  // Workflow Transitions (Draft 5.2)
  const handleWorkflowTransition = async (nextStatus) => {
    if (!activeTask) return;
    const nowIso = new Date().toISOString();

    if (nextStatus === 'submitted') {
      if (activeTask.unfilledCount > 0) {
        addToast(
          `ยังมีทีมที่ยังไม่กรอกคะแนนหรือสถานะ "ไม่มาแข่ง" อีก ${activeTask.unfilledCount} ทีม`,
          'warning'
        );
        return;
      }
      if (activeTopTie.hasTopScoreTie) {
        addToast(
          `พบคะแนนสูงสุดอันดับ 1 เท่ากัน (${activeTopTie.topScore} คะแนน) กรุณาปรับคะแนนให้มีผู้ชนะอันดับ 1 เพียงทีมเดียวก่อนส่งตรวจ`,
          'error'
        );
        return;
      }
      await updateScoringWorkflow(
        stageView,
        activeTask.comp.id,
        wfNetScope,
        { status: 'submitted', submittedAt: nowIso, submittedBy: actorName },
        { by: actorName, action: 'ส่งให้แอดมินตรวจสอบผล', detail: `ครบ ${activeTask.teamCount} ทีม` }
      );
      addToast('ส่งผลการแข่งขันให้แอดมินตรวจสอบเรียบร้อยแล้ว', 'success');
    } else if (nextStatus === 'returned' && isAdminReviewer) {
      const returnNote = await promptDialog({
        title: 'ส่งผลคะแนนกลับให้เจ้าหน้าที่แก้ไข',
        message: 'ระบุเหตุผลหรือจุดที่ต้องการให้เจ้าหน้าที่คะแนนตรวจสอบและแก้ไขเพิ่มเติม:',
        placeholder: 'เช่น กรุณาตรวจสอบคะแนนของทีมอันดับที่ 2 อีกครั้ง...',
        defaultValue: activeTask.workflow?.adminReturnNote || '',
        confirmText: 'ส่งกลับให้แก้ไข',
        variant: 'warning',
      });
      if (returnNote === null) return;
      await updateScoringWorkflow(
        stageView,
        activeTask.comp.id,
        wfNetScope,
        {
          status: 'returned',
          adminReturnNote: returnNote.trim(),
          returnedAt: nowIso,
          returnedBy: actorName,
        },
        { by: actorName, action: 'ส่งกลับให้แก้ไข', detail: returnNote.trim() || 'กรุณาตรวจสอบคะแนนอีกครั้ง' }
      );
      addToast('ส่งผลกลับให้เจ้าหน้าที่แก้ไขเรียบร้อยแล้ว', 'info');
    } else if (nextStatus === 'published' && (isAdminReviewer || canScoreTasks)) {
      if (activeTask.unfilledCount > 0) {
        addToast(`กรุณากรอกคะแนนหรือระบุไม่มาแข่งให้ครบทั้ง ${activeTask.teamCount} ทีมก่อนประกาศผล`, 'warning');
        return;
      }
      if (activeTopTie.hasTopScoreTie) {
        addToast(
          `ไม่สามารถประกาศผลได้ เนื่องจากมีคะแนนสูงสุดอันดับ 1 เท่ากัน (${activeTopTie.topScore} คะแนน) กรุณาปรับคะแนนให้มีผู้ชนะอันดับ 1 เพียงทีมเดียวก่อน`,
          'error'
        );
        return;
      }
      await updateScoringWorkflow(
        stageView,
        activeTask.comp.id,
        wfNetScope,
        { status: 'published', publishedAt: nowIso, publishedBy: actorName },
        { by: actorName, action: 'ประกาศผลการแข่งขัน', detail: `ประกาศผล ${activeTask.teamCount} ทีม` }
      );
      addToast('ประกาศผลการแข่งขันรายการนี้เรียบร้อยแล้ว', 'success');
    } else if (nextStatus === 'confirmed' && isAdminReviewer) {
      if (activeTask.unfilledCount > 0) {
        addToast('กรุณากรอกข้อมูลให้ครบทุกทีมก่อนยืนยันผลเป็นทางการ', 'warning');
        return;
      }
      if (activeTopTie.hasTopScoreTie) {
        addToast(
          `ไม่สามารถยืนยันผลได้ เนื่องจากมีคะแนนสูงสุดอันดับ 1 เท่ากัน (${activeTopTie.topScore} คะแนน) กรุณาปรับคะแนนให้มีผู้ชนะอันดับ 1 เพียงทีมเดียวก่อน`,
          'error'
        );
        return;
      }
      const okConfirm = await confirmDialog({
        title: 'ยืนยันผลการแข่งขันเป็นทางการ',
        message: 'หลังยืนยันเป็นทางการแล้ว โรงเรียนจะไม่สามารถยื่นเปลี่ยนตัวหรือเพิ่มคนใหม่ได้\n(ยื่นได้เฉพาะคำร้องแก้ไขคำสะกดชื่อ)',
        confirmText: 'ยืนยันผลเป็นทางการ',
        variant: 'primary',
      });
      if (!okConfirm) {
        return;
      }
      await updateScoringWorkflow(
        stageView,
        activeTask.comp.id,
        wfNetScope,
        { status: 'confirmed', confirmedAt: nowIso, confirmedBy: actorName },
        { by: actorName, action: 'ยืนยันผลเป็นทางการ', detail: 'ล็อกผลการแข่งขันและปิดการเปลี่ยนตัว' }
      );
      addToast('ยืนยันผลการแข่งขันเป็นทางการเรียบร้อยแล้ว', 'success');
    } else if (nextStatus === 'draft' && (isAdminReviewer || canScoreTasks)) {
      // P11: Check if any network winner was already transferred to District
      const transferredItems =
        stageView === 'network'
          ? (activeTask.scoredItems || []).filter((r) => r.isTransferredToDistrict)
          : [];
      const approvedAtDistrict = transferredItems.some((tr) =>
        (participants || []).some(
          (p) =>
            p.status === 'approved' &&
            (p.sourceNetworkResultId === tr.id || p.sourceNetworkRegId === tr.networkRegId)
        )
      );
      if (approvedAtDistrict) {
        addToast(
          'ไม่สามารถยกเลิกประกาศผลได้ เนื่องจากเขตพื้นที่ได้อนุมัติรับตัวแทนรายการนี้ไปแล้ว กรุณาประสานแอดมินเขตฯ กดส่งตัวแทนกลับก่อน',
          'error'
        );
        return;
      }

      const okUnlock = await confirmDialog({
        title: 'ยกเลิกประกาศผลชั่วคราว',
        message:
          transferredItems.length > 0
            ? `คำเตือน: รายการนี้ได้โอนตัวแทนเข้าสู่ระดับเขตพื้นที่แล้ว (${transferredItems.length} ทีม ยังรอเขตฯ อนุมัติ) หากแก้ไขคะแนนจนอันดับ 1 เปลี่ยน ต้องโอนตัวแทนใหม่หรือประสานเขตฯ ยืนยันปลดล็อกหรือไม่?`
            : 'ต้องการยกเลิกประกาศผลและปลดล็อกกลับมาแก้ไขคะแนนอีกครั้งใช่หรือไม่?',
        confirmText: 'ปลดล็อกกลับมาแก้ไข',
        variant: 'warning',
      });
      if (!okUnlock) {
        return;
      }
      await updateScoringWorkflow(
        stageView,
        activeTask.comp.id,
        wfNetScope,
        { status: 'draft', unpublishedAt: nowIso, unpublishedBy: actorName },
        { by: actorName, action: 'ยกเลิกประกาศผล', detail: 'ปลดล็อกกลับมาสถานะร่าง' }
      );
      addToast('ยกเลิกประกาศผลแล้ว สามารถแก้ไขคะแนนและประกาศใหม่ได้', 'info');
    }
  };

  if (!canScoreTasks) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-purple-600" />
        </div>
        <div className="text-center space-y-1 max-w-md px-4">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">
            สงวนสิทธิ์เฉพาะเจ้าหน้าที่กรอกคะแนนและผู้ดูแลระบบ
          </h2>
          <p className="text-slate-500 text-xs sm:text-sm font-sarabun">
            บัญชีแอดมินโรงเรียนทั่วไปไม่สามารถกรอกคะแนนได้ ต้องได้รับการมอบหมายบทบาทเจ้าหน้าที่กรอกคะแนนจากแอดมินศูนย์เครือข่ายก่อน
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentPath('/')}
          className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt cursor-pointer"
        >
          กลับหน้าแรก
        </button>
      </div>
    );
  }

  // ── VIEW 2: SINGLE COMPETITION SCORING WORKSPACE ─────────────────────
  if (activeTask) {
    const wfCfg = WORKFLOW_BADGES[activeTask.displayStatus] || WORKFLOW_BADGES.unscored;
    const WfIcon = wfCfg.icon;

    // Detect tied scores among competed teams
    const scoreFreq = {};
    activeTask.scoredItems.forEach((r) => {
      if ((r.attendanceStatus || 'competed') === 'competed' && r.score !== null && r.score !== undefined) {
        const key = String(r.score);
        scoreFreq[key] = (scoreFreq[key] || 0) + 1;
      }
    });

    const scoredSorted = [...activeTask.teams]
      .map((team) => {
        const res =
          stageView === 'network'
            ? activeTask.scoredItems.find((r) => r.networkRegId === team.id)
            : activeTask.scoredItems.find((r) => r.participantId === team.id);
        return { team, res };
      })
      .sort((a, b) => {
        const attA = a.res?.attendanceStatus || 'competed';
        const attB = b.res?.attendanceStatus || 'competed';
        if (attA !== 'competed' && attB === 'competed') return 1;
        if (attA === 'competed' && attB !== 'competed') return -1;
        const scoreDiff = (b.res?.score ?? -1) - (a.res?.score ?? -1);
        if (scoreDiff !== 0) return scoreDiff;
        return (a.res?.rank ?? 999) - (b.res?.rank ?? 999);
      });

    return (
      <div className="space-y-5 py-2">
        {/* Back & Workspace Header */}
        <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-slate-200/80 bg-white/95 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedCompId(null);
                setWorkspaceTab('score');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold font-prompt cursor-pointer self-start"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้ารายการงานของฉัน</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-prompt border ${wfCfg.cls}`}>
                <WfIcon className="w-3.5 h-3.5" />
                <span>{wfCfg.label}</span>
              </span>
              <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold font-prompt">
                {stageView === 'network' ? `เครือข่าย: ${selectedNetwork}` : 'ระดับเขตพื้นที่การศึกษา'}
              </span>
              <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold font-prompt">
                กรอกแล้ว {activeTask.filledCount} / {activeTask.teamCount} ทีม
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-lg bg-blue-600 text-white font-mono text-xs font-bold">
                  {activeTask.comp.code}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold font-prompt">
                  {activeTask.comp.level}
                </span>
                <span className="text-xs font-semibold text-slate-500 font-prompt">
                  {activeTask.comp.group}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900 mt-1">
                {activeTask.comp.name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500 font-sarabun">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  สถานที่: {activeTask.venue}
                </span>
                {(activeTask.scheduleDate || activeTask.scheduleTime) && (
                  <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {[activeTask.scheduleDate, activeTask.scheduleTime].filter(Boolean).join(' • ')}
                    </span>
                  </span>
                )}
                {activeTask.workflow?.lastSavedAt && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    บันทึกล่าสุด {formatTimeOnly(activeTask.workflow.lastSavedAt)} โดย {activeTask.workflow.lastSavedBy}
                  </span>
                )}
              </div>
            </div>

            {workspaceTab === 'score' && canEditScoresNow && activeTask.teams.length > 0 && (
              <button
                type="button"
                disabled={isSavingAll}
                onClick={handleSaveAll}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingAll ? 'กำลังบันทึกทั้งหมด...' : 'บันทึกคะแนนทั้งหมด'}</span>
              </button>
            )}
          </div>

          {/* Admin Return Note Alert */}
          {activeTask.wfStatus === 'returned' && activeTask.workflow?.adminReturnNote && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-sarabun flex items-start gap-2.5">
              <AlertTriangle className="w-4.5 h-4.5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold font-prompt text-rose-900">
                  แอดมินส่งผลกลับให้แก้ไข ({activeTask.workflow.returnedBy})
                </p>
                <p className="mt-0.5">{activeTask.workflow.adminReturnNote}</p>
              </div>
            </div>
          )}

          {/* Lock & Tie Warnings */}
          {isAdminLockedByConfirm && (
            <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-xs sm:text-sm font-sarabun flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0" />
                <span>
                  รายการนี้ <strong>ยืนยันผลเป็นทางการแล้ว</strong> — ไม่สามารถแก้ไขคะแนนได้ (แอดมินสามารถกดยกเลิกประกาศเพื่อปลดล็อก)
                </span>
              </div>
            </div>
          )}

          {isLockedByPublished && !isAdminLockedByConfirm && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-sarabun flex items-center gap-2">
              <Lock className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
              <span>
                รายการนี้ <strong>ประกาศผลการแข่งขันแล้ว</strong> — ล็อกการแก้ไขคะแนนและการตั้งสถานะชั่วคราว (หากต้องการแก้ไข กรุณากดปุ่ม &quot;ยกเลิกประกาศ / ปลดล็อกแก้ไข&quot; ด้านล่างก่อน)
              </span>
            </div>
          )}

          {isScorerLockedByWorkflow && !isLockedByPublished && !isAdminLockedByConfirm && (
            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs sm:text-sm font-sarabun flex items-center gap-2">
              <Lock className="w-4.5 h-4.5 text-indigo-600 shrink-0" />
              <span>
                คุณได้ส่งผลการแข่งขันให้แอดมินแล้ว จึงล็อกการแก้ไขชั่วคราว (หากต้องการแก้ไข ให้แอดมินกดส่งกลับให้แก้)
              </span>
            </div>
          )}

          {isTimeWindowClosed && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2.5 text-xs sm:text-sm font-sarabun">
              <Lock className="w-4.5 h-4.5 text-amber-600 shrink-0" />
              <span>ระบบปิดการบันทึกคะแนนในระดับนี้ชั่วคราวตามกรอบเวลาที่แอดมินกำหนด</span>
            </div>
          )}

          {activeTopTie.hasTopScoreTie && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs sm:text-sm font-sarabun flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold font-prompt text-rose-800">
                  พบคะแนนสูงสุดอันดับ 1 เท่ากัน ({activeTopTie.topScore} คะแนน • {activeTopTie.tiedTeams.length} ทีม)
                </p>
                <p className="mt-0.5">
                  คะแนนอันดับ 1 ต้องไม่เท่ากัน เพื่อให้มีผู้ชนะอันดับ 1 เพียงทีมเดียว — กรุณาปรับคะแนนให้แตกต่างกันก่อนส่งตรวจ ประกาศผล หรือเลือกตัวแทนเขตฯ
                </p>
              </div>
            </div>
          )}

          {/* 4 Sub-Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl w-fit no-print">
            {[
              { id: 'score', label: 'กรอก & ตรวจคะแนน', icon: ClipboardCheck },
              { id: 'teams', label: `รายชื่อทีม (${activeTask.teamCount})`, icon: Users },
              { id: 'judges', label: `กรรมการ (${matchingCommittees.length})`, icon: UserCheck },
              { id: 'print', label: 'เอกสารวันแข่ง', icon: Printer },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const active = workspaceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWorkspaceTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold font-prompt transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-purple-700 shadow-xs border border-purple-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: SCORE ENTRY & WORKFLOW REVIEW */}
        {workspaceTab === 'score' && (
          activeTask.teams.length === 0 ? (
            <div className="glass-panel p-12 rounded-3xl text-center text-slate-400 font-sarabun">
              ยังไม่มีทีมที่ได้รับการอนุมัติในรายการแข่งขันนี้
            </div>
          ) : (
            <div className="space-y-4">
              {/* Attendance Guidance Strip */}
              <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-200/80 text-xs text-sky-900 font-sarabun flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <strong>วิธีบันทึก:</strong> พิมพ์คะแนนแล้วคลิกออกระบบจะ <strong>บันทึกอัตโนมัติ</strong> •{' '}
                  <strong>ไม่มาแข่ง:</strong> ไม่มีคะแนน ไม่นับอันดับ และไม่ได้เกียรติบัตร •{' '}
                  <strong>ตัดสิทธิ์:</strong> สำหรับแอดมินเมื่อทีมผิดกติกา (ไม่ได้เกียรติบัตรทั้งนักเรียนและครู)
                </span>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {scoredSorted.map(({ team, res }, idx) => {
                  const attStatus = res?.attendanceStatus || 'competed';
                  const isAbsent = attStatus === 'absent';
                  const isDQ = attStatus === 'disqualified';
                  const val = draftScores[team.id] ?? '';
                  const num = parseFloat(val);
                  const previewMedal = isAbsent
                    ? 'ไม่มาแข่ง'
                    : isDQ
                    ? 'ถูกตัดสิทธิ์'
                    : !isNaN(num) && num >= 0 && num <= 100
                    ? computeMedal(num)
                    : '';
                  const isTied =
                    attStatus === 'competed' &&
                    res?.score !== undefined &&
                    res?.score !== null &&
                    (scoreFreq[String(res.score)] || 0) > 1;
                  const isTiedTop = Boolean(res?.id && activeTopTie.tiedIdSet.has(res.id));

                  return (
                    <div
                      key={team.id}
                      className={`glass-panel p-4 rounded-3xl border space-y-3 ${
                        isDQ
                          ? 'bg-rose-50/50 border-rose-200'
                          : isAbsent
                          ? 'bg-slate-50 border-slate-300 opacity-85'
                          : isTiedTop
                          ? 'bg-rose-50/35 border-rose-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-slate-400 font-mono">
                            {isTiedTop
                              ? 'อันดับ #1 ร่วม (คะแนนเท่ากัน)'
                              : res?.rank
                              ? `อันดับ #${res.rank}`
                              : `ทีม #${idx + 1}`}
                          </span>
                          <h3 className="font-bold text-sm font-prompt text-slate-900">
                            {team.schoolName}
                          </h3>
                          <p className="text-xs text-slate-600 font-sarabun">
                            {team.studentName}
                          </p>
                        </div>
                        {previewMedal && (
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${MEDAL_BADGE[previewMedal]}`}>
                            {previewMedal}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max="100"
                          step="0.01"
                          disabled={!canEditScoresNow || isAbsent || isDQ}
                          value={isAbsent ? '' : val}
                          onChange={(e) =>
                            setDraftScores((prev) => ({ ...prev, [team.id]: e.target.value }))
                          }
                          onBlur={() => handleScoreBlurAutoSave(team)}
                          placeholder={isAbsent ? 'ไม่มาแข่ง' : isDQ ? 'ถูกตัดสิทธิ์' : '0 - 100'}
                          className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-300 text-lg font-extrabold font-mono text-center text-slate-900 focus:outline-none focus:border-purple-500 disabled:bg-slate-100"
                        />
                        <button
                          type="button"
                          disabled={!canEditScoresNow || savingId === team.id}
                          onClick={() => handleToggleAbsent(team)}
                          className={`inline-flex items-center gap-1 px-3.5 py-3 rounded-2xl text-xs font-bold font-prompt border cursor-pointer disabled:opacity-45 ${
                            isAbsent
                              ? 'bg-slate-700 text-white border-slate-700'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                          }`}
                        >
                          {isAbsent && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>ไม่มาแข่ง</span>
                        </button>
                      </div>

                      {isAdminReviewer && (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={!canEditScoresNow || savingId === team.id}
                            onClick={() => handleToggleDisqualified(team)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold font-prompt border cursor-pointer disabled:opacity-45 ${
                              isDQ
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                            }`}
                          >
                            {isDQ && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>{isDQ ? 'ถูกตัดสิทธิ์ (กดยกเลิก)' : 'ตัดสิทธิ์ทีมนี้'}</span>
                          </button>

                          {isTied && !isTiedTop && canEditScoresNow && (
                            <select
                              value={res?.manualRank || res?.rank || 1}
                              onChange={(e) => handleManualTieRankChange(team, e.target.value)}
                              className="px-2.5 py-1 rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-800"
                            >
                              {activeTask.teams.map((_, i) => (
                                <option key={i + 1} value={i + 1}>อันดับ #{i + 1}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block glass-panel rounded-3xl overflow-hidden border border-slate-200 bg-white">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-purple-50/80 border-b border-slate-200 text-xs font-prompt text-slate-700">
                      <th className="px-4 py-3.5 text-left w-24">อันดับ</th>
                      <th className="px-4 py-3.5 text-left">โรงเรียน / สังกัด</th>
                      <th className="px-4 py-3.5 text-left">ผู้เข้าแข่งขัน (นักเรียน / ครู)</th>
                      <th className="px-4 py-3.5 text-center w-36">คะแนน (0–100)</th>
                      <th className="px-4 py-3.5 text-center w-36">ผลรางวัล / สถานะ</th>
                      <th className="px-4 py-3.5 text-center w-52">การเข้าแข่ง / ตัดสิทธิ์</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sarabun">
                    {scoredSorted.map(({ team, res }, idx) => {
                      const attStatus = res?.attendanceStatus || 'competed';
                      const isAbsent = attStatus === 'absent';
                      const isDQ = attStatus === 'disqualified';
                      const val = draftScores[team.id] ?? '';
                      const num = parseFloat(val);
                      const previewMedal = isAbsent
                        ? 'ไม่มาแข่ง'
                        : isDQ
                        ? 'ถูกตัดสิทธิ์'
                        : !isNaN(num) && num >= 0 && num <= 100
                        ? computeMedal(num)
                        : '';
                      const isTied =
                        attStatus === 'competed' &&
                        res?.score !== undefined &&
                        res?.score !== null &&
                        (scoreFreq[String(res.score)] || 0) > 1;
                      const isTiedTop = Boolean(res?.id && activeTopTie.tiedIdSet.has(res.id));

                      return (
                        <tr
                          key={team.id}
                          className={
                            isDQ
                              ? 'bg-rose-50/40'
                              : isAbsent
                              ? 'bg-slate-50/80 text-slate-400'
                              : isTiedTop
                              ? 'bg-rose-50/35 hover:bg-rose-50/55'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="px-4 py-3.5 font-mono font-bold text-slate-600">
                            {isAbsent || isDQ ? (
                              <span className="text-xs text-slate-400">-</span>
                            ) : isTiedTop ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300 text-[11px] font-bold font-prompt whitespace-nowrap">
                                #1 ร่วม (ซ้ำ)
                              </span>
                            ) : isTied && canEditScoresNow ? (
                              <div className="inline-flex items-center gap-1">
                                <ArrowUpDown className="w-3 h-3 text-amber-500" />
                                <select
                                  value={res?.manualRank || res?.rank || idx + 1}
                                  onChange={(e) => handleManualTieRankChange(team, e.target.value)}
                                  className="px-1.5 py-0.5 rounded-lg border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 cursor-pointer"
                                  title="ปรับอันดับเมื่อคะแนนเท่ากัน"
                                >
                                  {activeTask.teams.map((_, i) => (
                                    <option key={i + 1} value={i + 1}>#{i + 1}</option>
                                  ))}
                                </select>
                              </div>
                            ) : res?.rank ? (
                              `#${res.rank}`
                            ) : (
                              idx + 1
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-slate-900 font-prompt">
                            {team.schoolName}
                            {isDQ && res?.dqReason && (
                              <p className="text-[11px] font-normal text-rose-600 font-sarabun mt-0.5">
                                เหตุผล: {res.dqReason}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">
                            <p className="font-medium text-slate-800">{team.studentName}</p>
                            <p className="text-[11px] text-slate-400">ครู: {team.teacherName || '-'}</p>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              disabled={!canEditScoresNow || isAbsent || isDQ}
                              value={isAbsent ? '' : val}
                              onChange={(e) =>
                                setDraftScores((prev) => ({ ...prev, [team.id]: e.target.value }))
                              }
                              onBlur={() => handleScoreBlurAutoSave(team)}
                              placeholder={isAbsent ? 'ไม่มาแข่ง' : isDQ ? 'ถูกตัดสิทธิ์' : '0.00'}
                              className="w-28 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-300 text-center font-mono font-bold text-slate-900 focus:outline-none focus:border-purple-500 disabled:bg-slate-100"
                            />
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {previewMedal ? (
                              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${MEDAL_BADGE[previewMedal]}`}>
                                {previewMedal}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">รอกรอกคะแนน</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <div className="inline-flex items-center gap-1.5 flex-wrap justify-center">
                              <button
                                type="button"
                                disabled={!canEditScoresNow || savingId === team.id}
                                onClick={() => handleToggleAbsent(team)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-prompt border cursor-pointer disabled:opacity-45 transition-colors ${
                                  isAbsent
                                    ? 'bg-slate-700 text-white border-slate-700'
                                    : 'bg-slate-50 hover:bg-slate-200 text-slate-600 border-slate-200'
                                }`}
                                title="บันทึกว่าทีมไม่มารายงานตัว"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                <span>ไม่มาแข่ง</span>
                                {isAbsent && <Check className="w-3 h-3 shrink-0" />}
                              </button>

                              {isAdminReviewer && (
                                <button
                                  type="button"
                                  disabled={!canEditScoresNow || savingId === team.id}
                                  onClick={() => handleToggleDisqualified(team)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-prompt border cursor-pointer disabled:opacity-45 transition-colors ${
                                    isDQ
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                  }`}
                                  title="ตัดสิทธิ์ทีมที่มาแข่งแต่ผิดกติกา (เฉพาะแอดมิน)"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>ตัดสิทธิ์</span>
                                  {isDQ && <Check className="w-3 h-3 shrink-0" />}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Note to Admin Box */}
              <div className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/80 bg-white space-y-2">
                <label className="text-xs sm:text-sm font-bold font-prompt text-slate-800 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-blue-600" />
                  <span>หมายเหตุถึงแอดมิน (เช่น แจ้งทีมผิดกติกา หรือข้อสังเกตหน้างาน)</span>
                </label>
                <textarea
                  rows={2}
                  disabled={!canEditScoresNow}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={handleSaveNoteBlur}
                  placeholder="พิมพ์ข้อความถึงแอดมินเครือข่าย/เขต (บันทึกอัตโนมัติเมื่อพิมพ์เสร็จ)..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun focus:outline-none focus:border-blue-500 disabled:bg-slate-100 resize-y"
                />
              </div>

              {/* Bottom Role-Based Workflow Action Bar */}
              <div className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/90 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-sarabun text-slate-600">
                  {activeTask.wfStatus === 'confirmed' ? (
                    <span className="inline-flex items-center gap-1.5 text-teal-700 font-bold">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>ยืนยันผลเป็นทางการแล้ว (ล็อกการแก้ไขคะแนนและรายชื่อ)</span>
                    </span>
                  ) : activeTask.wfStatus === 'published' ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>ประกาศผลการแข่งขันแล้ว ({activeTask.teamCount} ทีม)</span>
                    </span>
                  ) : activeTask.wfStatus === 'submitted' ? (
                    <span className="inline-flex items-center gap-1.5 text-indigo-700 font-bold">
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>ส่งผลคะแนนให้แอดมินตรวจสอบแล้ว ({activeTask.filledCount}/{activeTask.teamCount} ทีม)</span>
                    </span>
                  ) : activeTask.unfilledCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 font-bold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>ยังขาดข้อมูล {activeTask.unfilledCount} ทีม — ต้องกรอกคะแนนหรือติ๊ก &quot;ไม่มาแข่ง&quot; ให้ครบทุกทีมก่อนส่งตรวจหรือประกาศผล</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>กรอกครบทั้ง {activeTask.teamCount} ทีมแล้ว พร้อมส่งตรวจสอบและประกาศผล</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Scorer Submit */}
                  {!isAdminReviewer && ['draft', 'returned'].includes(activeTask.wfStatus) && (
                    <button
                      type="button"
                      disabled={activeTask.unfilledCount > 0 || isTimeWindowClosed}
                      onClick={() => handleWorkflowTransition('submitted')}
                      className="px-5 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4" />
                      <span>ส่งให้แอดมินตรวจสอบ</span>
                    </button>
                  )}

                  {/* Scorer + Admin Publish & Unpublish Controls */}
                  {(isAdminReviewer || canScoreTasks) && (
                    <>
                      {activeTask.wfStatus !== 'published' && activeTask.wfStatus !== 'confirmed' && (
                        <button
                          type="button"
                          disabled={activeTask.unfilledCount > 0}
                          onClick={() => handleWorkflowTransition('published')}
                          className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          ประกาศผลรายการนี้
                        </button>
                      )}

                      {(activeTask.wfStatus === 'published' || (isAdminReviewer && activeTask.wfStatus === 'confirmed')) && (
                        <button
                          type="button"
                          onClick={() => handleWorkflowTransition('draft')}
                          className="px-4 py-2 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-xs sm:text-sm font-prompt cursor-pointer"
                        >
                          ยกเลิกประกาศ / ปลดล็อกแก้ไข
                        </button>
                      )}
                    </>
                  )}

                  {/* Admin Review Return & Final Confirm Controls */}
                  {isAdminReviewer && (
                    <>
                      {['submitted', 'draft', 'returned'].includes(activeTask.wfStatus) && (
                        <button
                          type="button"
                          onClick={() => handleWorkflowTransition('returned')}
                          className="px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm font-prompt cursor-pointer"
                        >
                          ส่งกลับให้แก้
                        </button>
                      )}

                      {activeTask.wfStatus !== 'confirmed' && (
                        <button
                          type="button"
                          disabled={activeTask.unfilledCount > 0}
                          onClick={() => handleWorkflowTransition('confirmed')}
                          className="px-5 py-2 rounded-full bg-gradient-to-r from-teal-600 to-emerald-700 hover:from-teal-700 hover:to-emerald-800 text-white font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>ยืนยันเป็นทางการ</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Audit Trail History Strip */}
              <div className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/80 bg-white space-y-2.5">
                <h3 className="text-xs sm:text-sm font-bold font-prompt text-slate-800 flex items-center gap-2">
                  <History className="w-4 h-4 text-purple-600" />
                  <span>ประวัติการกรอก แก้ไข และประกาศผล ({activeTask.workflow?.history?.length || 0} รายการ)</span>
                </h3>
                {(!activeTask.workflow?.history || activeTask.workflow.history.length === 0) ? (
                  <p className="text-xs text-slate-400 font-sarabun">ยังไม่มีประวัติการบันทึกในกิจกรรมนี้</p>
                ) : (
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {activeTask.workflow.history.map((h, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs font-sarabun bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-purple-700">{h.action}</span>
                          <span className="text-slate-700">{h.detail}</span>
                          <span className="text-slate-400">• โดย {h.by}</span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400 shrink-0">
                          {formatDateTime(h.at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* TAB 2: TEAMS LIST */}
        {workspaceTab === 'teams' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeTask.teams.length === 0 ? (
              <div className="col-span-full glass-panel p-12 rounded-3xl text-center text-slate-400">
                ยังไม่มีรายชื่อทีมที่อนุมัติแล้ว
              </div>
            ) : (
              activeTask.teams.map((team, idx) => (
                <div key={team.id} className="glass-panel p-5 rounded-3xl bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base font-prompt text-slate-900">
                      {idx + 1}. {team.schoolName}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      อนุมัติแล้ว
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm text-slate-600 font-sarabun space-y-1">
                    <p><strong className="text-slate-800">นักเรียน:</strong> {team.studentName}</p>
                    <p><strong className="text-slate-800">ครูผู้ฝึกสอน:</strong> {team.teacherName || '-'}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: JUDGES */}
        {workspaceTab === 'judges' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matchingCommittees.length === 0 ? (
              <div className="col-span-full glass-panel p-12 rounded-3xl text-center text-slate-400 space-y-2">
                <UserCheck className="w-10 h-10 text-slate-300 mx-auto" />
                <p>ยังไม่มีรายชื่อกรรมการที่อนุมัติแล้วในกลุ่มสาระ/รายการนี้</p>
              </div>
            ) : (
              matchingCommittees.map((c) => (
                <div key={c.id} className="glass-panel p-4 rounded-3xl bg-white border border-slate-200 space-y-1.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt">
                    {c.position}
                  </span>
                  <h4 className="font-bold text-base font-prompt text-slate-900">{c.name}</h4>
                  <p className="text-xs text-slate-600 font-sarabun">{c.workplace || '-'}</p>
                  {c.phone && <p className="text-xs font-sarabun tabular-nums text-slate-500">โทร: {c.phone}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: PRINTABLE DOCUMENT */}
        {workspaceTab === 'print' && (
          <div className="glass-panel p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-3 no-print">
              <div>
                <h3 className="font-bold text-lg font-prompt text-slate-900">
                  แบบลงทะเบียนและใบบันทึกคะแนนหน้างาน
                </h3>
                <p className="text-xs text-slate-500 font-sarabun">สำหรับพิมพ์ใช้ ณ สนามแข่งขัน</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์เอกสาร</span>
              </button>
            </div>

            <div className="border border-slate-300 rounded-2xl p-6 space-y-4 text-slate-900">
              <div className="text-center space-y-1">
                <h2 className="text-lg font-bold font-prompt">
                  แบบบันทึกคะแนนและลงชื่อเข้าแข่งขัน งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
                </h2>
                <p className="text-sm font-semibold">
                  รายการ: [{activeTask.comp.code}] {activeTask.comp.name} ({activeTask.comp.level})
                </p>
                <p className="text-xs text-slate-600">
                  {stageView === 'network' ? `ศูนย์เครือข่าย: ${selectedNetwork}` : 'ระดับเขตพื้นที่การศึกษา'} • สถานที่: {activeTask.venue}
                  {(activeTask.scheduleDate || activeTask.scheduleTime) && (
                    <> • วันเวลา: {[activeTask.scheduleDate, activeTask.scheduleTime].filter(Boolean).join(' ')}</>
                  )}
                </p>
              </div>

              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-2 w-10">ที่</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">โรงเรียน</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">รายชื่อผู้เข้าแข่งขัน</th>
                    <th className="border border-slate-300 px-2 py-2 w-24">ลายมือชื่อ</th>
                    <th className="border border-slate-300 px-2 py-2 w-20">คะแนน</th>
                    <th className="border border-slate-300 px-2 py-2 w-24">ไม่มาแข่ง/หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody>
                  {activeTask.teams.map((t, idx) => (
                    <tr key={t.id}>
                      <td className="border border-slate-300 px-2 py-2.5 text-center">{idx + 1}</td>
                      <td className="border border-slate-300 px-3 py-2.5 font-semibold">{t.schoolName}</td>
                      <td className="border border-slate-300 px-3 py-2.5">{t.studentName}</td>
                      <td className="border border-slate-300 px-2 py-2.5"></td>
                      <td className="border border-slate-300 px-2 py-2.5"></td>
                      <td className="border border-slate-300 px-2 py-2.5"></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── VIEW 1: TASK LIST ("งานของฉัน") ─────────────────────────────────
  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-blue-600 text-white shadow-md shadow-purple-500/25 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-purple-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Scorer &amp; Result Review Workspace</span>
              {effectiveRoles.map((r) => (
                <span key={r} className="px-2.5 py-0.5 rounded-full text-xs bg-purple-100 text-purple-700 font-bold border border-purple-200">
                  {r === ROLES.SCORER ? 'เจ้าหน้าที่กรอกคะแนน' : roleMeta?.label}
                </span>
              ))}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              งานกรอกคะแนน &amp; ตรวจประกาศผล
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              กรอกคะแนน (บันทึกอัตโนมัติ) บันทึกทีมไม่มาแข่ง ส่งตรวจ ประกาศผล และยืนยันผลเป็นทางการ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(isPrivilegedAdmin || (isTier1Scorer && user?.assignedStage === 'both')) && (
            <div className="inline-flex bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setStageView('network')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt cursor-pointer ${
                  stageView === 'network' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                ระดับเครือข่าย
              </button>
              <button
                type="button"
                onClick={() => setStageView('district')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt cursor-pointer ${
                  stageView === 'district' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                ระดับเขตพื้นที่
              </button>
            </div>
          )}

          {stageView === 'district' && isTier1Scorer && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-xs font-bold font-prompt">
              <span>เจ้าหน้าที่บันทึกคะแนนระดับเขตพื้นที่</span>
            </span>
          )}

          {stageView === 'network' && (
            (isTier1Scorer || isNetworkAdmin) && user?.network ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-sarabun">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{user.network}</span>
              </span>
            ) : (
              <select
                value={selectedNetwork}
                onChange={(e) => setSelectedNetwork(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                {networkGroups.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            )
          )}
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-white border-blue-300 ring-2 ring-purple-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80'
          }`}
        >
          <p className="text-xs font-bold text-slate-600 font-prompt">รายการทั้งหมด</p>
          <p className="text-2xl font-extrabold font-prompt text-slate-900 mt-1">{summary.totalAssigned}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending_work')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'pending_work'
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80'
          }`}
        >
          <p className="text-xs font-bold text-amber-700 font-prompt">รอกรอก / รอส่ง / ถูกส่งกลับ</p>
          <p className="text-2xl font-extrabold font-prompt text-amber-700 mt-1">{summary.unscoredOrPartial}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('submitted')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'submitted'
              ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80'
          }`}
        >
          <p className="text-xs font-bold text-indigo-700 font-prompt">ส่งรอแอดมินตรวจสอบ</p>
          <p className="text-2xl font-extrabold font-prompt text-indigo-700 mt-1">{summary.submitted}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('published')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'published'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80'
          }`}
        >
          <p className="text-xs font-bold text-emerald-700 font-prompt">ประกาศ / ยืนยันแล้ว</p>
          <p className="text-2xl font-extrabold font-prompt text-emerald-700 mt-1">{summary.published}</p>
        </button>
      </div>

      {/* Filter Bar + Workflow Pills */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัสหรือชื่อรายการแข่งขัน..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-purple-500 font-sarabun"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 cursor-pointer font-prompt"
          >
            <option value="ALL">-- ทุกหมวดหมู่ ({tasks.length} รายการ) --</option>
            {(availableGroups.length > 0
              ? availableGroups
              : COMPETITION_GROUPS.map((g) => ({ name: g, count: 0 }))
            ).map((g) => (
              <option key={g.name} value={g.name}>
                {availableGroups.length > 0 ? `${g.name} (${g.count})` : g.name}
              </option>
            ))}
          </select>
        </div>

        {/* Category Quick Pills */}
        {availableGroups.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold font-prompt text-slate-500 mr-1">หมวดหมู่:</span>
            <button
              type="button"
              onClick={() => setGroupFilter('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-bold font-prompt cursor-pointer transition-all ${
                groupFilter === 'ALL'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50/70 text-blue-700 hover:bg-blue-100 border border-blue-200/80'
              }`}
            >
              ทุกหมวดหมู่ ({tasks.length})
            </button>
            {availableGroups.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => setGroupFilter(g.name)}
                className={`px-3 py-1 rounded-full text-xs font-bold font-prompt cursor-pointer transition-all ${
                  groupFilter === g.name
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {g.name} ({g.count})
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: 'ทั้งหมด', count: summary.totalAssigned },
            { id: 'pending_work', label: 'รอกรอก/รอส่ง/ส่งกลับ', count: summary.unscoredOrPartial },
            { id: 'unscored', label: 'ยังไม่กรอก', count: summary.byStatus.unscored },
            { id: 'partial', label: 'กรอกบางส่วน', count: summary.byStatus.partial },
            { id: 'ready', label: 'กรอกครบ-รอส่ง', count: summary.byStatus.ready },
            { id: 'submitted', label: 'ส่งรอตรวจ', count: summary.submitted },
            { id: 'returned', label: 'ถูกส่งกลับ', count: summary.byStatus.returned },
            { id: 'published', label: 'ประกาศ/ยืนยันแล้ว', count: summary.published },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setStatusFilter(p.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold font-prompt cursor-pointer transition-all ${
                statusFilter === p.id
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label} ({p.count})
            </button>
          ))}

          {(searchQuery || groupFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}
        </div>
      </div>

      {/* Tasks Grouped by Category */}
      {filteredTasks.length === 0 ? (
        <div className="glass-panel p-14 rounded-3xl border border-slate-200/80 text-center space-y-2">
          <ClipboardCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="font-prompt font-bold text-slate-500">
            {isTier1Scorer && summary.totalAssigned === 0
              ? assignedBaseComps.length === 0
                ? 'บัญชีของคุณยังไม่ได้รับมอบหมายรายการแข่งขันจากแอดมินเครือข่าย'
                : `ได้รับมอบหมาย ${assignedBaseComps.length} รายการ แต่ยังไม่มีทีมที่อนุมัติเข้าแข่งขันในขณะนี้`
              : 'ไม่พบรายการแข่งขันตามเงื่อนไขที่เลือก'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedFilteredTasks.map(({ group, items }) => {
            const grpMeta = getCategoryMeta(group);
            const grpStyle = getCategoryCardStyle(group);
            const GrpIcon = grpMeta.icon || Award;
            return (
              <section key={group} className="space-y-3">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/95 border border-slate-200/90 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${grpStyle.circleGrad} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                      <GrpIcon className="w-4 h-4" />
                    </div>
                    <h2 className="text-sm sm:text-base font-extrabold font-prompt text-slate-800 truncate">
                      {group}
                    </h2>
                  </div>
                  <span className="px-3 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold font-prompt shrink-0">
                    {items.length} รายการ
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map((t) => {
                    const catMeta = getCategoryMeta(t.comp.group);
                    const catStyle = getCategoryCardStyle(t.comp.group);
                    const CatIcon = catMeta.icon || Award;
                    const badge = WORKFLOW_BADGES[t.displayStatus] || WORKFLOW_BADGES.unscored;
                    const BadgeIcon = badge.icon;
                    const isPub = ['published', 'confirmed'].includes(t.wfStatus);
                    const issuedCount = isPub
                      ? (issuedCertificates || []).filter(
                          (c) =>
                            (c.stage || 'district') === stageView &&
                            c.competitionId === t.comp.id &&
                            (stageView !== 'network' || !selectedNetwork || c.network === selectedNetwork) &&
                            (c.role === 'student' || c.role === 'teacher')
                        ).length
                      : 0;

                    return (
                      <div
                        key={t.comp.id}
                        className="glass-panel p-5 rounded-3xl bg-white/95 border border-slate-200/90 hover:border-purple-300 hover:shadow-md transition-all flex flex-col justify-between gap-3.5"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[11px] font-bold">
                              {t.comp.code}
                            </span>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${badge.cls}`}>
                                <BadgeIcon className="w-3 h-3" />
                                <span>{badge.label}</span>
                              </span>
                              {isPub && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${
                                    issuedCount > 0
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-slate-50 text-slate-500 border-slate-200'
                                  }`}
                                >
                                  <Award className="w-3 h-3" />
                                  <span>
                                    {issuedCount > 0 ? `ออกเกียรติบัตรแล้ว (${issuedCount})` : 'ยังไม่ออกเกียรติบัตร'}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${catStyle.circleGrad} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                              <CatIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-sm sm:text-base font-prompt text-slate-900 line-clamp-2 leading-snug">
                                {t.comp.name}
                              </h3>
                              <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                                {t.comp.group} • {t.comp.level}
                              </p>
                            </div>
                          </div>

                          <div className="text-xs text-slate-600 font-sarabun space-y-1 pt-2 border-t border-slate-100">
                            <p className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">{t.venue}</span>
                            </p>
                            {(t.scheduleDate || t.scheduleTime) && (
                              <p className="flex items-center gap-1.5 text-blue-700 font-medium">
                                <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                <span className="truncate">{[t.scheduleDate, t.scheduleTime].filter(Boolean).join(' • ')}</span>
                              </p>
                            )}
                            <p className="flex items-center gap-1.5">
                              <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>
                                อนุมัติแล้ว <strong>{t.teamCount}</strong> ทีม • กรอกครบ{' '}
                                <strong>{t.filledCount}/{t.teamCount}</strong>
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCompId(t.comp.id);
                            setWorkspaceTab('score');
                          }}
                          className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold font-prompt flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-all"
                        >
                          <span>เปิดหน้ากรอก / ตรวจคะแนน</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyScoringTasks;
