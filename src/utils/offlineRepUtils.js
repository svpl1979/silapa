/**
 * Helpers for 1-step direct offline representative entry when a network
 * already ran competitions offline and wants to submit winners directly
 * for transfer to District level.
 */

export const getCompetitionOfflineRepStatus = (
  competitionId,
  network,
  networkResults = []
) => {
  if (!competitionId || !network) return 'available';
  const matches = (networkResults || []).filter(
    (r) => r.network === network && r.competitionId === competitionId
  );
  if (matches.length === 0) return 'available';
  if (matches.some((r) => Boolean(r.isTransferredToDistrict))) return 'transferred';
  if (matches.some((r) => r.rank === 1 && Boolean(r.isSelectedForDistrict))) return 'ready';
  return 'has_scores';
};

export const validateDirectOfflineRep = ({
  network,
  competition,
  school,
  students = [],
  scoreInput = '',
  existingResults = [],
  existingRegs = [],
} = {}) => {
  const cleanNet = String(network || '').trim();
  if (!cleanNet) {
    return { ok: false, error: 'กรุณาเลือกกลุ่มเครือข่าย' };
  }
  if (!competition?.id) {
    return { ok: false, error: 'กรุณาเลือกรายการแข่งขัน' };
  }
  if (!school?.name) {
    return { ok: false, error: 'กรุณาเลือกโรงเรียนในสังกัดเครือข่าย' };
  }

  const validStudents = (students || []).filter((s) => String(s?.name || '').trim().length > 0);
  if (validStudents.length === 0) {
    return { ok: false, error: 'กรุณากรอกชื่อ-นามสกุลนักเรียนอย่างน้อย 1 คน' };
  }

  const rawScore = String(scoreInput ?? '').trim();
  let numericScore = 80;
  let scoreIsDefault = true;
  if (rawScore !== '') {
    const parsed = Number(rawScore);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
      return { ok: false, error: 'คะแนนต้องเป็นตัวเลขระหว่าง 0 ถึง 100 (หรือเว้นว่างไว้)' };
    }
    numericScore = parsed;
    scoreIsDefault = false;
  }

  const compResults = (existingResults || []).filter(
    (r) => r.network === cleanNet && r.competitionId === competition.id
  );
  if (compResults.some((r) => Boolean(r.isTransferredToDistrict))) {
    return { ok: false, error: 'รายการนี้มีตัวแทนของเครือข่ายโอนไประดับเขตแล้ว' };
  }
  if (compResults.some((r) => r.rank === 1 && Boolean(r.isSelectedForDistrict))) {
    return {
      ok: false,
      error: 'รายการนี้มีตัวแทนที่เลือกไว้รอโอนอยู่แล้ว กรุณายกเลิกตัวแทนเดิมก่อนเพิ่มใหม่',
    };
  }

  const duplicateReg = (existingRegs || []).find(
    (rg) =>
      rg.status !== 'rejected' &&
      rg.network === cleanNet &&
      rg.competitionId === competition.id &&
      ((school.id && rg.schoolId && rg.schoolId === school.id) || rg.schoolName === school.name)
  );
  if (duplicateReg) {
    return {
      ok: false,
      error: `โรงเรียน "${school.name}" มีรายชื่อสมัครรายการนี้ในระบบแล้ว กรุณาไปเลือกและให้คะแนนในแท็บปกติ`,
    };
  }

  return { ok: true, numericScore, scoreIsDefault };
};
