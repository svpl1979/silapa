import React from 'react';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import {
  Home, Trophy, Calendar, BarChart3, Menu, Lock,
  Settings, Building, Building2, UserCog, ClipboardCheck,
  UserPlus, Camera, Award
} from 'lucide-react';

const MobileBottomNav = ({ currentPath, setCurrentPath, onOpenSidebar, isSidebarOpen }) => {
  const { user, effectiveRoles, roleMeta } = useAuth();
  const { systemLocks, changeRequests } = useCompetition();

  // Pure Scorer exception: single-task role needs no bottom navigation bar
  if (user && effectiveRoles.length === 1 && effectiveRoles[0] === ROLES.SCORER) {
    return null;
  }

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
    if (!path || isSidebarOpen) return false;
    if (path === '/competitions' && currentPath.split('?')[0] === '/categories') return true;
    if (path.includes('?')) return currentPath === path;
    return currentPath.split('?')[0] === path && !currentPath.includes('tab=');
  };

  const shortcuts = (() => {
    if (!user || effectiveRoles.length === 0) {
      return [
        { label: 'หน้าหลัก', path: '/', icon: Home },
        { label: 'รายการแข่ง', path: '/competitions', icon: Trophy },
        { label: 'ตารางแข่ง', path: '/schedule', icon: Calendar },
        { label: 'รายงาน', path: '/reports', icon: BarChart3 },
      ];
    }

    if (effectiveRoles.includes(ROLES.SUPER_ADMIN)) {
      return [
        { label: 'ศูนย์ระบบ', path: '/admin', icon: Settings },
        { label: 'ศูนย์เขต', path: '/district', icon: Building },
        { label: 'ผู้ใช้', path: '/admin/users', icon: UserCog },
        { label: 'รายงาน', path: '/reports', icon: BarChart3 },
      ];
    }

    if (effectiveRoles.includes(ROLES.DISTRICT_ADMIN)) {
      return [
        { label: 'ศูนย์เขต', path: '/district', icon: Building },
        { label: 'กรอกคะแนน', path: '/my-tasks', icon: ClipboardCheck },
        { label: 'ตารางแข่ง', path: '/schedule', icon: Calendar },
        { label: 'รายงาน', path: '/reports', icon: BarChart3 },
      ];
    }

    if (effectiveRoles.includes(ROLES.NETWORK_ADMIN)) {
      return [
        { label: 'ภาพรวม', path: '/network', icon: Building2 },
        { label: 'รับสมัคร', path: '/register', icon: UserPlus },
        { label: 'กรอกคะแนน', path: '/my-tasks', icon: ClipboardCheck },
        { label: 'รายงาน', path: '/reports', icon: BarChart3 },
      ];
    }

    if (effectiveRoles.includes(ROLES.SCHOOL_ADMIN)) {
      const hasScorer = effectiveRoles.includes(ROLES.SCORER);
      return [
        { label: 'ภาพรวม', path: '/school-dashboard', icon: Home },
        { label: 'ลงทะเบียน', path: '/register', icon: UserPlus },
        hasScorer
          ? { label: 'งานของฉัน', path: '/my-tasks', icon: ClipboardCheck }
          : { label: 'รูปภาพ', path: '/school-photos', icon: Camera },
        { label: 'ผลแข่ง', path: '/results', icon: Award },
      ];
    }

    return [
      { label: 'หน้าหลัก', path: '/', icon: Home },
      { label: 'รายการแข่ง', path: '/competitions', icon: Trophy },
      { label: 'ตารางแข่ง', path: '/schedule', icon: Calendar },
      { label: 'รายงาน', path: '/reports', icon: BarChart3 },
    ];
  })();

  return (
    <nav
      aria-label="เมนูนำทางหลักบนมือถือ"
      className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur-xl border-t border-slate-200/90 shadow-[0_-8px_28px_-12px_rgba(15,23,42,0.16)] pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="grid grid-cols-5 max-w-lg mx-auto px-1">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          const active = isPathActive(item.path);
          const locked = isPathLocked(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => setCurrentPath(item.path)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[58px] min-w-[44px] py-1.5 px-1 transition-colors cursor-pointer select-none ${
                active
                  ? 'text-blue-600'
                  : locked
                  ? 'text-slate-400 hover:text-slate-600'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-gradient-to-r from-blue-600 to-sky-500" />
              )}
              <div
                className={`relative p-1.5 rounded-xl transition-colors ${
                  active ? 'bg-blue-50/80 text-blue-600' : ''
                }`}
              >
                <Icon className="w-5 h-5" />
                {locked && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center">
                    <Lock className="w-2 h-2" />
                  </span>
                )}
              </div>
              <span className="text-[10.5px] font-bold font-prompt leading-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}

        {/* 5th Button: More / Open Left Sidebar */}
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="เปิดเมนูเพิ่มเติม"
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[58px] min-w-[44px] py-1.5 px-1 transition-colors cursor-pointer select-none ${
            isSidebarOpen
              ? 'text-blue-600'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {isSidebarOpen && (
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-gradient-to-r from-blue-600 to-sky-500" />
          )}
          <div
            className={`relative p-1.5 rounded-xl transition-colors ${
              isSidebarOpen ? 'bg-blue-50/80 text-blue-600' : ''
            }`}
          >
            <Menu className="w-5 h-5" />
            {pendingPetitionsCount > 0 && (
              <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold font-prompt flex items-center justify-center shadow-xs">
                {pendingPetitionsCount > 9 ? '9+' : pendingPetitionsCount}
              </span>
            )}
          </div>
          <span className="text-[10.5px] font-bold font-prompt leading-tight">
            เพิ่มเติม
          </span>
        </button>
      </div>
    </nav>
  );
};

export default MobileBottomNav;
