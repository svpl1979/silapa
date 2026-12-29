import React, { useState, useEffect, useMemo } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { withInlineDriveImages } from '../firebase/storageService';
import CertCanvasEditor from '../components/CertCanvasEditor';
import CertCanvasRenderer, { printCertificateViaIframe } from '../components/CertCanvasRenderer';
import {
  CERT_ROLES,
  CERT_ROLE_MAP,
  DEFAULT_CERT_NUMBERING,
  getCertScopeKey,
  getCertTemplateKey,
  formatCertNumber,
  getDefaultElementsForRole,
  buildCompetitionCertRecipients,
  ensureCertificateFontsLoaded,
  canAdminApproveCertScope,
  filterCompetitionApprovalRecipients,
  isCommitteeCertInScope,
} from '../utils/certCanvasUtils';
import {
  Palette,
  Save,
  Lock,
  Building2,
  Building,
  Award,
  Settings,
  Users,
  Check,
  X,
  Eye,
  Printer,
  Download,
  Loader2,
  Search,
  UserPlus,
  Trash2,
  Sparkles,
  Copy,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

const BulkProgressModal = ({ current, total, currentName, done }) => {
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
                ออกเกียรติบัตรครบ {total} ฉบับเรียบร้อยแล้ว
              </p>
              <p className="text-xs text-slate-500 font-sarabun">
                ผู้รับสามารถค้นหา ดาวน์โหลด และสแกน QR ตรวจสอบได้ทันที
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800 font-prompt">
                  กำลังออกเกียรติบัตร...
                </span>
                <span className="text-xl font-black text-blue-600 font-prompt">{pct}%</span>
              </div>
              <div className="h-4 bg-slate-100 rounded-full overflow-hidden">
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

const CertificateDesigner = ({ setCurrentPath, currentPath }) => {
  const {
    settings,
    networkGroups,
    networkResults,
    results,
    networkRegistrations,
    participants,
    committees,
    certTemplates,
    saveCertTemplate,
    issuedCertificates,
    issueCertificate,
    revokeIssuedCertificate,
    certStaffRoster,
    addCertStaffMember,
    deleteCertStaffMember,
    isCompetitionPublished,
  } = useCompetition();
  const { addToast, confirmDialog } = useToast();
  const { user, roleMeta } = useAuth();

  const userTier = roleMeta?.tier ?? 0;
  const isAdminDesigner = userTier >= 2;
  const isNetworkScoped = userTier === 2 && Boolean(user?.network);
  const canManageDistrict = userTier >= 3;
  const canAccess = isAdminDesigner;

  useEffect(() => {
    ensureCertificateFontsLoaded();
  }, []);

  const urlParams = useMemo(() => {
    const qs = currentPath?.includes('?')
      ? currentPath.split('?')[1]
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
    return new URLSearchParams(qs);
  }, [currentPath]);

  const [designScope, setDesignScope] = useState(() => {
    if (isNetworkScoped) return 'network';
    const st = urlParams.get('stage');
    return st === 'network' || st === 'district' ? st : 'district';
  });
  const [selectedNetwork, setSelectedNetwork] = useState(() => {
    if (isNetworkScoped && user?.network) return user.network;
    const net = (urlParams.get('network') || '').trim();
    return net || user?.network || networkGroups?.[0] || '';
  });

  useEffect(() => {
    if (isNetworkScoped && user?.network) {
      setDesignScope('network');
      setSelectedNetwork(user.network);
      return;
    }
    const st = urlParams.get('stage');
    if (st === 'network' || st === 'district') {
      setDesignScope(st);
    }
    const net = (urlParams.get('network') || '').trim();
    if (net) {
      setSelectedNetwork(net);
    } else if (!selectedNetwork && networkGroups?.length > 0) {
      setSelectedNetwork(networkGroups[0]);
    }
  }, [isNetworkScoped, user?.network, urlParams, networkGroups, selectedNetwork]);

  const activeScope = isNetworkScoped ? 'network' : designScope;
  const activeNetwork =
    activeScope === 'network' ? (isNetworkScoped ? user.network : selectedNetwork) : '';
  const scopeKey = getCertScopeKey(activeScope, activeNetwork);
  const numberingKey = `${scopeKey}__numbering`;

  const [activeTab, setActiveTab] = useState(() => {
    if (!isAdminDesigner) return 'issue';
    const p = urlParams.get('tab');
    if (p === 'issue' || p === 'settings' || p === 'design') return p;
    return 'design';
  }); // 'design' | 'settings' | 'issue'
  const [certRole, setCertRole] = useState(() => {
    const r = urlParams.get('role');
    return CERT_ROLE_MAP[r] ? r : 'student';
  }); // 'student' | 'teacher' | 'judge' | 'staff'
  const [selectedCompFilter, setSelectedCompFilter] = useState('ALL');

  useEffect(() => {
    setSelectedCompFilter('ALL');
  }, [activeScope, activeNetwork]);

  useEffect(() => {
    if (!isAdminDesigner) {
      if (activeTab !== 'issue') setActiveTab('issue');
      return;
    }
    const p = urlParams.get('tab');
    if (p === 'issue' || p === 'settings' || p === 'design') {
      setActiveTab(p);
    }
    const r = urlParams.get('role');
    if (CERT_ROLE_MAP[r]) {
      setCertRole(r);
    }
  }, [isAdminDesigner, urlParams]);

  const templateKey = getCertTemplateKey(activeScope, activeNetwork, certRole);

  // Design canvas local state
  const [elements, setElements] = useState([]);
  const [background, setBackground] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Numbering settings state
  const [numbering, setNumbering] = useState(() => ({ ...DEFAULT_CERT_NUMBERING }));
  const [savingNumbering, setSavingNumbering] = useState(false);

  // Issue tab state
  const [issueSearch, setIssueSearch] = useState('');
  const [issueFilter, setIssueFilter] = useState('all'); // 'all' | 'pending' | 'issued'
  const [issuingKey, setIssuingKey] = useState(null);
  const [revokingId, setRevokingId] = useState(null);
  const [bulkProgress, setBulkProgress] = useState(null);

  // Extra staff add modal
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [staffSingleName, setStaffSingleName] = useState('');
  const [staffSinglePos, setStaffSinglePos] = useState('คณะกรรมการดำเนินงาน');
  const [staffSingleOrg, setStaffSingleOrg] = useState('');
  const [staffBulkLines, setStaffBulkLines] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);

  // Preview issued/sample certificate modal
  const [previewCert, setPreviewCert] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  // Sync canvas editor when scope/network/role or stored templates change
  useEffect(() => {
    const stored = certTemplates?.[templateKey];
    if (stored && Array.isArray(stored.elements) && stored.elements.length > 0) {
      setElements(stored.elements);
      setBackground(stored.background || null);
    } else {
      setElements(
        getDefaultElementsForRole(certRole, {
          stage: activeScope,
          networkName: activeNetwork,
          eventTitle: settings?.title,
          organizationName: activeScope === 'district' ? settings?.organizationName : '',
        })
      );
      setBackground(stored?.background || null);
    }
  }, [templateKey, certTemplates, certRole, activeScope, activeNetwork, settings?.title, settings?.organizationName]);

  // Sync numbering config per scope
  useEffect(() => {
    const storedNum = certTemplates?.[numberingKey];
    const defaultPrefix =
      activeScope === 'network' && activeNetwork
        ? `ศค.${activeNetwork.split(' ')[0] || 'กลุ่ม'}-๖๙`
        : 'สพป.ยส.๑-๖๙';
    setNumbering({
      ...DEFAULT_CERT_NUMBERING,
      prefix: defaultPrefix,
      ...(storedNum || {}),
      rolePrefixes: {
        ...DEFAULT_CERT_NUMBERING.rolePrefixes,
        ...(storedNum?.rolePrefixes || {}),
      },
    });
  }, [numberingKey, certTemplates, activeScope, activeNetwork]);

  // All certificates already issued in the active scope
  const scopeIssuedCerts = useMemo(() => {
    return (issuedCertificates || []).filter(
      (c) => (c.scopeKey || getCertScopeKey(c.stage, c.network)) === scopeKey
    );
  }, [issuedCertificates, scopeKey]);

  // Build eligible recipient list per role (individual level) + track unpublished scored competitions
  const { recipientsByRole, unpublishedCompetitions } = useMemo(() => {
    const map = { student: [], teacher: [], judge: [], staff: [] };
    const unpubMap = new Map();

    const rawResults =
      activeScope === 'network'
        ? (networkResults || []).filter((r) => r.network === activeNetwork)
        : results || [];
    const rawRegs =
      activeScope === 'network'
        ? (networkRegistrations || []).filter((r) => r.network === activeNetwork)
        : participants || [];

    const eligibleResults = rawResults.filter((r) => {
      if (
        !r ||
        r.attendanceStatus === 'absent' ||
        r.attendanceStatus === 'disqualified' ||
        r.awardLevel === 'ไม่มาแข่ง' ||
        r.awardLevel === 'ถูกตัดสิทธิ์'
      ) {
        return false;
      }
      const isPub = isCompetitionPublished(activeScope, r.competitionId, r.network || activeNetwork || '');
      if (!isPub) {
        if (r.competitionId && !unpubMap.has(r.competitionId)) {
          unpubMap.set(r.competitionId, {
            competitionId: r.competitionId,
            competitionName: r.competitionName || r.competitionId,
            teamCount: 1,
          });
        } else if (r.competitionId) {
          unpubMap.get(r.competitionId).teamCount += 1;
        }
        return false;
      }
      return true;
    });

    const expanded = buildCompetitionCertRecipients({
      stage: activeScope,
      network: activeNetwork,
      resultsList: eligibleResults,
      regsList: rawRegs,
    });
    map.student = expanded.students;
    map.teacher = expanded.teachers;

    // Committees (Judges vs Organizing Staff) — strictly scoped (no blank-network leak)
    (committees || []).forEach((com) => {
      if (!isCommitteeCertInScope(com, activeScope, activeNetwork)) return;

      const isStaffPos = com.position === 'กรรมการดำเนินงาน';
      const role = isStaffPos ? 'staff' : 'judge';
      const recipientKey = `${isStaffPos ? 'sf' : 'jg'}__${scopeKey}__${com.id}`;
      map[role].push({
        recipientKey,
        role,
        recipientName: com.name || '-',
        schoolName: com.workplace || (com.network ? `เครือข่าย ${com.network}` : ''),
        network: com.network || activeNetwork || '',
        competitionName: com.competitionName || com.group || 'งานศิลปหัตถกรรมนักเรียน',
        competitionId: com.competitionId || '',
        awardLevel: '',
        rankLabel: '',
        fullAwardText: '',
        rank: null,
        position: com.position || (isStaffPos ? 'กรรมการดำเนินงาน' : 'กรรมการตัดสิน'),
        sourceId: com.id,
      });
    });

    // Extra custom organizing staff roster
    (certStaffRoster || []).forEach((st) => {
      const sScope = st.scopeKey || getCertScopeKey(st.stage, st.network);
      if (sScope !== scopeKey) return;
      map.staff.push({
        recipientKey: `extra_sf__${scopeKey}__${st.id}`,
        role: 'staff',
        recipientName: st.name || '-',
        schoolName: st.workplace || '',
        network: st.network || activeNetwork || '',
        competitionName: st.duty || settings?.title || 'งานศิลปหัตถกรรมนักเรียน',
        awardLevel: '',
        rankLabel: '',
        fullAwardText: '',
        rank: null,
        position: st.position || 'คณะกรรมการดำเนินงาน',
        sourceId: st.id,
        isCustomRoster: true,
      });
    });

    return {
      recipientsByRole: map,
      unpublishedCompetitions: Array.from(unpubMap.values()),
    };
  }, [
    activeScope,
    activeNetwork,
    scopeKey,
    networkResults,
    results,
    networkRegistrations,
    participants,
    committees,
    certStaffRoster,
    settings?.title,
    isCompetitionPublished,
  ]);

  const roleRecipients = recipientsByRole[certRole] || [];

  const issuedByRecipientKey = useMemo(() => {
    const m = new Map();
    scopeIssuedCerts.forEach((c) => {
      if (c.recipientKey) m.set(c.recipientKey, c);
    });
    return m;
  }, [scopeIssuedCerts]);

  // Published Competition Groups for 1-click Per-Competition Issuing (Students + Teachers)
  const publishedCompetitionGroups = useMemo(() => {
    const compMap = new Map();
    [...(recipientsByRole.student || []), ...(recipientsByRole.teacher || [])].forEach((rec) => {
      const cId = rec.competitionId || rec.competitionName || 'unknown';
      if (!compMap.has(cId)) {
        compMap.set(cId, {
          competitionId: rec.competitionId || cId,
          competitionName: rec.competitionName || cId,
          recipients: [],
        });
      }
      compMap.get(cId).recipients.push(rec);
    });
    return Array.from(compMap.values())
      .map((g) => {
        const issuedCount = g.recipients.filter((r) => issuedByRecipientKey.has(r.recipientKey)).length;
        const staleList = g.recipients.filter((r) => {
          const iss = issuedByRecipientKey.get(r.recipientKey);
          if (!iss) return false;
          return (
            (iss.fullAwardText || '') !== (r.fullAwardText || '') ||
            (iss.awardLevel || '') !== (r.awardLevel || '') ||
            Number(iss.rank || 0) !== Number(r.rank || 0)
          );
        });
        return {
          ...g,
          totalCount: g.recipients.length,
          issuedCount,
          pendingCount: g.recipients.length - issuedCount,
          staleCount: staleList.length,
          stalePairs: staleList,
        };
      })
      .sort((a, b) => String(a.competitionName).localeCompare(String(b.competitionName), 'th'));
  }, [recipientsByRole, issuedByRecipientKey]);

  const filteredRecipients = useMemo(() => {
    const q = issueSearch.trim().toLowerCase();
    return roleRecipients.filter((rec) => {
      if (
        (certRole === 'student' || certRole === 'teacher') &&
        selectedCompFilter !== 'ALL' &&
        (rec.competitionId || rec.competitionName) !== selectedCompFilter
      ) {
        return false;
      }
      const isIssued = issuedByRecipientKey.has(rec.recipientKey);
      if (issueFilter === 'issued' && !isIssued) return false;
      if (issueFilter === 'pending' && isIssued) return false;
      if (q) {
        const issuedObj = issuedByRecipientKey.get(rec.recipientKey);
        const hay = `${rec.recipientName} ${rec.schoolName} ${rec.competitionName} ${rec.position} ${
          rec.fullAwardText || rec.awardLevel || ''
        } ${issuedObj?.certNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roleRecipients, certRole, selectedCompFilter, issuedByRecipientKey, issueFilter, issueSearch]);

  const roleIssuedCount = useMemo(
    () => roleRecipients.filter((r) => issuedByRecipientKey.has(r.recipientKey)).length,
    [roleRecipients, issuedByRecipientKey]
  );

  // Must remain above any early return to satisfy React Rules of Hooks
  const samplePreviewData = useMemo(
    () => ({
      recipientName:
        certRole === 'student'
          ? 'เด็กชายภูวดล ใจเพียร'
          : certRole === 'teacher'
          ? 'นางสาวสุภาวดี แก้วใส'
          : certRole === 'judge'
          ? 'นายสมศักดิ์ ทรงคุณ'
          : 'นางปรียาภรณ์ อำนวยการ',
      role: certRole,
      stage: activeScope,
      network: activeNetwork || 'กลุ่ม ๑ ไตรมิตรสัมพันธ์',
      schoolName: 'โรงเรียนอนุบาลยโสธร',
      competitionName:
        certRole === 'staff'
          ? 'ฝ่ายประมวลผลและจัดทำเกียรติบัตร'
          : 'การสร้างการ์ตูนด้วยโปรแกรมคอมพิวเตอร์กราฟิก ป.๑-ป.๓',
      awardLevel: 'เหรียญทอง',
      rank: 1,
      position: CERT_ROLE_MAP[certRole]?.label,
      certNumber: formatCertNumber(numbering, numbering.startNumber, certRole),
      issuedAt: new Date().toISOString(),
    }),
    [certRole, activeScope, activeNetwork, numbering]
  );

  if (!canAccess) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <Lock className="w-12 h-12 text-slate-300" />
        <h2 className="text-slate-600 font-bold font-prompt text-lg">ไม่มีสิทธิ์เข้าถึงหน้านี้</h2>
        <p className="text-slate-400 text-xs">
          เฉพาะแอดมินกลุ่มเครือข่าย แอดมินเขตพื้นที่ และแอดมินสูงสุด เท่านั้น
        </p>
        <button
          type="button"
          onClick={() => setCurrentPath?.('/')}
          className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer"
        >
          กลับหน้าแรก
        </button>
      </div>
    );
  }

  const assertScopeAuthorized = () => {
    if (!canAdminApproveCertScope({ user, roleMeta, stage: activeScope, network: activeNetwork })) {
      addToast('เฉพาะแอดมินที่รับผิดชอบระดับนี้เท่านั้นที่สามารถดำเนินการได้', 'error');
      return false;
    }
    return true;
  };

  // Save active template design
  const handleSaveTemplate = async () => {
    if (!assertScopeAuthorized()) return;
    setSavingTemplate(true);
    try {
      await saveCertTemplate(templateKey, {
        scopeKey,
        stage: activeScope,
        network: activeNetwork,
        role: certRole,
        elements,
        background: background || null,
      });
      addToast(
        `บันทึกแบบเกียรติบัตร "${CERT_ROLE_MAP[certRole]?.shortLabel}" (${
          activeScope === 'network' ? activeNetwork : 'ระดับเขตพื้นที่'
        }) เรียบร้อยแล้ว`,
        'success'
      );
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกแม่แบบ', 'error');
    } finally {
      setSavingTemplate(false);
    }
  };

  // Copy active layout & background to all 4 role categories in current scope
  const handleCopyToAllRoles = async () => {
    if (!assertScopeAuthorized()) return;
    const ok = await confirmDialog({
      title: 'คัดลอกแม่แบบไปทั้ง 4 ประเภท',
      message:
        'ระบบจะคัดลอกภาพพื้นหลัง โลโก้ ลายเซ็น และตำแหน่งข้อความจากหน้านี้ไปบันทึกให้ทั้ง 4 ประเภท (นักเรียน, ครูผู้ควบคุม, กรรมการตัดสิน, กรรมการดำเนินงาน) ในขอบเขตเดียวกัน ยืนยันหรือไม่?',
      confirmText: 'คัดลอกทั้ง 4 ประเภท',
    });
    if (!ok) return;
    setSavingTemplate(true);
    try {
      for (const r of CERT_ROLES) {
        const k = getCertTemplateKey(activeScope, activeNetwork, r.key);
        await saveCertTemplate(k, {
          scopeKey,
          stage: activeScope,
          network: activeNetwork,
          role: r.key,
          elements,
          background: background || null,
        });
      }
      addToast('คัดลอกแม่แบบไปยังทั้ง 4 ประเภทผู้รับเรียบร้อยแล้ว', 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการคัดลอกแม่แบบ', 'error');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleResetTemplate = async () => {
    const ok = await confirmDialog({
      title: 'รีเซ็ตเลย์เอาต์กลับเป็นค่าเริ่มต้น',
      message: `ต้องการรีเซ็ตตำแหน่งข้อความของ "${CERT_ROLE_MAP[certRole]?.shortLabel}" กลับเป็นค่าเริ่มต้นหรือไม่?`,
      confirmText: 'รีเซ็ต',
      variant: 'warning',
    });
    if (!ok) return;
    setElements(
      getDefaultElementsForRole(certRole, {
        stage: activeScope,
        networkName: activeNetwork,
        eventTitle: settings?.title,
        organizationName: activeScope === 'district' ? settings?.organizationName : '',
      })
    );
    addToast('รีเซ็ตเลย์เอาต์แล้ว (กดปุ่มบันทึกเพื่อยืนยัน)', 'info');
  };

  const handleSaveNumbering = async (e) => {
    e?.preventDefault?.();
    if (!assertScopeAuthorized()) return;
    setSavingNumbering(true);
    try {
      await saveCertTemplate(numberingKey, {
        ...numbering,
        startNumber: Math.max(1, parseInt(numbering.startNumber, 10) || 1),
        padding: Math.max(1, Math.min(8, parseInt(numbering.padding, 10) || 4)),
        stage: activeScope,
        network: activeScope === 'network' ? activeNetwork || '' : '',
        scopeKey,
      });
      addToast('บันทึกการตั้งค่าเลขที่เกียรติบัตรเรียบร้อยแล้ว', 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกการตั้งค่าเลขที่', 'error');
    } finally {
      setSavingNumbering(false);
    }
  };

  // Next unique cert number generator checking existing issued certs in scope
  const getNextAvailableCertNumber = (roleKey, startingSeq, usedSet) => {
    let seq = Math.max(1, Number(startingSeq) || 1);
    let candidate = formatCertNumber(numbering, seq, roleKey);
    while (usedSet.has(candidate.toLowerCase())) {
      seq += 1;
      candidate = formatCertNumber(numbering, seq, roleKey);
    }
    usedSet.add(candidate.toLowerCase());
    return { certNumber: candidate, seq, nextSeq: seq + 1 };
  };

  // Issue certificate for single recipient
  const handleIssueOne = async (rec) => {
    if (!assertScopeAuthorized()) return;
    if (
      (rec.role === 'student' || rec.role === 'teacher') &&
      rec.competitionId &&
      !isCompetitionPublished(activeScope, rec.competitionId, activeNetwork)
    ) {
      addToast('ต้องประกาศผลการแข่งขันรายการนี้อย่างเป็นทางการก่อน จึงจะอนุมัติเกียรติบัตรได้', 'warning');
      return;
    }
    if (issuedByRecipientKey.has(rec.recipientKey)) {
      addToast('ผู้รับรายนี้ออกเกียรติบัตรแล้ว', 'info');
      return;
    }
    setIssuingKey(rec.recipientKey);
    try {
      const effectiveNetwork = activeScope === 'network' ? activeNetwork || '' : '';
      const usedSet = new Set(
        scopeIssuedCerts.map((c) => String(c.certNumber || '').toLowerCase()).filter(Boolean)
      );
      const { certNumber, nextSeq } = getNextAvailableCertNumber(
        rec.role,
        numbering.startNumber,
        usedSet
      );

      // Ensure template doc exists so public verification/download has exact design
      if (!certTemplates?.[templateKey]) {
        await saveCertTemplate(templateKey, {
          scopeKey,
          stage: activeScope,
          network: effectiveNetwork,
          role: rec.role,
          elements,
          background: background || null,
        });
      }

      const created = await issueCertificate({
        recipientKey: rec.recipientKey,
        recipientName: rec.recipientName,
        role: rec.role,
        stage: activeScope,
        network: activeScope === 'network' ? effectiveNetwork : rec.network || '',
        scopeKey,
        templateKey,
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

      const updatedNum = { ...numbering, startNumber: nextSeq };
      setNumbering(updatedNum);
      await saveCertTemplate(numberingKey, {
        ...updatedNum,
        stage: activeScope,
        network: effectiveNetwork,
        scopeKey,
      });
      addToast(`ออกเกียรติบัตรเลขที่ ${certNumber} ให้ "${rec.recipientName}" แล้ว`, 'success');
      setPreviewCert(created);
    } catch {
      addToast('เกิดข้อผิดพลาดในการออกเกียรติบัตร', 'error');
    } finally {
      setIssuingKey(null);
    }
  };

  // Issue certificates in bulk for all unissued recipients in active role
  const handleBulkIssueRole = async () => {
    if (!assertScopeAuthorized()) return;
    const toIssue = filteredRecipients.filter((r) => {
      if (issuedByRecipientKey.has(r.recipientKey)) return false;
      if (
        (r.role === 'student' || r.role === 'teacher') &&
        r.competitionId &&
        !isCompetitionPublished(activeScope, r.competitionId, activeNetwork)
      ) {
        return false;
      }
      return true;
    });
    if (toIssue.length === 0) {
      addToast('ไม่มีรายชื่อที่รอออกเกียรติบัตรในแท็บนี้', 'info');
      return;
    }
    const roleLabel = CERT_ROLE_MAP[certRole]?.label || certRole;
    const ok = await confirmDialog({
      title: `ออกเกียรติบัตรทั้งหมด — ${roleLabel}`,
      message: `ต้องการออกเกียรติบัตรให้ "${roleLabel}" ที่ยังไม่ออกใบจำนวน ${toIssue.length} รายการ โดยรันเลขที่อัตโนมัติใช่หรือไม่?`,
      confirmText: `ออกทั้งหมด ${toIssue.length} ฉบับ`,
      variant: 'success',
    });
    if (!ok) return;

    setBulkProgress({ current: 0, total: toIssue.length, currentName: '', done: false });
    try {
      const effectiveNetwork = activeScope === 'network' ? activeNetwork || '' : '';
      if (!certTemplates?.[templateKey]) {
        await saveCertTemplate(templateKey, {
          scopeKey,
          stage: activeScope,
          network: effectiveNetwork,
          role: certRole,
          elements,
          background: background || null,
        });
      }

      const usedSet = new Set(
        scopeIssuedCerts.map((c) => String(c.certNumber || '').toLowerCase()).filter(Boolean)
      );
      let cursorSeq = Math.max(1, parseInt(numbering.startNumber, 10) || 1);

      for (let i = 0; i < toIssue.length; i += 1) {
        const rec = toIssue[i];
        setBulkProgress({
          current: i,
          total: toIssue.length,
          currentName: rec.recipientName,
          done: false,
        });

        const { certNumber, nextSeq } = getNextAvailableCertNumber(rec.role, cursorSeq, usedSet);
        cursorSeq = nextSeq;

        await issueCertificate({
          recipientKey: rec.recipientKey,
          recipientName: rec.recipientName,
          role: rec.role,
          stage: activeScope,
          network: activeScope === 'network' ? effectiveNetwork : rec.network || '',
          scopeKey,
          templateKey,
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

        setBulkProgress({
          current: i + 1,
          total: toIssue.length,
          currentName: rec.recipientName,
          done: false,
        });
      }

      const updatedNum = { ...numbering, startNumber: cursorSeq };
      setNumbering(updatedNum);
      await saveCertTemplate(numberingKey, {
        ...updatedNum,
        stage: activeScope,
        network: effectiveNetwork,
        scopeKey,
      });

      setBulkProgress({
        current: toIssue.length,
        total: toIssue.length,
        currentName: '',
        done: true,
      });
      await new Promise((r) => setTimeout(r, 1400));
      setBulkProgress(null);
      addToast(`ออกเกียรติบัตรครบทั้ง ${toIssue.length} ฉบับเรียบร้อยแล้ว`, 'success');
    } catch {
      setBulkProgress(null);
      addToast('เกิดข้อผิดพลาดระหว่างการออกเกียรติบัตรแบบกลุ่ม', 'error');
    }
  };

  // Issue all pending student + teacher certificates for a single published competition
  const handleIssueCompetition = async (compGroup) => {
    if (!assertScopeAuthorized()) return;
    if (
      compGroup.competitionId &&
      !isCompetitionPublished(activeScope, compGroup.competitionId, activeNetwork)
    ) {
      addToast('ต้องประกาศผลการแข่งขันรายการนี้อย่างเป็นทางการก่อน จึงจะอนุมัติเกียรติบัตรได้', 'warning');
      return;
    }
    const toIssue = filterCompetitionApprovalRecipients(compGroup.recipients || []).filter(
      (r) => !issuedByRecipientKey.has(r.recipientKey)
    );
    if (toIssue.length === 0) {
      addToast('รายการนี้ออกเกียรติบัตรครบทุกคนแล้ว', 'info');
      return;
    }
    const ok = await confirmDialog({
      title: `สร้างเกียรติบัตรรายการ: ${compGroup.competitionName}`,
      message: `ระบบจะดึงผลคะแนนและรางวัลล่าสุดที่ประกาศผลแล้ว ออกเกียรติบัตรให้นักเรียนและครูผู้ควบคุมจำนวน ${toIssue.length} ฉบับ โดยอัตโนมัติ (สามารถดาวน์โหลดได้ทันทีหลังสร้างเสร็จ) ยืนยันหรือไม่?`,
      confirmText: `สร้างเกียรติบัตร ${toIssue.length} ฉบับ`,
      variant: 'success',
    });
    if (!ok) return;

    setBulkProgress({ current: 0, total: toIssue.length, currentName: '', done: false });
    try {
      const effectiveNetwork = activeScope === 'network' ? activeNetwork || '' : '';
      const usedSet = new Set(
        scopeIssuedCerts.map((c) => String(c.certNumber || '').toLowerCase()).filter(Boolean)
      );
      let cursorSeq = Math.max(1, parseInt(numbering.startNumber, 10) || 1);

      for (let i = 0; i < toIssue.length; i += 1) {
        const rec = toIssue[i];
        const roleTmplKey = getCertTemplateKey(activeScope, effectiveNetwork, rec.role);
        if (!certTemplates?.[roleTmplKey] && isAdminDesigner) {
          await saveCertTemplate(roleTmplKey, {
            scopeKey,
            stage: activeScope,
            network: effectiveNetwork,
            role: rec.role,
            elements: getDefaultElementsForRole(rec.role, {
              stage: activeScope,
              networkName: effectiveNetwork,
              eventTitle: settings?.title,
              organizationName: activeScope === 'district' ? settings?.organizationName : '',
            }),
            background: background || null,
          });
        }
        setBulkProgress({
          current: i,
          total: toIssue.length,
          currentName: `${rec.recipientName} (${CERT_ROLE_MAP[rec.role]?.shortLabel})`,
          done: false,
        });
        const { certNumber, nextSeq } = getNextAvailableCertNumber(rec.role, cursorSeq, usedSet);
        cursorSeq = nextSeq;
        await issueCertificate({
          recipientKey: rec.recipientKey,
          recipientName: rec.recipientName,
          role: rec.role,
          stage: activeScope,
          network: activeScope === 'network' ? effectiveNetwork : rec.network || '',
          scopeKey,
          templateKey: roleTmplKey,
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
        setBulkProgress({
          current: i + 1,
          total: toIssue.length,
          currentName: rec.recipientName,
          done: false,
        });
      }

      const updatedNum = { ...numbering, startNumber: cursorSeq };
      setNumbering(updatedNum);
      if (isAdminDesigner) {
        await saveCertTemplate(numberingKey, {
          ...updatedNum,
          stage: activeScope,
          network: effectiveNetwork,
          scopeKey,
        });
      }
      setBulkProgress({
        current: toIssue.length,
        total: toIssue.length,
        currentName: '',
        done: true,
      });
      await new Promise((r) => setTimeout(r, 1200));
      setBulkProgress(null);
      addToast(`สร้างเกียรติบัตรรายการ "${compGroup.competitionName}" ครบ ${toIssue.length} ฉบับแล้ว`, 'success');
    } catch {
      setBulkProgress(null);
      addToast('เกิดข้อผิดพลาดในการสร้างเกียรติบัตรประจำรายการ', 'error');
    }
  };

  // Sync/Re-issue stale certificates for a competition whose scores/ranks were corrected & re-published
  const handleSyncCompetitionCerts = async (compGroup) => {
    if (!assertScopeAuthorized()) return;
    const staleRecs = filterCompetitionApprovalRecipients(compGroup.stalePairs || []);
    if (staleRecs.length === 0) return;
    const ok = await confirmDialog({
      title: `อัปเดตผลในเกียรติบัตร: ${compGroup.competitionName}`,
      message: `พบเกียรติบัตรที่ออกไปแล้ว ${staleRecs.length} ฉบับมีอันดับ/ระดับรางวัลไม่ตรงกับผลล่าสุดที่แก้ไขและประกาศผลใหม่ ต้องการอัปเดตและออกให้ตรงกับผลล่าสุด (ใช้เลขเดิม) หรือไม่?`,
      confirmText: `อัปเดต ${staleRecs.length} ฉบับ`,
      variant: 'warning',
    });
    if (!ok) return;

    setBulkProgress({ current: 0, total: staleRecs.length, currentName: '', done: false });
    try {
      const effectiveNetwork = activeScope === 'network' ? activeNetwork || '' : '';
      for (let i = 0; i < staleRecs.length; i += 1) {
        const rec = staleRecs[i];
        const oldCert = issuedByRecipientKey.get(rec.recipientKey);
        setBulkProgress({
          current: i,
          total: staleRecs.length,
          currentName: rec.recipientName,
          done: false,
        });
        if (oldCert?.id) {
          await revokeIssuedCertificate(oldCert.id);
        }
        const roleTmplKey = getCertTemplateKey(activeScope, effectiveNetwork, rec.role);
        await issueCertificate({
          recipientKey: rec.recipientKey,
          recipientName: rec.recipientName,
          role: rec.role,
          stage: activeScope,
          network: activeScope === 'network' ? effectiveNetwork : rec.network || '',
          scopeKey,
          templateKey: oldCert?.templateKey || roleTmplKey,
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
          certNumber: oldCert?.certNumber || formatCertNumber(numbering, numbering.startNumber + i, rec.role),
          issuedBy: user?.displayName || 'เจ้าหน้าที่ / แอดมิน',
        });
        setBulkProgress({
          current: i + 1,
          total: staleRecs.length,
          currentName: rec.recipientName,
          done: false,
        });
      }
      setBulkProgress({
        current: staleRecs.length,
        total: staleRecs.length,
        currentName: '',
        done: true,
      });
      await new Promise((r) => setTimeout(r, 1100));
      setBulkProgress(null);
      addToast(`อัปเดตเกียรติบัตรรายการ "${compGroup.competitionName}" ตามผลล่าสุดแล้ว`, 'success');
    } catch {
      setBulkProgress(null);
      addToast('เกิดข้อผิดพลาดในการอัปเดตเกียรติบัตร', 'error');
    }
  };

  const handleRevokeCert = async (issuedObj) => {
    if (!assertScopeAuthorized()) return;
    const ok = await confirmDialog({
      title: 'ยกเลิกเกียรติบัตร',
      message: `ต้องการยกเลิกเกียรติบัตรเลขที่ "${issuedObj.certNumber}" ของ ${issuedObj.recipientName} ใช่หรือไม่?`,
      confirmText: 'ยกเลิกเกียรติบัตร',
      variant: 'danger',
    });
    if (!ok) return;
    setRevokingId(issuedObj.id);
    try {
      await revokeIssuedCertificate(issuedObj.id);
      addToast(`ยกเลิกเกียรติบัตรเลขที่ ${issuedObj.certNumber} แล้ว`, 'info');
    } catch {
      addToast('ไม่สามารถยกเลิกเกียรติบัตรได้', 'error');
    } finally {
      setRevokingId(null);
    }
  };

  const handleAddStaffSubmit = async (e) => {
    e.preventDefault();
    if (!assertScopeAuthorized()) return;
    const entries = [];
    if (staffSingleName.trim()) {
      entries.push({
        name: staffSingleName.trim(),
        position: staffSinglePos.trim() || 'คณะกรรมการดำเนินงาน',
        workplace: staffSingleOrg.trim(),
      });
    }
    if (staffBulkLines.trim()) {
      staffBulkLines
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => {
          const [name, position, workplace] = line.split(',').map((s) => (s || '').trim());
          if (name) {
            entries.push({
              name,
              position: position || staffSinglePos.trim() || 'คณะกรรมการดำเนินงาน',
              workplace: workplace || staffSingleOrg.trim() || '',
            });
          }
        });
    }

    if (entries.length === 0) {
      addToast('กรุณากรอกชื่อ-นามสกุลอย่างน้อย 1 รายชื่อ', 'warning');
      return;
    }

    setSavingStaff(true);
    try {
      for (const item of entries) {
        await addCertStaffMember({
          ...item,
          stage: activeScope,
          network: activeNetwork || '',
          scopeKey,
          duty: settings?.title || 'งานศิลปหัตถกรรมนักเรียน',
        });
      }
      addToast(`เพิ่มรายชื่อคณะกรรมการดำเนินงาน ${entries.length} รายชื่อแล้ว`, 'success');
      setStaffSingleName('');
      setStaffSingleOrg('');
      setStaffBulkLines('');
      setShowAddStaffModal(false);
    } catch {
      addToast('เกิดข้อผิดพลาดในการเพิ่มรายชื่อ', 'error');
    } finally {
      setSavingStaff(false);
    }
  };

  const handlePreviewDownloadPdf = async () => {
    const el = document.getElementById('designer-cert-preview');
    if (!el || !previewCert) return;
    setIsExporting(true);
    try {
      const { default: html2pdf } = await import('html2pdf.js');
      const opt = {
        margin: 0,
        filename: `Certificate-${previewCert.certNumber || 'Preview'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      };
      await withInlineDriveImages(el, () => html2pdf().set(opt).from(el).save());
      addToast('ดาวน์โหลด PDF เรียบร้อยแล้ว', 'success');
    } catch {
      addToast('ไม่สามารถดาวน์โหลด PDF ได้', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePreviewDownloadPng = async () => {
    const el = document.getElementById('designer-cert-preview');
    if (!el || !previewCert) return;
    setIsExporting(true);
    try {
      const { default: html2canvas } = await import('html2canvas-pro');
      const canvas = await withInlineDriveImages(el, () =>
        html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' })
      );
      const link = document.createElement('a');
      link.download = `Certificate-${previewCert.certNumber || 'Preview'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      addToast('ดาวน์โหลด PNG เรียบร้อยแล้ว', 'success');
    } catch {
      addToast('ไม่สามารถสร้างภาพ PNG ได้', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5 py-2">
      {bulkProgress && <BulkProgressModal {...bulkProgress} />}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 text-white shadow-md shadow-rose-500/25 flex items-center justify-center shrink-0">
            <Palette className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-fuchsia-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              <span>Certificate Studio &amp; Issuing Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              {isNetworkScoped
                ? `ระบบออกแบบ & ออกเกียรติบัตร (${user.network})`
                : 'ระบบออกแบบ & ออกเกียรติบัตร (4 ประเภท)'}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              ออกแบบลาก-วางอิสระ ตั้งค่ารันเลข และออกเกียรติบัตรให้นักเรียน ครูผู้ควบคุม กรรมการตัดสิน และคณะกรรมการดำเนินงาน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          {activeTab === 'design' && (
            <>
              <button
                type="button"
                onClick={() =>
                  setPreviewCert({
                    ...samplePreviewData,
                    id: 'SAMPLE',
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs cursor-pointer"
              >
                <Eye className="w-4 h-4 text-blue-600" />
                <span>ดูตัวอย่างใบจริง</span>
              </button>
              <button
                type="button"
                disabled={savingTemplate}
                onClick={handleSaveTemplate}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md cursor-pointer disabled:opacity-60"
              >
                {savingTemplate ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>บันทึกแม่แบบ ({CERT_ROLE_MAP[certRole]?.shortLabel})</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scope Switcher + Main Tabs */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Stage & Network Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          {canManageDistrict && (
            <div className="bg-slate-100 p-1 rounded-2xl inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDesignScope('district')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-prompt flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeScope === 'district'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building className="w-3.5 h-3.5 shrink-0" />
                <span>ระดับเขตพื้นที่ฯ</span>
              </button>
              <button
                type="button"
                onClick={() => setDesignScope('network')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-prompt flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeScope === 'network'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>ระดับกลุ่มเครือข่าย</span>
              </button>
            </div>
          )}

          {activeScope === 'network' && (
            isNetworkScoped ? (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold font-prompt">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{user.network}</span>
              </div>
            ) : (
              <select
                value={selectedNetwork}
                onChange={(e) => setSelectedNetwork(e.target.value)}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold font-prompt text-slate-800 cursor-pointer"
              >
                {(networkGroups || []).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            )
          )}
        </div>

        {/* Studio Tabs (Admin sees all 3; Scorer/Staff sees Issuing tab) */}
        <div className="inline-flex bg-slate-100 p-1 rounded-2xl w-fit flex-wrap gap-1">
          {(isAdminDesigner
            ? [
                { id: 'design', label: '๑. ออกแบบ Canvas', icon: Palette },
                { id: 'settings', label: '๒. ตั้งค่ารันเลขที่', icon: Settings },
                { id: 'issue', label: `๓. ออกเกียรติบัตร (${scopeIssuedCerts.length})`, icon: Users },
              ]
            : [{ id: 'issue', label: `สร้างเกียรติบัตรรายรายการ (${scopeIssuedCerts.length})`, icon: Users }]
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                  active ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Scope Identity Banner */}
      <div
        className={`px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold font-prompt flex items-center gap-2 ${
          activeScope === 'network'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-blue-50 border-blue-200 text-blue-900'
        }`}
      >
        {activeScope === 'network' ? (
          <>
            <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              ขอบเขตการทำงาน: ระดับกลุ่มเครือข่าย {activeNetwork || '-'} (แยกแม่แบบ เลขรัน และข้อมูลเกียรติบัตรเฉพาะเครือข่ายนี้เท่านั้น)
            </span>
          </>
        ) : (
          <>
            <Building className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              ขอบเขตการทำงาน: ระดับเขตพื้นที่การศึกษา (แยกแม่แบบ เลขรัน และข้อมูลเกียรติบัตรออกจากระดับเครือข่าย 100%)
            </span>
          </>
        )}
      </div>

      {/* 4 Recipient Role Selector Bar (shown on Design & Issue tabs) */}
      {activeTab !== 'settings' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {CERT_ROLES.map((r) => {
            const isActive = certRole === r.key;
            const countAll = recipientsByRole[r.key]?.length || 0;
            const countIssued = (recipientsByRole[r.key] || []).filter((item) =>
              issuedByRecipientKey.has(item.recipientKey)
            ).length;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => setCertRole(r.key)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isActive
                    ? `${r.activeTabClass} ring-2 ring-blue-200/70`
                    : 'bg-white/90 border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r.dotClass}`} />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold font-prompt truncate">
                      {r.shortLabel}
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-sarabun">
                      ออกแล้ว {countIssued} / {countAll} คน
                    </div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold border shrink-0 ${r.badgeClass}`}>
                  {countAll}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── TAB 1: DRAG & DROP DESIGNER ── */}
      {activeTab === 'design' && (
        <CertCanvasEditor
          elements={elements}
          setElements={setElements}
          background={background}
          setBackground={setBackground}
          uploadScope={activeScope}
          uploadNetwork={activeNetwork}
          onResetDefault={handleResetTemplate}
          onCopyToAllRoles={handleCopyToAllRoles}
          sampleData={samplePreviewData}
          settings={settings}
        />
      )}

      {/* ── TAB 2: CERTIFICATE NUMBERING SETTINGS ── */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveNumbering}
          className="glass-panel p-6 rounded-3xl border border-slate-200 max-w-2xl space-y-5 bg-white/95"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Settings className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 font-prompt">
                ตั้งค่ารูปแบบและเลขรันเกียรติบัตร
              </h2>
              <p className="text-xs text-slate-500 font-sarabun">
                ขอบเขต: {activeScope === 'network' ? `ศูนย์เครือข่าย ${activeNetwork}` : 'ระดับเขตพื้นที่การศึกษา'}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold font-prompt text-slate-700">
              รูปแบบการรันเลขระหว่าง 4 ประเภทผู้รับ
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  val: 'shared',
                  title: 'รันเลขต่อเนื่องชุดเดียวกันทั้งหมด',
                  desc: 'ใช้เลขรันชุดเดียวร่วมกันทั้ง นร., ครู, กรรมการ และดำเนินงาน',
                },
                {
                  val: 'per_role',
                  title: 'แยก Prefix ตาม 4 ประเภทผู้รับ',
                  desc: 'กำหนดคำนำหน้าแยกเฉพาะ นักเรียน / ครู / กรรมการ / ดำเนินงาน',
                },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setNumbering((p) => ({ ...p, mode: opt.val }))}
                  className={`p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                    numbering.mode === opt.val
                      ? 'bg-blue-50 border-blue-400 text-blue-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold font-prompt">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 font-sarabun mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(numbering.noPrefix)}
              onChange={(e) => setNumbering((p) => ({ ...p, noPrefix: e.target.checked }))}
              className="rounded text-blue-600"
            />
            <span>ไม่ใช้ Prefix (แสดงเฉพาะตัวเลข เช่น 0001 หรือ ๐๐๐๑)</span>
          </label>

          {!numbering.noPrefix && (
            numbering.mode === 'shared' ? (
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  Prefix (คำนำหน้าเลขที่เกียรติบัตร)
                </label>
                <input
                  type="text"
                  value={numbering.prefix || ''}
                  onChange={(e) => setNumbering((p) => ({ ...p, prefix: e.target.value }))}
                  placeholder="เช่น สพป.ยส.๑-๖๙ หรือ SILAPA-69"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-sarabun"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                {CERT_ROLES.map((r) => (
                  <div key={r.key}>
                    <label className="block text-[11px] font-bold font-prompt text-slate-700 mb-1">
                      Prefix — {r.shortLabel}
                    </label>
                    <input
                      type="text"
                      value={numbering.rolePrefixes?.[r.key] || ''}
                      onChange={(e) =>
                        setNumbering((p) => ({
                          ...p,
                          rolePrefixes: {
                            ...(p.rolePrefixes || {}),
                            [r.key]: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono"
                    />
                  </div>
                ))}
              </div>
            )
          )}

          {!numbering.noPrefix && (
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(numbering.noDash)}
                onChange={(e) => setNumbering((p) => ({ ...p, noDash: e.target.checked }))}
                className="rounded text-blue-600"
              />
              <span>เว้นวรรคแทนเครื่องหมายขีด (-) ระหว่าง Prefix กับตัวเลข</span>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                เลขเริ่มต้น (Start Number)
              </label>
              <input
                type="number"
                min={1}
                value={numbering.startNumber || 1}
                onChange={(e) =>
                  setNumbering((p) => ({ ...p, startNumber: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                จำนวนหลัก (Padding)
              </label>
              <input
                type="number"
                min={1}
                max={8}
                value={numbering.padding || 4}
                onChange={(e) =>
                  setNumbering((p) => ({
                    ...p,
                    padding: Math.max(1, Math.min(8, Number(e.target.value) || 4)),
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                รูปแบบตัวเลข
              </label>
              <select
                value={numbering.numberType || 'arabic'}
                onChange={(e) => setNumbering((p) => ({ ...p, numberType: e.target.value }))}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-sarabun cursor-pointer"
              >
                <option value="arabic">เลขอารบิก (1, 2, 3)</option>
                <option value="thai">เลขไทย (๑, ๒, ๓)</option>
              </select>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-1.5">
            <div className="text-xs font-bold text-blue-800 font-prompt">ตัวอย่างเลขเกียรติบัตรที่จะออก:</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-mono font-bold text-blue-950">
              {CERT_ROLES.map((r) => (
                <div key={r.key}>
                  {r.shortLabel}:{' '}
                  <span className="text-blue-700">
                    {formatCertNumber(numbering, numbering.startNumber, r.key)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingNumbering}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold font-prompt shadow-sm cursor-pointer disabled:opacity-60"
          >
            {savingNumbering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>บันทึกการตั้งค่าเลขเกียรติบัตร</span>
          </button>
        </form>
      )}

      {/* ── TAB 3: ISSUE & MANAGE CERTIFICATES ── */}
      {activeTab === 'issue' && (
        <div className="space-y-4">
          {/* Admin-only separation banner for Judge & Organizing Staff */}
          {(certRole === 'judge' || certRole === 'staff') && (
            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 flex items-center gap-2.5 text-xs sm:text-sm font-sarabun">
              <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>
                <strong>หมวดกรรมการตัดสินและคณะกรรมการดำเนินงาน</strong> — อนุมัติโดยแอดมิน
                {activeScope === 'network'
                  ? `เครือข่าย (${activeNetwork})`
                  : 'เขตพื้นที่ / แอดมินสูงสุด'}{' '}
                เท่านั้น แยกส่วนจากการอนุมัติเกียรติบัตรนักเรียนและครูผู้ควบคุมในหน้าประกาศผล
              </span>
            </div>
          )}

          {/* Unpublished Competitions Gate Notice */}
          {(certRole === 'student' || certRole === 'teacher') && unpublishedCompetitions.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm font-sarabun">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold font-prompt text-amber-900">
                    มี {unpublishedCompetitions.length} รายการแข่งขันที่บันทึกคะแนนแล้ว แต่ยังไม่ประกาศผล
                  </p>
                  <p className="text-amber-800 mt-0.5">
                    ระบบจะสร้างเกียรติบัตรให้นักเรียนและครูได้เฉพาะรายการที่ <strong>ประกาศผลแล้ว</strong> เท่านั้น ({unpublishedCompetitions.slice(0, 3).map((u) => u.competitionName).join(', ')}
                    {unpublishedCompetitions.length > 3 ? ` และอีก ${unpublishedCompetitions.length - 3} รายการ` : ''})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCurrentPath?.('/results')}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold font-prompt shrink-0 cursor-pointer"
              >
                ไปตรวจสอบและประกาศผล →
              </button>
            </div>
          )}

          {/* Per-Competition Issuance Panel (Students + Teachers from Published Results) */}
          {(certRole === 'student' || certRole === 'teacher') && publishedCompetitionGroups.length > 0 && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-emerald-50/80 via-blue-50/70 to-indigo-50/60 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <h3 className="font-bold text-sm sm:text-base font-prompt text-slate-900">
                      สร้างเกียรติบัตรแยกรายการแข่งขันที่ประกาศผลแล้ว ({publishedCompetitionGroups.length} รายการ)
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 font-sarabun">
                      ดึงอันดับและเหรียญรางวัลที่ประกาศผลแล้วมาใส่อัตโนมัติ (ต้องกดสร้างรายการนั้นๆ ก่อนผู้เข้าแข่งขันจึงจะดาวน์โหลดได้)
                    </p>
                  </div>
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                {publishedCompetitionGroups.map((cg) => {
                  const isFiltered = selectedCompFilter === (cg.competitionId || cg.competitionName);
                  return (
                    <div
                      key={cg.competitionId || cg.competitionName}
                      className={`px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        isFiltered ? 'bg-blue-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs sm:text-sm text-slate-900 font-prompt truncate">
                          {cg.competitionName}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap mt-1 text-[11px] font-sarabun">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                            ประกาศผลแล้ว
                          </span>
                          <span className="text-slate-600">
                            ออกแล้ว <strong>{cg.issuedCount}</strong> / {cg.totalCount} ฉบับ (นร.+ครู)
                          </span>
                          {cg.staleCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                              ผลเปลี่ยน {cg.staleCount} ฉบับ (รออัปเดต)
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCompFilter(isFiltered ? 'ALL' : cg.competitionId || cg.competitionName)
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold font-prompt border cursor-pointer ${
                            isFiltered
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {isFiltered ? 'แสดงทุกรายการ' : 'กรองดูรายชื่อ'}
                        </button>
                        {cg.staleCount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSyncCompetitionCerts(cg)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold font-prompt cursor-pointer shadow-xs"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>อัปเดตผลในเกียรติบัตร ({cg.staleCount})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={cg.pendingCount === 0}
                          onClick={() => handleIssueCompetition(cg)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold font-prompt cursor-pointer disabled:cursor-not-allowed shadow-xs"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {cg.pendingCount > 0
                              ? `สร้างเกียรติบัตรรายการนี้ (${cg.pendingCount})`
                              : 'สร้างครบแล้ว'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Controls Strip */}
          <div className="bg-white rounded-3xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 flex-wrap">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={issueSearch}
                  onChange={(e) => setIssueSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ-สกุล, โรงเรียน, รายการ, เลขที่เกียรติบัตร..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun focus:outline-none focus:border-blue-500"
                />
              </div>

              {(certRole === 'student' || certRole === 'teacher') && publishedCompetitionGroups.length > 0 && (
                <select
                  value={selectedCompFilter}
                  onChange={(e) => setSelectedCompFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun text-slate-700 cursor-pointer max-w-xs"
                >
                  <option value="ALL">ทุกรายการที่ประกาศผลแล้ว ({publishedCompetitionGroups.length})</option>
                  {publishedCompetitionGroups.map((cg) => (
                    <option
                      key={cg.competitionId || cg.competitionName}
                      value={cg.competitionId || cg.competitionName}
                    >
                      {cg.competitionName} ({cg.issuedCount}/{cg.totalCount})
                    </option>
                  ))}
                </select>
              )}

              <select
                value={issueFilter}
                onChange={(e) => setIssueFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-sarabun text-slate-700 cursor-pointer"
              >
                <option value="all">ทั้งหมด ({roleRecipients.length})</option>
                <option value="pending">ยังไม่ออกใบ ({roleRecipients.length - roleIssuedCount})</option>
                <option value="issued">ออกใบแล้ว ({roleIssuedCount})</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {certRole === 'staff' && (
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold font-prompt cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>เพิ่มรายชื่อกรรมการดำเนินงาน</span>
                </button>
              )}

              <button
                type="button"
                disabled={filteredRecipients.filter((r) => !issuedByRecipientKey.has(r.recipientKey)).length === 0}
                onClick={handleBulkIssueRole}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:from-slate-300 disabled:to-slate-300 text-white text-xs font-bold font-prompt shadow-xs cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  ออกใบทั้งหมด ({filteredRecipients.filter((r) => !issuedByRecipientKey.has(r.recipientKey)).length} คน)
                </span>
              </button>
            </div>
          </div>

          {/* Recipients Table */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold font-prompt">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">#</th>
                    <th className="py-3 px-4 whitespace-nowrap">ชื่อ - นามสกุล</th>
                    <th className="py-3 px-4 whitespace-nowrap">โรงเรียน / สังกัด</th>
                    <th className="py-3 px-4 whitespace-nowrap">รายการแข่งขัน / หน้าที่</th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">สถานะเกียรติบัตร</th>
                    <th className="py-3 px-4 text-center whitespace-nowrap">จัดการ / ออกใบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sarabun">
                  {filteredRecipients.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 px-4 text-center text-slate-400">
                        ยังไม่มีรายชื่อผู้รับเกียรติบัตรในหมวด "{CERT_ROLE_MAP[certRole]?.label}"
                        {certRole === 'staff' && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() => setShowAddStaffModal(true)}
                              className="px-4 py-1.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-bold font-prompt cursor-pointer"
                            >
                              + เพิ่มรายชื่อคณะกรรมการดำเนินงาน
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredRecipients.map((rec, idx) => {
                      const issuedObj = issuedByRecipientKey.get(rec.recipientKey);
                      const isIssuingThis = issuingKey === rec.recipientKey;
                      return (
                        <tr
                          key={rec.recipientKey}
                          className={`transition-colors ${
                            issuedObj ? 'bg-emerald-50/25 hover:bg-emerald-50/45' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 font-prompt">
                              {rec.recipientName}
                            </div>
                            <div className="text-[11px] text-slate-500">{rec.position}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-700">{rec.schoolName || '-'}</div>
                            {rec.network && (
                              <span className="text-[11px] text-slate-500">{rec.network}</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-800">{rec.competitionName}</div>
                            {(rec.fullAwardText || rec.awardLevel) && (
                              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10.5px] font-bold">
                                {rec.fullAwardText || rec.awardLevel}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {issuedObj ? (
                              <div className="inline-flex flex-col items-center gap-0.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                  <Check className="w-3 h-3 shrink-0" />
                                  <span>ออกแล้ว • {issuedObj.certNumber}</span>
                                </span>
                                {issuedObj.downloaded && (
                                  <span className="text-[10px] text-slate-400">ดาวน์โหลดแล้ว</span>
                                )}
                              </div>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px] font-bold">
                                ยังไม่ออกใบ
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 flex-nowrap">
                              {issuedObj ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewCert(issuedObj)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold font-prompt cursor-pointer whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5 shrink-0" />
                                    <span>พรีวิว/พิมพ์</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={revokingId === issuedObj.id}
                                    onClick={() => handleRevokeCert(issuedObj)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold font-prompt cursor-pointer whitespace-nowrap disabled:opacity-50"
                                  >
                                    {revokingId === issuedObj.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                      <X className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>ยกเลิกใบ</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={Boolean(issuingKey)}
                                    onClick={() => handleIssueOne(rec)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer whitespace-nowrap disabled:opacity-50"
                                  >
                                    {isIssuingThis ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                      <Award className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>ออกใบเกียรติบัตร</span>
                                  </button>
                                  {rec.isCustomRoster && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await deleteCertStaffMember(rec.sourceId);
                                        addToast('ลบรายชื่อออกจากบัญชีแล้ว', 'info');
                                      }}
                                      className="p-1.5 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                                      title="ลบรายชื่อ"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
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

      {/* Modal: Add Extra Organizing Committee / Staff */}
      {showAddStaffModal && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => !savingStaff && setShowAddStaffModal(false)}
        >
          <form
            onSubmit={handleAddStaffSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl my-auto max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 font-prompt">
                เพิ่มรายชื่อคณะกรรมการดำเนินงาน / จัดการแข่งขัน
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStaffModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm font-sarabun">
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  ชื่อ - นามสกุล (เพิ่มรายคน)
                </label>
                <input
                  type="text"
                  value={staffSingleName}
                  onChange={(e) => setStaffSingleName(e.target.value)}
                  placeholder="เช่น นายสมพงษ์ ใจดี"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    ตำแหน่ง / ฝ่ายปฏิบัติหน้าที่
                  </label>
                  <input
                    type="text"
                    value={staffSinglePos}
                    onChange={(e) => setStaffSinglePos(e.target.value)}
                    placeholder="เช่น กรรมการฝ่ายประมวลผล"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    โรงเรียน / หน่วยงาน
                  </label>
                  <input
                    type="text"
                    value={staffSingleOrg}
                    onChange={(e) => setStaffSingleOrg(e.target.value)}
                    placeholder="เช่น โรงเรียนบ้านกุดกุง"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  หรือวางรายชื่อหลายบรรทัดพร้อมกัน (ชื่อ-สกุล, ตำแหน่ง, หน่วยงาน)
                </label>
                <textarea
                  rows={4}
                  value={staffBulkLines}
                  onChange={(e) => setStaffBulkLines(e.target.value)}
                  placeholder={'ตัวอย่าง:\nนายสมชาย ดีมาก, ประธานฝ่ายสถานที่, รร.บ้านตัวอย่าง\nนางมาลี สีสวย, กรรมการฝ่ายทะเบียน, รร.อนุบาล'}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-sarabun"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddStaffModal(false)}
                className="px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold font-prompt cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={savingStaff}
                className="px-5 py-2 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold font-prompt cursor-pointer disabled:opacity-60"
              >
                {savingStaff ? 'กำลังบันทึก...' : 'บันทึกรายชื่อ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Certificate Preview / Print / Download */}
      {previewCert && (() => {
        const previewRole = previewCert.role || certRole;
        const previewTmplKey =
          previewCert.templateKey || getCertTemplateKey(activeScope, activeNetwork, previewRole);
        const storedTmpl = certTemplates?.[previewTmplKey];
        const previewElements =
          previewTmplKey === templateKey
            ? elements
            : storedTmpl?.elements?.length
            ? storedTmpl.elements
            : getDefaultElementsForRole(previewRole, {
                stage: activeScope,
                networkName: activeNetwork,
                eventTitle: settings?.title,
              });
        const previewBg = previewTmplKey === templateKey ? background : storedTmpl?.background || null;

        return (
          <div
            className="fixed inset-0 z-[120] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden"
            onClick={() => !isExporting && setPreviewCert(null)}
          >
            <div
              className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-5xl w-full max-h-[92dvh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                <div className="min-w-0">
                  <h3 className="font-extrabold text-slate-900 font-prompt text-sm sm:text-base truncate">
                    ตัวอย่างเกียรติบัตร — {previewCert.recipientName}
                  </h3>
                  <p className="text-xs text-slate-500 font-sarabun tabular-nums">เลขที่: {previewCert.certNumber}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      printCertificateViaIframe(
                        'designer-cert-preview',
                        `เกียรติบัตร-${previewCert.certNumber}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer"
                  >
                    <Printer className="w-4 h-4 shrink-0" />
                    <span>พิมพ์ (A4)</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handlePreviewDownloadPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{isExporting ? 'กำลังสร้าง...' : 'PDF'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handlePreviewDownloadPng}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold font-prompt cursor-pointer disabled:opacity-60"
                  >
                    <Copy className="w-4 h-4 shrink-0" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewCert(null)}
                    className="p-2 rounded-full hover:bg-slate-200 text-slate-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-200/70 flex justify-center">
                <div className="overflow-x-auto max-w-full">
                  <CertCanvasRenderer
                    elements={previewElements}
                    background={previewBg}
                    certData={previewCert}
                    settings={settings}
                    elementId="designer-cert-preview"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default CertificateDesigner;
