import React, { useState } from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import MobileBottomNav from './MobileBottomNav';
import DevTestingNotice from './DevTestingNotice';
import { useAuth, ROLES } from '../context/AuthContext';
import { useCompetition } from '../context/CompetitionContext';
import { Award, Heart, Sparkles, MapPin, Calendar } from 'lucide-react';
import globalBg from '../assets/global-bg.png';

const DashboardLayout = ({ currentPath, setCurrentPath, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, effectiveRoles } = useAuth();
  const { settings } = useCompetition();

  const isLanding = currentPath === '/' || currentPath === '';
  const hasMobileBottomNav = !(user && effectiveRoles.length === 1 && effectiveRoles[0] === ROLES.SCORER);

  return (
    <div
      className={`min-h-screen flex flex-col bg-slate-100 text-slate-800 font-trirong selection:bg-blue-600 selection:text-white relative overflow-x-clip ${
        hasMobileBottomNav ? 'pb-[72px] lg:pb-0' : ''
      }`}
    >
      
      {/* Official System Background Graphic (Full Native Clarity) */}
      <div 
        className="fixed inset-0 pointer-events-none z-0 bg-cover bg-center bg-no-repeat transition-all duration-700"
        style={{ 
          backgroundImage: `url(${globalBg})`,
        }}
      />
      {/* Subtle Dynamic Theme Atmosphere Tint */}
      <div
        className="fixed inset-0 pointer-events-none z-0 transition-all duration-500"
        style={{ background: 'var(--theme-bg-tint)' }}
      />

      {/* Beta / Development Testing Warning Banner & Modal */}
      <DevTestingNotice />

      {/* Top Navbar */}
      <Navbar
        currentPath={currentPath}
        setCurrentPath={setCurrentPath}
        toggleSidebar={() => setSidebarOpen(true)}
      />

      {/* Left Sidebar (Unified Navigation) */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        currentPath={currentPath}
        setCurrentPath={setCurrentPath}
      />

      {/* Main Content Area */}
      <main className={`flex-1 w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-12 xl:px-14 relative ${isLanding ? 'py-1 sm:py-2' : 'py-6'}`}>
        {children}
      </main>

      {/* Clean Minimal Footer matching certify2026 */}
      <footer className="mt-16 border-t border-slate-200/70 bg-white/70 backdrop-blur-md relative z-[1]">
        <div className="max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-12 xl:px-14 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-trirong">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600" />
              <span className="font-semibold text-slate-700">
                {settings?.title || 'งานศิลปหัตถกรรมนักเรียน'}
              </span>
              <span>•</span>
              <span>{settings?.districtName || 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษา ยโสธร เขต ๑'}</span>
            </div>

            <div className="flex items-center gap-1.5 text-slate-500">
              <span>Crafted with</span>
              <Heart className="w-3.5 h-3.5 fill-red-400 text-red-400" />
              <span>for Education • 2026</span>
            </div>
          </div>
        </div>
      </footer>
      {/* Mobile Bottom Navigation Bar (lg:hidden, omitted for pure scorer) */}
      <MobileBottomNav
        currentPath={currentPath}
        setCurrentPath={setCurrentPath}
        onOpenSidebar={() => setSidebarOpen(true)}
        isSidebarOpen={sidebarOpen}
      />
    </div>
  );
};

export default DashboardLayout;
