import React, { useMemo, useState } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth, getDefaultLanding } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Building2,
  Trophy,
  Lock,
  ArrowRight,
  Calendar,
  ShieldCheck,
  Sparkles,
  Megaphone,
  Pin,
  Plus,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  Info,
  Star,
  Flame,
  FileText,
  LogIn,
  Eye,
  Clock,
  MapPin,
  Users,
  School,
} from 'lucide-react';
import { PastelCardWave } from '../utils/topicIcons';
import { NEWS_CATEGORIES, getEffectiveAnnouncements } from '../utils/announcements';
import { getNetworkScheduleStatus } from '../utils/scheduleUtils';
import CompetitionRulesSection from './CompetitionRulesSection';
import silapaEmblem from '../assets/silapa74-emblem.png';
import mascotBoy from '../assets/home/mascot-boy.png';
import mascotGirl from '../assets/home/mascot-girl.png';
import trophyFlowers from '../assets/home/trophy-flowers.png';
import iconMegaphone from '../assets/home/icon-megaphone.png';
import iconCalendar from '../assets/home/icon-calendar.png';
import iconChecklist from '../assets/home/icon-checklist.png';

const WHITE_HALO_SHADOW = [
  '-1px -1px 0 #fff', '0 -1px 0 #fff', '1px -1px 0 #fff',
  '-1px 0 0 #fff', '1px 0 0 #fff',
  '-1px 1px 0 #fff', '0 1px 0 #fff', '1px 1px 0 #fff',
  '-2px 0 0 #fff', '2px 0 0 #fff', '0 -2px 0 #fff', '0 2px 0 #fff',
  '-2px -2px 0 #fff', '2px -2px 0 #fff', '-2px 2px 0 #fff', '2px 2px 0 #fff',
  '0 4px 16px rgba(2, 132, 199, 0.28)',
].join(', ');

const getNewsCornerArt = (category) => {
  if (category === 'urgent') return iconMegaphone;
  if (category === 'schedule') return iconCalendar;
  return iconChecklist;
};

const EMPTY_NEWS_FORM = {
  title: '',
  category: 'general',
  date: '',
  summary: '',
  content: '',
  linkUrl: '',
  pinned: false,
};

const StageGateway = ({ setCurrentPath, onEnterStage }) => {
  const {
    settings,
    systemLocks,
    enabledCompetitions,
    updateSettings,
    networkGroups,
    schools,
    networkSchedules,
    networkRegistrations,
  } = useCompetition();
  const { user, roleMeta, canRegisterSchool, isScorer } = useAuth();
  const { addToast, confirmDialog } = useToast();

  const isDistrictOpen = Boolean(systemLocks?.districtCompetitionOpen);
  const isNetworkActive = !isDistrictOpen;
  const isDistrictActive = isDistrictOpen;
  const isPrivilegedAdmin = (roleMeta?.tier ?? 0) >= 3;
  const isNetworkAdminOrHigher = (roleMeta?.tier ?? 0) >= 2;

  const handleNetworkCardClick = (netName) => {
    if (isNetworkAdminOrHigher) {
      setCurrentPath(`/network?network=${encodeURIComponent(netName)}`);
    } else if (canRegisterSchool) {
      setCurrentPath(user?.network === netName ? '/school-dashboard' : '/participants');
    } else if (isScorer) {
      setCurrentPath('/my-tasks');
    } else {
      setCurrentPath('/participants');
    }
  };

  const networkDate = settings?.networkDate || '๑ – ๑๐ พฤศจิกายน ๒๕๖๙';
  const districtDate = settings?.districtDate || '๑๔ – ๑๗ พฤศจิกายน ๒๕๖๙';

  const groupCount = useMemo(
    () => new Set((enabledCompetitions || []).map((c) => c.group)).size || 21,
    [enabledCompetitions]
  );
  const compCount = enabledCompetitions?.length || 209;

  const announcements = useMemo(
    () => getEffectiveAnnouncements(settings, compCount, groupCount),
    [settings, compCount, groupCount]
  );

  const [activeNewsCategory, setActiveNewsCategory] = useState('all');
  const [activeNetworkFilter, setActiveNetworkFilter] = useState('all');
  const [showAllNetworkCards, setShowAllNetworkCards] = useState(false);

  const networkCardsData = useMemo(() => {
    const fromSchools = (schools || []).map((s) => s.network).filter(Boolean);
    const names = [...new Set([...(networkGroups || []), ...fromSchools])].sort(
      (a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0)
    );

    const regCountMap = {};
    (networkRegistrations || []).forEach((r) => {
      if (r.status === 'rejected' || !r.network) return;
      regCountMap[r.network] = (regCountMap[r.network] || 0) + 1;
    });

    const schoolCountMap = {};
    (schools || []).forEach((s) => {
      if (!s.network) return;
      schoolCountMap[s.network] = (schoolCountMap[s.network] || 0) + 1;
    });

    const stagePriority = {
      competing: 0,
      registering: 1,
      ready: 2,
      announced: 3,
      preparing: 4,
      transferred: 5,
      inactive: 99,
    };

    return names.map((netName) => {
      const status = getNetworkScheduleStatus(networkSchedules, netName, systemLocks);
      const stageId = status.stageMeta?.id || 'inactive';
      const isActive = Boolean(status.isCompetitionOpen) && stageId !== 'inactive';
      const priority = isActive ? (stagePriority[stageId] ?? 10) : 99;

      return {
        netName,
        numberBadge: parseInt(netName, 10) || '',
        displayName: netName.replace(/^\d+\s*/, '') || netName,
        status,
        stageId,
        isActive,
        priority,
        schoolCount: schoolCountMap[netName] || 0,
        teamCount: regCountMap[netName] || 0,
      };
    });
  }, [networkGroups, schools, networkSchedules, systemLocks, networkRegistrations]);

  const filteredNetworkCards = useMemo(() => {
    const sorted = [...networkCardsData].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (b.teamCount !== a.teamCount) return b.teamCount - a.teamCount;
      return (parseInt(a.netName, 10) || 0) - (parseInt(b.netName, 10) || 0);
    });

    if (activeNetworkFilter === 'active') {
      return sorted.filter((n) => n.isActive);
    }
    if (activeNetworkFilter === 'competing') {
      return sorted.filter((n) => n.isActive && n.stageId === 'competing');
    }
    if (activeNetworkFilter === 'inactive') {
      return sorted.filter((n) => !n.isActive);
    }
    return sorted;
  }, [networkCardsData, activeNetworkFilter]);

  const visibleNetworkCards = showAllNetworkCards
    ? filteredNetworkCards
    : filteredNetworkCards.slice(0, 8);

  const activeNetworksCount = useMemo(
    () => networkCardsData.filter((n) => n.isActive).length,
    [networkCardsData]
  );
  const [selectedNews, setSelectedNews] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [formState, setFormState] = useState(EMPTY_NEWS_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const filteredAnnouncements = useMemo(() => {
    if (activeNewsCategory === 'all') return announcements;
    return announcements.filter((item) => item.category === activeNewsCategory);
  }, [announcements, activeNewsCategory]);

  const openAddForm = () => {
    setEditingNewsId(null);
    setFormState({
      ...EMPTY_NEWS_FORM,
      date: new Date().toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    });
    setIsFormOpen(true);
  };

  const openEditForm = (item) => {
    setEditingNewsId(item.id);
    setFormState({
      title: item.title || '',
      category: item.category || 'general',
      date: item.date || '',
      summary: item.summary || '',
      content: item.content || '',
      linkUrl: item.linkUrl || '',
      pinned: Boolean(item.pinned),
    });
    setIsFormOpen(true);
  };

  const handleSaveNews = async (e) => {
    e.preventDefault();
    if (!formState.title.trim()) {
      addToast('กรุณาระบุหัวข้อข่าวประชาสัมพันธ์', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const baseList =
        Array.isArray(settings?.announcements) && settings.announcements.length > 0
          ? [...settings.announcements]
          : [...announcements];

      const nowIso = new Date().toISOString();
      const summaryVal =
        formState.summary.trim() ||
        (formState.content.trim()
          ? formState.content.trim().slice(0, 140)
          : formState.title.trim());

      let nextList;
      if (editingNewsId) {
        nextList = baseList.map((item) =>
          item.id === editingNewsId
            ? {
                ...item,
                title: formState.title.trim(),
                category: formState.category || 'general',
                date: formState.date.trim() || 'ล่าสุด',
                summary: summaryVal,
                content: formState.content.trim() || summaryVal,
                linkUrl: formState.linkUrl.trim(),
                pinned: Boolean(formState.pinned),
                updatedAt: nowIso,
              }
            : item
        );
      } else {
        const newItem = {
          id: `news-${Date.now()}`,
          title: formState.title.trim(),
          category: formState.category || 'general',
          date: formState.date.trim() || 'ล่าสุด',
          summary: summaryVal,
          content: formState.content.trim() || summaryVal,
          linkUrl: formState.linkUrl.trim(),
          pinned: Boolean(formState.pinned),
          createdAt: nowIso,
        };
        nextList = [newItem, ...baseList];
      }

      await updateSettings({ announcements: nextList });
      addToast(
        editingNewsId ? 'อัปเดตข่าวประชาสัมพันธ์เรียบร้อยแล้ว' : 'เพิ่มข่าวประชาสัมพันธ์เรียบร้อยแล้ว',
        'success'
      );
      setIsFormOpen(false);
      setEditingNewsId(null);
    } catch (err) {
      console.error('Failed to save announcement:', err);
      addToast('เกิดข้อผิดพลาดในการบันทึกข่าวประชาสัมพันธ์', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteNews = async (item) => {
    const ok = await confirmDialog({
      title: 'ลบข่าวประชาสัมพันธ์',
      message: `ต้องการลบข่าวประกาศ "${item.title}" ใช่หรือไม่?`,
      confirmText: 'ลบข่าวประกาศ',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const baseList =
        Array.isArray(settings?.announcements) && settings.announcements.length > 0
          ? [...settings.announcements]
          : [...announcements];
      const nextList = baseList.filter((n) => n.id !== item.id);
      await updateSettings({ announcements: nextList });
      if (selectedNews?.id === item.id) setSelectedNews(null);
      addToast('ลบข่าวประชาสัมพันธ์เรียบร้อยแล้ว', 'success');
    } catch (err) {
      console.error('Failed to delete announcement:', err);
      addToast('เกิดข้อผิดพลาดในการลบข่าวประชาสัมพันธ์', 'error');
    }
  };

  return (
    <div className="relative max-w-6xl mx-auto pt-1 pb-6 sm:pt-2 sm:pb-8 px-1 sm:px-2 space-y-6 font-trirong">
      {/* Ambient Radial Glow Behind Header */}
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-[720px] h-[250px] bg-gradient-to-b from-white/55 via-sky-100/35 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Hero Header Showcase matching Thai Anime-Pastel Aesthetic */}
      <div className="relative z-20 text-center space-y-2 max-w-3xl mx-auto px-2">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-4">
          <img
            src={silapaEmblem}
            alt="งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔"
            className="h-16 sm:h-[76px] w-auto object-contain drop-shadow-[0_6px_14px_rgba(15,23,42,0.2)] shrink-0"
          />

          <div className="text-center sm:text-left">
            <h1 className="grid place-items-center sm:place-items-start text-[1.4rem] sm:text-[2.1rem] md:text-[2.35rem] font-black font-prompt tracking-tight leading-tight">
              <span
                className="col-start-1 row-start-1 z-0 text-white select-none pointer-events-none block"
                style={{ textShadow: WHITE_HALO_SHADOW }}
                aria-hidden="true"
              >
                งานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
              </span>
              <span className="col-start-1 row-start-1 z-10 block">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-950 via-blue-800 to-blue-700">
                  งานศิลปหัตถกรรมนักเรียน{' '}
                </span>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-600 via-rose-500 to-fuchsia-600">
                  ครั้งที่ ๗๔
                </span>
              </span>
            </h1>
            <p
              className="font-prompt text-xs sm:text-[15px] font-bold text-blue-950 mt-0.5"
              style={{ textShadow: '0 1px 6px rgba(255,255,255,0.95)' }}
            >
              สำนักงานเขตพื้นที่การศึกษาประถมศึกษายโสธร เขต 1
            </p>
          </div>
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-sky-200/90 text-slate-800 text-xs sm:text-[13px] font-bold font-prompt shadow-[0_6px_20px_-8px_rgba(14,165,233,0.4)]">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />
            <span>เลือกระดับการแข่งขันที่เปิดดำเนินการเพื่อเข้าสู่ระบบ</span>
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          </span>

          {isPrivilegedAdmin && (
            <button
              type="button"
              onClick={() => setCurrentPath('/district')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-blue-50 backdrop-blur-md border border-blue-200/90 text-blue-700 text-xs font-bold font-prompt shadow-xs transition-all cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>ตั้งค่าเปิด–ปิดระดับเขตพื้นที่ →</span>
            </button>
          )}
        </div>
      </div>

      {/* Stage Selection Row with Perched Mascots */}
      <div className="relative pt-1 xl:pt-6">
        {/* Left Mascot: Cheerful schoolboy with trophy */}
        <img
          src={mascotBoy}
          alt=""
          aria-hidden="true"
          className="hidden xl:block absolute -top-24 -left-8 2xl:-left-10 w-36 2xl:w-44 h-auto z-20 pointer-events-none select-none drop-shadow-[0_12px_18px_rgba(15,23,42,0.18)]"
        />

        {/* Right Mascot: Cheerful schoolgirl with gold medal */}
        <img
          src={mascotGirl}
          alt=""
          aria-hidden="true"
          className="hidden xl:block absolute -top-24 -right-8 2xl:-right-10 w-36 2xl:w-44 h-auto z-20 pointer-events-none select-none drop-shadow-[0_12px_18px_rgba(15,23,42,0.18)]"
        />

        {/* Two Stage Cards */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 w-full items-stretch">
          {/* Card 1: การแข่งขันระดับศูนย์เครือข่าย */}
          <div
            className={
              isNetworkActive
                ? 'group relative overflow-hidden text-left rounded-[2rem] p-5 sm:p-6 flex flex-col justify-between gap-3.5 bg-gradient-to-b from-white/96 via-white/95 to-emerald-50/90 backdrop-blur-xl border-2 border-emerald-400/90 ring-4 ring-emerald-200/45 shadow-[0_20px_48px_-14px_rgba(16,185,129,0.3)] hover:-translate-y-1 hover:shadow-[0_26px_55px_-14px_rgba(16,185,129,0.38)] transition-all duration-300'
                : 'relative overflow-hidden text-left rounded-[2rem] p-5 sm:p-6 flex flex-col justify-between gap-3.5 bg-gradient-to-b from-white/92 via-white/90 to-sky-50/80 backdrop-blur-md border-2 border-slate-200/90 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.1)] opacity-85'
            }
          >
            {isNetworkActive && (
              <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-emerald-300/25 blur-3xl pointer-events-none" />
            )}
            {isNetworkActive && (
              <PastelCardWave color="#A7F3D0" opacity={0.65} heightClass="h-12" variant={0} />
            )}

            {/* Top Row: Icon + Title + Status Pill */}
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-start gap-3 xl:pl-12">
                <div
                  className={
                    isNetworkActive
                      ? 'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 text-white ring-3 ring-emerald-100/90 shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform'
                      : 'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-slate-200/90 text-slate-400 ring-3 ring-slate-100 flex items-center justify-center shrink-0'
                  }
                >
                  <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`inline-block text-[11px] font-bold font-prompt ${
                        isNetworkActive ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      ระยะที่ 1 • รอบคัดเลือก
                    </span>

                    {isNetworkActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold font-prompt shrink-0 shadow-2xs">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <span>กำลังเปิดดำเนินการ</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-300/80 text-slate-600 text-[11px] font-bold font-prompt shrink-0">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>ปิดดำเนินการแล้ว</span>
                      </span>
                    )}
                  </div>

                  <h2
                    className={`text-base sm:text-lg lg:text-xl font-extrabold font-prompt leading-snug ${
                      isNetworkActive
                        ? 'text-slate-900'
                        : 'text-slate-600'
                    }`}
                  >
                    การแข่งขันระดับศูนย์เครือข่าย
                  </h2>
                </div>
              </div>

              <p className="text-xs sm:text-[13px] text-slate-600 font-sarabun leading-relaxed">
                โรงเรียนส่งรายชื่อลงทะเบียนในศูนย์เครือข่ายของตนเอง เพื่อคัดเลือกตัวแทนชนะเลิศอันดับ 1
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold font-prompt ${
                    isNetworkActive
                      ? 'bg-emerald-50/95 text-emerald-800 border border-emerald-200/80'
                      : 'bg-slate-100 text-slate-500 border border-slate-200/80'
                  }`}
                >
                  <Calendar className="w-3 h-3 shrink-0" />
                  <span>กำหนดการ: {networkDate}</span>
                </span>

                {!isNetworkActive && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-sarabun">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span>เสร็จสิ้นรอบเครือข่ายแล้ว</span>
                  </span>
                )}
              </div>
            </div>

            {/* Hybrid Bottom CTA (Primary Login/Workspace + Secondary Public Portal) */}
            <div className="relative z-10 pt-1 space-y-2">
              {isNetworkActive ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPath(user ? getDefaultLanding(user) : '/login')
                    }
                    className="w-full px-4 sm:px-5 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 via-green-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-prompt font-bold text-xs sm:text-sm flex items-center justify-between gap-2 text-left shadow-lg shadow-emerald-500/25 transition-all cursor-pointer group/btn"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      {user ? (
                        <Trophy className="w-4 h-4 text-yellow-200 shrink-0" />
                      ) : (
                        <LogIn className="w-4 h-4 text-emerald-100 shrink-0" />
                      )}
                      <span className="leading-snug">
                        {user
                          ? `เข้าสู่พื้นที่ทำงานของฉัน (${roleMeta?.labelShort || 'แดชบอร์ด'})`
                          : 'เข้าสู่ระบบสำหรับโรงเรียน / เจ้าหน้าที่'}
                      </span>
                    </span>
                    <span className="w-7 h-7 rounded-full bg-white text-emerald-600 flex items-center justify-center shrink-0 shadow-xs group-hover/btn:translate-x-1 transition-transform">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterStage('network')}
                    className="w-full px-4 py-2 rounded-full bg-white/90 hover:bg-emerald-50 border border-emerald-200/90 text-emerald-800 font-prompt font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {user
                        ? 'ดูรายการแข่ง & หมวดหมู่ทั้งหมด'
                        : 'ดูรายการแข่ง & ข้อมูลสาธารณะ (ไม่ต้องล็อกอิน)'}
                    </span>
                  </button>
                </>
              ) : (
                <div className="px-5 py-2.5 rounded-full bg-slate-200/85 text-slate-500 font-prompt font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>ปิดการเข้าถึงระดับศูนย์เครือข่าย</span>
                </div>
              )}
            </div>
          </div>

          {/* Card 2: การแข่งขันระดับเขตพื้นที่การศึกษา */}
          <div
            className={
              isDistrictActive
                ? 'group relative overflow-hidden text-left rounded-[2rem] p-5 sm:p-6 flex flex-col justify-between gap-3.5 bg-gradient-to-b from-white/96 via-white/95 to-sky-50/90 backdrop-blur-xl border-2 border-blue-400/90 ring-4 ring-blue-200/45 shadow-[0_20px_48px_-14px_rgba(37,99,235,0.28)] hover:-translate-y-1 hover:shadow-[0_26px_55px_-14px_rgba(37,99,235,0.36)] transition-all duration-300'
                : 'relative overflow-hidden text-left rounded-[2rem] p-5 sm:p-6 flex flex-col justify-between gap-3.5 bg-gradient-to-b from-white/92 via-white/90 to-sky-50/85 backdrop-blur-md border-2 border-sky-200/90 shadow-[0_16px_40px_-16px_rgba(56,189,248,0.22)]'
            }
          >
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-sky-200/30 blur-3xl pointer-events-none" />
            <PastelCardWave
              color={isDistrictActive ? '#BFDBFE' : '#E0F2FE'}
              opacity={0.75}
              heightClass="h-12"
              variant={1}
            />

            {/* Decorative 3D Trophy + Lotus Flowers anchored on bottom-right */}
            <img
              src={trophyFlowers}
              alt=""
              aria-hidden="true"
              className={`hidden lg:block absolute bottom-12 right-2 w-20 xl:w-24 h-auto z-10 pointer-events-none select-none drop-shadow-md transition-opacity ${
                isDistrictActive ? 'opacity-95' : 'opacity-90'
              }`}
            />

            {/* Top Row: Icon + Title + Status Pill */}
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-start gap-3 xl:pr-12">
                <div
                  className={
                    isDistrictActive
                      ? 'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 text-white ring-3 ring-blue-100/90 shadow-md shadow-blue-600/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform'
                      : 'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-slate-200 to-sky-100 text-slate-600 ring-3 ring-sky-100 flex items-center justify-center shrink-0'
                  }
                >
                  <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`inline-block text-[11px] font-bold font-prompt ${
                        isDistrictActive ? 'text-blue-700' : 'text-sky-700'
                      }`}
                    >
                      ระยะที่ 2 • รอบตัวแทนเขตฯ
                    </span>

                    {isDistrictActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold font-prompt shrink-0 shadow-2xs">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                        </span>
                        <span>กำลังเปิดดำเนินการ</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/90 text-amber-800 text-[11px] font-bold font-prompt shrink-0 shadow-2xs">
                        <Lock className="w-3 h-3 shrink-0 text-amber-600" />
                        <span>ยังไม่เปิดดำเนินการ</span>
                      </span>
                    )}
                  </div>

                  <h2
                    className={`text-base sm:text-lg lg:text-xl font-extrabold font-prompt leading-snug ${
                      isDistrictActive
                        ? 'text-slate-900'
                        : 'text-blue-950/85'
                    }`}
                  >
                    การแข่งขันระดับเขตพื้นที่การศึกษา
                  </h2>
                </div>
              </div>

              <p className="text-xs sm:text-[13px] text-slate-600 font-sarabun leading-relaxed lg:pr-20 xl:pr-24">
                สำหรับตัวแทนชนะเลิศจากศูนย์เครือข่าย และรายการที่เขตพื้นที่เปิดรับสมัครตรง
              </p>

              <div className="flex flex-wrap items-center gap-2 lg:pr-20 xl:pr-24">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold font-prompt ${
                    isDistrictActive
                      ? 'bg-blue-50/95 text-blue-800 border border-blue-200/80'
                      : 'bg-sky-50 text-sky-800 border border-sky-200/80'
                  }`}
                >
                  <Calendar className="w-3 h-3 shrink-0" />
                  <span>กำหนดการ: {districtDate}</span>
                </span>

                {!isDistrictActive && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-sarabun">
                    <Info className="w-3.5 h-3.5 shrink-0 text-sky-500" />
                    <span>รอเสร็จสิ้นระดับศูนย์เครือข่าย</span>
                  </span>
                )}
              </div>
            </div>

            {/* Hybrid Bottom CTA */}
            <div className="relative z-10 pt-1 space-y-2">
              {isDistrictActive ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPath(user ? getDefaultLanding(user) : '/login')
                    }
                    className="w-full px-4 sm:px-5 py-2.5 rounded-full bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-prompt font-bold text-xs sm:text-sm flex items-center justify-between gap-2 text-left shadow-lg shadow-blue-600/25 transition-all cursor-pointer group/btn"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      {user ? (
                        <Trophy className="w-4 h-4 text-yellow-200 shrink-0" />
                      ) : (
                        <LogIn className="w-4 h-4 text-blue-100 shrink-0" />
                      )}
                      <span className="leading-snug">
                        {user
                          ? `เข้าสู่พื้นที่ทำงานของฉัน (${roleMeta?.labelShort || 'แดชบอร์ด'})`
                          : 'เข้าสู่ระบบสำหรับโรงเรียน / เจ้าหน้าที่'}
                      </span>
                    </span>
                    <span className="w-7 h-7 rounded-full bg-white text-blue-600 flex items-center justify-center shrink-0 shadow-xs group-hover/btn:translate-x-1 transition-transform">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterStage('district')}
                    className="w-full px-4 py-2 rounded-full bg-white/90 hover:bg-blue-50 border border-blue-200/90 text-blue-800 font-prompt font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {user
                        ? 'ดูรายการแข่ง & หมวดหมู่ทั้งหมด'
                        : 'ดูรายการแข่ง & ข้อมูลสาธารณะ (ไม่ต้องล็อกอิน)'}
                    </span>
                  </button>
                </>
              ) : (
                <div className="px-5 py-2.5 rounded-full bg-slate-200/75 border border-slate-200/90 text-slate-500 font-prompt font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>ยังไม่เปิดให้เข้าใช้งาน</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* ข่าวประชาสัมพันธ์ (PUBLIC RELATIONS & ANNOUNCEMENTS)        */}
      {/* ========================================================= */}
      <section className="rounded-[2rem] bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_22px_55px_-20px_rgba(14,165,233,0.24)] p-5 sm:p-6 space-y-4">
        {/* Section Header + Category Filters + Admin Add Button */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-1">
          <div className="flex items-center gap-3">
            <img
              src={iconMegaphone}
              alt=""
              aria-hidden="true"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain -ml-1 shrink-0 drop-shadow-sm select-none pointer-events-none"
            />
            <div>
              <div className="inline-block px-2.5 py-0.5 -ml-2 rounded-full bg-gradient-to-r from-pink-100/90 via-rose-100/70 to-transparent">
                <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-pink-600">
                  ข่าวประชาสัมพันธ์
                </h2>
              </div>
              <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                ประกาศสำคัญ กำหนดการ และข่าวสารงานศิลปหัตถกรรมนักเรียน ครั้งที่ ๗๔
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {[
              { id: 'all', label: 'ทั้งหมด', icon: Star, iconColor: 'text-amber-400 fill-amber-400' },
              { id: 'urgent', label: 'ประกาศด่วน', icon: Flame, iconColor: 'text-rose-500' },
              { id: 'schedule', label: 'กำหนดการ', icon: Calendar, iconColor: 'text-sky-600' },
              { id: 'rules', label: 'ระเบียบการ', icon: FileText, iconColor: 'text-emerald-600' },
            ].map((tab) => {
              const active = activeNewsCategory === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveNewsCategory(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-sm shadow-blue-500/25 border border-blue-500'
                      : 'bg-sky-50/80 text-slate-700 border border-sky-100 hover:bg-sky-100/80 hover:text-blue-700'
                  }`}
                >
                  <TabIcon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white fill-white/25' : tab.iconColor}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            {isPrivilegedAdmin && (
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white text-xs font-bold font-prompt shadow-sm shadow-rose-500/20 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มข่าวประกาศ</span>
              </button>
            )}
          </div>
        </div>

        {/* Announcements Grid */}
        {filteredAnnouncements.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500 font-sarabun">
            ยังไม่มีข่าวประชาสัมพันธ์ในหมวดหมู่นี้
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredAnnouncements.map((item) => {
              const cat = NEWS_CATEGORIES[item.category] || NEWS_CATEGORIES.general;
              const cornerArt = getNewsCornerArt(item.category);
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedNews(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedNews(item);
                    }
                  }}
                  className="group relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-white via-white to-sky-50/70 border border-sky-100/90 hover:border-sky-300 hover:shadow-lg hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-3 cursor-pointer"
                >
                  {/* Decorative 3D corner illustration matching category */}
                  <img
                    src={cornerArt}
                    alt=""
                    aria-hidden="true"
                    className="absolute bottom-2 right-2 w-14 h-14 sm:w-16 sm:h-16 object-contain pointer-events-none select-none opacity-95 group-hover:scale-105 transition-transform drop-shadow-xs"
                  />

                  <div className="relative z-10 space-y-2">
                    {/* Top meta row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold font-prompt ${cat.badge}`}
                        >
                          {cat.label}
                        </span>
                        {item.pinned && (
                          <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-bold font-prompt">
                            <Pin className="w-2.5 h-2.5" />
                            สำคัญ
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] text-slate-400 font-sarabun">
                          {item.date || 'ล่าสุด'}
                        </span>
                        {isPrivilegedAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditForm(item);
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                              title="แก้ไขข่าว"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteNews(item);
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="ลบข่าว"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <h3 className="text-sm sm:text-[15px] font-bold font-prompt text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2 leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-xs font-sarabun text-slate-600 line-clamp-2 leading-relaxed pr-14">
                      {item.summary}
                    </p>
                  </div>

                  <div className="relative z-10 pt-1.5 border-t border-sky-100/80 flex items-center justify-between text-xs font-bold font-prompt text-blue-600 pr-14">
                    <span className="inline-flex items-center gap-1 group-hover:underline">
                      อ่านรายละเอียด
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                    {item.linkUrl && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <ExternalLink className="w-3 h-3" />
                        ลิงก์แนบ
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* เครือข่ายที่กำลังเปิดการแข่งขัน (ACTIVE COMPETING NETWORKS)  */}
      {/* ========================================================= */}
      <section className="rounded-[2rem] bg-white/95 backdrop-blur-xl border-2 border-white shadow-[0_22px_55px_-20px_rgba(14,165,233,0.24)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-1">
          <div className="flex items-center gap-3">
            <img
              src={iconCalendar}
              alt=""
              aria-hidden="true"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain -ml-1 shrink-0 drop-shadow-sm select-none pointer-events-none"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-block px-2.5 py-0.5 -ml-2 rounded-full bg-gradient-to-r from-emerald-100/90 via-teal-100/70 to-transparent">
                  <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-emerald-700">
                    เครือข่ายที่กำลังเปิดการแข่งขัน
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold font-prompt">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{activeNetworksCount} / {networkCardsData.length || 18} เครือข่าย</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 font-sarabun mt-0.5">
                กำหนดการแข่งขัน วัน เวลา และสนามแข่งขันของแต่ละกลุ่มเครือข่าย (เรียงตามเครือข่ายที่กำลังดำเนินการ)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {[
              { id: 'all', label: `ทั้งหมด (${networkCardsData.length})` },
              { id: 'active', label: `เปิดแข่งขัน (${activeNetworksCount})` },
              { id: 'competing', label: 'กำลังแข่งขัน' },
              { id: 'inactive', label: `ยังไม่เปิด (${Math.max(0, networkCardsData.length - activeNetworksCount)})` },
            ].map((tab) => {
              const active = activeNetworkFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveNetworkFilter(tab.id);
                    setShowAllNetworkCards(false);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25 border border-emerald-500'
                      : 'bg-sky-50/80 text-slate-700 border border-sky-100 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {visibleNetworkCards.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500 font-sarabun space-y-2">
            <p>ยังไม่มีกลุ่มเครือข่ายในสถานะที่เลือก (แอดมินเครือข่ายแต่ละกลุ่มสามารถเปิดการแข่งขันและกำหนดวันได้ที่ศูนย์จัดการเครือข่าย)</p>
            {activeNetworkFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveNetworkFilter('all')}
                className="px-4 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold font-prompt text-emerald-700 hover:bg-emerald-50 cursor-pointer"
              >
                ดูกลุ่มเครือข่ายทั้งหมด ({networkCardsData.length})
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
              {visibleNetworkCards.map((card) => {
                const { netName, numberBadge, displayName, status, stageId, isActive, schoolCount, teamCount } = card;
                const dateDisplay = status.competitionDateText || 'รอเครือข่ายกำหนดวัน';
                const timeDisplay = status.competitionTimeText || (isActive ? '๐๘.๓๐ – ๑๖.๓๐ น.' : '-');
                const venueDisplay = status.venueName || (isActive ? 'สนามแข่งประจำเครือข่าย' : '-');

                return (
                  <div
                    key={netName}
                    onClick={() => isActive && handleNetworkCardClick(netName)}
                    role={isActive ? 'button' : undefined}
                    tabIndex={isActive ? 0 : undefined}
                    aria-disabled={!isActive}
                    onKeyDown={(e) => {
                      if (!isActive) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNetworkCardClick(netName);
                      }
                    }}
                    className={
                      isActive
                        ? 'group relative overflow-hidden rounded-2xl p-3.5 bg-white border border-emerald-200/80 shadow-[0_6px_20px_-10px_rgba(16,185,129,0.25)] hover:border-emerald-300 hover:shadow-[0_14px_30px_-12px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-2.5 cursor-pointer'
                        : 'relative overflow-hidden rounded-2xl p-3.5 bg-slate-50/80 border border-slate-200/80 opacity-65 transition-all flex flex-col justify-between gap-2.5 cursor-not-allowed select-none'
                    }
                  >
                    {/* Premium thin top accent strip */}
                    <div
                      className={`absolute inset-x-0 top-0 h-1 ${
                        isActive
                          ? 'bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400'
                          : 'bg-slate-200'
                      }`}
                    />

                    <div className="space-y-2 pt-0.5">
                      {/* Card Top: Compact Number Badge + Title + Status Pill */}
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl font-extrabold font-prompt text-xs flex items-center justify-center shrink-0 transition-transform ${
                              isActive
                                ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs shadow-emerald-500/25 group-hover:scale-105'
                                : 'bg-slate-200/90 text-slate-500'
                            }`}
                          >
                            {numberBadge || <Building2 className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <span
                              className={`block text-[10px] font-bold font-prompt leading-tight ${
                                isActive ? 'text-emerald-600' : 'text-slate-400'
                              }`}
                            >
                              เครือข่ายที่ {numberBadge || '-'}
                            </span>
                            <h3
                              className={`text-[13px] font-extrabold font-prompt truncate leading-snug ${
                                isActive
                                  ? 'text-slate-900 group-hover:text-emerald-700 transition-colors'
                                  : 'text-slate-500'
                              }`}
                            >
                              {displayName}
                            </h3>
                          </div>
                        </div>

                        {isActive ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold font-prompt border shrink-0 ${status.stageMeta.badgeClass}`}
                          >
                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                              {(stageId === 'competing' || stageId === 'registering') && (
                                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${status.stageMeta.dotClass}`} />
                              )}
                              <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${status.stageMeta.dotClass}`} />
                            </span>
                            <span>{status.stageMeta.label}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold font-prompt border bg-slate-100 text-slate-400 border-slate-200 shrink-0">
                            <Lock className="w-2.5 h-2.5 shrink-0" />
                            <span>ยังไม่เปิด</span>
                          </span>
                        )}
                      </div>

                      {/* Compact Single-Line Date / Time / Venue Details */}
                      <div
                        className={`rounded-xl px-2.5 py-2 space-y-1 text-[11px] font-sarabun border ${
                          isActive
                            ? 'bg-emerald-50/40 border-emerald-100/80 text-slate-700'
                            : 'bg-white/60 border-slate-200/60 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Calendar className={`w-3 h-3 shrink-0 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <span className="truncate font-semibold">{dateDisplay}</span>
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Clock className={`w-3 h-3 shrink-0 ${isActive ? 'text-sky-600' : 'text-slate-400'}`} />
                          <span className="truncate">{timeDisplay}</span>
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <MapPin className={`w-3 h-3 shrink-0 ${isActive ? 'text-rose-500' : 'text-slate-400'}`} />
                          <span className="truncate">{venueDisplay}</span>
                        </div>
                      </div>

                      {isActive && status.networkAnnouncement && (
                        <div className="px-2.5 py-1 rounded-lg bg-amber-50/90 border border-amber-200/70 text-[10.5px] font-sarabun text-amber-900 flex items-center gap-1.5">
                          <Megaphone className="w-3 h-3 text-amber-600 shrink-0" />
                          <span className="truncate">{status.networkAnnouncement}</span>
                        </div>
                      )}
                    </div>

                    {/* Compact Footer */}
                    <div className={`pt-2 border-t flex items-center justify-between text-[11px] ${isActive ? 'border-slate-100' : 'border-slate-200/70'}`}>
                      <div className={`flex items-center gap-2 font-sarabun ${isActive ? 'text-slate-500' : 'text-slate-400'}`}>
                        <span className="inline-flex items-center gap-1">
                          <School className={`w-3 h-3 ${isActive ? 'text-blue-500' : 'text-slate-400'}`} />
                          <span>{schoolCount} รร.</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className={`w-3 h-3 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <span>{teamCount} ทีม</span>
                        </span>
                      </div>

                      {isActive ? (
                        <span className="inline-flex items-center gap-0.5 font-bold font-prompt text-emerald-700 group-hover:underline">
                          <span>เข้าศูนย์</span>
                          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                      ) : (
                        <span className="font-semibold font-prompt text-slate-400 text-[10.5px]">
                          รอเปิดระบบ
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredNetworkCards.length > 8 && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllNetworkCards((prev) => !prev)}
                  className="px-5 py-1.5 rounded-full bg-sky-50 hover:bg-emerald-50 border border-sky-200 hover:border-emerald-300 text-xs font-bold font-prompt text-slate-700 hover:text-emerald-800 transition-colors cursor-pointer"
                >
                  {showAllNetworkCards
                    ? 'ย่อรายการเครือข่าย'
                    : `แสดงเครือข่ายทั้งหมด (${filteredNetworkCards.length} เครือข่าย)`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* ========================================================= */}
      {/* เกณฑ์การแข่งขันแยกตามหมวดหมู่ (COMPETITION RULES BY GROUP)  */}
      {/* ========================================================= */}
      <CompetitionRulesSection />

      {/* ========================================================= */}
      {/* MODAL: รายละเอียดข่าวประชาสัมพันธ์                        */}
      {/* ========================================================= */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs overflow-y-auto"
          onClick={() => setSelectedNews(null)}
        >
          <div
            className="bg-white rounded-4xl p-6 sm:p-7 max-w-xl w-full my-auto max-h-[90dvh] overflow-y-auto shadow-2xl border border-sky-100 space-y-4 font-trirong"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold font-prompt ${
                      (NEWS_CATEGORIES[selectedNews.category] || NEWS_CATEGORIES.general).badge
                    }`}
                  >
                    {(NEWS_CATEGORIES[selectedNews.category] || NEWS_CATEGORIES.general).label}
                  </span>
                  {selectedNews.pinned && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold font-prompt">
                      <Pin className="w-3 h-3" />
                      ปักหมุด
                    </span>
                  )}
                  <span className="text-xs text-slate-400 font-sarabun">
                    {selectedNews.date || 'ล่าสุด'}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold font-prompt text-slate-900 leading-snug">
                  {selectedNews.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto pr-1 text-sm text-slate-700 font-sarabun leading-relaxed whitespace-pre-line">
              {selectedNews.content || selectedNews.summary}
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
              {selectedNews.linkUrl && (
                <a
                  href={selectedNews.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs sm:text-sm font-bold font-prompt transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>เปิดลิงก์เอกสาร/ข่าวเพิ่มเติม</span>
                </a>
              )}

              {selectedNews.actionPath && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedNews.actionPath;
                    setSelectedNews(null);
                    onEnterStage?.('news');
                    setCurrentPath(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-sm transition-colors cursor-pointer"
                >
                  <span>{selectedNews.actionLabel || 'เปิดดูหน้านี้'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold font-prompt transition-colors cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ADMIN MODAL: เพิ่ม/แก้ไขข่าวประชาสัมพันธ์                */}
      {/* ========================================================= */}
      {isPrivilegedAdmin && isFormOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs overflow-y-auto"
          onClick={() => !isSaving && setIsFormOpen(false)}
        >
          <form
            onSubmit={handleSaveNews}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-4xl p-6 sm:p-7 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto shadow-2xl border border-rose-100 space-y-4 font-trirong"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center">
                  <Megaphone className="w-4.5 h-4.5" />
                </div>
                <h3 className="text-lg font-extrabold font-prompt text-slate-900">
                  {editingNewsId ? 'แก้ไขข่าวประชาสัมพันธ์' : 'เพิ่มข่าวประชาสัมพันธ์'}
                </h3>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1 text-sm font-sarabun">
              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  หัวข้อข่าว *
                </label>
                <input
                  type="text"
                  required
                  value={formState.title}
                  onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="เช่น แจ้งเปลี่ยนแปลงสถานที่แข่งขัน / เปิดรับสมัคร..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    หมวดหมู่
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 focus:border-blue-500 outline-none bg-white"
                  >
                    <option value="urgent">ประกาศด่วน</option>
                    <option value="schedule">กำหนดการ</option>
                    <option value="rules">ระเบียบการ</option>
                    <option value="general">ประชาสัมพันธ์</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                    วันที่แสดง
                  </label>
                  <input
                    type="text"
                    value={formState.date}
                    onChange={(e) => setFormState((prev) => ({ ...prev, date: e.target.value }))}
                    placeholder="เช่น 27 พ.ย. 2569"
                    className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  สรุปสั้นๆ (แสดงบนการ์ด)
                </label>
                <input
                  type="text"
                  value={formState.summary}
                  onChange={(e) => setFormState((prev) => ({ ...prev, summary: e.target.value }))}
                  placeholder="ข้อความย่อ 1–2 บรรทัด"
                  className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  เนื้อหาข่าวฉบับเต็ม
                </label>
                <textarea
                  rows={4}
                  value={formState.content}
                  onChange={(e) => setFormState((prev) => ({ ...prev, content: e.target.value }))}
                  placeholder="รายละเอียดทั้งหมดของประกาศ..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 focus:border-blue-500 outline-none resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-prompt text-slate-700 mb-1">
                  ลิงก์แนบ / เอกสารเพิ่มเติม (ถ้ามี)
                </label>
                <input
                  type="url"
                  value={formState.linkUrl}
                  onChange={(e) => setFormState((prev) => ({ ...prev, linkUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 rounded-2xl border border-slate-200 focus:border-blue-500 outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={formState.pinned}
                  onChange={(e) => setFormState((prev) => ({ ...prev, pinned: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className="text-xs font-bold font-prompt text-slate-700">
                  ปักหมุดไว้ด้านบนสุด
                </span>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold font-prompt cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white text-xs font-bold font-prompt shadow-md disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกข่าวประกาศ'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default StageGateway;
