/**
 * ข้อมูลจำลองสำหรับระบบการแข่งขันศิลปหัตถกรรมนักเรียน (Silapa Competition System)
 */

export const DEFAULT_SETTINGS = {
  title: 'งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔',
  subTitle: 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑',
  academicYear: '๒๕๖๙',
  districtName: 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต ๑',
  location: 'ณ โรงเรียนอนุบาลยโสธร และโรงเรียนในเครือข่าย',
  eventDate: '๑๕ - ๑๗ พฤศจิกายน ๒๕๖๙',
  chairmanName: 'นายสมชาย ใจดี',
  chairmanPosition: 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษา',
  logoUrl: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',
  signatureUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/3a/Jon_Kirsch_Signature.png',
  contactEmail: 'info@silapa-edu.go.th',
  contactPhone: '045-711-234',

  // การกำหนดระดับและสถานะการแข่งขัน
  competitionStage: 'network', // 'network' (การแข่งขันระดับกลุ่มเครือข่าย) | 'district' (การแข่งขันระดับเขตพื้นที่) | 'both' (ทุกระดับ)
  competitionStatus: 'in_progress', // 'in_progress' (กำลังดำเนินการแข่งขัน) | 'upcoming' (เตรียมการ/เปิดรับสมัคร) | 'completed' (สิ้นสุดการแข่งขัน) | 'paused' (พักชั่วคราว)
  competitionStageNote: 'ขณะนี้ระบบกำลังดำเนินการแข่งขันในระดับกลุ่มเครือข่าย ขอให้โรงเรียนและคณะกรรมการบันทึกคะแนนและตรวจสอบรายชื่อ',
  networkDate: '๑ – ๑๐ พฤศจิกายน ๒๕๖๙',
  districtDate: '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙',
  showStatusBanner: true,

  // ระบบเปิด-ปิด การใช้งานตามกรอบเวลากติกา (System Access Windows & Locks)
  systemLocks: {
    // ๑. ระบบรับสมัคร / ลงทะเบียนผู้เข้าแข่งขัน
    allowRegistration: true,
    registrationStartAt: '',
    registrationEndAt: '',
    registrationDeadline: '๑๐ พฤศจิกายน ๒๕๖๙ เวลา ๑๖.๓๐ น.',
    registrationClosedNote: 'ระบบปิดรับสมัครผู้เข้าแข่งขันแล้วตามกรอบเวลาการแข่งขัน',

    // ๒. ระบบแก้ไข / เปลี่ยนตัวผู้เข้าแข่งขัน (กติกาเปลี่ยนตัวไม่เกิน 20%)
    allowEditParticipants: true,
    editStartAt: '',
    editEndAt: '',
    editDeadline: '๑๒ พฤศจิกายน ๒๕๖๙ เวลา ๑๖.๓๐ น.',
    editClosedNote: 'ระบบปิดการแก้ไข/เปลี่ยนตัวรายชื่อผู้เข้าแข่งขันแล้ว เพื่อพิมพ์สูจิบัตรและจัดสถานที่แข่งขัน',

    // ๓. ระบบบันทึกคะแนนระดับกลุ่มเครือข่าย
    allowNetworkScoring: true,
    networkScoringDeadline: '๑๐ พฤศจิกายน ๒๕๖๙ เวลา ๑๘.๐๐ น.',
    networkScoringClosedNote: 'ระบบปิดการบันทึกคะแนนระดับกลุ่มเครือข่ายแล้ว',

    // ๔. ระบบโอนย้ายตัวแทนเครือข่ายเข้าสู่ระดับเขต & การเปิดแข่งขันระดับเขตพื้นที่
    districtCompetitionOpen: false,
    districtClosedNote: 'การแข่งขันระดับเขตพื้นที่ยังไม่เปิดรับโอนข้อมูล รอการแข่งขันระดับศูนย์เครือข่ายแล้วเสร็จ',
    allowTransferToDistrict: false,
    transferDeadline: '๑๒ พฤศจิกายน ๒๕๖๙ เวลา ๑๘.๐๐ น.',
    transferClosedNote: 'ระบบปิดรับการโอนตัวแทนเข้าสู่ระดับเขตพื้นที่แล้ว',

    // ๕. ระบบบันทึกคะแนนระดับเขตพื้นที่
    allowDistrictScoring: false,
    districtScoringDeadline: '๑๗ พฤศจิกายน ๒๕๖๙ เวลา ๑๘.๐๐ น.',
    districtScoringClosedNote: 'ระบบปิดการบันทึกคะแนนระดับเขตพื้นที่แล้ว',

    // ๖. ระบบดาวน์โหลดและพิมพ์เกียรติบัตร
    allowDownloadCertificates: false,
    certificateClosedNote: 'ระบบยังไม่เปิดให้ดาวน์โหลดเกียรติบัตร อยู่ระหว่างการตรวจสอบและอนุมัติผลอย่างเป็นทางการ',

    // ๗. ระบบประกาศและดูผลการแข่งขัน
    allowViewResults: false,
    resultsClosedNote: 'ระบบยังไม่เปิดให้ดูผลการแข่งขัน อยู่ระหว่างดำเนินการแข่งขันและตรวจสอบคะแนน',

    // ๘. ระบบรับสมัครกรรมการตัดสิน (ระดับเครือข่าย & ระดับเขตพื้นที่)
    allowNetworkCommitteeReg: true,
    allowDistrictCommitteeReg: true,
  },

  // กรอบเวลาแยกเฉพาะแต่ละกลุ่มเครือข่าย (กำหนดโดยแอดมินกลุ่มเครือข่าย)
  networkSchedules: {},
};

export const getEffectiveLocks = (settings) => {
  return {
    ...DEFAULT_SETTINGS.systemLocks,
    ...(settings?.systemLocks || {}),
    districtCompetitionOpen: settings?.systemLocks?.districtCompetitionOpen ?? false,
    allowDownloadCertificates: settings?.systemLocks?.allowDownloadCertificates ?? false,
    allowViewResults: settings?.systemLocks?.allowViewResults ?? false,
    allowNetworkCommitteeReg: settings?.systemLocks?.allowNetworkCommitteeReg ?? true,
    allowDistrictCommitteeReg: settings?.systemLocks?.allowDistrictCommitteeReg ?? true,
  };
};

export {
  COMPETITION_CATEGORIES,
  COMPETITION_GROUPS,
  GROUP_VENUE_MAP,
  GRADE_LEVELS,
  COMPETITION_STAGES,
  getCompetitionStageMeta,
} from './competitionsData.js';

// กลุ่มเครือข่ายสถานศึกษาทั้ง 18 กลุ่ม และรายชื่อโรงเรียนทั้ง 179 โรงเรียน (สพป.ยโสธร เขต 1)
// นำเข้าจาก Google Spreadsheet
export { NETWORK_GROUPS, SCHOOLS_LIST } from './schoolsData.js';


export const INITIAL_PARTICIPANTS = [];

export const INITIAL_RESULTS = [];

export const INITIAL_COMMITTEES = [];

export const INITIAL_NETWORK_REGISTRATIONS = [];

export const INITIAL_NETWORK_RESULTS = [];

