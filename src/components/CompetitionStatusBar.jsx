import React, { useState } from 'react';
import { useCompetition } from '../context/CompetitionContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  Building2, Trophy, ChevronRight, Settings, 
  CheckCircle2, Clock, Award
} from 'lucide-react';

const CompetitionStatusBar = ({ setCurrentPath }) => {
  const { settings, setCompetitionStage, setDistrictCompetitionOpen } = useCompetition();
  const { user, roleMeta, isDistrictAdmin, isSuperAdmin, canRegisterSchool, isScorer } = useAuth();
  const { addToast } = useToast();
  const [isUpdating, setIsUpdating] = useState(false);

  // Check if current user is an Admin who can change stage
  const canAdminChange = isSuperAdmin || isDistrictAdmin || (user && user.role === 'district_admin');

  const stage = settings?.competitionStage || 'network'; // 'network' | 'district' | 'both'
  const status = settings?.competitionStatus || 'in_progress'; // 'in_progress' | 'upcoming' | 'completed'
  const showBanner = settings?.showStatusBanner ?? true;

  if (!showBanner) return null;

  const isNetwork = stage === 'network';
  const isDistrict = stage === 'district';
  const isInProgress = status === 'in_progress';

  const handleEnterCompetitionCenter = () => {
    const tier = roleMeta?.tier ?? 0;
    if (isNetwork) {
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
  };

  const handleQuickSwitch = async (newStage) => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      if (newStage === 'network' || newStage === 'district') {
        await setDistrictCompetitionOpen(newStage === 'district');
      } else {
        await setCompetitionStage(newStage, 'in_progress');
      }
      const label = newStage === 'network' ? 'การแข่งขันระดับกลุ่มเครือข่าย' : 'การแข่งขันระดับเขตพื้นที่';
      addToast(`เปลี่ยนสถานะเป็น "${label}" เรียบร้อยแล้ว`, 'success');
    } catch (e) {
      addToast('เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center mb-0.5 sm:mb-1 px-3">
      
      {/* Compact Pink Pill Badge */}
      <div className="inline-flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 px-4 py-1.5 sm:py-2 rounded-full bg-gradient-to-r from-pink-50 via-rose-50 to-pink-50 border border-pink-200/90 text-pink-900 shadow-sm shadow-pink-100/60 backdrop-blur-md transition-all">
        
        {/* Pulsing Live Dot / Status Icon */}
        {isInProgress ? (
          <span className="relative flex h-2.5 w-2.5 shrink-0" title="กำลังดำเนินการแข่งขัน">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-pink-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-pink-500 shadow-xs shadow-pink-300"></span>
          </span>
        ) : status === 'upcoming' ? (
          <Clock className="w-3.5 h-3.5 text-pink-500 shrink-0" />
        ) : (
          <Award className="w-3.5 h-3.5 text-pink-500 shrink-0" />
        )}

        {/* Status Text */}
        <span className="text-xs sm:text-sm font-semibold font-prompt text-pink-900 whitespace-nowrap">
          {isInProgress ? 'กำลังดำเนินการแข่งขัน:' : status === 'upcoming' ? 'เตรียมการแข่งขัน:' : 'ผลการแข่งขัน:'}
        </span>

        {/* Pink Stage Badge Pill */}
        <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-xs font-prompt shadow-xs whitespace-nowrap">
          {isNetwork ? <Building2 className="w-3.5 h-3.5" /> : <Trophy className="w-3.5 h-3.5" />}
          <span>{isNetwork ? 'การแข่งขันระดับกลุ่มเครือข่าย' : isDistrict ? 'การแข่งขันระดับเขตพื้นที่' : 'ทุกระดับ'}</span>
        </span>

        {/* Click to go to center */}
        <button
          type="button"
          onClick={handleEnterCompetitionCenter}
          className="text-pink-600 hover:text-pink-800 text-xs font-semibold font-prompt underline underline-offset-2 flex items-center gap-0.5 cursor-pointer transition-colors whitespace-nowrap ml-0.5"
          title="คลิกเพื่อเข้าสู่หน้าการแข่งขัน"
        >
          <span>เข้าสู่ระบบแข่งขัน</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Admin Quick Buttons (Only visible to Admins) */}
        {canAdminChange && (
          <div className="flex items-center gap-1 pl-2.5 sm:ml-1 border-l border-pink-200/90 whitespace-nowrap">
            <span className="text-[10px] text-pink-500 font-bold font-prompt hidden sm:inline">
              สลับ:
            </span>
            <button
              type="button"
              onClick={() => handleQuickSwitch('network')}
              disabled={isUpdating}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-prompt transition-all cursor-pointer ${
                isNetwork && isInProgress
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'bg-white/80 hover:bg-pink-100 text-pink-700 border border-pink-200'
              }`}
              title="สลับเป็นระดับกลุ่มเครือข่าย"
            >
              เครือข่าย
            </button>
            <button
              type="button"
              onClick={() => handleQuickSwitch('district')}
              disabled={isUpdating}
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-prompt transition-all cursor-pointer ${
                isDistrict && isInProgress
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'bg-white/80 hover:bg-pink-100 text-pink-700 border border-pink-200'
              }`}
              title="สลับเป็นระดับเขตพื้นที่"
            >
              เขตพื้นที่
            </button>
            <button
              type="button"
              onClick={() => setCurrentPath('/admin')}
              className="p-1 rounded-full text-pink-400 hover:text-pink-700 hover:bg-pink-100 transition-colors cursor-pointer"
              title="ตั้งค่าระบบแอดมิน"
            >
              <Settings className="w-3 h-3" />
            </button>
          </div>
        )}

      </div>

    </div>
  );
};

export default CompetitionStatusBar;
