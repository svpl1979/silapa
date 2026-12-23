import { normalizeEntryMembers } from './memberUtils';

export const escapeHtml = (str = '') =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const MATCH_DAY_DOC_TYPES = [
  {
    id: 'checkin',
    title: 'เอกสารรายงานตัว นักเรียนและครูผู้ควบคุม',
    shortTitle: 'รายงานตัว นร.-ครู',
    subtitle: 'แบบลงทะเบียนรายงานตัวผู้เข้าแข่งขันและครูผู้ฝึกสอน ณ สนามแข่งขัน',
    defaultOrientation: 'portrait',
    accentColor: '#1d4ed8',
    accentBg: '#eff6ff',
    accentBorder: '#bfdbfe',
  },
  {
    id: 'scoresheet',
    title: 'เอกสารบันทึกคะแนน',
    shortTitle: 'ใบบันทึกคะแนน',
    subtitle: 'แบบบันทึกคะแนนการตัดสินของคณะกรรมการ (เกณฑ์เหรียญทอง/เงิน/ทองแดง)',
    defaultOrientation: 'portrait',
    accentColor: '#047857',
    accentBg: '#ecfdf5',
    accentBorder: '#a7f3d0',
  },
  {
    id: 'summary',
    title: 'เอกสารสรุปผลการแข่งขัน',
    shortTitle: 'สรุปผลการแข่งขัน',
    subtitle: 'แบบรายงานสรุปผลการแข่งขัน อันดับ ระดับรางวัล และตัวแทนเพื่อรับรองผล',
    defaultOrientation: 'portrait',
    accentColor: '#6d28d9',
    accentBg: '#f5f3ff',
    accentBorder: '#ddd6fe',
  },
  {
    id: 'judge_signin',
    title: 'เอกสารลงเวลากรรมการ',
    shortTitle: 'ลงเวลากรรมการ',
    subtitle: 'บัญชีลงเวลาปฏิบัติหน้าที่คณะกรรมการตัดสินและกรรมการดำเนินงาน',
    defaultOrientation: 'landscape',
    accentColor: '#b45309',
    accentBg: '#fffbeb',
    accentBorder: '#fde68a',
  },
];

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const formatThaiDateFull = (isoDate = '') => {
  const val = String(isoDate || '').trim();
  if (!val) return '........................................';
  const match = val.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const year = Number(match[1]);
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    const beYear = year < 2400 ? year + 543 : year;
    const monthName = THAI_MONTHS[monthIdx] || '';
    if (monthName) {
      return `${day} ${monthName} ${beYear}`;
    }
  }
  return val;
};

const RANK_LABELS = {
  1: 'ชนะเลิศ',
  2: 'รองชนะเลิศอันดับ ๑',
  3: 'รองชนะเลิศอันดับ ๒',
  4: 'อันดับที่ ๔',
  5: 'อันดับที่ ๕',
};

const POSITION_ORDER = {
  'ประธานกรรมการตัดสิน': 1,
  'กรรมการตัดสิน': 2,
  'กรรมการและเลขานุการ': 3,
  'กรรมการดำเนินงาน': 4,
};

const getRankLabel = (rank) => {
  const num = Number(rank);
  if (!num || Number.isNaN(num)) return '-';
  return RANK_LABELS[num] || `อันดับที่ ${num}`;
};

const findResultForTeam = (team, results = [], compId = '') => {
  if (!team || !Array.isArray(results) || results.length === 0) return null;
  const tid = team.id;
  return (
    results.find(
      (r) =>
        (tid && (r.registrationId === tid || r.participantId === tid || r.id === tid)) ||
        (r.schoolName &&
          r.schoolName === team.schoolName &&
          (!compId || !r.competitionId || r.competitionId === compId))
    ) || null
  );
};

const getStageHeaderText = ({ stageView, selectedNetwork }) =>
  stageView === 'network'
    ? `ระดับกลุ่มเครือข่าย${selectedNetwork ? ` • ${selectedNetwork}` : ''}`
    : 'ระดับเขตพื้นที่การศึกษา';

const buildOfficialHeaderHtml = ({
  docTitle,
  docCode,
  settings,
  stageView,
  selectedNetwork,
  comp,
  dateText,
  timeText,
  venueText,
  noteText,
  subMetaHtml = '',
}) => {
  const eventTitle = settings?.title || 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔';
  const eventYear = settings?.academicYear ? ` ปีการศึกษา ${settings.academicYear}` : '';
  const stageText = getStageHeaderText({ stageView, selectedNetwork });

  return `
    <div class="md-header">
      <div class="md-doc-code">${escapeHtml(docCode)}</div>
      <div class="md-event-title">${escapeHtml(eventTitle)}${escapeHtml(eventYear)}</div>
      <div class="md-org">สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑ &nbsp;|&nbsp; ${escapeHtml(stageText)}</div>
      <div class="md-doc-title">${escapeHtml(docTitle)}</div>
    </div>

    ${
      comp
        ? `
      <div class="md-meta-box">
        <div class="md-meta-row">
          <div><strong>กิจกรรม :</strong> ${comp.code ? `[${escapeHtml(comp.code)}] ` : ''}${escapeHtml(comp.name || '-')}</div>
          <div><strong>ระดับชั้น :</strong> ${escapeHtml(comp.level || '-')}</div>
        </div>
        <div class="md-meta-row">
          <div><strong>กลุ่มสาระ/หมวดหมู่ :</strong> ${escapeHtml(comp.group || '-')}</div>
          <div><strong>วัน-เวลาแข่งขัน :</strong> ${escapeHtml(dateText)}${timeText ? ` &nbsp;เวลา ${escapeHtml(timeText)}` : ''}</div>
        </div>
        <div class="md-meta-row">
          <div><strong>สถานที่ / ห้องแข่ง :</strong> ${escapeHtml(venueText)}</div>
          ${noteText ? `<div><strong>หมายเหตุ :</strong> ${escapeHtml(noteText)}</div>` : '<div></div>'}
        </div>
        ${subMetaHtml}
      </div>
    `
        : subMetaHtml
        ? `<div class="md-meta-box">${subMetaHtml}</div>`
        : ''
    }
  `;
};

const resolveCompTimingAndVenue = (item, options) => {
  const rawDate = (options.customDate || '').trim() || item.date || '';
  const dateText = formatThaiDateFull(rawDate);
  const timeText = item.startTime
    ? `${item.startTime}${item.endTime ? ` – ${item.endTime} น.` : ' น.'}`
    : '';
  const baseVenue = (options.customVenue || '').trim() || item.venue || 'สนามแข่งขันตามประกาศ';
  const venueText = item.room ? `${baseVenue} (${item.room})` : baseVenue;
  return { dateText, timeText, venueText, noteText: item.note || '' };
};

const buildCheckinPageHtml = (item, options) => {
  const { comp, teams = [], judges = [] } = item;
  const { dateText, timeText, venueText, noteText } = resolveCompTimingAndVenue(item, options);
  const extraBlankRows = Math.max(0, Number(options.extraBlankRows ?? 2) || 0);

  let totalStudents = 0;
  let totalTeachers = 0;

  const teamRowsHtml = teams
    .map((team, idx) => {
      const { students, teachers } = normalizeEntryMembers(team, false);
      totalStudents += students.length;
      totalTeachers += teachers.length;

      const studentsHtml =
        students.length > 0
          ? students
              .map(
                (st, sIdx) =>
                  `<div class="md-member-line">${students.length > 1 ? `${sIdx + 1}. ` : ''}${escapeHtml(st.name)}${
                    st.level ? ` <span class="md-muted">(${escapeHtml(st.level)})</span>` : ''
                  }</div>`
              )
              .join('')
          : `<div class="md-muted">-</div>`;

      const teachersHtml =
        teachers.length > 0
          ? teachers
              .map(
                (tc, tIdx) =>
                  `<div class="md-member-line">${teachers.length > 1 ? `${tIdx + 1}. ` : ''}${escapeHtml(tc.name)}${
                    tc.phone ? ` <span class="md-muted">(${escapeHtml(tc.phone)})</span>` : ''
                  }</div>`
              )
              .join('')
          : `<div class="md-muted">-</div>`;

      return `
        <tr>
          <td class="md-center">${idx + 1}</td>
          <td>
            <div class="md-school-name">${escapeHtml(team.schoolName || '-')}</div>
            ${
              options.stageView === 'district' && team.network
                ? `<div class="md-muted-sm">${escapeHtml(team.network)}</div>`
                : ''
            }
          </td>
          <td>${studentsHtml}</td>
          <td>${teachersHtml}</td>
          <td class="md-sign-cell"></td>
          <td class="md-center md-muted-sm"></td>
        </tr>
      `;
    })
    .join('');

  const blankRowsHtml = Array.from({ length: extraBlankRows })
    .map(
      (_, bIdx) => `
      <tr class="md-blank-row">
        <td class="md-center">${teams.length + bIdx + 1}</td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
    `
    )
    .join('');

  const chairJudge =
    judges.find((j) => j.position === 'ประธานกรรมการตัดสิน') || judges[0] || null;

  return `
    <div class="md-page">
      ${buildOfficialHeaderHtml({
        docTitle: 'แบบลงทะเบียนรายงานตัวผู้เข้าแข่งขัน (นักเรียน) และครูผู้ควบคุม',
        docCode: 'เอกสารวันแข่ง 01',
        settings: options.settings,
        stageView: options.stageView,
        selectedNetwork: options.selectedNetwork,
        comp,
        dateText,
        timeText,
        venueText,
        noteText,
      })}

      <table class="md-table">
        <thead>
          <tr>
            <th style="width:34px;">ที่</th>
            <th style="width:22%;">โรงเรียน / หน่วยงาน</th>
            <th style="width:27%;">รายชื่อนักเรียนผู้เข้าแข่งขัน</th>
            <th style="width:23%;">รายชื่อครูผู้ควบคุม / ฝึกสอน</th>
            <th style="width:16%;">ลงชื่อรายงานตัว</th>
            <th style="width:12%;">เวลา / หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          ${
            teams.length === 0 && extraBlankRows === 0
              ? `<tr><td colspan="6" class="md-empty-cell">ยังไม่มีรายชื่อทีมที่ลงทะเบียน/อนุมัติในรายการนี้</td></tr>`
              : `${teamRowsHtml}${blankRowsHtml}`
          }
        </tbody>
      </table>

      <div class="md-summary-strip">
        <span>จำนวนทีมที่สมัคร: <strong>${teams.length}</strong> ทีม</span>
        <span>นักเรียนรวม: <strong>${totalStudents}</strong> คน</span>
        <span>ครูผู้ควบคุมรวม: <strong>${totalTeachers}</strong> คน</span>
        <span>มาแข่งขันจริง: ............... ทีม &nbsp;|&nbsp; ไม่มาแข่งขัน: ............... ทีม</span>
      </div>

      <div class="md-sign-grid md-cols-2">
        <div class="md-sign-box">
          <div class="md-sign-line">ลงชื่อ ............................................................</div>
          <div class="md-sign-paren">(............................................................)</div>
          <div class="md-sign-role">เจ้าหน้าที่รับรายงานตัว / กรรมการกลาง</div>
        </div>
        <div class="md-sign-box">
          <div class="md-sign-line">ลงชื่อ ............................................................</div>
          <div class="md-sign-paren">(${chairJudge ? escapeHtml(chairJudge.name) : '............................................................'})</div>
          <div class="md-sign-role">${chairJudge ? escapeHtml(chairJudge.position || 'ประธานกรรมการตัดสิน') : 'ประธานกรรมการตัดสิน'}</div>
        </div>
      </div>
    </div>
  `;
};

const buildScoreSheetPageHtml = (item, options) => {
  const { comp, teams = [], judges = [] } = item;
  const { dateText, timeText, venueText, noteText } = resolveCompTimingAndVenue(item, options);
  const judgeCount = Number(options.judgeCount ?? 3) || 3;
  const extraBlankRows = Math.max(0, Number(options.extraBlankRows ?? 2) || 0);

  const judgeScoreHeaders =
    judgeCount > 1
      ? Array.from({ length: judgeCount })
          .map((_, idx) => `<th style="width:${judgeCount === 5 ? '42px' : '54px'};">ก.${idx + 1}</th>`)
          .join('')
      : '';

  const judgeScoreCells =
    judgeCount > 1
      ? Array.from({ length: judgeCount })
          .map(() => `<td></td>`)
          .join('')
      : '';

  const teamRowsHtml = teams
    .map((team, idx) => {
      const { students } = normalizeEntryMembers(team, false);
      const studentsText =
        students.length > 0
          ? students.map((s) => s.name).join(', ')
          : team.studentName || '-';

      return `
        <tr>
          <td class="md-center">${idx + 1}</td>
          <td>
            <div class="md-school-name">${escapeHtml(team.schoolName || '-')}</div>
            ${
              options.stageView === 'district' && team.network
                ? `<div class="md-muted-sm">${escapeHtml(team.network)}</div>`
                : ''
            }
          </td>
          <td>${escapeHtml(studentsText)}</td>
          ${judgeScoreCells}
          <td></td>
          <td></td>
          <td class="md-muted-sm" style="white-space:nowrap;">&#9744; มา &nbsp;&#9744; ไม่มา</td>
        </tr>
      `;
    })
    .join('');

  const blankRowsHtml = Array.from({ length: extraBlankRows })
    .map(
      (_, bIdx) => `
      <tr class="md-blank-row">
        <td class="md-center">${teams.length + bIdx + 1}</td>
        <td></td>
        <td></td>
        ${judgeScoreCells}
        <td></td>
        <td></td>
        <td class="md-muted-sm" style="white-space:nowrap;">&#9744; มา &nbsp;&#9744; ไม่มา</td>
      </tr>
    `
    )
    .join('');

  const totalCols = 6 + (judgeCount > 1 ? judgeCount : 0);

  const signList =
    judges.length > 0
      ? judges
      : Array.from({ length: Math.min(judgeCount, 6) }).map((_, i) => ({
          name: '',
          position: i === 0 ? 'ประธานกรรมการตัดสิน' : 'กรรมการตัดสิน',
        }));

  const signColsClass = signList.length <= 2 ? 'md-cols-2' : 'md-cols-3';

  return `
    <div class="md-page">
      ${buildOfficialHeaderHtml({
        docTitle: 'แบบบันทึกคะแนนการตัดสินการแข่งขัน (สำหรับคณะกรรมการตัดสิน)',
        docCode: 'เอกสารวันแข่ง 02',
        settings: options.settings,
        stageView: options.stageView,
        selectedNetwork: options.selectedNetwork,
        comp,
        dateText,
        timeText,
        venueText,
        noteText,
      })}

      <div class="md-criteria-bar">
        <strong>เกณฑ์ระดับรางวัล (คะแนนเต็ม ๑๐๐) :</strong>
        <span>๘๐–๑๐๐ = เหรียญทอง</span> &nbsp;|&nbsp;
        <span>๗๐–๗๙ = เหรียญเงิน</span> &nbsp;|&nbsp;
        <span>๖๐–๖๙ = เหรียญทองแดง</span> &nbsp;|&nbsp;
        <span>ต่ำกว่า ๖๐ = เข้าร่วม</span>
      </div>

      <table class="md-table">
        <thead>
          <tr>
            <th style="width:32px;">ที่</th>
            <th style="width:21%;">โรงเรียน</th>
            <th>รายชื่อนักเรียนผู้เข้าแข่งขัน</th>
            ${judgeScoreHeaders}
            <th style="width:68px;">คะแนนสุทธิ<br/>(๑๐๐)</th>
            <th style="width:82px;">ระดับรางวัล<br/>(ทอง/เงิน/ฯ)</th>
            <th style="width:94px;">การเข้าแข่งขัน / หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          ${
            teams.length === 0 && extraBlankRows === 0
              ? `<tr><td colspan="${totalCols}" class="md-empty-cell">ยังไม่มีรายชื่อทีมที่ลงทะเบียน/อนุมัติในรายการนี้</td></tr>`
              : `${teamRowsHtml}${blankRowsHtml}`
          }
        </tbody>
      </table>

      <div class="md-section-label">ลงชื่อคณะกรรมการตัดสินและรับรองผลคะแนน :</div>
      <div class="md-sign-grid ${signColsClass}">
        ${signList
          .map(
            (j) => `
          <div class="md-sign-box">
            <div class="md-sign-line">ลงชื่อ ..................................................</div>
            <div class="md-sign-paren">(${j.name ? escapeHtml(j.name) : '..................................................'})</div>
            <div class="md-sign-role">${escapeHtml(j.position || 'กรรมการตัดสิน')}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
};

const buildSummaryPageHtml = (item, options) => {
  const { comp, teams = [], results = [], judges = [] } = item;
  const { dateText, timeText, venueText, noteText } = resolveCompTimingAndVenue(item, options);
  const includeFilled = options.includeFilledScores !== false;
  const extraBlankRows = Math.max(0, Number(options.extraBlankRows ?? 0) || 0);

  const combinedRows = teams.map((team) => {
    const res = findResultForTeam(team, results, comp?.id);
    return { team, res };
  });

  // Also include any recorded results not matched to teams array (edge fallback)
  results.forEach((res) => {
    const already = combinedRows.some(
      (row) =>
        row.res?.id === res.id ||
        (row.team.schoolName && row.team.schoolName === res.schoolName)
    );
    if (!already) {
      combinedRows.push({
        team: {
          id: res.registrationId || res.participantId || res.id,
          schoolName: res.schoolName,
          network: res.network,
          studentName: res.studentName,
          teacherName: res.teacherName,
          students: res.students,
          teachers: res.teachers,
        },
        res,
      });
    }
  });

  if (includeFilled) {
    combinedRows.sort((a, b) => {
      const rankA = a.res?.rank ?? 9999;
      const rankB = b.res?.rank ?? 9999;
      if (rankA !== rankB) return rankA - rankB;
      const scoreA = a.res?.score !== undefined && a.res?.score !== null && a.res?.score !== '' ? Number(a.res.score) : -1;
      const scoreB = b.res?.score !== undefined && b.res?.score !== null && b.res?.score !== '' ? Number(b.res.score) : -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return String(a.team.schoolName || '').localeCompare(String(b.team.schoolName || ''), 'th');
    });
  }

  let goldCount = 0;
  let silverCount = 0;
  let bronzeCount = 0;
  let partCount = 0;
  let absentCount = 0;
  let competedCount = 0;

  const rowsHtml = combinedRows
    .map(({ team, res }, idx) => {
      const { students, teachers } = normalizeEntryMembers(team, false);
      const studentsText =
        students.length > 0 ? students.map((s) => s.name).join(', ') : team.studentName || '-';
      const teachersText =
        teachers.length > 0 ? teachers.map((t) => t.name).join(', ') : team.teacherName || '-';

      let scoreStr = '';
      let awardStr = '';
      let rankStr = '';
      let repNoteStr = '';

      if (includeFilled && res) {
        const att = res.attendanceStatus || 'competed';
        if (att === 'absent' || res.awardLevel === 'ไม่มาแข่ง') {
          absentCount += 1;
          scoreStr = '-';
          awardStr = 'ไม่มาแข่งขัน';
          rankStr = '-';
        } else if (att === 'disqualified' || res.awardLevel === 'ถูกตัดสิทธิ์') {
          absentCount += 1;
          scoreStr = '-';
          awardStr = 'ถูกตัดสิทธิ์';
          rankStr = '-';
        } else {
          competedCount += 1;
          scoreStr =
            res.score !== null && res.score !== undefined && res.score !== ''
              ? String(res.score)
              : '-';
          awardStr = res.awardLevel || '-';
          rankStr = getRankLabel(res.rank);
          if (res.awardLevel === 'เหรียญทอง') goldCount += 1;
          else if (res.awardLevel === 'เหรียญเงิน') silverCount += 1;
          else if (res.awardLevel === 'เหรียญทองแดง') bronzeCount += 1;
          else if (res.awardLevel === 'เข้าร่วม' || res.awardLevel === 'เข้าร่วมการแข่งขัน') partCount += 1;

          if (options.stageView === 'network') {
            if (res.isTransferredToDistrict) repNoteStr = 'โอนเข้าเขตแล้ว';
            else if (res.isSelectedForDistrict || res.rank === 1) repNoteStr = 'ตัวแทนกลุ่มเครือข่าย';
          } else if (res.isRepresentative) {
            repNoteStr = 'ตัวแทนเขตพื้นที่';
          }
        }
      }

      return `
        <tr>
          <td class="md-center">${idx + 1}</td>
          <td>
            <div class="md-school-name">${escapeHtml(team.schoolName || '-')}</div>
            ${
              options.stageView === 'district' && team.network
                ? `<div class="md-muted-sm">${escapeHtml(team.network)}</div>`
                : ''
            }
          </td>
          <td>
            <div>${escapeHtml(studentsText)}</div>
            <div class="md-muted-sm">ครู: ${escapeHtml(teachersText)}</div>
          </td>
          <td class="md-center"><strong>${escapeHtml(scoreStr)}</strong></td>
          <td class="md-center">${escapeHtml(awardStr)}</td>
          <td class="md-center">${escapeHtml(rankStr)}</td>
          <td class="md-center md-muted-sm">${escapeHtml(repNoteStr)}</td>
        </tr>
      `;
    })
    .join('');

  const blankRowsHtml = Array.from({ length: extraBlankRows })
    .map(
      (_, bIdx) => `
      <tr class="md-blank-row">
        <td class="md-center">${combinedRows.length + bIdx + 1}</td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
    `
    )
    .join('');

  const signList =
    judges.length > 0
      ? judges
      : [
          { name: '', position: 'ประธานกรรมการตัดสิน' },
          { name: '', position: 'กรรมการตัดสิน' },
          { name: '', position: 'กรรมการและเลขานุการ' },
        ];

  const signColsClass = signList.length <= 2 ? 'md-cols-2' : 'md-cols-3';

  return `
    <div class="md-page">
      ${buildOfficialHeaderHtml({
        docTitle: 'แบบสรุปผลการตัดสินการแข่งขัน',
        docCode: 'เอกสารวันแข่ง 03',
        settings: options.settings,
        stageView: options.stageView,
        selectedNetwork: options.selectedNetwork,
        comp,
        dateText,
        timeText,
        venueText,
        noteText,
      })}

      <table class="md-table">
        <thead>
          <tr>
            <th style="width:32px;">ที่</th>
            <th style="width:22%;">โรงเรียน</th>
            <th>นักเรียน / ครูผู้ฝึกสอน</th>
            <th style="width:58px;">คะแนน</th>
            <th style="width:86px;">ระดับรางวัล</th>
            <th style="width:94px;">อันดับ / ผล</th>
            <th style="width:88px;">หมายเหตุ / ตัวแทน</th>
          </tr>
        </thead>
        <tbody>
          ${
            combinedRows.length === 0 && extraBlankRows === 0
              ? `<tr><td colspan="7" class="md-empty-cell">ยังไม่มีข้อมูลทีมเข้าแข่งขันหรือผลการตัดสิน</td></tr>`
              : `${rowsHtml}${blankRowsHtml}`
          }
        </tbody>
      </table>

      <div class="md-summary-strip">
        <span>ส่งเข้าแข่ง: <strong>${combinedRows.length}</strong> ทีม</span>
        ${
          includeFilled && (competedCount > 0 || absentCount > 0)
            ? `
          <span>มาแข่งขัน: <strong>${competedCount}</strong></span>
          <span>ทอง: <strong>${goldCount}</strong></span>
          <span>เงิน: <strong>${silverCount}</strong></span>
          <span>ทองแดง: <strong>${bronzeCount}</strong></span>
          <span>เข้าร่วม: <strong>${partCount}</strong></span>
          <span>ไม่มา/ตัดสิทธิ์: <strong>${absentCount}</strong></span>
        `
            : `<span>มาแข่งขัน: .........</span> <span>ทอง: .........</span> <span>เงิน: .........</span> <span>ทองแดง: .........</span> <span>ไม่มา: .........</span>`
        }
      </div>

      <div class="md-section-label">
        ขอรับรองว่าผลการตัดสินข้างต้นถูกต้องและเป็นความจริงทุกประการ :
      </div>
      <div class="md-sign-grid ${signColsClass}">
        ${signList
          .map(
            (j) => `
          <div class="md-sign-box">
            <div class="md-sign-line">ลงชื่อ ..................................................</div>
            <div class="md-sign-paren">(${j.name ? escapeHtml(j.name) : '..................................................'})</div>
            <div class="md-sign-role">${escapeHtml(j.position || 'กรรมการตัดสิน')}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
};

const renderJudgeRows = (judgesList, extraBlankRows) => {
  const sorted = [...judgesList].sort((a, b) => {
    const pA = POSITION_ORDER[a.position] || 99;
    const pB = POSITION_ORDER[b.position] || 99;
    if (pA !== pB) return pA - pB;
    return String(a.name || '').localeCompare(String(b.name || ''), 'th');
  });

  const rowsHtml = sorted
    .map(
      (j, idx) => `
      <tr>
        <td class="md-center">${idx + 1}</td>
        <td>
          <div class="md-school-name">${escapeHtml(j.name || '-')}</div>
          ${j.phone ? `<div class="md-muted-sm">โทร: ${escapeHtml(j.phone)}</div>` : ''}
        </td>
        <td>${escapeHtml(j.position || 'กรรมการตัดสิน')}</td>
        <td>${escapeHtml(j.workplace || j.network || '-')}</td>
        <td>
          <div>${escapeHtml(j.competitionName || j.group || '-')}</div>
          ${
            j.competitionName && j.group
              ? `<div class="md-muted-sm">${escapeHtml(j.group)}</div>`
              : ''
          }
        </td>
        <td class="md-center md-muted-sm"></td>
        <td></td>
        <td class="md-center md-muted-sm"></td>
        <td></td>
      </tr>
    `
    )
    .join('');

  const blanksHtml = Array.from({ length: extraBlankRows })
    .map(
      (_, bIdx) => `
      <tr class="md-blank-row">
        <td class="md-center">${sorted.length + bIdx + 1}</td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
    `
    )
    .join('');

  return { rowsHtml, blanksHtml, count: sorted.length };
};

const buildJudgeSignInPerCompPageHtml = (item, options) => {
  const { comp, judges = [] } = item;
  const { dateText, timeText, venueText, noteText } = resolveCompTimingAndVenue(item, options);
  const extraBlankRows = Math.max(0, Number(options.extraBlankRows ?? 3) || 0);
  const { rowsHtml, blanksHtml, count } = renderJudgeRows(judges, extraBlankRows);

  return `
    <div class="md-page">
      ${buildOfficialHeaderHtml({
        docTitle: 'บัญชีลงเวลาปฏิบัติหน้าที่คณะกรรมการตัดสินและกรรมการดำเนินงาน',
        docCode: 'เอกสารวันแข่ง 04',
        settings: options.settings,
        stageView: options.stageView,
        selectedNetwork: options.selectedNetwork,
        comp,
        dateText,
        timeText,
        venueText,
        noteText,
      })}

      <table class="md-table">
        <thead>
          <tr>
            <th style="width:30px;">ที่</th>
            <th style="width:19%;">ชื่อ - นามสกุล</th>
            <th style="width:15%;">ตำแหน่ง / หน้าที่</th>
            <th style="width:16%;">สถานศึกษา / สังกัด</th>
            <th style="width:18%;">รายการ / กลุ่มสาระที่รับผิดชอบ</th>
            <th style="width:62px;">เวลามา</th>
            <th style="width:10%;">ลายมือชื่อ (มา)</th>
            <th style="width:62px;">เวลากลับ</th>
            <th style="width:10%;">ลายมือชื่อ (กลับ)</th>
          </tr>
        </thead>
        <tbody>
          ${
            count === 0 && extraBlankRows === 0
              ? `<tr><td colspan="9" class="md-empty-cell">ยังไม่มีรายชื่อกรรมการที่อนุมัติในรายการนี้</td></tr>`
              : `${rowsHtml}${blanksHtml}`
          }
        </tbody>
      </table>

      <div class="md-summary-strip">
        <span>จำนวนกรรมการตามคำสั่ง/อนุมัติ: <strong>${count}</strong> ท่าน</span>
        <span>มาปฏิบัติหน้าที่จริง: .............. ท่าน &nbsp;|&nbsp; ลงเวลา ณ สนามแข่งขัน</span>
      </div>

      <div class="md-sign-grid md-cols-2">
        <div class="md-sign-box">
          <div class="md-sign-line">ลงชื่อ ............................................................</div>
          <div class="md-sign-paren">(............................................................)</div>
          <div class="md-sign-role">เจ้าหน้าที่ทะเบียน / ผู้ตรวจสอบการลงเวลา</div>
        </div>
        <div class="md-sign-box">
          <div class="md-sign-line">ลงชื่อ ............................................................</div>
          <div class="md-sign-paren">(............................................................)</div>
          <div class="md-sign-role">ประธานสนามแข่งขัน / ประธานกลุ่มสาระ</div>
        </div>
      </div>
    </div>
  `;
};

const buildJudgeSignInCombinedPageHtml = (judgesList, options) => {
  const extraBlankRows = Math.max(0, Number(options.extraBlankRows ?? 3) || 0);
  const { rowsHtml, blanksHtml, count } = renderJudgeRows(judgesList, extraBlankRows);
  const dateText = formatThaiDateFull(options.customDate || '');
  const venueText = (options.customVenue || '').trim() || 'ณ สนามแข่งขันตามประกาศ';
  const groupLabel = options.groupLabel || 'ทุกหมวดหมู่ / ทุกกลุ่มสาระ';

  return `
    <div class="md-page">
      ${buildOfficialHeaderHtml({
        docTitle: 'บัญชีลงเวลาปฏิบัติหน้าที่คณะกรรมการตัดสินและดำเนินงาน (รวม)',
        docCode: 'เอกสารวันแข่ง 04',
        settings: options.settings,
        stageView: options.stageView,
        selectedNetwork: options.selectedNetwork,
        comp: null,
        dateText,
        timeText: '',
        venueText,
        noteText: '',
        subMetaHtml: `
          <div class="md-meta-row">
            <div><strong>กลุ่มสาระ/ขอบเขต :</strong> ${escapeHtml(groupLabel)}</div>
            <div><strong>วันที่ปฏิบัติหน้าที่ :</strong> ${escapeHtml(dateText)}</div>
          </div>
          <div class="md-meta-row">
            <div><strong>สถานที่ :</strong> ${escapeHtml(venueText)}</div>
            <div><strong>จำนวนกรรมการในบัญชี :</strong> ${count} ท่าน</div>
          </div>
        `,
      })}

      <table class="md-table">
        <thead>
          <tr>
            <th style="width:30px;">ที่</th>
            <th style="width:19%;">ชื่อ - นามสกุล</th>
            <th style="width:15%;">ตำแหน่ง / หน้าที่</th>
            <th style="width:16%;">สถานศึกษา / สังกัด</th>
            <th style="width:18%;">รายการ / กลุ่มสาระที่รับผิดชอบ</th>
            <th style="width:62px;">เวลามา</th>
            <th style="width:10%;">ลายมือชื่อ (มา)</th>
            <th style="width:62px;">เวลากลับ</th>
            <th style="width:10%;">ลายมือชื่อ (กลับ)</th>
          </tr>
        </thead>
        <tbody>
          ${
            count === 0 && extraBlankRows === 0
              ? `<tr><td colspan="9" class="md-empty-cell">ยังไม่มีรายชื่อกรรมการที่อนุมัติในขอบเขตที่เลือก</td></tr>`
              : `${rowsHtml}${blanksHtml}`
          }
        </tbody>
      </table>

      <div class="md-summary-strip">
        <span>จำนวนกรรมการในบัญชีรวม: <strong>${count}</strong> ท่าน</span>
        <span>มาปฏิบัติหน้าที่จริง: .............. ท่าน &nbsp;|&nbsp; ไม่มาปฏิบัติหน้าที่: .............. ท่าน</span>
      </div>

      <div class="md-sign-grid md-cols-2">
        <div class="md-sign-box">
          <div class="md-sign-line">ลงชื่อ ............................................................</div>
          <div class="md-sign-paren">(............................................................)</div>
          <div class="md-sign-role">เจ้าหน้าที่รับลงเวลาคณะกรรมการ</div>
        </div>
        <div class="md-sign-box">
          <div class="md-sign-line">ลงชื่อ ............................................................</div>
          <div class="md-sign-paren">(............................................................)</div>
          <div class="md-sign-role">${
            options.stageView === 'network'
              ? 'ประธานศูนย์เครือข่าย / ผู้รับรอง'
              : 'ประธานสนามแข่งขัน / ผู้รับรอง'
          }</div>
        </div>
      </div>
    </div>
  `;
};

export const getMatchDayDocumentCss = (orientation = 'portrait', forPrint = false) => `
  ${
    forPrint
      ? `
    @page {
      size: A4 ${orientation === 'landscape' ? 'landscape' : 'portrait'};
      margin: 10mm 11mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Trirong', 'Sarabun', serif;
    }
  `
      : ''
  }
  .md-doc-root {
    font-family: 'Trirong', 'Sarabun', serif;
    color: #0f172a;
    line-height: 1.38;
  }
  .md-page {
    background: #ffffff;
    color: #0f172a;
    page-break-after: always;
    break-after: page;
    ${
      forPrint
        ? 'padding: 0;'
        : 'border: 1px solid #cbd5e1; border-radius: 12px; padding: 18px 20px; margin-bottom: 18px; box-shadow: 0 2px 10px rgba(15,23,42,0.06);'
    }
  }
  .md-page:last-child {
    page-break-after: auto;
    break-after: auto;
    margin-bottom: 0;
  }
  .md-header {
    position: relative;
    text-align: center;
    padding-bottom: 8px;
    border-bottom: 2px solid #1e293b;
    margin-bottom: 10px;
  }
  .md-doc-code {
    position: absolute;
    right: 0;
    top: 0;
    font-size: 10px;
    font-weight: 700;
    color: #334155;
    border: 1px solid #94a3b8;
    border-radius: 6px;
    padding: 2px 7px;
    background: #f8fafc;
    font-family: 'Trirong', 'Sarabun', serif;
  }
  .md-event-title {
    font-family: 'Trirong', 'Sarabun', serif;
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
    padding-right: 92px;
    padding-left: 92px;
  }
  .md-org {
    font-size: 11.5px;
    font-weight: 600;
    color: #334155;
    margin-top: 1px;
  }
  .md-doc-title {
    font-family: 'Trirong', 'Sarabun', serif;
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
    margin-top: 4px;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    display: inline-block;
    padding: 3px 14px;
  }
  .md-meta-box {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 7px 11px;
    font-size: 11.5px;
    margin-bottom: 10px;
  }
  .md-meta-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 2px;
  }
  .md-meta-row:last-child {
    margin-bottom: 0;
  }
  .md-criteria-bar {
    font-size: 11px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #064e3b;
    border-radius: 6px;
    padding: 5px 10px;
    margin-bottom: 9px;
    text-align: center;
  }
  .md-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 11.5px;
    margin-bottom: 9px;
  }
  .md-table th,
  .md-table td {
    border: 1px solid #64748b;
    padding: 5px 6px;
    vertical-align: middle;
  }
  .md-table th {
    background: #e2e8f0;
    color: #0f172a;
    font-family: 'Trirong', 'Sarabun', serif;
    font-size: 11px;
    font-weight: 700;
    text-align: center;
    line-height: 1.25;
  }
  .md-table tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .md-blank-row td {
    height: 28px;
  }
  .md-center {
    text-align: center;
  }
  .md-school-name {
    font-weight: 700;
    color: #0f172a;
  }
  .md-member-line {
    line-height: 1.32;
  }
  .md-muted {
    color: #475569;
    font-size: 10.5px;
  }
  .md-muted-sm {
    color: #475569;
    font-size: 10px;
  }
  .md-sign-cell {
    height: 28px;
  }
  .md-empty-cell {
    text-align: center;
    padding: 18px 10px !important;
    color: #64748b;
    font-style: italic;
  }
  .md-summary-strip {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 10px;
    font-size: 11px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 5px 10px;
    margin-bottom: 12px;
  }
  .md-section-label {
    font-size: 11.5px;
    font-weight: 700;
    margin-top: 6px;
    margin-bottom: 8px;
    color: #0f172a;
  }
  .md-sign-grid {
    display: grid;
    gap: 16px 14px;
    margin-top: 14px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .md-cols-2 {
    grid-template-columns: repeat(2, 1fr);
  }
  .md-cols-3 {
    grid-template-columns: repeat(3, 1fr);
  }
  .md-sign-box {
    text-align: center;
    font-size: 11px;
    padding-top: 8px;
  }
  .md-sign-line {
    margin-bottom: 2px;
  }
  .md-sign-paren {
    font-weight: 600;
    color: #0f172a;
  }
  .md-sign-role {
    font-size: 10.5px;
    color: #334155;
    margin-top: 1px;
  }
`;

export const buildMatchDayDocsBodyHtml = (docType, items = [], options = {}) => {
  if (docType === 'judge_signin' && options.judgeScope === 'combined') {
    const combinedList =
      Array.isArray(options.combinedJudges) && options.combinedJudges.length > 0
        ? options.combinedJudges
        : Array.from(
            new Map(
              items
                .flatMap((it) => it.judges || [])
                .map((j) => [j.id || `${j.name}-${j.position}`, j])
            ).values()
          );

    return `<div class="md-doc-root">${buildJudgeSignInCombinedPageHtml(combinedList, options)}</div>`;
  }

  if (!Array.isArray(items) || items.length === 0) {
    return `<div class="md-doc-root"><div class="md-page"><div class="md-empty-cell">ไม่พบรายการแข่งขันสำหรับจัดพิมพ์เอกสาร</div></div></div>`;
  }

  const pages = items
    .map((item) => {
      if (docType === 'scoresheet') return buildScoreSheetPageHtml(item, options);
      if (docType === 'summary') return buildSummaryPageHtml(item, options);
      if (docType === 'judge_signin') return buildJudgeSignInPerCompPageHtml(item, options);
      return buildCheckinPageHtml(item, options);
    })
    .join('');

  return `<div class="md-doc-root">${pages}</div>`;
};

export const buildMatchDayPrintDocument = (docType, items = [], options = {}) => {
  const docMeta = MATCH_DAY_DOC_TYPES.find((d) => d.id === docType) || MATCH_DAY_DOC_TYPES[0];
  const orientation = options.orientation || docMeta.defaultOrientation || 'portrait';
  const bodyHtml = buildMatchDayDocsBodyHtml(docType, items, options);
  const css = getMatchDayDocumentCss(orientation, true);

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docMeta.title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Trirong:wght@400;500;600;700;800&family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>${css}</style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
};
