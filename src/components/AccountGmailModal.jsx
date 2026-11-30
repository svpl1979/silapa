import React, { useState, useEffect } from 'react';
import { useAuth, ROLE_META } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  X, Mail, CheckCircle2, ShieldCheck, Building2, School, Unlink, KeyRound, Lock
} from 'lucide-react';
import UserAvatar from './UserAvatar';
import RoleIcon from './RoleIcon';

const GoogleMark = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.05 3.04l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.51 0-.72-.06-1.42-.19-2.09H12z" />
    <path fill="#4285F4" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.31-2.57c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.9v2.65C4.58 19.74 8.03 22 12 22z" />
    <path fill="#FBBC05" d="M6.32 13.76A5.97 5.97 0 0 1 6 12c0-.61.11-1.2.32-1.76V7.59H2.9A9.98 9.98 0 0 0 2 12c0 1.61.39 3.13 1.07 4.41l3.25-2.65z" />
    <path fill="#34A853" d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.03 2 4.58 4.26 2.9 7.59l3.42 2.65c.8-2.4 3.04-4.18 5.68-4.18z" />
  </svg>
);

const AccountGmailModal = ({ isOpen, onClose }) => {
  const { user, effectiveRoles, linkMyGmail, unlinkMyGmail } = useAuth();
  const { addToast } = useToast();
  const [manualEmail, setManualEmail] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [isWorking, setIsWorking] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const handlePopupBind = async () => {
    setIsWorking(true);
    try {
      const res = await linkMyGmail();
      if (res.success) {
        addToast(`ผูกบัญชี Gmail "${res.email}" เรียบร้อยแล้ว`, 'success');
      } else if (res.message) {
        addToast(res.message, 'warning');
      }
    } finally {
      setIsWorking(false);
    }
  };

  const handleManualBind = async (e) => {
    e.preventDefault();
    if (!manualEmail.trim()) return;
    setIsWorking(true);
    try {
      const res = await linkMyGmail(manualEmail.trim());
      if (res.success) {
        addToast(`ผูกอีเมล "${res.email}" เรียบร้อยแล้ว`, 'success');
        setManualEmail('');
        setShowManual(false);
      } else if (res.message) {
        addToast(res.message, 'warning');
      }
    } finally {
      setIsWorking(false);
    }
  };

  const handleUnlink = async () => {
    if (!window.confirm('ต้องการยกเลิกการผูกบัญชี Gmail จากบัญชีนี้หรือไม่?')) return;
    setIsWorking(true);
    try {
      const res = await unlinkMyGmail();
      if (res.success) {
        addToast('ยกเลิกการผูกบัญชี Gmail เรียบร้อยแล้ว', 'info');
      }
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[2rem] p-6 sm:p-7 max-w-md w-full shadow-2xl border-2 border-white space-y-4 font-trirong"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar
              user={user}
              size="lg"
              rounded="2xl"
              showGoogleDot={Boolean(user.linkedGmail)}
              className="ring-2 ring-pink-200/90 shadow-sm"
              fallback={
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              }
            />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900 truncate">
                ข้อมูลบัญชี &amp; ผูกบัญชี Gmail
              </h3>
              <p className="text-xs text-slate-500 font-sarabun">
                เข้าสู่ระบบครั้งถัดไปได้ทันทีด้วย Google (Gmail)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Identity Summary */}
        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-2 text-xs font-sarabun">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-800 font-prompt text-sm truncate">
              {user.displayName || user.email}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 shrink-0">
              {user.loginId || user.schoolId || user.uid}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {effectiveRoles.map((r) => {
              const m = ROLE_META[r];
              if (!m) return null;
              return (
                <span
                  key={r}
                  className={`inline-flex items-center gap-1 text-[10.5px] font-bold font-prompt px-2.5 py-0.5 rounded-full border ${m.colorBg} ${m.colorText} ${m.colorBorder}`}
                >
                  <RoleIcon role={r} className="w-3 h-3 shrink-0" />
                  <span>{m.label}</span>
                </span>
              );
            })}
          </div>

          {(user.schoolName || user.network) && (
            <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
              {user.schoolName && (
                <span className="inline-flex items-center gap-1">
                  <School className="w-3.5 h-3.5 text-blue-600" />
                  <span>{user.schoolName}</span>
                </span>
              )}
              {user.network && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{user.network}</span>
                </span>
              )}
            </div>
          )}

          <p className="flex items-start gap-1.5 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>ระบบจะคงสถานะการเข้าสู่ระบบของคุณไว้ตลอดจนกว่าคุณจะกด "ออกจากระบบ"</span>
          </p>
        </div>

        {/* Gmail Binding Box */}
        {user.linkedGmail ? (
          <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              {user.googlePhotoURL ? (
                <div className="relative shrink-0 mt-0.5">
                  <UserAvatar
                    user={user}
                    size="md"
                    className="ring-2 ring-emerald-300 shadow-xs"
                    fallback={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                  />
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 bg-white rounded-full absolute -bottom-0.5 -right-0.5" />
                </div>
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold font-prompt text-emerald-800">
                  ผูกบัญชี Gmail เรียบร้อยแล้ว
                </p>
                <p className="text-sm font-bold font-sans text-slate-900 truncate mt-0.5">
                  {user.linkedGmail}
                </p>
                <p className="text-[11px] text-emerald-700 font-sarabun mt-0.5">
                  สามารถกดปุ่ม "เข้าสู่ระบบด้วย Google" ที่หน้าล็อกอินด้วยอีเมลนี้ได้ทันที
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isWorking}
                onClick={handlePopupBind}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-100/70 border border-emerald-300 text-slate-800 text-xs font-bold font-prompt cursor-pointer transition-colors disabled:opacity-60"
              >
                <GoogleMark />
                <span>เปลี่ยนบัญชี Google</span>
              </button>
              <button
                type="button"
                disabled={isWorking}
                onClick={handleUnlink}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold font-prompt cursor-pointer transition-colors disabled:opacity-60"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>ยกเลิกผูก</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-sky-50/80 border border-sky-200/90 p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-bold font-prompt text-slate-800 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-blue-600" />
                <span>ยังไม่ได้ผูกบัญชี Gmail</span>
              </p>
              <p className="text-[11px] text-slate-600 font-sarabun leading-relaxed">
                ผูกบัญชี Google (Gmail) กับบัญชีนี้เพื่อให้แอดมินเข้าสู่ระบบได้สะดวกในคลิกเดียวโดยไม่ต้องจำรหัสผ่าน
              </p>
            </div>

            <button
              type="button"
              disabled={isWorking}
              onClick={handlePopupBind}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold font-prompt text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
            >
              <GoogleMark />
              <span>{isWorking ? 'กำลังเชื่อมต่อ Google...' : 'ผูกบัญชีด้วย Google (Gmail) ทันที'}</span>
            </button>

            {!showManual ? (
              <button
                type="button"
                onClick={() => setShowManual(true)}
                className="w-full text-[11px] font-bold font-prompt text-blue-700 hover:underline cursor-pointer text-center"
              >
                หรือระบุอีเมล Gmail ด้วยตนเอง
              </button>
            ) : (
              <form onSubmit={handleManualBind} className="space-y-2 pt-1 border-t border-sky-200/70">
                <label className="text-[11px] font-bold text-slate-600 font-prompt flex items-center gap-1">
                  <KeyRound className="w-3 h-3" />
                  <span>ระบุอีเมล Gmail ที่ต้องการผูก</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-sans focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={isWorking}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-prompt cursor-pointer disabled:opacity-60"
                  >
                    บันทึก
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-prompt cursor-pointer transition-colors"
        >
          ปิดหน้าต่าง
        </button>
      </div>
    </div>
  );
};

export default AccountGmailModal;
