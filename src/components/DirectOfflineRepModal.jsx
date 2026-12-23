import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  UserPlus,
  Send,
  Save,
  Search,
  Trophy,
  School,
  AlertCircle,
  CheckCircle2,
  Lock,
  Loader2,
  Award,
  Phone,
} from 'lucide-react';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { computeAwardLevel } from '../firebase/firestore';
import { COMPETITION_GROUPS } from '../data/mockData';
import TeamMembersEditor from './TeamMembersEditor';
import {
  createEmptyStudent,
  createEmptyTeacher,
  resizeMemberSlots,
  estimatePayloadKB,
  flattenMembersForLegacyFields,
} from '../utils/memberUtils';
import { getCompetitionOfflineRepStatus } from '../utils/offlineRepUtils';

const STATUS_OPTION_TAG = {
  transferred: ' [โอนเขตแล้ว]',
  ready: ' [มีตัวแทนรอโอน]',
  has_scores: ' [มีคะแนนในระบบแล้ว]',
  available: '',
};

const DirectOfflineRepModal = ({
  isOpen,
  onClose,
  selectedNetwork,
  isTransferLocked = false,
  isDistrictClosed = false,
}) => {
  const {
    enabledCompetitions,
    schools,
    networkResults,
    registerDirectNetworkRepresentative,
  } = useCompetition();
  const { addToast } = useToast();

  const [groupFilter, setGroupFilter] = useState('ALL');
  const [compSearch, setCompSearch] = useState('');
  const [selectedCompId, setSelectedCompId] = useState('');

  const [schoolSearch, setSchoolSearch] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState('');

  const [students, setStudents] = useState([createEmptyStudent()]);
  const [teachers, setTeachers] = useState([createEmptyTeacher()]);
  const [teacherPhone, setTeacherPhone] = useState('');
  const [scoreInput, setScoreInput] = useState('');
  const [keepOpenAfterSave, setKeepOpenAfterSave] = useState(true);
  const [savingMode, setSavingMode] = useState(''); // '' | 'queue' | 'transfer'

  const networkSchools = useMemo(
    () =>
      (schools || [])
        .filter((s) => s.network === selectedNetwork)
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'th')),
    [schools, selectedNetwork]
  );

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return networkSchools;
    return networkSchools.filter(
      (s) =>
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.id || '').toLowerCase().includes(q)
    );
  }, [networkSchools, schoolSearch]);

  const selectableCompetitions = useMemo(
    () => (enabledCompetitions || []).filter((c) => !c.directDistrictOnly),
    [enabledCompetitions]
  );

  const availableGroups = useMemo(() => {
    const present = new Set(selectableCompetitions.map((c) => c.group).filter(Boolean));
    const ordered = COMPETITION_GROUPS.filter((g) => present.has(g));
    const extras = [...present].filter((g) => !COMPETITION_GROUPS.includes(g));
    return ['ALL', ...ordered, ...extras];
  }, [selectableCompetitions]);

  const filteredCompetitions = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return selectableCompetitions.filter((c) => {
      if (groupFilter !== 'ALL' && c.group !== groupFilter) return false;
      if (q) {
        const hay = `${c.code || ''} ${c.name || ''} ${c.level || ''} ${c.group || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectableCompetitions, groupFilter, compSearch]);

  const selectedCompetition = useMemo(
    () => selectableCompetitions.find((c) => c.id === selectedCompId) || null,
    [selectableCompetitions, selectedCompId]
  );

  const selectedSchool = useMemo(
    () => networkSchools.find((s) => s.id === selectedSchoolId || s.name === selectedSchoolId) || null,
    [networkSchools, selectedSchoolId]
  );

  const selectedCompStatus = useMemo(
    () => getCompetitionOfflineRepStatus(selectedCompId, selectedNetwork, networkResults),
    [selectedCompId, selectedNetwork, networkResults]
  );

  // Sync student/teacher slot counts & locked grade level when competition changes
  useEffect(() => {
    if (!selectedCompetition) return;
    const level = selectedCompetition.level || '';
    const maxStu = Math.max(1, Number(selectedCompetition.maxStudents) || 1);
    const maxTea = Math.max(1, Number(selectedCompetition.maxTeachers) || 1);
    setStudents((prev) => resizeMemberSlots(prev, Math.min(prev.length || 1, maxStu), level, createEmptyStudent));
    setTeachers((prev) => resizeMemberSlots(prev, Math.min(prev.length || 1, maxTea), '', createEmptyTeacher));
  }, [selectedCompetition?.id]);

  // Reset form fields when opening fresh
  useEffect(() => {
    if (!isOpen) return;
    setSelectedCompId('');
    setSelectedSchoolId('');
    setSchoolSearch('');
    setCompSearch('');
    setStudents([createEmptyStudent()]);
    setTeachers([createEmptyTeacher()]);
    setTeacherPhone('');
    setScoreInput('');
  }, [isOpen, selectedNetwork]);

  const liveAwardPreview = useMemo(() => {
    const raw = String(scoreInput || '').trim();
    const num = raw === '' ? 80 : Number(raw);
    if (Number.isNaN(num) || num < 0 || num > 100) return null;
    return {
      score: num,
      isDefault: raw === '',
      award: computeAwardLevel(num, 'competed'),
    };
  }, [scoreInput]);

  const handleSave = async (transferNow) => {
    if (savingMode) return;
    if (!selectedCompetition) {
      addToast('กรุณาเลือกรายการแข่งขัน', 'warning');
      return;
    }
    if (!selectedSchool) {
      addToast('กรุณาเลือกโรงเรียนในสังกัดเครือข่าย', 'warning');
      return;
    }

    const flattened = flattenMembersForLegacyFields(students, teachers);
    if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
      addToast('ขนาดรูปภาพรวมในทีมเกิน 850 KB กรุณาใช้รูปที่เล็กลง', 'error');
      return;
    }

    setSavingMode(transferNow ? 'transfer' : 'queue');
    try {
      const res = await registerDirectNetworkRepresentative({
        network: selectedNetwork,
        competition: selectedCompetition,
        school: selectedSchool,
        students,
        teachers,
        teacherPhone,
        scoreInput,
        transferNow,
      });

      if (res.transferred) {
        addToast(
          `บันทึกและโอนตัวแทน "${selectedSchool.name}" รายการ "${selectedCompetition.name}" ไประดับเขตเรียบร้อยแล้ว (รอแอดมินเขตฯ อนุมัติ)`,
          'success'
        );
      } else if (res.transferSkippedBecauseLocked) {
        addToast(
          `บันทึก "${selectedSchool.name}" เป็นตัวแทนพร้อมโอนแล้ว (ยังโอนไม่ได้เพราะเขตพื้นที่ยังไม่เปิดรับโอน)`,
          'info'
        );
      } else {
        addToast(
          `บันทึก "${selectedSchool.name}" เป็นตัวแทนอันดับ 1 พร้อมโอนเรียบร้อยแล้ว`,
          'success'
        );
      }

      if (keepOpenAfterSave) {
        setSelectedCompId('');
        setSelectedSchoolId('');
        setSchoolSearch('');
        setStudents([createEmptyStudent()]);
        setTeachers([createEmptyTeacher()]);
        setTeacherPhone('');
        setScoreInput('');
      } else {
        onClose();
      }
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถบันทึกตัวแทนได้', 'error');
    } finally {
      setSavingMode('');
    }
  };

  if (!isOpen) return null;

  const isCompBlocked = selectedCompStatus === 'transferred' || selectedCompStatus === 'ready';

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      onClick={() => {
        if (!savingMode) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                กรอกตัวแทนตรง (กรณีแข่งนอกระบบแล้ว)
              </h2>
              <p className="text-xs text-emerald-50/95 truncate">
                กลุ่มเครือข่าย {selectedNetwork} • บันทึกเป็นตัวแทนอันดับ 1 พร้อมโอนไประดับเขตในขั้นตอนเดียว
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={Boolean(savingMode)}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 text-sm">
          {/* Gate Info */}
          {isTransferLocked && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5 text-xs">
              <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                {isDistrictClosed
                  ? 'ขณะนี้ระดับเขตพื้นที่ยังไม่เปิดรับโอนตัวแทน — คุณสามารถบันทึกตัวแทนเก็บไว้ในคิว “พร้อมโอนเข้าเขต” ได้เลย และค่อยกดโอนทีเดียวเมื่อเขตเปิดระบบ'
                  : 'ระบบปิดรับการโอนตัวแทนชั่วคราว — ข้อมูลที่บันทึกจะเก็บไว้ในคิว “พร้อมโอนเข้าเขต” ให้โดยอัตโนมัติ'}
              </p>
            </div>
          )}

          {/* Step 1: Competition */}
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-slate-800 text-sm">
              <Trophy className="w-4 h-4 text-blue-600 shrink-0" />
              <span>1. เลือกกลุ่มสาระและรายการแข่งขัน *</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={groupFilter}
                onChange={(e) => {
                  setGroupFilter(e.target.value);
                  setSelectedCompId('');
                }}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="ALL">ทุกกลุ่มสาระ ({selectableCompetitions.length})</option>
                {availableGroups
                  .filter((g) => g !== 'ALL')
                  .map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={compSearch}
                  onChange={(e) => setCompSearch(e.target.value)}
                  placeholder="ค้นหารหัสหรือชื่อรายการแข่งขัน..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <select
              value={selectedCompId}
              onChange={(e) => setSelectedCompId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">-- เลือกรายการแข่งขัน ({filteredCompetitions.length} รายการ) --</option>
              {filteredCompetitions.map((c) => {
                const st = getCompetitionOfflineRepStatus(c.id, selectedNetwork, networkResults);
                const disabled = st === 'transferred' || st === 'ready';
                return (
                  <option key={c.id} value={c.id} disabled={disabled}>
                    {c.code ? `[${c.code}] ` : ''}
                    {c.name}
                    {c.level ? ` (${c.level})` : ''}
                    {STATUS_OPTION_TAG[st] || ''}
                  </option>
                );
              })}
            </select>

            {selectedCompetition && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                {selectedCompetition.level && (
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    ระดับชั้น: {selectedCompetition.level}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  นักเรียนสูงสุด {Math.max(1, Number(selectedCompetition.maxStudents) || 1)} คน
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                  ครูสูงสุด {Math.max(1, Number(selectedCompetition.maxTeachers) || 1)} คน
                </span>
              </div>
            )}

            {isCompBlocked && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {selectedCompStatus === 'transferred'
                    ? 'รายการนี้มีตัวแทนโอนไประดับเขตแล้ว ไม่สามารถเพิ่มซ้ำได้'
                    : 'รายการนี้มีตัวแทนที่เลือกไว้รอโอนอยู่แล้ว'}
                </span>
              </div>
            )}
          </div>

          {/* Step 2: School */}
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-slate-800 text-sm">
              <School className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>2. เลือกโรงเรียนตัวแทนในเครือข่าย ({networkSchools.length} แห่ง) *</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  placeholder="ค้นหาชื่อโรงเรียน / รหัส 10 หลัก..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={selectedSchoolId}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="">-- เลือกโรงเรียน ({filteredSchools.length} แห่ง) --</option>
                {filteredSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Step 3: Team Members & Photos */}
          <div className="space-y-3">
            <TeamMembersEditor
              maxStudents={Math.max(1, Number(selectedCompetition?.maxStudents) || 5)}
              maxTeachers={Math.max(1, Number(selectedCompetition?.maxTeachers) || 2)}
              students={students}
              setStudents={setStudents}
              teachers={teachers}
              setTeachers={setTeachers}
              defaultLevel={selectedCompetition?.level || ''}
              disabled={Boolean(savingMode)}
              compact
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50/90 border border-slate-200">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                  <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>คะแนนระดับเครือข่าย (0–100 — ไม่บังคับ)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  placeholder="เว้นว่าง = 80.00 (เหรียญทอง)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-amber-500"
                />
                {liveAwardPreview ? (
                  <p className="mt-1 text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>
                      อันดับ 1 • {liveAwardPreview.award}
                      {liveAwardPreview.isDefault ? ' (ค่าเริ่มต้น)' : ''}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-rose-600 font-semibold">
                    กรุณาระบุคะแนนระหว่าง 0 ถึง 100
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                  <Phone className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>เบอร์โทรครูผู้ประสานงาน (ไม่บังคับ)</span>
                </label>
                <input
                  type="tel"
                  value={teacherPhone}
                  onChange={(e) => setTeacherPhone(e.target.value)}
                  placeholder="เช่น 081-234-5678"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          {/* Continuous Entry Option */}
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none px-1">
            <input
              type="checkbox"
              checked={keepOpenAfterSave}
              onChange={(e) => setKeepOpenAfterSave(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
            <span>เปิดหน้าต่างค้างไว้หลังบันทึก เพื่อกรอกรายการถัดไปต่อเนื่องได้เลย</span>
          </label>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={Boolean(savingMode)}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            ยกเลิก
          </button>

          <button
            type="button"
            disabled={Boolean(savingMode) || isCompBlocked || !selectedCompetition || !selectedSchool}
            onClick={() => handleSave(false)}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all ${
              isTransferLocked
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300'
            }`}
          >
            {savingMode === 'queue' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {savingMode === 'queue'
                ? 'กำลังบันทึก...'
                : isTransferLocked
                  ? 'บันทึกเป็นตัวแทนพร้อมโอน (รอเขตเปิด)'
                  : 'บันทึกเข้าคิวรอโอน'}
            </span>
          </button>

          {!isTransferLocked && (
            <button
              type="button"
              disabled={Boolean(savingMode) || isCompBlocked || !selectedCompetition || !selectedSchool}
              onClick={() => handleSave(true)}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white text-xs font-bold shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {savingMode === 'transfer' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>
                {savingMode === 'transfer'
                  ? 'กำลังบันทึกและโอน...'
                  : 'บันทึกและโอนไประดับเขตทันที'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default DirectOfflineRepModal;
