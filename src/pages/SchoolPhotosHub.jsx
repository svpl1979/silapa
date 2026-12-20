import React, { useState, useMemo, useRef } from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import {
  normalizeEntryMembers,
  flattenMembersForLegacyFields,
  estimatePayloadKB,
} from '../utils/memberUtils';
import {
  uploadMemberPhoto,
  deleteStorageAsset,
  isGoogleDriveImageUrl,
} from '../firebase/storageService';
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  Users,
  User,
  Printer,
  Upload,
  Loader2,
  School,
  Lock,
} from 'lucide-react';

const SchoolPhotosHub = ({ setCurrentPath }) => {
  const { user, roleMeta, canRegisterSchool, canScoreTasks } = useAuth();
  const {
    competitions,
    networkRegistrations,
    participants,
    schools,
    updateNetworkRegistration,
    updateParticipant,
  } = useCompetition();
  const { addToast } = useToast();

  const userTier = roleMeta?.tier ?? 0;
  const isPrivilegedAdmin = userTier >= 3;
  const isNetworkAdmin = userTier === 2;
  const isSchoolAdmin = userTier === 1 && canRegisterSchool;

  const selectableSchools = useMemo(() => {
    if (isSchoolAdmin && user?.schoolName) {
      return [{ id: user.schoolId || '', name: user.schoolName, network: user.network || '' }];
    }
    if (isNetworkAdmin && user?.network) {
      return (schools || []).filter((s) => s.network === user.network);
    }
    return schools || [];
  }, [isSchoolAdmin, isNetworkAdmin, user, schools]);

  const [selectedSchoolName, setSelectedSchoolName] = useState(() => {
    if (user?.schoolName) return user.schoolName;
    return selectableSchools[0]?.name || '';
  });

  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'teachers'
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [uploadingKey, setUploadingKey] = useState(null);
  const fileInputRef = useRef(null);
  const pendingUploadTargetRef = useRef(null);

  const schoolEntries = useMemo(() => {
    const net = (networkRegistrations || [])
      .filter((r) => r.status !== 'rejected' && r.schoolName === selectedSchoolName)
      .map((r) => ({ ...r, _stage: 'network' }));
    if (isNetworkAdmin && !isPrivilegedAdmin) {
      return net;
    }
    const dist = (participants || [])
      .filter((p) => (isPrivilegedAdmin ? p.status !== 'rejected' : p.status === 'approved') && p.schoolName === selectedSchoolName)
      .map((p) => ({ ...p, _stage: 'district' }));
    return [...net, ...dist];
  }, [networkRegistrations, participants, selectedSchoolName, isNetworkAdmin, isPrivilegedAdmin]);

  const completenessRows = useMemo(() => {
    return schoolEntries.map((entry) => {
      const comp = (competitions || []).find((c) => c.id === entry.competitionId);
      const norm = normalizeEntryMembers(entry);
      const maxStu = comp?.maxParticipantsPerSchool || norm.students.length || 1;
      const maxTea = comp?.maxTeachersPerSchool || norm.teachers.length || 1;
      const missingStuPhotos = norm.students.filter((s) => !s.photo).length;
      const missingTeaPhotos = norm.teachers.filter((t) => !t.photo).length;
      const isComplete =
        norm.students.length > 0 &&
        norm.teachers.length > 0 &&
        missingStuPhotos === 0 &&
        missingTeaPhotos === 0;

      return {
        entry,
        norm,
        maxStu,
        maxTea,
        missingStuPhotos,
        missingTeaPhotos,
        isComplete,
      };
    });
  }, [schoolEntries, competitions]);

  const memberCards = useMemo(() => {
    const list = [];
    completenessRows.forEach(({ entry, norm }) => {
      const members = activeTab === 'students' ? norm.students : norm.teachers;
      members.forEach((m, idx) => {
        if (onlyMissing && m.photo) return;
        list.push({
          key: `${entry._stage}_${entry.id}_${activeTab}_${idx}`,
          entry,
          norm,
          member: m,
          memberIndex: idx,
          type: activeTab,
        });
      });
    });
    return list;
  }, [completenessRows, activeTab, onlyMissing]);

  const missingStudentCount = useMemo(
    () => completenessRows.reduce((sum, r) => sum + r.missingStuPhotos, 0),
    [completenessRows]
  );
  const missingTeacherCount = useMemo(
    () => completenessRows.reduce((sum, r) => sum + r.missingTeaPhotos, 0),
    [completenessRows]
  );

  const triggerUpload = (card) => {
    pendingUploadTargetRef.current = card;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    const target = pendingUploadTargetRef.current;
    if (!file || !target) return;
    setUploadingKey(target.key);
    try {
      const { url, storagePath } = await uploadMemberPhoto(file, {
        stage: target.entry._stage || 'network',
        network: target.entry.network || '',
        schoolId: target.entry.schoolId || '',
        memberType: target.type === 'teachers' ? 'teacher' : 'student',
      });
      const nextStudents = target.norm.students.map((s) => ({ ...s }));
      const nextTeachers = target.norm.teachers.map((t) => ({ ...t }));
      let oldPhotoRef = '';

      if (target.type === 'students' && nextStudents[target.memberIndex]) {
        oldPhotoRef =
          nextStudents[target.memberIndex].photoPath || nextStudents[target.memberIndex].photo || '';
        nextStudents[target.memberIndex].photo = url;
        nextStudents[target.memberIndex].photoPath = storagePath || '';
      } else if (target.type === 'teachers' && nextTeachers[target.memberIndex]) {
        oldPhotoRef =
          nextTeachers[target.memberIndex].photoPath || nextTeachers[target.memberIndex].photo || '';
        nextTeachers[target.memberIndex].photo = url;
        nextTeachers[target.memberIndex].photoPath = storagePath || '';
      }

      const flattened = flattenMembersForLegacyFields(nextStudents, nextTeachers);
      if (estimatePayloadKB(flattened.students, flattened.teachers) > 850) {
        addToast('ขนาดรูปภาพรวมในทีมเกิน 850 KB กรุณาใช้รูปที่เล็กลง', 'error');
        return;
      }

      if (target.entry._stage === 'network') {
        await updateNetworkRegistration(target.entry.id, flattened);
      } else {
        await updateParticipant(target.entry.id, flattened);
      }
      if (
        oldPhotoRef &&
        oldPhotoRef !== url &&
        oldPhotoRef !== storagePath &&
        (oldPhotoRef.startsWith('gdrive:') || isGoogleDriveImageUrl(oldPhotoRef))
      ) {
        deleteStorageAsset(oldPhotoRef).catch(() => {});
      }
      addToast(`อัปโหลดรูปถ่าย "${target.member.name}" เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      addToast(err?.message || 'ไม่สามารถอัปโหลดรูปถ่ายได้', 'error');
    } finally {
      setUploadingKey(null);
      pendingUploadTargetRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (!user || !canRegisterSchool) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center">
          <Lock className="w-8 h-8 text-blue-600" />
        </div>
        <div className="text-center space-y-1 max-w-md px-4">
          <h2 className="text-slate-800 font-bold font-prompt text-lg">
            หน้านี้สำหรับแอดมินโรงเรียนและผู้ดูแลเครือข่าย/เขต
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setCurrentPath(canScoreTasks ? '/my-tasks' : '/login')}
          className="px-5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer"
        >
          {canScoreTasks ? 'ไปหน้างานของฉัน' : 'เข้าสู่ระบบ'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 py-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 via-rose-500 to-orange-500 text-white shadow-md shadow-rose-500/25 flex items-center justify-center shrink-0">
            <Camera className="w-7 h-7" />
          </div>
          <div>
            <div className="text-rose-600 text-sm font-bold uppercase tracking-wider mb-0.5">
              School Photos &amp; Completeness Check
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 font-prompt">
              ตรวจสอบรูปถ่าย &amp; ความครบถ้วนของโรงเรียน
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-0.5 font-sarabun">
              ค้นหานักเรียน/ครูที่ยังไม่มีรูปถ่ายสำหรับพิมพ์บัตรประจำตัว และอัปโหลดเติมได้ทันที
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isSchoolAdmin ? (
            <select
              value={selectedSchoolName}
              onChange={(e) => setSelectedSchoolName(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 cursor-pointer"
            >
              {selectableSchools.map((s) => (
                <option key={s.id || s.name} value={s.name}>
                  🏫 {s.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-pink-50 border border-pink-200 text-pink-800 text-xs sm:text-sm font-bold font-prompt">
              <School className="w-4 h-4 text-pink-600" />
              <span>{selectedSchoolName}</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-blue-600" />
            <span>พิมพ์สรุปการลงทะเบียน</span>
          </button>
        </div>
      </div>

      {/* Completeness Summary per Competition */}
      <div className="glass-panel p-5 rounded-3xl border border-slate-200/80 bg-white/95 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base sm:text-lg font-extrabold font-prompt text-slate-800">
            สรุปรายการที่ลงทะเบียนแล้ว ({completenessRows.length} รายการ) — โรงเรียน {selectedSchoolName}
          </h2>
          <div className="flex items-center gap-2 text-xs font-bold font-prompt">
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              ขาดรูปนักเรียน: {missingStudentCount} คน
            </span>
            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              ขาดรูปครู: {missingTeacherCount} คน
            </span>
          </div>
        </div>

        {completenessRows.length === 0 ? (
          <p className="text-sm text-slate-400 font-sarabun py-4 text-center">
            ยังไม่มีรายการลงทะเบียนของโรงเรียนนี้
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {completenessRows.map(({ entry, norm, maxStu, maxTea, missingStuPhotos, missingTeaPhotos, isComplete }) => (
              <div
                key={`${entry._stage}-${entry.id}`}
                className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                  isComplete ? 'bg-emerald-50/50 border-emerald-200' : 'bg-amber-50/50 border-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10.5px] font-bold font-prompt text-slate-700">
                    {entry._stage === 'network' ? 'ระดับเครือข่าย' : 'ระดับเขตฯ'}
                  </span>
                  {isComplete ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10.5px] font-bold font-prompt">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>ครบแล้ว</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10.5px] font-bold font-prompt">
                      <AlertTriangle className="w-3 h-3" />
                      <span>ยังขาดรูป ({missingStuPhotos + missingTeaPhotos})</span>
                    </span>
                  )}
                </div>
                <p className="font-bold text-slate-900 font-prompt line-clamp-1">{entry.competitionName}</p>
                <p className="text-slate-600 font-sarabun">
                  นักเรียน {norm.students.length}/{maxStu} คน • ครู {norm.teachers.length}/{maxTea} คน
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Missing Photos Manager (Students / Teachers Tabs) */}
      <div className="glass-panel p-4 rounded-3xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex bg-slate-100 p-1 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'students' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>นักเรียน (ขาดรูป {missingStudentCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('teachers')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-prompt flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'teachers' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            <User className="w-4 h-4" />
            <span>ครูผู้ฝึกสอน (ขาดรูป {missingTeacherCount})</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold font-prompt text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyMissing}
            onChange={(e) => setOnlyMissing(e.target.checked)}
            className="w-4 h-4 rounded text-rose-600"
          />
          <span>แสดงเฉพาะคนที่ยังไม่มีรูปถ่าย</span>
        </label>
      </div>

      {/* Member Photo Cards */}
      {memberCards.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center space-y-2 no-print">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <p className="font-prompt font-bold text-slate-700">
            {onlyMissing
              ? `เยี่ยมมาก! ${activeTab === 'students' ? 'นักเรียน' : 'ครูผู้ฝึกสอน'}ทุกคนมีรูปถ่ายครบเรียบร้อยแล้ว`
              : 'ยังไม่มีรายชื่อในหมวดนี้'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 no-print">
          {memberCards.map((card) => {
            const isUploading = uploadingKey === card.key;
            return (
              <div
                key={card.key}
                className="glass-panel p-4 rounded-3xl bg-white border border-slate-200 flex items-center gap-3.5"
              >
                <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center">
                  {card.member.photo ? (
                    <img
                      src={card.member.photo}
                      alt={card.member.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera className="w-5 h-5 text-slate-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold font-prompt">
                    {card.entry._stage === 'network' ? 'เครือข่าย' : 'เขตพื้นที่'}
                  </span>
                  <h4 className="font-bold text-sm font-prompt text-slate-900 truncate">
                    {card.member.name || '(ไม่ระบุชื่อ)'}
                  </h4>
                  <p className="text-[11px] text-slate-500 font-sarabun line-clamp-1">
                    {card.entry.competitionName}
                  </p>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => triggerUpload(card)}
                    className={`mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold font-prompt cursor-pointer transition-colors ${
                      card.member.photo
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                    }`}
                  >
                    {isUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{card.member.photo ? 'เปลี่ยนรูปถ่าย' : 'อัปโหลดรูปถ่าย'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SchoolPhotosHub;
