import React, { useState, useEffect } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import {
  Clock, UserPlus, Edit3, Lock, Unlock, CheckCircle2, Save, RotateCcw, Building2, Shield, Download, Trophy,
  Calendar, MapPin, Megaphone, Sparkles, AlertTriangle
} from 'lucide-react';
import {
  DEFAULT_NETWORK_SCHEDULE,
  NETWORK_STAGE_OPTIONS,
  getNetworkStageMeta,
  evaluateTimeWindow,
  parseLocalDateTime,
  formatThaiDateTime,
  formatThaiDateRange,
} from '../utils/scheduleUtils';

const NetworkScheduleControl = ({ networkName, canEdit = false, user }) => {
  const {
    networkSchedules,
    systemLocks,
    updateNetworkSchedule,
    resetNetworkSchedule,
    toggleSystemLock,
  } = useCompetition();
  const { addToast, confirmDialog } = useToast();

  const existingCustom = networkName ? networkSchedules?.[networkName] : null;
  const isCustom = !!existingCustom;

  const buildInitialForm = () => {
    if (existingCustom) {
      return { ...DEFAULT_NETWORK_SCHEDULE, ...existingCustom };
    }
    return {
      isCompetitionOpen: false,
      allowRegistration: systemLocks?.allowRegistration !== false,
      registrationStartAt: systemLocks?.registrationStartAt || '',
      registrationEndAt: systemLocks?.registrationEndAt || '',
      registrationClosedNote: DEFAULT_NETWORK_SCHEDULE.registrationClosedNote,
      allowEditParticipants: systemLocks?.allowEditParticipants !== false,
      editStartAt: systemLocks?.editStartAt || '',
      editEndAt: systemLocks?.editEndAt || '',
      editClosedNote: DEFAULT_NETWORK_SCHEDULE.editClosedNote,
      stageStatus: '',
      competitionStartDate: '',
      competitionEndDate: '',
      competitionDateText: '',
      competitionTimeText: '',
      venueName: '',
      networkAnnouncement: '',
    };
  };

  const [form, setForm] = useState(buildInitialForm);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setForm(buildInitialForm());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkName, networkSchedules]);

  const regEval = evaluateTimeWindow({
    enabled: form.allowRegistration !== false,
    startAt: form.registrationStartAt,
    endAt: form.registrationEndAt,
    closedNote: form.registrationClosedNote,
    actionLabel: `รับสมัครกลุ่มเครือข่าย ${networkName}`,
  });

  const editEval = evaluateTimeWindow({
    enabled: form.allowEditParticipants !== false,
    startAt: form.editStartAt,
    endAt: form.editEndAt,
    closedNote: form.editClosedNote,
    actionLabel: `แก้ไขรายชื่อนักเรียนและครูกลุ่มเครือข่าย ${networkName}`,
  });

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canEdit || !networkName) return;

    const regStart = parseLocalDateTime(form.registrationStartAt);
    const regEnd = parseLocalDateTime(form.registrationEndAt);
    if (regStart && regEnd && regEnd < regStart) {
      addToast('วัน-เวลาปิดรับสมัครต้องไม่น้อยกว่าวัน-เวลาเปิดรับสมัคร', 'error');
      return;
    }

    const editStart = parseLocalDateTime(form.editStartAt);
    const editEnd = parseLocalDateTime(form.editEndAt);
    if (editStart && editEnd && editEnd < editStart) {
      addToast('วัน-เวลาปิดการแก้ไขรายชื่อต้องไม่น้อยกว่าวัน-เวลาเปิดแก้ไข', 'error');
      return;
    }

    if (form.competitionStartDate && form.competitionEndDate && form.competitionEndDate < form.competitionStartDate) {
      addToast('วันสิ้นสุดการแข่งขันต้องไม่น้อยกว่าวันเริ่มแข่งขัน', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await updateNetworkSchedule(networkName, {
        isCompetitionOpen: Boolean(form.isCompetitionOpen),
        allowRegistration: form.allowRegistration !== false,
        registrationStartAt: form.registrationStartAt || '',
        registrationEndAt: form.registrationEndAt || '',
        registrationClosedNote: form.registrationClosedNote || DEFAULT_NETWORK_SCHEDULE.registrationClosedNote,
        allowEditParticipants: form.allowEditParticipants !== false,
        editStartAt: form.editStartAt || '',
        editEndAt: form.editEndAt || '',
        editClosedNote: form.editClosedNote || DEFAULT_NETWORK_SCHEDULE.editClosedNote,
        stageStatus: form.stageStatus || '',
        competitionStartDate: form.competitionStartDate || '',
        competitionEndDate: form.competitionEndDate || '',
        competitionDateText: (form.competitionDateText || '').trim(),
        competitionTimeText: (form.competitionTimeText || '').trim(),
        venueName: (form.venueName || '').trim(),
        networkAnnouncement: (form.networkAnnouncement || '').trim(),
        updatedBy: user?.displayName || user?.email || 'แอดมินกลุ่มเครือข่าย',
      });
      addToast(`บันทึกกรอบเวลาของ "${networkName}" เรียบร้อยแล้ว`, 'success');
    } catch {
      addToast('เกิดข้อผิดพลาดในการบันทึกกรอบเวลากลุ่มเครือข่าย', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToDistrict = async () => {
    if (!canEdit || !networkName) return;
    const ok = await confirmDialog({
      title: 'รีเซ็ตกรอบเวลากลุ่มเครือข่าย',
      message: `ต้องการล้างการตั้งค่าเฉพาะของ "${networkName}" และกลับไปใช้กรอบเวลาเริ่มต้นจากระดับเขตพื้นที่หรือไม่?`,
      confirmText: 'ล้างและใช้ค่าระดับเขต',
      variant: 'warning',
    });
    if (!ok) return;
    setIsSaving(true);
    try {
      await resetNetworkSchedule(networkName);
      addToast(`รีเซ็ตกรอบเวลาของ "${networkName}" กลับไปใช้ค่าเริ่มต้นระดับเขตแล้ว`, 'info');
    } catch {
      addToast('เกิดข้อผิดพลาดในการรีเซ็ตกรอบเวลา', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* Header Banner (Unified Pastel Glass Style) */}
      <div className="relative overflow-hidden p-5 sm:p-6 rounded-3xl bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_18px_45px_-18px_rgba(16,185,129,0.22)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-emerald-200/25 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>กลุ่มเครือข่าย: {networkName}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-prompt border ${
                  isCustom
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-sky-50 text-sky-700 border-sky-200'
                }`}
              >
                {isCustom ? 'กำหนดเฉพาะกลุ่มเครือข่ายแล้ว' : 'ใช้ค่าเริ่มต้นจากระดับเขตพื้นที่'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-900">
              กำหนดกรอบเวลารับสมัคร &amp; แก้ไขรายชื่อนักเรียน/ครู (ระดับกลุ่มเครือข่าย)
            </h2>
            <p className="text-xs text-slate-600 font-sarabun">
              {canEdit
                ? 'แอดมินกลุ่มเครือข่ายสามารถกำหนดวัน-เวลาเปิดรับสมัคร และช่วงเวลาแก้ไขรายชื่อนักเรียน/ครูเฉพาะกลุ่มของตนเองได้'
                : 'มุมมองดูอย่างเดียว (สิทธิ์การตั้งค่ากรอบเวลาเป็นของแอดมินกลุ่มเครือข่าย)'}
            </p>
            {existingCustom?.updatedAt && (
              <p className="text-[11px] text-slate-400 font-sarabun">
                อัปเดตล่าสุด: {formatThaiDateTime(existingCustom.updatedAt)}
                {existingCustom.updatedBy ? ` • โดย ${existingCustom.updatedBy}` : ''}
              </p>
            )}
          </div>
        </div>

        {canEdit && (
          <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
            {isCustom && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleResetToDistrict}
                className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold font-prompt flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ใช้ค่าเริ่มต้นเขต</span>
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-xs sm:text-sm font-prompt shadow-md shadow-emerald-500/25 flex items-center gap-2 cursor-pointer transition-all"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกกรอบเวลากลุ่ม'}</span>
            </button>
          </div>
        )}
      </div>

      {!canEdit && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-sarabun flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-600 shrink-0" />
          <span>คุณกำลังดูกรอบเวลาของกลุ่มเครือข่าย {networkName} แบบอ่านอย่างเดียว</span>
        </div>
      )}

      {/* Stage Status + Competition Date + Main Venue + Network Announcement */}
      {(() => {
        const isOpen = Boolean(form.isCompetitionOpen);
        const liveStageMeta = getNetworkStageMeta(form.stageStatus || '', regEval, {
          isCompetitionOpen: isOpen,
          competitionStartDate: form.competitionStartDate || '',
          competitionEndDate: form.competitionEndDate || '',
        });
        const formattedAutoDate = formatThaiDateRange(
          form.competitionStartDate || '',
          form.competitionEndDate || ''
        );
        return (
          <div className="glass-panel p-5 rounded-3xl border border-emerald-200/80 bg-white space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                  isOpen ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-slate-400'
                }`}>
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm font-prompt text-slate-800">
                    เปิด-ปิดการแข่งขัน • กำหนดวันแข่งขัน • สนามแข่งประจำกลุ่มเครือข่าย
                  </h3>
                  <p className="text-[11px] text-slate-500 font-sarabun">
                    แอดมินเครือข่ายกำหนดวันแข่งของกลุ่มตนเองได้อิสระ เครือข่ายที่ยังไม่เปิดจะเป็นสถานะ Non-Active บนหน้าแรก
                  </p>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-prompt border shrink-0 self-start sm:self-auto ${liveStageMeta.badgeClass}`}>
                <span className={`w-2 h-2 rounded-full ${liveStageMeta.dotClass}`} />
                <span>{liveStageMeta.label}</span>
              </span>
            </div>

            {/* Master Open/Close Competition Toggle for this Network */}
            <div className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
              isOpen
                ? 'bg-emerald-50/75 border-emerald-200 text-emerald-950'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 ${
                  isOpen ? 'bg-emerald-600' : 'bg-slate-400'
                }`}>
                  {isOpen ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold font-prompt">
                    {isOpen
                      ? 'เปิดดำเนินการแข่งขันระดับกลุ่มเครือข่ายแล้ว (Active บนหน้าแรก)'
                      : 'ยังไม่เปิดการแข่งขันระดับกลุ่มเครือข่าย (แสดงแบบ Non-Active)'}
                  </p>
                  <p className="text-[11px] opacity-80 font-sarabun">
                    {isOpen
                      ? 'การ์ดของเครือข่ายนี้บนหน้าแรกจะแสดงสีสดใส พร้อมวัน-เวลา-สถานที่ และเปิดให้กดเข้าดูได้'
                      : 'เมื่อเปิดสวิตช์และบันทึก การ์ดของเครือข่ายนี้จะเปลี่ยนเป็น Active บนหน้าแรกทันที'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setForm((p) => ({ ...p, isCompetitionOpen: !p.isCompetitionOpen }))}
                aria-label="สลับสถานะเปิด-ปิดการแข่งขันของเครือข่าย"
                className={`relative inline-flex h-7 w-13 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 self-start sm:self-center ${
                  isOpen ? 'bg-emerald-600' : 'bg-slate-300'
                } ${canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                    isOpen ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className={`space-y-2 transition-opacity ${isOpen ? '' : 'opacity-60'}`}>
              <label className="text-xs font-bold text-slate-700 font-prompt block">
                ระยะสถานะของกลุ่มเครือข่าย (ใช้เมื่อเปิดการแข่งขันแล้ว)
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => canEdit && setForm((p) => ({ ...p, stageStatus: '' }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold font-prompt border transition-all ${
                    !form.stageStatus
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-500 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  } ${canEdit ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'}`}
                >
                  อัตโนมัติตามวันแข่ง / เวลารับสมัคร
                </button>
                {NETWORK_STAGE_OPTIONS.map((opt) => {
                  const selected = form.stageStatus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => canEdit && setForm((p) => ({ ...p, stageStatus: opt.id }))}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold font-prompt border transition-all ${
                        selected
                          ? `${opt.badgeClass} ring-2 ring-emerald-300 shadow-xs`
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      } ${canEdit ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real Date Pickers + Time + Venue */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-sarabun">
              <div>
                <label className="font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  <span>วันเริ่มแข่งขัน</span>
                </label>
                <input
                  type="date"
                  disabled={!canEdit}
                  value={form.competitionStartDate || ''}
                  onChange={(e) => setForm((p) => ({ ...p, competitionStartDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none disabled:opacity-70 font-sans"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  <span>วันสิ้นสุดการแข่งขัน</span>
                </label>
                <input
                  type="date"
                  disabled={!canEdit}
                  value={form.competitionEndDate || ''}
                  onChange={(e) => setForm((p) => ({ ...p, competitionEndDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none disabled:opacity-70 font-sans"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  <span>เวลาแข่งขัน</span>
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.competitionTimeText || ''}
                  onChange={(e) => setForm((p) => ({ ...p, competitionTimeText: e.target.value }))}
                  placeholder="เช่น ๐๘.๓๐ – ๑๖.๓๐ น."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none disabled:opacity-70"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-500" />
                  <span>สถานที่ / สนามแข่งขันหลัก</span>
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.venueName || ''}
                  onChange={(e) => setForm((p) => ({ ...p, venueName: e.target.value }))}
                  placeholder="เช่น โรงเรียนบ้านเขื่องคำ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none disabled:opacity-70"
                />
              </div>
            </div>

            {formattedAutoDate && (
              <p className="text-[11px] text-emerald-700 font-sarabun">
                รูปแบบวันแข่งที่จะแสดงบนการ์ด: <strong>{form.competitionDateText?.trim() || formattedAutoDate}</strong>
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-sarabun">
              <div>
                <label className="font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>ข้อความวันแข่งแบบกำหนดเอง (ไม่บังคับ — เว้นว่างเพื่อใช้จากปฏิทินด้านบน)</span>
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.competitionDateText || ''}
                  onChange={(e) => setForm((p) => ({ ...p, competitionDateText: e.target.value }))}
                  placeholder={formattedAutoDate || 'เช่น ๑๒ – ๑๓ ธันวาคม ๒๕๖๙'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none disabled:opacity-70"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 flex items-center gap-1.5 mb-1">
                  <Megaphone className="w-3.5 h-3.5 text-amber-500" />
                  <span>ประกาศสั้นถึงโรงเรียนในเครือข่าย (ไม่บังคับ)</span>
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.networkAnnouncement || ''}
                  onChange={(e) => setForm((p) => ({ ...p, networkAnnouncement: e.target.value }))}
                  placeholder="เช่น ขอให้ทุกโรงเรียนอัปโหลดรูปภาพนักเรียนและครูให้ครบก่อนวันศุกร์"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none disabled:opacity-70"
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Two Cards: Registration Window & Edit Student/Teacher Window */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Registration Timeframe */}
        <div className="glass-panel p-5 rounded-3xl border border-slate-200 bg-white space-y-3 shadow-xs">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs ${
                form.allowRegistration ? 'bg-blue-600' : 'bg-slate-400'
              }`}>
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm font-prompt text-slate-800">
                  ๑. กรอบเวลาเปิดรับสมัครเข้าร่วมแข่งขัน
                </h3>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  สำหรับการส่งใบสมัครของโรงเรียนในกลุ่มเครือข่าย
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!canEdit}
              onClick={() => canEdit && setForm(p => ({ ...p, allowRegistration: !p.allowRegistration }))}
              className={`relative inline-flex h-7 w-13 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                form.allowRegistration ? 'bg-blue-600' : 'bg-slate-300'
              } ${canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                  form.allowRegistration ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="space-y-2.5 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะตามเวลาจริง:</span>
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                regEval.isOpen
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : regEval.status === 'not_started'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-red-50 text-red-600 border-red-200'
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
                  disabled={!canEdit}
                  value={form.registrationStartAt || ''}
                  onChange={e => setForm(p => ({ ...p, registrationStartAt: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  วัน-เวลา ปิดรับสมัคร:
                </label>
                <input
                  type="datetime-local"
                  disabled={!canEdit}
                  value={form.registrationEndAt || ''}
                  onChange={e => setForm(p => ({ ...p, registrationEndAt: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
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
                    <span>เวลาปิดรับสมัครต้องไม่น้อยกว่าเวลาเปิด</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>ช่วงเวลา: {regEval.rangeText}</span>
                  </>
                )}
              </span>
              {canEdit && (form.registrationStartAt || form.registrationEndAt) && (
                <button
                  type="button"
                  onClick={() => setForm(p => ({ ...p, registrationStartAt: '', registrationEndAt: '' }))}
                  className="text-[10px] font-bold text-rose-600 hover:underline shrink-0 cursor-pointer"
                >
                  ล้างช่วงเวลา
                </button>
              )}
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแจ้งเตือนเมื่อปิดรับสมัคร:
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.registrationClosedNote || ''}
                onChange={e => setForm(p => ({ ...p, registrationClosedNote: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-blue-500 disabled:bg-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Edit Students/Teachers Timeframe */}
        <div className="glass-panel p-5 rounded-3xl border border-slate-200 bg-white space-y-3 shadow-xs">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs ${
                form.allowEditParticipants ? 'bg-amber-500' : 'bg-slate-400'
              }`}>
                <Edit3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm font-prompt text-slate-800">
                  ๒. กรอบเวลาแก้ไขรายชื่อนักเรียนและครู
                </h3>
                <p className="text-[11px] text-slate-500 font-sarabun">
                  สำหรับแก้ไขชื่อ เปลี่ยนตัว หรืออัปโหลดรูปถ่ายในกลุ่มเครือข่าย
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!canEdit}
              onClick={() => canEdit && setForm(p => ({ ...p, allowEditParticipants: !p.allowEditParticipants }))}
              className={`relative inline-flex h-7 w-13 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                form.allowEditParticipants ? 'bg-amber-500' : 'bg-slate-300'
              } ${canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                  form.allowEditParticipants ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="space-y-2.5 text-xs font-sarabun">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">สถานะตามเวลาจริง:</span>
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                editEval.isOpen
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : editEval.status === 'not_started'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-red-50 text-red-600 border-red-200'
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
                  disabled={!canEdit}
                  value={form.editStartAt || ''}
                  onChange={e => setForm(p => ({ ...p, editStartAt: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-amber-500 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">
                  วัน-เวลา ปิดการแก้ไขรายชื่อ:
                </label>
                <input
                  type="datetime-local"
                  disabled={!canEdit}
                  value={form.editEndAt || ''}
                  onChange={e => setForm(p => ({ ...p, editEndAt: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-amber-500 disabled:bg-slate-100"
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
              {canEdit && (form.editStartAt || form.editEndAt) && (
                <button
                  type="button"
                  onClick={() => setForm(p => ({ ...p, editStartAt: '', editEndAt: '' }))}
                  className="text-[10px] font-bold text-rose-600 hover:underline shrink-0 cursor-pointer"
                >
                  ล้างช่วงเวลา
                </button>
              )}
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                ข้อความแจ้งเตือนเมื่อปิดการแก้ไข:
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.editClosedNote || ''}
                onChange={e => setForm(p => ({ ...p, editClosedNote: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-amber-500 disabled:bg-slate-100"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Public Access Toggles for Network Admin+ (ดาวน์โหลดเกียรติบัตร & ดูผลการแข่งขัน) */}
      <div className="glass-panel p-5 rounded-3xl border border-slate-200 bg-white space-y-3.5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-sm sm:text-base font-prompt text-slate-800">
              ๓. ควบคุมการเปิด–ปิดหน้าสาธารณะ (สิทธิ์แอดมินศูนย์เครือข่ายขึ้นไป)
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 font-sarabun">
              สามารถปิดการ์ด &quot;ดาวน์โหลดเกียรติบัตร&quot; และ &quot;ดูผลการแข่งขัน&quot; ไว้ชั่วคราวก่อนการแข่งขันแล้วเสร็จได้ทันที
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[
            {
              key: 'allowDownloadCertificates',
              title: 'ดาวน์โหลดเกียรติบัตร',
              desc: 'เปิด/ปิดสิทธิ์การพิมพ์และดาวน์โหลดเกียรติบัตรของโรงเรียนและบุคคลทั่วไป',
              icon: Download,
              activeColor: 'bg-blue-600',
              iconBg: 'bg-blue-600',
            },
            {
              key: 'allowViewResults',
              title: 'ดูผลการแข่งขัน',
              desc: 'เปิด/ปิดการแสดงผลคะแนน เหรียญรางวัล และอันดับการแข่งขันบนหน้าเว็บ',
              icon: Trophy,
              activeColor: 'bg-purple-600',
              iconBg: 'bg-purple-600',
            },
          ].map((item) => {
            const Icon = item.icon;
            const netCfg = networkName ? (networkSchedules?.[networkName] || {}) : {};
            const isOpen =
              typeof netCfg[item.key] === 'boolean'
                ? netCfg[item.key]
                : Boolean(systemLocks?.[item.key]);
            return (
              <div
                key={item.key}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                  isOpen ? 'bg-white border-slate-200' : 'bg-amber-50/50 border-amber-200/80'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs ${
                      isOpen ? item.iconBg : 'bg-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-xs sm:text-sm font-prompt text-slate-800">
                        {item.title}
                      </h4>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-prompt ${
                          isOpen
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {isOpen ? <CheckCircle2 className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                        <span>{isOpen ? 'เปิดให้ใช้งาน' : 'ปิดไว้ก่อน'}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-sarabun leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canEdit || !networkName}
                  onClick={async () => {
                    if (!canEdit || !networkName) return;
                    try {
                      const nextVal = !isOpen;
                      await updateNetworkSchedule(networkName, { [item.key]: nextVal });
                      addToast(
                        nextVal
                          ? `เปิด "${item.title}" เฉพาะเครือข่าย ${networkName} แล้ว`
                          : `ปิด "${item.title}" เฉพาะเครือข่าย ${networkName} ไว้ชั่วคราวแล้ว`,
                        nextVal ? 'success' : 'info'
                      );
                    } catch {
                      addToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะ', 'error');
                    }
                  }}
                  className={`relative inline-flex h-7 w-13 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                    isOpen ? item.activeColor : 'bg-slate-300'
                  } ${canEdit && networkName ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
                  title={isOpen ? `คลิกเพื่อปิด ${item.title}` : `คลิกเพื่อเปิด ${item.title}`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                      isOpen ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </form>
  );
};

export default NetworkScheduleControl;
