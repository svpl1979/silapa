import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useAuth, ROLES, ROLE_META } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import {
  Trophy, UserPlus, Users, Award,
  Download, CheckCircle, X, LogIn, LogOut, Settings, Palette,
  BarChart3, ChevronRight, ChevronLeft, Building2, Building, Layers,
  Home, UserCog, Menu, School, UserCheck, Send, Megaphone, Pin, ExternalLink, ArrowRight, Lock, ClipboardCheck, FileEdit, FileText, Calendar, Camera, Mail, Info
} from 'lucide-react';
import { ModernTopicIcon } from '../utils/topicIcons';
import { NEWS_CATEGORIES, getEffectiveAnnouncements } from '../utils/announcements';
import AccountGmailModal from './AccountGmailModal';
import UserAvatar from './UserAvatar';

const Sidebar = ({ currentPath, setCurrentPath, isOpen, onClose }) => {
  const { user, logout, isAdmin, roleMeta, effectiveRoles } = useAuth();
  const { settings, enabledCompetitions, systemLocks, changeRequests } = useCompetition();

  const [isHovered, setIsHovered] = useState(false);
  const [isNewsModalOpen, setIsNewsModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (!isNewsModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsNewsModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNewsModalOpen]);

  const handleMouseEnter = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 250);
  };

  const closeAll = () => {
    setIsHovered(false);
    if (onClose) onClose();
  };

  const groupCount = useMemo(
    () => new Set((enabledCompetitions || []).map((c) => c.group)).size || 21,
    [enabledCompetitions]
  );
  const announcements = useMemo(
    () => getEffectiveAnnouncements(settings, enabledCompetitions?.length || 209, groupCount),
    [settings, enabledCompetitions, groupCount]
  );

  const WORKFLOW_PHASES = [
    { id: 'overview', label: 'ภาพรวม', dotClass: 'bg-slate-400' },
    { id: 'prepare', label: '๑. เตรียมงาน', dotClass: 'bg-indigo-500' },
    { id: 'register', label: '๒. รับสมัคร', dotClass: 'bg-emerald-500' },
    { id: 'matchday', label: '๓. วันแข่ง', dotClass: 'bg-amber-500' },
    { id: 'post', label: '๔. หลังแข่ง', dotClass: 'bg-sky-500' },
  ];

  // Section 1: Multi-Role Workspace Menu (combines items from ALL held roles, deduplicated by path)
  const workspaceNavigation = (() => {
    if (!user || effectiveRoles.length === 0) {
      // Guest (Not Logged In)
      return [
        { label: 'หน้าหลัก / ภาพรวมระบบ', path: '/', icon: BarChart3 },
        { label: 'รายการแข่งขัน & หมวดหมู่', path: '/competitions', icon: Trophy },
        { label: 'ตารางและสถานที่แข่ง', path: '/schedule', icon: Calendar },
        { label: 'รายชื่อผู้เข้าแข่งขัน', path: '/participants', icon: Users },
        { label: 'สรุปการลงทะเบียนรายหมวด', path: '/registration-summary', icon: ClipboardCheck },
        { label: 'ผลการแข่งขัน', path: '/results', icon: Award },
        { label: 'รายงาน & สรุปเหรียญ', path: '/reports', icon: BarChart3 },
        { label: 'ดาวน์โหลดเกียรติบัตร', path: '/download', icon: Download },
        { label: 'ตรวจสอบเกียรติบัตร (QR)', path: '/verify', icon: CheckCircle },
      ];
    }

    const items = [];
    const seenPaths = new Set();
    const pushItem = (item) => {
      if (!seenPaths.has(item.path)) {
        seenPaths.add(item.path);
        items.push(item);
      }
    };

    if (effectiveRoles.includes(ROLES.SUPER_ADMIN)) {
      [
        { label: 'ศูนย์ควบคุมระบบสูงสุด', path: '/admin', icon: Settings, phase: 'overview' },
        { label: 'ศูนย์ปฏิบัติการระดับเขต', path: '/district', icon: Building, phase: 'overview' },
        { label: 'จัดการแข่งขันเครือข่าย', path: '/network', icon: Building2, phase: 'overview' },
        { label: 'จัดการแอดมิน & ผู้ใช้', path: '/admin/users', icon: UserCog, phase: 'prepare' },
        { label: 'ตารางและสถานที่แข่ง', path: '/schedule', icon: Calendar, phase: 'prepare' },
        { label: 'กรรมการตัดสิน / รับสมัคร', path: '/committees', icon: UserCheck, phase: 'prepare' },
        { label: 'รายชื่อผู้เข้าแข่งขัน', path: '/participants', icon: Users, phase: 'register' },
        { label: 'สรุปการลงทะเบียนรายหมวด', path: '/registration-summary', icon: ClipboardCheck, phase: 'register' },
        { label: 'รูปภาพ & ความครบถ้วน', path: '/school-photos', icon: Camera, phase: 'register' },
        { label: 'คำร้องแก้ไข/เปลี่ยนตัว', path: '/petitions', icon: FileEdit, phase: 'register' },
        { label: 'เอกสารวันแข่งขัน (4 แบบ)', path: '/matchday-docs', icon: FileText, phase: 'matchday' },
        { label: 'งานของฉัน (กรอกคะแนน)', path: '/my-tasks', icon: ClipboardCheck, phase: 'matchday' },
        { label: 'ประกาศผลการแข่งขัน', path: '/results', icon: Award, phase: 'post' },
        { label: 'ออกแบบเกียรติบัตร', path: '/admin/designer', icon: Palette, phase: 'post' },
        { label: 'รายงาน & สรุปเหรียญ', path: '/reports', icon: BarChart3, phase: 'post' },
      ].forEach(pushItem);
    }

    if (effectiveRoles.includes(ROLES.DISTRICT_ADMIN)) {
      [
        { label: 'ศูนย์ปฏิบัติการระดับเขต', path: '/district', icon: Building, phase: 'overview' },
        { label: 'ดูภาพรวมกลุ่มเครือข่าย', path: '/network', icon: Building2, phase: 'overview' },
        { label: 'จัดการแอดมิน & อนุมัติโรงเรียน', path: '/admin/users', icon: UserCog, phase: 'prepare' },
        { label: 'จัดการโรงเรียน (179)', path: '/district?tab=schools', icon: School, phase: 'prepare' },
        { label: 'กลุ่มเครือข่าย & แอดมิน (18)', path: '/district?tab=networks', icon: Building2, phase: 'prepare' },
        { label: 'จัดการ & เปิด-ปิดรายการแข่งขัน', path: '/district?tab=competitions', icon: Layers, phase: 'prepare' },
        { label: 'ตารางและสถานที่แข่ง', path: '/schedule', icon: Calendar, phase: 'prepare' },
        { label: 'กรรมการตัดสิน / รับสมัคร', path: '/committees', icon: UserCheck, phase: 'prepare' },
        { label: 'สรุปการลงทะเบียนรายหมวด', path: '/registration-summary', icon: ClipboardCheck, phase: 'register' },
        { label: 'รูปภาพ & ความครบถ้วน', path: '/school-photos', icon: Camera, phase: 'register' },
        { label: 'คำร้องแก้ไข/เปลี่ยนตัว', path: '/petitions', icon: FileEdit, phase: 'register' },
        { label: 'เอกสารวันแข่งขัน (4 แบบ)', path: '/matchday-docs', icon: FileText, phase: 'matchday' },
        { label: 'งานของฉัน (กรอกคะแนน)', path: '/my-tasks', icon: ClipboardCheck, phase: 'matchday' },
        { label: 'ตัวแทน & บันทึกคะแนนเขต', path: '/district?tab=scoring', icon: Award, phase: 'matchday' },
        { label: 'ประกาศผลการแข่งขัน', path: '/results', icon: Megaphone, phase: 'post' },
        { label: 'ออกแบบเกียรติบัตร', path: '/admin/designer', icon: Palette, phase: 'post' },
        { label: 'รายงาน & สรุปเหรียญ', path: '/reports', icon: BarChart3, phase: 'post' },
      ].forEach(pushItem);
    }

    if (effectiveRoles.includes(ROLES.NETWORK_ADMIN)) {
      [
        { label: 'ศูนย์จัดการกลุ่มเครือข่าย', path: '/network', icon: Building2, phase: 'overview' },
        { label: 'ผู้ใช้ & เจ้าหน้าที่คะแนน', path: '/network?tab=users', icon: UserCog, phase: 'prepare' },
        { label: 'ตารางและสถานที่แข่ง', path: '/schedule', icon: Calendar, phase: 'prepare' },
        { label: 'กรรมการตัดสิน / รับสมัคร', path: '/committees', icon: UserCheck, phase: 'prepare' },
        { label: 'อนุมัติ / แก้ไขการสมัคร', path: '/network?tab=registration', icon: ClipboardCheck, phase: 'register' },
        { label: 'รายชื่อในกลุ่มเครือข่าย', path: '/participants', icon: Users, phase: 'register' },
        { label: 'สรุปการลงทะเบียนรายหมวด', path: '/registration-summary', icon: ClipboardCheck, phase: 'register' },
        { label: 'รูปภาพ & ความครบถ้วน', path: '/school-photos', icon: Camera, phase: 'register' },
        { label: 'คำร้องแก้ไข/เปลี่ยนตัว', path: '/petitions', icon: FileEdit, phase: 'register' },
        { label: 'เอกสารวันแข่งขัน (4 แบบ)', path: '/matchday-docs', icon: FileText, phase: 'matchday' },
        { label: 'งานของฉัน (กรอกคะแนน)', path: '/my-tasks', icon: ClipboardCheck, phase: 'matchday' },
        { label: 'ประกาศผลการแข่งขัน', path: '/results', icon: Award, phase: 'post' },
        { label: 'ออกแบบเกียรติบัตรเครือข่าย', path: '/admin/designer', icon: Palette, phase: 'post' },
        { label: 'โอนตัวแทนเข้าเขตฯ', path: '/network?tab=transfer', icon: Send, phase: 'post' },
        { label: 'รายงาน & สรุปเหรียญ', path: '/reports', icon: BarChart3, phase: 'post' },
      ].forEach(pushItem);
    }

    if (effectiveRoles.includes(ROLES.SCHOOL_ADMIN)) {
      [
        { label: 'แดชบอร์ดโรงเรียน', path: '/school-dashboard', icon: Home, phase: 'overview' },
        { label: 'ตารางและสถานที่แข่ง', path: '/schedule', icon: Calendar, phase: 'prepare' },
        { label: 'สมัครแข่งขัน', path: '/register', icon: UserPlus, phase: 'register' },
        { label: 'รายชื่อผู้เข้าแข่งขัน', path: '/participants', icon: Users, phase: 'register' },
        { label: 'สรุปการลงทะเบียนรายหมวด', path: '/registration-summary', icon: ClipboardCheck, phase: 'register' },
        { label: 'รูปภาพ & ความครบถ้วน', path: '/school-photos', icon: Camera, phase: 'register' },
        { label: 'คำร้องแก้ไข/เปลี่ยนตัว', path: '/petitions', icon: FileEdit, phase: 'register' },
        { label: 'ประกาศผลการแข่งขัน', path: '/results', icon: Award, phase: 'post' },
        { label: 'ดาวน์โหลดเกียรติบัตร', path: '/download', icon: Download, phase: 'post' },
        { label: 'รายงาน & สรุปเหรียญ', path: '/reports', icon: BarChart3, phase: 'post' },
      ].forEach(pushItem);
    }

    if (effectiveRoles.includes(ROLES.SCORER)) {
      pushItem({ label: 'งานของฉัน (กรอกคะแนน)', path: '/my-tasks', icon: ClipboardCheck, phase: 'matchday' });
      pushItem({ label: 'ประกาศผลการแข่งขัน', path: '/results', icon: Award, phase: 'post' });
      pushItem({ label: 'สร้างเกียรติบัตร', path: '/admin/designer?tab=issue', icon: Palette, phase: 'post' });
    }

    return items;
  })();

  const isPureScorer = Boolean(user && effectiveRoles.length === 1 && effectiveRoles[0] === ROLES.SCORER);
  const groupedWorkspacePhases = useMemo(() => {
    if (!user || isPureScorer) return [];
    return WORKFLOW_PHASES.map((phase) => ({
      ...phase,
      items: workspaceNavigation.filter((item) => (item.phase || 'overview') === phase.id),
    })).filter((phase) => phase.items.length > 0);
  }, [user, isPureScorer, workspaceNavigation]);

  // Section 2: Unified Public Info & Service Links (merged from right quick menu, strictly deduplicated)
  const workspacePaths = new Set(workspaceNavigation.map((item) => item.path));
  const candidatePublicLinks = user
    ? [
        { label: 'หน้าหลัก', path: '/', icon: Home },
        { label: 'รายการแข่งขัน & หมวดหมู่', path: '/competitions', icon: Trophy },
        { label: 'ตารางและสถานที่แข่ง', path: '/schedule', icon: Calendar },
        { label: 'รายงาน & สรุปเหรียญ', path: '/reports', icon: BarChart3 },
        { label: 'ดาวน์โหลดเกียรติบัตร', path: '/download', icon: Download },
        { label: 'ตรวจสอบเกียรติบัตร (QR)', path: '/verify', icon: CheckCircle },
        { label: 'กรรมการตัดสิน / รับสมัคร', path: '/committees', icon: UserCheck },
        { label: 'เกี่ยวกับระบบ & ทีมพัฒนา', path: '/about', icon: Info },
        { label: 'ข่าวประชาสัมพันธ์', action: () => setIsNewsModalOpen(true), icon: Megaphone, badge: 'ใหม่' },
      ]
    : [
        { label: 'กรรมการตัดสิน / รับสมัคร', path: '/committees', icon: UserCheck },
        { label: 'เกี่ยวกับระบบ & ทีมพัฒนา', path: '/about', icon: Info },
        { label: 'ข่าวประชาสัมพันธ์', action: () => setIsNewsModalOpen(true), icon: Megaphone, badge: 'ใหม่' },
      ];

  const publicLinks = candidatePublicLinks.filter(
    (item) => !item.path || !workspacePaths.has(item.path)
  );

  const isExpanded = isHovered || isOpen;
  const isPrivilegedViewer = (roleMeta?.tier ?? 0) >= 2;
  const pendingPetitionsCount = isPrivilegedViewer
    ? (changeRequests || []).filter((r) => r.status === 'pending').length
    : 0;
  const isPathLocked = (path) => {
    if (isPrivilegedViewer) return false;
    if (path === '/download' && !systemLocks?.allowDownloadCertificates) return true;
    if (path === '/results' && !systemLocks?.allowViewResults) return true;
    return false;
  };

  const isPathActive = (path) => {
    if (!path) return false;
    if (path === '/competitions' && currentPath.split('?')[0] === '/categories') return true;
    if (path.includes('?')) return currentPath === path;
    return currentPath.split('?')[0] === path && !currentPath.includes('tab=');
  };

  const renderWorkspaceItem = (item) => {
    const active = isPathActive(item.path);
    const locked = isPathLocked(item.path);
    return (
      <button
        key={item.path}
        type="button"
        onClick={() => {
          setCurrentPath(item.path);
          closeAll();
        }}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-2xl text-sm font-semibold transition-all cursor-pointer group ${
          active
            ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
            : locked
            ? 'text-slate-400 hover:bg-slate-50'
            : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <ModernTopicIcon path={item.path} label={item.label} active={active} />
          <span className="truncate whitespace-nowrap">{item.label}</span>
        </div>
        {item.path === '/petitions' && pendingPetitionsCount > 0 ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-prompt shrink-0">
            รอ {pendingPetitionsCount}
          </span>
        ) : locked && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-prompt shrink-0">
            <Lock className="w-2.5 h-2.5" />
            <span>ปิดไว้</span>
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isExpanded && (
        <div
          className="fixed top-[67px] sm:top-[75px] inset-x-0 bottom-0 z-[35] bg-slate-900/30 backdrop-blur-xs lg:hidden transition-opacity no-print"
          onClick={closeAll}
        />
      )}

      {/* Main Sliding Sidebar Panel below top header */}
      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`fixed top-[67px] sm:top-[75px] left-0 bottom-0 z-40 w-72 h-[calc(100vh-67px)] sm:h-[calc(100vh-75px)] rounded-tr-2xl bg-white/95 backdrop-blur-2xl border-r border-slate-200/80 shadow-2xl flex flex-col justify-between transition-transform duration-300 ease-out select-none font-trirong no-print ${
          isExpanded ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Prominent Blue Tab with Sidebar Menu Symbol on the edge (Desktop/Large tablet only; Mobile uses bottom bar + navbar hamburger) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (isExpanded) {
              closeAll();
            } else {
              setIsHovered(true);
            }
          }}
          className={`hidden lg:flex absolute left-full top-20 sm:top-24 flex-col items-center justify-center gap-1.5 py-3 px-1.5 rounded-r-2xl bg-gradient-to-b from-blue-600 via-blue-700 to-indigo-800 text-white shadow-xl shadow-blue-900/30 border-y border-r border-blue-400/50 cursor-pointer transition-all duration-200 group hover:brightness-110 hover:shadow-blue-600/40 ${
            isExpanded ? 'w-8 py-2.5 -ml-px' : 'w-10'
          }`}
          title={isExpanded ? 'ปิดเมนู Sidebar' : 'เปิดเมนู Sidebar'}
          aria-label={isExpanded ? 'ปิดเมนู Sidebar' : 'เปิดเมนู Sidebar'}
        >
          {isExpanded ? (
            <ChevronLeft className="w-4 h-4 text-white group-hover:-translate-x-0.5 transition-transform" />
          ) : (
            <>
              <div className="p-1 rounded-lg bg-white/20 text-white shadow-xs group-hover:scale-105 transition-transform">
                <Menu className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold font-prompt [writing-mode:vertical-rl] tracking-widest py-1 select-none text-blue-100">
                เมนู
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-sky-300 group-hover:translate-x-0.5 transition-transform" />
            </>
          )}
        </button>

        <div className="p-5 space-y-6 overflow-y-auto flex-1">
          {/* Section 1: Role Workspace */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-2">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {user
                  ? effectiveRoles.length > 1
                    ? `สิทธิ์รวม (${effectiveRoles.length} บทบาท)`
                    : `พื้นที่ทำงานของคุณ (${roleMeta?.labelShort || 'ทั่วไป'})`
                  : 'เมนูหลักระบบ'}
              </p>
              <button
                type="button"
                onClick={closeAll}
                className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 cursor-pointer transition-colors"
                aria-label="ปิดเมนู"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {user && effectiveRoles.length > 1 && (
              <div className="flex flex-wrap gap-1 px-2">
                {effectiveRoles.map((r) => {
                  const m = ROLE_META[r];
                  if (!m) return null;
                  return (
                    <span
                      key={r}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${m.colorBg} ${m.colorText} ${m.colorBorder}`}
                    >
                      {m.labelShort}
                    </span>
                  );
                })}
              </div>
            )}
            {!user || isPureScorer ? (
              <div className="space-y-1">
                {workspaceNavigation.map(renderWorkspaceItem)}
              </div>
            ) : (
              <div className="space-y-3">
                {groupedWorkspacePhases.map((phase) => (
                  <div key={phase.id} className="space-y-1">
                    <div className="flex items-center gap-1.5 px-2.5 pt-1.5 pb-0.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${phase.dotClass}`} />
                      <span className="text-[11px] font-bold font-prompt text-slate-400 tracking-wide">
                        {phase.label}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {phase.items.map(renderWorkspaceItem)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 2: Public Info & News Links (Unified & Non-overlapping) */}
          {publicLinks.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider px-2">
                บริการเกียรติบัตร &amp; ข่าวสาร
              </p>
              <div className="space-y-1">
                {publicLinks.map((item, idx) => {
                  const active = isPathActive(item.path);
                  const locked = isPathLocked(item.path);
                  const ItemIcon = item.icon;
                  return (
                    <button
                      key={item.path || `action-${idx}`}
                      type="button"
                      onClick={() => {
                        if (item.action) {
                          item.action();
                        } else if (item.path) {
                          setCurrentPath(item.path);
                        }
                        closeAll();
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-2xl text-sm font-semibold transition-all cursor-pointer group ${
                        active
                          ? 'bg-blue-50 text-blue-700 font-bold shadow-xs'
                          : locked
                          ? 'text-slate-400 hover:bg-slate-50'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-blue-600'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.path ? (
                          <ModernTopicIcon path={item.path} label={item.label} active={active} />
                        ) : (
                          <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-pink-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                            <ItemIcon className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </div>
                      {locked ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-prompt shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          <span>ปิดไว้</span>
                        </span>
                      ) : (
                        item.badge && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500 text-white font-prompt shrink-0">
                            {item.badge}
                          </span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Session Section */}
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-slate-50/50 space-y-3">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
            เซสชันบัญชีผู้ใช้
          </p>

          {user ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setIsAccountModalOpen(true);
                  closeAll();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-2xl bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700 text-xs font-bold transition-all shadow-2xs border border-slate-200/80 cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar
                    user={user}
                    size="md"
                    className="ring-2 ring-blue-100 shadow-xs"
                    fallback={
                      <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                    }
                  />
                  <span className="min-w-0 text-left">
                    <span className="block text-xs font-bold font-prompt text-slate-800 truncate">
                      {user.displayName || 'บัญชีผู้ใช้'}
                    </span>
                    <span className="block text-[11px] font-normal font-sarabun text-slate-500 truncate">
                      {user.linkedGmail || 'ผูกบัญชี Gmail'}
                    </span>
                  </span>
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-prompt shrink-0 ${
                    user.linkedGmail
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {user.linkedGmail ? 'ผูกแล้ว' : 'ยังไม่ผูก'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  logout();
                  closeAll();
                }}
                className="w-full flex items-center gap-3 px-4 py-3 min-h-[44px] rounded-2xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold transition-all shadow-2xs border border-rose-100/80 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-600" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCurrentPath('/login');
                closeAll();
              }}
              className="w-full flex items-center justify-center gap-2 py-3 min-h-[44px] rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>เข้าสู่ระบบแอดมิน</span>
            </button>
          )}

          <p className="text-[10px] text-slate-400 text-center font-sans tracking-wide pt-1">
            Silapa System • {isAdmin ? 'Admin Mode' : 'Guest Mode'}
          </p>
        </div>
      </aside>

      {/* Unified Announcements Modal (Opened from Sidebar) */}
      {isNewsModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs overflow-y-auto no-print"
          onClick={() => setIsNewsModalOpen(false)}
        >
          <div
            className="bg-white rounded-4xl p-6 sm:p-7 max-w-lg w-full my-auto max-h-[90dvh] overflow-y-auto shadow-2xl border border-pink-100 space-y-4 font-trirong"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5 text-pink-600">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center">
                  <Megaphone className="w-4.5 h-4.5" />
                </div>
                <h3 className="font-extrabold text-lg font-prompt text-slate-900">
                  ข่าวประชาสัมพันธ์
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {announcements.map((item) => {
                const cat = NEWS_CATEGORIES[item.category] || NEWS_CATEGORIES.general;
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-3xl border space-y-1.5 ${cat.softBg}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full font-prompt ${cat.badge}`}>
                          {cat.label}
                        </span>
                        {item.pinned && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-prompt">
                            <Pin className="w-2.5 h-2.5" />
                            ปักหมุด
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 font-sarabun">
                        {item.date || 'ล่าสุด'}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm font-prompt text-slate-900">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-600 font-sarabun whitespace-pre-line leading-relaxed">
                      {item.content || item.summary}
                    </p>

                    {(item.actionPath || item.linkUrl) && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {item.actionPath && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewsModalOpen(false);
                              setCurrentPath(item.actionPath);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold font-prompt text-blue-600 hover:underline cursor-pointer"
                          >
                            <span>{item.actionLabel || 'เปิดดู'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {item.linkUrl && (
                          <a
                            href={item.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold font-prompt text-sky-600 hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>ลิงก์เพิ่มเติม</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsNewsModalOpen(false)}
              className="w-full py-2.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-white font-bold font-prompt text-sm hover:from-pink-600 hover:to-rose-700 transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      )}

      <AccountGmailModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />
    </>
  );
};

export default Sidebar;
