import React, { useState, useRef, useEffect } from 'react';
import {
  Menu, ChevronLeft, ChevronRight, X, Home, Trophy, Award, Download,
  Megaphone, Users, CheckCircle, UserCheck
} from 'lucide-react';

const RightQuickMenu = ({ currentPath, setCurrentPath }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isNewsModalOpen, setIsNewsModalOpen] = useState(false);
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const currentPathBase = currentPath.split('?')[0];

  const primaryItems = [
    { label: 'หน้าหลัก', path: '/', icon: Home },
    { label: 'รายการแข่งขัน & หมวดหมู่', path: '/competitions', icon: Trophy },
    { label: 'รายชื่อผู้เข้าแข่งขัน', path: '/participants', icon: Users },
    { label: 'ผลการแข่งขัน', path: '/results', icon: Award },
  ];

  const serviceItems = [
    { label: 'ดาวน์โหลดเกียรติบัตร', path: '/download', icon: Download },
    { label: 'ตรวจสอบเกียรติบัตร (QR)', path: '/verify', icon: CheckCircle },
    { label: 'คณะกรรมการตัดสิน', path: '/committees', icon: UserCheck },
    { label: 'ข่าวประชาสัมพันธ์', action: () => setIsNewsModalOpen(true), icon: Megaphone, badge: 'ใหม่' },
  ];

  const handleSelect = (item) => {
    if (item.action) {
      item.action();
    } else if (item.path) {
      setCurrentPath(item.path);
    }
    setIsOpen(false);
  };

  const isActive = (path) => {
    if (!path) return false;
    if (path === '/competitions' && currentPathBase === '/categories') return true;
    return currentPathBase === path && !currentPath.includes('tab=');
  };

  const renderSection = (title, items) => (
    <div className="space-y-1">
      <p className="px-2.5 pt-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider font-prompt">
        {title}
      </p>
      {items.map((item, idx) => {
        const Icon = item.icon;
        const active = isActive(item.path);
        return (
          <button
            key={item.path || `action-${idx}`}
            type="button"
            onClick={() => handleSelect(item)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer group ${
              active
                ? 'bg-pink-50 text-pink-700 font-bold shadow-xs'
                : 'text-slate-700 hover:bg-pink-50/50 hover:text-pink-700'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                  active ? 'bg-pink-600 text-white' : 'bg-slate-100 text-slate-600 group-hover:bg-pink-100 group-hover:text-pink-600'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="truncate font-prompt">{item.label}</span>
            </div>
            {item.badge && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-fuchsia-600 text-white font-prompt shrink-0">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Backdrop when open */}
      {isOpen && (
        <div
          className="fixed top-16 sm:top-[72px] inset-x-0 bottom-0 z-30 bg-slate-900/25 backdrop-blur-xs transition-opacity no-print"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Right Sliding Quick Menu Panel with Fuchsia Pink Tab */}
      <aside
        ref={drawerRef}
        className={`fixed top-16 sm:top-[72px] right-0 bottom-0 z-40 w-72 sm:w-80 h-[calc(100vh-64px)] sm:h-[calc(100vh-72px)] bg-white/95 backdrop-blur-2xl border-l border-pink-200/80 shadow-2xl flex flex-col justify-between transition-transform duration-300 ease-out select-none font-trirong no-print ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Prominent Fuchsia/Magenta Colored Tab */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen((prev) => !prev);
          }}
          className={`absolute right-full top-20 sm:top-24 flex flex-col items-center justify-center gap-1.5 py-3 px-1.5 rounded-l-2xl bg-gradient-to-b from-fuchsia-500 via-pink-600 to-rose-600 text-white shadow-xl shadow-pink-900/30 border-y border-l border-pink-300/60 cursor-pointer transition-all duration-200 group hover:brightness-110 hover:shadow-pink-600/40 ${
            isOpen ? 'w-8 py-2.5 -mr-px' : 'w-10'
          }`}
          title={isOpen ? 'ปิดเมนูด่วน' : 'เปิดเมนูด่วนสาธารณะ'}
          aria-label={isOpen ? 'ปิดเมนูด่วน' : 'เปิดเมนูด่วนสาธารณะ'}
        >
          {isOpen ? (
            <ChevronRight className="w-4 h-4 text-white group-hover:translate-x-0.5 transition-transform" />
          ) : (
            <>
              <div className="p-1 rounded-lg bg-white/20 text-white shadow-xs group-hover:scale-105 transition-transform">
                <Menu className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold font-prompt [writing-mode:vertical-rl] tracking-widest py-1 select-none text-pink-100">
                เมนู
              </span>
              <ChevronLeft className="w-3.5 h-3.5 text-pink-200 group-hover:-translate-x-0.5 transition-transform" />
            </>
          )}
        </button>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Top Header Card - Fuchsia Pink Gradient */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-pink-600 to-rose-500 text-white border border-pink-400/50 shadow-md">
            <div>
              <h2 className="font-extrabold text-sm text-white tracking-tight font-prompt">
                เมนูด่วน &amp; บริการสาธารณะ
              </h2>
              <p className="text-[11px] font-medium text-pink-100 font-sarabun">
                เข้าถึงข้อมูลและเกียรติบัตรได้ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-xl bg-white/20 text-white hover:bg-white/30 cursor-pointer border border-white/30 transition-colors"
              aria-label="ปิดเมนู"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {renderSection('เมนูหลัก', primaryItems)}
          <div className="pt-2 border-t border-slate-100">
            {renderSection('บริการเกียรติบัตร & ข่าวสาร', serviceItems)}
          </div>
        </div>
      </aside>

      {/* Announcements Modal */}
      {isNewsModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto animate-in fade-in no-print">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto shadow-2xl border border-pink-100 space-y-5 animate-in zoom-in-95 font-trirong">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5 text-pink-600">
                <Megaphone className="w-6 h-6" />
                <h3 className="font-bold text-lg font-prompt text-slate-900">ข่าวประชาสัมพันธ์</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              <div className="p-4 rounded-2xl bg-pink-50/70 border border-pink-200/60 space-y-1.5">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-pink-600 text-white font-prompt">
                  ประกาศด่วน
                </span>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  ขั้นตอนการสมัครและคัดเลือกตัวแทนระดับกลุ่มเครือข่าย
                </h4>
                <p className="text-xs text-slate-600 font-sarabun">
                  ให้โรงเรียนส่งรายชื่อผู้เข้าแข่งขันระดับกลุ่มเครือข่ายให้เรียบร้อย จากนั้นแอดมินกลุ่มเครือข่ายจะบันทึกผลและโอนตัวแทนเข้าสู่ระดับเขตพื้นที่การศึกษา
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-600 text-white font-prompt">
                  เอกสารดาวน์โหลด
                </span>
                <h4 className="font-bold text-sm font-prompt text-slate-800">
                  รายการแข่งขันจังหวัดยโสธร ครั้งที่ ๗๔ (๑๔ กลุ่มสาระ • ๘๓ รายการ)
                </h4>
                <p className="text-xs text-slate-600 font-sarabun">
                  สามารถตรวจสอบและสั่งพิมพ์รายการแข่งขันแยกหมวดหมู่ได้ที่เมนู &quot;รายการแข่งขัน &amp; หมวดหมู่&quot;
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsNewsModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-pink-600 text-white font-bold font-prompt text-sm hover:bg-pink-700 transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default RightQuickMenu;
