import React, { useState, useMemo, useEffect } from 'react';
import { useAuth, isGmailAddress } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import { SCHOOLS_LIST } from '../data/schoolsData.js';
import {
  Mail, Key, Building2, User, ArrowLeft, Phone,
  CheckCircle2, AlertTriangle, School, Info, Eye, EyeOff,
  Hash, ShieldCheck, Loader2
} from 'lucide-react';

const GoogleBadgeIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.05 3.04l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.51 0-.72-.06-1.42-.19-2.09H12z" />
    <path fill="#4285F4" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.31-2.57c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.9v2.65C4.58 19.74 8.03 22 12 22z" />
    <path fill="#FBBC05" d="M6.32 13.76A5.97 5.97 0 0 1 6 12c0-.61.11-1.2.32-1.76V7.59H2.9A9.98 9.98 0 0 0 2 12c0 1.61.39 3.13 1.07 4.41l3.25-2.65z" />
    <path fill="#34A853" d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.03 2 4.58 4.26 2.9 7.59l3.42 2.65c.8-2.4 3.04-4.18 5.68-4.18z" />
  </svg>
);

const Register = ({ setCurrentPath, currentPath = '' }) => {
  const { register } = useAuth();
  const { schools } = useCompetition();
  const { addToast } = useToast();

  const allSchools = useMemo(
    () => (Array.isArray(schools) && schools.length > 0 ? schools : SCHOOLS_LIST),
    [schools]
  );

  const queryParams = useMemo(() => {
    const queryStr = currentPath.includes('?') ? currentPath.split('?')[1] : window.location.search;
    return new URLSearchParams(queryStr);
  }, [currentPath]);

  const initialSchoolId = (queryParams.get('schoolId') || '').trim();
  const networkParam = (queryParams.get('network') || '').trim();

  const selectableSchools = useMemo(
    () => (networkParam ? allSchools.filter((s) => s.network === networkParam) : allSchools),
    [allSchools, networkParam]
  );

  const loginBackPath = networkParam
    ? `/login?role=school&network=${encodeURIComponent(networkParam)}`
    : '/login?role=school';

  const [schoolIdInput, setSchoolIdInput] = useState(initialSchoolId);
  const [form, setForm] = useState({
    displayName: '',
    phone: '',
    requestedGmail: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);

  useEffect(() => {
    if (initialSchoolId) {
      setSchoolIdInput(initialSchoolId);
    }
  }, [initialSchoolId]);

  // Match official school by 10-digit schoolId / code
  const matchedSchool = useMemo(() => {
    const clean = (schoolIdInput || '').trim();
    if (!clean) return null;
    return allSchools.find((s) => s.id === clean || s.code === clean) || null;
  }, [allSchools, schoolIdInput]);

  const isSchoolNetworkMismatch = Boolean(
    networkParam && matchedSchool && matchedSchool.network && matchedSchool.network !== networkParam
  );

  const gmailInputTrimmed = (form.requestedGmail || '').trim();
  const gmailValid = useMemo(
    () => !gmailInputTrimmed || isGmailAddress(gmailInputTrimmed),
    [gmailInputTrimmed]
  );
  const passwordMatchesSchoolId = Boolean(
    matchedSchool &&
      form.password.trim() &&
      (form.password.trim() === matchedSchool.id || form.password.trim() === matchedSchool.code)
  );
  const passwordsMismatch = Boolean(
    form.confirmPassword && form.password !== form.confirmPassword
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!matchedSchool) {
      addToast('กรุณาระบุรหัสสถานศึกษา 10 หลักให้ถูกต้องตามรายชื่อโรงเรียนในสังกัดก่อน', 'error');
      return;
    }
    if (isSchoolNetworkMismatch) {
      addToast(
        `โรงเรียน${matchedSchool.name} สังกัดกลุ่มเครือข่าย ${matchedSchool.network} ไม่ใช่ ${networkParam}`,
        'error'
      );
      return;
    }
    if (!form.displayName.trim()) {
      addToast('กรุณาระบุชื่อ-นามสกุลผู้รับผิดชอบ (แอดมินโรงเรียน)', 'error');
      return;
    }
    if (gmailInputTrimmed && !gmailValid) {
      addToast('หากกรอกอีเมลผูกบัญชี กรุณาระบุบัญชี @gmail.com ให้ถูกต้อง (หรือเว้นว่างเพื่อผูกภายหลัง)', 'error');
      return;
    }
    if (form.password.trim().length < 6) {
      addToast('กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร', 'error');
      return;
    }
    if (passwordMatchesSchoolId) {
      addToast('ห้ามตั้งรหัสผ่านซ้ำกับรหัสโรงเรียน 10 หลัก กรุณาตั้งรหัสผ่านใหม่ที่ปลอดภัย', 'error');
      return;
    }
    if (form.password !== form.confirmPassword) {
      addToast('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await register({
        schoolId: matchedSchool.id,
        schoolName: matchedSchool.name,
        network: matchedSchool.network,
        displayName: form.displayName.trim(),
        phone: form.phone.trim(),
        requestedGmail: form.requestedGmail.trim().toLowerCase(),
        password: form.password.trim(),
      });
      if (res.success) {
        setSubmittedRecord(res.user);
        addToast('ส่งคำขอลงทะเบียนแอดมินโรงเรียนเรียบร้อยแล้ว', 'success');
      } else {
        addToast(res.message || 'ไม่สามารถส่งคำขอลงทะเบียนได้', 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedRecord) {
    return (
      <div className="max-w-lg mx-auto py-8 px-3">
        <div className="rounded-[30px] bg-white p-6 sm:p-8 space-y-5 shadow-xl border border-emerald-200 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto text-emerald-600">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-2xl font-extrabold text-emerald-800 font-prompt">ส่งคำขอสมัครแอดมินโรงเรียนแล้ว</h2>
            <p className="text-slate-600 font-sarabun text-sm leading-relaxed">
              ขณะนี้คำขอของคุณ <strong className="text-amber-700">อยู่ระหว่างรอการอนุมัติ</strong> จากแอดมินเครือข่าย แอดมินเขตพื้นที่ หรือแอดมินสูงสุด
            </p>
          </div>

          <div className="text-left p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs sm:text-sm font-sarabun">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">โรงเรียน:</span>
              <strong className="text-slate-900 font-prompt text-right">{submittedRecord.schoolName}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">รหัสสถานศึกษา (Login ID):</span>
              <strong className="text-blue-700 font-prompt">{submittedRecord.schoolId}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">กลุ่มเครือข่าย:</span>
              <strong className="text-emerald-700 font-prompt">{submittedRecord.network}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">ผู้รับผิดชอบ:</span>
              <strong className="text-slate-900">{submittedRecord.displayName}</strong>
            </div>
            <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-200">
              <span className="text-slate-500">Gmail ที่แจ้งขอผูก:</span>
              {submittedRecord.requestedGmail ? (
                <strong className="text-blue-700 break-all text-right">{submittedRecord.requestedGmail}</strong>
              ) : (
                <span className="text-slate-500 text-right">ยังไม่ระบุ (กดผูกผ่านปุ่ม Google ได้หลังเข้าสู่ระบบ)</span>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500 font-sarabun bg-blue-50/80 border border-blue-100 rounded-xl p-3 leading-relaxed">
            {submittedRecord.requestedGmail ? (
              <>
                เมื่อแอดมินอนุมัติและผูก Gmail เรียบร้อยแล้ว คุณสามารถเข้าสู่ระบบได้ทั้งด้วย{' '}
                <strong>ปุ่ม Google (Gmail)</strong> หรือ <strong>รหัสโรงเรียน + รหัสผ่านที่คุณตั้งไว้</strong>
              </>
            ) : (
              <>
                เมื่อแอดมินอนุมัติแล้ว ให้เข้าสู่ระบบด้วย <strong>รหัสโรงเรียน + รหัสผ่านที่คุณตั้งไว้</strong>{' '}
                และสามารถกดปุ่ม <strong>ผูก Gmail</strong> ภายในระบบได้ทันทีเมื่อพร้อม
              </>
            )}
          </p>

          <button
            type="button"
            onClick={() => setCurrentPath(loginBackPath)}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold font-prompt transition-all shadow-md cursor-pointer"
          >
            กลับไปหน้าเข้าสู่ระบบ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-4 px-3">
      <button
        type="button"
        onClick={() => setCurrentPath(loginBackPath)}
        className="flex items-center gap-2 text-slate-500 hover:text-blue-600 text-sm font-bold mb-4 transition-colors cursor-pointer font-prompt"
      >
        <ArrowLeft className="w-4 h-4" /> กลับหน้าเข้าสู่ระบบ{networkParam ? ` (${networkParam})` : ''}
      </button>

      <div className="rounded-[30px] bg-white p-6 sm:p-8 space-y-5 shadow-[0_24px_60px_-20px_rgba(15,44,103,0.18)] border border-slate-200/80">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white mx-auto shadow-md shadow-blue-500/20">
            <School className="w-8 h-8" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-prompt">
            สมัครแอดมินโรงเรียน
          </h2>
          {networkParam && (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs sm:text-sm font-extrabold font-prompt">
                <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>กลุ่มเครือข่าย: {networkParam}</span>
              </span>
            </div>
          )}
          <p className="text-sm text-slate-500 font-sarabun">
            กรอกรหัสสถานศึกษา 10 หลัก และตั้งรหัสผ่านใหม่ เพื่อให้แอดมินเครือข่าย / เขตพื้นที่ ตรวจสอบและอนุมัติ (ระบุ Gmail ตอนสมัคร หรือค่อยกดผูกหลังล็อกอินก็ได้)
          </p>
        </div>

        {/* Security & Approval Policy Box */}
        <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200 text-xs sm:text-sm text-blue-950 font-sarabun space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-blue-800 font-prompt">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>ขั้นตอนและนโยบายความปลอดภัยบัญชีโรงเรียน:</span>
          </div>
          <ul className="pl-6 list-disc space-y-1 text-slate-700 leading-relaxed">
            <li>
              <strong>ขั้นที่ 1:</strong> กรอก <strong>รหัสโรงเรียน 10 หลัก</strong> เพื่อดึงชื่อโรงเรียนและกลุ่มเครือข่ายจากฐานข้อมูล สพป.ยโสธร เขต 1
            </li>
            <li>
              <strong>ขั้นที่ 2:</strong> กรอกชื่อผู้รับผิดชอบ ตั้งรหัสผ่านใหม่ (ห้ามใช้รหัสโรงเรียนเป็นรหัสผ่าน) และแจ้ง <strong>Gmail</strong> ได้หากพร้อม (ไม่บังคับ)
            </li>
            <li>
              <strong>ขั้นที่ 3:</strong> รอ <strong>แอดมินเครือข่าย / แอดมินเขตพื้นที่ / แอดมินสูงสุด</strong> อนุมัติ — หากยังไม่ผูก Gmail ตอนสมัคร สามารถกดปุ่มผูก Gmail ด้วย Google ได้เองหลังล็อกอิน
            </li>
            <li>
              <strong>หมายเหตุเจ้าหน้าที่บันทึกคะแนน:</strong> ไม่เปิดรับสมัครผ่านหน้านี้ — เจ้าหน้าที่ระดับเครือข่าย (สูงสุด 5 คน/เครือข่าย) แต่งตั้งโดย <strong>แอดมินเครือข่าย</strong> และเจ้าหน้าที่ระดับเขตพื้นที่ (สูงสุด 10 คน) แต่งตั้งโดย <strong>แอดมินเขต / แอดมินสูงสุด</strong>
            </li>
          </ul>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-5 font-sarabun">
          {/* STEP 1: 10-Digit School ID First */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-slate-900 text-sm font-prompt">
                <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center">
                  1
                </span>
                <span>ยืนยันรหัสสถานศึกษา 10 หลัก *</span>
              </span>
              <span className="text-xs text-blue-600 font-semibold">
                {selectableSchools.length} โรงเรียน{networkParam ? ` ในเครือข่ายนี้` : 'ในสังกัด'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  พิมพ์รหัสโรงเรียน 10 หลัก *
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="silapa_reg_school_id"
                    autoComplete="off"
                    inputMode="numeric"
                    list="register-schools-id-list"
                    value={schoolIdInput}
                    onChange={(e) => setSchoolIdInput(e.target.value.replace(/\s+/g, ''))}
                    placeholder="เช่น 1035430069"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                    required
                  />
                </div>
                <datalist id="register-schools-id-list">
                  {selectableSchools.map((sch) => (
                    <option key={sch.id} value={sch.id}>
                      {sch.name} ({sch.network})
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  หรือเลือกจากรายชื่อโรงเรียน
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <select
                    value={matchedSchool && !isSchoolNetworkMismatch ? matchedSchool.id : ''}
                    onChange={(e) => setSchoolIdInput(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="">
                      {networkParam ? `-- เลือกโรงเรียนใน ${networkParam} --` : '-- ค้นหา / เลือกชื่อโรงเรียน --'}
                    </option>
                    {selectableSchools.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.name} ({sch.id}){networkParam ? '' : ` — ${sch.network}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {isSchoolNetworkMismatch ? (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex items-start gap-2.5 text-rose-900">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold font-prompt text-sm">
                      โรงเรียน{matchedSchool.name} ไม่อยู่ในเครือข่าย {networkParam}
                    </p>
                    <p className="mt-0.5">
                      โรงเรียนนี้สังกัดกลุ่มเครือข่าย <strong>{matchedSchool.network}</strong> กรุณาสลับไปยังหน้าสมัครของเครือข่ายที่ถูกต้อง
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPath(
                      `/register-admin?schoolId=${matchedSchool.id}&network=${encodeURIComponent(matchedSchool.network)}`
                    )
                  }
                  className="px-3.5 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold font-prompt shrink-0 cursor-pointer transition-colors"
                >
                  ไปสมัครในเครือข่าย {matchedSchool.network} →
                </button>
              </div>
            ) : matchedSchool ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold text-slate-900 font-prompt text-sm sm:text-base">
                      โรงเรียน{matchedSchool.name}
                    </p>
                    <p className="text-xs text-slate-600">
                      กลุ่มเครือข่าย: <strong className="text-emerald-800">{matchedSchool.network}</strong>
                      {matchedSchool.district ? ` • ${matchedSchool.district}` : ''}
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold font-prompt self-start sm:self-center shrink-0">
                  รหัส {matchedSchool.id}
                </span>
              </div>
            ) : schoolIdInput.trim().length > 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>ยังไม่พบรหัสสถานศึกษา &quot;{schoolIdInput.trim()}&quot; กรุณาตรวจสอบตัวเลข 10 หลัก หรือเลือกจากรายการด้านขวา</span>
              </div>
            ) : null}
          </div>

          {/* STEP 2: Applicant Info, Gmail to Bind & New Password */}
          <div className={`space-y-4 transition-opacity ${matchedSchool ? 'opacity-100' : 'opacity-60'}`}>
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm font-prompt">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center">
                2
              </span>
              <span>ข้อมูลแอดมินโรงเรียน · ตั้งรหัสผ่านใหม่ · ผูก Gmail (ถ้าพร้อม)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs sm:text-sm">
                  ชื่อ-นามสกุล ผู้รับผิดชอบ (แอดมินโรงเรียน) *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    name="silapa_reg_display_name"
                    autoComplete="off"
                    value={form.displayName}
                    onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                    placeholder="เช่น นางสมศรี เรียนดี"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-blue-500 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs sm:text-sm">
                  เบอร์โทรศัพท์ติดต่อ (สำหรับยืนยันตัวตน)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    name="silapa_reg_phone"
                    autoComplete="off"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="เช่น 08x-xxx-xxxx"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Custom Password (must NOT equal schoolId) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs sm:text-sm">
                  ตั้งรหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร) *
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="silapa_reg_new_password"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="ตั้งรหัสผ่านที่ไม่ใช่รหัสโรงเรียน"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-blue-500 focus:bg-white"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passwordMatchesSchoolId && (
                  <p className="text-xs text-rose-600 font-semibold mt-1">
                    ห้ามใช้รหัสโรงเรียน 10 หลักเป็นรหัสผ่าน
                  </p>
                )}
              </div>

              <div>
                <label className="text-slate-800 block mb-1 font-bold text-xs sm:text-sm">
                  ยืนยันรหัสผ่านใหม่ *
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="silapa_reg_confirm_password"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="พิมพ์รหัสผ่านอีกครั้ง"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-blue-500 focus:bg-white"
                    required
                    minLength={6}
                  />
                </div>
                {passwordsMismatch && (
                  <p className="text-xs text-rose-600 font-semibold mt-1">
                    รหัสผ่านทั้งสองช่องไม่ตรงกัน
                  </p>
                )}
              </div>
            </div>

            {/* Optional Gmail Binding Field (placed after passwords + autoComplete=off to prevent browser autofill) */}
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/90 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-slate-900 font-bold text-xs sm:text-sm flex items-center gap-2 font-prompt">
                  <GoogleBadgeIcon />
                  <span>ช่องผูก Gmail สำหรับเข้าสู่ระบบ</span>
                </label>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-indigo-700 border border-indigo-200 text-[11px] font-bold font-prompt">
                  ไม่บังคับ (ผูกภายหลังได้)
                </span>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-500" />
                <input
                  type="text"
                  inputMode="email"
                  name="silapa_reg_optional_gmail"
                  autoComplete="off"
                  spellCheck={false}
                  value={form.requestedGmail}
                  onChange={(e) => setForm({ ...form, requestedGmail: e.target.value })}
                  placeholder="example.school@gmail.com (เว้นว่างได้หากยังไม่พร้อม)"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-indigo-200 text-slate-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>
              {gmailInputTrimmed && !gmailValid ? (
                <p className="text-xs text-rose-600 font-semibold">
                  หากระบุอีเมล กรุณาระบุบัญชีที่ลงท้ายด้วย @gmail.com เท่านั้น (หรือลบออกให้ว่างเพื่อไปผูกทีหลัง)
                </p>
              ) : (
                <p className="text-xs text-indigo-800/80 leading-relaxed">
                  หากกรอกไว้ตอนสมัคร แอดมินจะอนุมัติพร้อมผูก Gmail ให้ทันที — หรือหากยังไม่พร้อม สามารถเว้นว่างไว้ แล้วค่อยกดปุ่ม <strong>ผูก Gmail</strong> หลังจากได้รับการอนุมัติและเข้าสู่ระบบด้วยรหัสผ่านก็ได้ครับ
                </p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={!matchedSchool || !gmailValid || passwordMatchesSchoolId || passwordsMismatch || isSubmitting}
              className={`w-full py-3.5 rounded-2xl text-white font-bold font-prompt transition-all shadow-md text-sm sm:text-base flex items-center justify-center gap-2 ${
                !matchedSchool || !gmailValid || passwordMatchesSchoolId || passwordsMismatch || isSubmitting
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 shadow-blue-500/20 cursor-pointer'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>กำลังส่งคำขอลงทะเบียน...</span>
                </>
              ) : (
                <span>ส่งคำขอสมัครแอดมินโรงเรียนเพื่อรอการอนุมัติ</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Register;
