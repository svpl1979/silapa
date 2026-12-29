import React, { useState, useMemo, useEffect } from 'react';
import { useCompetition, getWorkflowKey } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import { getEffectiveServiceFlag } from '../utils/scheduleUtils';
import {
  DEFAULT_CERT_NUMBERING,
  getCertScopeKey,
  getCertTemplateKey,
  formatCertNumber,
  formatThaiCertDate,
  getDefaultElementsForRole,
  normalizeMedalLevel,
  getOfficialRankLabel,
  getOfficialFullAwardText,
  buildCompetitionCertRecipients,
  CERT_ROLE_MAP,
  canAdminApproveCertScope,
  canApproveCompetitionCerts,
  filterCompetitionApprovalRecipients,
} from '../utils/certCanvasUtils';
import {
  Award,
  Trophy,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Trash2,
  Printer,
  Edit3,
  X,
  Save,
  Building2,
  Lock,
  RotateCcw,
  Megaphone,
  Undo2,
  Sparkles,
  Download,
  EyeOff,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Users,
  RefreshCw,
  Palette,
  Layers,
  Eye,
} from 'lucide-react';

const sortResultRows = (items = []) => {
  return [...items].sort((a, b) => {
    const aAbsent = a.attendanceStatus === 'absent' || a.awardLevel === 'ไม่มาแข่ง';
    const bAbsent = b.attendanceStatus === 'absent' || b.awardLevel === 'ไม่มาแข่ง';
    const aDQ = a.attendanceStatus === 'disqualified' || a.awardLevel === 'ถูกตัดสิทธิ์';
    const bDQ = b.attendanceStatus === 'disqualified' || b.awardLevel === 'ถูกตัดสิทธิ์';
    const aRank = aAbsent || aDQ || !a.rank ? 9999 : Number(a.rank);
    const bRank = bAbsent || bDQ || !b.rank ? 9999 : Number(b.rank);
    if (aRank !== bRank) return aRank - bRank;
    return Number(b.score ?? -1) - Number(a.score ?? -1);
  });
};

const CertProgressModal = ({ current, total, currentName, title, done }) => {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div
          className="h-2 w-full"
          style={{ background: 'linear-gradient(90deg, #2563eb, #0ea5e9, #10b981)' }}
        />
        <div className="p-6 sm:p-7">
          {done ? (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <p className="text-lg font-extrabold text-slate-900 font-prompt">
                ดำเนินการเกียรติบัตรครบ {total} ฉบับแล้ว
              </p>
              <p className="text-xs text-slate-500 font-sarabun">
                ผู้เข้าแข่งขันและครูผู้ควบคุมสามารถดาวน์โหลดและตรวจสอบ QR Code ได้ทันที
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-800 font-prompt truncate">
                  {title || 'กำลังสร้างเกียรติบัตร...'}
                </span>
                <span className="text-xl font-black text-blue-600 font-prompt shrink-0">{pct}%</span>
              </div>
              <div className="h-3.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 font-sarabun">
                <span className="truncate max-w-[230px]">{currentName || '-'}</span>
                <span className="font-mono font-bold shrink-0">
                  {current} / {total} ฉบับ
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Results = ({ setCurrentPath, currentPath }) => {
  const {
    competitions,
    results,
    networkResults,
    participants,
    networkRegistrations,
    networkGroups,
    settings,
    saveResult,
    updateResult,
    deleteResult,
    updateNetworkResult,
    deleteNetworkResult,
    systemLocks,
    toggleSystemLock,
    networkSchedules,
    updateNetworkSchedule,
    scoringWorkflows,
    isCompetitionPublished,
    publishCompetitionResult,
    unpublishCompetitionResult,
    recalcDistrictRanks,
    recalcNetworkRanks,
    certTemplates,
    saveCertTemplate,
    issuedCertificates,
    issueCertificate,
    revokeIssuedCertificate,
  } = useCompetition();

  const { addToast, confirmDialog } = useToast();
  const { user, canManageAll, roleMeta, canScoreTasks } = useAuth();

  const userTier = roleMeta?.tier ?? 0;
  const isNetworkScoped = (userTier === 2 || (Boolean(canScoreTasks) && userTier < 3)) && Boolean(user?.network) && !canManageAll;
  const isPrivilegedViewer = userTier >= 2 || Boolean(canScoreTasks);
  const isSchoolOnlyUser = userTier === 1 && !canScoreTasks && Boolean(user?.schoolName || user?.schoolId);

  const isOwnSchoolResult = (r) => {
    if (!r) return false;
    if (user?.schoolId && r.schoolId && String(user.schoolId).trim() === String(r.schoolId).trim()) {
      return true;
    }
    const myName = String(user?.schoolName || '').trim();
    const rowName = String(r.schoolName || '').trim();
    if (!myName || !rowName || myName !== rowName) return false;
    return !user?.network || !r.network || String(user.network).trim() === String(r.network).trim();
  };

  const urlQueryParams = useMemo(() => {
    const qs = currentPath?.includes('?')
      ? currentPath.split('?')[1]
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
    return new URLSearchParams(qs);
  }, [currentPath]);

  const initialStageParam = (() => {
    const s = urlQueryParams.get('stage');
    if (s === 'network' || s === 'district') return s;
    return isNetworkScoped ? 'network' : systemLocks?.districtCompetitionOpen ? 'district' : 'network';
  })();

  const initialNetworkParam = (urlQueryParams.get('network') || '').trim();

  const [stageView, setStageView] = useState(initialStageParam); // 'network' | 'district'
  const [selectedNetwork, setSelectedNetwork] = useState(() =>
    isNetworkScoped && user?.network ? user.network : initialNetworkParam || 'ALL'
  );
  const [selectedCompKey, setSelectedCompKey] = useState(null);

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'UNPUBLISHED' | 'PUBLISHED' | 'CERT_ISSUED'
  const [publishingKey, setPublishingKey] = useState(null);
  const [certProgress, setCertProgress] = useState(null);

  // Modal State for Record Score (District manual entry)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState('');
  const [scoreInput, setScoreInput] = useState('');
  const [rankInput, setRankInput] = useState('1');
  const [isRepInput, setIsRepInput] = useState(false);

  // Modal State for Edit Score
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingResultId, setEditingResultId] = useState(null);
  const [editingResultItem, setEditingResultItem] = useState(null);
  const [editScoreInput, setEditScoreInput] = useState('');
  const [editRankInput, setEditRankInput] = useState('1');
  const [editIsRepInput, setEditIsRepInput] = useState(false);
  const [editingTargetName, setEditingTargetName] = useState('');

  useEffect(() => {
    if (isNetworkScoped && user?.network) {
      setStageView('network');
      setSelectedNetwork(user.network);
      return;
    }
    const st = urlQueryParams.get('stage');
    if (st === 'network' || st === 'district') {
      setStageView(st);
    }
    const net = (urlQueryParams.get('network') || '').trim();
    if (net) {
      setSelectedNetwork(net);
    }
  }, [isNetworkScoped, user?.network, urlQueryParams]);

  // Management permission strictly scoped to the selected stage
  const canManageStage = useMemo(() => {
    if (canManageAll) return true; // District Admin (Tier 3) or Super Admin (Tier 4)
    if (stageView === 'network') {
      return userTier === 2 || Boolean(canScoreTasks);
    }
    // District stage: only District Scorer without network affiliation (Tier 3+ already covered above)
    return Boolean(canScoreTasks) && !user?.network;
  }, [canManageAll, stageView, userTier, canScoreTasks, user?.network]);

  const canEdit = canManageAll;
  const canApproveCardCerts = (card) =>
    Boolean(card) &&
    canAdminApproveCertScope({
      user,
      roleMeta,
      stage: stageView,
      network: card.network || '',
    });
  const isAdminOverride = isPrivilegedViewer;
  const activeNetScopeForToggle =
    stageView === 'network' ? (isNetworkScoped ? user?.network : selectedNetwork) : '';
  const isResultsOpen = getEffectiveServiceFlag(
    stageView,
    activeNetScopeForToggle,
    'allowViewResults',
    systemLocks,
    networkSchedules
  );
  const isResultsLocked = !isResultsOpen && !isAdminOverride;

  const compMetaMap = useMemo(() => {
    const m = new Map();
    (competitions || []).forEach((c) => {
      if (c?.id) m.set(c.id, c);
    });
    return m;
  }, [competitions]);

  // Count how many items exist per stage (respecting network scoping & publish visibility)
  const stageCounts = useMemo(() => {
    const netRaw = (networkResults || []).filter((r) => {
      if (isNetworkScoped && r.network !== user.network) return false;
      if (canManageAll || userTier === 2 || Boolean(canScoreTasks)) return true;
      return isCompetitionPublished('network', r.competitionId, r.network || '');
    });
    const distRaw = (results || []).filter((r) => {
      if (canManageAll || (Boolean(canScoreTasks) && !user?.network)) return true;
      return isCompetitionPublished('district', r.competitionId, '');
    });
    const netKeys = new Set(netRaw.map((r) => getWorkflowKey('network', r.competitionId, r.network || '')));
    const distKeys = new Set(distRaw.map((r) => getWorkflowKey('district', r.competitionId, '')));
    return { netComps: netKeys.size, distComps: distKeys.size };
  }, [
    networkResults,
    results,
    isNetworkScoped,
    user?.network,
    canManageAll,
    userTier,
    canScoreTasks,
    isCompetitionPublished,
  ]);

  // Build Competition Cards for active stageView & selectedNetwork
  const competitionCards = useMemo(() => {
    const rawList = stageView === 'network' ? networkResults || [] : results || [];
    const regsList = stageView === 'network' ? networkRegistrations || [] : participants || [];

    const filteredByScope = rawList.filter((r) => {
      if (!r || !r.competitionId) return false;
      if (stageView === 'network') {
        if (isNetworkScoped && r.network !== user.network) return false;
        if (!isNetworkScoped && selectedNetwork !== 'ALL' && r.network !== selectedNetwork) return false;
      }
      if (!canManageStage) {
        if (
          stageView === 'network' &&
          !getEffectiveServiceFlag('network', r.network || '', 'allowViewResults', systemLocks, networkSchedules)
        ) {
          return false;
        }
        return isCompetitionPublished(stageView, r.competitionId, stageView === 'network' ? r.network || '' : '');
      }
      return true;
    });

    const issuedMapByKey = new Map();
    (issuedCertificates || []).forEach((c) => {
      const cScope = c.scopeKey || getCertScopeKey(c.stage || 'district', c.network || '');
      if ((c.stage || 'district') === stageView && c.recipientKey) {
        issuedMapByKey.set(`${cScope}::${c.recipientKey}`, c);
      }
    });

    const groups = new Map();
    filteredByScope.forEach((r) => {
      const net = stageView === 'network' ? r.network || '' : '';
      const key = getWorkflowKey(stageView, r.competitionId, net);
      if (!groups.has(key)) {
        const meta = compMetaMap.get(r.competitionId) || {};
        groups.set(key, {
          key,
          stage: stageView,
          competitionId: r.competitionId,
          competitionName: meta.name || r.competitionName || r.competitionId,
          code: meta.code || r.competitionCode || '',
          group: meta.group || r.group || '',
          level: meta.level || r.studentLevel || '',
          network: net,
          items: [],
        });
      }
      groups.get(key).items.push(r);
    });

    return Array.from(groups.values())
      .map((g) => {
        const sortedItems = sortResultRows(g.items);
        const published = isCompetitionPublished(stageView, g.competitionId, g.network);
        const wf = scoringWorkflows?.[g.key] || {};

        const approvedTeamCount = regsList.filter(
          (rg) =>
            rg.competitionId === g.competitionId &&
            rg.status === 'approved' &&
            (stageView !== 'network' || !g.network || rg.network === g.network)
        ).length;

        let goldCount = 0;
        let silverCount = 0;
        let bronzeCount = 0;
        let participateCount = 0;

        sortedItems.forEach((r) => {
          const medal = normalizeMedalLevel(r.awardLevel, r.score, r.attendanceStatus);
          if (medal === 'เหรียญทอง') goldCount += 1;
          else if (medal === 'เหรียญเงิน') silverCount += 1;
          else if (medal === 'เหรียญทองแดง') bronzeCount += 1;
          else if (medal === 'เข้าร่วมการแข่งขัน') participateCount += 1;
        });

        const topWinner = sortedItems.find(
          (r) =>
            r.rank === 1 &&
            r.attendanceStatus !== 'absent' &&
            r.attendanceStatus !== 'disqualified' &&
            r.awardLevel !== 'ไม่มาแข่ง' &&
            r.awardLevel !== 'ถูกตัดสิทธิ์'
        );

        const scopedRegs = regsList.filter(
          (rg) =>
            rg.competitionId === g.competitionId &&
            (stageView !== 'network' || !g.network || rg.network === g.network)
        );
        const certRecipients = buildCompetitionCertRecipients({
          stage: stageView,
          network: g.network,
          resultsList: sortedItems,
          regsList: scopedRegs,
        });

        let issuedCertCount = 0;
        let staleCertCount = 0;
        const staleRecipients = [];
        const cardScopeKey = getCertScopeKey(stageView, g.network);

        certRecipients.all.forEach((rec) => {
          const existing = issuedMapByKey.get(`${cardScopeKey}::${rec.recipientKey}`);
          if (existing) {
            issuedCertCount += 1;
            if (
              (existing.fullAwardText || '') !== (rec.fullAwardText || '') ||
              (existing.awardLevel || '') !== (rec.awardLevel || '') ||
              Number(existing.rank || 0) !== Number(rec.rank || 0)
            ) {
              staleCertCount += 1;
              staleRecipients.push(rec);
            }
          }
        });

        return {
          ...g,
          items: sortedItems,
          scoredCount: sortedItems.length,
          approvedTeamCount,
          goldCount,
          silverCount,
          bronzeCount,
          participateCount,
          topWinner,
          published,
          wf,
          certRecipients,
          totalCertCount: certRecipients.all.length,
          issuedCertCount,
          pendingCertCount: Math.max(0, certRecipients.all.length - issuedCertCount),
          staleCertCount,
          staleRecipients,
        };
      })
      .sort((a, b) => {
        if (canManageStage && a.published !== b.published) return a.published ? 1 : -1;
        return String(a.competitionName).localeCompare(String(b.competitionName), 'th');
      });
  }, [
    stageView,
    networkResults,
    results,
    networkRegistrations,
    participants,
    isNetworkScoped,
    user?.network,
    selectedNetwork,
    canManageStage,
    isCompetitionPublished,
    issuedCertificates,
    compMetaMap,
    scoringWorkflows,
  ]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return competitionCards.filter((c) => {
      if (groupFilter !== 'ALL' && c.group !== groupFilter) return false;
      if (canManageStage) {
        if (statusFilter === 'UNPUBLISHED' && c.published) return false;
        if (statusFilter === 'PUBLISHED' && !c.published) return false;
        if (statusFilter === 'CERT_ISSUED' && c.issuedCertCount === 0) return false;
      }
      if (q) {
        const hay = `${c.code} ${c.competitionName} ${c.group} ${c.level} ${c.network} ${c.items
          .map((it) => `${it.schoolName || ''} ${it.studentName || ''} ${it.teacherName || ''}`)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [competitionCards, groupFilter, canManageStage, statusFilter, search]);

  const activeCard = useMemo(
    () => (selectedCompKey ? competitionCards.find((c) => c.key === selectedCompKey) || null : null),
    [competitionCards, selectedCompKey]
  );

  const summaryStats = useMemo(() => {
    const total = competitionCards.length;
    const published = competitionCards.filter((c) => c.published).length;
    const unpublished = total - published;
    const certsDone = competitionCards.filter(
      (c) => c.published && c.totalCertCount > 0 && c.pendingCertCount === 0
    ).length;
    return { total, published, unpublished, certsDone };
  }, [competitionCards]);

  // Switch stage cleanly
  const handleChangeStage = (nextStage) => {
    setStageView(nextStage);
    setSelectedCompKey(null);
    setStatusFilter('ALL');
  };

  // Publish / Unpublish Competition Result
  const handleTogglePublishComp = async (card) => {
    if (!canManageStage || !card) return;
    const actorName = user?.displayName || 'เจ้าหน้าที่ / แอดมิน';
    if (card.published) {
      // P11: Check if any team in this network competition was already transferred / approved by District
      const transferredItems =
        stageView === 'network'
          ? (card.items || []).filter((r) => r.isTransferredToDistrict)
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

      const ok = await confirmDialog({
        title: 'ยกเลิกประกาศผลการแข่งขันชั่วคราว',
        message:
          transferredItems.length > 0
            ? `คำเตือน: รายการ "${card.competitionName}" ได้โอนตัวแทนเข้าสู่ระดับเขตพื้นที่แล้ว (${transferredItems.length} ทีม ยังรอเขตฯ อนุมัติ) หากแก้ไขคะแนนจนอันดับ 1 เปลี่ยน ต้องประสานเขตพื้นที่ด้วย ยืนยันยกเลิกประกาศผลหรือไม่?`
            : `ต้องการยกเลิกประกาศผลรายการ "${card.competitionName}"${card.network ? ` (${card.network})` : ''
              } เพื่อตรวจสอบ/แก้ไขคะแนน และประกาศใหม่หรือไม่? (ระหว่างยกเลิก โรงเรียนและบุคคลทั่วไปจะไม่เห็นผลและไม่สามารถดาวน์โหลดเกียรติบัตรรายการนี้ได้ชั่วคราว)`,
        confirmText: 'ยกเลิกประกาศผล',
        variant: 'warning',
      });
      if (!ok) return;
      setPublishingKey(card.key);
      try {
        await unpublishCompetitionResult(stageView, card.competitionId, card.network, actorName);
        addToast(`ยกเลิกประกาศผล "${card.competitionName}" แล้ว สามารถแก้ไขคะแนนและประกาศผลใหม่ได้`, 'info');
      } catch {
        addToast('เกิดข้อผิดพลาดในการยกเลิกประกาศผล', 'error');
      } finally {
        setPublishingKey(null);
      }
    } else {
      const ok = await confirmDialog({
        title: 'ยืนยันประกาศผลการแข่งขัน',
        message: `ตรวจสอบความถูกต้องเรียบร้อยแล้ว และต้องการประกาศผลรายการ "${card.competitionName}"${card.network ? ` (${card.network})` : ''
          } จำนวน ${card.scoredCount} ทีม ต่อสาธารณะใช่หรือไม่?`,
        confirmText: 'ประกาศผลรายการนี้',
        variant: 'success',
      });
      if (!ok) return;
      setPublishingKey(card.key);
      try {
        await publishCompetitionResult(stageView, card.competitionId, card.network, actorName);
        addToast(`ประกาศผล "${card.competitionName}" เรียบร้อยแล้ว สามารถสร้างเกียรติบัตรรายการนี้ได้ทันที`, 'success');
      } catch (err) {
        addToast(err?.message || 'เกิดข้อผิดพลาดในการประกาศผล', 'error');
      } finally {
        setPublishingKey(null);
      }
    }
  };

  // Resolve certificate numbering & issue all pending student + teacher certificates for active competition card
  const getNextAvailableCertNumber = (numberingCfg, roleKey, startingSeq, usedSet) => {
    let seq = Math.max(1, Number(startingSeq) || 1);
    let candidate = formatCertNumber(numberingCfg, seq, roleKey);
    while (usedSet.has(candidate.toLowerCase())) {
      seq += 1;
      candidate = formatCertNumber(numberingCfg, seq, roleKey);
    }
    usedSet.add(candidate.toLowerCase());
    return { certNumber: candidate, nextSeq: seq + 1 };
  };

  const handleIssueCompetitionCerts = async (card) => {
    if (!card) return;
    if (
      !canAdminApproveCertScope({
        user,
        roleMeta,
        stage: stageView,
        network: card.network || '',
      })
    ) {
      addToast('เฉพาะแอดมินที่รับผิดชอบระดับนี้เท่านั้นที่สามารถอนุมัติเกียรติบัตรได้', 'error');
      return;
    }
    if (
      !canApproveCompetitionCerts({
        user,
        roleMeta,
        stage: stageView,
        network: card.network || '',
        published: card.published,
      })
    ) {
      addToast('ต้องประกาศผลการแข่งขันรายการนี้อย่างเป็นทางการก่อน จึงจะอนุมัติเกียรติบัตรได้', 'warning');
      return;
    }
    const scopeKey = getCertScopeKey(stageView, card.network);
    const issuedSet = new Set(
      (issuedCertificates || [])
        .filter(
          (c) =>
            (c.scopeKey || getCertScopeKey(c.stage || 'district', c.network || '')) === scopeKey &&
            c.recipientKey
        )
        .map((c) => c.recipientKey)
    );
    const eligibleStudentTeacher = filterCompetitionApprovalRecipients(card.certRecipients?.all || []);
    const toIssue = eligibleStudentTeacher.filter((rec) => !issuedSet.has(rec.recipientKey));
    if (toIssue.length === 0) {
      addToast('รายการนี้อนุมัติเกียรติบัตรนักเรียนและครูผู้ควบคุมครบทุกคนแล้ว', 'info');
      return;
    }

    const studentPending = toIssue.filter((r) => r.role === 'student').length;
    const teacherPending = toIssue.filter((r) => r.role === 'teacher').length;
    const ok = await confirmDialog({
      title: `อนุมัติเกียรติบัตร (นักเรียนและครูผู้ควบคุม): ${card.competitionName}`,
      message: `ระบบจะอนุมัติและออกเกียรติบัตรเฉพาะ นักเรียน (${studentPending} คน) และ ครูผู้ควบคุม (${teacherPending} คน) รวม ${toIssue.length} ฉบับ จากผลที่ประกาศอย่างเป็นทางการแล้ว (เกียรติบัตรกรรมการตัดสินและคณะทำงาน แอดมินอนุมัติแยกในหน้าสตูดิโอเกียรติบัตร)`,
      confirmText: `อนุมัติเกียรติบัตร ${toIssue.length} ฉบับ`,
      variant: 'success',
    });
    if (!ok) return;

    const numberingKey = `${scopeKey}__numbering`;
    const defaultPrefix =
      stageView === 'network' && card.network
        ? `ศค.${card.network.split(' ')[0] || 'กลุ่ม'}-๖๙`
        : 'สพป.ยส.๑-๖๙';
    const storedNum = certTemplates?.[numberingKey] || {};
    const numberingCfg = {
      ...DEFAULT_CERT_NUMBERING,
      prefix: defaultPrefix,
      ...storedNum,
      rolePrefixes: {
        ...DEFAULT_CERT_NUMBERING.rolePrefixes,
        ...(storedNum?.rolePrefixes || {}),
      },
    };

    const usedSet = new Set(
      (issuedCertificates || [])
        .filter((c) => (c.scopeKey || getCertScopeKey(c.stage, c.network)) === scopeKey)
        .map((c) => String(c.certNumber || '').toLowerCase())
        .filter(Boolean)
    );
    let cursorSeq = Math.max(1, parseInt(numberingCfg.startNumber, 10) || 1);

    setCertProgress({
      current: 0,
      total: toIssue.length,
      currentName: '',
      title: 'กำลังอนุมัติและสร้างเกียรติบัตร (นร.+ครู)...',
      done: false,
    });

    try {
      const effectiveNetwork = stageView === 'network' ? card.network || '' : '';
      for (let i = 0; i < toIssue.length; i += 1) {
        const rec = toIssue[i];
        const tmplKey = getCertTemplateKey(stageView, effectiveNetwork, rec.role);
        if (!certTemplates?.[tmplKey] && userTier >= 2) {
          await saveCertTemplate(tmplKey, {
            scopeKey,
            stage: stageView,
            network: effectiveNetwork,
            role: rec.role,
            elements: getDefaultElementsForRole(rec.role, {
              stage: stageView,
              networkName: effectiveNetwork,
              eventTitle: settings?.title,
              organizationName: stageView === 'district' ? settings?.organizationName : '',
            }),
            background: null,
          });
        }

        setCertProgress({
          current: i,
          total: toIssue.length,
          currentName: `${rec.recipientName} (${CERT_ROLE_MAP[rec.role]?.shortLabel})`,
          title: 'กำลังอนุมัติและสร้างเกียรติบัตร (นร.+ครู)...',
          done: false,
        });

        const { certNumber, nextSeq } = getNextAvailableCertNumber(
          numberingCfg,
          rec.role,
          cursorSeq,
          usedSet
        );
        cursorSeq = nextSeq;

        await issueCertificate({
          recipientKey: rec.recipientKey,
          recipientName: rec.recipientName,
          role: rec.role,
          stage: stageView,
          network: stageView === 'network' ? card.network || rec.network || '' : rec.network || '',
          scopeKey,
          templateKey: tmplKey,
          schoolId: rec.schoolId || '',
          sourceId: rec.sourceId || '',
          schoolName: rec.schoolName || '',
          competitionId: rec.competitionId || '',
          competitionName: rec.competitionName || '',
          level: rec.level || '',
          awardLevel: rec.awardLevel || '',
          rankLabel: rec.rankLabel || '',
          fullAwardText: rec.fullAwardText || '',
          rank: rec.rank || null,
          position: rec.position || '',
          certNumber,
          issuedBy: user?.displayName || 'เจ้าหน้าที่ / แอดมิน',
        });

        setCertProgress({
          current: i + 1,
          total: toIssue.length,
          currentName: rec.recipientName,
          title: 'กำลังอนุมัติและสร้างเกียรติบัตร (นร.+ครู)...',
          done: false,
        });
      }

      if (userTier >= 2) {
        await saveCertTemplate(numberingKey, {
          ...numberingCfg,
          startNumber: cursorSeq,
          stage: stageView,
          network: effectiveNetwork,
          scopeKey,
        });
      }

      setCertProgress({
        current: toIssue.length,
        total: toIssue.length,
        currentName: '',
        title: 'อนุมัติเกียรติบัตรเรียบร้อย',
        done: true,
      });
      await new Promise((r) => setTimeout(r, 1100));
      setCertProgress(null);
      addToast(`อนุมัติเกียรติบัตร (นร.+ครู) รายการ "${card.competitionName}" ครบ ${toIssue.length} ฉบับเรียบร้อยแล้ว`, 'success');
    } catch {
      setCertProgress(null);
      addToast('เกิดข้อผิดพลาดระหว่างการอนุมัติเกียรติบัตร', 'error');
    }
  };

  // Re-sync existing certificates when scores were corrected and re-published
  const handleSyncCompetitionCerts = async (card) => {
    if (
      !card ||
      !canApproveCompetitionCerts({
        user,
        roleMeta,
        stage: stageView,
        network: card.network || '',
        published: card.published,
      })
    ) {
      return;
    }
    const staleList = filterCompetitionApprovalRecipients(card.staleRecipients || []);
    if (staleList.length === 0) return;
    const ok = await confirmDialog({
      title: `อัปเดตผลในเกียรติบัตร: ${card.competitionName}`,
      message: `พบเกียรติบัตรที่ออกไปแล้ว ${staleList.length} ฉบับมีระดับรางวัลหรืออันดับเปลี่ยนแปลงหลังจากแก้ไขคะแนน ต้องการอัปเดตให้ตรงกับผลประกาศล่าสุด (ใช้เลขเกียรติบัตรเดิม) หรือไม่?`,
      confirmText: `อัปเดต ${staleList.length} ฉบับ`,
      variant: 'warning',
    });
    if (!ok) return;

    const scopeKey = getCertScopeKey(stageView, card.network);
    const issuedMap = new Map();
    (issuedCertificates || []).forEach((c) => {
      if (
        (c.scopeKey || getCertScopeKey(c.stage || 'district', c.network || '')) === scopeKey &&
        c.recipientKey
      ) {
        issuedMap.set(c.recipientKey, c);
      }
    });

    setCertProgress({
      current: 0,
      total: staleList.length,
      currentName: '',
      title: 'กำลังอัปเดตผลรางวัลในเกียรติบัตร...',
      done: false,
    });

    try {
      const effectiveNetwork = stageView === 'network' ? card.network || '' : '';
      for (let i = 0; i < staleList.length; i += 1) {
        const rec = staleList[i];
        const oldCert = issuedMap.get(rec.recipientKey);
        setCertProgress({
          current: i,
          total: staleList.length,
          currentName: rec.recipientName,
          title: 'กำลังอัปเดตผลรางวัลในเกียรติบัตร...',
          done: false,
        });
        if (oldCert?.id) {
          await revokeIssuedCertificate(oldCert.id);
        }
        const tmplKey = getCertTemplateKey(stageView, effectiveNetwork, rec.role);
        await issueCertificate({
          recipientKey: rec.recipientKey,
          recipientName: rec.recipientName,
          role: rec.role,
          stage: stageView,
          network: stageView === 'network' ? card.network || rec.network || '' : rec.network || '',
          scopeKey,
          templateKey: oldCert?.templateKey || tmplKey,
          schoolId: rec.schoolId || '',
          sourceId: rec.sourceId || '',
          schoolName: rec.schoolName || '',
          competitionId: rec.competitionId || '',
          competitionName: rec.competitionName || '',
          level: rec.level || '',
          awardLevel: rec.awardLevel || '',
          rankLabel: rec.rankLabel || '',
          fullAwardText: rec.fullAwardText || '',
          rank: rec.rank || null,
          position: rec.position || '',
          certNumber: oldCert?.certNumber || `UPD-${Date.now()}-${i + 1}`,
          issuedBy: user?.displayName || 'เจ้าหน้าที่ / แอดมิน',
        });
        setCertProgress({
          current: i + 1,
          total: staleList.length,
          currentName: rec.recipientName,
          title: 'กำลังอัปเดตผลรางวัลในเกียรติบัตร...',
          done: false,
        });
      }

      setCertProgress({
        current: staleList.length,
        total: staleList.length,
        currentName: '',
        title: 'อัปเดตเกียรติบัตรเรียบร้อย',
        done: true,
      });
      await new Promise((r) => setTimeout(r, 1000));
      setCertProgress(null);
      addToast(`อัปเดตเกียรติบัตรรายการ "${card.competitionName}" ตามผลล่าสุดเรียบร้อยแล้ว`, 'success');
    } catch {
      setCertProgress(null);
      addToast('เกิดข้อผิดพลาดในการอัปเดตเกียรติบัตร', 'error');
    }
  };

  // Manual Score Record / Edit handlers
  const handleOpenScoreModal = () => {
    if (participants.length === 0) {
      addToast('ยังไม่มีรายชื่อผู้เข้าแข่งขันระดับเขตพื้นที่ในระบบ', 'error');
      return;
    }
    const defaultPart = activeCard
      ? participants.find((p) => p.competitionId === activeCard.competitionId) || participants[0]
      : participants[0];
    setSelectedPartId(defaultPart?.id || '');
    setScoreInput('');
    setRankInput('1');
    setIsRepInput(false);
    setIsModalOpen(true);
  };

  const handleSaveScore = async (e) => {
    e.preventDefault();
    const scoreNum = parseFloat(scoreInput);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      addToast('กรุณาระบุคะแนนระหว่าง 0 ถึง 100', 'error');
      return;
    }

    const part = participants.find((p) => p.id === selectedPartId);
    if (!part) return;

    try {
      await saveResult({
        participantId: part.id,
        competitionId: part.competitionId,
        competitionName: part.competitionName,
        studentName: part.studentName,
        schoolName: part.schoolName,
        network: part.network,
        teacherName: part.teacherName,
        score: scoreNum,
        rank: parseInt(rankInput, 10) || 1,
        isRepresentative: isRepInput,
      });
      await recalcDistrictRanks(part.competitionId);
      addToast('บันทึกคะแนนแล้ว (ยังไม่ประกาศผลต่อสาธารณะ กรุณาตรวจสอบและกดประกาศผลรายการนี้)', 'success');
      setIsModalOpen(false);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกผล', 'error');
    }
  };

  const handleOpenEditModal = (r) => {
    setEditingResultId(r.id);
    setEditingResultItem(r);
    setEditScoreInput(String(r.score ?? ''));
    setEditRankInput(String(r.rank ?? '1'));
    setEditIsRepInput(stageView === 'network' ? !!r.isSelectedForDistrict : !!r.isRepresentative);
    setEditingTargetName(`${r.studentName} (${r.competitionName})`);
    setIsEditModalOpen(true);
  };

  const handleSaveEditScore = async (e) => {
    e.preventDefault();
    const scoreNum = parseFloat(editScoreInput);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      addToast('กรุณาระบุคะแนนระหว่าง 0 ถึง 100', 'error');
      return;
    }

    try {
      if (stageView === 'network') {
        await updateNetworkResult(editingResultId, {
          score: scoreNum,
          manualRank: parseInt(editRankInput, 10) || undefined,
          rank: parseInt(editRankInput, 10) || 1,
          isSelectedForDistrict: editIsRepInput,
        });
        if (editingResultItem?.competitionId) {
          await recalcNetworkRanks(editingResultItem.competitionId, editingResultItem.network || '');
        }
      } else {
        await updateResult(editingResultId, {
          score: scoreNum,
          manualRank: parseInt(editRankInput, 10) || undefined,
          rank: parseInt(editRankInput, 10) || 1,
          isRepresentative: editIsRepInput,
        });
        if (editingResultItem?.competitionId) {
          await recalcDistrictRanks(editingResultItem.competitionId);
        }
      }
      addToast('แก้ไขผลคะแนนและจัดอันดับใหม่เรียบร้อยแล้ว', 'success');
      setIsEditModalOpen(false);
    } catch {
      addToast('เกิดข้อผิดพลาดในการแก้ไขผลการแข่งขัน', 'error');
    }
  };

  const handleDeleteResult = async (id) => {
    const ok = await confirmDialog({
      title: 'ลบผลการแข่งขัน',
      message: 'คุณต้องการลบผลการแข่งขันนี้ใช่หรือไม่?',
      confirmText: 'ลบผลการแข่งขัน',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      if (stageView === 'network') {
        await deleteNetworkResult(id);
      } else {
        await deleteResult(id);
      }
      addToast('ลบผลการแข่งขันแล้ว', 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการลบผลการแข่งขัน', 'error');
    }
  };

  const openCompetitionCard = (cardKey) => {
    setSelectedCompKey(cardKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5 py-2">
      {certProgress && <CertProgressModal {...certProgress} />}

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 text-white shadow-md shadow-amber-500/25 flex items-center justify-center shrink-0">
            <Megaphone className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-xs sm:text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Competition Result Announcement Center</span>
              {canManageStage && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-indigo-100 text-indigo-700 font-bold border border-indigo-200">
                  สิทธิ์เจ้าหน้าที่ / แอดมิน: ตรวจสอบ · ประกาศผล · ออกเกียรติบัตร
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              ประกาศผลการแข่งขัน &amp; ออกเกียรติบัตร
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm mt-0.5 font-sarabun">
              เกณฑ์รางวัล: 80–100 เหรียญทอง · 70–79 เหรียญเงิน · 60–69 เหรียญทองแดง · ต่ำกว่า 60 เข้าร่วมการแข่งขัน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {isAdminOverride && (
            <button
              type="button"
              onClick={() => setCurrentPath('/my-tasks')}
              className="px-4 py-2 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>กรอกคะแนน</span>
            </button>
          )}
          {isAdminOverride && userTier >= 2 && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const nextVal = !isResultsOpen;
                  if (stageView === 'network' && activeNetScopeForToggle && activeNetScopeForToggle !== 'ALL') {
                    await updateNetworkSchedule(activeNetScopeForToggle, { allowViewResults: nextVal });
                    addToast(
                      nextVal
                        ? `เปิดดูผลการแข่งขันสำหรับเครือข่าย ${activeNetScopeForToggle} แล้ว`
                        : `ปิดดูผลการแข่งขันสำหรับเครือข่าย ${activeNetScopeForToggle} ไว้ชั่วคราวแล้ว`,
                      nextVal ? 'success' : 'info'
                    );
                  } else {
                    await toggleSystemLock('allowViewResults', nextVal);
                    addToast(
                      nextVal ? 'เปิดระบบดูผลการแข่งขันสำหรับสาธารณะแล้ว' : 'ปิดระบบดูผลการแข่งขันไว้ชั่วคราวแล้ว',
                      nextVal ? 'success' : 'info'
                    );
                  }
                } catch {
                  addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
                }
              }}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold font-prompt border shadow-xs flex items-center gap-1.5 cursor-pointer ${isResultsOpen
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                }`}
            >
              {isResultsOpen ? <CheckCircle2 className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isResultsOpen ? 'เปิดเผยแพร่สาธารณะอยู่ • กดปิด' : 'ปิดสาธารณะไว้ก่อน • กดเปิด'}</span>
            </button>
          )}
          {canEdit && stageView === 'district' && (
            <button
              type="button"
              onClick={handleOpenScoreModal}
              className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>บันทึกคะแนนเขต</span>
            </button>
          )}
        </div>
      </div>

      {/* Closed-Mode Warning Banner */}
      {!isResultsOpen && isAdminOverride && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-xs no-print">
          <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs font-sarabun">
            <p className="font-bold font-prompt text-sm text-amber-900">
              หน้าประกาศผลกำลังปิดไว้สำหรับผู้ใช้ทั่วไป (สิทธิ์แอดมิน/เจ้าหน้าที่: ตรวจสอบ ประกาศผล และสร้างเกียรติบัตรได้ตามปกติ)
            </p>
            <p className="text-amber-700 mt-0.5">
              เมื่อตรวจสอบความถูกต้องของแต่ละรายการแข่งขันครบถ้วนแล้ว กด &quot;เปิดสาธารณะ&quot; ด้านบนเพื่อให้โรงเรียนและประชาชนเข้าดูผลที่ประกาศแล้วได้
            </p>
          </div>
        </div>
      )}

      {isResultsLocked ? (
        <div className="rounded-4xl bg-white/95 border border-amber-200 p-8 sm:p-12 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900">
            ยังไม่เปิดให้ดูผลการแข่งขันในขณะนี้
          </h2>
          <p className="text-sm text-slate-600 font-sarabun max-w-md mx-auto leading-relaxed">
            {systemLocks?.resultsClosedNote || 'ระบบยังไม่เปิดให้ดูผลการแข่งขัน อยู่ระหว่างดำเนินการแข่งขันและตรวจสอบคะแนน'}
          </p>
          {setCurrentPath && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setCurrentPath('/')}
                className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold font-prompt shadow-sm cursor-pointer"
              >
                กลับหน้าหลัก
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Stage Switcher Bar (Network vs District) */}
          <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3 no-print">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="bg-slate-100/90 p-1 rounded-2xl inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleChangeStage('network')}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${stageView === 'network'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>ผลคะแนนระดับกลุ่มเครือข่าย ({stageCounts.netComps} รายการ)</span>
                </button>
                {!isNetworkScoped && (
                  <button
                    type="button"
                    onClick={() => handleChangeStage('district')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 transition-all cursor-pointer ${stageView === 'district'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    <Trophy className="w-4 h-4" />
                    <span>ผลคะแนนระดับเขตพื้นที่ฯ ({stageCounts.distComps} รายการ)</span>
                  </button>
                )}
              </div>

              {/* Network Filter */}
              <div className="flex items-center gap-2 flex-wrap">
                {stageView === 'network' && (
                  isNetworkScoped ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-prompt">
                      <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>เครือข่าย: {user.network}</span>
                    </span>
                  ) : (
                    <select
                      value={selectedNetwork}
                      onChange={(e) => {
                        setSelectedNetwork(e.target.value);
                        setSelectedCompKey(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold font-sarabun text-slate-700 cursor-pointer"
                    >
                      <option value="ALL">-- ทุกกลุ่มเครือข่าย --</option>
                      {(networkGroups || []).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  )
                )}

                {!canManageStage && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-sarabun">
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                    <span>แสดงเฉพาะรายการที่ประกาศผลแล้ว</span>
                  </span>
                )}
              </div>
            </div>

            {/* Search & Filters (only when browsing card grid) */}
            {!activeCard && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-slate-100">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="ค้นหารหัส, ชื่อรายการแข่งขัน, โรงเรียน, หรือชื่อผู้เข้าแข่งขัน..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:border-blue-500 font-sarabun"
                  />
                </div>

                <div className="relative">
                  <Layers className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    value={groupFilter}
                    onChange={(e) => setGroupFilter(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer font-sarabun"
                  >
                    <option value="ALL">-- ทุกกลุ่มสาระ / หมวด --</option>
                    {COMPETITION_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {canManageStage ? (
                  <div className="relative">
                    <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer font-sarabun"
                    >
                      <option value="ALL">ทุกสถานะ ({summaryStats.total})</option>
                      <option value="UNPUBLISHED">ยังไม่ประกาศผล ({summaryStats.unpublished})</option>
                      <option value="PUBLISHED">ประกาศผลแล้ว ({summaryStats.published})</option>
                      <option value="CERT_ISSUED">ออกเกียรติบัตรแล้ว</option>
                    </select>
                  </div>
                ) : (
                  (search || groupFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setGroupFilter('ALL');
                      }}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ล้างตัวกรอง</span>
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* ========================================================== */}
          {/* VIEW 1: PER-COMPETITION CARD GRID                          */}
          {/* ========================================================== */}
          {!activeCard ? (
            <div className="space-y-4">
              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                  <p className="text-2xl font-extrabold text-slate-900 font-prompt">{summaryStats.total}</p>
                  <p className="text-xs text-slate-500 font-sarabun">
                    รายการแข่งขันใน{stageView === 'network' ? 'ระดับเครือข่าย' : 'ระดับเขตพื้นที่'}
                  </p>
                </div>
                {canManageStage && (
                  <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 shadow-xs">
                    <p className="text-2xl font-extrabold text-amber-800 font-prompt">{summaryStats.unpublished}</p>
                    <p className="text-xs text-amber-700 font-sarabun">รอตรวจสอบ / ยังไม่ประกาศผล</p>
                  </div>
                )}
                <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-xs">
                  <p className="text-2xl font-extrabold text-emerald-700 font-prompt">{summaryStats.published}</p>
                  <p className="text-xs text-emerald-700 font-sarabun">ประกาศผลแล้ว</p>
                </div>
                <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 shadow-xs">
                  <p className="text-2xl font-extrabold text-blue-700 font-prompt">{summaryStats.certsDone}</p>
                  <p className="text-xs text-blue-700 font-sarabun">ออกเกียรติบัตรแล้ว (ครบทั้งรายการ)</p>
                </div>
              </div>

              {filteredCards.length === 0 ? (
                <div className="bg-white/95 rounded-3xl border border-slate-200 p-12 text-center space-y-2.5 text-slate-400">
                  <Trophy className="w-12 h-12 mx-auto text-slate-300" />
                  <p className="font-bold text-slate-700 font-prompt text-base">
                    {canManageStage
                      ? 'ยังไม่มีรายการแข่งขันที่มีผลคะแนนตามตัวกรองที่เลือก'
                      : 'ยังไม่มีรายการแข่งขันที่ประกาศผลในขณะนี้'}
                  </p>
                  <p className="text-xs sm:text-sm font-sarabun max-w-xl mx-auto">
                    {canManageStage
                      ? 'เมื่อกรอกคะแนนในหน้างานของฉันหรือหน้าบันทึกคะแนนแล้ว รายการแข่งขันจะปรากฏเป็นการ์ดให้ตรวจสอบและประกาศผลที่นี่'
                      : stageView === 'district' && competitionCards.length === 0
                      ? 'ผลคะแนนระดับเขตพื้นที่ฯ จะแสดงหลังการแข่งขันและประกาศผลระดับเขต (สามารถตรวจสอบสิทธิ์ตัวแทนเครือข่ายได้ที่แท็บ "ผลคะแนนระดับกลุ่มเครือข่าย" หรือหน้าแดชบอร์ดโรงเรียน)'
                      : 'รอคณะกรรมการและเจ้าหน้าที่ตรวจสอบความถูกต้องและกดประกาศผลเป็นทางการ'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredCards.map((card) => (
                    <div
                      key={card.key}
                      onClick={() => openCompetitionCard(card.key)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') openCompetitionCard(card.key);
                      }}
                      className={`group bg-white rounded-3xl border p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-lg transition-all cursor-pointer text-left ${card.published
                        ? 'border-slate-200 hover:border-blue-300'
                        : 'border-amber-300 bg-amber-50/15 hover:border-amber-400'
                        }`}
                    >
                      <div className="space-y-3">
                        {/* Dual Status Strip: Publish Status + Certificate Status */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${card.published
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : 'bg-amber-100 text-amber-800 border-amber-300'
                              }`}
                          >
                            {card.published ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>ประกาศผลแล้ว</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3 shrink-0" />
                                <span>ยังไม่ประกาศผล</span>
                              </>
                            )}
                          </span>

                          {card.published ? (
                            card.totalCertCount === 0 ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                                <span>ไม่มีผู้รับเกียรติบัตร</span>
                              </span>
                            ) : card.pendingCertCount === 0 ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                <Sparkles className="w-3 h-3 shrink-0" />
                                <span>ออกเกียรติบัตรแล้ว ({card.issuedCertCount} ฉบับ)</span>
                              </span>
                            ) : card.issuedCertCount > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                                <Award className="w-3 h-3 shrink-0" />
                                <span>ออกเกียรติบัตรแล้ว {card.issuedCertCount}/{card.totalCertCount}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                <span>ยังไม่ออกเกียรติบัตร</span>
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                              <Lock className="w-3 h-3 shrink-0" />
                              <span>รอประกาศผลก่อนออกเกียรติบัตร</span>
                            </span>
                          )}

                          {card.published && card.staleCertCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              <span>รออัปเดตเกียรติบัตร ({card.staleCertCount})</span>
                            </span>
                          )}
                        </div>

                        {/* Top code & metadata row */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {card.code && (
                            <span className="px-2 py-0.5 rounded-lg bg-blue-600 text-white font-mono text-[11px] font-bold">
                              {card.code}
                            </span>
                          )}
                          {card.level && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-bold font-prompt">
                              {card.level}
                            </span>
                          )}
                          {card.network && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold">
                              {card.network}
                            </span>
                          )}
                        </div>

                        {/* Competition Title */}
                        <div>
                          {card.group && (
                            <p className="text-[11px] font-semibold text-slate-400 font-prompt mb-0.5">
                              {card.group}
                            </p>
                          )}
                          <h3 className="text-base font-extrabold text-slate-900 font-prompt leading-snug group-hover:text-blue-700 transition-colors line-clamp-2">
                            {card.competitionName}
                          </h3>
                        </div>

                        {/* Top Winner Highlight */}
                        {card.topWinner && (
                          <div className="p-2.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs font-sarabun">
                            <div className="text-[10.5px] font-bold text-amber-800 font-prompt flex items-center gap-1">
                              <Trophy className="w-3 h-3 text-amber-600" />
                              <span>ชนะเลิศ ({normalizeMedalLevel(card.topWinner.awardLevel, card.topWinner.score)})</span>
                            </div>
                            <div className="font-bold text-slate-900 truncate mt-0.5">
                              {card.topWinner.schoolName}
                            </div>
                            <div className="text-[11px] text-slate-600 truncate">
                              {card.topWinner.studentName}
                            </div>
                          </div>
                        )}

                        {/* Medal Breakdown + Cert Count */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {card.scoredCount} ทีม
                          </span>
                          {card.goldCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              🥇 {card.goldCount}
                            </span>
                          )}
                          {card.silverCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              🥈 {card.silverCount}
                            </span>
                          )}
                          {card.bronzeCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                              🥉 {card.bronzeCount}
                            </span>
                          )}
                          {card.participateCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-50 text-slate-600 border border-slate-200">
                              เข้าร่วม {card.participateCount}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="pt-3 border-t border-slate-100 space-y-2.5">
                        {canApproveCardCerts(card) && (
                          <div className="flex flex-wrap items-center gap-2">
                            {!card.published ? (
                              <button
                                type="button"
                                disabled
                                onClick={(e) => e.stopPropagation()}
                                title="ต้องประกาศผลการแข่งขันอย่างเป็นทางการก่อน จึงจะอนุมัติเกียรติบัตรได้"
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-xs font-bold font-prompt cursor-not-allowed"
                              >
                                <Lock className="w-3.5 h-3.5 shrink-0" />
                                <span>รอประกาศผลก่อนอนุมัติ</span>
                              </button>
                            ) : card.pendingCertCount > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleIssueCompetitionCerts(card);
                                }}
                                title="อนุมัติเกียรติบัตรเฉพาะนักเรียนและครูผู้ควบคุมของรายการนี้"
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 hover:from-emerald-700 hover:to-blue-700 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer transition-all"
                              >
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span>อนุมัติเกียรติบัตร นร.+ครู ({card.pendingCertCount})</span>
                              </button>
                            ) : card.totalCertCount > 0 ? (
                              <span
                                onClick={(e) => e.stopPropagation()}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>อนุมัติ นร.+ครู ครบแล้ว ({card.issuedCertCount})</span>
                              </span>
                            ) : null}

                            {card.published && card.staleCertCount > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSyncCompetitionCerts(card);
                                }}
                                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                <span>อัปเดตเกียรติบัตร ({card.staleCertCount})</span>
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] font-sarabun text-slate-500">
                            {card.published && card.issuedCertCount > 0 ? (
                              <span className="inline-flex items-center gap-1 font-bold text-blue-700">
                                <Download className="w-3.5 h-3.5" />
                                <span>พร้อมดาวน์โหลดเกียรติบัตร</span>
                              </span>
                            ) : (
                              <span>เข้าแข่งขัน {card.scoredCount} ทีม</span>
                            )}
                          </div>

                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 group-hover:bg-blue-600 text-blue-700 group-hover:text-white text-xs font-bold font-prompt transition-colors shrink-0">
                            <span>{canManageStage ? 'ตรวจสอบ / ประกาศผล' : 'ดูผลรายละเอียด'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* ========================================================== */
            /* VIEW 2: COMPETITION INSPECTION, PUBLISH & CERT ISSUANCE    */
            /* ========================================================== */
            <div className="space-y-5">
              {/* Top Breadcrumb + Print */}
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <button
                  type="button"
                  onClick={() => setSelectedCompKey(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>กลับหน้ารวมรายการแข่งขัน</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-slate-500" />
                  <span>พิมพ์สรุปผลรายการนี้</span>
                </button>
              </div>

              {/* Competition Header & Primary Action Bar */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div
                  className={`p-5 sm:p-6 border-b border-slate-100 ${activeCard.published
                    ? 'bg-gradient-to-r from-emerald-50/70 via-blue-50/50 to-white'
                    : 'bg-gradient-to-r from-amber-50/80 via-orange-50/40 to-white'
                    }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {activeCard.code && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-blue-600 text-white font-mono text-xs font-bold">
                            {activeCard.code}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold font-prompt ${stageView === 'network'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-indigo-600 text-white'
                            }`}
                        >
                          {stageView === 'network'
                            ? `ระดับเครือข่าย${activeCard.network ? `: ${activeCard.network}` : ''}`
                            : 'ระดับเขตพื้นที่การศึกษา'}
                        </span>
                        {activeCard.level && (
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold font-prompt">
                            {activeCard.level}
                          </span>
                        )}
                        {activeCard.group && (
                          <span className="text-xs font-semibold text-slate-500 font-prompt">
                            {activeCard.group}
                          </span>
                        )}
                      </div>

                      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-prompt">
                        {activeCard.competitionName}
                      </h2>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs font-sarabun">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border ${activeCard.published
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                            }`}
                        >
                          {activeCard.published ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                ประกาศผลแล้ว
                                {activeCard.wf?.publishedAt
                                  ? ` (${formatThaiCertDate(activeCard.wf.publishedAt)} โดย ${activeCard.wf.publishedBy || 'เจ้าหน้าที่'
                                  })`
                                  : ''}
                              </span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>ยังไม่ประกาศผล (สาธารณะยังไม่เห็นผลรายการนี้)</span>
                            </>
                          )}
                        </span>

                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                          <Users className="w-3.5 h-3.5 text-slate-500" />
                          <span>ผลคะแนน {activeCard.scoredCount} ทีม</span>
                        </span>

                        {activeCard.published ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border ${activeCard.totalCertCount > 0 && activeCard.pendingCertCount === 0
                              ? 'bg-blue-100 text-blue-800 border-blue-200'
                              : activeCard.issuedCertCount > 0
                                ? 'bg-sky-100 text-sky-800 border-sky-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                          >
                            {activeCard.totalCertCount > 0 && activeCard.pendingCertCount === 0 ? (
                              <>
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>ออกเกียรติบัตรแล้ว ({activeCard.issuedCertCount} ฉบับ)</span>
                              </>
                            ) : activeCard.issuedCertCount > 0 ? (
                              <>
                                <Award className="w-3.5 h-3.5" />
                                <span>
                                  ออกเกียรติบัตรบางส่วน ({activeCard.issuedCertCount}/{activeCard.totalCertCount} ฉบับ)
                                </span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>ยังไม่ออกเกียรติบัตร (นร.+ครู {activeCard.totalCertCount} ฉบับ)</span>
                              </>
                            )}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border bg-slate-100 text-slate-500 border-slate-200">
                            <Lock className="w-3.5 h-3.5" />
                            <span>ยังไม่ออกเกียรติบัตร (รอประกาศผลก่อน)</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Primary Controls for Staff & Admins */}
                    {canManageStage && (
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
                        {/* Publish / Unpublish Button */}
                        {activeCard.published ? (
                          <button
                            type="button"
                            disabled={publishingKey === activeCard.key}
                            onClick={() => handleTogglePublishComp(activeCard)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs sm:text-sm font-bold font-prompt cursor-pointer disabled:opacity-50"
                          >
                            {publishingKey === activeCard.key ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Undo2 className="w-4 h-4" />
                            )}
                            <span>ยกเลิกประกาศผล</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={publishingKey === activeCard.key}
                            onClick={() => handleTogglePublishComp(activeCard)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md cursor-pointer disabled:opacity-50"
                          >
                            {publishingKey === activeCard.key ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Megaphone className="w-4 h-4" />
                            )}
                            <span>ประกาศผลการแข่งขัน</span>
                          </button>
                        )}

                        {/* Admin-Only Certificate Approval Controls (Students + Teachers Only) */}
                        {canApproveCardCerts(activeCard) && (
                          <>
                            {!activeCard.published ? (
                              <button
                                type="button"
                                disabled
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-100 text-slate-400 border border-slate-200 text-xs sm:text-sm font-bold font-prompt cursor-not-allowed"
                                title="ต้องกดประกาศผลการแข่งขันอย่างเป็นทางการก่อน จึงจะอนุมัติเกียรติบัตรได้"
                              >
                                <Lock className="w-4 h-4" />
                                <span>อนุมัติเกียรติบัตร (รอประกาศผลก่อน)</span>
                              </button>
                            ) : activeCard.pendingCertCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => handleIssueCompetitionCerts(activeCard)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md cursor-pointer"
                                title="อนุมัติเฉพาะนักเรียนและครูผู้ควบคุมจากผลประกาศอย่างเป็นทางการ"
                              >
                                <Sparkles className="w-4 h-4" />
                                <span>อนุมัติเกียรติบัตร นร.+ครู ({activeCard.pendingCertCount} ฉบับ)</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setCurrentPath(
                                    `/download?stage=${stageView}&search=${encodeURIComponent(
                                      activeCard.competitionName
                                    )}`
                                  )
                                }
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs sm:text-sm font-bold font-prompt cursor-pointer"
                              >
                                <Download className="w-4 h-4" />
                                <span>ดู / ดาวน์โหลดเกียรติบัตร</span>
                              </button>
                            )}

                            {activeCard.published && activeCard.staleCertCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleSyncCompetitionCerts(activeCard)}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-sm cursor-pointer"
                              >
                                <RefreshCw className="w-4 h-4" />
                                <span>อัปเดตผลในเกียรติบัตร ({activeCard.staleCertCount})</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setCurrentPath(
                                  `/admin/designer?tab=issue&role=judge&stage=${stageView}${
                                    activeCard.network
                                      ? `&network=${encodeURIComponent(activeCard.network)}`
                                      : ''
                                  }`
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold font-prompt cursor-pointer"
                              title="อนุมัติเกียรติบัตรกรรมการตัดสินและคณะทำงานแยกต่างหาก"
                            >
                              <Palette className="w-4 h-4 text-fuchsia-600" />
                              <span>อนุมัติเกียรติบัตรกรรมการ/คณะทำงาน</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Ranked Teams Table Inside Inspection View */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-[13px]">
                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 text-xs">
                      <tr>
                        <th className="px-3 py-2.5 text-center w-24">อันดับ</th>
                        <th className="px-3 py-2.5">โรงเรียน / เครือข่าย</th>
                        <th className="px-3 py-2.5">ผู้เข้าแข่งขัน (นักเรียน / ครูผู้ควบคุม)</th>
                        <th className="px-3 py-2.5 text-center">คะแนน</th>
                        <th className="px-3 py-2.5 text-center">ระดับรางวัล / ตำแหน่ง</th>
                        <th className="px-3 py-2.5 text-center">เกียรติบัตร</th>
                        {canEdit && <th className="px-3 py-2.5 text-center w-24 no-print">จัดการคะแนน</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-sarabun text-slate-700">
                      {activeCard.items.map((r) => {
                        const isAbsent = r.attendanceStatus === 'absent' || r.awardLevel === 'ไม่มาแข่ง';
                        const isDQ = r.attendanceStatus === 'disqualified' || r.awardLevel === 'ถูกตัดสิทธิ์';
                        const medalLabel = normalizeMedalLevel(r.awardLevel, r.score, r.attendanceStatus);
                        const placementLabel = getOfficialRankLabel(r.rank, r.score, r.attendanceStatus);
                        const fullAwardText = getOfficialFullAwardText({
                          score: r.score,
                          rank: r.rank,
                          awardLevel: r.awardLevel,
                          attendanceStatus: r.attendanceStatus,
                        });
                        const matchingIssuedCert = (issuedCertificates || []).find(
                          (c) =>
                            (c.stage || 'district') === stageView &&
                            c.competitionId === r.competitionId &&
                            (c.role === 'student' || c.role === 'teacher') &&
                            (
                              (c.sourceId && (c.sourceId === r.id || (r.sourceResultId && c.sourceId === r.sourceResultId))) ||
                              (c.recipientKey &&
                                (c.recipientKey.includes(`__${r.id}__`) ||
                                  (r.sourceResultId && c.recipientKey.includes(`__${r.sourceResultId}__`)))) ||
                              (
                                c.schoolName &&
                                r.schoolName &&
                                String(c.schoolName).trim() === String(r.schoolName).trim() &&
                                (stageView !== 'network' || !r.network || !c.network || String(c.network).trim() === String(r.network).trim())
                              )
                            )
                        );
                        const canSeeCertDetails = !isSchoolOnlyUser || isOwnSchoolResult(r);

                        return (
                          <tr key={r.id} className="hover:bg-blue-50/35 transition-colors">
                            <td className="px-3 py-2.5 text-center">
                              <div className="flex flex-col items-center gap-1">
                                <span
                                  className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-bold text-xs ${isAbsent || isDQ
                                    ? 'bg-slate-100 text-slate-400'
                                    : r.rank === 1
                                      ? 'bg-amber-400 text-amber-950 shadow-xs'
                                      : r.rank === 2
                                        ? 'bg-slate-300 text-slate-800'
                                        : r.rank === 3
                                          ? 'bg-amber-600 text-white'
                                          : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                  {isAbsent || isDQ ? '-' : r.rank || '-'}
                                </span>
                                {stageView === 'network' && r.isTransferredToDistrict ? (
                                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 whitespace-nowrap">
                                    ตัวแทนเขตฯ (โอนแล้ว)
                                  </span>
                                ) : stageView === 'network' && r.isSelectedForDistrict ? (
                                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 whitespace-nowrap">
                                    ⭐ ตัวแทนเข้าแข่งระดับเขตฯ
                                  </span>
                                ) : stageView === 'district' && r.isRepresentative ? (
                                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 whitespace-nowrap">
                                    ตัวแทนเขต
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-normal text-slate-700">{r.schoolName}</div>
                              {r.network && <div className="text-[11px] text-slate-500">{r.network}</div>}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-blue-700">{r.studentName}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">ครูผู้ควบคุม: {r.teacherName || '-'}</div>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-bold text-blue-700 text-sm">
                              {isAbsent || isDQ ? '-' : r.score}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {isAbsent ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-300">
                                  ไม่มาแข่ง
                                </span>
                              ) : isDQ ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-300">
                                  ถูกตัดสิทธิ์
                                </span>
                              ) : (
                                <div className="flex flex-col items-center gap-1">
                                  {placementLabel && placementLabel !== 'เข้าร่วมการแข่งขัน' && (
                                    <span className="text-xs font-extrabold text-indigo-800 font-prompt">
                                      {placementLabel}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-xs ${medalLabel === 'เหรียญทอง'
                                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                      : medalLabel === 'เหรียญเงิน'
                                        ? 'bg-slate-100 text-slate-800 border border-slate-300'
                                        : medalLabel === 'เหรียญทองแดง'
                                          ? 'bg-orange-100 text-orange-900 border border-orange-300'
                                          : 'bg-slate-50 text-slate-600 border border-slate-200'
                                      }`}
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    <span>{medalLabel}</span>
                                  </span>
                                  {fullAwardText && fullAwardText !== medalLabel && (
                                    <span className="text-[10.5px] text-slate-500">{fullAwardText}</span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {isAbsent || isDQ ? (
                                <span className="text-xs text-slate-400">ไม่มีสิทธิ์รับเกียรติบัตร</span>
                              ) : !activeCard.published ? (
                                <span className="text-xs font-semibold text-amber-700">รอประกาศผล</span>
                              ) : matchingIssuedCert && canSeeCertDetails ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCurrentPath(
                                      `/download?stage=${stageView}&search=${encodeURIComponent(
                                        matchingIssuedCert.certNumber || r.schoolName || ''
                                      )}`
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold cursor-pointer transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>ออกเกียรติบัตรแล้ว • {matchingIssuedCert.certNumber || 'ดาวน์โหลด'}</span>
                                </button>
                              ) : matchingIssuedCert ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-50 text-slate-500 border border-slate-200 text-[11px] font-medium">
                                  <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-500" />
                                  <span>ออกเกียรติบัตรแล้ว</span>
                                </span>
                              ) : (
                                <span className="text-xs text-slate-500">ยังไม่ออกเกียรติบัตร</span>
                              )}
                            </td>
                            {canEdit && (
                              <td className="px-3 py-2.5 text-center no-print">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditModal(r)}
                                    className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 cursor-pointer transition-colors"
                                    title="แก้ไขผลคะแนน"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteResult(r.id)}
                                    className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                                    title="ลบ"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Record Score Modal (District Admin Add) */}
          {isModalOpen && (
            <div className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-100 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto space-y-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-lg font-bold text-slate-800 font-prompt flex items-center gap-2">
                    <Trophy className="w-6 h-6 text-blue-600" />
                    <span>บันทึกผลการแข่งขันระดับเขต</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="text-slate-400 hover:text-slate-700 text-xl font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSaveScore} className="space-y-4 text-sm sm:text-base font-sarabun">
                  <div>
                    <label className="text-slate-800 block mb-1.5 font-bold">เลือกผู้เข้าแข่งขัน *</label>
                    <select
                      value={selectedPartId}
                      onChange={(e) => setSelectedPartId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm sm:text-base focus:outline-none focus:border-blue-500 font-sarabun"
                      required
                    >
                      {participants.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.competitionName}] {p.studentName} - {p.schoolName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-slate-800 block mb-1.5 font-bold">คะแนนรวม (0 - 100) *</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        placeholder="เช่น 85.5"
                        value={scoreInput}
                        onChange={(e) => setScoreInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-slate-800 block mb-1.5 font-bold">อันดับที่</label>
                      <input
                        type="number"
                        min="1"
                        placeholder="เช่น 1"
                        value={rankInput}
                        onChange={(e) => setRankInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="isRepInput"
                      checked={isRepInput}
                      onChange={(e) => setIsRepInput(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                    />
                    <label htmlFor="isRepInput" className="text-sm font-semibold text-slate-700 cursor-pointer">
                      เป็นตัวแทนไปแข่งขันต่อในระดับที่สูงขึ้น
                    </label>
                  </div>

                  <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md cursor-pointer"
                    >
                      บันทึกคะแนน
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Score Modal */}
          {isEditModalOpen && (
            <div className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-100 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                      <Edit3 className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold font-prompt text-slate-800">แก้ไขผลคะแนนการแข่งขัน</h3>
                      <p className="text-xs text-slate-500 font-sarabun truncate max-w-xs">{editingTargetName}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveEditScore} className="space-y-4 text-sm sm:text-base font-sarabun">
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-slate-800 block mb-1.5 font-bold text-sm">คะแนนรวม (0 - 100) *</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={editScoreInput}
                        onChange={(e) => setEditScoreInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-slate-800 block mb-1.5 font-bold text-sm">อันดับที่</label>
                      <input
                        type="number"
                        min="1"
                        value={editRankInput}
                        onChange={(e) => setEditRankInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-base font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-blue-50/70 rounded-xl text-xs text-blue-800 font-sarabun space-y-1">
                    <p><strong>เกณฑ์รางวัลคำนวณอัตโนมัติ:</strong></p>
                    <p>• 80.00 - 100.00 : เหรียญทอง · 70.00 - 79.99 : เหรียญเงิน · 60.00 - 69.99 : เหรียญทองแดง · ต่ำกว่า 60 : เข้าร่วมการแข่งขัน</p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="editIsRepInput"
                      checked={editIsRepInput}
                      onChange={(e) => setEditIsRepInput(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                    />
                    <label htmlFor="editIsRepInput" className="text-sm font-semibold text-slate-700 cursor-pointer">
                      เป็นตัวแทนไปแข่งขันต่อในระดับเขตพื้นที่
                    </label>
                  </div>

                  <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(false)}
                      className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>บันทึกการแก้ไข</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Results;
