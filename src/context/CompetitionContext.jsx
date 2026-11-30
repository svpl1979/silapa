import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import * as firestoreService from '../firebase/firestore';
import { getEffectiveLocks } from '../data/mockData';
import { flattenMembersForLegacyFields } from '../utils/memberUtils';

export const getWorkflowKey = (stage, competitionId, network = '') =>
  stage === 'network'
    ? `network__${network}__${competitionId}`
    : `district__${competitionId}`;

export const getScheduleKey = (stage, competitionId, network = '') =>
  stage === 'network'
    ? `network__${network}__${competitionId}`
    : `district__${competitionId}`;

const sortAndRankResults = (items, isNetwork = false) => {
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

  const rankedCompeted = competed.map((r, i) => {
    const rank = i + 1;
    return {
      ...r,
      rank,
      awardLevel: firestoreService.computeAwardLevel(r.score, 'competed'),
      ...(isNetwork
        ? {
            isSelectedForDistrict: r.isTransferredToDistrict
              ? r.isSelectedForDistrict
              : rank === 1
              ? Boolean(r.isSelectedForDistrict)
              : false,
          }
        : {}),
    };
  });

  const nonCompeted = items
    .filter((r) => !competed.some((c) => c.id === r.id))
    .map((r) => ({
      ...r,
      rank: null,
      awardLevel: firestoreService.computeAwardLevel(r.score, r.attendanceStatus || 'competed'),
      ...(isNetwork ? { isSelectedForDistrict: false } : {}),
      isRepresentative: false,
    }));

  return [...rankedCompeted, ...nonCompeted];
};

const CompetitionContext = createContext(null);

export const CompetitionProvider = ({ children }) => {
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
  const [loading, setLoading] = useState(true);

  const reloadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sets, comps, parts, res, comms, schs, nets, netRegs, netRes, wfMap, reqList, schedMap] = await Promise.all([
        firestoreService.getSettings(),
        firestoreService.getCompetitions(),
        firestoreService.getParticipants(),
        firestoreService.getResults(),
        firestoreService.getCommittees(),
        firestoreService.getSchools(),
        firestoreService.getNetworkGroups(),
        firestoreService.getNetworkRegistrations(),
        firestoreService.getNetworkResults(),
        firestoreService.getScoringWorkflows(),
        firestoreService.getChangeRequests(),
        firestoreService.getCompetitionSchedules(),
      ]);
      setSettings(sets);
      setCompetitions(comps);
      setParticipants(parts);
      setResults(res);
      setCommittees(comms);
      setSchools(schs);
      setNetworkGroups(nets);
      setNetworkRegistrations(netRegs);
      setNetworkResults(netRes);
      setScoringWorkflows(wfMap || {});
      setChangeRequests(Array.isArray(reqList) ? reqList : []);
      setCompetitionSchedules(schedMap || {});
    } catch (e) {
      console.error("Error loading competition context data:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reloadData(); }, [reloadData]);

  // ── District-level competition functions ─────────────────────
  const updateSettingsState = async (newSettings) => {
    const merged = { ...(settings || {}), ...newSettings };
    const updated = await firestoreService.saveSettings(merged);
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

  const updateNetworkSchedule = async (networkName, scheduleData) => {
    if (!networkName) return null;
    const nextSchedules = {
      ...networkSchedules,
      [networkName]: {
        ...(networkSchedules[networkName] || {}),
        ...scheduleData,
        updatedAt: new Date().toISOString(),
      },
    };
    return await updateSettingsState({ networkSchedules: nextSchedules });
  };

  const resetNetworkSchedule = async (networkName) => {
    if (!networkName) return null;
    const nextSchedules = { ...networkSchedules };
    delete nextSchedules[networkName];
    return await updateSettingsState({ networkSchedules: nextSchedules });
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
    await firestoreService.deleteParticipant(id);
    setParticipants(prev => prev.filter(p => p.id !== id));
  };

  const saveResultState = async (data) => {
    const created = await firestoreService.saveResult(data);
    setResults(prev => [created, ...prev.filter(r => r.participantId !== data.participantId)]);
    return created;
  };

  const updateResultState = async (id, data) => {
    const computedAward =
      data.score !== undefined && !data.awardLevel
        ? firestoreService.computeAwardLevel(data.score)
        : data.awardLevel;
    const payload = computedAward ? { ...data, awardLevel: computedAward } : data;
    await firestoreService.updateResult(id, payload);
    setResults(prev => prev.map(r => r.id === id ? { ...r, ...payload } : r));
  };

  const deleteResultState = async (id) => {
    await firestoreService.deleteResult(id);
    setResults(prev => prev.filter(r => r.id !== id));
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
    await firestoreService.deleteNetworkRegistration(id);
    setNetworkRegistrations(prev => prev.filter(r => r.id !== id));
  };

  // Network Admin / Scorer: บันทึกผลคะแนน / อัปเดตผล (รองรับ ไม่มาแข่ง / ตัดสิทธิ์ และจัดอันดับเฉพาะทีมที่เข้าแข่ง)
  const saveNetworkResult = async (data) => {
    const attendanceStatus = data.attendanceStatus || 'competed';
    const awardLevel = firestoreService.computeAwardLevel(data.score, attendanceStatus);
    const saved = await firestoreService.saveNetworkResult({ ...data, attendanceStatus, awardLevel });

    const updatedAll = [
      saved,
      ...networkResults.filter(r => r.id !== saved.id && r.networkRegId !== data.networkRegId),
    ];

    // Auto-rank within the same competitionId + network
    const inGroup = updatedAll.filter(
      r => r.competitionId === saved.competitionId && r.network === saved.network
    );
    const rankedGroup = sortAndRankResults(inGroup, true);

    await Promise.all(
      rankedGroup.map(r =>
        firestoreService.updateNetworkResult(r.id, {
          rank: r.rank,
          awardLevel: r.awardLevel,
          isSelectedForDistrict: r.isSelectedForDistrict,
        })
      )
    );

    const others = updatedAll.filter(
      r => !(r.competitionId === saved.competitionId && r.network === saved.network)
    );
    setNetworkResults([...others, ...rankedGroup]);
    return rankedGroup.find(r => r.id === saved.id) || saved;
  };

  // Network Admin: เลือก/ยกเลิกเลือกตัวแทนระดับเขต (เฉพาะชนะเลิศอันดับ 1 และเข้าแข่งขันจริงเท่านั้น)
  const toggleSelectForDistrict = async (netresId, selected) => {
    if (selected) {
      const target = networkResults.find(r => r.id === netresId);
      if (target && ((target.attendanceStatus || 'competed') !== 'competed' || target.rank !== 1)) {
        throw new Error('คัดเลือกเป็นตัวแทนระดับเครือข่ายได้เฉพาะโรงเรียนที่เข้าแข่งขันและชนะเลิศ (อันดับ 1) เท่านั้น');
      }
    }
    await firestoreService.updateNetworkResult(netresId, { isSelectedForDistrict: selected });
    setNetworkResults(prev =>
      prev.map(r => r.id === netresId ? { ...r, isSelectedForDistrict: selected } : r)
    );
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
    await firestoreService.deleteNetworkResult(id);
    setNetworkResults(prev => prev.filter(r => r.id !== id));
  };

  // Auto-rank: จัดอันดับผลใหม่ตามคะแนน (ยกเว้นไม่มาแข่ง/ตัดสิทธิ์ และรองรับ manualRank เมื่อคะแนนเท่ากัน)
  const recalcNetworkRanks = async (competitionId, network, overrideList = null) => {
    const source = overrideList || networkResults;
    const inGroup = source.filter(
      r => r.competitionId === competitionId && r.network === network
    );
    const withRanks = sortAndRankResults(inGroup, true);

    await Promise.all(
      withRanks.map(r =>
        firestoreService.updateNetworkResult(r.id, {
          rank: r.rank,
          awardLevel: r.awardLevel,
          isSelectedForDistrict: r.isSelectedForDistrict,
          ...(r.manualRank !== undefined ? { manualRank: r.manualRank } : {}),
        })
      )
    );

    const others = source.filter(
      r => !(r.competitionId === competitionId && r.network === network)
    );
    setNetworkResults([...others, ...withRanks]);
  };

  const recalcDistrictRanks = async (competitionId, overrideList = null) => {
    const source = overrideList || results;
    const inGroup = source.filter(r => r.competitionId === competitionId);
    const withRanks = sortAndRankResults(inGroup, false);

    await Promise.all(
      withRanks.map(r =>
        firestoreService.updateResult(r.id, {
          rank: r.rank,
          awardLevel: r.awardLevel,
          ...(r.manualRank !== undefined ? { manualRank: r.manualRank } : {}),
        })
      )
    );

    const others = source.filter(r => r.competitionId !== competitionId);
    setResults([...others, ...withRanks]);
  };

  // Scoring Workflow & Audit Log per competition
  const updateScoringWorkflow = async (stage, competitionId, network = '', patch = {}, auditEntry = null) => {
    const key = getWorkflowKey(stage, competitionId, network);
    const prevWf = scoringWorkflows[key] || {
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
    const nextMap = { ...scoringWorkflows, [key]: nextWf };
    setScoringWorkflows(nextMap);
    await firestoreService.saveScoringWorkflows(nextMap);
    return nextWf;
  };

  const isCompetitionOfficiallyConfirmed = useCallback(
    (stage, competitionId, network = '') => {
      const key = getWorkflowKey(stage, competitionId, network);
      return scoringWorkflows[key]?.status === 'confirmed';
    },
    [scoringWorkflows]
  );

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
    const nextList = [newReq, ...changeRequests];
    setChangeRequests(nextList);
    await firestoreService.saveChangeRequests(nextList);
    return newReq;
  };

  const approveChangeRequest = async (reqId, reviewerName = 'แอดมิน', reviewNote = '') => {
    const req = changeRequests.find(r => r.id === reqId);
    if (!req) throw new Error('ไม่พบคำร้องที่ต้องการอนุมัติ');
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

    const nextList = changeRequests.map(r =>
      r.id === reqId
        ? {
            ...r,
            status: 'approved',
            reviewedBy: reviewerName,
            reviewedAt: nowIso,
            reviewNote,
            history: [
              { at: nowIso, by: reviewerName, action: 'อนุมัติและอัปเดตข้อมูลแล้ว', detail: reviewNote || 'สำเร็จ' },
              ...(r.history || []),
            ],
          }
        : r
    );
    setChangeRequests(nextList);
    await firestoreService.saveChangeRequests(nextList);
  };

  const rejectChangeRequest = async (reqId, reviewerName = 'แอดมิน', reviewNote = '') => {
    const nowIso = new Date().toISOString();
    const nextList = changeRequests.map(r =>
      r.id === reqId
        ? {
            ...r,
            status: 'rejected',
            reviewedBy: reviewerName,
            reviewedAt: nowIso,
            reviewNote,
            history: [
              { at: nowIso, by: reviewerName, action: 'ไม่อนุมัติคำร้อง', detail: reviewNote || '' },
              ...(r.history || []),
            ],
          }
        : r
    );
    setChangeRequests(nextList);
    await firestoreService.saveChangeRequests(nextList);
  };

  const deleteChangeRequest = async (reqId) => {
    const nextList = changeRequests.filter(r => r.id !== reqId);
    setChangeRequests(nextList);
    await firestoreService.saveChangeRequests(nextList);
  };

  // Per-Competition Schedules & Venues
  const saveCompetitionSchedule = async (stage, competitionId, network = '', patch = {}) => {
    const key = getScheduleKey(stage, competitionId, network);
    const nextMap = {
      ...competitionSchedules,
      [key]: {
        ...(competitionSchedules[key] || {}),
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    };
    setCompetitionSchedules(nextMap);
    await firestoreService.saveCompetitionSchedules(nextMap);
    return nextMap[key];
  };

  const bulkSaveCompetitionSchedules = async (entries = []) => {
    const nextMap = { ...competitionSchedules };
    const nowIso = new Date().toISOString();
    entries.forEach(({ stage, competitionId, network = '', patch }) => {
      const key = getScheduleKey(stage, competitionId, network);
      nextMap[key] = { ...(nextMap[key] || {}), ...patch, updatedAt: nowIso };
    });
    setCompetitionSchedules(nextMap);
    await firestoreService.saveCompetitionSchedules(nextMap);
    return nextMap;
  };

  // Network Admin: โอนตัวแทนที่เลือก (เฉพาะชนะเลิศอันดับ 1 และเข้าแข่งจริง) เข้าสู่ระดับเขตจริง
  // รองรับทั้งโอนทั้งหมดในกลุ่มเครือข่าย หรือโอนเฉพาะรายการแข่งขัน (competitionId)
  const transferSelectedToDistrict = async (network, competitionId = null) => {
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
        skippedCount += 1;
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
          status: 'approved',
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
      });
      transferredIds.push({ id: resItem.id, transferredAt });
    }

    if (transferredIds.length > 0) {
      const idMap = new Map(transferredIds.map(x => [x.id, x.transferredAt]));
      setNetworkResults(prev =>
        prev.map(r =>
          idMap.has(r.id)
            ? { ...r, isTransferredToDistrict: true, transferredAt: idMap.get(r.id) }
            : r
        )
      );
    }

    return { transferredCount, skippedCount };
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
        recalcNetworkRanks,
        recalcDistrictRanks,

        // Scoring Workflows & Audit Logs
        scoringWorkflows,
        updateScoringWorkflow,
        isCompetitionOfficiallyConfirmed,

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

