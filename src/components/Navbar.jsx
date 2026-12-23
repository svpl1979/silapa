import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { useToast } from '../context/ToastContext';
import {
  LogOut, ShieldCheck, Menu,
  UserCircle, ChevronDown, Building2, Building,
  School, ChevronRight, ClipboardCheck, Mail, GraduationCap, Palette, Check, Info
} from 'lucide-react';
import emblemImg from '../assets/emblem.webp';
import AccountGmailModal from './AccountGmailModal';
import UserAvatar from './UserAvatar';
import { THEME_OPTIONS, applyThemeToDocument, getStoredTheme, normalizeThemeId } from '../utils/themeConfig';

const Navbar = ({ currentPath, setCurrentPath, toggleSidebar }) => {
  const { user, logout, isAdmin, canManageAll, roleMeta, isScorer, canRegisterSchool, canSelfBindGmail } = useAuth();
  const { settings, updateSettings } = useCompetition();
  const { addToast } = useToast();

  const [isLoginDropdownOpen, setIsLoginDropdownOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState(() => normalizeThemeId(settings?.themeColor || getStoredTheme()));
  const loginDropdownRef = useRef(null);

  useEffect(() => {
    if (settings?.themeColor) {
      setActiveTheme(normalizeThemeId(settings.themeColor));
    }
  }, [settings?.themeColor]);

  const handleSelectTheme = async (themeObj) => {
    const next = applyThemeToDocument(themeObj.id);
    setActiveTheme(next);
    if (canManageAll && updateSettings) {
      try {
        await updateSettings({ themeColor: next });
        addToast(`เปลี่ยนสีธีมทั้งระบบเป็น "${themeObj.label}" เรียบร้อยแล้ว`, 'success');
      } catch {
        addToast(`เปลี่ยนสีธีมเป็น "${themeObj.label}" บนเครื่องนี้แล้ว`, 'info');
      }
    } else {
      addToast(`เปลี่ยนสีธีมเป็น "${themeObj.label}" เรียบร้อยแล้ว`, 'success');
    }
  };

  // Close login dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (loginDropdownRef.current && !loginDropdownRef.current.contains(e.target)) {
        setIsLoginDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Quick portal destination if logged in
  const portalShortcut = (() => {
    if (!user) return null;
    if (roleMeta?.tier === 1 && isScorer && !canRegisterSchool) {
      return { label: 'งานของฉัน', path: '/my-tasks', icon: ClipboardCheck };
    }
    if (roleMeta?.tier === 1) return { label: 'แดชบอร์ด รร.', path: '/school-dashboard', icon: School };
    if (roleMeta?.tier === 2) return { label: 'ศูนย์เครือข่าย', path: '/network', icon: Building2 };
    if (roleMeta?.tier === 3) return { label: 'ศูนย์ระดับเขต', path: '/district', icon: Building };
    if (roleMeta?.tier === 4) return { label: 'แอดมินสูงสุด', path: '/admin', icon: ShieldCheck };
    return null;
  })();

  const currentPathBase = currentPath.split('?')[0];

  // Full official district name
  const districtFull = settings?.districtName
    ? settings.districtName
        .replace(/^สพป\.?\s*/, 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา')
        .replace(/สำนักงานเขตพื้นที่การศึกษาประถมศึกษา\s+/, 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา')
        .replace(/เขต\s*๑/, 'เขต 1')
    : 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1';

  return (
    <>
    <header className="sticky top-0 z-50 w-full transition-all no-print">
      {/* Main Navbar - Branding on left, Account controls on right */}
      <div
        className="border-b-[3px] border-white/90 rounded-b-2xl sm:rounded-b-3xl shadow-lg transition-all duration-300"
        style={{ background: 'var(--theme-nav-gradient)' }}
      >
        <div className="w-full max-w-[1760px] mx-auto px-3 sm:px-6 lg:px-10 xl:px-12">
          <div className="flex items-center justify-between h-16 sm:h-18 gap-2 min-w-0">

            {/* Left Side: Emblem + Title & Subtitle + Year Capsule Badge */}
            <div
              className="flex items-center gap-2 sm:gap-3 cursor-pointer select-none py-1 group min-w-0"
              onClick={() => setCurrentPath('/')}
            >
              {/* Official Emblem */}
              <div className="relative shrink-0 flex items-center justify-center">
                <img
                  src={emblemImg}
                  alt="ตราสัญลักษณ์ สพฐ."
                  className="h-9 sm:h-11 w-auto object-contain drop-shadow-md group-hover:scale-105 transition-transform shrink-0"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>

              {/* Title (Line 1) and Subtitle (Line 2) */}
              <div className="flex flex-col justify-center min-w-0">
                <span className="font-extrabold text-sm sm:text-base text-white tracking-wide font-prompt whitespace-nowrap drop-shadow-xs leading-tight">
                  งานศิลปหัตถกรรมนักเรียน
                </span>
                <span
                  title={districtFull}
                  className="text-[10px] sm:text-xs text-sky-100 font-sarabun font-normal truncate leading-tight mt-0.5"
                >
                  {districtFull}
                </span>
              </div>

              {/* Capsule Pill Badge: ปีการศึกษา */}
              <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-blue-600/90 to-sky-500/90 text-white border border-sky-300/50 text-[11px] font-bold font-prompt shadow-md shadow-blue-900/30 whitespace-nowrap shrink-0 ml-1">
                <GraduationCap className="w-3.5 h-3.5 text-sky-100 shrink-0" />
                <span className="whitespace-nowrap">ปีการศึกษา {settings?.academicYear || '2569'}</span>
              </div>

              {/* Competition Live Status Pill in Navbar (Pink Capsule on 2xl) */}
              {settings?.competitionStatus === 'in_progress' && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const tier = roleMeta?.tier ?? 0;
                    if (settings?.competitionStage === 'network') {
                      if (tier >= 2) setCurrentPath('/network');
                      else if (canRegisterSchool) setCurrentPath('/school-dashboard');
                      else if (isScorer) setCurrentPath('/my-tasks');
                      else setCurrentPath('/competitions');
                    } else {
                      if (tier >= 3) setCurrentPath('/district');
                      else if (canRegisterSchool) setCurrentPath('/school-dashboard');
                      else if (isScorer) setCurrentPath('/my-tasks');
                      else setCurrentPath('/competitions');
                    }
                  }}
                  className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pink-500/90 hover:bg-pink-600 border border-pink-300/50 text-white text-[11px] font-bold font-prompt backdrop-blur-md shadow-xs transition-all cursor-pointer whitespace-nowrap ml-1"
                  title="คลิกเพื่อเข้าสู่หน้าการแข่งขัน"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-pink-300 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  <span>
                    {settings?.competitionStage === 'network' ? 'ระดับเครือข่าย' : 'ระดับเขตพื้นที่'}
                  </span>
                </button>
              )}
            </div>

            {/* Right Side: Account Controls & About Link */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCurrentPath('/about')}
                className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-sm border transition-all whitespace-nowrap shrink-0 cursor-pointer font-prompt ${
                  currentPathBase === '/about'
                    ? 'bg-white text-blue-700 border-white shadow-sm font-extrabold'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/50 backdrop-blur-xs font-semibold'
                }`}
                title="เกี่ยวกับระบบและทีมพัฒนา"
              >
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="whitespace-nowrap">เกี่ยวกับ</span>
              </button>

              {user ? (
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {/* Admin Theme Color Switcher (Blue / Green / Pink / Purple) */}
                  {isAdmin && (
                    <div
                      className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 shadow-xs"
                      title={canManageAll ? 'เปลี่ยนสีธีมทั้งระบบ' : 'เปลี่ยนสีธีมหน้าจอของคุณ'}
                    >
                      <Palette className="w-3.5 h-3.5 text-white/90 shrink-0 hidden sm:block" />
                      <div className="flex items-center gap-1">
                        {THEME_OPTIONS.map((t) => {
                          const isSelected = activeTheme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleSelectTheme(t)}
                              title={`ธีม${t.label}`}
                              aria-label={`เปลี่ยนธีมเป็น${t.label}`}
                              className={`w-5 h-5 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isSelected
                                  ? 'ring-2 ring-white scale-110 shadow-sm'
                                  : 'opacity-85 hover:opacity-100 hover:scale-110 ring-1 ring-white/50'
                              }`}
                              style={{ background: t.swatchGradient }}
                            >
                              {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Role Portal Shortcut */}
                  {portalShortcut && (
                    <button
                      onClick={() => setCurrentPath(portalShortcut.path)}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs ${
                        currentPathBase.startsWith(portalShortcut.path)
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-extrabold shadow-sm'
                          : 'bg-white/20 text-white border-white/30 hover:bg-white/30'
                      }`}
                    >
                      <portalShortcut.icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-prompt whitespace-nowrap">{portalShortcut.label}</span>
                    </button>
                  )}

                  {/* Clickable User display badge (opens Account & Gmail Binding Modal) */}
                  <button
                    type="button"
                    onClick={() => setIsAccountModalOpen(true)}
                    title={`${user.displayName || user.email}${user.network ? ` • สังกัดเครือข่าย ${user.network}` : ''}${user.linkedGmail ? ` • Gmail: ${user.linkedGmail}` : ' • คลิกเพื่อผูก Gmail'}`}
                    className={`flex items-center gap-1.5 ${
                      user.googlePhotoURL ? 'pl-1.5 pr-3 sm:pr-3.5 py-1' : 'px-3 sm:px-3.5 py-1.5'
                    } bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:brightness-105 rounded-full text-white border border-pink-300/80 shadow-sm shadow-pink-900/20 shrink-0 cursor-pointer transition-all`}
                  >
                    <UserAvatar
                      user={user}
                      size="sm"
                      className="ring-2 ring-white/90 shadow-xs"
                      fallback={<UserCircle className="w-4 h-4 text-white shrink-0" />}
                    />
                    <span className="text-xs font-bold font-prompt hidden sm:inline-block whitespace-nowrap">
                      {user.displayName || user.email}
                    </span>
                    {user.network && (
                      <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-[10.5px] font-bold font-prompt text-white border border-white/25 whitespace-nowrap">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span>{user.network}</span>
                      </span>
                    )}
                    {user.linkedGmail && (
                      <span
                        className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold font-prompt border bg-emerald-400/25 text-emerald-50 border-emerald-200/60"
                      >
                        <Mail className="w-2.5 h-2.5 shrink-0" />
                        <span>Gmail</span>
                      </span>
                    )}
                  </button>

                  {/* Prominent Quick Bind-Gmail Pill right next to user badge when logged in via user/password without Gmail */}
                  {!user.linkedGmail && canSelfBindGmail && (
                    <button
                      type="button"
                      onClick={() => setIsAccountModalOpen(true)}
                      title="คลิกเพื่อผูกบัญชี Google (Gmail) สำหรับเข้าสู่ระบบในคลิกเดียว"
                      className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white hover:bg-amber-50 text-slate-800 border-2 border-amber-300 shadow-sm text-xs font-extrabold font-prompt whitespace-nowrap shrink-0 cursor-pointer transition-all"
                    >
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.05 3.04l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.51 0-.72-.06-1.42-.19-2.09H12z" />
                        <path fill="#4285F4" d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.31-2.57c-.91.61-2.08.98-3.44.98-2.64 0-4.88-1.78-5.68-4.18H2.9v2.65C4.58 19.74 8.03 22 12 22z" />
                        <path fill="#FBBC05" d="M6.32 13.76A5.97 5.97 0 0 1 6 12c0-.61.11-1.2.32-1.76V7.59H2.9A9.98 9.98 0 0 0 2 12c0 1.61.39 3.13 1.07 4.41l3.25-2.65z" />
                        <path fill="#34A853" d="M12 6.06c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.02 14.74 2 12 2 8.03 2 4.58 4.26 2.9 7.59l3.42 2.65c.8-2.4 3.04-4.18 5.68-4.18z" />
                      </svg>
                      <span>ผูก Gmail</span>
                    </button>
                  )}

                  {/* Logout button */}
                  <button
                    onClick={logout}
                    title="ออกจากระบบ"
                    className="p-1.5 sm:p-2 rounded-full bg-white/15 text-white hover:bg-red-600 hover:border-red-600 border border-white/25 transition-colors shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  </button>
                </div>
              ) : (
                <div className="relative shrink-0" ref={loginDropdownRef}>
                  <button
                    onClick={() => setIsLoginDropdownOpen(!isLoginDropdownOpen)}
                    className="flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-white border border-white/60 bg-white/10 hover:bg-white/20 shadow-xs backdrop-blur-xs transition-all whitespace-nowrap shrink-0 cursor-pointer font-prompt"
                  >
                    <UserCircle className="w-4 h-4 shrink-0 text-white" />
                    <span className="whitespace-nowrap">เข้าสู่ระบบ</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-white/90 transition-transform duration-200 ${isLoginDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Quick Login Role Cards Dropdown Menu */}
                  {isLoginDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2.5 w-72 sm:w-80 bg-white/98 backdrop-blur-xl rounded-[24px] p-3 shadow-[0_24px_60px_-15px_rgba(15,44,103,0.28)] border border-blue-100/90 z-[100] animate-in fade-in zoom-in-95 duration-150 font-trirong">
                      <div className="px-2 pb-2 mb-2 border-b border-slate-100 flex items-center justify-between">
                        <p className="text-[11px] font-extrabold text-slate-400 font-prompt uppercase tracking-wider">
                          เลือกสิทธิ์เข้าสู่ระบบ
                        </p>
                        <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-prompt">
                          5 บทบาท
                        </span>
                      </div>

                      {/* Group 1: School, Scorer, Network, District */}
                      <div className="space-y-2">
                        {[
                          {
                            key: 'school',
                            title: 'แอดมินโรงเรียน',
                            subtitle: 'สมัครแข่งขันและจัดการข้อมูลโรงเรียน',
                            icon: School,
                            badgeGrad: 'from-blue-500 to-sky-500',
                            cardStyle: 'bg-blue-50/55 hover:bg-blue-50 border-blue-100/90 hover:border-blue-300',
                            titleHover: 'group-hover:text-blue-700',
                            arrowColor: 'text-blue-400 group-hover:text-blue-600',
                          },
                          {
                            key: 'scorer',
                            title: 'เจ้าหน้าที่กรอกคะแนน',
                            subtitle: 'กรอกคะแนนกิจกรรมที่ได้รับมอบหมาย',
                            icon: ClipboardCheck,
                            badgeGrad: 'from-purple-500 to-indigo-500',
                            cardStyle: 'bg-purple-50/55 hover:bg-purple-50 border-purple-100/90 hover:border-purple-300',
                            titleHover: 'group-hover:text-purple-700',
                            arrowColor: 'text-purple-400 group-hover:text-purple-600',
                          },
                          {
                            key: 'network',
                            title: 'แอดมินศูนย์เครือข่าย',
                            subtitle: 'จัดการแข่งขันและคัดเลือกตัวแทนเครือข่าย',
                            icon: Building2,
                            badgeGrad: 'from-emerald-500 to-teal-500',
                            cardStyle: 'bg-emerald-50/55 hover:bg-emerald-50 border-emerald-100/90 hover:border-emerald-300',
                            titleHover: 'group-hover:text-emerald-700',
                            arrowColor: 'text-emerald-400 group-hover:text-emerald-600',
                          },
                          {
                            key: 'district',
                            title: 'แอดมินระดับเขตพื้นที่',
                            subtitle: 'บริหารจัดการและบันทึกผลระดับเขตพื้นที่',
                            icon: Building,
                            badgeGrad: 'from-indigo-500 to-blue-600',
                            cardStyle: 'bg-indigo-50/55 hover:bg-indigo-50 border-indigo-100/90 hover:border-indigo-300',
                            titleHover: 'group-hover:text-indigo-700',
                            arrowColor: 'text-indigo-400 group-hover:text-indigo-600',
                          },
                        ].map((role) => {
                          const RoleIcon = role.icon;
                          return (
                            <button
                              key={role.key}
                              type="button"
                              onClick={() => {
                                setCurrentPath(`/login?role=${role.key}`);
                                setIsLoginDropdownOpen(false);
                              }}
                              className={`w-full rounded-2xl border p-2.5 flex items-center gap-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm cursor-pointer group ${role.cardStyle}`}
                            >
                              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${role.badgeGrad} text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
                                <RoleIcon className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className={`text-xs sm:text-[13px] font-extrabold text-slate-800 font-prompt leading-tight transition-colors ${role.titleHover}`}>
                                  {role.title}
                                </p>
                                <p className="text-[11px] text-slate-500 font-sarabun truncate mt-0.5">
                                  {role.subtitle}
                                </p>
                              </div>
                              <ChevronRight className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${role.arrowColor}`} />
                            </button>
                          );
                        })}
                      </div>

                      {/* Divider */}
                      <div className="my-2.5 border-t border-slate-200/80" />

                      {/* Group 2: Super Admin */}
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentPath('/login?role=super_admin');
                          setIsLoginDropdownOpen(false);
                        }}
                        className="w-full rounded-2xl border p-2.5 flex items-center gap-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm cursor-pointer group bg-amber-50/60 hover:bg-amber-50 border-amber-200/80 hover:border-amber-300"
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-[13px] font-extrabold text-slate-800 font-prompt leading-tight group-hover:text-amber-700 transition-colors">
                            Super Admin
                          </p>
                          <p className="text-[11px] text-slate-500 font-sarabun truncate mt-0.5">
                            ผู้ดูแลระบบสูงสุดและตั้งค่าระบบทั้งหมด
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 shrink-0 text-amber-400 group-hover:text-amber-600 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile Menu Hamburger Toggle for Left Sidebar */}
              <button
                onClick={toggleSidebar}
                className="lg:hidden p-2 rounded-xl bg-white/15 text-white hover:bg-white/25 border border-white/25 shrink-0 cursor-pointer backdrop-blur-xs ml-1"
                aria-label="Toggle menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>

          </div>
        </div>
      </div>
    </header>
    <AccountGmailModal
      isOpen={isAccountModalOpen}
      onClose={() => setIsAccountModalOpen(false)}
    />
    </>
  );
};

export default Navbar;
