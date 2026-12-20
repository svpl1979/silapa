import React, { useState, useRef, useEffect } from 'react';
import {
  Camera, Users, User, Plus, Trash2, X, AlertTriangle, Loader2, Sparkles, Lock, Lightbulb
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import {
  createEmptyStudent,
  createEmptyTeacher,
  resizeMemberSlots,
  estimatePayloadKB,
} from '../utils/memberUtils';
import {
  uploadMemberPhoto,
  deleteStorageAsset,
  isGoogleDriveImageUrl,
} from '../firebase/storageService';

const PhotoUploadBox = ({
  photo,
  onUpload,
  onRemove,
  accent = 'blue',
  disabled = false,
  memberType = 'student',
}) => {
  const inputRef = useRef(null);
  const { addToast } = useToast();
  const [processing, setProcessing] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    try {
      const prevPhoto = photo;
      const { url } = await uploadMemberPhoto(file, { memberType });
      onUpload(url);
      if (prevPhoto && prevPhoto !== url && isGoogleDriveImageUrl(prevPhoto)) {
        deleteStorageAsset(prevPhoto).catch(() => {});
      }
    } catch (err) {
      addToast(err.message || 'ไม่สามารถอัปโหลดรูปภาพได้', 'error');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const borderHover = accent === 'emerald'
    ? 'hover:border-emerald-400 hover:bg-emerald-50/60'
    : 'hover:border-blue-400 hover:bg-blue-50/60';
  const iconColor = accent === 'emerald' ? 'text-emerald-600' : 'text-blue-600';

  return (
    <div className="relative shrink-0">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled || processing}
        onChange={handleFileChange}
      />
      <button
        type="button"
        disabled={disabled || processing}
        onClick={() => inputRef.current?.click()}
        title={photo ? 'คลิกเพื่อเปลี่ยนรูปถ่าย' : 'อัปโหลดรูปถ่ายสำหรับบัตรประจำตัว'}
        className={`w-14 h-[72px] sm:w-16 sm:h-20 rounded-xl overflow-hidden flex flex-col items-center justify-center transition-all cursor-pointer relative ${
          photo
            ? 'border-2 border-slate-200 bg-white shadow-xs'
            : `border-2 border-dashed border-slate-300 bg-slate-50/90 text-slate-400 ${borderHover}`
        }`}
      >
        {processing ? (
          <Loader2 className={`w-5 h-5 animate-spin ${iconColor}`} />
        ) : photo ? (
          <>
            <img src={photo} alt="รูปถ่ายบัตรประจำตัว" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-slate-900/60 text-white text-[9px] font-bold py-0.5 text-center font-sarabun">
              เปลี่ยนรูป
            </span>
          </>
        ) : (
          <div className="flex flex-col items-center gap-0.5 px-1 text-center">
            <Camera className={`w-4 h-4 ${iconColor}`} />
            <span className="text-[10px] font-bold text-slate-500 font-sarabun leading-tight">เพิ่มรูป</span>
          </div>
        )}
      </button>

      {photo && !disabled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (photo && isGoogleDriveImageUrl(photo)) {
              deleteStorageAsset(photo).catch(() => {});
            }
            onRemove();
          }}
          title="ลบรูปถ่าย"
          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-sm cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};

const TeamMembersEditor = ({
  maxStudents = 1,
  maxTeachers = 1,
  students = [],
  setStudents,
  teachers = [],
  setTeachers,
  defaultLevel = '',
  compact = false,
  disabled = false,
}) => {
  const safeMaxStudents = Math.max(1, Number(maxStudents) || 1);
  const safeMaxTeachers = Math.max(1, Number(maxTeachers) || 1);
  const isLevelLocked = Boolean(defaultLevel && String(defaultLevel).trim());

  // Automatically sync every student's grade level to the selected competition's level
  useEffect(() => {
    if (!isLevelLocked || !setStudents) return;
    const needsSync = students.some((s) => (s?.level || '') !== defaultLevel);
    if (needsSync) {
      setStudents((prev) => prev.map((item) => ({ ...item, level: defaultLevel })));
    }
  }, [isLevelLocked, defaultLevel, students, setStudents]);

  const filledStudentsCount = students.filter((s) => (s?.name || '').trim()).length;
  const filledTeachersCount = teachers.filter((t) => (t?.name || '').trim()).length;
  const uploadedPhotosCount =
    students.filter((s) => !!s?.photo).length + teachers.filter((t) => !!t?.photo).length;
  const payloadKB = estimatePayloadKB(students, teachers);

  const updateStudentField = (idx, key, val) => {
    setStudents((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    );
  };

  const updateTeacherField = (idx, key, val) => {
    setTeachers((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    );
  };

  const addStudentSlot = () => {
    if (students.length >= safeMaxStudents) return;
    setStudents((prev) => [...prev, createEmptyStudent(defaultLevel)]);
  };

  const fillAllStudentSlots = () => {
    setStudents((prev) =>
      resizeMemberSlots(prev, safeMaxStudents, () => createEmptyStudent(defaultLevel))
    );
  };

  const removeStudentSlot = (idx) => {
    if (students.length <= 1 || idx === 0) return;
    setStudents((prev) => prev.filter((_, i) => i !== idx));
  };

  const addTeacherSlot = () => {
    if (teachers.length >= safeMaxTeachers) return;
    setTeachers((prev) => [...prev, createEmptyTeacher()]);
  };

  const fillAllTeacherSlots = () => {
    setTeachers((prev) => resizeMemberSlots(prev, safeMaxTeachers, createEmptyTeacher));
  };

  const removeTeacherSlot = (idx) => {
    if (teachers.length <= 1 || idx === 0) return;
    setTeachers((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      {/* Quota & Photo Summary Banner */}
      <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50/70 to-emerald-50/70 border border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-xs font-sarabun">
        <div className="flex items-center gap-2 text-slate-800">
          <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            โควตารายการนี้:{' '}
            <strong className="text-blue-700 font-prompt">นักเรียนสูงสุด {safeMaxStudents} คน</strong>
            {' • '}
            <strong className="text-emerald-700 font-prompt">ครูผู้ฝึกสอนสูงสุด {safeMaxTeachers} คน</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {isLevelLocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-[11px]">
              <Lock className="w-3 h-3" />
              ระดับชั้น {defaultLevel}
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full bg-white border border-blue-200 text-blue-700 font-bold text-[11px]">
            นักเรียน {filledStudentsCount}/{safeMaxStudents}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-700 font-bold text-[11px]">
            ครู {filledTeachersCount}/{safeMaxTeachers}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-bold text-[11px]">
            <Camera className="w-3 h-3 text-slate-500 shrink-0" />
            <span>รูปถ่าย {uploadedPhotosCount} ใบ</span>
          </span>
        </div>
      </div>

      {/* Students Section */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-100 text-blue-800 text-xs font-bold font-prompt">
              <Users className="w-3.5 h-3.5" />
              รายชื่อนักเรียนผู้เข้าแข่งขัน ({students.length}/{safeMaxStudents} ช่อง)
            </span>
          </div>

          {!disabled && students.length < safeMaxStudents && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addStudentSlot}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มช่องนักเรียน</span>
              </button>
              {safeMaxStudents - students.length > 1 && (
                <button
                  type="button"
                  onClick={fillAllStudentSlots}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
                >
                  <span>เปิดครบ {safeMaxStudents} ช่อง</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {students.map((student, idx) => (
            <div
              key={`st-slot-${idx}`}
              className={`rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-start gap-3 ${
                compact ? 'p-2.5' : 'p-3 sm:p-3.5'
              }`}
            >
              <PhotoUploadBox
                photo={student.photo}
                accent="blue"
                memberType="student"
                disabled={disabled}
                onUpload={(dataUrl) => updateStudentField(idx, 'photo', dataUrl)}
                onRemove={() => updateStudentField(idx, 'photo', '')}
              />

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold font-prompt text-blue-700">
                    นักเรียนคนที่ {idx + 1}{' '}
                    {idx === 0 ? <span className="text-rose-500">*</span> : <span className="text-slate-400 font-normal">(ถ้ามี)</span>}
                  </span>
                  {!disabled && students.length > 1 && idx > 0 && (
                    <button
                      type="button"
                      onClick={() => removeStudentSlot(idx)}
                      title="ลบช่องนี้"
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={student.name || ''}
                      disabled={disabled}
                      onChange={(e) => updateStudentField(idx, 'name', e.target.value)}
                      placeholder={`ชื่อ-นามสกุล นักเรียนคนที่ ${idx + 1}`}
                      required={idx === 0}
                      className={`w-full px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white font-sarabun ${
                        compact ? 'py-1.5 text-xs' : 'py-2.5 text-sm'
                      }`}
                    />
                  </div>
                  <div>
                    {isLevelLocked ? (
                      <div
                        className="relative"
                        title="ล็อกระดับชั้นตามรายการแข่งขันที่เลือกอัตโนมัติ"
                      >
                        <input
                          type="text"
                          value={defaultLevel}
                          disabled
                          readOnly
                          className={`w-full pl-3 pr-8 rounded-xl bg-slate-100/90 border border-slate-200 text-slate-700 font-bold cursor-not-allowed font-sarabun ${
                            compact ? 'py-1.5 text-xs' : 'py-2.5 text-sm'
                          }`}
                        />
                        <Lock className="w-3.5 h-3.5 text-indigo-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={student.level || ''}
                        disabled={disabled}
                        onChange={(e) => updateStudentField(idx, 'level', e.target.value)}
                        placeholder="ระดับชั้น เช่น ป.5"
                        className={`w-full px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white font-sarabun ${
                          compact ? 'py-1.5 text-xs' : 'py-2.5 text-sm'
                        }`}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Teachers Section */}
      <div className="space-y-2.5 pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold font-prompt">
              <User className="w-3.5 h-3.5" />
              รายชื่อครูผู้ฝึกสอน ({teachers.length}/{safeMaxTeachers} ช่อง)
            </span>
          </div>

          {!disabled && teachers.length < safeMaxTeachers && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addTeacherSlot}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มช่องครู</span>
              </button>
              {safeMaxTeachers - teachers.length > 1 && (
                <button
                  type="button"
                  onClick={fillAllTeacherSlots}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 text-xs font-bold font-prompt cursor-pointer transition-colors"
                >
                  <span>เปิดครบ {safeMaxTeachers} ช่อง</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {teachers.map((teacher, idx) => (
            <div
              key={`tc-slot-${idx}`}
              className={`rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-start gap-3 ${
                compact ? 'p-2.5' : 'p-3 sm:p-3.5'
              }`}
            >
              <PhotoUploadBox
                photo={teacher.photo}
                accent="emerald"
                memberType="teacher"
                disabled={disabled}
                onUpload={(dataUrl) => updateTeacherField(idx, 'photo', dataUrl)}
                onRemove={() => updateTeacherField(idx, 'photo', '')}
              />

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold font-prompt text-emerald-700">
                    ครูผู้ฝึกสอนคนที่ {idx + 1}{' '}
                    {idx === 0 ? <span className="text-rose-500">*</span> : <span className="text-slate-400 font-normal">(ถ้ามี)</span>}
                  </span>
                  {!disabled && teachers.length > 1 && idx > 0 && (
                    <button
                      type="button"
                      onClick={() => removeTeacherSlot(idx)}
                      title="ลบช่องนี้"
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <input
                      type="text"
                      value={teacher.name || ''}
                      disabled={disabled}
                      onChange={(e) => updateTeacherField(idx, 'name', e.target.value)}
                      placeholder={`ชื่อ-นามสกุล ครูผู้ฝึกสอนคนที่ ${idx + 1}`}
                      required={idx === 0}
                      className={`w-full px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-emerald-500 focus:bg-white font-sarabun ${
                        compact ? 'py-1.5 text-xs' : 'py-2.5 text-sm'
                      }`}
                    />
                  </div>
                  <div>
                    <input
                      type="tel"
                      value={teacher.phone || ''}
                      disabled={disabled}
                      onChange={(e) => updateTeacherField(idx, 'phone', e.target.value)}
                      placeholder="เบอร์ติดต่อ เช่น 081-234-5678"
                      className={`w-full px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono ${
                        compact ? 'py-1.5 text-xs' : 'py-2.5 text-sm'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Photo Info & Payload Check */}
      <div className="flex flex-col gap-1.5 text-[11px] font-sarabun text-slate-500">
        <p className="flex items-start gap-1.5">
          <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
          <span>
            <strong>รูปถ่ายสำหรับพิมพ์บัตรประจำตัว:</strong> สามารถเพิ่มรูปถ่ายนักเรียนและครูได้ทันที หรือมาอัปโหลดแก้ไขเพิ่มเติมภายหลังในหน้ารายชื่อผู้เข้าแข่งขัน (ระบบจะปรับขนาดแนวตั้ง 3:4 อัตโนมัติ)
          </span>
        </p>
        {payloadKB > 750 && (
          <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>ขนาดรูปถ่ายรวมค่อนข้างใหญ่ ({payloadKB} KB / ขีดจำกัด 850 KB) หากบันทึกไม่สำเร็จแนะนำลดจำนวนรูปถ่าย</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeamMembersEditor;
