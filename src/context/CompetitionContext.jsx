import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import * as firestoreService from '../firebase/firestore';
import { getEffectiveLocks } from '../data/mockData';
import { flattenMembersForLegacyFields, estimatePayloadKB } from '../utils/memberUtils';
import { validateDirectOfflineRep } from '../utils/offlineRepUtils';
import { useAuth } from './AuthContext';
import { applyThemeToDocument, getStoredTheme } from '../utils/themeConfig';
import { setDriveStorageConfig } from '../firebase/storageService';

export const getWorkflowKey = (stage, competitionId, network = '') =>
  stage === 'network'
    ? `network__${network}__${competitionId}`
    : `district__${competitionId}`;

export const getScheduleKey = (stage, competitionId, network = '') =>
  stage === 'network'
    ? `network__${network}__${competitionId}`
    : `district__${competitionId}`;

export const getTopScoreTieInfo = (items = []) => {
  const competed = (items || []).filter((r) => {
    const att = r?.attendanceStatus || 'competed';
    return (
      att === 'competed' &&
      r.score !== null &&
      r.score !== undefined &&
      r.score !== '' &&
      !isNaN(Number(r.score))
    );
  });
  if (competed.length < 2) {
    return {
      hasTopScoreTie: false,
      topScore: competed[0] ? Number(competed[0].score) : null,
      tiedIds: [],
      tiedTeams: [],
    };
  }
  const topScore = Math.max(...competed.map((r) => Number(r.score)));
  const tiedTeams = competed.filter((r) => Number(r.score) === topScore);
  return {
    hasTopScoreTie: tiedTeams.length > 1,
    topScore,
    tiedIds: tiedTeams.map((r) => r.id),
    tiedTeams,
  };
};

export const sortAndRankResults = (items = [], isNetwork = false) => {
  const competed = items
    .filter((r) => {
      const att = r.attendanceStatus || 'competed';
      return att === 'competed' && r.score !== null && r.score !== undefined && r.score !== '' && !isNaN(Number(r.score));
    })
    .sort((a, b) => {
      const diff = Number(b.score ?? 0) - Number(a.score ?? 0);
      if (diff !== 0) return diff;
      const manA = a.manualRank ?? 9999;
      const manB = b.manualRank ?? 9999;
      if (manA !== manB) return manA - manB;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

  const topTie = getTopScoreTieInfo(competed);
  const tiedIdSet = new Set(topTie.hasTopScoreTie ? topTie.tiedIds : []);

  const rankedCompeted = competed.map((r, i) => {
    const isTiedTop = tiedIdSet.has(r.id);
    const rank = isTiedTop ? 1 : i + 1;
    return {
      ...r,
      rank,
      isTopScoreTied: isTiedTop,
      awardLevel: firestoreService.computeAwardLevel(r.score, 'competed'),
      ...(isNetwork
        ? {
            isSelectedForDistrict: r.isTransferredToDistrict
              ? r.isSelectedForDistrict
              : !isTiedTop && rank === 1
              ? Boolean(r.isSelectedForDistrict)
              : false,
          }
        : isTiedTop
        ? { isRepresentative: false }
        : {}),
    };
  });

  const nonCompeted = items
    .filter((r) => !competed.some((c) => c.id === r.id))
    .map((r) => ({
      ...r,
      rank: null,
      isTopScoreTied: false,
      awardLevel: firestoreService.computeAwardLevel(r.score, r.attendanceStatus || 'competed'),
      ...(isNetwork ? { isSelectedForDistrict: false } : {}),
      isRepresentative: false,
    }));

  return [...rankedCompeted, ...nonCompeted];
};

const CompetitionContext = createContext(null);

export const CompetitionProvider = ({ children }) => {
  const { user, roleMeta, effectiveRoles } = useAuth();
  const reloadSeqRef = useRef(0);

  const [settings, setSettings] = useState(null);
  const [competitions, setCompetitions] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [results, setResults] = useState([]);
  const [committees, setCommittees] = useState([]);
  const [schools, setSchools] = useState([]);
  const [networkGroups, setNetworkGroups] = useState([]);
  const [networkRegistrations, setNetworkRegistrations] = useState([]);
  const [networkResults, setNetworkResults] = useState([]);
  const [scoringWorkflows, setScoringWorkflows] = useState({});
  const [changeRequests, setChangeRequests] = useState([]);
  const [competitionSchedules, setCompetitionSchedules] = useState({});
  const [networkCertTemplates, setNetworkCertTemplates] = useState({});
  const [certTemplates, setCertTemplates] = useState({});
  const [issuedCertificates, setIssuedCertificates] = useState([]);
  const [certStaffRoster, setCertStaffRoster] = useState([]);
  const [driveSecretToken, setDriveSecretToken] = useState('');
  const [loading, setLoading] = useState(true);

  // Refs & sequential write queue to prevent stale-closure race conditions on rapid score/workflow updates (P8/P9)
  const participantsRef = useRef([]);
  const resultsRef = useRef([]);
  const networkRegistrationsRef = useRef([]);
  const networkResultsRef = useRef([]);
  const scoringWorkflowsRef = useRef({});
  const writeQueueRef = useRef(Promise.resolve());

  useEffect(() => { participantsRef.current = participants; }, [participants]);
  useEffect(() => { resultsRef.current = results; }, [results]);
  useEffect(() => { networkRegistrationsRef.current = networkRegistrations; }, [networkRegistrations]);
  useEffect(() => { networkResultsRef.current = networkResults; }, [networkResults]);
  useEffect(() => { scoringWorkflowsRef.current = scoringWorkflows; }, [scoringWorkflows]);

  // Apply stored theme immediately on boot, then sync with Firestore settings.themeColor
  useEffect(() => {
    applyThemeToDocument(settings?.themeColor || getStoredTheme());
  }, [settings?.themeColor]);

  // Keep Google Drive image storage config in sync with Firestore settings.driveStorage + private driveSecretToken
  useEffect(() => {
    if (!settings?.driveStorage) {
      setDriveStorageConfig(null);
      return;
    }
    setDriveStorageConfig({
      ...settings.driveStorage,
      uploadToken: driveSecretToken || settings.driveStorage.uploadToken || '',
    });
  }, [settings?.driveStorage, driveSecretToken]);

  const enqueueWrite = useCallback((fn) => {
    const run = writeQueueRef.current.then(() => fn());
    writeQueueRef.current = run.catch(() => {});
    return run;
  }, []);

  const reloadData = useCallback(async () => {
    const seq = ++reloadSeqRef.current;
    setLoading(true);
    try {
      // Phase 1: Fast Core Metadata (reuses loaded schools for networkGroups -> eliminates duplicate reads)
      const [sets, comps, schs] = await Promise.all([
        firestoreService.getSettings(),
        firestoreService.getCompetitions(),
        firestoreService.getSchools(),
      ]);
      const nets = await firestoreService.getNetworkGroups(schs);
      if (seq !== reloadSeqRef.current) return;

      setSettings(sets);
      setDriveStorageConfig(sets?.driveStorage || null);
      setCompetitions(comps);
      setSchools(schs);
      setNetworkGroups(nets);
      setLoading(false);

      // Phase 2: Role-Scoped Operational Data (dramatically reduces Firestore reads at 3k-5k users)
      const tier = roleMeta?.tier ?? 0;
      const userNetwork = user?.network || '';
      const networkScope = user && tier >= 1 && tier <= 2 && userNetwork ? { network: userNetwork } : {};
      const partScope = user && tier === 2 && userNetwork ? { network: userNetwork } : {};
      const isLoggedIn = Boolean(user);
      const isStaff = isLoggedIn && (tier >= 2 || (effectiveRoles || []).includes('scorer'));

      const [parts, res, comms, netRegs, netRes, schedMap, wfMap, reqList, netCertMap, certTmplMap, issuedCertList, staffRosterList, driveSecretsDoc] =
        await Promise.all([
          firestoreService.getParticipants(partScope),
          isStaff
            ? firestoreService.getResults()
            : firestoreService.getPublishedResults({ stage: 'district' }),
          firestoreService.getCommittees(),
          firestoreService.getNetworkRegistrations(networkScope),
          isStaff
            ? firestoreService.getNetworkResults(networkScope)
            : firestoreService.getPublishedResults({ stage: 'network', ...(networkScope.network ? { network: networkScope.network } : {}) }),
          firestoreService.getCompetitionSchedules(),
          firestoreService.getScoringWorkflows(),
          isLoggedIn ? firestoreService.getChangeRequests() : Promise.resolve([]),
          isLoggedIn ? firestoreService.getNetworkCertTemplates(networkScope) : Promise.resolve({}),
          firestoreService.getCertTemplates(),
          firestoreService.getIssuedCertificates(partScope),
          isLoggedIn ? firestoreService.getCertStaffRoster(networkScope) : Promise.resolve([]),
          isLoggedIn ? firestoreService.getDriveSecrets() : Promise.resolve({ uploadToken: '' }),
        ]);

      if (seq !== reloadSeqRef.current) return;

      const legacyPublicToken = String(sets?.driveStorage?.uploadToken || '').trim();
      const effectiveToken = String(driveSecretsDoc?.uploadToken || legacyPublicToken || '').trim();
      setDriveSecretToken(effectiveToken);
      if (sets?.driveStorage) {
        setDriveStorageConfig({ ...sets.driveStorage, uploadToken: effectiveToken });
      }

      // One-time auto-migration for Super Admin: move legacy public uploadToken into settings/drive_secrets
      if (tier >= 4 && legacyPublicToken) {
        try {
          await firestoreService.saveDriveSecrets({ uploadToken: effectiveToken });
          await firestoreService.stripLegacyDriveTokenFromSettings();
          const { uploadToken: _removed, ...cleanPublicDrive } = sets.driveStorage;
          setSettings((prev) =>
            prev ? { ...prev, driveStorage: cleanPublicDrive } : prev
          );
        } catch (migErr) {
          console.warn('Auto-migration of Drive secret token skipped:', migErr?.message);
        }
      }

      setParticipants(parts);
      setResults(res);
      setCommittees(comms);
      setNetworkRegistrations(netRegs);
      setNetworkResults(netRes);
      setCompetitionSchedules(schedMap || {});
      setScoringWorkflows(wfMap || {});
      setChangeRequests(Array.isArray(reqList) ? reqList : []);
      setNetworkCertTemplates(netCertMap || {});
      setCertTemplates(certTmplMap || {});
      setIssuedCertificates(Array.isArray(issuedCertList) ? issuedCertList : []);
      setCertStaffRoster(Array.isArray(staffRosterList) ? staffRosterList : []);
    } catch (e) {
      console.error("Error loading competition context data:", e);
    } finally {
      if (seq === reloadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [user?.uid, user?.id, user?.network, roleMeta?.tier, effectiveRoles]);

  useEffect(() => { reloadData(); }, [reloadData]);

  // Real-time subscription to scoring_workflows (1 lightweight doc -> instant publish/confirm updates, Upgrade Item 7)
  useEffect(() => {
    const unsubscribe = firestoreService.subscribeScoringWorkflows((liveMap) => {
      if (liveMap && typeof liveMap === 'object') {
        scoringWorkflowsRef.current = liveMap;
        setScoringWorkflows(liveMap);
      }
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Merge live scoped competition results into context state without re-fetching entire collections (Upgrade Item 7)
  const mergeLiveCompetitionResults = useCallback((stage, competitionId, network = '', liveItems = []) => {
    if (!competitionId) return;
    if (stage === 'network') {
      const others = networkResultsRef.current.filter(
        (r) => !(r.competitionId === competitionId && (!network || r.network === network))
      );
      const merged = [...others, ...liveItems];
      networkResultsRef.current = merged;
      setNetworkResults(merged);
    } else {
      const others = resultsRef.current.filter((r) => r.competitionId !== competitionId);
      const merged = [...others, ...liveItems];
      resultsRef.current = merged;
      setResults(merged);
    }
  }, []);

  // ── District-level competition functions ─────────────────────
  const updateSettingsState = async (newSettings) => {
    const updated = await firestoreService.saveSettings(newSettings, settings || {});
    setSettings(updated);
    return updated;
  };

  const setCompetitionStage = async (stage, status = 'in_progress', customNote = '') => {
    let note = customNote;
    if (!note) {
      if (stage === 'network') {
        note = 'ขณะนี้ระบบกำลังดำเนินการแข่งขันในระดับกลุ่มเครือข่าย ขอให้โรงเรียนและคณะกรรมการบันทึกคะแนนและตรวจสอบรายชื่อ';
      } else if (stage === 'district') {
        note = 'ขณะนี้ระบบกำลังดำเนินการแข่งขันในระดับเขตพื้นที่การศึกษา ณ โรงเรียนอนุบาลยโสธร และโรงเรียนในสังกัด';
      } else if (stage === 'both') {
        note = 'ขณะนี้ระบบกำลังดำเนินการแข่งขันทั้งในระดับกลุ่มเครือข่ายและระดับเขตพื้นที่การศึกษา';
      }
    }
    const updates = {
      competitionStage: stage,
      competitionStatus: status,
      ...(note ? { competitionStageNote: note } : {}),
    };
    return await updateSettingsState(updates);
  };

  // ── System Access Windows & Locks (การเปิด-ปิดระบบตามกรอบเวลา) ────
  const effectiveLocks = useMemo(() => getEffectiveLocks(settings), [settings]);
  const networkSchedules = useMemo(() => settings?.networkSchedules || {}, [settings]);

  const updateSystemLocks = async (newLocks) => {
    const merged = { ...effectiveLocks, ...newLocks };
    return await updateSettingsState({ systemLocks: merged });
  };

  const toggleSystemLock = async (key, val) => {
    const nextVal = typeof val === 'boolean' ? val : !effectiveLocks[key];
    return await updateSystemLocks({ [key]: nextVal });
  };

  const setDistrictCompetitionOpen = async (isOpen) => {
    const nextOpen = !!isOpen;
    const nextLocks = {
      ...effectiveLocks,
      districtCompetitionOpen: nextOpen,
      allowTransferToDistrict: nextOpen,
      allowDistrictScoring: nextOpen,
    };
    const stage = nextOpen ? 'district' : 'network';
    const note = nextOpen
      ? 'ขณะนี้เปิดการแข่งขันระดับเขตพื้นที่การศึกษาและเปิดรับโอนตัวแทนจากการแข่งขันระดับศูนย์เครือข่ายแล้ว'
      : 'ขณะนี้ดำเนินการแข่งขันระดับศูนย์เครือข่าย (ปิดรับโอนข้อมูลระดับเขตพื้นที่ไว้ชั่วคราว จนกว่าศูนย์เครือข่ายจะแข่งขันแล้วเสร็จ)';
    return await updateSettingsState({
      competitionStage: stage,
      competitionStatus: 'in_progress',
      competitionStageNote: note,
      systemLocks: nextLocks,
    });
  };

  // Writes only networkSchedules[networkName] so Network Admins pass the scoped config rule
  const updateNetworkSchedule = async (networkName, scheduleData) => {
    if (!networkName) return null;
    const entry = {
      ...(networkSchedules[networkName] || {}),
      ...scheduleData,
      updatedAt: new Date().toISOString(),
    };
    const updated = await firestoreService.saveNetworkScheduleEntry(networkName, entry, settings || {});
    setSettings(updated);
    return updated;
  };

  const resetNetworkSchedule = async (networkName) => {
    if (!networkName) return null;
    const updated = await firestoreService.saveNetworkScheduleEntry(networkName, null, settings || {});
    setSettings(updated);
    return updated;
  };

  // Close all currently open networks back to "รอเปิด" in one atomic settings write (Super/District Admin)
  const closeAllOpenNetworks = async () => {
    const currentSchedules = settings?.networkSchedules || {};
    const nextSchedules = { ...currentSchedules };
    let closedCount = 0;
    const nowIso = new Date().toISOString();

    Object.entries(currentSchedules).forEach(([netName, cfg]) => {
      if (cfg && typeof cfg === 'object' && cfg.isCompetitionOpen) {
        nextSchedules[netName] = {
          ...cfg,
          isCompetitionOpen: false,
          allowRegistration: false,
          allowEditParticipants: false,
          stageStatus: '',
          updatedAt: nowIso,
        };
        closedCount += 1;
      }
    });

    if (closedCount === 0) return { closedCount: 0 };
    const updated = await firestoreService.saveSettings(
      { networkSchedules: nextSchedules },
      settings || {}
    );
    setSettings(updated);
    return { closedCount };
  };

  const addParticipantState = async (data) => {
    const duplicate = participants.find(
      p =>
        p.status !== 'rejected' &&
        p.competitionId === data.competitionId &&
        ((data.schoolId && p.schoolId && p.schoolId === data.schoolId) ||
          (data.schoolName && p.schoolName === data.schoolName))
    );
    if (duplicate) {
      throw new Error(`โรงเรียน ${data.schoolName || ''} มีรายชื่อในรายการแข่งขันระดับเขตนี้แล้ว (ห้ามสมัครซ้ำ)`);
    }
    const created = await firestoreService.addParticipant(data);
    setParticipants(prev => [created, ...prev]);
    return created;
  };

  const updateParticipantState = async (id, data) => {
    await firestoreService.updateParticipant(id, data);
    setParticipants(prev => prev.map(p => p.id === id ? { ...p, ...data } : p));
  };

  const deleteParticipantState = async (id) => {
    return enqueueWrite(async () => {
      const target = participantsRef.current.find((p) => p.id === id);
      if (target && target.competitionId) {
        const wfKey = getWorkflowKey('district', target.competitionId, '');
        if (scoringWorkflowsRef.current?.[wfKey]?.status === 'confirmed') {
          throw new Error('ไม่สามารถลบทีมในรายการที่ยืนยันผลเป็นทางการแล้ว กรุณายกเลิกประกาศผลก่อน');
        }
      }
      await firestoreService.deleteParticipant(id);
      const nextParts = participantsRef.current.filter((p) => p.id !== id);
      participantsRef.current = nextParts;
      setParticipants(nextParts);

      // P22: Cascade-delete orphan district results for this team
      const linkedResults = resultsRef.current.filter((r) => r.participantId === id);
      if (linkedResults.length > 0) {
        await Promise.all(linkedResults.map((r) => firestoreService.deleteResult(r.id)));
        const nextResults = resultsRef.current.filter((r) => r.participantId !== id);
        resultsRef.current = nextResults;
        setResults(nextResults);
      }

      if (target?.competitionId) {
        const remainingInComp = nextParts.filter(
          (p) => p.competitionId === target.competitionId && p.status !== 'rejected'
        );
        if (remainingInComp.length === 0) {
          const wfKey = getWorkflowKey('district', target.competitionId, '');
          if (scoringWorkflowsRef.current?.[wfKey]) {
            const resetWf = {
              ...scoringWorkflowsRef.current[wfKey],
              status: 'draft',
              updatedAt: new Date().toISOString(),
            };
            const nextMap = { ...scoringWorkflowsRef.current, [wfKey]: resetWf };
            scoringWorkflowsRef.current = nextMap;
            setScoringWorkflows(nextMap);
            await firestoreService.saveSingleScoringWorkflow(wfKey, resetWf);
          }
        } else if (linkedResults.length > 0) {
          const inGroup = resultsRef.current.filter((r) => r.competitionId === target.competitionId);
          const withRanks = sortAndRankResults(inGroup, false);
          await Promise.all(
            withRanks.map((r) =>
              firestoreService.updateResult(r.id, {
                rank: r.rank,
                awardLevel: r.awardLevel,
                ...(r.manualRank !== undefined ? { manualRank: r.manualRank } : {}),
              })
            )
          );
          const others = resultsRef.current.filter((r) => r.competitionId !== target.competitionId);
          const merged = [...others, ...withRanks];
          resultsRef.current = merged;
          setResults(merged);
        }
      }
    });
  };

  const saveResultState = async (data) => {
    return enqueueWrite(async () => {
      const created = await firestoreService.saveResult(data);
      const next = [created, ...resultsRef.current.filter((r) => r.participantId !== data.participantId)];
      resultsRef.current = next;
      setResults(next);
      return created;
    });
  };

  const updateResultState = async (id, data) => {
    return enqueueWrite(async () => {
      const computedAward =
        data.score !== undefined && !data.awardLevel
          ? firestoreService.computeAwardLevel(data.score)
          : data.awardLevel;
      const payload = computedAward ? { ...data, awardLevel: computedAward } : data;
      await firestoreService.updateResult(id, payload);
      const next = resultsRef.current.map((r) => (r.id === id ? { ...r, ...payload } : r));
      resultsRef.current = next;
      setResults(next);
    });
  };

  const deleteResultState = async (id) => {
    return enqueueWrite(async () => {
      const target = resultsRef.current.find((r) => r.id === id);
      await firestoreService.deleteResult(id);
      const next = resultsRef.current.filter((r) => r.id !== id);
      resultsRef.current = next;
      setResults(next);
      if (target?.competitionId) {
        const inGroup = next.filter((r) => r.competitionId === target.competitionId);
        const withRanks = sortAndRankResults(inGroup, false);
        await Promise.all(
          withRanks.map((r) =>
            firestoreService.updateResult(r.id, { rank: r.rank, awardLevel: r.awardLevel })
          )
        );
        const others = next.filter((r) => r.competitionId !== target.competitionId);
        const merged = [...others, ...withRanks];
        resultsRef.current = merged;
        setResults(merged);
      }
    });
  };

  const addCommitteeState = async (data) => {
    const created = await firestoreService.addCommittee(data);
    setCommittees(prev => [created, ...prev]);
    return created;
  };

  const updateCommitteeState = async (id, data) => {
    await firestoreService.updateCommittee(id, data);
    setCommittees(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
  };

  const deleteCommitteeState = async (id) => {
    await firestoreService.deleteCommittee(id);
    setCommittees(prev => prev.filter(c => c.id !== id));
  };

  const transferNetworkWinnersState = async (networkName, competitionId) => {
    if (!effectiveLocks?.districtCompetitionOpen) {
      throw new Error(effectiveLocks?.districtClosedNote || 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล');
    }
    if (!effectiveLocks?.allowTransferToDistrict) {
      throw new Error('ระบบปิดรับการโอนตัวแทนเข้าสู่ระดับเขตพื้นที่อยู่ในขณะนี้');
    }
    const res = await firestoreService.transferNetworkWinnersToDistrict(networkName, competitionId);
    await reloadData();
    return res;
  };

  // ── Competitions CRUD & Enable/Disable Toggle ─────────────────
  const enabledCompetitions = useMemo(
    () => competitions.filter(c => c.isEnabled !== false),
    [competitions]
  );

  // รายการแข่งขันที่ทางเขตพื้นที่เปิดให้ทุกโรงเรียนสมัครตรงระดับเขต (กรณีไม่มีตัวแทนเครือข่าย)
  const directDistrictCompetitions = useMemo(
    () => enabledCompetitions.filter(c => Boolean(c.allowDirectDistrictReg)),
    [enabledCompetitions]
  );

  const addCompetitionState = async (data) => {
    const created = await firestoreService.addCompetition(data);
    setCompetitions(prev => [created, ...prev]);
    return created;
  };

  const updateCompetitionState = async (id, data) => {
    await firestoreService.updateCompetition(id, data);
    setCompetitions(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
  };

  const deleteCompetitionState = async (id) => {
    await firestoreService.deleteCompetition(id);
    setCompetitions(prev => prev.filter(c => c.id !== id));
  };

  const toggleCompetitionEnabled = async (id, nextEnabled) => {
    const target = competitions.find(c => c.id === id);
    const isEnabled = typeof nextEnabled === 'boolean' ? nextEnabled : !(target?.isEnabled !== false);
    await updateCompetitionState(id, { isEnabled });
    return isEnabled;
  };

  const toggleCompetitionDirectDistrictReg = async (id, nextVal) => {
    const target = competitions.find(c => c.id === id);
    const allowDirectDistrictReg = typeof nextVal === 'boolean' ? nextVal : !Boolean(target?.allowDirectDistrictReg);
    await updateCompetitionState(id, { allowDirectDistrictReg });
    return allowDirectDistrictReg;
  };

  const bulkToggleCompetitionsEnabled = async (ids, nextEnabled) => {
    await firestoreService.bulkUpdateCompetitionsEnabled(ids, nextEnabled);
    const idSet = new Set(ids);
    setCompetitions(prev => prev.map(c => idSet.has(c.id) ? { ...c, isEnabled: nextEnabled } : c));
  };

  const resetCompetitionsToDefaultState = async () => {
    const defaults = await firestoreService.resetCompetitionsToDefault();
    setCompetitions(defaults);
    return defaults;
  };

  // ── Schools CRUD ──────────────────────────────────────────────
  const addSchoolState = async (data) => {
    const created = await firestoreService.addSchool(data);
    setSchools(prev => [...prev, created]);
    return created;
  };

  const updateSchoolState = async (id, data) => {
    await firestoreService.updateSchool(id, data);
    setSchools(prev => prev.map(s => s.id === id ? { ...s, ...data } : s));
  };

  const deleteSchoolState = async (id) => {
    await firestoreService.deleteSchool(id);
    setSchools(prev => prev.filter(s => s.id !== id));
  };

  // ── Network Groups CRUD ───────────────────────────────────────
  const addNetworkGroupState = async (name) => {
    const updated = await firestoreService.addNetworkGroup(name);
    setNetworkGroups(updated);
    return updated;
  };

  const deleteNetworkGroupState = async (name) => {
    const updated = await firestoreService.deleteNetworkGroup(name);
    setNetworkGroups(updated);
    return updated;
  };

  // ── Network-level competition functions (Firestore + LocalStorage) ─────

  // School Admin / Network Admin: ส่งลงทะเบียนระดับเครือข่าย (1 โรงเรียน = 1 ทีมต่อรายการ)
  const addNetworkRegistration = async (data) => {
    const duplicate = networkRegistrations.find(
      r =>
        r.status !== 'rejected' &&
        r.competitionId === data.competitionId &&
        ((data.schoolId && r.schoolId && r.schoolId === data.schoolId) ||
          (data.schoolName && r.schoolName === data.schoolName))
    );
    if (duplicate) {
      throw new Error(`โรงเรียน ${data.schoolName || ''} ได้สมัครรายการแข่งขันนี้ไปแล้ว (ห้ามสมัครซ้ำ)`);
    }
    const created = await firestoreService.addNetworkRegistration(data);
    setNetworkRegistrations(prev => [created, ...prev.filter(r => r.id !== created.id)]);
    return created;
  };

  // Network Admin: อนุมัติ / ปฏิเสธการลงทะเบียน หรือแก้ไขรายชื่อ/รูปถ่าย
  const updateNetworkRegistration = async (id, updates) => {
    const payload = {
      ...updates,
      ...(updates.status !== undefined
        ? { approvedAt: updates.status === 'approved' ? new Date().toISOString() : null }
        : {}),
    };
    await firestoreService.updateNetworkRegistration(id, payload);
    setNetworkRegistrations(prev =>
      prev.map(r => r.id === id ? { ...r, ...payload } : r)
    );
  };

  const deleteNetworkRegistration = async (id) => {
    return enqueueWrite(async () => {
      const target = networkRegistrationsRef.current.find((r) => r.id === id);
      if (target && target.competitionId) {
        const wfKey = getWorkflowKey('network', target.competitionId, target.network || '');
        if (scoringWorkflowsRef.current?.[wfKey]?.status === 'confirmed') {
          throw new Error('ไม่สามารถลบทีมในรายการที่ยืนยันผลเป็นทางการแล้ว กรุณายกเลิกประกาศผลก่อน');
        }
      }
      await firestoreService.deleteNetworkRegistration(id);
      const nextRegs = networkRegistrationsRef.current.filter((r) => r.id !== id);
      networkRegistrationsRef.current = nextRegs;
      setNetworkRegistrations(nextRegs);

      // P22: Cascade-delete linked network results & recalc remaining ranks
      const linkedNetResults = networkResultsRef.current.filter((r) => r.networkRegId === id);
      if (linkedNetResults.length > 0) {
        await Promise.all(linkedNetResults.map((r) => firestoreService.deleteNetworkResult(r.id)));
        const afterDel = networkResultsRef.current.filter((r) => r.networkRegId !== id);
        networkResultsRef.current = afterDel;
        setNetworkResults(afterDel);
      }

      if (target?.competitionId) {
        const remainingInComp = nextRegs.filter(
          (r) =>
            r.competitionId === target.competitionId &&
            r.network === target.network &&
            r.status !== 'rejected'
        );
        if (remainingInComp.length === 0) {
          const wfKey = getWorkflowKey('network', target.competitionId, target.network || '');
          if (scoringWorkflowsRef.current?.[wfKey]) {
            const resetWf = {
              ...scoringWorkflowsRef.current[wfKey],
              status: 'draft',
              updatedAt: new Date().toISOString(),
            };
            const nextMap = { ...scoringWorkflowsRef.current, [wfKey]: resetWf };
            scoringWorkflowsRef.current = nextMap;
            setScoringWorkflows(nextMap);
            await firestoreService.saveSingleScoringWorkflow(wfKey, resetWf);
          }
        } else if (linkedNetResults.length > 0) {
          const inGroup = networkResultsRef.current.filter(
            (r) => r.competitionId === target.competitionId && r.network === target.network
          );
          const rankedGroup = sortAndRankResults(inGroup, true);
          await Promise.all(
            rankedGroup.map((r) =>
              firestoreService.updateNetworkResult(r.id, {
                rank: r.rank,
                awardLevel: r.awardLevel,
                isSelectedForDistrict: r.isSelectedForDistrict,
              })
            )
          );
          const others = networkResultsRef.current.filter(
            (r) => !(r.competitionId === target.competitionId && r.network === target.network)
          );
          const merged = [...others, ...rankedGroup];
          networkResultsRef.current = merged;
          setNetworkResults(merged);
        }
      }
    });
  };

  // Network Admin / Scorer: บันทึกผลคะแนน / อัปเดตผล (queued เพื่อป้องกัน race condition เมื่อกรอกคะแนนติดกัน)
  const saveNetworkResult = async (data) => {
    return enqueueWrite(async () => {
      const attendanceStatus = data.attendanceStatus || 'competed';
      const awardLevel = firestoreService.computeAwardLevel(data.score, attendanceStatus);
      const saved = await firestoreService.saveNetworkResult({ ...data, attendanceStatus, awardLevel });

      const updatedAll = [
        saved,
        ...networkResultsRef.current.filter(
          (r) => r.id !== saved.id && r.networkRegId !== data.networkRegId
        ),
      ];

      // Auto-rank within the same competitionId + network
      const inGroup = updatedAll.filter(
        (r) => r.competitionId === saved.competitionId && r.network === saved.network
      );
      const rankedGroup = sortAndRankResults(inGroup, true);

      await Promise.all(
        rankedGroup.map((r) =>
          firestoreService.updateNetworkResult(r.id, {
            rank: r.rank,
            awardLevel: r.awardLevel,
            isSelectedForDistrict: r.isSelectedForDistrict,
          })
        )
      );

      const others = updatedAll.filter(
        (r) => !(r.competitionId === saved.competitionId && r.network === saved.network)
      );
      const merged = [...others, ...rankedGroup];
      networkResultsRef.current = merged;
      setNetworkResults(merged);
      return rankedGroup.find((r) => r.id === saved.id) || saved;
    });
  };

  // Network Admin: เลือก/ยกเลิกเลือกตัวแทนระดับเขต (เฉพาะชนะเลิศอันดับ 1 และต้องไม่มีคะแนนสูงสุดเท่ากัน)
  const toggleSelectForDistrict = async (netresId, selected) => {
    const currentList = networkResultsRef.current || networkResults;
    const target = currentList.find((r) => r.id === netresId);
    if (!target) return;

    const sameCompGroup = currentList.filter(
      (r) => r.competitionId === target.competitionId && r.network === target.network
    );
    if (selected) {
      const topTie = getTopScoreTieInfo(sameCompGroup);
      if (topTie.hasTopScoreTie) {
        throw new Error(
          'ไม่สามารถเลือกตัวแทนเขตฯ ได้ เนื่องจากมีทีมได้คะแนนอันดับ 1 เท่ากัน กรุณาปรับคะแนนให้มีผู้ชนะอันดับ 1 เพียง 1 ทีมก่อน'
        );
      }
      if ((target.attendanceStatus || 'competed') !== 'competed' || target.rank !== 1) {
        throw new Error('คัดเลือกเป็นตัวแทนระดับเครือข่ายได้เฉพาะโรงเรียนที่เข้าแข่งขันและชนะเลิศ (อันดับ 1) เท่านั้น');
      }
    }

    await firestoreService.updateNetworkResult(netresId, {
      isSelectedForDistrict: selected,
      repDeclined: !selected,
    });
    const nextList = currentList.map((r) =>
      r.id === netresId
        ? { ...r, isSelectedForDistrict: selected, repDeclined: !selected }
        : r
    );
    networkResultsRef.current = nextList;
    setNetworkResults(nextList);

    if (isCompetitionPublished('network', target.competitionId, target.network || '')) {
      await firestoreService
        .syncPublishedResultsForCompetition('network', target.competitionId, target.network || '', nextList)
        .catch((err) => {
          console.warn('Warning: failed to sync publishedResults after representative selection:', err);
        });
    }
  };

  const updateNetworkResultState = async (id, data) => {
    const att = data.attendanceStatus;
    const computedAward =
      att || data.score !== undefined
        ? firestoreService.computeAwardLevel(data.score, att || 'competed')
        : data.awardLevel;
    const payload = computedAward !== undefined ? { ...data, awardLevel: computedAward } : data;
    await firestoreService.updateNetworkResult(id, payload);
    setNetworkResults(prev => prev.map(r => r.id === id ? { ...r, ...payload } : r));
  };

  const deleteNetworkResultState = async (id) => {
    return enqueueWrite(async () => {
      const target = networkResultsRef.current.find((r) => r.id === id);
      await firestoreService.deleteNetworkResult(id);
      const afterDel = networkResultsRef.current.filter((r) => r.id !== id);
      networkResultsRef.current = afterDel;
      setNetworkResults(afterDel);
      if (target?.competitionId) {
        const inGroup = afterDel.filter(
          (r) => r.competitionId === target.competitionId && r.network === target.network
        );
        const rankedGroup = sortAndRankResults(inGroup, true);
        await Promise.all(
          rankedGroup.map((r) =>
            firestoreService.updateNetworkResult(r.id, {
              rank: r.rank,
              awardLevel: r.awardLevel,
              isSelectedForDistrict: r.isSelectedForDistrict,
            })
          )
        );
        const others = afterDel.filter(
          (r) => !(r.competitionId === target.competitionId && r.network === target.network)
        );
        const merged = [...others, ...rankedGroup];
        networkResultsRef.current = merged;
        setNetworkResults(merged);
      }
    });
  };

  // Auto-rank: จัดอันดับผลใหม่ตามคะแนน (ยกเว้นไม่มาแข่ง/ตัดสิทธิ์ และรองรับ manualRank เมื่อคะแนนเท่ากัน)
  const recalcNetworkRanks = async (competitionId, network, overrideList = null) => {
    return enqueueWrite(async () => {
      const source = overrideList || networkResultsRef.current;
      const inGroup = source.filter(
        (r) => r.competitionId === competitionId && r.network === network
      );
      const withRanks = sortAndRankResults(inGroup, true);

      await Promise.all(
        withRanks.map((r) =>
          firestoreService.updateNetworkResult(r.id, {
            rank: r.rank,
            awardLevel: r.awardLevel,
            isSelectedForDistrict: r.isSelectedForDistrict,
            ...(r.manualRank !== undefined ? { manualRank: r.manualRank } : {}),
          })
        )
      );

      const others = source.filter(
        (r) => !(r.competitionId === competitionId && r.network === network)
      );
      const merged = [...others, ...withRanks];
      networkResultsRef.current = merged;
      setNetworkResults(merged);
    });
  };

  const recalcDistrictRanks = async (competitionId, overrideList = null) => {
    return enqueueWrite(async () => {
      const source = overrideList || resultsRef.current;
      const inGroup = source.filter((r) => r.competitionId === competitionId);
      const withRanks = sortAndRankResults(inGroup, false);

      await Promise.all(
        withRanks.map((r) =>
          firestoreService.updateResult(r.id, {
            rank: r.rank,
            awardLevel: r.awardLevel,
            ...(r.manualRank !== undefined ? { manualRank: r.manualRank } : {}),
          })
        )
      );

      const others = source.filter((r) => r.competitionId !== competitionId);
      const merged = [...others, ...withRanks];
      resultsRef.current = merged;
      setResults(merged);
    });
  };

  // Scoring Workflow & Audit Log per competition (queued to prevent dropped history entries on rapid saves)
  const updateScoringWorkflow = async (stage, competitionId, network = '', patch = {}, auditEntry = null) => {
    return enqueueWrite(async () => {
      const key = getWorkflowKey(stage, competitionId, network);
      const currentMap = scoringWorkflowsRef.current || {};
      const prevWf = currentMap[key] || {
        status: 'draft',
        noteToAdmin: '',
        adminReturnNote: '',
        history: [],
      };
      const nextHistory = auditEntry
        ? [
            {
              at: new Date().toISOString(),
              ...auditEntry,
            },
            ...(prevWf.history || []),
          ].slice(0, 100)
        : prevWf.history || [];

      const nextWf = {
        ...prevWf,
        ...patch,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      };
      const nextMap = { ...currentMap, [key]: nextWf };
      scoringWorkflowsRef.current = nextMap;
      setScoringWorkflows(nextMap);
      await firestoreService.saveSingleScoringWorkflow(key, nextWf);

      // Keep public-safe `publishedResults` projection strictly in sync (Upgrade Item 5)
      const isNowPublished = nextWf.status === 'published' || nextWf.status === 'confirmed';
      const wasPublished = prevWf.status === 'published' || prevWf.status === 'confirmed';
      const netScope = stage === 'network' ? network : '';
      if (isNowPublished) {
        // Approach 1: Auto-select sole Rank #1 winner as Network Representative on publish (unless tied or explicitly declined)
        if (stage === 'network' && !wasPublished) {
          const currentNetList = networkResultsRef.current || [];
          const sameCompGroup = currentNetList.filter(
            (r) => r.competitionId === competitionId && (r.network || '') === netScope
          );
          if (!getTopScoreTieInfo(sameCompGroup).hasTopScoreTie) {
            const winner = sameCompGroup.find(
              (r) => (r.attendanceStatus || 'competed') === 'competed' && r.rank === 1
            );
            if (
              winner &&
              !winner.isSelectedForDistrict &&
              !winner.isTransferredToDistrict &&
              winner.repDeclined !== true
            ) {
              await firestoreService
                .updateNetworkResult(winner.id, { isSelectedForDistrict: true, repDeclined: false })
                .catch((err) => {
                  console.warn('Warning: failed to auto-select rank #1 winner on publish:', err);
                });
              const updatedNetList = currentNetList.map((r) =>
                r.id === winner.id ? { ...r, isSelectedForDistrict: true, repDeclined: false } : r
              );
              networkResultsRef.current = updatedNetList;
              setNetworkResults(updatedNetList);
            }
          }
        }
        const sourceList = stage === 'network' ? networkResultsRef.current : resultsRef.current;
        await firestoreService.syncPublishedResultsForCompetition(stage, competitionId, netScope, sourceList).catch((err) => {
          console.warn('Warning: failed to sync publishedResults:', err);
        });
      } else if (wasPublished) {
        await firestoreService.unpublishResultsForCompetition(stage, competitionId, netScope).catch((err) => {
          console.warn('Warning: failed to unpublish publishedResults:', err);
        });
      }
      return nextWf;
    });
  };

  const isCompetitionOfficiallyConfirmed = useCallback(
    (stage, competitionId, network = '') => {
      const key = getWorkflowKey(stage, competitionId, network);
      return scoringWorkflows[key]?.status === 'confirmed';
    },
    [scoringWorkflows]
  );

  const isCompetitionPublished = useCallback(
    (stage, competitionId, network = '') => {
      const key = getWorkflowKey(stage, competitionId, network);
      const st = scoringWorkflows?.[key]?.status;
      return st === 'published' || st === 'confirmed';
    },
    [scoringWorkflows]
  );

  const publishCompetitionResult = async (stage, competitionId, network = '', actorName = 'แอดมิน') => {
    const netScope = stage === 'network' ? network : '';
    const rawSource = stage === 'network' ? networkResultsRef.current : resultsRef.current;
    const sameCompGroup = (rawSource || []).filter(
      (r) =>
        r.competitionId === competitionId &&
        (stage !== 'network' || (r.network || '') === netScope)
    );
    const topTie = getTopScoreTieInfo(sameCompGroup);
    if (topTie.hasTopScoreTie) {
      throw new Error(
        `ไม่สามารถประกาศผลได้ เนื่องจากมี ${topTie.tiedTeams.length} ทีมได้คะแนนอันดับ 1 เท่ากัน (${topTie.topScore} คะแนน) กรุณาปรับคะแนนให้มีผู้ชนะอันดับ 1 เพียงทีมเดียวก่อน`
      );
    }

    if (stage === 'network') {
      await recalcNetworkRanks(competitionId, netScope);
    } else {
      await recalcDistrictRanks(competitionId);
    }
    const nowIso = new Date().toISOString();
    return await updateScoringWorkflow(
      stage,
      competitionId,
      netScope,
      {
        status: 'published',
        publishedAt: nowIso,
        publishedBy: actorName,
        unpublishedAt: null,
      },
      {
        by: actorName,
        action: 'ประกาศผลการแข่งขัน',
        detail: 'ตรวจสอบความถูกต้องและประกาศผลต่อสาธารณะแล้ว',
      }
    );
  };

  const unpublishCompetitionResult = async (
    stage,
    competitionId,
    network = '',
    actorName = 'แอดมิน',
    reason = ''
  ) => {
    const netScope = stage === 'network' ? network : '';
    const nowIso = new Date().toISOString();
    return await updateScoringWorkflow(
      stage,
      competitionId,
      netScope,
      {
        status: 'draft',
        unpublishedAt: nowIso,
        unpublishedBy: actorName,
        unpublishReason: reason,
      },
      {
        by: actorName,
        action: 'ยกเลิกประกาศผล',
        detail: reason || 'ยกเลิกประกาศผลเพื่อตรวจสอบ/แก้ไขคะแนน',
      }
    );
  };

  // Change Requests / Petitions (คำร้องแก้ไขคำสะกด / เปลี่ยนตัว / เพิ่มสมาชิก)
  const addChangeRequest = async (data) => {
    const nowIso = new Date().toISOString();
    const newReq = {
      id: `req-${Date.now()}`,
      status: 'pending',
      requestedAt: nowIso,
      history: [
        {
          at: nowIso,
          by: data.requestedBy || 'โรงเรียน',
          action: 'ยื่นคำร้อง',
          detail: data.reason || '',
        },
      ],
      ...data,
    };
    const serverList = await firestoreService.upsertChangeRequest(newReq);
    setChangeRequests(serverList);
    return newReq;
  };

  const approveChangeRequest = async (reqId, reviewerName = 'แอดมิน', reviewNote = '') => {
    const req = changeRequests.find(r => r.id === reqId);
    if (!req) throw new Error('ไม่พบคำร้องที่ต้องการอนุมัติ');

    // P3: Enforce official-confirmation lock even for previously submitted substitution/add petitions
    const wfKey = getWorkflowKey(req.stage || 'network', req.competitionId, req.stage === 'network' ? req.network || '' : '');
    const isConfirmed = scoringWorkflowsRef.current?.[wfKey]?.status === 'confirmed';
    if (isConfirmed && req.type !== 'spelling') {
      throw new Error(
        'ไม่สามารถอนุมัติคำร้องเปลี่ยนตัวหรือเพิ่มสมาชิกได้ เนื่องจากรายการนี้ยืนยันผลเป็นทางการแล้ว (อนุมัติได้เฉพาะคำร้องแก้ไขคำสะกดเท่านั้น)'
      );
    }

    const nowIso = new Date().toISOString();

    const flattened = flattenMembersForLegacyFields(
      req.newStudents || [],
      req.newTeachers || []
    );

    const historyEntry = {
      at: nowIso,
      by: reviewerName,
      type: req.type,
      detail: `${req.typeLabel || req.type}: ${req.summaryLine || ''}`,
    };

    if (req.stage === 'network') {
      const existingReg = networkRegistrations.find(r => r.id === req.entryId);
      const nextEntryHistory = [historyEntry, ...(existingReg?.changeHistory || [])];
      await updateNetworkRegistration(req.entryId, {
        ...flattened,
        changeHistory: nextEntryHistory,
        lastModifiedBy: reviewerName,
        lastModifiedAt: nowIso,
      });

      const matchingNetRes = networkResults.filter(nr => nr.networkRegId === req.entryId);
      for (const nr of matchingNetRes) {
        await updateNetworkResultState(nr.id, {
          studentName: flattened.studentName,
          teacherName: flattened.teacherName,
        });
      }
    } else {
      const existingPart = participants.find(p => p.id === req.entryId);
      const nextEntryHistory = [historyEntry, ...(existingPart?.changeHistory || [])];
      await updateParticipantState(req.entryId, {
        ...flattened,
        changeHistory: nextEntryHistory,
        lastModifiedBy: reviewerName,
        lastModifiedAt: nowIso,
      });

      const matchingDistRes = results.filter(dr => dr.participantId === req.entryId);
      for (const dr of matchingDistRes) {
        await updateResultState(dr.id, {
          studentName: flattened.studentName,
          teacherName: flattened.teacherName,
        });
      }
    }

    const updatedReq = {
      ...req,
      status: 'approved',
      reviewedBy: reviewerName,
      reviewedAt: nowIso,
      reviewNote,
      history: [
        { at: nowIso, by: reviewerName, action: 'อนุมัติและอัปเดตข้อมูลแล้ว', detail: reviewNote || 'สำเร็จ' },
        ...(req.history || []),
      ],
    };
    const serverList = await firestoreService.upsertChangeRequest(updatedReq);
    setChangeRequests(serverList);
  };

  const rejectChangeRequest = async (reqId, reviewerName = 'แอดมิน', reviewNote = '') => {
    const req = changeRequests.find((r) => r.id === reqId);
    if (!req) return;
    const nowIso = new Date().toISOString();
    const updatedReq = {
      ...req,
      status: 'rejected',
      reviewedBy: reviewerName,
      reviewedAt: nowIso,
      reviewNote,
      history: [
        { at: nowIso, by: reviewerName, action: 'ไม่อนุมัติคำร้อง', detail: reviewNote || '' },
        ...(req.history || []),
      ],
    };
    const serverList = await firestoreService.upsertChangeRequest(updatedReq);
    setChangeRequests(serverList);
  };

  const deleteChangeRequest = async (reqId) => {
    const serverList = await firestoreService.removeChangeRequest(reqId);
    setChangeRequests(serverList);
  };

  // Per-Competition Schedules & Venues (atomic per-key merge)
  const saveCompetitionSchedule = async (stage, competitionId, network = '', patch = {}) => {
    const key = getScheduleKey(stage, competitionId, network);
    const updatedEntry = {
      ...(competitionSchedules[key] || {}),
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const nextMap = { ...competitionSchedules, [key]: updatedEntry };
    setCompetitionSchedules(nextMap);
    await firestoreService.mergeCompetitionSchedules({ [key]: updatedEntry });
    return updatedEntry;
  };

  const bulkSaveCompetitionSchedules = async (entries = []) => {
    const partial = {};
    const nowIso = new Date().toISOString();
    entries.forEach(({ stage, competitionId, network = '', patch }) => {
      const key = getScheduleKey(stage, competitionId, network);
      partial[key] = { ...(competitionSchedules[key] || {}), ...patch, updatedAt: nowIso };
    });
    const nextMap = { ...competitionSchedules, ...partial };
    setCompetitionSchedules(nextMap);
    await firestoreService.mergeCompetitionSchedules(partial);
    return nextMap;
  };

  // Network Admin: โอนตัวแทนที่เลือก (เฉพาะชนะเลิศอันดับ 1 และเข้าแข่งจริง) เข้าสู่ระดับเขตจริง
  // รองรับทั้งโอนทั้งหมดในกลุ่มเครือข่าย หรือโอนเฉพาะรายการแข่งขัน (competitionId)
  const transferSelectedToDistrict = async (network, competitionId = null) => {
    if (!effectiveLocks?.districtCompetitionOpen) {
      throw new Error(effectiveLocks?.districtClosedNote || 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล');
    }
    if (!effectiveLocks?.allowTransferToDistrict) {
      throw new Error('ระบบปิดรับการโอนตัวแทนเข้าสู่ระดับเขตพื้นที่อยู่ในขณะนี้');
    }
    const toTransfer = networkResults.filter(
      r =>
        r.network === network &&
        (r.attendanceStatus || 'competed') === 'competed' &&
        r.rank === 1 &&
        r.isSelectedForDistrict &&
        !r.isTransferredToDistrict &&
        (!competitionId || r.competitionId === competitionId)
    );

    let transferredCount = 0;
    let skippedCount = 0;
    const transferredIds = [];

    for (const resItem of toTransfer) {
      const reg = networkRegistrations.find(rg => rg.id === resItem.networkRegId);
      const duplicate = participants.find(
        p =>
          p.sourceNetworkRegId === resItem.networkRegId ||
          (p.competitionId === resItem.competitionId &&
            p.studentName === resItem.studentName &&
            p.schoolName === resItem.schoolName)
      );

      if (duplicate) {
        if (duplicate.status === 'rejected') {
          const nowIso = new Date().toISOString();
          await updateParticipantState(duplicate.id, {
            competitionName: resItem.competitionName,
            competitionCode: reg?.competitionCode || duplicate.competitionCode || '',
            group: reg?.group || duplicate.group || '',
            schoolName: resItem.schoolName,
            network: resItem.network,
            studentName: resItem.studentName,
            studentLevel: reg?.studentLevel || duplicate.studentLevel || '',
            teacherName: resItem.teacherName || reg?.teacherName || '',
            teacherPhone: reg?.teacherPhone || '',
            phone: reg?.teacherPhone || '',
            students: reg?.students || [],
            teachers: reg?.teachers || [],
            status: 'pending',
            districtApprovalStatus: 'pending',
            districtRejectReason: '',
            networkScore: resItem.score,
            networkRank: resItem.rank,
            networkAward: resItem.awardLevel,
            transferredFromNetwork: resItem.network,
            transferredAt: nowIso,
          });
          transferredCount += 1;
        } else {
          skippedCount += 1;
        }
      } else {
        await addParticipantState({
          id: `dist-${resItem.networkRegId}`,
          competitionId: resItem.competitionId,
          competitionName: resItem.competitionName,
          competitionCode: reg?.competitionCode || '',
          group: reg?.group || '',
          schoolId: reg?.schoolId || '',
          schoolName: resItem.schoolName,
          network: resItem.network,
          studentName: resItem.studentName,
          studentLevel: reg?.studentLevel || '',
          teacherName: resItem.teacherName || reg?.teacherName || '',
          teacherPhone: reg?.teacherPhone || '',
          phone: reg?.teacherPhone || '',
          students: reg?.students || [],
          teachers: reg?.teachers || [],
          status: 'pending',
          districtApprovalStatus: 'pending',
          districtRejectReason: '',
          stage: 'district',
          sourceNetworkRegId: resItem.networkRegId,
          sourceNetworkResultId: resItem.id,
          networkScore: resItem.score,
          networkRank: resItem.rank,
          networkAward: resItem.awardLevel,
          transferredFromNetwork: resItem.network,
          transferredAt: new Date().toISOString(),
        });
        transferredCount += 1;
      }

      const transferredAt = new Date().toISOString();
      await firestoreService.updateNetworkResult(resItem.id, {
        isTransferredToDistrict: true,
        transferredAt,
        districtReturnNote: '',
      });
      transferredIds.push({ id: resItem.id, transferredAt });
    }

    if (transferredIds.length > 0) {
      const idMap = new Map(transferredIds.map(x => [x.id, x.transferredAt]));
      const nextNetResults = (networkResultsRef.current || networkResults).map(r =>
        idMap.has(r.id)
          ? { ...r, isTransferredToDistrict: true, transferredAt: idMap.get(r.id), districtReturnNote: '' }
          : r
      );
      networkResultsRef.current = nextNetResults;
      setNetworkResults(nextNetResults);

      const affectedCompIds = [
        ...new Set(
          toTransfer
            .filter(item => idMap.has(item.id))
            .map(item => item.competitionId)
            .filter(Boolean)
        ),
      ];
      for (const compId of affectedCompIds) {
        if (isCompetitionPublished('network', compId, network || '')) {
          await firestoreService
            .syncPublishedResultsForCompetition('network', compId, network || '', nextNetResults)
            .catch((err) => {
              console.warn('Warning: failed to sync publishedResults after transfer:', err);
            });
        }
      }
    }

    return { transferredCount, skippedCount };
  };

  // Network Admin: กรอกตัวแทนตรง 1 ขั้นตอน (กรณีแข่งนอกระบบแล้วไม่มีข้อมูลในระบบ)
  // สร้างรายการสมัครที่อนุมัติแล้ว + ผลคะแนนอันดับ 1 (พร้อมโอน) และโอนเข้าเขตทันทีได้หากเขตเปิดรับโอน
  const registerDirectNetworkRepresentative = async ({
    network,
    competition,
    school,
    students = [],
    teachers = [],
    teacherPhone = '',
    scoreInput = '',
    transferNow = false,
  }) => {
    const check = validateDirectOfflineRep({
      network,
      competition,
      school,
      students,
      scoreInput,
      existingResults: networkResultsRef.current,
      existingRegs: networkRegistrationsRef.current,
    });
    if (!check.ok) {
      throw new Error(check.error);
    }

    const flattened = flattenMembersForLegacyFields(students, teachers);
    if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
      throw new Error('ขนาดรูปภาพรวมในทีมเกิน 850 KB กรุณาใช้รูปที่เล็กลง');
    }

    const compName = competition.name
      ? `${competition.name}${competition.level ? ` (${competition.level})` : ''}`
      : 'ไม่ระบุรายการ';

    const createdReg = await firestoreService.addNetworkRegistration({
      competitionId: competition.id,
      competitionCode: competition.code || '',
      competitionName: compName,
      group: competition.group || '',
      level: competition.level || '',
      network,
      schoolId: school.id || '',
      schoolName: school.name,
      teacherPhone: String(teacherPhone || '').trim(),
      status: 'approved',
      directOfflineEntry: true,
      ...flattened,
    });

    setNetworkRegistrations((prev) => {
      const next = [createdReg, ...prev.filter((r) => r.id !== createdReg.id)];
      networkRegistrationsRef.current = next;
      return next;
    });

    const createdRes = await firestoreService.saveNetworkResult({
      id: `netres-${createdReg.id}`,
      networkRegId: createdReg.id,
      competitionId: competition.id,
      competitionName: compName,
      network,
      schoolId: school.id || '',
      schoolName: school.name,
      studentName: flattened.studentName,
      teacherName: flattened.teacherName,
      score: check.numericScore,
      scoreIsDefault: check.scoreIsDefault,
      attendanceStatus: 'competed',
      rank: 1,
      isSelectedForDistrict: true,
      isTransferredToDistrict: false,
      directOfflineEntry: true,
    });

    setNetworkResults((prev) => {
      const next = [createdRes, ...prev.filter((r) => r.id !== createdRes.id)];
      networkResultsRef.current = next;
      return next;
    });

    if (!transferNow) {
      return { registration: createdReg, result: createdRes, transferred: false };
    }

    const canTransferNow =
      Boolean(effectiveLocks?.districtCompetitionOpen) &&
      Boolean(effectiveLocks?.allowTransferToDistrict);
    if (!canTransferNow) {
      return {
        registration: createdReg,
        result: createdRes,
        transferred: false,
        transferSkippedBecauseLocked: true,
      };
    }

    const transferredAt = new Date().toISOString();
    await addParticipantState({
      id: `dist-${createdReg.id}`,
      competitionId: competition.id,
      competitionName: compName,
      competitionCode: competition.code || '',
      group: competition.group || '',
      schoolId: school.id || '',
      schoolName: school.name,
      network,
      studentName: flattened.studentName,
      studentLevel: flattened.studentLevel || competition.level || '',
      teacherName: flattened.teacherName,
      teacherPhone: String(teacherPhone || '').trim(),
      phone: String(teacherPhone || '').trim(),
      students: flattened.students,
      teachers: flattened.teachers,
      status: 'pending',
      districtApprovalStatus: 'pending',
      districtRejectReason: '',
      stage: 'district',
      sourceNetworkRegId: createdReg.id,
      sourceNetworkResultId: createdRes.id,
      networkScore: createdRes.score,
      networkRank: 1,
      networkAward: createdRes.awardLevel,
      transferredFromNetwork: network,
      transferredAt,
      directOfflineEntry: true,
    });

    await firestoreService.updateNetworkResult(createdRes.id, {
      isTransferredToDistrict: true,
      transferredAt,
      districtReturnNote: '',
    });

    const transferredRes = {
      ...createdRes,
      isTransferredToDistrict: true,
      transferredAt,
      districtReturnNote: '',
    };
    setNetworkResults((prev) => {
      const next = prev.map((r) => (r.id === createdRes.id ? transferredRes : r));
      networkResultsRef.current = next;
      return next;
    });

    return { registration: createdReg, result: transferredRes, transferred: true };
  };

  // เขตพื้นที่ตรวจสอบอนุมัติตัวแทน / ส่งกลับเครือข่าย (อิสระจากฝั่งเครือข่าย)
  const approveDistrictParticipant = async (participantId, reviewerName = 'แอดมินเขตพื้นที่') => {
    const nowIso = new Date().toISOString();
    return await updateParticipantState(participantId, {
      status: 'approved',
      districtApprovalStatus: 'approved',
      districtApprovedBy: reviewerName,
      districtApprovedAt: nowIso,
      districtRejectReason: '',
    });
  };

  const approveDistrictCompetitionParticipants = async (competitionId, reviewerName = 'แอดมินเขตพื้นที่') => {
    const pendingList = (participants || []).filter(
      (p) => p.competitionId === competitionId && p.status === 'pending'
    );
    const nowIso = new Date().toISOString();
    for (const item of pendingList) {
      await updateParticipantState(item.id, {
        status: 'approved',
        districtApprovalStatus: 'approved',
        districtApprovedBy: reviewerName,
        districtApprovedAt: nowIso,
        districtRejectReason: '',
      });
    }
    return pendingList.length;
  };

  const returnDistrictParticipantToNetwork = async (
    participantId,
    reason = '',
    reviewerName = 'แอดมินเขตพื้นที่'
  ) => {
    const target = (participants || []).find((p) => p.id === participantId);
    const nowIso = new Date().toISOString();
    await updateParticipantState(participantId, {
      status: 'rejected',
      districtApprovalStatus: 'rejected',
      districtRejectReason: reason,
      districtReviewedBy: reviewerName,
      districtReviewedAt: nowIso,
    });

    if (target?.sourceNetworkResultId) {
      await firestoreService.updateNetworkResult(target.sourceNetworkResultId, {
        isTransferredToDistrict: false,
        districtReturnNote: reason || 'ส่งกลับจากเขตพื้นที่เพื่อตรวจสอบ/แก้ไข',
        districtReturnedAt: nowIso,
      });
      setNetworkResults((prev) =>
        prev.map((r) =>
          r.id === target.sourceNetworkResultId
            ? {
                ...r,
                isTransferredToDistrict: false,
                districtReturnNote: reason || 'ส่งกลับจากเขตพื้นที่เพื่อตรวจสอบ/แก้ไข',
                districtReturnedAt: nowIso,
              }
            : r
        )
      );
    }
    return true;
  };

  const saveNetworkCertTemplateState = async (networkName, templateData) => {
    if (!networkName) return null;
    const saved = await firestoreService.saveNetworkCertTemplate(networkName, templateData);
    if (saved) {
      setNetworkCertTemplates((prev) => ({ ...prev, [networkName]: saved }));
    }
    return saved;
  };

  const resetNetworkCertTemplateState = async (networkName) => {
    if (!networkName) return false;
    await firestoreService.resetNetworkCertTemplate(networkName);
    setNetworkCertTemplates((prev) => {
      const next = { ...prev };
      delete next[networkName];
      return next;
    });
    return true;
  };

  // Upgraded Canvas Certificate System (4 recipient roles across District & Network)
  const saveCertTemplateState = async (templateKey, data) => {
    const saved = await firestoreService.saveCertTemplate(templateKey, data);
    if (saved) {
      setCertTemplates((prev) => ({ ...prev, [templateKey]: saved }));
    }
    return saved;
  };

  const issueCertificateState = async (data) => {
    const created = await firestoreService.issueCertificateRecord(data);
    setIssuedCertificates((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
    return created;
  };

  const revokeIssuedCertificateState = async (certId) => {
    await firestoreService.deleteIssuedCertificate(certId);
    setIssuedCertificates((prev) => prev.filter((c) => c.id !== certId));
    return true;
  };

  const markCertificateDownloadedState = async (certId) => {
    await firestoreService.markIssuedCertificateDownloaded(certId);
    const nowIso = new Date().toISOString();
    setIssuedCertificates((prev) =>
      prev.map((c) => (c.id === certId ? { ...c, downloaded: true, downloadedAt: nowIso } : c))
    );
    return true;
  };

  const addCertStaffMemberState = async (data) => {
    const created = await firestoreService.addCertStaffMember(data);
    setCertStaffRoster((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
    return created;
  };

  const deleteCertStaffMemberState = async (id) => {
    await firestoreService.deleteCertStaffMember(id);
    setCertStaffRoster((prev) => prev.filter((s) => s.id !== id));
    return true;
  };

  return (
    <CompetitionContext.Provider
      value={{
        settings,
        competitions,
        enabledCompetitions,
        directDistrictCompetitions,
        participants,
        results,
        committees,
        schools,
        networkGroups,
        loading,
        reloadData,
        updateSettings: updateSettingsState,
        setCompetitionStage,
        addCompetition: addCompetitionState,
        updateCompetition: updateCompetitionState,
        deleteCompetition: deleteCompetitionState,
        toggleCompetitionEnabled,
        toggleCompetitionDirectDistrictReg,
        bulkToggleCompetitionsEnabled,
        resetCompetitionsToDefault: resetCompetitionsToDefaultState,
        addSchool: addSchoolState,
        updateSchool: updateSchoolState,
        deleteSchool: deleteSchoolState,
        addNetworkGroup: addNetworkGroupState,
        deleteNetworkGroup: deleteNetworkGroupState,
        addParticipant: addParticipantState,
        updateParticipant: updateParticipantState,
        deleteParticipant: deleteParticipantState,
        saveResult: saveResultState,
        updateResult: updateResultState,
        deleteResult: deleteResultState,
        addCommittee: addCommitteeState,
        updateCommittee: updateCommitteeState,
        deleteCommittee: deleteCommitteeState,
        // System Access Windows & Locks (การเปิด-ปิดระบบ)
        systemLocks: effectiveLocks,
        updateSystemLocks,
        toggleSystemLock,
        setDistrictCompetitionOpen,
        networkSchedules,
        updateNetworkSchedule,
        resetNetworkSchedule,
        closeAllOpenNetworks,

        // Network-level
        networkRegistrations,
        networkResults,
        addNetworkRegistration,
        updateNetworkRegistration,
        deleteNetworkRegistration,
        saveNetworkResult,
        updateNetworkResult: updateNetworkResultState,
        deleteNetworkResult: deleteNetworkResultState,
        toggleSelectForDistrict,
        transferSelectedToDistrict,
        registerDirectNetworkRepresentative,
        approveDistrictParticipant,
        approveDistrictCompetitionParticipants,
        returnDistrictParticipantToNetwork,
        recalcNetworkRanks,
        recalcDistrictRanks,

        // Scoring Workflows & Audit Logs
        scoringWorkflows,
        updateScoringWorkflow,
        isCompetitionOfficiallyConfirmed,
        isCompetitionPublished,
        publishCompetitionResult,
        unpublishCompetitionResult,
        mergeLiveCompetitionResults,

        // Change Requests / Petitions
        changeRequests,
        addChangeRequest,
        approveChangeRequest,
        rejectChangeRequest,
        deleteChangeRequest,

        // Per-Competition Schedules & Venues
        competitionSchedules,
        saveCompetitionSchedule,
        bulkSaveCompetitionSchedules,

        // Per-Network Certificate Templates (legacy & settings merge)
        networkCertTemplates,
        saveNetworkCertTemplate: saveNetworkCertTemplateState,
        resetNetworkCertTemplate: resetNetworkCertTemplateState,

        // Canvas Certificate System (4 recipient roles + verification)
        certTemplates,
        saveCertTemplate: saveCertTemplateState,
        issuedCertificates,
        issueCertificate: issueCertificateState,
        revokeIssuedCertificate: revokeIssuedCertificateState,
        markCertificateDownloaded: markCertificateDownloadedState,
        certStaffRoster,
        addCertStaffMember: addCertStaffMemberState,
        deleteCertStaffMember: deleteCertStaffMemberState,

        // Private Google Drive upload secret (in-memory only, authenticated users)
        driveSecretToken,
        setDriveSecretToken,
      }}
    >
      {children}
    </CompetitionContext.Provider>
  );
};

export const useCompetition = () => {
  const context = useContext(CompetitionContext);
  if (!context) throw new Error('useCompetition must be used within CompetitionProvider');
  return context;
};

