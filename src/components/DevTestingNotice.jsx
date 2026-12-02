import React, { useState, useEffect } from 'react';
import { FlaskConical, AlertTriangle, X, CheckCircle2, HardDrive, Info } from 'lucide-react';
import { isStorageUploadEnabled } from '../firebase/storageService';

const ACK_KEY = 'silapa_dev_notice_ack_v1';
const RIBBON_KEY = 'silapa_dev_ribbon_hidden_v1';

const getSessionFlag = (key) => {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

const setSessionFlag = (key) => {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, '1');
  } catch {
    // ignore private browsing errors
  }
};

const DevTestingNotice = () => {
  const [showModal, setShowModal] = useState(() => !getSessionFlag(ACK_KEY));
  const [hideRibbon, setHideRibbon] = useState(() => getSessionFlag(RIBBON_KEY));
  const storageReady = isStorageUploadEnabled();

  const handleAcknowledge = () => {
    setSessionFlag(ACK_KEY);
    setShowModal(false);
  };

  const handleDismissRibbon = () => {
    setSessionFlag(RIBBON_KEY);
    setHideRibbon(true);
  };

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleAcknowledge();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  return (
    <>
      {/* Slim Top Development Testing Ribbon */}
      {!hideRibbon && (
        <div className="relative z-40 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 text-white text-xs font-sarabun shadow-xs no-print">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical className="w-4 h-4 shrink-0 text-amber-100" />
              <span className="font-bold font-prompt shrink-0 px-2 py-0.5 rounded-full bg-white/20 text-[10.5px] tracking-wide">
                BETA TESTING
              </span>
              <p className="truncate font-medium">
                ระบบอยู่ในช่วงพัฒนาและทดสอบระบบ ข้อมูลที่ใช้ทดสอบอาจมีการปรับปรุงหรือล้างก่อนวันใช้งานจริง
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold font-prompt text-[11px] cursor-pointer whitespace-nowrap transition-colors"
              >
                <Info className="w-3 h-3 shrink-0" />
                <span>รายละเอียด</span>
              </button>
              <button
                type="button"
                onClick={handleDismissRibbon}
                aria-label="ซ่อนแถบแจ้งเตือนชั่วคราว"
                className="p-1 rounded-full hover:bg-white/20 text-white/90 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* First-Visit Tester Warning Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto no-print"
          onClick={handleAcknowledge}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-amber-200 max-w-lg w-full overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-100 font-prompt">
                    System Development Notice
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold font-prompt leading-tight">
                    แจ้งเตือนผู้ทดสอบ: ระบบอยู่ในช่วงพัฒนาและทดสอบ
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAcknowledge}
                aria-label="ปิดหน้าต่าง"
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-4 font-sarabun text-slate-700 text-xs sm:text-sm">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-950 leading-relaxed">
                ขณะนี้ <strong>ระบบการแข่งขันงานศิลปหัตถกรรมนักเรียน</strong> กำลังอยู่ในช่วงพัฒนา ปรับปรุงประสิทธิภาพ และทดสอบระบบ (Beta) ก่อนเปิดใช้งานจริงสำหรับทุกเครือข่ายและโรงเรียน
              </div>

              <ul className="space-y-2.5 text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ข้อมูลทดสอบ:</strong> รายชื่อผู้เข้าแข่งขัน รูปถ่าย ผลการตัดสิน และบัญชีทดสอบที่บันทึกในช่วงนี้ อาจมีการปรับปรุงหรือล้างข้อมูลก่อนเปิดรับสมัครจริง
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <HardDrive className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ระบบจัดเก็บรูปถ่าย:</strong>{' '}
                    {storageReady
                      ? 'เชื่อมต่อระบบจัดเก็บรูปความเร็วสูง Firebase Storage เรียบร้อยแล้ว'
                      : 'ระบบรองรับโครงสร้าง Firebase Storage แล้ว (ระหว่างรอเปิดใช้งาน Storage ระบบจะบีบอัดรูปอัตโนมัติในขนาดเบาและแคชไว้ในเครื่องเพื่อความรวดเร็ว)'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FlaskConical className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    หากพบปัญหาการแสดงผล ข้อผิดพลาด หรือข้อเสนอแนะระหว่างการทดสอบ กรุณาแจ้งผู้ดูแลระบบเพื่อปรับปรุงก่อนใช้งานจริงครับ
                  </span>
                </li>
              </ul>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleAcknowledge}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm font-prompt shadow-sm cursor-pointer transition-all"
                >
                  รับทราบและเข้าทดสอบระบบ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DevTestingNotice;
