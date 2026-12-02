import React, { useState } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { 
  Lock, Unlock, Clock, Calendar, CheckCircle2, AlertCircle, 
  Save, Zap, Shield, School, Building2, Building, Award, 
  Download, Edit3, UserPlus, RefreshCw, Check, RotateCcw, AlertTriangle
} from 'lucide-react';
import { evaluateTimeWindow, parseLocalDateTime } from '../utils/scheduleUtils';

const SystemLocksControl = () => {
  const { systemLocks, updateSystemLocks, setDistrictCompetitionOpen } = useCompetition();
  const { addToast } = useToast();
  const { roleMeta } = useAuth();

  const [locks, setLocks] = useState({ ...systemLocks });
  const [isSaving, setIsSaving] = useState(false);

  // Sync state if context changes externally
  React.useEffect(() => {
    if (systemLocks) {
      setLocks({ ...systemLocks });
    }
  }, [systemLocks]);

  const handleToggle = (key) => {
    setLocks(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleChangeField = (field, value) => {
    setLocks(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSaveAll = async (customLocks = null) => {
    const toSave = customLocks || locks;
    const regStart = parseLocalDateTime(toSave.registrationStartAt);
    const regEnd = parseLocalDateTime(toSave.registrationEndAt);
    if (regStart && regEnd && regEnd < regStart) {
      addToast('วัน-เวลาปิดรับสมัครต้องไม่น้อยกว่าวัน-เวลาเปิดรับสมัคร', 'error');
      return;
    }
    const editStart = parseLocalDateTime(toSave.editStartAt);
    const editEnd = parseLocalDateTime(toSave.editEndAt);
    if (editStart && editEnd && editEnd < editStart) {
      addToast('วัน-เวลาปิดการแก้ไขรายชื่อต้องไม่น้อยกว่าวัน-เวลาเปิดแก้ไข', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await updateSystemLocks(toSave);
      setLocks(toSave);
      addToast('บันทึกการตั้งค่ากรอบเวลาและสถานะเปิด-ปิดระบบระดับเขตเรียบร้อยแล้ว', 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // ── Master Presets ──────────────────────────────────────────
  const applyPreset = async (presetId) => {
    const now = new Date();
    const regEndParsed = parseLocalDateTime(locks.registrationEndAt);
    const editEndParsed = parseLocalDateTime(locks.editEndAt);
    let presetLocks = { ...locks };

    if (presetId === 'p1_open_registration') {
      // ช่วงที่ 1: เปิดรับสมัครเต็มรูปแบบ (ล้างวันปิดรับสมัครเดิมหากหมดเขตไปแล้ว)
      presetLocks = {
        ...presetLocks,
        allowRegistration: true,
        ...(regEndParsed && regEndParsed < now ? { registrationEndAt: '' } : {}),
        allowEditParticipants: true,
        ...(editEndParsed && editEndParsed < now ? { editEndAt: '' } : {}),
        allowNetworkScoring: false,
        districtCompetitionOpen: false,
        allowTransferToDistrict: false,
        allowDistrictScoring: false,
        allowDownloadCertificates: false,
        allowViewResults: false,
      };
      addToast('ตั้งค่าพรีเซ็ต: "ช่วงที่ ๑: เปิดรับสมัครเต็มรูปแบบ"', 'info');
    } else if (presetId === 'p2_edit_only') {
      // ช่วงที่ 2: ปิดรับสมัคร (เปิดเฉพาะแก้ไข/เปลี่ยนตัว 20%)
      presetLocks = {
        ...presetLocks,
        allowRegistration: false,
        allowEditParticipants: true,
        ...(editEndParsed && editEndParsed < now ? { editEndAt: '' } : {}),
        allowNetworkScoring: true,
        districtCompetitionOpen: false,
        allowTransferToDistrict: false,
        allowDistrictScoring: false,
        allowDownloadCertificates: false,
        allowViewResults: false,
      };
      addToast('ตั้งค่าพรีเซ็ต: "ช่วงที่ ๒: ปิดรับสมัคร (เปิดเฉพาะแก้ไข/เปลี่ยนตัว)"', 'info');
    } else if (presetId === 'p3_competition_live') {
      // ช่วงที่ 3: ปิดล็อกรายชื่อทั้งหมดเพื่อแข่งขัน
      presetLocks = {
        ...presetLocks,
        allowRegistration: false,
        allowEditParticipants: false,
        allowNetworkScoring: true,
        districtCompetitionOpen: true,
        allowTransferToDistrict: true,
        allowDistrictScoring: true,
        allowDownloadCertificates: false,
        allowViewResults: false,
      };
      addToast('ตั้งค่าพรีเซ็ต: "ช่วงที่ ๓: ล็อกรายชื่อทั้งหมดเพื่อดำเนินการแข่งขัน"', 'info');
    } else if (presetId === 'p4_district_scoring') {
      // ช่วงที่ 4: ตัดสินระดับเขตและสรุปผล
      presetLocks = {
        ...presetLocks,
        allowRegistration: false,
        allowEditParticipants: false,
        allowNetworkScoring: false,
        districtCompetitionOpen: true,
        allowTransferToDistrict: false,
        allowDistrictScoring: true,
        allowDownloadCertificates: false,
        allowViewResults: true,
      };
      addToast('ตั้งค่าพรีเซ็ต: "ช่วงที่ ๔: ตัดสินระดับเขตพื้นที่"', 'info');
    } else if (presetId === 'p5_certificates_open') {
      // ช่วงที่ 5: สิ้นสุดการแข่งขัน เปิดพิมพ์เกียรติบัตร
      presetLocks = {
        ...presetLocks,
        allowRegistration: false,
        allowEditParticipants: false,
        allowNetworkScoring: false,
        allowTransferToDistrict: false,
        allowDistrictScoring: false,
        allowDownloadCertificates: true,
        allowViewResults: true,
      };
      addToast('ตั้งค่าพรีเซ็ต: "ช่วงที่ ๕: เปิดดาวน์โหลดเกียรติบัตรทั้งหมด"', 'info');
    }

    setLocks(presetLocks);
    await handleSaveAll(presetLocks);
  };

  const regEval = evaluateTimeWindow({
    enabled: locks.allowRegistration !== false,
    startAt: locks.registrationStartAt || '',
    endAt: locks.registrationEndAt || '',
    fallbackText: locks.registrationDeadline ? `กำหนดปิด: ${locks.registrationDeadline}` : '',
    closedNote: locks.registrationClosedNote || '',
    actionLabel: 'รับสมัคร',
  });

  const editEval = evaluateTimeWindow({
    enabled: locks.allowEditParticipants !== false,
    startAt: locks.editStartAt || '',
    endAt: locks.editEndAt || '',
    fallbackText: locks.editDeadline ? `กำหนดปิดแก้ไข: ${locks.editDeadline}` : '',
    closedNote: locks.editClosedNote || '',
    actionLabel: 'แก้ไขรายชื่อนักเรียนและครู',
  });

  return (
    <div className="space-y-6 font-trirong">
      
      {/* Header Banner (Unified Pastel Glass Style) */}
      <div className="relative overflow-hidden p-5 sm:p-6 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_18px_45px_-18px_rgba(2,132,199,0.22)]">
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-sky-200/30 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 text-white shadow-md shadow-blue-500/25 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-blue-700 border border-sky-200 text-xs font-bold font-prompt">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>กำหนดกรอบเวลาระดับเขตพื้นที่ (แอดมินเขตพื้นที่ &amp; แอดมินสูงสุด)</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold font-prompt text-slate-900">
                กรอบเวลารับสมัคร แก้ไขรายชื่อ และการล็อกระบบระดับเขตพื้นที่
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-sarabun max-w-2xl leading-relaxed">
                กำหนดวัน-เวลาเปิด/ปิดรับสมัคร และวัน-เวลาแก้ไขรายชื่อนักเรียน/ครูในระดับเขตพื้นที่ (ส่วนระดับกลุ่มเครือข่าย แอดมินเครือข่ายแต่ละกลุ่มสามารถกำหนดแยกเองได้ที่หน้าจัดการเครือข่าย)
              </p>
            </div>
          </div>

          <button
            onClick={() => handleSaveAll()}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0 self-start sm:self-auto"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าทั้งหมด'}</span>
          </button>
        </div>
      </div>

      {/* District Competition Master Gate (ปิดระดับเขตไว้ก่อน รอเครือข่ายแข่งเสร็จจึงเปิดรับโอนข้อมูล) */}
      <div className={`p-5 sm:p-6 rounded-3xl border-2 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
        locks.districtCompetitionOpen
          ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
          : 'bg-amber-50/90 border-amber-300 text-amber-950'
      }`}>
        <div className="flex items-start gap-3.5">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm ${
            locks.districtCompetitionOpen ? 'bg-emerald-600' : 'bg-amber-500'
          }`}>
            {locks.districtCompetitionOpen ? <Unlock className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold font-prompt ${
                locks.districtCompetitionOpen
                  ? 'bg-emerald-200/80 text-emerald-900'
                  : 'bg-amber-200/80 text-amber-900'
              }`}>
                {locks.districtCompetitionOpen
                  ? 'เปิดการแข่งขันระดับเขต & เปิดรับโอนตัวแทนแล้ว'
                  : 'ปิดการแข่งขันระดับเขตพื้นที่ไว้ก่อน (กำลังแข่งระดับศูนย์เครือข่าย)'}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold font-prompt">
              ประตูเปิด-ปิดการแข่งขันระดับเขตพื้นที่ &amp; รับโอนตัวแทนจากเครือข่าย
            </h3>
            <p className="text-xs font-sarabun opacity-85 leading-relaxed">
              {locks.districtCompetitionOpen
                ? 'ศูนย์เครือข่ายทั้ง 18 กลุ่มสามารถโอนย้ายรายชื่อตัวแทนเข้าสู่ระดับเขต และคณะกรรมการเขตสามารถบันทึกคะแนนได้'
                : 'ระบบปิดรับโอนข้อมูลและปิดการแข่งขันระดับเขตไว้ชั่วคราว จนกว่าการแข่งขันระดับศูนย์เครือข่ายจะเสร็จสิ้น แอดมินเขต/แอดมินสูงสุดจึงกดเปิด'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={async () => {
            const nextVal = !locks.districtCompetitionOpen;
            setIsSaving(true);
            try {
              await setDistrictCompetitionOpen(nextVal);
              addToast(
                nextVal
                  ? 'เปิดการแข่งขันระดับเขตพื้นที่ และเปิดรับโอนตัวแทนจากเครือข่ายแล้ว'
                  : 'ปิดการแข่งขันระดับเขตพื้นที่ไว้ชั่วคราวแล้ว (รอเครือข่ายแข่งเสร็จ)',
                nextVal ? 'success' : 'info'
              );
            } finally {
              setIsSaving(false);
            }
          }}
          className={`px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm font-prompt shadow-md flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-all ${
            locks.districtCompetitionOpen
              ? 'bg-amber-500 hover:bg-amber-600 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          {locks.districtCompetitionOpen ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          <span>
            {locks.districtCompetitionOpen
              ? 'ปิดระดับเขตไว้ชั่วคราว'
              : 'เปิดระดับเขต & เปิดรับโอนข้อมูล'}
          </span>
        </button>
      </div>

      {/* 5 One-Click Master Presets */}
      <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-blue-200/90 shadow-sm bg-white/95 space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <h3 className="font-bold text-sm font-prompt text-slate-800">
            พรีเซ็ตด่วนคลิกเดียวเปลี่ยนทั้งระบบ (One-Click Timeline Presets)
          </h3>
        </div>
        <p className="text-xs text-slate-500 font-sarabun">
          เลือกช่วงเวลาปัจจุบันของการแข่งขัน ระบบจะปรับสวิตช์เปิด-ปิดทุกส่วนให้อัตโนมัติทันที
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => applyPreset('p1_open_registration')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer group flex flex-col justify-between gap-2 ${
              locks.allowRegistration && locks.allowEditParticipants && !locks.allowDownloadCertificates
                ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-prompt">
                ช่วงที่ ๑
              </span>
              <p className="font-bold text-xs font-prompt text-slate-800 group-hover:text-emerald-700 mt-1">
                เปิดรับสมัครเต็มรูปแบบ
              </p>
              <p className="text-[11px] text-slate-500 font-sarabun">รร. สมัคร & แก้ไขได้</p>
            </div>
            <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
              <span>เลือกใช้งาน</span> →
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('p2_edit_only')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer group flex flex-col justify-between gap-2 ${
              !locks.allowRegistration && locks.allowEditParticipants && !locks.allowDownloadCertificates
                ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:border-amber-300 hover:bg-amber-50/50'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-prompt">
                ช่วงที่ ๒
              </span>
              <p className="font-bold text-xs font-prompt text-slate-800 group-hover:text-amber-700 mt-1">
                ปิดรับสมัคร (แก้ไขได้)
              </p>
              <p className="text-[11px] text-slate-500 font-sarabun">ปิดรับใหม่ / แก้ไขตามเกณฑ์</p>
            </div>
            <span className="text-[10px] text-amber-700 font-bold flex items-center gap-1">
              <span>เลือกใช้งาน</span> →
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('p3_competition_live')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer group flex flex-col justify-between gap-2 ${
              !locks.allowRegistration && !locks.allowEditParticipants && locks.allowNetworkScoring && !locks.allowDownloadCertificates
                ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-300 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-prompt">
                ช่วงที่ ๓
              </span>
              <p className="font-bold text-xs font-prompt text-slate-800 group-hover:text-blue-700 mt-1">
                ล็อกรายชื่อเพื่อแข่งขัน
              </p>
              <p className="text-[11px] text-slate-500 font-sarabun">พิมพ์สูจิบัตร / บันทึกคะแนน</p>
            </div>
            <span className="text-[10px] text-blue-700 font-bold flex items-center gap-1">
              <span>เลือกใช้งาน</span> →
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('p4_district_scoring')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer group flex flex-col justify-between gap-2 ${
              !locks.allowNetworkScoring && locks.allowDistrictScoring && !locks.allowDownloadCertificates
                ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-300 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-prompt">
                ช่วงที่ ๔
              </span>
              <p className="font-bold text-xs font-prompt text-slate-800 group-hover:text-indigo-700 mt-1">
                ตัดสินระดับเขตพื้นที่
              </p>
              <p className="text-[11px] text-slate-500 font-sarabun">กรรมการเขตบันทึกผล</p>
            </div>
            <span className="text-[10px] text-indigo-700 font-bold flex items-center gap-1">
              <span>เลือกใช้งาน</span> →
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyPreset('p5_certificates_open')}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer group flex flex-col justify-between gap-2 ${
              locks.allowDownloadCertificates
                ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-300 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:border-purple-300 hover:bg-purple-50/50'
            }`}
          >
            <div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-prompt">
                ช่วงที่ ๕
              </span>
              <p className="font-bold text-xs font-prompt text-slate-800 group-hover:text-purple-700 mt-1">
                เปิดพิมพ์เกียรติบัตร
              </p>
              <p className="text-[11px] text-slate-500 font-sarabun">สิ้นสุดงาน / ดาวน์โหลดได้</p>
            </div>
            <span className="text-[10px] text-purple-700 font-bold flex items-center gap-1">
              <span>เลือกใช้งาน</span> →
            </span>
          </button>
        </div>
      </div>

      {/* 6 Granular Feature Control Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Card 1: ระบบรับสมัคร / ลงทะเบียนผู้เข้าแข่งขัน */}
        <div className={`p-5 rounded-3xl border transition-all ${
          locks.allowRegistration 
            ? 'bg-white border-blue-200/90 shadow-sm' 
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowRegistration ? 'bg-blue-600' : 'bg-slate-400'
              }`}>
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๑. ระบบรับสมัคร / ลงทะเบียนผู้เข้าแข่งขัน
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  การลงทะเบียนนักเรียนและครูฝึกสอน (179 โรงเรียน)
                </p>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              onClick={() => handleToggle('allowRegistration')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                locks.allowRegistration ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowRegistration ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 space-y-2.5 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะตามเวลาจริง:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                regEval.isOpen
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : regEval.status === 'not_started'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-red-50 text-red-600 border border-red-200'
              }`}>
                {regEval.isOpen ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {regEval.statusLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  วัน-เวลา เปิดรับสมัคร:
                </label>
                <input
                  type="datetime-local"
                  value={locks.registrationStartAt || ''}
                  onChange={e => handleChangeField('registrationStartAt', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  วัน-เวลา ปิดรับสมัคร:
                </label>
                <input
                  type="datetime-local"
                  value={locks.registrationEndAt || ''}
                  onChange={e => handleChangeField('registrationEndAt', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className={`p-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
              regEval.isInvalidRange
                ? 'bg-red-50 border-red-200 text-red-700 font-bold'
                : 'bg-blue-50/70 border-blue-200/70 text-blue-800'
            }`}>
              <span className="inline-flex items-center gap-1.5">
                {regEval.isInvalidRange ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>เวลาปิดต้องไม่น้อยกว่าเวลาเปิดรับสมัคร</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>ช่วงเวลา: {regEval.rangeText}</span>
                  </>
                )}
              </span>
              {(locks.registrationStartAt || locks.registrationEndAt) && (
                <button
                  type="button"
                  onClick={() => setLocks(prev => ({ ...prev, registrationStartAt: '', registrationEndAt: '' }))}
                  className="text-[10px] font-bold text-rose-600 hover:underline shrink-0 cursor-pointer flex items-center gap-0.5"
                >
                  <RotateCcw className="w-2.5 h-2.5" /> ล้าง
                </button>
              )}
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแสดงกำหนดการเพิ่มเติม (ถ้ามี):
              </label>
              <input
                type="text"
                value={locks.registrationDeadline || ''}
                onChange={e => handleChangeField('registrationDeadline', e.target.value)}
                placeholder="เช่น ๑๐ พฤศจิกายน ๒๕๖๙ เวลา ๑๖.๓๐ น."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแจ้งเตือนเมื่อปิดรับสมัคร:
              </label>
              <input
                type="text"
                value={locks.registrationClosedNote || ''}
                onChange={e => handleChangeField('registrationClosedNote', e.target.value)}
                placeholder="ข้อความที่ต้องการแจ้งให้โรงเรียนทราบ..."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Card 2: ระบบแก้ไข / เปลี่ยนตัวผู้เข้าแข่งขัน */}
        <div className={`p-5 rounded-3xl border transition-all ${
          locks.allowEditParticipants 
            ? 'bg-white border-blue-200/90 shadow-sm' 
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowEditParticipants ? 'bg-amber-500' : 'bg-slate-400'
              }`}>
                <Edit3 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๒. กรอบเวลาแก้ไขรายชื่อนักเรียนและครู
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  กำหนดช่วงเวลาเปิด-ปิดให้โรงเรียนแก้ไข/เปลี่ยนตัวนักเรียนและครูระดับเขต
                </p>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              onClick={() => handleToggle('allowEditParticipants')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                locks.allowEditParticipants ? 'bg-amber-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowEditParticipants ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 space-y-2.5 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะตามเวลาจริง:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                editEval.isOpen
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : editEval.status === 'not_started'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-red-50 text-red-600 border border-red-200'
              }`}>
                {editEval.isOpen ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {editEval.statusLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  วัน-เวลา เปิดให้แก้ไขรายชื่อ:
                </label>
                <input
                  type="datetime-local"
                  value={locks.editStartAt || ''}
                  onChange={e => handleChangeField('editStartAt', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  วัน-เวลา ปิดการแก้ไขรายชื่อ:
                </label>
                <input
                  type="datetime-local"
                  value={locks.editEndAt || ''}
                  onChange={e => handleChangeField('editEndAt', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className={`p-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
              editEval.isInvalidRange
                ? 'bg-red-50 border-red-200 text-red-700 font-bold'
                : 'bg-amber-50/70 border-amber-200/70 text-amber-900'
            }`}>
              <span className="inline-flex items-center gap-1.5">
                {editEval.isInvalidRange ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>เวลาปิดการแก้ไขต้องไม่น้อยกว่าเวลาเปิด</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>ช่วงเวลา: {editEval.rangeText}</span>
                  </>
                )}
              </span>
              {(locks.editStartAt || locks.editEndAt) && (
                <button
                  type="button"
                  onClick={() => setLocks(prev => ({ ...prev, editStartAt: '', editEndAt: '' }))}
                  className="text-[10px] font-bold text-rose-600 hover:underline shrink-0 cursor-pointer flex items-center gap-0.5"
                >
                  <RotateCcw className="w-2.5 h-2.5" /> ล้าง
                </button>
              )}
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแสดงกำหนดการเพิ่มเติม (ถ้ามี):
              </label>
              <input
                type="text"
                value={locks.editDeadline || ''}
                onChange={e => handleChangeField('editDeadline', e.target.value)}
                placeholder="เช่น ๑๒ พฤศจิกายน ๒๕๖๙ เวลา ๑๖.๓๐ น."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแจ้งเตือนเมื่อปิดการแก้ไข:
              </label>
              <input
                type="text"
                value={locks.editClosedNote || ''}
                onChange={e => handleChangeField('editClosedNote', e.target.value)}
                placeholder="ข้อความชี้แจงเมื่อโรงเรียนไม่สามารถแก้ไขได้..."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Card 3: ระบบบันทึกคะแนนระดับกลุ่มเครือข่าย */}
        <div className={`p-5 rounded-3xl border transition-all ${
          locks.allowNetworkScoring 
            ? 'bg-white border-blue-200/90 shadow-sm' 
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowNetworkScoring ? 'bg-emerald-600' : 'bg-slate-400'
              }`}>
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๓. การบันทึกคะแนนระดับกลุ่มเครือข่าย
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  การให้คะแนนและจัดอันดับโดยแอดมินเครือข่าย 18 กลุ่ม
                </p>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              onClick={() => handleToggle('allowNetworkScoring')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                locks.allowNetworkScoring ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowNetworkScoring ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 space-y-2 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะปัจจุบัน:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[11px] ${
                locks.allowNetworkScoring ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
              }`}>
                {locks.allowNetworkScoring ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {locks.allowNetworkScoring ? 'เปิดบันทึกคะแนนเครือข่าย' : 'ปิดการบันทึกคะแนนแล้ว'}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                กำหนดวันสิ้นสุดการตัดสินเครือข่าย:
              </label>
              <input
                type="text"
                value={locks.networkScoringDeadline || ''}
                onChange={e => handleChangeField('networkScoringDeadline', e.target.value)}
                placeholder="เช่น ๑๐ พฤศจิกายน ๒๕๖๙ เวลา ๑๘.๐๐ น."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Card 4: การส่ง/โอนข้อมูลตัวแทนระดับเขต */}
        <div className={`p-5 rounded-3xl border transition-all ${
          locks.allowTransferToDistrict 
            ? 'bg-white border-blue-200/90 shadow-sm' 
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowTransferToDistrict ? 'bg-cyan-600' : 'bg-slate-400'
              }`}>
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๔. การโอนย้ายตัวแทนชนะเลิศ สู่ระดับเขต
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  การส่งต่อรายชื่อตัวแทนกลุ่มเครือข่ายเข้าสู่ศูนย์ระดับเขต
                </p>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              disabled={!locks.districtCompetitionOpen && !locks.allowTransferToDistrict}
              onClick={() => {
                if (!locks.districtCompetitionOpen && !locks.allowTransferToDistrict) {
                  addToast('กรุณาเปิด "การแข่งขันระดับเขตพื้นที่" ด้านบนก่อนเปิดรับโอนตัวแทนเข้าเขต', 'warning');
                  return;
                }
                handleToggle('allowTransferToDistrict');
              }}
              className={`relative inline-flex h-7 w-13 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                !locks.districtCompetitionOpen && !locks.allowTransferToDistrict
                  ? 'bg-slate-200 opacity-60 cursor-not-allowed'
                  : locks.allowTransferToDistrict
                  ? 'bg-cyan-600 cursor-pointer'
                  : 'bg-slate-300 cursor-pointer'
              }`}
              title={!locks.districtCompetitionOpen ? 'ต้องเปิดการแข่งขันระดับเขตพื้นที่ก่อน' : undefined}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowTransferToDistrict ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 space-y-2 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะปัจจุบัน:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[11px] ${
                locks.allowTransferToDistrict ? 'bg-cyan-50 text-cyan-700' : 'bg-red-50 text-red-600'
              }`}>
                {locks.allowTransferToDistrict ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {locks.allowTransferToDistrict ? 'เปิดรับส่งตัวแทนเข้าเขต' : 'ปิดรับส่งตัวแทนแล้ว'}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                กำหนดส่งตัวแทนสู่ระดับเขต:
              </label>
              <input
                type="text"
                value={locks.transferDeadline || ''}
                onChange={e => handleChangeField('transferDeadline', e.target.value)}
                placeholder="เช่น ๑๒ พฤศจิกายน ๒๕๖๙ เวลา ๑๘.๐๐ น."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        {/* Card 5: ระบบบันทึกคะแนนระดับเขตพื้นที่ */}
        <div className={`p-5 rounded-3xl border transition-all ${
          locks.allowDistrictScoring 
            ? 'bg-white border-blue-200/90 shadow-sm' 
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowDistrictScoring ? 'bg-indigo-600' : 'bg-slate-400'
              }`}>
                <Building className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๕. การบันทึกคะแนนระดับเขตพื้นที่
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  การตัดสินและบันทึกคะแนนโดยคณะกรรมการระดับเขต
                </p>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              onClick={() => handleToggle('allowDistrictScoring')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                locks.allowDistrictScoring ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowDistrictScoring ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 space-y-2 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะปัจจุบัน:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[11px] ${
                locks.allowDistrictScoring ? 'bg-indigo-50 text-indigo-700' : 'bg-red-50 text-red-600'
              }`}>
                {locks.allowDistrictScoring ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {locks.allowDistrictScoring ? 'เปิดบันทึกคะแนนระดับเขต' : 'ปิดการบันทึกคะแนนแล้ว'}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                กำหนดสิ้นสุดการตัดสินระดับเขต:
              </label>
              <input
                type="text"
                value={locks.districtScoringDeadline || ''}
                onChange={e => handleChangeField('districtScoringDeadline', e.target.value)}
                placeholder="เช่น ๑๗ พฤศจิกายน ๒๕๖๙ เวลา ๑๘.๐๐ น."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Card 6: ระบบดาวน์โหลดและพิมพ์เกียรติบัตร */}
        <div className={`p-5 rounded-3xl border transition-all ${
          locks.allowDownloadCertificates 
            ? 'bg-white border-blue-200/90 shadow-sm' 
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowDownloadCertificates ? 'bg-purple-600' : 'bg-slate-400'
              }`}>
                <Download className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๖. ระบบดาวน์โหลดและพิมพ์เกียรติบัตร
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  เปิดให้โรงเรียน ครู และนักเรียนพิมพ์เกียรติบัตรออนไลน์
                </p>
              </div>
            </div>

            {/* Switch Toggle */}
            <button
              type="button"
              onClick={() => handleToggle('allowDownloadCertificates')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                locks.allowDownloadCertificates ? 'bg-purple-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowDownloadCertificates ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 space-y-2 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะปัจจุบัน:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full text-[11px] ${
                locks.allowDownloadCertificates ? 'bg-purple-50 text-purple-700' : 'bg-red-50 text-red-600'
              }`}>
                {locks.allowDownloadCertificates ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {locks.allowDownloadCertificates ? 'เปิดให้พิมพ์เกียรติบัตร' : 'ยังไม่เปิดให้ดาวน์โหลด'}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแจ้งเตือนเมื่อยังไม่เปิดให้พิมพ์:
              </label>
              <input
                type="text"
                value={locks.certificateClosedNote || ''}
                onChange={e => handleChangeField('certificateClosedNote', e.target.value)}
                placeholder="เช่น อยู่ระหว่างการตรวจสอบและอนุมัติผลอย่างเป็นทางการ..."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>
        </div>

        {/* Card 7: ระบบประกาศและดูผลการแข่งขัน */}
        <div className={`p-5 rounded-3xl border transition-all md:col-span-2 ${
          locks.allowViewResults
            ? 'bg-white border-emerald-200/90 shadow-sm'
            : 'bg-slate-50/90 border-slate-300/80'
        }`}>
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                locks.allowViewResults ? 'bg-violet-600' : 'bg-slate-400'
              }`}>
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ๗. ระบบประกาศและดูผลการแข่งขัน
                </h4>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  เปิด/ปิดการแสดงผลคะแนน เหรียญรางวัล และอันดับสำหรับการ์ด &quot;ดูผลการแข่งขัน&quot;
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleToggle('allowViewResults')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                locks.allowViewResults ? 'bg-violet-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  locks.allowViewResults ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-sarabun items-center">
            <div className="flex items-center justify-between md:justify-start md:gap-3">
              <span className="text-slate-500">สถานะปัจจุบัน:</span>
              <span className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                locks.allowViewResults ? 'bg-violet-50 text-violet-700' : 'bg-red-50 text-red-600'
              }`}>
                {locks.allowViewResults ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {locks.allowViewResults ? 'เปิดให้ดูผลการแข่งขัน' : 'ปิดการดูผลไว้ชั่วคราว'}
              </span>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแจ้งเตือนเมื่อยังไม่เปิดให้ดูผล:
              </label>
              <input
                type="text"
                value={locks.resultsClosedNote || ''}
                onChange={e => handleChangeField('resultsClosedNote', e.target.value)}
                placeholder="เช่น ระบบยังไม่เปิดให้ดูผลการแข่งขัน อยู่ระหว่างตรวจสอบคะแนน..."
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>
        </div>

      </div>

      {/* Bottom Save Action Button */}
      <div className="flex justify-end pt-2">
        <button
          onClick={() => handleSaveAll()}
          disabled={isSaving}
          className="w-full sm:w-auto px-8 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm font-prompt shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'กำลังบันทึกข้อมูล...' : 'บันทึกการตั้งค่าทั้งหมด'}</span>
        </button>
      </div>

    </div>
  );
};

export default SystemLocksControl;
