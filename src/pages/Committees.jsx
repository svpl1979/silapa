import React, { useState, useMemo, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { COMPETITION_GROUPS } from '../data/mockData';
import { getCategoryMeta, getCategoryCardStyle } from '../utils/topicIcons';
import {
  Users,
  Plus,
  Trash2,
  Edit3,
  Briefcase,
  Phone,
  Award,
  X,
  Save,
  Search,
  Filter,
  RotateCcw,
  Building2,
  Trophy,
  CheckCircle2,
  XCircle,
  Clock,
  UserPlus,
  Lock,
  Unlock,
  Printer,
  Sparkles,
  FileText,
  Layers,
} from 'lucide-react';

const STATUS_BADGE_MAP = {
  approved: {
    label: 'อนุมัติแล้ว',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  pending: {
    label: 'รอตรวจสอบ/อนุมัติ',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock,
  },
  rejected: {
    label: 'ไม่อนุมัติ',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
  },
};

const POSITIONS = [
  'ประธานกรรมการตัดสิน',
  'กรรมการตัดสิน',
  'กรรมการและเลขานุการ',
  'กรรมการดำเนินงาน',
];

const MAX_JUDGES_PER_SUBMIT = 5;

const createEmptyJudgeRow = (defaultWorkplace = '', defaultPosition = 'กรรมการตัดสิน') => ({
  name: '',
  position: defaultPosition,
  workplace: defaultWorkplace,
  phone: '',
});

const CategoryAndCompPicker = ({
  group,
  onSelectGroup,
  groupSearch,
  onGroupSearchChange,
  competitionId,
  onSelectCompetition,
  compSearch,
  onCompSearchChange,
  groupCompetitions,
  compLabel = 'รายการแข่งขันเฉพาะ (ถ้ามี)',
  emptyCompLabel = 'ไม่ระบุเฉพาะเจาะจง (ทุกรายการในหมวด)',
  allGroups,
}) => {
  const gq = groupSearch.trim().toLowerCase();
  const visibleGroups = allGroups.filter((g) => !gq || g.toLowerCase().includes(gq));
  const cq = compSearch.trim().toLowerCase();
  const visibleComps = groupCompetitions.filter(
    (c) =>
      !cq ||
      (c.name || '').toLowerCase().includes(cq) ||
      (c.code || '').toLowerCase().includes(cq) ||
      (c.level || '').toLowerCase().includes(cq)
  );

  return (
    <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/90">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label className="text-slate-800 font-bold text-xs font-prompt flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>เลือกหมวดหมู่ / กลุ่มสาระ *</span>
        </label>
        <div className="relative sm:w-56">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={groupSearch}
            onChange={(e) => onGroupSearchChange(e.target.value)}
            placeholder="ค้นหาหมวดหมู่..."
            className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-blue-500"
          />
          {groupSearch && (
            <button
              type="button"
              onClick={() => onGroupSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="ล้างค้นหาหมวดหมู่"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-1">
        {visibleGroups.length === 0 ? (
          <p className="col-span-full text-center text-xs text-slate-400 py-3">
            ไม่พบหมวดหมู่ที่ค้นหา
          </p>
        ) : (
          visibleGroups.map((g) => {
            const meta = getCategoryMeta(g);
            const style = getCategoryCardStyle(g);
            const CatIcon = meta.icon || Award;
            const active = group === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => onSelectGroup(g)}
                className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : `bg-gradient-to-br ${style.circleGrad} text-white`
                  }`}
                >
                  <CatIcon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] font-bold font-prompt line-clamp-2 leading-tight">
                  {g}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label className="text-slate-800 font-bold text-xs font-prompt">
            {compLabel}
          </label>
          <div className="relative sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={compSearch}
              onChange={(e) => onCompSearchChange(e.target.value)}
              placeholder="กรองชื่อ/รหัส/ระดับชั้น..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-blue-500"
            />
            {compSearch && (
              <button
                type="button"
                onClick={() => onCompSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="ล้างค้นหารายการ"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
        <select
          value={competitionId}
          onChange={(e) => onSelectCompetition(e.target.value)}
          className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
        >
          <option value="">{emptyCompLabel}</option>
          {visibleComps.map((c) => (
            <option key={c.id} value={c.id}>
              [{c.level}] {c.code} - {c.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

const JudgeRowsSection = ({
  judges,
  onChangeJudge,
  onAddJudge,
  onRemoveJudge,
  scopedSchools,
  datalistId,
  isNetworkStage,
  networkName,
  requireWorkplacePhone = false,
  isSingleEdit = false,
}) => (
  <div className="space-y-2.5">
    <div className="flex items-center justify-between gap-2">
      <div>
        <p className="text-xs font-bold font-prompt text-slate-800">
          รายชื่อกรรมการ ({judges.length}/{isSingleEdit ? 1 : MAX_JUDGES_PER_SUBMIT} คน)
        </p>
        <p className="text-[11px] text-slate-500 font-sarabun">
          {isNetworkStage && networkName
            ? `โรงเรียนต้นสังกัดแสดงเฉพาะโรงเรียนในเครือข่าย ${networkName} (${scopedSchools.length} แห่ง)`
            : `เลือกโรงเรียนต้นสังกัดได้ทั้งหมด (${scopedSchools.length} แห่ง)`}
        </p>
      </div>
      {!isSingleEdit && (
        <button
          type="button"
          onClick={onAddJudge}
          disabled={judges.length >= MAX_JUDGES_PER_SUBMIT}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer disabled:cursor-not-allowed shrink-0 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>เพิ่มรายชื่อ ({judges.length}/{MAX_JUDGES_PER_SUBMIT})</span>
        </button>
      )}
    </div>

    <div className="space-y-2.5">
      {judges.map((row, idx) => (
        <div
          key={idx}
          className="p-3.5 rounded-2xl bg-slate-50/75 border border-slate-200 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold font-prompt text-slate-700">
              คนที่ {idx + 1}
            </span>
            {!isSingleEdit && judges.length > 1 && (
              <button
                type="button"
                onClick={() => onRemoveJudge(idx)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ลบ</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                ชื่อ-นามสกุล *
              </label>
              <input
                type="text"
                required
                value={row.name}
                onChange={(e) => onChangeJudge(idx, 'name', e.target.value)}
                placeholder="เช่น ดร.สมเกียรติ ปัญญาวงศ์"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                ตำแหน่งในการแข่งขัน
              </label>
              <select
                value={row.position}
                onChange={(e) => onChangeJudge(idx, 'position', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {POSITIONS.map((pos) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                หน่วยงาน / โรงเรียนต้นสังกัด {requireWorkplacePhone ? '*' : ''}
              </label>
              <input
                type="text"
                required={requireWorkplacePhone}
                list={datalistId}
                value={row.workplace}
                onChange={(e) => onChangeJudge(idx, 'workplace', e.target.value)}
                placeholder={
                  scopedSchools[0]?.name
                    ? `เช่น ${scopedSchools[0].name}`
                    : 'ระบุโรงเรียนหรือหน่วยงาน'
                }
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                เบอร์โทรศัพท์ {requireWorkplacePhone ? '*' : ''}
              </label>
              <input
                type="tel"
                required={requireWorkplacePhone}
                value={row.phone}
                onChange={(e) => onChangeJudge(idx, 'phone', e.target.value)}
                placeholder="08x-xxx-xxxx"
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm font-mono focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      ))}
    </div>

    <datalist id={datalistId}>
      {scopedSchools.map((s) => (
        <option key={s.id || s.name} value={s.name} />
      ))}
    </datalist>
  </div>
);

const Committees = ({ setCurrentPath, currentPath = '' }) => {
  const {
    committees,
    addCommittee,
    updateCommittee,
    deleteCommittee,
    enabledCompetitions,
    schools,
    networkGroups,
    systemLocks,
    toggleSystemLock,
  } = useCompetition();
  const { addToast, confirmDialog, promptDialog } = useToast();
  const { user, roleMeta } = useAuth();

  const userTier = roleMeta?.tier ?? 0;
  const isDistrictOrSuper = userTier >= 3;
  const isNetworkAdmin = userTier === 2;

  const queryParams = useMemo(() => {
    const queryStr = currentPath.includes('?')
      ? currentPath.split('?')[1]
      : window.location.search;
    return new URLSearchParams(queryStr || '');
  }, [currentPath]);

  const initialStageParam = queryParams.get('stage');
  const [stageView, setStageView] = useState(() => {
    if (isNetworkAdmin) return 'network';
    if (initialStageParam === 'network' || initialStageParam === 'district') {
      return initialStageParam;
    }
    return systemLocks?.districtCompetitionOpen ? 'district' : 'network';
  });

  useEffect(() => {
    if (isNetworkAdmin) {
      setStageView('network');
      return;
    }
    const st = queryParams.get('stage');
    if (st === 'network' || st === 'district') {
      setStageView(st);
    }
  }, [queryParams, isNetworkAdmin]);

  // Filters
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [categoryCardSearch, setCategoryCardSearch] = useState('');
  const initialNetworkParam = (queryParams.get('network') || '').trim();
  const [networkFilter, setNetworkFilter] = useState(() =>
    isNetworkAdmin && user?.network ? user.network : initialNetworkParam || 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    if (isNetworkAdmin && user?.network && stageView === 'network') {
      setNetworkFilter(user.network);
      return;
    }
    const net = (queryParams.get('network') || '').trim();
    if (net && stageView === 'network') {
      setNetworkFilter(net);
    }
  }, [isNetworkAdmin, user, stageView, queryParams]);

  // Modals
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [adminGroupSearch, setAdminGroupSearch] = useState('');
  const [adminCompSearch, setAdminCompSearch] = useState('');
  const [adminForm, setAdminForm] = useState({
    judges: [createEmptyJudgeRow()],
    group: COMPETITION_GROUPS[0] || '',
    competitionId: '',
    stage: 'network',
    network: '',
    expertise: '',
    status: 'approved',
    rejectReason: '',
  });

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applyGroupSearch, setApplyGroupSearch] = useState('');
  const [applyCompSearch, setApplyCompSearch] = useState('');
  const [applyForm, setApplyForm] = useState({
    stage: 'network',
    network: '',
    judges: [createEmptyJudgeRow()],
    group: COMPETITION_GROUPS[0] || '',
    competitionId: '',
    expertise: '',
  });

  // Permissions helpers
  const canManageStage = (st) => {
    if (st === 'district') return isDistrictOrSuper;
    return isDistrictOrSuper || isNetworkAdmin;
  };

  const canManageRecord = (com) => {
    const st = com.stage || 'district';
    if (st === 'district') return isDistrictOrSuper;
    if (isDistrictOrSuper) return true;
    if (isNetworkAdmin && user?.network) {
      return com.network === user.network;
    }
    return false;
  };

  const isNetworkRegOpen = systemLocks?.allowNetworkCommitteeReg !== false;
  const isDistrictRegOpen = systemLocks?.allowDistrictCommitteeReg !== false;
  const isActiveStageOpenForApply =
    stageView === 'district' ? isDistrictRegOpen : isNetworkRegOpen;
  const canManageActiveStage = canManageStage(stageView);

  // Auto-open Apply Modal when navigated with ?apply=1
  useEffect(() => {
    if (queryParams.get('apply') === '1') {
      const targetStage =
        initialStageParam === 'district' || initialStageParam === 'network'
          ? initialStageParam
          : isNetworkRegOpen
          ? 'network'
          : 'district';
      openApplyModal(targetStage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryParams]);

  // Helper: normalize records for display (legacy records default to district + approved)
  const normalizedCommittees = useMemo(
    () =>
      (committees || []).map((c) => ({
        ...c,
        stage: c.stage === 'network' ? 'network' : 'district',
        status: c.status || 'approved',
      })),
    [committees]
  );

  // Stage counts across tabs
  const networkStageCount = useMemo(
    () =>
      normalizedCommittees.filter(
        (c) =>
          c.stage === 'network' &&
          (!isNetworkAdmin || !user?.network || c.network === user.network)
      ).length,
    [normalizedCommittees, isNetworkAdmin, user]
  );
  const networkPendingBadge = useMemo(
    () =>
      normalizedCommittees.filter(
        (c) =>
          c.stage === 'network' &&
          c.status === 'pending' &&
          (!isNetworkAdmin || !user?.network || c.network === user.network)
      ).length,
    [normalizedCommittees, isNetworkAdmin, user]
  );
  const districtStageCount = useMemo(
    () => normalizedCommittees.filter((c) => c.stage === 'district').length,
    [normalizedCommittees]
  );
  const districtPendingBadge = useMemo(
    () =>
      normalizedCommittees.filter(
        (c) => c.stage === 'district' && c.status === 'pending'
      ).length,
    [normalizedCommittees]
  );

  // Records scoped to active stage (+ Network Admin network scope)
  const stageRecords = useMemo(() => {
    return normalizedCommittees.filter((c) => {
      if (c.stage !== stageView) return false;
      if (stageView === 'network' && isNetworkAdmin && user?.network) {
        return c.network === user.network;
      }
      return true;
    });
  }, [normalizedCommittees, stageView, isNetworkAdmin, user]);

  const categoryCardStats = useMemo(() => {
    const scopedForCards = stageRecords.filter(
      (c) => stageView !== 'network' || networkFilter === 'ALL' || c.network === networkFilter
    );
    const allGroupNames = [
      ...COMPETITION_GROUPS,
      ...Array.from(new Set(scopedForCards.map((c) => c.group).filter(Boolean))).filter(
        (g) => !COMPETITION_GROUPS.includes(g)
      ),
    ];
    return allGroupNames.map((group) => {
      const compCount = (enabledCompetitions || []).filter((c) => c.group === group).length;
      const matching = scopedForCards.filter((c) => c.group === group);
      return {
        group,
        compCount,
        total: matching.length,
        approved: matching.filter((c) => c.status === 'approved').length,
        pending: matching.filter((c) => c.status === 'pending').length,
      };
    });
  }, [stageRecords, stageView, networkFilter, enabledCompetitions]);

  const visibleCategoryCards = useMemo(() => {
    const q = categoryCardSearch.trim().toLowerCase();
    if (!q) return categoryCardStats;
    return categoryCardStats.filter((item) => item.group.toLowerCase().includes(q));
  }, [categoryCardStats, categoryCardSearch]);

  const stageStats = useMemo(() => {
    return {
      total: stageRecords.length,
      approved: stageRecords.filter((c) => c.status === 'approved').length,
      pending: stageRecords.filter((c) => c.status === 'pending').length,
      rejected: stageRecords.filter((c) => c.status === 'rejected').length,
    };
  }, [stageRecords]);

  const filteredCommittees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stageRecords
      .filter((com) => {
        const matchGroup = groupFilter === 'ALL' || com.group === groupFilter;
        const matchNet =
          stageView !== 'network' ||
          networkFilter === 'ALL' ||
          com.network === networkFilter;
        const matchStatus =
          statusFilter === 'ALL' || com.status === statusFilter;
        const matchSearch =
          !q ||
          (com.name || '').toLowerCase().includes(q) ||
          (com.position || '').toLowerCase().includes(q) ||
          (com.group || '').toLowerCase().includes(q) ||
          (com.competitionName || '').toLowerCase().includes(q) ||
          (com.workplace || '').toLowerCase().includes(q) ||
          (com.network || '').toLowerCase().includes(q) ||
          (com.phone || '').toLowerCase().includes(q);
        return matchGroup && matchNet && matchStatus && matchSearch;
      })
      .sort((a, b) => {
        const order = { pending: 0, approved: 1, rejected: 2 };
        return (order[a.status] ?? 1) - (order[b.status] ?? 1);
      });
  }, [stageRecords, search, groupFilter, networkFilter, statusFilter, stageView]);

  const pendingInFiltered = useMemo(
    () =>
      filteredCommittees.filter(
        (c) => c.status === 'pending' && canManageRecord(c)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredCommittees, isDistrictOrSuper, isNetworkAdmin, user]
  );

  // Competitions filtered by group for the two modals
  const applyGroupCompetitions = useMemo(
    () =>
      (enabledCompetitions || []).filter((c) => c.group === applyForm.group),
    [enabledCompetitions, applyForm.group]
  );
  const adminGroupCompetitions = useMemo(
    () =>
      (enabledCompetitions || []).filter((c) => c.group === adminForm.group),
    [enabledCompetitions, adminForm.group]
  );

  const effectiveAdminStage = isNetworkAdmin ? 'network' : adminForm.stage;
  const effectiveAdminNetwork =
    effectiveAdminStage === 'network'
      ? isNetworkAdmin && user?.network
        ? user.network
        : adminForm.network
      : '';
  const adminScopedSchools = useMemo(() => {
    const list = schools || [];
    if (effectiveAdminStage !== 'network' || !effectiveAdminNetwork) return list;
    const netKey = effectiveAdminNetwork.trim();
    return list.filter((s) => (s.network || '').trim() === netKey);
  }, [schools, effectiveAdminStage, effectiveAdminNetwork]);

  const effectiveApplyNetwork =
    applyForm.stage === 'network' ? user?.network || applyForm.network : '';
  const applyScopedSchools = useMemo(() => {
    const list = schools || [];
    if (applyForm.stage !== 'network' || !effectiveApplyNetwork) return list;
    const netKey = effectiveApplyNetwork.trim();
    return list.filter((s) => (s.network || '').trim() === netKey);
  }, [schools, applyForm.stage, effectiveApplyNetwork]);

  const openApplyModal = (preferredStage = stageView, preferredGroup = null) => {
    const queryNet = !isNetworkAdmin ? (queryParams.get('network') || '').trim() : '';
    const lockedNet = user?.network || queryNet || (networkFilter !== 'ALL' ? networkFilter : '') || networkGroups[0] || '';
    const safeGroup = typeof preferredGroup === 'string' ? preferredGroup : null;
    const defaultGroup =
      safeGroup || (groupFilter !== 'ALL' ? groupFilter : COMPETITION_GROUPS[0] || '');
    setApplyGroupSearch('');
    setApplyCompSearch('');
    setApplyForm({
      stage: preferredStage,
      network: preferredStage === 'network' ? lockedNet : '',
      judges: [createEmptyJudgeRow(user?.schoolName || '')],
      group: defaultGroup,
      competitionId: '',
      expertise: '',
    });
    setIsApplyModalOpen(true);
  };

  const handleOpenAddAdmin = (preferredGroup = null) => {
    const defaultNet =
      stageView === 'network'
        ? user?.network ||
          (networkFilter !== 'ALL' ? networkFilter : networkGroups[0] || '')
        : '';
    const safeGroup = typeof preferredGroup === 'string' ? preferredGroup : null;
    setEditingId(null);
    setAdminGroupSearch('');
    setAdminCompSearch('');
    setAdminForm({
      judges: [createEmptyJudgeRow()],
      group: safeGroup || (groupFilter !== 'ALL' ? groupFilter : COMPETITION_GROUPS[0] || ''),
      competitionId: '',
      stage: isNetworkAdmin ? 'network' : stageView,
      network: defaultNet,
      expertise: '',
      status: 'approved',
      rejectReason: '',
    });
    setIsAdminModalOpen(true);
  };

  const handleOpenEditAdmin = (com) => {
    setEditingId(com.id);
    setAdminGroupSearch('');
    setAdminCompSearch('');
    setAdminForm({
      judges: [
        {
          name: com.name || '',
          position: com.position || 'กรรมการตัดสิน',
          workplace: com.workplace || '',
          phone: com.phone || '',
        },
      ],
      group: com.group || COMPETITION_GROUPS[0] || '',
      competitionId: com.competitionId || '',
      stage: com.stage || 'district',
      network: com.network || user?.network || networkGroups[0] || '',
      expertise: com.expertise || '',
      status: com.status || 'approved',
      rejectReason: com.rejectReason || '',
    });
    setIsAdminModalOpen(true);
  };

  const updateFormJudge = (setter, idx, field, value) => {
    setter((prev) => ({
      ...prev,
      judges: (prev.judges || []).map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  };

  const addFormJudgeRow = (setter, defaultWorkplace = '') => {
    setter((prev) => {
      const curr = prev.judges || [];
      if (curr.length >= MAX_JUDGES_PER_SUBMIT) return prev;
      return {
        ...prev,
        judges: [...curr, createEmptyJudgeRow(defaultWorkplace)],
      };
    });
  };

  const removeFormJudgeRow = (setter, idx) => {
    setter((prev) => {
      const curr = prev.judges || [];
      if (curr.length <= 1) return prev;
      return { ...prev, judges: curr.filter((_, i) => i !== idx) };
    });
  };

  const handleSubmitApply = async (e) => {
    e.preventDefault();
    const targetStage = applyForm.stage;
    const isTargetOpen =
      targetStage === 'district' ? isDistrictRegOpen : isNetworkRegOpen;
    if (!isTargetOpen && !canManageStage(targetStage)) {
      addToast(
        `ระบบรับสมัครกรรมการระดับ${
          targetStage === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'
        }ปิดชั่วคราวแล้ว`,
        'error'
      );
      return;
    }

    const cleanedJudges = (applyForm.judges || []).slice(0, MAX_JUDGES_PER_SUBMIT).map((j) => ({
      name: (j.name || '').trim(),
      position: j.position || 'กรรมการตัดสิน',
      workplace: (j.workplace || '').trim(),
      phone: (j.phone || '').trim(),
    }));
    if (cleanedJudges.length === 0 || cleanedJudges.some((j) => !j.name || !j.workplace || !j.phone)) {
      addToast('กรุณากรอกชื่อ-นามสกุล โรงเรียน/หน่วยงาน และเบอร์โทรศัพท์ให้ครบถ้วนทุกคน', 'warning');
      return;
    }

    const netVal =
      targetStage === 'network'
        ? user?.network || applyForm.network
        : '';
    if (targetStage === 'network' && !netVal) {
      addToast('กรุณาเลือกศูนย์เครือข่ายที่ต้องการสมัครเป็นกรรมการ', 'warning');
      return;
    }

    const batchNames = new Set();
    for (const j of cleanedJudges) {
      const lower = j.name.toLowerCase();
      if (batchNames.has(lower)) {
        addToast(`พบชื่อซ้ำกันในแบบฟอร์ม: "${j.name}"`, 'warning');
        return;
      }
      batchNames.add(lower);

      const dup = normalizedCommittees.find(
        (c) =>
          c.status !== 'rejected' &&
          c.stage === targetStage &&
          c.group === applyForm.group &&
          (c.competitionId || '') === (applyForm.competitionId || '') &&
          (c.name || '').trim().toLowerCase() === lower
      );
      if (dup) {
        addToast(`พบรายชื่อ "${j.name}" สมัครซ้ำในระดับและกลุ่มรายการแข่งขันเดียวกันแล้ว`, 'error');
        return;
      }
    }

    const chosenComp = (enabledCompetitions || []).find(
      (c) => c.id === applyForm.competitionId
    );
    const nowIso = new Date().toISOString();

    setIsSubmitting(true);
    try {
      for (const j of cleanedJudges) {
        await addCommittee({
          name: j.name,
          workplace: j.workplace,
          phone: j.phone,
          position: j.position,
          group: applyForm.group,
          competitionId: chosenComp?.id || '',
          competitionName: chosenComp ? `${chosenComp.name} (${chosenComp.level})` : '',
          stage: targetStage,
          network: netVal,
          expertise: applyForm.expertise.trim(),
          roleType: 'judge',
          status: 'pending',
          source: 'self_register',
          submittedBy: user?.email || user?.displayName || j.name,
          submittedAt: nowIso,
        });
      }
      setStageView(targetStage);
      setIsApplyModalOpen(false);
      addToast(
        `ส่งใบสมัครกรรมการระดับ${
          targetStage === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'
        } จำนวน ${cleanedJudges.length} ท่าน เรียบร้อยแล้ว รอแอดมินตรวจสอบและอนุมัติ`,
        'success'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการส่งใบสมัคร', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAdmin = async (e) => {
    e.preventDefault();
    const cleanedJudges = (adminForm.judges || [])
      .slice(0, editingId ? 1 : MAX_JUDGES_PER_SUBMIT)
      .map((j) => ({
        name: (j.name || '').trim(),
        position: j.position || 'กรรมการตัดสิน',
        workplace: (j.workplace || '').trim(),
        phone: (j.phone || '').trim(),
      }));

    if (cleanedJudges.length === 0 || cleanedJudges.some((j) => !j.name)) {
      addToast('กรุณาระบุชื่อ-นามสกุลกรรมการให้ครบถ้วนทุกคน', 'warning');
      return;
    }

    const targetStage = isNetworkAdmin ? 'network' : adminForm.stage;
    const netVal =
      targetStage === 'network'
        ? isNetworkAdmin && user?.network
          ? user.network
          : adminForm.network
        : '';
    if (targetStage === 'network' && !netVal) {
      addToast('กรุณาเลือกศูนย์เครือข่าย', 'warning');
      return;
    }

    if (!editingId) {
      const batchNames = new Set();
      for (const j of cleanedJudges) {
        const lower = j.name.toLowerCase();
        if (batchNames.has(lower)) {
          addToast(`พบชื่อซ้ำกันในแบบฟอร์ม: "${j.name}"`, 'warning');
          return;
        }
        batchNames.add(lower);

        const dup = normalizedCommittees.find(
          (c) =>
            c.status !== 'rejected' &&
            c.stage === targetStage &&
            c.group === adminForm.group &&
            (c.competitionId || '') === (adminForm.competitionId || '') &&
            (c.name || '').trim().toLowerCase() === lower
        );
        if (dup) {
          addToast(`พบรายชื่อ "${j.name}" ซ้ำในระดับและกลุ่มรายการแข่งขันเดียวกันแล้ว`, 'error');
          return;
        }
      }
    }

    const chosenComp = (enabledCompetitions || []).find(
      (c) => c.id === adminForm.competitionId
    );
    const nowIso = new Date().toISOString();
    const reviewerName = user?.displayName || user?.email || 'แอดมิน';

    setIsSubmitting(true);
    try {
      const sharedMeta = {
        group: adminForm.group,
        competitionId: chosenComp?.id || '',
        competitionName: chosenComp ? `${chosenComp.name} (${chosenComp.level})` : '',
        stage: targetStage,
        network: netVal,
        expertise: adminForm.expertise.trim(),
        roleType: 'judge',
        status: adminForm.status || 'approved',
        rejectReason: adminForm.status === 'rejected' ? adminForm.rejectReason.trim() : '',
        ...(adminForm.status === 'approved'
          ? { approvedAt: nowIso, approvedBy: reviewerName }
          : {}),
      };

      if (editingId) {
        const row = cleanedJudges[0];
        await updateCommittee(editingId, {
          ...sharedMeta,
          name: row.name,
          position: row.position,
          workplace: row.workplace,
          phone: row.phone,
        });
        addToast('แก้ไขและอัปเดตข้อมูลกรรมการเรียบร้อยแล้ว', 'success');
      } else {
        for (const row of cleanedJudges) {
          await addCommittee({
            ...sharedMeta,
            name: row.name,
            position: row.position,
            workplace: row.workplace,
            phone: row.phone,
            source: 'admin_added',
            submittedBy: reviewerName,
            submittedAt: nowIso,
          });
        }
        addToast(`เพิ่มรายชื่อกรรมการ ${cleanedJudges.length} ท่าน เรียบร้อยแล้ว`, 'success');
      }
      setStageView(targetStage);
      setIsAdminModalOpen(false);
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async (com) => {
    if (!canManageRecord(com)) return;
    try {
      await updateCommittee(com.id, {
        status: 'approved',
        rejectReason: '',
        approvedAt: new Date().toISOString(),
        approvedBy: user?.displayName || user?.email || 'แอดมิน',
      });
      addToast(`อนุมัติกรรมการ "${com.name}" เรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการอนุมัติ', 'error');
    }
  };

  const handleReject = async (com) => {
    if (!canManageRecord(com)) return;
    const reason = await promptDialog({
      title: `ระบุเหตุผลที่ไม่อนุมัติ "${com.name}"`,
      message: 'กรุณาระบุเหตุผลประกอบการพิจารณา (เว้นว่างได้):',
      placeholder: 'เช่น รายการนี้มีจำนวนกรรมการครบตามเกณฑ์แล้ว...',
      defaultValue: com.rejectReason || '',
      confirmText: 'บันทึกไม่อนุมัติ',
      variant: 'danger',
    });
    if (reason === null) return;
    try {
      await updateCommittee(com.id, {
        status: 'rejected',
        rejectReason: reason.trim(),
        reviewedAt: new Date().toISOString(),
        reviewedBy: user?.displayName || user?.email || 'แอดมิน',
      });
      addToast(`ปรับสถานะ "${com.name}" เป็นไม่อนุมัติแล้ว`, 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกสถานะ', 'error');
    }
  };

  const handleResetPending = async (com) => {
    if (!canManageRecord(com)) return;
    try {
      await updateCommittee(com.id, {
        status: 'pending',
        approvedAt: null,
        approvedBy: '',
      });
      addToast(`ส่ง "${com.name}" กลับไปรอตรวจสอบใหม่แล้ว`, 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
    }
  };

  const handleBulkApprove = async () => {
    if (!canManageActiveStage || pendingInFiltered.length === 0) return;
    const ok = await confirmDialog({
      title: 'อนุมัติกรรมการทั้งหมด',
      message: `ต้องการอนุมัติผู้สมัครกรรมการทั้งหมด ${pendingInFiltered.length} รายการที่แสดงอยู่ใช่หรือไม่?`,
      confirmText: `อนุมัติทั้งหมด (${pendingInFiltered.length})`,
      variant: 'primary',
    });
    if (!ok) {
      return;
    }
    const nowIso = new Date().toISOString();
    const reviewer = user?.displayName || user?.email || 'แอดมิน';
    try {
      await Promise.all(
        pendingInFiltered.map((c) =>
          updateCommittee(c.id, {
            status: 'approved',
            rejectReason: '',
            approvedAt: nowIso,
            approvedBy: reviewer,
          })
        )
      );
      addToast(`อนุมัติกรรมการจำนวน ${pendingInFiltered.length} ท่านเรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการอนุมัติทั้งหมด', 'error');
    }
  };

  const handleDelete = async (com) => {
    if (!canManageRecord(com)) return;
    const ok = await confirmDialog({
      title: 'ลบรายชื่อกรรมการ',
      message: `ต้องการลบรายชื่อ "${com.name}" ออกจากระบบกรรมการ?`,
      confirmText: 'ลบรายชื่อ',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCommittee(com.id);
      addToast('ลบรายชื่อกรรมการเรียบร้อยแล้ว', 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการลบรายการ', 'error');
    }
  };

  const handleToggleStageRecruitment = async () => {
    if (!canManageActiveStage) return;
    const lockKey =
      stageView === 'district'
        ? 'allowDistrictCommitteeReg'
        : 'allowNetworkCommitteeReg';
    const nextVal = !isActiveStageOpenForApply;
    try {
      await toggleSystemLock(lockKey, nextVal);
      addToast(
        nextVal
          ? `เปิดรับสมัครกรรมการระดับ${stageView === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'}แล้ว`
          : `ปิดรับสมัครกรรมการระดับ${stageView === 'district' ? 'เขตพื้นที่' : 'เครือข่าย'}ไว้ชั่วคราวแล้ว`,
        nextVal ? 'success' : 'info'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการสลับสถานะรับสมัคร', 'error');
    }
  };

  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
            <Users className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-sm font-bold uppercase tracking-wider mb-0.5 flex-wrap">
              <span>Judge Recruitment &amp; Approval</span>
              {canManageActiveStage && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-bold border border-blue-200">
                  {stageView === 'network'
                    ? 'สิทธิ์แอดมินเครือข่าย/เขต: เพิ่ม·แก้ไข·ตรวจสอบ·อนุมัติได้'
                    : 'สิทธิ์แอดมินเขต/สูงสุด: เพิ่ม·แก้ไข·ตรวจสอบ·อนุมัติได้'}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              รับสมัคร &amp; จัดการกรรมการตัดสิน
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              สมัครเป็นกรรมการตัดสินและตรวจสอบรายชื่อแยกตามระดับศูนย์เครือข่าย และระดับเขตพื้นที่การศึกษา
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            disabled={!isActiveStageOpenForApply && !canManageActiveStage}
            onClick={() => openApplyModal(stageView)}
            className={`px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center gap-2 transition-all ${
              !isActiveStageOpenForApply && !canManageActiveStage
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                : stageView === 'network'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white cursor-pointer'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white cursor-pointer'
            }`}
          >
            {isActiveStageOpenForApply ? (
              <UserPlus className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            <span>
              {isActiveStageOpenForApply
                ? 'สมัครเป็นกรรมการตัดสิน'
                : 'ปิดรับสมัครกรรมการชั่วคราว'}
            </span>
          </button>

          {canManageActiveStage && (
            <>
              <button
                type="button"
                onClick={handleOpenAddAdmin}
                className="px-4 py-2.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs sm:text-sm font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่ม/แต่งตั้งกรรมการ</span>
              </button>

              <button
                type="button"
                onClick={handleToggleStageRecruitment}
                className={`px-3.5 py-2.5 rounded-full font-bold text-xs font-prompt border flex items-center gap-1.5 cursor-pointer transition-all ${
                  isActiveStageOpenForApply
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                }`}
                title="เปิด–ปิดรับสมัครกรรมการในระดับนี้"
              >
                {isActiveStageOpenForApply ? (
                  <Unlock className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>
                  {isActiveStageOpenForApply
                    ? 'เปิดรับสมัครอยู่ • กดปิด'
                    : 'ปิดรับสมัคร • กดเปิด'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>พิมพ์รายชื่อ</span>
          </button>
        </div>
      </div>

      {/* Prominent 2-Stage Switcher Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex flex-wrap items-center gap-2 bg-white/90 p-1.5 rounded-3xl border border-slate-200/80 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setStageView('network');
              setStatusFilter('ALL');
            }}
            className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-2 transition-all cursor-pointer ${
              stageView === 'network'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>ระดับศูนย์เครือข่าย ({networkStageCount})</span>
            {networkPendingBadge > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-300 text-amber-950">
                รอตรวจ {networkPendingBadge}
              </span>
            )}
          </button>

          {!isNetworkAdmin && (
            <button
              type="button"
              onClick={() => {
                setStageView('district');
                setStatusFilter('ALL');
              }}
              className={`px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-2 transition-all cursor-pointer ${
                stageView === 'district'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>ระดับเขตพื้นที่การศึกษา ({districtStageCount})</span>
              {districtPendingBadge > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-300 text-amber-950">
                  รอตรวจ {districtPendingBadge}
                </span>
              )}
            </button>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt border self-start sm:self-auto ${
            isActiveStageOpenForApply
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {isActiveStageOpenForApply ? (
            <Sparkles className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          <span>
            {isActiveStageOpenForApply
              ? `กำลังเปิดรับสมัครกรรมการระดับ${
                  stageView === 'district' ? 'เขตพื้นที่' : 'ศูนย์เครือข่าย'
                }`
              : `ปิดรับสมัครกรรมการระดับ${
                  stageView === 'district' ? 'เขตพื้นที่' : 'ศูนย์เครือข่าย'
                }ชั่วคราว`}
          </span>
        </span>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-white border-blue-300 ring-2 ring-blue-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-blue-200'
          }`}
        >
          <p className="text-xs font-bold text-slate-500 font-prompt">ผู้สมัคร &amp; กรรมการทั้งหมด</p>
          <p className="text-2xl font-extrabold font-prompt text-slate-900 mt-1">
            {stageStats.total} <span className="text-xs font-normal text-slate-500">ท่าน</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('approved')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'approved'
              ? 'bg-emerald-50/90 border-emerald-300 ring-2 ring-emerald-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-emerald-200'
          }`}
        >
          <p className="text-xs font-bold text-emerald-700 font-prompt">อนุมัติแล้ว</p>
          <p className="text-2xl font-extrabold font-prompt text-emerald-700 mt-1">
            {stageStats.approved} <span className="text-xs font-normal text-emerald-600">ท่าน</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'pending'
              ? 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-amber-200'
          }`}
        >
          <p className="text-xs font-bold text-amber-700 font-prompt">รอตรวจสอบ / อนุมัติ</p>
          <p className="text-2xl font-extrabold font-prompt text-amber-700 mt-1">
            {stageStats.pending} <span className="text-xs font-normal text-amber-600">ท่าน</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('rejected')}
          className={`p-4 rounded-3xl border text-left transition-all cursor-pointer ${
            statusFilter === 'rejected'
              ? 'bg-rose-50/90 border-rose-300 ring-2 ring-rose-100 shadow-sm'
              : 'bg-white/90 border-slate-200/80 hover:border-rose-200'
          }`}
        >
          <p className="text-xs font-bold text-rose-700 font-prompt">ไม่อนุมัติ</p>
          <p className="text-2xl font-extrabold font-prompt text-rose-700 mt-1">
            {stageStats.rejected} <span className="text-xs font-normal text-rose-600">ท่าน</span>
          </p>
        </button>
      </div>

      {/* Category Cards + Filter */}
      <div className="glass-panel p-4 sm:p-5 rounded-3xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Layers className="w-4 h-4 text-blue-600 shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold font-prompt text-slate-800">
              หมวดหมู่การแข่งขัน ({categoryCardStats.length} หมวด)
            </h2>
            {groupFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setGroupFilter('ALL')}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold font-prompt cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ดูทุกหมวด</span>
              </button>
            )}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={categoryCardSearch}
              onChange={(e) => setCategoryCardSearch(e.target.value)}
              placeholder="กรองการ์ดหมวดหมู่..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs focus:outline-none focus:border-blue-500 font-sarabun"
            />
            {categoryCardSearch && (
              <button
                type="button"
                onClick={() => setCategoryCardSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="ล้างคำค้นหาหมวดหมู่"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {visibleCategoryCards.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-4 font-sarabun">
            ไม่พบหมวดหมู่ที่ตรงกับคำค้นหา
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {visibleCategoryCards.map((card) => {
              const meta = getCategoryMeta(card.group);
              const style = getCategoryCardStyle(card.group);
              const CatIcon = meta.icon || Award;
              const isSelected = groupFilter === card.group;

              return (
                <div
                  key={card.group}
                  onClick={() => setGroupFilter(isSelected ? 'ALL' : card.group)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setGroupFilter(isSelected ? 'ALL' : card.group);
                    }
                  }}
                  className={`group rounded-2xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-blue-50/90 border-blue-400 ring-2 ring-blue-100 shadow-xs'
                      : 'bg-white/95 border-slate-200/90 hover:border-blue-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl bg-gradient-to-br ${style.circleGrad} text-white flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      <CatIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold font-prompt text-slate-800 line-clamp-1">
                        {card.group}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap text-[10.5px] font-sarabun text-slate-500 mt-0.5">
                        <span>{card.compCount} รายการ</span>
                        <span>•</span>
                        <span className="text-emerald-700 font-semibold">
                          กรรมการ {card.approved}
                        </span>
                        {card.pending > 0 && (
                          <span className="text-amber-700 font-semibold">
                            (รอ {card.pending})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canManageActiveStage ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenAddAdmin(card.group);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold font-prompt shrink-0 cursor-pointer shadow-xs"
                      title={`แต่งตั้งกรรมการหมวด ${card.group}`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>แต่งตั้ง</span>
                    </button>
                  ) : isActiveStageOpenForApply ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openApplyModal(stageView, card.group);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold font-prompt shrink-0 cursor-pointer shadow-xs"
                      title={`สมัครกรรมการหมวด ${card.group}`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>สมัคร</span>
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Unified Search, Network, Group & Status Filter Toolbar */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 space-y-3 no-print">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อกรรมการ, ตำแหน่ง, รายการแข่งขัน, โรงเรียน/หน่วยงาน, เบอร์โทร..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs sm:text-sm focus:outline-none focus:border-blue-500 font-sarabun"
            />
          </div>

          {stageView === 'network' && (
            isNetworkAdmin && user?.network ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-sarabun shrink-0">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>เครือข่าย: {user.network}</span>
              </div>
            ) : (
              <div className="relative sm:w-56">
                <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  value={networkFilter}
                  onChange={(e) => setNetworkFilter(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 cursor-pointer font-sarabun"
                >
                  <option value="ALL">-- ทุกศูนย์เครือข่าย --</option>
                  {networkGroups.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            )
          )}

          <div className="relative sm:w-60">
            <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs sm:text-sm focus:outline-none focus:border-blue-500 cursor-pointer font-sarabun"
            >
              <option value="ALL">-- ทุกกลุ่มสาระ/หมวดหมู่ --</option>
              {COMPETITION_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `ทั้งหมด (${stageStats.total})` },
              { id: 'approved', label: `อนุมัติแล้ว (${stageStats.approved})` },
              { id: 'pending', label: `รอตรวจสอบ (${stageStats.pending})` },
              { id: 'rejected', label: `ไม่อนุมัติ (${stageStats.rejected})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                  statusFilter === pill.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}

            {(search || groupFilter !== 'ALL' || statusFilter !== 'ALL' || (!isNetworkAdmin && networkFilter !== 'ALL')) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setGroupFilter('ALL');
                  setStatusFilter('ALL');
                  if (!isNetworkAdmin) setNetworkFilter('ALL');
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>

          {canManageActiveStage && pendingInFiltered.length > 0 && (
            <button
              type="button"
              onClick={handleBulkApprove}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt shadow-sm transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>อนุมัติทั้งหมดที่กรอง ({pendingInFiltered.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCommittees.length > 0 ? (
          filteredCommittees.map((com) => {
            const catMeta = getCategoryMeta(com.group);
            const catStyle = getCategoryCardStyle(com.group);
            const CatIcon = catMeta.icon || Award;
            const statusCfg = STATUS_BADGE_MAP[com.status] || STATUS_BADGE_MAP.approved;
            const StatusIcon = statusCfg.icon;
            const canEditThis = canManageRecord(com);

            return (
              <div
                key={com.id}
                className={`glass-panel p-5 sm:p-6 rounded-3xl bg-white/95 border flex flex-col justify-between space-y-3.5 hover:shadow-md hover:-translate-y-0.5 transition-all relative group ${
                  com.status === 'pending'
                    ? 'border-amber-300/90 ring-2 ring-amber-100/70'
                    : com.status === 'rejected'
                    ? 'border-rose-200/80 opacity-80'
                    : 'border-slate-200/90 hover:border-blue-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges Row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border font-prompt ${statusCfg.cls}`}
                    >
                      <StatusIcon className="w-3 h-3 shrink-0" />
                      <span>{statusCfg.label}</span>
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border font-prompt ${
                          com.source === 'self_register'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {com.source === 'self_register' ? 'สมัครออนไลน์' : 'แต่งตั้งโดยแอดมิน'}
                      </span>
                      {com.stage === 'network' && com.network && (
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-prompt max-w-[140px] truncate">
                          {com.network}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Identity Header */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full bg-gradient-to-br ${catStyle.circleGrad} text-white flex items-center justify-center shrink-0 shadow-sm ${catStyle.iconShadow} group-hover:scale-105 transition-transform`}
                    >
                      <CatIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 inline-block">
                        {com.position}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 font-prompt truncate mt-0.5">
                        {com.name}
                      </h3>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="text-xs sm:text-sm text-slate-600 space-y-1.5 font-sarabun pt-2.5 border-t border-slate-100">
                    <div className="flex items-start gap-2">
                      <Award className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>กลุ่มสาระ: {com.group}</span>
                    </div>
                    {com.competitionName && (
                      <div className="flex items-start gap-2">
                        <Trophy className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">รายการเฉพาะ: {com.competitionName}</span>
                      </div>
                    )}
                    {com.workplace && (
                      <div className="flex items-start gap-2">
                        <Briefcase className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>สังกัด: {com.workplace}</span>
                      </div>
                    )}
                    {com.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="font-sarabun tabular-nums">โทร: {com.phone}</span>
                      </div>
                    )}
                    {com.expertise && (
                      <div className="flex items-start gap-2">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-slate-500 line-clamp-2">{com.expertise}</span>
                      </div>
                    )}
                    {com.status === 'rejected' && com.rejectReason && (
                      <div className="mt-1 p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                        เหตุผลที่ไม่อนุมัติ: {com.rejectReason}
                      </div>
                    )}
                    {com.status === 'approved' && com.approvedBy && (
                      <p className="text-[11px] text-emerald-700/80 pt-0.5">
                        อนุมัติโดย: {com.approvedBy}
                      </p>
                    )}
                  </div>
                </div>

                {/* Admin Review & Edit Actions */}
                {canEditThis && (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5 no-print">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {com.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApprove(com)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer shadow-xs transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>อนุมัติ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(com)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>ไม่อนุมัติ</span>
                          </button>
                        </>
                      )}

                      {com.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleResetPending(com)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold font-prompt cursor-pointer transition-colors"
                          title="ส่งกลับไปสถานะรอตรวจสอบ"
                        >
                          <Clock className="w-3 h-3" />
                          <span>รอตรวจ</span>
                        </button>
                      )}

                      {com.status === 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleApprove(com)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer shadow-xs transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>อนุมัติอีกครั้ง</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditAdmin(com)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 text-xs font-bold cursor-pointer transition-colors"
                        title="ตรวจสอบ / แก้ไขข้อมูล"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>แก้ไข</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(com)}
                        className="p-1.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 cursor-pointer transition-colors"
                        title="ลบ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="col-span-full text-center py-14 glass-panel rounded-3xl border border-slate-200/80 space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="font-prompt font-bold text-slate-500">
              ยังไม่มีรายชื่อหรือใบสมัครกรรมการตัดสินในเงื่อนไขนี้
            </p>
            {isActiveStageOpenForApply && (
              <button
                type="button"
                onClick={() => openApplyModal(stageView)}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>สมัครเป็นกรรมการตัดสิน</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* MODAL 1: สมัครเป็นกรรมการตัดสิน (SELF REGISTRATION)         */}
      {/* ========================================================= */}
      {isApplyModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !isSubmitting && setIsApplyModalOpen(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-100 max-w-2xl w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 font-prompt">
                    สมัครเป็นกรรมการตัดสิน
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun">
                    เลือกหมวดหมู่และเพิ่มรายชื่อได้สูงสุด {MAX_JUDGES_PER_SUBMIT} ท่านต่อครั้ง
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsApplyModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitApply} className="space-y-3.5 text-sm font-sarabun max-h-[72vh] overflow-y-auto pr-1">
              {/* Stage Picker */}
              <div>
                <label className="text-slate-800 block mb-1.5 font-bold text-xs font-prompt">
                  ระดับการแข่งขันที่สมัคร *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      id: 'network',
                      label: 'ระดับศูนย์เครือข่าย',
                      open: isNetworkRegOpen || canManageStage('network'),
                      icon: Building2,
                    },
                    {
                      id: 'district',
                      label: 'ระดับเขตพื้นที่การศึกษา',
                      open: isDistrictRegOpen || canManageStage('district'),
                      icon: Trophy,
                    },
                  ].map((st) => {
                    const StIcon = st.icon;
                    const active = applyForm.stage === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!st.open}
                        onClick={() =>
                          setApplyForm((p) => ({
                            ...p,
                            stage: st.id,
                            network:
                              st.id === 'network'
                                ? user?.network || p.network || networkGroups[0] || ''
                                : '',
                          }))
                        }
                        className={`p-2.5 rounded-2xl border text-xs font-bold font-prompt flex items-center justify-center gap-1.5 transition-all ${
                          !st.open
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                            : active
                            ? st.id === 'network'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-400 ring-2 ring-emerald-100 cursor-pointer'
                              : 'bg-blue-50 text-blue-700 border-blue-400 ring-2 ring-blue-100 cursor-pointer'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <StIcon className="w-4 h-4 shrink-0" />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Network selector when stage = network */}
              {applyForm.stage === 'network' && (
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ศูนย์เครือข่ายที่สังกัด / ประสงค์ปฏิบัติหน้าที่ *
                  </label>
                  {user?.network ? (
                    <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{user.network}</span>
                    </div>
                  ) : (
                    <select
                      required
                      value={applyForm.network}
                      onChange={(e) =>
                        setApplyForm((p) => ({ ...p, network: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="">-- เลือกศูนย์เครือข่าย --</option>
                      {networkGroups.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <CategoryAndCompPicker
                group={applyForm.group}
                onSelectGroup={(g) =>
                  setApplyForm((p) => ({ ...p, group: g, competitionId: '' }))
                }
                groupSearch={applyGroupSearch}
                onGroupSearchChange={setApplyGroupSearch}
                competitionId={applyForm.competitionId}
                onSelectCompetition={(id) =>
                  setApplyForm((p) => ({ ...p, competitionId: id }))
                }
                compSearch={applyCompSearch}
                onCompSearchChange={setApplyCompSearch}
                groupCompetitions={applyGroupCompetitions}
                compLabel="รายการแข่งขันเฉพาะ (ถ้าประสงค์ระบุ)"
                emptyCompLabel="ไม่ระบุเฉพาะเจาะจง (ตัดสินได้ทุกรายการในหมวด)"
                allGroups={COMPETITION_GROUPS}
              />

              <JudgeRowsSection
                judges={applyForm.judges || []}
                onChangeJudge={(idx, field, val) =>
                  updateFormJudge(setApplyForm, idx, field, val)
                }
                onAddJudge={() => addFormJudgeRow(setApplyForm, user?.schoolName || '')}
                onRemoveJudge={(idx) => removeFormJudgeRow(setApplyForm, idx)}
                scopedSchools={applyScopedSchools}
                datalistId="silapa-schools-datalist"
                isNetworkStage={applyForm.stage === 'network'}
                networkName={effectiveApplyNetwork}
                requireWorkplacePhone
              />

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  ความเชี่ยวชาญ / ประสบการณ์การเป็นกรรมการ / หมายเหตุ
                </label>
                <textarea
                  rows={2}
                  value={applyForm.expertise}
                  onChange={(e) =>
                    setApplyForm((p) => ({ ...p, expertise: e.target.value }))
                  }
                  placeholder="เช่น เคยเป็นกรรมการตัดสินระดับเขต ปี 2567–2568, ครูผู้สอนวิชาเอก..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 resize-y"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsApplyModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSubmitting ? 'กำลังส่งใบสมัคร...' : `ส่งใบสมัครกรรมการ (${(applyForm.judges || []).length} ท่าน)`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: ADMIN เพิ่ม / แก้ไข / ตรวจสอบและอนุมัติ         */}
      {/* ========================================================= */}
      {isAdminModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !isSubmitting && setIsAdminModalOpen(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-4xl border border-slate-100 max-w-2xl w-full my-auto max-h-[90dvh] overflow-y-auto space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 font-prompt">
                  {editingId
                    ? 'แก้ไข & ตรวจสอบข้อมูลกรรมการตัดสิน'
                    : 'เพิ่ม / แต่งตั้งกรรมการตัดสิน'}
                </h3>
                {!editingId && (
                  <p className="text-xs text-slate-500 font-sarabun">
                    เลือกหมวดหมู่และเพิ่มรายชื่อได้สูงสุด {MAX_JUDGES_PER_SUBMIT} ท่านต่อครั้ง
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsAdminModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdmin} className="space-y-3.5 text-sm font-sarabun max-h-[72vh] overflow-y-auto pr-1">
              {/* Stage */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ระดับการแข่งขัน
                  </label>
                  <select
                    disabled={isNetworkAdmin}
                    value={isNetworkAdmin ? 'network' : adminForm.stage}
                    onChange={(e) =>
                      setAdminForm((p) => ({
                        ...p,
                        stage: e.target.value,
                        network:
                          e.target.value === 'network'
                            ? p.network || networkGroups[0] || ''
                            : '',
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
                  >
                    <option value="network">ระดับศูนย์เครือข่าย</option>
                    {!isNetworkAdmin && <option value="district">ระดับเขตพื้นที่การศึกษา</option>}
                  </select>
                </div>

                {(isNetworkAdmin || adminForm.stage === 'network') && (
                  <div>
                    <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                      ศูนย์เครือข่าย *
                    </label>
                    <select
                      disabled={isNetworkAdmin && Boolean(user?.network)}
                      value={
                        isNetworkAdmin && user?.network
                          ? user.network
                          : adminForm.network
                      }
                      onChange={(e) =>
                        setAdminForm((p) => ({ ...p, network: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
                    >
                      <option value="">-- เลือกศูนย์เครือข่าย --</option>
                      {networkGroups.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <CategoryAndCompPicker
                group={adminForm.group}
                onSelectGroup={(g) =>
                  setAdminForm((p) => ({ ...p, group: g, competitionId: '' }))
                }
                groupSearch={adminGroupSearch}
                onGroupSearchChange={setAdminGroupSearch}
                competitionId={adminForm.competitionId}
                onSelectCompetition={(id) =>
                  setAdminForm((p) => ({ ...p, competitionId: id }))
                }
                compSearch={adminCompSearch}
                onCompSearchChange={setAdminCompSearch}
                groupCompetitions={adminGroupCompetitions}
                allGroups={
                  adminForm.group && !COMPETITION_GROUPS.includes(adminForm.group)
                    ? [adminForm.group, ...COMPETITION_GROUPS]
                    : COMPETITION_GROUPS
                }
              />

              <JudgeRowsSection
                judges={adminForm.judges || []}
                onChangeJudge={(idx, field, val) =>
                  updateFormJudge(setAdminForm, idx, field, val)
                }
                onAddJudge={() => addFormJudgeRow(setAdminForm)}
                onRemoveJudge={(idx) => removeFormJudgeRow(setAdminForm, idx)}
                scopedSchools={adminScopedSchools}
                datalistId="silapa-admin-schools-datalist"
                isNetworkStage={effectiveAdminStage === 'network'}
                networkName={effectiveAdminNetwork}
                isSingleEdit={Boolean(editingId)}
              />

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                  ความเชี่ยวชาญ / หมายเหตุ
                </label>
                <input
                  type="text"
                  value={adminForm.expertise}
                  onChange={(e) =>
                    setAdminForm((p) => ({ ...p, expertise: e.target.value }))
                  }
                  placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                    ผลการตรวจสอบ / อนุมัติ
                  </label>
                  <select
                    value={adminForm.status}
                    onChange={(e) =>
                      setAdminForm((p) => ({ ...p, status: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-sm font-bold focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="approved">อนุมัติแล้ว</option>
                    <option value="pending">รอตรวจสอบ</option>
                    <option value="rejected">ไม่อนุมัติ</option>
                  </select>
                </div>

                {adminForm.status === 'rejected' && (
                  <div>
                    <label className="text-slate-800 block mb-1 font-bold text-xs font-prompt">
                      เหตุผลที่ไม่อนุมัติ
                    </label>
                    <input
                      type="text"
                      value={adminForm.rejectReason}
                      onChange={(e) =>
                        setAdminForm((p) => ({ ...p, rejectReason: e.target.value }))
                      }
                      placeholder="ระบุเหตุผล..."
                      className="w-full px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsAdminModalOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold text-sm cursor-pointer transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSubmitting
                      ? 'กำลังบันทึก...'
                      : editingId
                      ? 'บันทึกการแก้ไข'
                      : `บันทึกข้อมูล (${(adminForm.judges || []).length} ท่าน)`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Committees;
