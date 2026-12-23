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
  Search,
  ArrowUpDown,
  ClipboardCheck,
  Send,
} from 'lucide-react';
import { PastelCardWave } from '../utils/topicIcons';
import { NEWS_CATEGORIES, getEffectiveAnnouncements } from '../utils/announcements';
import {
  buildNetworkDirectoryData,
  filterAndSortNetworkCards,
  buildNetworkHubLinks,
  getNetworkTheme,
  isUserLockedToOwnNetwork,
  canUserAccessNetworkHub,
  getVisibleDirectoryCards,
} from '../utils/networkHubUtils';
import CompetitionRulesSection from './CompetitionRulesSection';
import silapaEmblem from '../assets/silapa74-emblem.webp';
import mascotBoy from '../assets/home/mascot-boy.webp';
import mascotGirl from '../assets/home/mascot-girl.webp';
import trophyFlowers from '../assets/home/trophy-flowers.webp';
import iconMegaphone from '../assets/home/icon-megaphone.webp';
import iconCalendar from '../assets/home/icon-calendar.webp';
import iconChecklist from '../assets/home/icon-checklist.webp';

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
  const userTier = roleMeta?.tier ?? 0;

  const userNetworkName = useMemo(() => {
    if (!user) return '';
    if (user.network) return user.network;
    if (!user.schoolId && !user.schoolName) return '';
    const matched = (schools || []).find(
      (s) =>
        (user.schoolId && s.id === user.schoolId) ||
        (user.schoolName && s.name === user.schoolName)
    );
    return matched?.network || '';
  }, [user, schools]);

  const isNetworkLockedUser = isUserLockedToOwnNetwork({
    user,
    roleTier: userTier,
    userNetworkName,
  });

  const handleNetworkCardClick = (netName) => {
    if (
      !canUserAccessNetworkHub({
        user,
        roleTier: userTier,
        targetNetwork: netName,
        userNetworkName,
      })
    ) {
      addToast(
        `บัญชีของท่านล็อกสิทธิ์เฉพาะกลุ่มเครือข่าย ${userNetworkName} ไม่อนุญาตให้เข้าดูเครือข่ายอื่น`,
        'warning'
      );
      return;
    }
    setCurrentPath(buildNetworkHubLinks(netName).hub);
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
  const [networkSearch, setNetworkSearch] = useState('');
  const [networkSortMode, setNetworkSortMode] = useState('active_first');

  const networkCardsData = useMemo(
    () =>
      buildNetworkDirectoryData({
        networkGroups,
        schools,
        networkSchedules,
        systemLocks,
        networkRegistrations,
      }),
    [networkGroups, schools, networkSchedules, systemLocks, networkRegistrations]
  );

  const visibleDirectoryCards = useMemo(
    () =>
      getVisibleDirectoryCards({
        cards: networkCardsData,
        user,
        roleTier: userTier,
        userNetworkName,
      }),
    [networkCardsData, user, userTier, userNetworkName]
  );

  const ownNetworkCard = useMemo(
    () =>
      userNetworkName
        ? networkCardsData.find((c) => c.netName === userNetworkName) || null
        : null,
    [networkCardsData, userNetworkName]
  );

  const filteredNetworkCards = useMemo(
    () =>
      isNetworkLockedUser
        ? filterAndSortNetworkCards(visibleDirectoryCards, {
            query: '',
            filter: 'all',
            sortMode: 'number',
            userNetwork: userNetworkName,
          })
        : filterAndSortNetworkCards(visibleDirectoryCards, {
            query: networkSearch,
            filter: activeNetworkFilter,
            sortMode: networkSortMode,
            userNetwork: userNetworkName,
          }),
    [
      isNetworkLockedUser,
      visibleDirectoryCards,
      networkSearch,
      activeNetworkFilter,
      networkSortMode,
      userNetworkName,
    ]
  );

  const activeNetworksCount = useMemo(
    () => networkCardsData.filter((n) => n.isActive).length,
    [networkCardsData]
  );
  const competingNetworksCount = useMemo(
    () => networkCardsData.filter((n) => n.isActive && n.stageId === 'competing').length,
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
    <div className="relative w-full pt-1 pb-6 sm:pt-2 sm:pb-8 space-y-6 font-trirong">
      {/* Ambient Radial Glow Behind Header */}
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-[920px] h-[260px] bg-gradient-to-b from-white/55 via-sky-100/35 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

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

      {/* Stage Overview Strip with Perched Mascots */}
      <div className="relative pt-1 xl:pt-4">
        {/* Left Mascot: Cheerful schoolboy with trophy */}
        <img
          src={mascotBoy}
          alt=""
          aria-hidden="true"
          className="hidden xl:block absolute -top-24 -left-4 2xl:-left-6 w-32 2xl:w-40 h-auto z-20 pointer-events-none select-none drop-shadow-[0_12px_18px_rgba(15,23,42,0.18)]"
        />

        {/* Right Mascot: Cheerful schoolgirl with gold medal */}
        <img
          src={mascotGirl}
          alt=""
          aria-hidden="true"
          className="hidden xl:block absolute -top-24 -right-4 2xl:-right-6 w-32 2xl:w-40 h-auto z-20 pointer-events-none select-none drop-shadow-[0_12px_18px_rgba(15,23,42,0.18)]"
        />

        {/* Compact Two-Stage Overview Cards */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 w-full items-stretch">
          {/* Card 1: ระยะที่ 1 ระดับศูนย์เครือข่าย */}
          <div
            className={
              isNetworkActive
                ? 'group relative overflow-hidden text-left rounded-4xl p-4 sm:p-5 flex flex-col justify-between gap-3 bg-white/75 backdrop-blur-xl border-2 border-emerald-400/85 ring-2 ring-emerald-200/40 shadow-[0_16px_40px_-14px_rgba(16,185,129,0.28)] transition-all'
                : 'relative overflow-hidden text-left rounded-4xl p-4 sm:p-5 flex flex-col justify-between gap-3 bg-white/55 backdrop-blur-md border border-white/80 opacity-85'
            }
          >
            {isNetworkActive && (
              <PastelCardWave color="#A7F3D0" opacity={0.45} heightClass="h-10" variant={0} />
            )}
            <div className="relative z-10 flex items-start gap-3 xl:pl-10">
              <div
                className={
                  isNetworkActive
                    ? 'w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25 flex items-center justify-center shrink-0'
                    : 'w-11 h-11 rounded-2xl bg-slate-200/90 text-slate-400 flex items-center justify-center shrink-0'
                }
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className={`text-[11px] font-bold font-prompt ${isNetworkActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                    ระยะที่ 1 • รอบคัดเลือก
                  </span>
                  {isNetworkActive ? (
                    isNetworkLockedUser ? (
                      ownNetworkCard?.isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold font-prompt">
                          <span className="relative flex h-2 w-2 shrink-0">
                            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${ownNetworkCard.status.stageMeta.dotClass}`} />
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${ownNetworkCard.status.stageMeta.dotClass}`} />
                          </span>
                          <span>{ownNetworkCard.status.stageMeta.label}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10.5px] font-bold font-prompt">
                          <Lock className="w-3 h-3" />
                          <span>ยังไม่เปิดดำเนินการ</span>
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold font-prompt">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        <span>เปิดแข่งขัน {activeNetworksCount}/{networkCardsData.length || 18} เครือข่าย</span>
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-500 text-[10.5px] font-bold font-prompt">
                      <Lock className="w-3 h-3" />
                      <span>ปิดรอบเครือข่ายแล้ว</span>
                    </span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900 leading-snug">
                  การแข่งขันระดับศูนย์เครือข่าย
                </h2>
                <p className="text-xs text-slate-600 font-sarabun">
                  {isNetworkLockedUser
                    ? `กำหนดการ: ${ownNetworkCard?.status?.competitionDateText || networkDate} • บัญชีของท่านล็อกสิทธิ์เฉพาะกลุ่มเครือข่าย ${userNetworkName}`
                    : `กำหนดการ: ${networkDate} • เลือกการ์ดกลุ่มเครือข่ายด้านล่างเพื่อเข้าสู่ระบบหรือดูข้อมูล`}
                </p>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2 xl:pl-10">
              {isNetworkLockedUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleNetworkCardClick(userNetworkName)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-prompt font-bold text-xs shadow-sm shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>เข้าศูนย์ข้อมูลเครือข่ายของฉัน</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPath(getDefaultLanding(user))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/90 hover:bg-emerald-50 border border-emerald-200 text-emerald-800 font-prompt font-bold text-xs transition-colors cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>ไปแดชบอร์ด ({roleMeta?.labelShort || 'ของฉัน'})</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('network-cards-directory');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-prompt font-bold text-xs shadow-sm shadow-emerald-500/20 transition-all cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>เลือกกลุ่มเครือข่าย ({networkCardsData.length || 18})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterStage('network')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/90 hover:bg-emerald-50 border border-emerald-200 text-emerald-800 font-prompt font-bold text-xs transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>ภาพรวมทั้งหมด</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Card 2: ระยะที่ 2 ระดับเขตพื้นที่การศึกษา */}
          <div
            className={
              isDistrictActive
                ? 'group relative overflow-hidden text-left rounded-4xl p-4 sm:p-5 flex flex-col justify-between gap-3 bg-white/75 backdrop-blur-xl border-2 border-blue-400/85 ring-2 ring-blue-200/40 shadow-[0_16px_40px_-14px_rgba(37,99,235,0.28)] transition-all'
                : 'relative overflow-hidden text-left rounded-4xl p-4 sm:p-5 flex flex-col justify-between gap-3 bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_12px_30px_-14px_rgba(56,189,248,0.18)]'
            }
          >
            <PastelCardWave
              color={isDistrictActive ? '#BFDBFE' : '#E0F2FE'}
              opacity={0.55}
              heightClass="h-10"
              variant={1}
            />
            <img
              src={trophyFlowers}
              alt=""
              aria-hidden="true"
              className="hidden lg:block absolute bottom-2 right-3 w-16 xl:w-20 h-auto z-10 pointer-events-none select-none drop-shadow-sm opacity-90"
            />
            <div className="relative z-10 flex items-start gap-3 xl:pr-12">
              <div
                className={
                  isDistrictActive
                    ? 'w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-600/25 flex items-center justify-center shrink-0'
                    : 'w-11 h-11 rounded-2xl bg-gradient-to-br from-slate-200 to-sky-100 text-slate-600 flex items-center justify-center shrink-0'
                }
              >
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className={`text-[11px] font-bold font-prompt ${isDistrictActive ? 'text-blue-700' : 'text-sky-700'}`}>
                    ระยะที่ 2 • รอบตัวแทนเขตฯ
                  </span>
                  {isDistrictActive ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10.5px] font-bold font-prompt">
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
                      </span>
                      <span>กำลังเปิดดำเนินการ</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-bold font-prompt">
                      <Lock className="w-3 h-3 text-amber-600" />
                      <span>ยังไม่เปิดดำเนินการ</span>
                    </span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900 leading-snug">
                  การแข่งขันระดับเขตพื้นที่การศึกษา
                </h2>
                <p className="text-xs text-slate-600 font-sarabun lg:pr-16">
                  กำหนดการ: {districtDate} • สำหรับตัวแทนชนะเลิศจากศูนย์เครือข่าย
                </p>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2 lg:pr-16">
              {isDistrictActive ? (
                <>
                  <button
                    type="button"
                    onClick={() => setCurrentPath(user ? getDefaultLanding(user) : '/login')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-prompt font-bold text-xs shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{user ? `แดชบอร์ด (${roleMeta?.labelShort || 'ของฉัน'})` : 'เข้าสู่ระบบระดับเขต'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterStage('district')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/90 hover:bg-blue-50 border border-blue-200 text-blue-800 font-prompt font-bold text-xs transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>ดูข้อมูลระดับเขต</span>
                  </button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-200/75 text-slate-500 font-prompt font-bold text-xs">
                  <Lock className="w-3 h-3" />
                  <span>รอเสร็จสิ้นระดับศูนย์เครือข่าย</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* PRIMARY SPOTLIGHT: กลุ่มเครือข่าย (ล็อกเฉพาะสังกัดเมื่อล็อกอิน) */}
      {/* ========================================================= */}
      <section
        id="network-cards-directory"
        className="rounded-4xl bg-white/65 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_22px_55px_-20px_rgba(14,165,233,0.22)] p-5 sm:p-6 space-y-4 scroll-mt-20"
      >
        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={iconCalendar}
              alt=""
              aria-hidden="true"
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain -ml-1 shrink-0 drop-shadow-sm select-none pointer-events-none"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold font-prompt text-emerald-800">
                  {isNetworkLockedUser
                    ? 'กลุ่มเครือข่ายในสังกัดของท่าน'
                    : `เลือกกลุ่มเครือข่ายของท่าน (${networkCardsData.length || 18} เครือข่าย)`}
                </h2>
                {isNetworkLockedUser ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50/95 border border-amber-300 text-amber-800 text-[11px] font-bold font-prompt">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>ล็อกสิทธิ์เฉพาะเครือข่ายของคุณ</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50/95 border border-emerald-200 text-emerald-700 text-[11px] font-bold font-prompt">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>เปิดแข่งขัน {activeNetworksCount} / {networkCardsData.length || 18}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 font-sarabun mt-0.5">
                {isNetworkLockedUser
                  ? `เพื่อความปลอดภัยของข้อมูล ระบบแสดงเฉพาะกลุ่มเครือข่าย ${userNetworkName} ที่ท่านสังกัดเท่านั้น ไม่อนุญาตให้เข้าดูเครือข่ายอื่น`
                  : 'กดเลือกการ์ดกลุ่มเครือข่ายเพื่อเข้าหน้าศูนย์รวมข้อมูล รายชื่อ ผลแข่ง และล็อกอินเฉพาะเครือข่ายนั้น (กันเข้าผิดกลุ่ม)'}
              </p>
            </div>
          </div>

          {/* Sort Mode Toggle (hidden for network-locked users) */}
          {!isNetworkLockedUser && (
            <div className="flex items-center gap-1.5 self-start lg:self-center shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <button
                type="button"
                onClick={() => setNetworkSortMode('active_first')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold font-prompt border transition-all cursor-pointer ${
                  networkSortMode === 'active_first'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-white/80 text-slate-600 border-slate-200 hover:bg-emerald-50'
                }`}
              >
                เปิดแข่งขึ้นก่อน
              </button>
              <button
                type="button"
                onClick={() => setNetworkSortMode('number')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold font-prompt border transition-all cursor-pointer ${
                  networkSortMode === 'number'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                    : 'bg-white/80 text-slate-600 border-slate-200 hover:bg-blue-50'
                }`}
              >
                เรียง 1–{networkCardsData.length || 18}
              </button>
            </div>
          )}
        </div>

        {/* Logged-in Privileged User Pin Strip (hidden when already in single-card locked layout) */}
        {user && userNetworkName && !isNetworkLockedUser && (
          <div className="rounded-3xl bg-gradient-to-r from-emerald-50/95 via-white/90 to-teal-50/90 border border-emerald-300/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-sarabun text-slate-800">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <School className="w-4 h-4" />
              </div>
              <span>
                บัญชีของท่านสังกัดกลุ่มเครือข่าย{' '}
                <strong className="font-prompt text-emerald-800">{userNetworkName}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleNetworkCardClick(userNetworkName)}
                className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-prompt shadow-2xs transition-colors cursor-pointer"
              >
                เข้าหน้าเครือข่ายของฉัน →
              </button>
              <button
                type="button"
                onClick={() => setCurrentPath(getDefaultLanding(user))}
                className="px-3.5 py-1.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold font-prompt transition-colors cursor-pointer"
              >
                ไปแดชบอร์ด ({roleMeta?.labelShort || 'ของฉัน'})
              </button>
            </div>
          </div>
        )}

        {/* Smart Search & Status Filter Toolbar (hidden for network-locked users) */}
        {!isNetworkLockedUser && (
          <div className="flex flex-col lg:flex-row gap-2.5 lg:items-center justify-between">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={networkSearch}
                onChange={(e) => setNetworkSearch(e.target.value)}
                placeholder="ค้นหาชื่อเครือข่าย เลขเครือข่าย หรือพิมพ์ชื่อโรงเรียนของท่าน..."
                className="w-full pl-10 pr-9 py-2.5 rounded-full bg-white/90 border border-white/90 ring-1 ring-inset ring-slate-200/80 text-xs sm:text-sm font-sarabun text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-xs"
              />
              {networkSearch && (
                <button
                  type="button"
                  onClick={() => setNetworkSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `ทั้งหมด (${networkCardsData.length})` },
                { id: 'active', label: `เปิดแข่งขัน (${activeNetworksCount})` },
                { id: 'competing', label: `กำลังแข่งขัน (${competingNetworksCount})` },
                { id: 'inactive', label: `ยังไม่เปิด (${Math.max(0, networkCardsData.length - activeNetworksCount)})` },
              ].map((tab) => {
                const active = activeNetworkFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveNetworkFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold font-prompt transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25 border border-emerald-500'
                        : 'bg-white/80 text-slate-700 border border-white/90 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* RENDER LOCKED 2-COLUMN SPOTLIGHT OR FULL 18-CARD DIRECTORY */}
        {(() => {
          const renderNetworkCard = (card) => {
            const {
              netName,
              numberBadge,
              displayName,
              status,
              stageId,
              isActive,
              schoolCount,
              teamCount,
              matchedSchools = [],
            } = card;
            const isMine = Boolean(userNetworkName) && userNetworkName === netName;
            const netTheme = getNetworkTheme(netName);
            const dateDisplay = status.competitionDateText || 'รอเครือข่ายกำหนดวัน';
            const timeDisplay = status.competitionTimeText || (isActive ? '๐๘.๓๐ – ๑๖.๓๐ น.' : '-');
            const venueDisplay = status.venueName || (isActive ? 'สนามแข่งประจำเครือข่าย' : '-');

            return (
              <div
                key={netName}
                onClick={() => handleNetworkCardClick(netName)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleNetworkCardClick(netName);
                  }
                }}
                className={`group relative overflow-hidden rounded-3xl p-4 sm:p-5 backdrop-blur-xl border-2 transition-all duration-300 flex flex-col justify-between gap-3 cursor-pointer hover:-translate-y-1 h-full ${netTheme.cardBg} ${
                  isMine
                    ? 'border-amber-400 ring-2 ring-amber-200/70'
                    : isActive
                      ? netTheme.cardBorderActive
                      : netTheme.cardBorder
                } ${isActive ? netTheme.cardShadowActive : netTheme.cardShadow}`}
              >
                {/* Decorative color glow orb */}
                <div
                  className={`pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full blur-2xl transition-transform duration-300 group-hover:scale-125 ${netTheme.orbGlow}`}
                />

                <div className="relative z-10 space-y-3">
                  {/* Row 1: Number Badge + Network No. + Status Pill */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl font-extrabold text-base flex items-center justify-center shrink-0 transition-transform bg-gradient-to-br ${netTheme.emblemGradient} text-white shadow-md ring-2 ring-white/80 group-hover:scale-105`}
                      >
                        {numberBadge || <Building2 className="w-5 h-5" />}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span
                          className={`text-xs font-extrabold leading-tight whitespace-nowrap ${netTheme.accentText}`}
                        >
                          เครือข่ายที่ {numberBadge || '-'}
                        </span>
                        {isMine && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-900 text-[9.5px] font-extrabold whitespace-nowrap">
                            ของฉัน
                          </span>
                        )}
                      </div>
                    </div>

                    {isActive ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border shrink-0 whitespace-nowrap shadow-2xs ${status.stageMeta.badgeClass}`}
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
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border bg-white/90 text-slate-600 border-slate-200/90 shadow-2xs shrink-0 whitespace-nowrap">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span>รอเปิด</span>
                      </span>
                    )}
                  </div>

                  {/* Row 2: Full Network Name (Never Truncated) */}
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words">
                    {displayName}
                  </h3>

                  {/* Matched School Badge when searching by school name */}
                  {matchedSchools.length > 0 && networkSearch.trim() && (
                    <div className="px-2.5 py-1.5 rounded-2xl bg-white/90 border border-blue-200 text-[10.5px] text-blue-900 flex items-center gap-1.5 shadow-2xs">
                      <School className="w-3 h-3 text-blue-600 shrink-0" />
                      <span className="truncate font-semibold">
                        พบโรงเรียน: {matchedSchools[0].name}
                        {matchedSchools.length > 1 ? ` (+${matchedSchools.length - 1})` : ''}
                      </span>
                    </div>
                  )}

                  {/* Date / Time / Venue frosted box */}
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 space-y-1.5 text-xs leading-relaxed border ${
                      isActive
                        ? 'bg-white/85 border-white text-slate-700 shadow-2xs'
                        : 'bg-white/75 border-white/90 text-slate-600'
                    }`}
                  >
                    <div className="flex items-start gap-1.5 min-w-0">
                      <Calendar className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${netTheme.accentText}`} />
                      <span className="font-semibold break-words">{dateDisplay}</span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                      <span>{timeDisplay}</span>
                    </div>
                    <div className="flex items-start gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                      <span className="line-clamp-2 break-words">{venueDisplay}</span>
                    </div>
                  </div>

                  {isActive && status.networkAnnouncement && (
                    <div className="px-2.5 py-1 rounded-xl bg-amber-50/95 border border-amber-200/80 text-[10.5px] text-amber-900 flex items-center gap-1.5">
                      <Megaphone className="w-3 h-3 text-amber-600 shrink-0" />
                      <span className="truncate">{status.networkAnnouncement}</span>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className={`relative z-10 pt-2.5 border-t ${netTheme.dividerBorder} flex items-center justify-between gap-2 text-[11px]`}>
                  <div className="flex items-center gap-2 text-slate-700 font-semibold">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/85 border border-white shadow-2xs">
                      <School className={`w-3 h-3 ${netTheme.accentText}`} />
                      <span>{schoolCount} รร.</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/85 border border-white shadow-2xs">
                      <Users className="w-3 h-3 text-emerald-600" />
                      <span>{teamCount} ทีม</span>
                    </span>
                  </div>

                  {isActive ? (
                    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold transition-all shrink-0 ${netTheme.ctaPill}`}>
                      <span>เข้าศูนย์</span>
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  ) : (
                    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold border shadow-2xs transition-all shrink-0 ${netTheme.softPill}`}>
                      <span>เข้าดู / เปิดระบบ</span>
                      <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  )}
                </div>
              </div>
            );
          };

          if (isNetworkLockedUser) {
            const ownLinks = buildNetworkHubLinks(userNetworkName);
            const quickActions =
              userTier === 2
                ? [
                    {
                      label: 'ศูนย์จัดการกลุ่มเครือข่าย',
                      desc: 'ภาพรวม ตั้งค่ากำหนดการ และดูแลงานทั้งหมด',
                      path: '/network',
                      icon: Building2,
                      cls: 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-sm shadow-emerald-500/20',
                    },
                    {
                      label: 'ลงทะเบียน & อนุมัติ',
                      desc: 'ตรวจสอบและอนุมัติทีมสมัครในสังกัด',
                      path: '/network?tab=registration',
                      icon: Users,
                      cls: 'bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200',
                    },
                    {
                      label: 'โอนตัวแทนเข้าเขตฯ',
                      desc: 'คัดเลือกและโอนตัวแทนชนะเลิศสู่ระดับเขต',
                      path: '/network?tab=transfer',
                      icon: Send,
                      cls: 'bg-white hover:bg-sky-50 text-sky-800 border border-sky-200',
                    },
                    {
                      label: 'หน้าศูนย์ข้อมูลเครือข่าย',
                      desc: 'ดูหน้ารวมข้อมูลและรายชื่อโรงเรียนในสังกัด',
                      path: ownLinks.hub,
                      icon: Eye,
                      cls: 'bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200',
                    },
                  ]
                : canRegisterSchool
                  ? [
                      {
                        label: 'แดชบอร์ดโรงเรียน',
                        desc: 'ดูสถานะการสมัครและรายการของโรงเรียน',
                        path: '/school-dashboard',
                        icon: School,
                        cls: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-sm shadow-blue-500/20',
                      },
                      {
                        label: 'ลงทะเบียนแข่งขัน',
                        desc: 'ส่งรายชื่อนักเรียนและครูเข้าแข่งขัน',
                        path: '/register',
                        icon: Plus,
                        cls: 'bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200',
                      },
                      {
                        label: 'รายชื่อในเครือข่าย',
                        desc: 'ตรวจสอบรายชื่อผู้สมัครในเครือข่ายของคุณ',
                        path: ownLinks.participants,
                        icon: Users,
                        cls: 'bg-white hover:bg-orange-50 text-orange-800 border border-orange-200',
                      },
                      {
                        label: 'หน้าศูนย์ข้อมูลเครือข่าย',
                        desc: 'ดูประกาศ ตารางแข่ง และข้อมูลเครือข่ายของคุณ',
                        path: ownLinks.hub,
                        icon: Eye,
                        cls: 'bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200',
                      },
                    ]
                  : isScorer
                    ? [
                        {
                          label: 'งานกรอกคะแนนของฉัน',
                          desc: 'บันทึกคะแนนเฉพาะรายการที่ได้รับมอบหมาย',
                          path: '/my-tasks',
                          icon: ClipboardCheck,
                          cls: 'bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white shadow-sm shadow-purple-500/20',
                        },
                        {
                          label: 'ผลการแข่งขันเครือข่าย',
                          desc: 'ตรวจสอบคะแนนและอันดับของเครือข่ายของคุณ',
                          path: ownLinks.results,
                          icon: Trophy,
                          cls: 'bg-white hover:bg-purple-50 text-purple-800 border border-purple-200',
                        },
                        {
                          label: 'หน้าศูนย์ข้อมูลเครือข่าย',
                          desc: 'ดูหน้ารวมข้อมูลและรายชื่อโรงเรียนในสังกัด',
                          path: ownLinks.hub,
                          icon: Eye,
                          cls: 'bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200',
                        },
                      ]
                    : [
                        {
                          label: 'หน้าศูนย์ข้อมูลเครือข่าย',
                          desc: 'ดูหน้ารวมข้อมูลและรายชื่อโรงเรียนในสังกัด',
                          path: ownLinks.hub,
                          icon: Eye,
                          cls: 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-sm shadow-emerald-500/20',
                        },
                      ];

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-5 xl:col-span-4">
                  {filteredNetworkCards[0] ? (
                    renderNetworkCard(filteredNetworkCards[0])
                  ) : (
                    <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50/70 p-6 text-center text-sm text-amber-900 font-sarabun">
                      กำลังโหลดข้อมูลกลุ่มเครือข่าย {userNetworkName}...
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 xl:col-span-8 rounded-3xl bg-white/80 backdrop-blur-xl border border-white/90 ring-1 ring-inset ring-slate-200/70 shadow-sm p-5 sm:p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900">
                          ซ่อนการ์ดเครือข่ายอื่นเพื่อความปลอดภัยของข้อมูล
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 font-sarabun leading-relaxed">
                          บัญชี <strong className="text-slate-800">{user?.displayName || user?.email}</strong>{' '}
                          ({roleMeta?.label || 'ผู้ใช้งาน'}) ผูกสิทธิ์กับกลุ่มเครือข่าย{' '}
                          <strong className="text-emerald-700 font-prompt">{userNetworkName}</strong>{' '}
                          เท่านั้น ระบบจึงปิดการแสดงผลและป้องกันการเข้าถึงข้อมูลของกลุ่มเครือข่ายอื่นทุกช่องทาง รวมถึงการเปิดผ่าน URL โดยตรง
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-bold font-prompt text-slate-500">
                      ทางลัดพื้นที่ทำงานสำหรับเครือข่ายของท่าน
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {quickActions.map((act) => {
                        const ActIcon = act.icon;
                        return (
                          <button
                            key={act.path}
                            type="button"
                            onClick={() => setCurrentPath(act.path)}
                            className={`text-left rounded-2xl p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 group ${act.cls}`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <ActIcon className="w-4 h-4 shrink-0" />
                              <div className="min-w-0">
                                <span className="block text-xs sm:text-sm font-bold font-prompt leading-snug truncate">
                                  {act.label}
                                </span>
                                <span className="block text-[11px] opacity-85 font-sarabun truncate">
                                  {act.desc}
                                </span>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          if (filteredNetworkCards.length === 0) {
            return (
              <div className="rounded-4xl border border-dashed border-slate-300 bg-white/55 p-8 text-center text-sm text-slate-500 font-sarabun space-y-2.5">
                <p>ไม่พบกลุ่มเครือข่ายหรือโรงเรียนที่ตรงกับเงื่อนไขการค้นหา</p>
                <button
                  type="button"
                  onClick={() => {
                    setNetworkSearch('');
                    setActiveNetworkFilter('all');
                  }}
                  className="px-4 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold font-prompt text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                >
                  แสดงกลุ่มเครือข่ายทั้งหมด ({networkCardsData.length})
                </button>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredNetworkCards.map((card) => renderNetworkCard(card))}
            </div>
          );
        })()}
      </section>

      {/* ========================================================= */}
      {/* ข่าวประชาสัมพันธ์ (PUBLIC RELATIONS & ANNOUNCEMENTS)        */}
      {/* ========================================================= */}
      <section className="rounded-4xl bg-white/70 backdrop-blur-xl border border-white/80 ring-1 ring-inset ring-white/60 shadow-[0_22px_55px_-20px_rgba(14,165,233,0.22)] p-5 sm:p-6 space-y-4">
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
